import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest } from "../_shared/guards.js"
import { safeFetchText } from "../_shared/safeFetch.ts"
import { storeOriginFromUrl, storeScopeFromUrl } from "../_shared/storeCrawl.js"
import { runStoreCascade, MAX_PRODUCTS } from "../_shared/storeCascade.js"

// ingest-store — "klistra in din BUTIKS-URL" → produkter.
//
// Syskon till ingest-feed, med en skillnad: handlaren behöver inte veta var
// sin feed är. Bara butikens adress. Tre dörrar prövas i tur och ordning, och
// den första som ger produkter vinner:
//   1. Shopify /products.json     — rikast (bilder i full upplösning), en hämtning
//   2. WooCommerce Store API      — en hämtning
//   3. sitemap → produktsidor → JSON-LD Product — universell, N hämtningar
//
// MEDVETET DUM som ingest-feed: den hämtar och lämnar tillbaka RÅA objekt.
// Normaliseringen bor i src/agent/sourceAdapters/storeProducts.js, som
// testerna når. 0 credits — ingen LLM.
//
// KOSTNADSPROFIL: dörr 3 kan bli ~30 hämtningar för ETT anrop. Därför lägre
// tak än feeden, en total tidsbudget, och ett hårt tak på antal produkter.
// Det är en MOCKUP-dörr — "se vad du kan bygga" — inte en synk.

const VERSION = 'ingest-store:v17-relay-products-json';
const RELAY_BASE = Deno.env.get('PRODULOG_ORIGIN') || 'https://getprodulog.com';
// Taket, budgeten och kaskaden bor i `_shared/storeCascade.js` (EN kaskad,
// tre körare: edge-funktionen, tools/ingest-doors-probe.mjs och
// skalbutikspanelen). MAX_PRODUCTS importeras därifrån.
//
// Fältnamnen MÅSTE matcha UsageLimits (dailyPerUser/monthlyGlobal) — se ingest-feed.
const LIMITS = { dailyPerUser: 30, monthlyGlobal: 3000 };
// Dubblat 2026-11-03 (Calle: "så jag kan testa fler gånger"). Samma nivå som
// ingest-feed. Månadstaket dubblas med, så kostnadsskyddet följer per-IP-taket.
const GUEST_LIMITS = { dailyPerUser: 10, monthlyGlobal: 1000 };

type Platform = 'shopify' | 'woocommerce' | 'jsonld';

// Kaskadens två svar (storeCascade.js är ren JS och kan inte säga det själv).
type CascadeOk = {
  ok: true; platform: string; items: unknown[]; total: number; currency: string;
  shopName: string; coverCandidates: string[]; collection: string; scope: { kind: string; handle: string; applied: boolean }; engine: string; notes: string[];
};
type CascadeFail = {
  ok: false; failure: string; reason: string; pages: number; engine: string; notes: string[]; error: string;
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405);

  const userId = userIdFromAuth(req);
  const isGuest = !userId;
  const identity = userId || await guestIdFromRequest(
    req,
    Deno.env.get('GUEST_ID_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  );
  const usageKey = isGuest ? 'ingest-store-guest' : 'ingest-store';
  const limits = isGuest ? GUEST_LIMITS : LIMITS;

  let raw = '';
  let want = MAX_PRODUCTS;
  try {
    const body = await req.json();
    raw = String(body?.url || '').trim();
    // `limit` — hur många produkter anroparen faktiskt behöver.
    //
    // Landningssidans smakprov vill visa TRE produkter, inte 24. Skillnaden är
    // inte kosmetisk: dörr 3 hämtar en sida PER produkt, så ett smakprov som
    // ber om 24 betalar ~30 hämtningar och ~40 sekunders budget för att sedan
    // kasta 21 av dem. Hjälten ska kännas snabb, och det här är hela skälet.
    //
    // Klämt mot [1, MAX_PRODUCTS]: en anropare får sänka taket, aldrig höja det.
    const n = Number(body?.limit);
    if (Number.isFinite(n) && n >= 1) want = Math.min(Math.floor(n), MAX_PRODUCTS);
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON body' }, 400);
  }
  if (!raw) return jsonResponse(req, { error: 'Missing url' }, 400);
  const origin = storeOriginFromUrl(raw);
  if (!origin) return jsonResponse(req, { error: 'Only public https addresses can be fetched.' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );
  const overLimit = isGuest
    ? await checkGuestUsage(admin, usageKey, identity, limits)
    : await checkUsage(admin, usageKey, identity, limits);
  if (overLimit) {
    if (isGuest && overLimit.status === 429) {
      return jsonResponse(req, {
        error: 'You have tried a few shops already. Create a free account to keep importing.',
        guest: true, signup: true,
      }, 429);
    }
    return jsonResponse(req, { error: overLimit.error, guest: isGuest }, overLimit.status);
  }

  // 🔑 BOKFÖR FÖRE ARBETET, INTE EFTER FRAMGÅNGEN.
  //
  // Första utkastet bokförde i `done()`, som bara nås när produkter hittades.
  // Mätt 2026-08-25: mina misslyckade sonderingar (butiker utan läsbara
  // produkter) kostade noll kvot — alltså kunde vem som helst peka funktionen
  // mot adresser som aldrig ger produkter och få upp till ~30 hämtningar per
  // anrop, obegränsat. Ett kostnadstak måste begränsa ARBETE, inte utfall:
  // kaskaden nedan kostar lika mycket vare sig den lyckas eller inte.
  //
  // Priset är att en handlare vars butik inte går att läsa bränner en plats av
  // sina fem. Felmeddelandet pekar därför uttryckligen på feed-dörren, som har
  // ett eget och mycket högre tak.
  if (isGuest) await recordGuestUsage(admin, usageKey, identity);
  else await recordUsage(admin, usageKey, identity);

  const startedAt = Date.now();

  // 🔑 KASKADEN BOR I `_shared/storeCascade.js` sedan 2026-11-03. Den lokala
  // proben och skalbutikspanelen kör samma kod med en annan `fetchText`; här är
  // det safeFetchText (SSRF-grind per hopp, byte-budget, timeout).
  const result = await runStoreCascade({
    origin, want, scope: storeScopeFromUrl(raw),
    fetchText: (url: string, opts: { timeoutMs: number; maxBytes: number; accept?: string; cookie?: string }) => safeFetchText(url, opts),
    // Omvägen när Shopify svarar vår IP 429 (felvakten 10 dec): samma lista via
    // Cloudflare (functions/api/store-json.js), en annan IP-pool.
    relayFetch: (url: string, opts: { timeoutMs: number; maxBytes: number; accept?: string }) =>
      safeFetchText(`${RELAY_BASE}/api/store-json?url=${encodeURIComponent(url)}`, { ...opts, accept: 'application/json' }),
  }) as CascadeOk | CascadeFail;
  const notes: string[] = result.notes;
  let engine = result.engine || '';

  if (!result.ok) {
    logFailure(result.failure, result.pages);
    return jsonResponse(req, {
      // `reason` är det klienten översätter (kort `ingest-store-shell-honest-answer`);
      // `error` står kvar som reserv för en klient som inte känner koden.
      reason: result.reason,
      error: result.error,
      notes,
    }, 422);
  }
  return done(result.platform as Platform, result.items, result.total, {
    currency: result.currency, shopName: result.shopName, coverCandidates: result.coverCandidates,
    collection: result.collection, scope: result.scope,
  });

  // Ett misslyckande utan spår är ett rykte. Samma rad som done() loggar, så
  // en butik som inte går att läsa går att spela upp i stället för att gissas.
  function logFailure(reason: string, pages = 0) {
    const host = (() => { try { return new URL(origin).host; } catch { return ''; } })();
    console.log(JSON.stringify({
      fn: 'ingest-store', v: VERSION, host, engine, reason, pages,
      guest: isGuest, elapsedMs: Date.now() - startedAt, notes,
    }));
  }

  function done(platform: Platform, items: unknown[], total: number, extra: { currency?: string; shopName?: string; coverCandidates?: string[]; collection?: string; scope?: { kind: string; handle: string; applied: boolean } } = {}) {
    if (!engine) engine = platform === 'shopify' ? 'shopify' : platform === 'woocommerce' ? 'woocommerce' : '';
    const host = (() => { try { return new URL(origin).host; } catch { return ''; } })();

    // 🔑 INSTRUMENTERING (SIL-regel 1). Fram till 2026-08-26 hade den här
    // funktionen NOLL console.log och `edge_fn_usage` ingen URL — en import som
    // gick fel gick inte att spela upp igen. Byredo-buggen (13 av 14 parfymer
    // utan bild och pris) tog en halv session att återskapa enbart för att
    // ingen visste vilken butik det var. Värden är en PUBLIK butiksadress,
    // ingen PII; produktdata loggas aldrig.
    const withLdImage = items.filter((it) => {
      const im = (it as { image?: unknown }).image;
      return typeof im === 'string' ? !!im : Array.isArray(im) ? im.length > 0 : !!im;
    }).length;
    const withOgFallback = items.filter((it) => {
      const it2 = it as { image?: unknown; __page?: { ogImage?: string } };
      const has = typeof it2.image === 'string' ? !!it2.image : Array.isArray(it2.image) ? it2.image.length > 0 : !!it2.image;
      return !has && !!it2.__page?.ogImage;
    }).length;
    console.log(JSON.stringify({
      fn: 'ingest-store', v: VERSION, host, door: platform, engine,
      products: items.length, total, withLdImage, withOgFallback,
      guest: isGuest, elapsedMs: Date.now() - startedAt, notes,
    }));

    // Bokföringen skedde före kaskaden — se kommentaren där.
    return jsonResponse(req, {
      platform, engine, host, origin, items, count: items.length, total,
      currency: extra.currency || '', shopName: extra.shopName || '',
      // Miljöbildskandidater ur HELA sortimentet, inte bara de importerade
      // raderna — se moodImageCandidates. Tom lista är ett giltigt svar.
      coverCandidates: extra.coverCandidates || [],
      // Kollektionen produkterna kom ur ('' = hela butiken).
      collection: extra.collection || '',
      // Vad hon klistrade in och om det lyddes (kort `ingest-pasted-path-all-doors`).
      scope: extra.scope || null,
      elapsedMs: Date.now() - startedAt, guest: isGuest, notes, version: VERSION,
    });
  }
});
