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

export interface UsageLimits {
  dailyPerUser: number;
  monthlyGlobal: number;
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
