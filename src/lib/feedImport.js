import { supabase } from './supabase';
import { feedToTable, feedToTypedTable, applyKnownTypes, applyKnownTypesToSuggestions } from '../agent/sourceAdapters/googleFeed';
import { storeToTable } from '../agent/sourceAdapters/storeProducts';
import { typeTable } from '../agent/buildCatalogPlan';
import { inferColumnTypes } from '../utils/inferColumnTypes';
import { trackActivation, FUNNEL } from './activation';
import { readAttribution } from './attribution';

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
    if (data.signup || res.status === 401) return { needsSignup: true, error: data.error, reason: signupReason(res.status) };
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
    if (data.signup || res.status === 401) return { needsSignup: true, error: data.error, reason: signupReason(res.status) };
    // `reason` översätts av ytan (importErrorKey); `error` är reserven.
    return { error: data.error || `Servern svarade ${res.status}.`, reason: data.reason || null, notes: Array.isArray(data.notes) ? data.notes : [] };
  }

  const { headers, rows } = storeToTable(data.items || [], data.platform, data.origin, { currency: data.currency });
  if (!headers.length || !rows.length) {
    return { error: 'Vi nådde butiken men kunde inte läsa några produkter. Prova att klistra in din produktfeed-adress i stället.', reason: 'no-products' };
  }
  const typed = typeTable({ headers, rows });
  return {
    headers: applyKnownTypes(typed.headers),
    rows: typed.rows,
    platform: data.platform,
    // ButiksMOTORN, skild från dörren: tolkningspanelen kan säga "Vi läste av
    // en Magento-butik" utan att normaliseringen får ett värde den inte kan
    // hantera. Se detectStoreEngine i storeCrawl.js.
    engine: data.engine || '',
    // Läsarens etiketter (hreflang:<n>, market:redirected:<språk>, shopify:429:…)
    // följer med till guest_import, så felvakten ser varje fall (kort `felvakt-loggen`).
    notes: Array.isArray(data.notes) ? data.notes : [],
    host: data.host || '',
    origin: data.origin,
    // `total` = hur många produkter butiken HAR, `count` = hur många vi tog.
    // Skillnaden måste sägas i UI:t, annars läser en 24-raders katalog som
    // att resten av sortimentet försvann.
    count: data.count,
    total: data.total,
    // Miljöbildskandidater ur HELA sortimentet — inte bara de importerade
    // raderna. `MAX_PRODUCTS` klipper tabellen vid 24, och på goatlane.com
    // sitter den första miljöbilden på produkt 29 av 76: utan det här fältet
    // fick omslaget aldrig se en enda av butikens 28 kampanjbilder.
    // Kortet `ur-lifestyle-cut-by-product-cap`.
    coverCandidates: Array.isArray(data.coverCandidates) ? data.coverCandidates : [],
    shopName: data.shopName || '',
    // Kollektionen produkterna kom ur ('' = hela butiken), kort `ingest-collection-url-scope`.
    collection: typeof data.collection === 'string' ? data.collection : '',
    // { kind, handle, applied } — vad hon klistrade in och om dörren lydde det.
    scope: data.scope && typeof data.scope === 'object' ? data.scope : null,
    guest: data.guest,
  };
}

// ── EN adress, rätt dörr ───────────────────────────────────────────────────
//
// Allt ovanför kräver att anroparen VET om adressen är en feed eller en butik.
// Ingen användare vet det, och att fråga henne är precis den friktion dörren
// finns för att ta bort. Härifrån och ned finns därför bara en primitiv:
// `importProductsFromUrl` — klistra in vad som helst, vi hittar produkterna.
//
// Bodde tidigare inne i OnboardingWizard.fetchFeed. Den låg fel: Kaisa,
// paste-i-editorn och den inloggade onboardingen behöver samma kaskad, och en
// kopia per yta hade blivit fyra bilder av samma regel som börjar avvika i
// tysthet — samma klass av fel som redan kostat oss fyra gånger.

// Är adressen en FEED eller en BUTIK?
//
// Feedar är igenkännliga: de slutar på ett filformat, eller ligger på en känd
// feed-sökväg. Allt annat behandlas som en butik. Gissar vi FEL är det billigt:
// servern svarar begripligt ("det där är en webbsida, inte en feed") och
// kaskaden provar den andra dörren automatiskt.
const FEED_HINTS = /\.(xml|tsv|csv|txt)(\?|$)|\/feed|merchant|shopping[-_]?feed|google[-_]?feed|product[-_]?feed/i;
export function looksLikeFeedUrl(url) {
  return FEED_HINTS.test(String(url || ''));
}

/**
 * Prova den troliga dörren först, den andra som fallback.
 *
 * Vid fel behålls FÖRSTA dörrens besked, inte den andras: gissade vi "feed"
 * och båda föll, är "det här ser inte ut som en feed" mer användbart än
 * butiksdörrens sista suck. Undantaget är gästgrinden — den ska alltid vinna
 * över ett felmeddelande, för den har ett svar (skapa konto) medan felet inte har.
 */
async function viaBothDoors(url, feedDoor, storeDoor) {
  const value = String(url || '').trim();
  if (!value) return { error: 'Klistra in adressen till din butik.' };

  const [first, second] = looksLikeFeedUrl(value) ? [feedDoor, storeDoor] : [storeDoor, feedDoor];
  const out = await first(value);
  if (!out.error || out.needsSignup) return out;

  const alt = await second(value);
  if (alt.needsSignup) return alt;
  return alt.error ? out : alt;
}

/**
 * Hur många produkter kom hem UTAN bild? Det enda måttet som skiljer "importen
 * gick" från "importen gick och katalogen är tom på bilder" — precis den
 * skillnad byredo-importen föll på (13 av 14 parfymer utan bild, mätt).
 */
// 🔑 Raderna är `{ id, cells: [...] }`, inte arrayer. Räknaren läste `r[i]` och
// rapporterade därför VARJE bild som saknad (mätt i PostHog 2026-12-09: 22/22, 24/24
// på varje lyckad import), så telemetrin kunde aldrig visa en butik vars bilder föll.
export function countMissingImages(out) {
  const cols = (out.headers || [])
    .map((h, i) => (h?.type === 'image-library' || h?.type === 'image' ? i : -1))
    .filter((i) => i >= 0);
  if (!cols.length) return out.rows?.length || 0;
  return (out.rows || []).filter((r) => {
    const cells = Array.isArray(r) ? r : (r?.cells || []);
    return cols.every((i) => !String(cells[i] ?? '').trim());
  }).length;
}

/**
 * Värdnamnet ur det användaren klistrade in, med samma schemaregel som servern
 * (`storeOriginFromUrl`): saknas schema läggs https på. Oparsbart → null.
 */
/**
 * Golvet (kort `ingest-brand-book-floor`): capture-sites LISTNING → samma
 * färdigtypade tabell som butiksdörren ger. Korten kommer i JSON-LD-form, så
 * normaliseringen är dörr 3:s, inte en ny gren. Under tre produkter är det
 * inget golv utan en slump, och då är felraden ärligare.
 */
export function listingAsTable(listing, pageUrl) {
  const products = listing?.products;
  if (!Array.isArray(products) || products.length < 3) return null;
  let origin = '';
  try { origin = new URL(listing.url || pageUrl).origin; } catch { return null; }
  const { headers, rows } = storeToTable(products, 'jsonld', origin, {});
  if (!headers.length || !rows.length) return null;
  const typed = typeTable({ headers, rows });
  const total = Math.max(listing.total || 0, rows.length);
  return {
    headers: applyKnownTypes(typed.headers),
    rows: typed.rows,
    platform: 'listing',
    engine: '',
    host: hostFromInput(origin),
    origin,
    count: rows.length,
    total,
    coverCandidates: [],
    // Butikens namn: sajtens eget (og:site_name/titel, läst av capture-site),
    // annars värdnamnet. Utan det ärvde omslaget förra butikens namn.
    shopName: listing.siteName || shopNameFromHost(origin),
    listing: { chapter: listing.chapter || '', chapters: Array.isArray(listing.chapters) ? listing.chapters.filter(Boolean) : [], from: listing.from || '', url: listing.url || '', images: listing.images || '', count: rows.length, total },
  };
}

/** "https://www.vanbruun.com" → "Vanbruun". Reserv när sajten inte säger sitt namn. */
export function shopNameFromHost(url) {
  const host = hostFromInput(url) || '';
  const base = host.replace(/^www\./, '').split('.')[0] || '';
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
}

/** Orsaker där golvet är värt att prova: butiken finns, vi kunde bara inte läsa den. */
export const FLOOR_REASONS = new Set(['client-rendered', 'blocked', 'no-products']);

/**
 * Serverns orsakskod → i18n-nyckel. Okänd eller saknad kod → null, och ytan
 * visar då serverns egen text som förr. EN tabell för alla ytor, så onboarding,
 * tabelldialogen och Kaisa aldrig säger olika saker om samma butik.
 */
const REASON_KEYS = {
  'guest-quota': 'importWhyGuestQuota',
  'need-account': 'importUrlNeedAccount',
  'client-rendered': 'importWhyClientRendered',
  blocked: 'importWhyBlocked',
  'no-products': 'importWhyNoProducts',
};
export function importErrorKey(res) {
  return (res && REASON_KEYS[res.reason]) || null;
}

/**
 * Grindens orsak ur statuskoden, så klienten säger det på UI-språket i stället
 * för att visa serverns engelska text (kort `guest-quota-message-language`).
 * 429 = gästtaket för dygnet, 401 = konto krävs. Härleds i klienten: då
 * behövs ingen ny edge-deploy och gamla funktionsversioner översätts också.
 */
export function signupReason(status) {
  if (status === 429) return 'guest-quota';
  if (status === 401) return 'need-account';
  return null;
}

/** Felraden på UI-språket: orsakskoden om vi känner den, annars serverns text. */
export function importErrorText(res, t) {
  const key = importErrorKey(res);
  return key ? t(key) : (res?.error || '');
}

export function hostFromInput(url) {
  let s = String(url || '').trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  try { return new URL(s).host || null; } catch { return null; }
}

/**
 * Butiks- ELLER feed-adress → färdigtypad tabell, redo för dirigenten.
 * Formen är butiksdörrens (platform/origin/total/shopName saknas bara när
 * feeden svarade), så anroparen behöver aldrig veta vilken dörr som öppnades.
 */
export async function importProductsFromUrl(url, meta = {}) {
  const out = await viaBothDoors(url, importFeedAsTable, importStoreAsTable);
  // ONE place measures the outcome, so the four surfaces can never drift apart
  // on what "an import happened" means (funnel-measure-the-middle, point 1).
  // Fires on the RESULT, never on intent: a half-typed URL is not a failure.
  trackActivation(FUNNEL.GUEST_IMPORT, {
    source: meta.source || 'unknown',
    // Ledet i tratten badge_click → guest_import → activation_signup: utan
    // `via` gick det inte att se om en mottagare ens försökte göra en egen.
    via: readAttribution().via || null,
    ok: !out.error && !out.needsSignup,
    products: out.rows?.length || 0,
    platform: out.platform || null,
    // 🔑 VÄRDEN SAKNADES HELT. En misslyckad import gick inte att spela upp
    // igen från telemetrin — byredo-buggen 2026-08-26 kostade en halv session
    // enbart på att lista ut VILKEN butik det var. Butiksadressen är publik,
    // ingen PII, och den är skillnaden mellan ett fynd och ett rykte.
    // 🔑 HOST UR ADRESSEN, INTE UR SVARET (kort `ingest-telemetry-host-on-failure`).
    // `out.host` finns bara när servern svarade med produkter. Mätt i PostHog
    // 2026-11-03: VARJE misslyckad rad på 90 dagar bar `host: null`, alltså var
    // just de butiker vi behöver spela upp de enda vi inte kunde se.
    host: out.host || hostFromInput(url),
    engine: out.engine || null,
    reason: out.reason || null,
    notes: Array.isArray(out.notes) && out.notes.length ? out.notes.join(',').slice(0, 240) : null,
    imagesMissing: out.rows?.length ? countMissingImages(out) : 0,
    // needsSignup is the quota/guest gate, not a broken store — keep them apart.
    failReason: out.needsSignup ? 'gated' : (out.error ? String(out.error).slice(0, 120) : null),
  });
  return out;
}

/**
 * Typade headers → kolumndoktorns förslagsform.
 *
 * Butiksdörren har redan typat tabellen (typeTable + källans egen kunskap), så
 * doktorn ska visa DE typerna — inte gissa om från namnen. `confidence: 'high'`
 * är ärligt här: typen kommer ur Shopifys eget schema, inte ur en heuristik.
 */
export function suggestionsFromTypedHeaders(headers) {
  return (headers || []).map((h) => {
    const s = { type: h?.type || 'text', confidence: 'high', reason: 'Hämtad från din butik' };
    if (h?.imageRole) s.imageRole = h.imageRole;
    if (h?.categoryLevel) s.categoryLevel = h.categoryLevel;
    if (h?.currency) s.currency = h.currency;
    if (h?.role) s.role = h.role;
    return s;
  });
}

async function importStoreForReview(url) {
  const out = await importStoreAsTable(url);
  if (out.error || out.needsSignup) return out;
  return { ...out, suggestions: suggestionsFromTypedHeaders(out.headers) };
}

/**
 * Butiks- ELLER feed-adress → kolumndoktorns form ({ headers, rows, suggestions }).
 * Samma kaskad som ovan; skillnaden är bara att den inloggade vägen granskar
 * innan tabellen skrivs.
 */
export function importProductsForReview(url) {
  return viaBothDoors(url, importFromFeedUrl, importStoreForReview);
}

/**
 * Varumärket en tabell själv bär (kolumnen "Varumärke"/"Brand").
 *
 * Vanligaste värdet vinner, inte det första: en handlarfeed innehåller ofta
 * enstaka rader från underleverantörer, och ett stickprov på rad 1 hade gjort
 * katalogens omslag till en slump.
 */
export function brandFromTable(headers, rows) {
  const i = (headers || []).findIndex((h) => /^(varum[äa]rke|brand|m[äa]rke)$/i.test((h?.name || '').trim()));
  if (i < 0) return '';
  const counts = new Map();
  for (const r of rows || []) {
    const v = String(r?.cells?.[i] ?? '').trim();
    if (v) counts.set(v, (counts.get(v) || 0) + 1);
  }
  let best = '';
  let bestN = 0;
  for (const [v, n] of counts) if (n > bestN) { best = v; bestN = n; }
  return best;
}
