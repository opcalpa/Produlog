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
  sitemapsFromRobots, productLinksFromHtml, pageFallbacks, detectStoreEngine,
  groupCandidatesByPath, sampleUrlsPerGroup, keepGroups,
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

const VERSION = 'ingest-store:v9-reason-codes';
const MAX_PRODUCTS = 24;
// Hur många miljöbildskandidater som följer med svaret. Omslaget behöver EN;
// de övriga finns för att den första kan vara otillgänglig.
const MAX_COVER_CANDIDATES = 8;

// 🔑 SAMMA MÖNSTER SOM KLIENTENS `MOOD_HINT_RE` (src/agent/coverCandidates.js).
//
// Det här är en MEDVETEN DUBBLETT och den enda i vägen: en Deno-funktion kan
// inte importera ur src/. Paritetstestet `moodPatternParity` i tests/unit läser
// båda källorna och fäller varje avvikelse — utan det hade de två listorna
// glidit isär tyst, vilket är precis den defektklass hela projektet blöder av.
// Ändras den ena MÅSTE den andra ändras i samma commit.
const MOOD_HINT_RE = /lifestyle|campaign|editorial|moodboard|mood[-_]|model|hero|worn|on[-_]?body|action|ambience|interior|milj(o|ö)/i;

const MAX_SITEMAPS = 3;
const CONCURRENCY = 6;
const PAGE_TIMEOUT_MS = 8_000;
// Hur många avdelningar som provas när urvalet inte VET var produkterna bor,
// och hur många adresser som provas i varje. Hårt tak: 5 × 2 = 10 hämtningar,
// EN gång, priset för att en butik ska gå från noll produkter till hela
// sortimentet. Fable-domen 2026-09-04: gissa exakt EN adaptiv runda, sedan
// fråga ärligt efter en feed-URL i stället för att fortsätta leta.
// Två prov per avdelning är mätt i prod, inte valt: med ETT prov underkändes
// hela avdelningen när just den adressen råkade vara en 404.
const SAMPLE_GROUPS = 5;
const SAMPLE_PER_GROUP = 2;
const TOTAL_BUDGET_MS = 40_000;
const MAX_JSON_BYTES = 3 * 1024 * 1024;
const MAX_PAGE_BYTES = 1.5 * 1024 * 1024; // JSON-LD ligger i <head>; resten behövs inte
const MAX_SITEMAP_BYTES = 4 * 1024 * 1024;
// Fältnamnen MÅSTE matcha UsageLimits (dailyPerUser/monthlyGlobal) — se ingest-feed.
const LIMITS = { dailyPerUser: 30, monthlyGlobal: 3000 };
const GUEST_LIMITS = { dailyPerUser: 5, monthlyGlobal: 500 };

/**
 * Miljöbildskandidater ur HELA butikssvaret — inte bara de produkter som ryms.
 *
 * 🔑 KORTET `ur-lifestyle-cut-by-product-cap` (Calle 2026-09-03: omslaget bar en
 * packshot fast butiken är full av kampanjbilder).
 *
 * MÄTT på goatlane.com: feeden bär 76 produkter och 28 bilder som handlaren
 * själv döpt till `*_Lifestyle_*`. Klientens miljöbildsregel fungerade — den
 * fick bara aldrig något att välja på, för `MAX_PRODUCTS = 24` klipper
 * tabellen vid produkt 24 och den FÖRSTA miljöbilden sitter på produkt 29 av
 * 76. Antal som överlevde in i katalogen: noll. Fem produkter till hade räckt.
 *
 * Taket rörs INTE — det är där för budgeten (dörr 3 hämtar en sida PER produkt).
 * Men bildskörden behöver inte lyda under det: Shopify- och Woo-vägarna har
 * redan HELA listan i minnet från ETT anrop, så det här kostar noll extra
 * hämtningar och noll extra budget. Bara raderna är begränsade av taket;
 * omslagets urval slutar vara gisslan under det.
 *
 * Källneutralt: JSON-LD-vägen (dörr 3) har ingen full lista och skickar inget.
 * Tom lista är ett giltigt svar.
 */
function moodImageCandidates(products: unknown[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of products || []) {
    const imgs = (p as { images?: unknown }).images;
    if (!Array.isArray(imgs)) continue;
    for (const im of imgs) {
      const src = typeof im === 'string' ? im : (im as { src?: unknown })?.src;
      if (typeof src !== 'string' || !src) continue;
      if (!/^https?:\/\//i.test(src)) continue;
      const name = src.split('/').pop() || '';
      if (!MOOD_HINT_RE.test(name)) continue;
      if (seen.has(src)) continue;
      seen.add(src);
      out.push(src);
      if (out.length >= MAX_COVER_CANDIDATES) return out;
    }
  }
  return out;
}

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
  // Butiksmotorn är en ETIKETT (tolkningspanelen + telemetri), skild från
  // `platform` som styr vilken normaliserare som körs. Se detectStoreEngine.
  let engine = '';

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
        return done('shopify', all.slice(0, want), all.length, { currency, shopName, coverCandidates: moodImageCandidates(all) });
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
        return done('woocommerce', all.slice(0, want), all.length, { coverCandidates: moodImageCandidates(all) });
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
    if (!picked.urls.length) continue;

    // 🔑 ETT STICKPROV I STÄLLET FÖR EN GISSNING (kortet
    // `ingest-learn-product-path`, Calle 2026-09-04: "vi måste hitta rätt i så
    // när 10 fall av 10").
    //
    // `matched: false` betyder att INGEN adress bar produktmönstret — butiken
    // lägger produkterna någon annanstans, och listan är då bara "allt som inte
    // är uppenbart fel". Mätt samma dag blev det noll produkter på fem butiker:
    // stutterheim tog `/site-status` (× 12 språk, först i en sitemap med 10 188
    // adresser), asket tog `/sourcing` och `/support/returns-exchanges`.
    //
    // Negativlistan ovan räckte inte, och kunde inte räcka: ingen lista kan
    // förutse `/sourcing` eller `/garment-care`. Det som DOG av att listas kan
    // i stället MÄTAS — hämta en sida ur var och en av de största avdelningarna
    // och behåll de avdelningar som faktiskt bar en produkt.
    //
    // Frekvens duger inte som signal: hos asket är `/journal/` störst (71 sidor)
    // medan produkterna ligger i `/mens/` (38). Grupperna sprider bara provet.
    //
    // Kostnadstak: SAMPLE_GROUPS hämtningar, en gång, och bara i det osäkra
    // läget. Ett Shopify-svar har redan lämnat funktionen långt innan.
    if (!picked.matched && timeLeft() > 20_000) {
      const groups = groupCandidatesByPath(pageUrls);
      if (groups.length > 1) {
        const probes = sampleUrlsPerGroup(groups, SAMPLE_GROUPS, SAMPLE_PER_GROUP);
        const verdicts = await Promise.all(probes.map(async (p) => {
          const r = await safeFetchText(p.url, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
          // 🔑 ETT MISSLYCKAT PROV MÅSTE KUNNA SÄGA VARFÖR (samma läxa som
          // `adoptSiteLogo` fick samma dag: en tyst utgång är en händelse som
          // aldrig kan undersökas). "Hämtningen nekades" och "sidan bar ingen
          // produkt" är helt olika problem — det första är ett botskydd mot vår
          // server, det andra en butik vars sidor saknar JSON-LD. Utan den
          // skillnaden i svaret är nästa felsökning en gissningslek: mätt
          // 2026-09-04 gav stutterheim.com `learn:none` i prod men
          // `learned:women+accessories+men` från en svensk hemmaanslutning, och
          // ingenting i svaret kunde skilja de två fallen åt.
          const why = !r.ok ? `http${r.status || 0}` : (extractJsonLdProducts(r.text).length ? 'ok' : 'no-ld');
          return { key: p.key, hasProduct: why === 'ok', why };
        }));
        // EN träff räcker för att godkänna en avdelning: proven är stickprov,
        // inte en fullständig inventering.
        const good = [...new Set(verdicts.filter((v) => v.hasProduct).map((v) => v.key))];
        if (good.length) {
          const learned = pickProductUrls(keepGroups(pageUrls, good), want);
          if (learned.urls.length) {
            productUrls = learned.urls;
            total = learned.total;
            notes.push(`learned:${good.join('+')}`);
            break;
          }
        }
        // Inget prov bar en produkt → behåll det tidigare urvalet. En tom
        // inlärning får aldrig göra resultatet SÄMRE än gissningen. Men den ska
        // säga VAD som hände: `learn:none:http403x10` är ett botskydd,
        // `learn:none:no-ldx10` är en butik utan strukturerad data.
        const tally: Record<string, number> = {};
        for (const v of verdicts) tally[v.why] = (tally[v.why] || 0) + 1;
        notes.push('learn:none:' + Object.entries(tally).map(([k, n]) => `${k}x${n}`).join(','));
      }
    }

    productUrls = picked.urls;
    total = picked.total;
    break;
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
    logFailure('no-product-urls');
    return jsonResponse(req, {
      // `reason` är det klienten översätter (kort `ingest-store-shell-honest-answer`);
      // `error` står kvar som reserv för en klient som inte känner koden.
      reason: notes.length ? 'blocked' : 'no-products',
      error: notes.length
        ? 'That shop blocks automated visitors. Paste your product feed URL instead (Google Merchant Center → Feeds).'
        : 'We could not find any products at that address. Try the shop\'s homepage, or paste a product feed URL — that door has a much higher limit.',
      notes,
    }, 422);
  }

  // Hämta sidorna med begränsad samtidighet: snällt mot butiken, och en
  // långsam sida får inte hålla de andra gisslan.
  const items: unknown[] = [];
  // Hur hämtningarna gick, för att felet ska kunna säga VARFÖR det blev tomt.
  // Sidor som svarade 200 men inte bar en produkt = butiken ritar sitt innehåll
  // i webbläsaren (mätt på vanbruun.com 2026-11-03: 24 av 24 sidor var tomma
  // skal). Sidor som nekades = botskydd. Det är helt olika besked till handlaren.
  let pagesOk = 0;
  let pagesFailed = 0;
  let cursor = 0;
  async function worker() {
    while (cursor < productUrls.length && timeLeft() > 3_000) {
      const u = productUrls[cursor++];
      const r = await safeFetchText(u, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
      if (!r.ok) { pagesFailed++; continue; }
      pagesOk++;
      if (!engine) engine = detectStoreEngine(r.text, null);
      const found = extractJsonLdProducts(r.text);
      // 🔑 `__page` bär sidans EGNA uppgifter (og:image, og:title, h1) vidare
      // till normaliseringen. Utan det kan storeProducts.js aldrig rädda en
      // produkt vars JSON-LD är mager — och på Magento är den ofta det: mätt
      // på byredo.com 2026-08-26 saknade 13 av 14 parfymsidor både bild och
      // pris i JSON-LD-noden vi läste. Sidan hade dem, vi tittade bara aldrig.
      if (found.length) {
        items.push({
          ...(found[0] as object),
          url: (found[0] as { url?: string }).url || r.finalUrl,
          __page: pageFallbacks(r.text),
        });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, productUrls.length) }, worker));

  if (!items.length) {
    logFailure('no-product-data', productUrls.length);
    // 🔑 "We found product pages" fick en ny användare att tro att LÄNKEN var
    // nästan rätt och börja prova undersidor (Calle 2026-11-03, vanbruun.com).
    // Servern läser alltid hela butiken från roten, så ingen undersida hade
    // hjälpt. Koden säger vad som faktiskt hände.
    const reason = pagesOk > 0 && pagesOk >= pagesFailed ? 'client-rendered' : 'blocked';
    return jsonResponse(req, {
      reason,
      error: reason === 'client-rendered'
        ? 'Your shop builds its pages in the browser, so our reader only sees an empty shell. There is nothing wrong with your link. Paste a product feed URL or upload a spreadsheet instead.'
        : 'That shop blocks automated visitors. Paste your product feed URL instead (Google Merchant Center → Feeds).',
      notes: [...notes, `pages:${productUrls.length}`, `ok:${pagesOk}`, `failed:${pagesFailed}`],
    }, 422);
  }
  // 🔑 MILJÖBILDER ÄVEN FÖR DÖRR 3 (Calle 2026-09-04: "tar vi med sannolikhet in
  // alla komponenter nu?"). Shopify- och Woo-dörrarna har skickat
  // `coverCandidates` sedan 2026-09-03, men den här dörren skickade inget alls —
  // så varje icke-Shopify-butik fick ett omslag utan miljöbild, oavsett hur
  // många kampanjbilder sajten bar.
  //
  // Källan är annorlunda men gratis: dörr 3 har redan HÄMTAT varje produktsida,
  // så bilderna ligger i `items` (JSON-LD:s `image` + sidans `og:image`).
  // Noll extra hämtningar, samma `MOOD_HINT_RE` som de andra dörrarna.
  const jsonLdCovers: string[] = [];
  const seenCover = new Set<string>();
  for (const it of items as Array<{ image?: unknown; __page?: { ogImage?: string } }>) {
    const urls: string[] = [];
    if (typeof it.image === 'string') urls.push(it.image);
    else if (Array.isArray(it.image)) for (const x of it.image) { if (typeof x === 'string') urls.push(x); }
    if (it.__page?.ogImage) urls.push(it.__page.ogImage);
    for (const u of urls) {
      if (!/^https?:\/\//i.test(u) || seenCover.has(u)) continue;
      if (!MOOD_HINT_RE.test(u.split('/').pop() || '')) continue;
      seenCover.add(u);
      jsonLdCovers.push(u);
      if (jsonLdCovers.length >= MAX_COVER_CANDIDATES) break;
    }
    if (jsonLdCovers.length >= MAX_COVER_CANDIDATES) break;
  }
  return done('jsonld', items, total, { coverCandidates: jsonLdCovers });

  // Ett misslyckande utan spår är ett rykte. Samma rad som done() loggar, så
  // en butik som inte går att läsa går att spela upp i stället för att gissas.
  function logFailure(reason: string, pages = 0) {
    const host = (() => { try { return new URL(origin).host; } catch { return ''; } })();
    console.log(JSON.stringify({
      fn: 'ingest-store', v: VERSION, host, engine, reason, pages,
      guest: isGuest, elapsedMs: Date.now() - startedAt, notes,
    }));
  }

  function done(platform: Platform, items: unknown[], total: number, extra: { currency?: string; shopName?: string; coverCandidates?: string[] } = {}) {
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
      elapsedMs: Date.now() - startedAt, guest: isGuest, notes, version: VERSION,
    });
  }
});
