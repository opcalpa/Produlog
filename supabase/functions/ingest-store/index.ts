import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest } from "../_shared/guards.js"
import { safeFetchText } from "../_shared/safeFetch.ts"
import {
  storeOriginFromUrl, shopifyProductsUrl, shopifyMetaUrl, wooStoreProductsUrl,
  looksLikeShopifyPayload, looksLikeWooPayload,
  parseSitemap, pickProductSitemaps, pickProductUrls, extractJsonLdProducts,
  sitemapsFromRobots, productLinksFromHtml,
} from "../_shared/storeCrawl.js"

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

const VERSION = 'ingest-store:v5-limit';
const MAX_PRODUCTS = 24;
const MAX_SITEMAPS = 3;
const CONCURRENCY = 6;
const PAGE_TIMEOUT_MS = 8_000;
const TOTAL_BUDGET_MS = 40_000;
const MAX_JSON_BYTES = 3 * 1024 * 1024;
const MAX_PAGE_BYTES = 1.5 * 1024 * 1024; // JSON-LD ligger i <head>; resten behövs inte
const MAX_SITEMAP_BYTES = 4 * 1024 * 1024;
// Fältnamnen MÅSTE matcha UsageLimits (dailyPerUser/monthlyGlobal) — se ingest-feed.
const LIMITS = { dailyPerUser: 30, monthlyGlobal: 3000 };
const GUEST_LIMITS = { dailyPerUser: 5, monthlyGlobal: 500 };

type Platform = 'shopify' | 'woocommerce' | 'jsonld';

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
  const timeLeft = () => TOTAL_BUDGET_MS - (Date.now() - startedAt);
  const notes: string[] = [];

  // ── Dörr 1: Shopify ──────────────────────────────────────────────────────
  {
    // products.json och meta.json hämtas parallellt: metan kostar inget extra i
    // väntetid och bär valutan som produktlistan saknar.
    const [r, meta] = await Promise.all([
      safeFetchText(shopifyProductsUrl(origin), { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' }),
      safeFetchText(shopifyMetaUrl(origin), { timeoutMs: 5_000, maxBytes: 64 * 1024, accept: 'application/json' }),
    ]);
    if (r.ok) {
      let json: unknown = null;
      try { json = JSON.parse(r.text); } catch { /* HTML-sida med 200 = inte Shopify */ }
      if (looksLikeShopifyPayload(json)) {
        const all = (json as { products: unknown[] }).products;
        let currency = '';
        let shopName = '';
        if (meta.ok) {
          try {
            const m = JSON.parse(meta.text);
            currency = typeof m?.currency === 'string' ? m.currency : '';
            shopName = typeof m?.name === 'string' ? m.name : '';
          } catch { /* metan är en bonus, inte ett krav */ }
        }
        return done('shopify', all.slice(0, want), all.length, { currency, shopName });
      }
    } else if (r.status === 403 || r.status === 429) {
      notes.push(`shopify:${r.status}`);
    }
  }

  // ── Dörr 2: WooCommerce Store API ────────────────────────────────────────
  if (timeLeft() > 10_000) {
    const r = await safeFetchText(wooStoreProductsUrl(origin), { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' });
    if (r.ok) {
      let json: unknown = null;
      try { json = JSON.parse(r.text); } catch { /* inte Woo */ }
      if (looksLikeWooPayload(json)) {
        const all = json as unknown[];
        return done('woocommerce', all.slice(0, want), all.length);
      }
    }
  }

  // ── Dörr 3: sitemap → produktsidor → JSON-LD ──────────────────────────────
  let productUrls: string[] = [];
  let total = 0;

  // Butikens EGEN utpekning först: robots.txt är den standardiserade vägen att
  // hitta en sitemap, och gissningarna nedan är fallbacken. Mätt 2026-08-25:
  // tekla.com har ingen /sitemap.xml men pekar ut /assets/sitemap.xml i robots.
  const robotsSitemaps: string[] = await (async () => {
    const r = await safeFetchText(`${origin}/robots.txt`, { timeoutMs: 5_000, maxBytes: 256 * 1024, accept: 'text/plain' });
    return r.ok ? sitemapsFromRobots(r.text) : [];
  })();

  for (const smUrl of [...robotsSitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/sitemap/products.xml`]) {
    if (timeLeft() < 12_000) break;
    const r = await safeFetchText(smUrl, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_SITEMAP_BYTES, accept: 'application/xml, text/xml' });
    if (!r.ok) continue;
    const { isIndex, urls } = parseSitemap(r.text);
    if (!urls.length) continue;
    let pageUrls = urls;
    if (isIndex) {
      const subs = pickProductSitemaps(urls, MAX_SITEMAPS);
      const fetched = await Promise.all(subs.map((u) =>
        safeFetchText(u, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_SITEMAP_BYTES, accept: 'application/xml, text/xml' })));
      pageUrls = fetched.filter((f) => f.ok).flatMap((f) => parseSitemap(f.text).urls);
    }
    const picked = pickProductUrls(pageUrls, want);
    if (picked.urls.length) { productUrls = picked.urls; total = picked.total; break; }
  }

  // Sista utvägen: skörda produktlänkar ur startsidan (och den vanligaste
  // "alla produkter"-sidan). Små butiker — vår ICP — länkar ofta hela
  // sortimentet direkt, och då finns ingen anledning att ge upp.
  if (!productUrls.length && timeLeft() > 12_000) {
    const harvested: string[] = [];
    for (const path of ['/', '/collections/all', '/shop', '/products']) {
      if (harvested.length >= want || timeLeft() < 10_000) break;
      const r = await safeFetchText(`${origin}${path}`, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
      if (r.ok) harvested.push(...productLinksFromHtml(r.text, origin));
    }
    if (harvested.length) {
      const picked = pickProductUrls([...new Set(harvested)], want);
      productUrls = picked.urls;
      total = picked.total;
      notes.push('via:homepage');
    }
  }

  if (!productUrls.length) {
    return jsonResponse(req, {
      error: notes.length
        ? 'That shop blocks automated visitors. Paste your product feed URL instead (Google Merchant Center → Feeds).'
        : 'We could not find any products at that address. Try the shop\'s homepage, or paste a product feed URL — that door has a much higher limit.',
      notes,
    }, 422);
  }

  // Hämta sidorna med begränsad samtidighet: snällt mot butiken, och en
  // långsam sida får inte hålla de andra gisslan.
  const items: unknown[] = [];
  let cursor = 0;
  async function worker() {
    while (cursor < productUrls.length && timeLeft() > 3_000) {
      const u = productUrls[cursor++];
      const r = await safeFetchText(u, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
      if (!r.ok) continue;
      const found = extractJsonLdProducts(r.text);
      if (found.length) items.push({ ...(found[0] as object), url: (found[0] as { url?: string }).url || r.finalUrl });
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, productUrls.length) }, worker));

  if (!items.length) {
    return jsonResponse(req, {
      error: 'We found product pages but could not read product data from them. Paste your product feed URL instead.',
      notes: [...notes, `pages:${productUrls.length}`],
    }, 422);
  }
  return done('jsonld', items, total);

  function done(platform: Platform, items: unknown[], total: number, extra: { currency?: string; shopName?: string } = {}) {
    // Bokföringen skedde före kaskaden — se kommentaren där.
    return jsonResponse(req, {
      platform, origin, items, count: items.length, total,
      currency: extra.currency || '', shopName: extra.shopName || '',
      elapsedMs: Date.now() - startedAt, guest: isGuest, notes, version: VERSION,
    });
  }
});
