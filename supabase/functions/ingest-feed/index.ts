import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage } from "../_shared/usage.ts"
import { isSafeFeedURL, nextHopIsSafe, looksLikeHtmlPage, MAX_FEED_BYTES } from "../_shared/guards.js"

// ingest-feed — hämtar en Google Merchant / Meta Commerce produktfeed.
//
// VARFÖR SERVER-SIDA ÖVERHUVUDTAGET: en webbläsare får inte hämta en godtycklig
// handlar-feed (CORS). Det var den enda punkten som gjorde att strategikortets
// "låg byggkostnad" inte höll — utan den här funktionen finns ingen feed-import.
//
// Funktionen är MEDVETET dum: den hämtar text och lämnar tillbaka den. All
// tolkning bor i src/agent/sourceAdapters/googleFeed.js, som klienten redan
// använder. En andra parser här hade blivit den där andra bilden av datat som
// börjar avvika i tysthet.
//
// 0 credits — ingen LLM är inblandad.

const VERSION = 'ingest-feed:v1';
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 15_000;
// Fältnamnen MÅSTE matcha UsageLimits i _shared/usage.ts. Stavar man fel blir
// gränsen `undefined`, och `(count ?? 0) >= undefined` är false — taket hade
// varit tyst avstängt utan ett enda spår. Samma tyst-öppet-klass som
// kommentaren i checkUsage varnar för; jag gick i den fällan vid första
// skrivningen 2026-08-25.
const LIMITS = { dailyPerUser: 60, monthlyGlobal: 5000 };

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405);

  // 🔑 AUTH FÖRE ALLT ANNAT — inklusive före konfig- och indatakontroller.
  // Anon-nyckeln passerar gatewayens verify_jwt (den är en giltig signerad JWT
  // utan `sub`), så en funktion som bara litar på gatewayen är öppen för
  // internet. Och ett felmeddelande som kommer FÖRE grinden berättar om vårt
  // tillstånd för anonyma — det maskerade grinden i vår egen verifiering 08-25.
  const userId = userIdFromAuth(req);
  if (!userId) return jsonResponse(req, { error: 'Sign in required' }, 401);

  let url = '';
  try {
    const body = await req.json();
    url = String(body?.url || '').trim();
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON body' }, 400);
  }
  if (!url) return jsonResponse(req, { error: 'Missing url' }, 400);
  if (!isSafeFeedURL(url)) {
    return jsonResponse(req, { error: 'Only public https addresses can be fetched.' }, 400);
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  const overLimit = await checkUsage(admin, 'ingest-feed', userId, LIMITS);
  if (overLimit) return jsonResponse(req, { error: overLimit.error }, overLimit.status);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Följ omdirigeringar MANUELLT och pröva varje hopp. En helt legitim publik
    // URL kan 302:a vidare till molnets metadata-endpoint; att låta fetch följa
    // kedjan själv hade gjort grinden ovan verkningslös.
    let current = url;
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      res = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'user-agent': 'Produlog-feed-import/1', accept: 'application/xml, text/xml, text/plain, */*' },
      });
      if (res.status < 300 || res.status >= 400) break;
      const location = res.headers.get('location');
      if (!nextHopIsSafe(location, current)) {
        return jsonResponse(req, { error: 'The feed redirects somewhere we cannot follow.' }, 400);
      }
      current = new URL(location!, current).toString();
      res = null;
    }
    if (!res) return jsonResponse(req, { error: 'Too many redirects.' }, 400);
    if (!res.ok) return jsonResponse(req, { error: `The feed responded ${res.status}.` }, 502);

    // Läs strömmen med en byte-budget. Content-Length är rådgivande och saknas
    // ofta på genererade feedar, så taket måste hållas under läsningen — inte
    // bedömas i förväg på en siffra leverantören valde.
    const reader = res.body?.getReader();
    if (!reader) return jsonResponse(req, { error: 'Empty response.' }, 502);
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_FEED_BYTES) {
        await reader.cancel();
        return jsonResponse(req, {
          error: 'That feed is larger than we can import in one go (10 MB).',
        }, 413);
      }
      chunks.push(value);
    }

    const merged = new Uint8Array(bytes);
    let offset = 0;
    for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
    const text = new TextDecoder('utf-8').decode(merged);

    if (looksLikeHtmlPage(text)) {
      return jsonResponse(req, {
        error: 'That address is a web page, not a product feed. Look for the feed URL in your Merchant Center or shop admin.',
      }, 422);
    }

    await recordUsage(admin, 'ingest-feed', userId);
    return jsonResponse(req, { text, bytes, finalUrl: current, version: VERSION });
  } catch (e) {
    const aborted = (e as Error)?.name === 'AbortError';
    return jsonResponse(req, {
      error: aborted ? 'The feed took too long to respond.' : 'Could not reach that address.',
    }, aborted ? 504 : 502);
  } finally {
    clearTimeout(timer);
  }
});
