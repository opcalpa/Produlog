import { supabase } from './supabase';
import { feedToTable, feedToTypedTable, applyKnownTypes, applyKnownTypesToSuggestions } from '../agent/sourceAdapters/googleFeed';
import { storeToTable } from '../agent/sourceAdapters/storeProducts';
import { typeTable } from '../agent/buildCatalogPlan';
import { inferColumnTypes } from '../utils/inferColumnTypes';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Klientsidan av feed-importen.
//
// Hämtningen MÅSTE gå via edge-funktionen: webbläsaren får inte hämta en
// godtycklig handlar-feed (CORS), och adressen användaren klistrar in är en
// SSRF-primitiv som ska grindas server-side. Tolkningen görs däremot här, med
// exakt samma parser som testerna kör — en andra parser i Deno hade blivit en
// andra bild av datat som börjar avvika i tysthet.
//
// TVÅ FORMER UT, EN HÄMTNING:
//  · importFromFeedUrl  → { headers, rows, suggestions } = kolumndoktorn.
//    Används av den inloggade onboardingens DataStep, där granskning FÖRE
//    rendering är rätt: feed-data är stökigare än en fil någon exporterat själv.
//  · importFeedAsTable  → { headers, rows } färdigtypade = dirigenten direkt.
//    Används av gästvägen, där ett granskningssteg före första intrycket är
//    fel pris: en besökare som inte vet vad produkten gör orkar inte städa
//    kolumner först. Hen ska SE katalogen; kolumndoktorn finns kvar i editorn.
//
// Båda går genom `typeTable` (buildCatalogPlan) — EN typningsregel för alla
// källor. Bygg aldrig en andra här.

/** Alla fel användaren kan orsaka har ett eget, begripligt besked. */
const MESSAGES = {
  OFFLINE: 'Kunde inte nå servern. Kontrollera din uppkoppling och försök igen.',
  EMPTY: 'Vi nådde adressen men hittade inga produkter i den. Kontrollera att det är feed-URL:en och inte butikens startsida.',
};

/**
 * Hämtar feed-texten via edge-funktionen. Delad av båda formerna ovan.
 *
 * 🔑 SAKNAD SESSION ÄR INTE LÄNGRE ETT STOPP. Funktionen har en gästlana med
 * eget, lägre tak (se ingest-feed/index.ts). Utan den hjälpte dörren bara den
 * som redan registrerat sig — alltså precis inte den som skulle övertygas.
 * Publishable-nyckeln passerar gatewayen men bär ingen `sub`, så servern ser
 * korrekt att anropet är en gäst.
 */
async function fetchFeedText(url) {
  const clean = String(url || '').trim();
  if (!clean) return { error: 'Klistra in adressen till din produktfeed.' };

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token || ANON_KEY;

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-feed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: ANON_KEY,
      },
      body: JSON.stringify({ url: clean }),
    });
  } catch {
    return { error: MESSAGES.OFFLINE };
  }

  const data = await res.json().catch(() => ({}));
  // Serverns fel är redan skrivna för en människa (fel adress, för stor feed,
  // en webbsida i stället för en feed) — visa dem ordagrant hellre än att
  // ersätta dem med "något gick fel".
  if (!res.ok) {
    // Gästtaket är inte ett fel att visa i rött — det är den punkt där ett
    // konto är svaret, och anroparen får välja registreringsgrinden i stället.
    //
    // 401 hanteras likadant, av två skäl: (1) klienten och edge-funktionen
    // deployas var för sig, så det finns ett fönster där den nya gästvägen
    // möter den GAMLA funktionen som fortfarande svarar "Sign in required" —
    // en gäst ska då se registreringsgrinden, inte ett rått engelskt felmeddelande
    // i rött; (2) en utloggad session mitt i ett pass ger samma svar.
    if (data.signup || res.status === 401) return { needsSignup: true, error: data.error };
    return { error: data.error || `Servern svarade ${res.status}.` };
  }
  return { text: data.text || '', bytes: data.bytes, finalUrl: data.finalUrl, guest: !!data.guest };
}

/** Feed-URL → kolumndoktorns form (granskning före import). */
export async function importFromFeedUrl(url) {
  const fetched = await fetchFeedText(url);
  if (fetched.error || fetched.needsSignup) return fetched;

  const { headers, rows, format } = feedToTable(fetched.text);
  if (!headers.length || !rows.length) return { error: MESSAGES.EMPTY };

  const suggestions = applyKnownTypesToSuggestions(headers, inferColumnTypes(headers, rows));
  return { headers, rows, suggestions, format, bytes: fetched.bytes, finalUrl: fetched.finalUrl, guest: fetched.guest };
}

/**
 * Feed-text → färdigtypad tabell, redo för buildCatalogPlan.
 * Exporterad för sig så den lokala exempelfeeden (som aldrig rör servern) går
 * genom exakt samma tolkning som en hämtad feed.
 */
export function parseFeedText(text) {
  const { headers, rows, format } = feedToTypedTable(text || '', { typeTable });
  if (!headers.length || !rows.length) return { error: MESSAGES.EMPTY };
  return { headers, rows, format };
}

/** Feed-URL → färdigtypad tabell (dirigenten renderar direkt). */
export async function importFeedAsTable(url) {
  const fetched = await fetchFeedText(url);
  if (fetched.error || fetched.needsSignup) return fetched;

  const parsed = parseFeedText(fetched.text);
  if (parsed.error) return parsed;
  return { ...parsed, bytes: fetched.bytes, finalUrl: fetched.finalUrl, guest: fetched.guest };
}

// ── Butiks-URL ─────────────────────────────────────────────────────────────
//
// Skillnaden mot feeden är vad ANVÄNDAREN måste veta: feed-dörren kräver att
// hon hittat sin feed-URL i Merchant Center; den här kräver bara butikens
// adress. Serverns kaskad (Shopify → WooCommerce → JSON-LD) avgör hur
// produkterna hämtas; klienten bryr sig bara om vilken form de kom i, och
// normaliserar dem till EXAKT samma kolumner som feeden landar i.

/** Butiks-URL → färdigtypad tabell + vad vi lyckades hämta. */
export async function importStoreAsTable(url) {
  const clean = String(url || '').trim();
  if (!clean) return { error: 'Klistra in adressen till din butik.' };

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token || ANON_KEY;

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: ANON_KEY },
      body: JSON.stringify({ url: clean }),
    });
  } catch {
    return { error: MESSAGES.OFFLINE };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.signup || res.status === 401) return { needsSignup: true, error: data.error };
    return { error: data.error || `Servern svarade ${res.status}.` };
  }

  const { headers, rows } = storeToTable(data.items || [], data.platform, data.origin, { currency: data.currency });
  if (!headers.length || !rows.length) {
    return { error: 'Vi nådde butiken men kunde inte läsa några produkter. Prova att klistra in din produktfeed-adress i stället.' };
  }
  const typed = typeTable({ headers, rows });
  return {
    headers: applyKnownTypes(typed.headers),
    rows: typed.rows,
    platform: data.platform,
    origin: data.origin,
    // `total` = hur många produkter butiken HAR, `count` = hur många vi tog.
    // Skillnaden måste sägas i UI:t, annars läser en 24-raders katalog som
    // att resten av sortimentet försvann.
    count: data.count,
    total: data.total,
    shopName: data.shopName || '',
    guest: data.guest,
  };
}
