// Delad auth-grind + förbrukningsmätning för de BETALDA edge-funktionerna.
//
// Mönstret är lyft rakt ur agent-route (Kaisas LLM-router), som var den enda
// funktionen som redan gjorde det här rätt: läs user-id ur JWT:n, tak per
// användare och dygn, globalt månadstak, bokför varje anrop.
//
// 🔑 VARFÖR GATEWAYENS verify_jwt INTE RÄCKER: Supabases anon-/publishable-nyckel
// ligger i den publika klientbundlen och passerar gatewayen. Den bär ingen
// `sub`-claim — den ÄR ingen användare. En funktion som bara litar på att
// gatewayen släppte igenom anropet är alltså i praktiken öppen för internet,
// vilket är exakt vad analyze-image var: den anropades med anon-nyckeln.
// Grinden måste kräva ett riktigt `sub`.

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// Grindarna bor i guards.js så ett Node-test kan nå dem utan Deno-runtime.
// Re-exporteras här så anropande funktioner har EN import-punkt.
export { userIdFromAuth } from "./guards.js";
import { isExemptGuest } from "./guards.js";

export interface UsageLimits {
  dailyPerUser: number;
  monthlyGlobal: number;
  /** Fönstret för `dailyPerUser` i ms. Utelämnat = ett dygn (alla befintliga
   *  funktioner). Gästens delningslänk: 7 dygn, 1 länk (Calle 2026-11-04). */
  windowMs?: number;
}

/**
 * Kontrollerar takgränserna FÖRE det betalda anropet.
 * Returnerar null när det är fritt fram, annars { error, status } att svara med.
 *
 * Felen prefixas USER_FACING_ enligt agent-routes konvention så klienten kan
 * visa dem ordagrant i stället för "något gick fel".
 */
export async function checkUsage(
  admin: SupabaseClient,
  fn: string,
  userId: string,
  limits: UsageLimits,
): Promise<{ error: string; status: number } | null> {
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

  const [userRes, globalRes] = await Promise.all([
    admin.from('edge_fn_usage').select('*', { count: 'exact', head: true })
      .eq('fn', fn).eq('user_id', userId).gte('created_at', dayAgo),
    admin.from('edge_fn_usage').select('*', { count: 'exact', head: true })
      .eq('fn', fn).gte('created_at', monthAgo),
  ]);

  // 🔑 TAKET FÅR INTE FAILA TYST ÖPPET. Saknas tabellen returnerar PostgREST ett
  // fel och `count` blir null — och `(null ?? 0) >= limit` är false, alltså
  // "inom taket". Kostnadsskyddet hade då varit avstängt utan ett enda spår,
  // samma klass som capture-sites domStyles:{} (tyst catch, tomt resultat).
  //
  // Deploy-ordningsfel (tabellen finns inte, 42P01) NEKAS därför: det är ett
  // permanent tillstånd som bara en migrering fixar, och att köra vidare
  // obevakat på Calles API-konto är värre än en tillfälligt avstängd funktion.
  // Transienta DB-fel släpps igenom men loggas — en nätverksblipp ska inte
  // släcka AI-funktionerna.
  const dbErr = userRes.error || globalRes.error;
  if (dbErr) {
    const missingTable = dbErr.code === '42P01' || /does not exist|schema cache/i.test(dbErr.message || '');
    if (missingTable) {
      console.error(`[usage] edge_fn_usage saknas — kör migrationen 20260825120000_edge_fn_usage.sql. fn=${fn}`, dbErr);
      return {
        error: 'USER_FACING_LIMIT: AI-funktionen är tillfälligt avstängd (mätningen är inte uppsatt).',
        status: 503,
      };
    }
    console.error(`[usage] förbrukningsfråga misslyckades (släpper igenom) fn=${fn}`, dbErr);
    return null;
  }

  const userCount = userRes.count;
  const globalCount = globalRes.count;

  if ((userCount ?? 0) >= limits.dailyPerUser) {
    return {
      error: 'USER_FACING_LIMIT: Dagens AI-anrop är slut för den här funktionen — i morgon är den tillbaka.',
      status: 429,
    };
  }
  if ((globalCount ?? 0) >= limits.monthlyGlobal) {
    return {
      error: 'USER_FACING_LIMIT: Funktionen har nått månadens budgettak.',
      status: 429,
    };
  }
  return null;
}

/**
 * Bokför ett lyckat anrop. Fire-and-forget: ett bokföringsfel får ALDRIG
 * fälla ett svar användaren redan betalat för (samma regel som agent-route).
 */
export async function recordUsage(
  admin: SupabaseClient,
  fn: string,
  userId: string,
): Promise<void> {
  try {
    await admin.from('edge_fn_usage').insert({ fn, user_id: userId });
  } catch {
    /* bokföringsfel ska inte fälla ett lyckat svar */
  }
}

// ── Gästlanan ──────────────────────────────────────────────────────────────
//
// Egna funktioner i stället för en femte parameter på checkUsage/recordUsage:
// de betalda funktionerna (analyze-image, analyze-design, pixabay-search) ska
// inte ändra beteende alls för att feed-importen fick en gästväg. Additivt.
//
// 🔑 VARFÖR EN EGEN KOLUMN OCH INTE user_id: `edge_fn_usage.user_id` har
// `FOREIGN KEY … REFERENCES auth.users(id)`, och en gäst är ingen rad där.
// Den första gästhämtningen i prod gav POST 409 (FK-brott), recordUsage svalde
// den (fire-and-forget), och checkUsage räknade därför alltid 0 — taket var
// TYST AVSTÄNGT. Mätt i postgres-loggen 2026-08-25, inte gissat.

/** Som checkUsage, men räknar på gästnyckeln (ingen FK mot auth.users). */
export async function checkGuestUsage(
  admin: SupabaseClient,
  fn: string,
  guestKey: string,
  limits: UsageLimits,
): Promise<{ error: string; status: number } | null> {
  // Calles egna tester räknas inte (GUEST_QUOTA_EXEMPT, se isExemptGuest).
  if (isExemptGuest(guestKey, Deno.env.get('GUEST_QUOTA_EXEMPT'))) return null;
  const dayAgo = new Date(Date.now() - (limits.windowMs ?? 24 * 3600 * 1000)).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

  const [guestRes, globalRes] = await Promise.all([
    admin.from('edge_fn_usage').select('*', { count: 'exact', head: true })
      .eq('fn', fn).eq('guest_key', guestKey).gte('created_at', dayAgo),
    admin.from('edge_fn_usage').select('*', { count: 'exact', head: true })
      .eq('fn', fn).gte('created_at', monthAgo),
  ]);

  // Samma fail-closed-regel som checkUsage: en saknad tabell är ett permanent
  // tillstånd och nekas, ett transient fel släpps igenom men loggas.
  const dbErr = guestRes.error || globalRes.error;
  if (dbErr) {
    const missingTable = dbErr.code === '42P01' || /does not exist|schema cache/i.test(dbErr.message || '');
    if (missingTable) {
      console.error(`[usage] edge_fn_usage saknas — gästlanan stängd. fn=${fn}`, dbErr);
      return { error: 'USER_FACING_LIMIT: Funktionen är tillfälligt avstängd.', status: 503 };
    }
    console.error(`[usage] gästförbrukningsfråga misslyckades (släpper igenom) fn=${fn}`, dbErr);
    return null;
  }

  if ((guestRes.count ?? 0) >= limits.dailyPerUser) {
    return { error: 'USER_FACING_LIMIT: guest daily cap reached', status: 429 };
  }
  if ((globalRes.count ?? 0) >= limits.monthlyGlobal) {
    return { error: 'USER_FACING_LIMIT: guest monthly cap reached', status: 429 };
  }
  return null;
}

/**
 * Bokför ett gästanrop.
 *
 * INTE fire-and-forget som recordUsage: här ÄR bokföringen skyddet. Går den
 * förlorad finns inget tak alls, och det är precis den tystnad som gjorde att
 * hålet levde ostört. Ett misslyckande loggas därför högljutt — det är inte
 * ett svar användaren betalat för som riskeras, det är vår egen räknare.
 */
export async function recordGuestUsage(
  admin: SupabaseClient,
  fn: string,
  guestKey: string,
): Promise<void> {
  // Undantagna bokförs inte heller: deras tester ska varken äta det globala
  // månadstaket eller synas som gästtrafik i edge_fn_usage.
  if (isExemptGuest(guestKey, Deno.env.get('GUEST_QUOTA_EXEMPT'))) return;
  const { error } = await admin.from('edge_fn_usage').insert({ fn, guest_key: guestKey });
  if (error) console.error(`[usage] GÄSTTAKET BOKFÖRDES INTE — taket är öppet. fn=${fn}`, error);
}
