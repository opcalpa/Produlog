// storeCascade — butiks-URL → råa produkter, med HÄMTNINGEN som parameter.
//
// 🔑 EN KASKAD, TRE KÖRARE (Opus 2026-11-03, specs/universell-butiksdorr-2026-11-03.md).
// Fram till i dag fanns kaskaden i `ingest-store/index.ts` och en AVSKRIFT av den
// i `tools/ingest-doors-probe.mjs` ("samma ordning som index.ts"). En avskrift är
// precis den defektklass projektet blöder av: proben mätte en annan produkt än
// den vi levererar så fort index.ts ändrades. Nu kör edge-funktionen, den lokala
// proben och skalbutikspanelen (`tests/unit/shellStorePanel.test.js`) SAMMA kod;
// det enda som skiljer är `fetchText`:
//   • prod:   safeFetchText (SSRF-grind per hopp, byte-budget, timeout)
//   • proben: node-fetch direkt mot butiken (aldrig vår endpoint: gästkvoten)
//   • panelen: frusna fixturer, noll nätverk
//
// Ingen kvot, ingen loggning, inga headers här: det bor i index.ts. Ren JS så
// både Deno och node (vitest) kan importera den, som storeCrawl.js.

import {
  shopifyProductsUrl, shopifyMetaUrl, shopifyCartUrl, shopifyLocalizationCookie, cartCurrency, wooStoreProductsUrl, wooCategoriesUrl, wooCategoryId,
  looksLikeShopifyPayload, looksLikeWooPayload,
  parseSitemap, pickProductSitemaps, pickProductUrls, extractJsonLdProducts,
  sitemapsFromRobots, productLinksFromHtml, pageFallbacks, detectStoreEngine,
  groupCandidatesByPath, sampleUrlsPerGroup, keepGroups,
  ogProductFromHtml, extractEmbeddedProducts,
  hreflangLangs, marketRedirect,
} from './storeCrawl.js';

export const MAX_PRODUCTS = 24;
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
// Så många hämtade sidor utan en enda produkt räcker för domen "tomt skal".
const EMPTY_SHELL_STOP = 6;
const PAGE_TIMEOUT_MS = 8_000;
// Hur många avdelningar som provas när urvalet inte VET var produkterna bor,
// och hur många adresser som provas i varje. Hårt tak: 5 × 2 = 10 hämtningar,
// EN gång. Fable-domen 2026-09-04: gissa exakt EN adaptiv runda, sedan fråga
// ärligt efter en feed-URL i stället för att fortsätta leta. Två prov per
// avdelning är mätt i prod: med ETT prov underkändes hela avdelningen när just
// den adressen råkade vara en 404.
const SAMPLE_GROUPS = 5;
const SAMPLE_PER_GROUP = 2;
export const TOTAL_BUDGET_MS = 40_000;
const MAX_JSON_BYTES = 3 * 1024 * 1024;
const MAX_PAGE_BYTES = 1.5 * 1024 * 1024; // JSON-LD ligger i <head>; resten behövs inte
const MAX_SITEMAP_BYTES = 4 * 1024 * 1024;
// Inbäddat tillstånd (__NEXT_DATA__ m.fl.) ligger ofta SIST i dokumentet, efter
// all markup. Sidhämtningens 1,5 MB-tak klipper det på tunga sajter, så
// startsidan hämtas med ett större tak när den ska läsas för tillstånd.
const MAX_STATE_PAGE_BYTES = 4 * 1024 * 1024;
// Minst så många produkter i ett inbäddat tillstånd för att lita på det som
// KATALOG. Färre är oftare "utvalda produkter" i en karusell än sortimentet.
const MIN_EMBEDDED_CATALOG = 4;
// Så många produktlänkar måste en inklistrad undersida bära för att den ska
// gälla som urvalet. Färre är oftare en "du kanske gillar"-rad än sidans innehåll.
const MIN_SCOPED_LINKS = 3;

/**
 * Miljöbildskandidater ur HELA butikssvaret — inte bara de produkter som ryms.
 * Kort `ur-lifestyle-cut-by-product-cap`: goatlane bär 28 miljöbilder men den
 * första sitter på produkt 29 av 76, så taket på 24 rader klippte bort alla.
 * Shopify-/Woo-vägarna har hela listan i minnet från ETT anrop: noll extra
 * hämtningar. Tom lista är ett giltigt svar.
 */
export function moodImageCandidates(products) {
  const out = [];
  const seen = new Set();
  for (const p of products || []) {
    const imgs = p?.images;
    if (!Array.isArray(imgs)) continue;
    for (const im of imgs) {
      const src = typeof im === 'string' ? im : im?.src;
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

/** Miljöbilder ur JSON-LD-/og-produkter (dörr 3): bilden + sidans og:image. */
function moodFromLdItems(items) {
  const out = [];
  const seen = new Set();
  for (const it of items) {
    const urls = [];
    if (typeof it.image === 'string') urls.push(it.image);
    else if (Array.isArray(it.image)) for (const x of it.image) { if (typeof x === 'string') urls.push(x); }
    if (it.__page?.ogImage) urls.push(it.__page.ogImage);
    for (const u of urls) {
      if (!/^https?:\/\//i.test(u) || seen.has(u)) continue;
      if (!MOOD_HINT_RE.test(u.split('/').pop() || '')) continue;
      seen.add(u);
      out.push(u);
      if (out.length >= MAX_COVER_CANDIDATES) return out;
    }
  }
  return out;
}

/**
 * Kör kaskaden. `fetchText(url, { timeoutMs, maxBytes, accept })` →
 * `{ ok, status, text, finalUrl }`, samma form som safeFetchText.
 *
 * Svar vid framgång: `{ ok: true, platform, items, total, currency, shopName,
 * coverCandidates, engine, notes }`. Vid misslyckande: `{ ok: false, reason,
 * failure, pages, engine, notes, error }`, där `reason` är koden klienten
 * översätter och `failure` är loggens etikett.
 */
export async function runStoreCascade({ origin, want = MAX_PRODUCTS, fetchText, relayFetch = null, budgetMs = TOTAL_BUDGET_MS, now = () => Date.now(), collection = '', scope = null }) {
  // VAD hon klistrade in (storeScopeFromUrl), lytt av VARJE dörr (kort
  // `ingest-pasted-path-all-doors`). `collection` är 11-05:s första form.
  const sc = scope || (collection ? { kind: 'collection', handle: collection, path: `/collections/${collection}` } : { kind: 'root', handle: '', path: '/' });
  const scopeOut = { kind: sc.kind, handle: sc.handle || '', applied: false };
  const startedAt = now();
  const timeLeft = () => budgetMs - (now() - startedAt);
  const notes = [];
  if (sc.kind === 'product') notes.push('scope:product-page');
  // Marknad och språk (dom 2026-12-09, kortet `felvakt-loggen` punkt 5b–c): bara
  // ETIKETTER i notes, ingen ny gren. `hreflang:<n>` = hur många språk butiken finns
  // på; `market:redirected:<språk>` = butiken skickade vår server till en annan
  // marknad än adressen hon klistrade in (tonnfurniture.com → de., 9 dec).
  let langsNoted = false;
  const noteLangs = (html) => {
    if (langsNoted || !html) return;
    const n = hreflangLangs(html).length;
    if (n) { notes.push(`hreflang:${n}`); langsNoted = true; }
  };
  const redirected = {};
  const noteRedirect = (asked, r) => {
    const lang = r?.ok ? marketRedirect(asked, r.finalUrl, r.text) : '';
    if (lang) redirected[lang] = (redirected[lang] || 0) + 1;
  };
  const flushRedirects = () => {
    for (const [lang, n] of Object.entries(redirected)) { notes.push(`market:redirected:${lang}x${n}`); delete redirected[lang]; }
  };
  // Butiksmotorn är en ETIKETT (tolkningspanelen + telemetri), skild från
  // `platform` som styr vilken normaliserare som körs. Se detectStoreEngine.
  let engine = '';

  const ok = (platform, items, total, extra = {}) => {
    flushRedirects();
    return {
    ok: true, platform, items, total,
    currency: extra.currency || '', shopName: extra.shopName || '',
    coverCandidates: extra.coverCandidates || [],
    collection: extra.collection || '',
    scope: scopeOut,
    engine: engine || (platform === 'shopify' ? 'shopify' : platform === 'woocommerce' ? 'woocommerce' : ''),
    notes,
    };
  };

  // ── Dörr 1: Shopify ──────────────────────────────────────────────────────
  {
    // products.json, meta.json och cart.js hämtas parallellt: metan bär
    // butikens valuta och land, kundvagnen den valuta priserna faktiskt KOM i.
    const jsonOpts = { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' };
    const smallOpts = { timeoutMs: 5_000, maxBytes: 64 * 1024, accept: 'application/json' };
    // 🔑 EN KOLLEKTIONSLÄNK GER KOLLEKTIONEN (kort `ingest-collection-url-scope`).
    // Kollektionens products.json kommer i handlarens egen ordning; butikens
    // kommer i publiceringsordning. Tom eller okänd kollektion (Shopify svarar
    // 200 med en tom lista) → hela butiken, med en not, hellre än ingenting.
    let scope = sc.kind === 'collection' ? sc.handle : '';
    let [r, meta, cart] = await Promise.all([
      fetchText(shopifyProductsUrl(origin, 50, scope), jsonOpts),
      fetchText(shopifyMetaUrl(origin), smallOpts),
      fetchText(shopifyCartUrl(origin), smallOpts),
    ]);
    // 🔑 429 TILL VÅR SERVER ÄR INTE BUTIKENS SVAR TILL HENNE (tonnfurniture.com
    // 2026-12-09). Shopify begränsar delade server-IP:n; utan ett nytt försök föll
    // butiken till reservvägen, som gav fel språk och inga priser. Den snabba vägen
    // ger hemspråket och har valutarättningen, så den är värd en paus och ett försök.
    // Mätt efter deployen 9 dec: 429 är TILLFÄLLIGT (ett anrop gav 429 två gånger, nästa
    // minut svarade samma butik 200 med SEK och svenska). Två pauser, 1,5 s och 4 s:
    // reservvägen tar ändå 10–20 s och ger fel språk, så väntan är billigare.
    for (const waitMs of [1_500, 4_000]) {
      if (r.status !== 429 || timeLeft() <= 25_000) break;
      notes.push(`shopify:429:retry:${waitMs}`);
      await new Promise((ok429) => setTimeout(ok429, waitMs));
      [r, meta, cart] = await Promise.all([
        fetchText(shopifyProductsUrl(origin, 50, scope), jsonOpts),
        meta?.ok ? meta : fetchText(shopifyMetaUrl(origin), smallOpts),
        cart?.ok ? cart : fetchText(shopifyCartUrl(origin), smallOpts),
      ]);
      if (r.ok) notes.push('shopify:429:recovered');
    }
    // 🔑 429 HÄNGER PÅ SERVERNS IP, INTE PÅ TIDEN (felvakten 10 dec: Tônn svarade
    // importservern 429 i 3 av 4 importer trots båda försöken, Cloudflare fick 200
    // fyra av fyra). Då hämtas listan via omvägen (`functions/api/store-json.js`),
    // från en annan IP-pool. Bara products.json; meta och kundvagn är bonus.
    if (r.status === 429 && relayFetch && timeLeft() > 25_000) {
      notes.push('shopify:429:relay');
      const viaRelay = await relayFetch(shopifyProductsUrl(origin, 50, scope), jsonOpts).catch(() => null);
      if (viaRelay?.ok) { r = viaRelay; notes.push('shopify:429:recovered'); }
    }
    if (scope) {
      let scoped = null;
      try { scoped = r.ok ? JSON.parse(r.text) : null; } catch { /* ignore */ }
      if (looksLikeShopifyPayload(scoped)) {
        notes.push(`collection:${scope}`);
        scopeOut.applied = true;
      } else {
        notes.push(`collection:empty:${scope}`);
        scope = '';
        r = await fetchText(shopifyProductsUrl(origin), jsonOpts);
      }
    }
    if (r.ok) {
      let json = null;
      try { json = JSON.parse(r.text); } catch { /* HTML-sida med 200 = inte Shopify */ }
      if (looksLikeShopifyPayload(json)) {
        let all = json.products;
        let currency = '';
        let shopName = '';
        let country = '';
        if (meta.ok) {
          try {
            const m = JSON.parse(meta.text);
            currency = typeof m?.currency === 'string' ? m.currency : '';
            shopName = typeof m?.name === 'string' ? m.name : '';
            country = typeof m?.country === 'string' ? m.country : '';
          } catch { /* metan är en bonus, inte ett krav */ }
        }
        // 🔑 PRISERNA ÄR I DEN VALUTA SVARET ÄR I, INTE I METANS (kort
        // `ingest-price-currency-presentment`). Säger kundvagnen en annan
        // valuta än butikens egen: hämta om i butikens land. Hjälper inte det
        // heller märks priserna med den valuta de faktiskt är i — aldrig med
        // butikens på chans (det gav 140 kr för en parfym för 1 400 kr).
        const shown = cart?.ok ? cartCurrency(cart.text) : '';
        if (shown && currency && shown !== currency) {
          const cookie = shopifyLocalizationCookie(country);
          let fixed = false;
          if (cookie && timeLeft() > 10_000) {
            const [r2, cart2] = await Promise.all([
              fetchText(shopifyProductsUrl(origin, 50, scope), { ...jsonOpts, cookie }),
              fetchText(shopifyCartUrl(origin), { ...smallOpts, cookie }),
            ]);
            let json2 = null;
            try { json2 = r2.ok ? JSON.parse(r2.text) : null; } catch { /* ignore */ }
            const shown2 = cart2?.ok ? cartCurrency(cart2.text) : '';
            if (looksLikeShopifyPayload(json2) && shown2 === currency) {
              all = json2.products;
              fixed = true;
              notes.push(`currency:refetched:${country}`);
            }
          }
          // Steg tre (kort `ingest-currency-param-fallback`, mätt 2026-11-06 på
          // finelittleday.com): cookien gav fortfarande USD, men Shopifys
          // `?currency=SEK` gav kronpriserna och cart.js bekräftade dem.
          if (!fixed && timeLeft() > 10_000) {
            const [r3, cart3] = await Promise.all([
              fetchText(shopifyProductsUrl(origin, 50, scope, currency), jsonOpts),
              fetchText(shopifyCartUrl(origin, currency), smallOpts),
            ]);
            let json3 = null;
            try { json3 = r3.ok ? JSON.parse(r3.text) : null; } catch { /* ignore */ }
            const shown3 = cart3?.ok ? cartCurrency(cart3.text) : '';
            if (looksLikeShopifyPayload(json3) && shown3 === currency) {
              all = json3.products;
              fixed = true;
              notes.push(`currency:param:${currency}`);
            }
          }
          if (!fixed) {
            notes.push(`currency:presentment:${shown}`);
            currency = shown;
          }
        } else if (shown && !currency) {
          currency = shown;
        }
        if (timeLeft() > 15_000) {
          const home = await fetchText(`${origin}/`, { timeoutMs: 5_000, maxBytes: 256 * 1024, accept: 'text/html' });
          if (home.ok) noteLangs(home.text);
        }
        return ok('shopify', all.slice(0, want), all.length, { currency, shopName, coverCandidates: moodImageCandidates(all), collection: scope });
      }
    } else if (r.status === 403 || r.status === 429) {
      notes.push(`shopify:${r.status}`);
    }
  }

  // ── Dörr 2: WooCommerce Store API ────────────────────────────────────────
  if (timeLeft() > 10_000) {
    // En inklistrad Woo-kategori (`/product-category/<slug>/`) ger kategorin.
    // Store API:t filtrerar på id, så sluggen slås upp i kategorilistan först.
    // Okänd slug → hela butiken, med en not.
    if (sc.kind === 'category') {
      const cats = await fetchText(wooCategoriesUrl(origin), { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' });
      let list = null;
      try { list = cats.ok ? JSON.parse(cats.text) : null; } catch { /* inte Woo */ }
      const id = wooCategoryId(list, sc.handle);
      if (id) {
        const rc = await fetchText(wooStoreProductsUrl(origin, 50, id), { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' });
        let jc = null;
        try { jc = rc.ok ? JSON.parse(rc.text) : null; } catch { /* ignore */ }
        if (looksLikeWooPayload(jc)) {
          notes.push(`scope:category:${sc.handle}`);
          scopeOut.applied = true;
          return ok('woocommerce', jc.slice(0, want), jc.length, { coverCandidates: moodImageCandidates(jc) });
        }
      }
      if (Array.isArray(list)) notes.push(`scope:empty:${sc.handle}`);
    }
    const r = await fetchText(wooStoreProductsUrl(origin), { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_JSON_BYTES, accept: 'application/json' });
    if (r.ok) {
      let json = null;
      try { json = JSON.parse(r.text); } catch { /* inte Woo */ }
      if (looksLikeWooPayload(json)) {
        return ok('woocommerce', json.slice(0, want), json.length, { coverCandidates: moodImageCandidates(json) });
      }
    }
  }

  // ── Dörr 2a: den inklistrade SIDAN (kort `ingest-pasted-path-all-doors`) ──
  // En undersida är en avsikt: dess egna produkter går före sitemapen. Samma
  // två billiga läsare som startsidan får (inbäddat tillstånd, produktlänkar).
  // Bär sidan för få produkter läses butiken som förut, med en not.
  let scopedUrls = null;
  if (!scopeOut.applied && sc.kind !== 'root' && sc.kind !== 'product' && sc.path && sc.path !== '/' && timeLeft() > 15_000) {
    const pr = await fetchText(`${origin}${sc.path}`, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_STATE_PAGE_BYTES, accept: 'text/html' });
    if (pr.ok) {
      engine = detectStoreEngine(pr.text, null) || engine;
      const embedded = extractEmbeddedProducts(pr.text, origin);
      if (embedded.length >= MIN_EMBEDDED_CATALOG) {
        notes.push(`scope:page:embedded:${embedded.length}`);
        scopeOut.applied = true;
        const items = embedded.slice(0, want);
        return ok('jsonld', items, embedded.length, { coverCandidates: moodFromLdItems(items) });
      }
      const links = [...new Set(productLinksFromHtml(pr.text, origin))];
      if (links.length >= MIN_SCOPED_LINKS) {
        scopedUrls = pickProductUrls(links, want);
        if (scopedUrls.urls.length) {
          notes.push(`scope:page:${links.length}`);
          scopeOut.applied = true;
        } else scopedUrls = null;
      }
    }
    if (!scopeOut.applied) notes.push(`scope:empty:${sc.kind}`);
  }

  // ── Dörr 2b: startsidans inbäddade tillstånd (skalbutik A) ────────────────
  // 🔑 Kort `ingest-cheap-readers`, läsare 2. Next/Nuxt-butiker serverar ofta
  // hela listningen som JSON i `__NEXT_DATA__` redan i första svaret: EN
  // hämtning ger då sortimentet utan en enda produktsida. Startsidan hämtas
  // ändå längre ned (skörden), så kostnaden är en hämtning tidigare, inte en
  // extra. Under MIN_EMBEDDED_CATALOG litar vi inte på det som katalog.
  let homeHtml = null;
  if (!scopedUrls && timeLeft() > 20_000) {
    const r = await fetchText(`${origin}/`, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_STATE_PAGE_BYTES, accept: 'text/html' });
    if (r.ok) {
      homeHtml = r.text;
      noteLangs(r.text);
      noteRedirect(`${origin}/`, r);
      engine = detectStoreEngine(r.text, null) || engine;
      const embedded = extractEmbeddedProducts(r.text, origin);
      if (embedded.length >= MIN_EMBEDDED_CATALOG) {
        notes.push(`via:embedded:${embedded.length}`);
        const items = embedded.slice(0, want);
        return ok('jsonld', items, embedded.length, { coverCandidates: moodFromLdItems(items) });
      }
    }
  }

  // ── Dörr 3: sitemap → produktsidor → JSON-LD ──────────────────────────────
  let productUrls = scopedUrls ? scopedUrls.urls : [];
  let total = scopedUrls ? scopedUrls.total : 0;

  // Butikens EGEN utpekning först: robots.txt är den standardiserade vägen att
  // hitta en sitemap (tekla.com har ingen /sitemap.xml men pekar ut
  // /assets/sitemap.xml i robots).
  const robots = scopedUrls ? { ok: false } : await fetchText(`${origin}/robots.txt`, { timeoutMs: 5_000, maxBytes: 256 * 1024, accept: 'text/plain' });
  const robotsSitemaps = robots.ok ? sitemapsFromRobots(robots.text) : [];

  for (const smUrl of [...robotsSitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/sitemap/products.xml`]) {
    if (scopedUrls || timeLeft() < 12_000) break;
    const r = await fetchText(smUrl, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_SITEMAP_BYTES, accept: 'application/xml, text/xml' });
    if (!r.ok) continue;
    const { isIndex, urls } = parseSitemap(r.text);
    if (!urls.length) continue;
    let pageUrls = urls;
    if (isIndex) {
      const subs = pickProductSitemaps(urls, MAX_SITEMAPS);
      const fetched = await Promise.all(subs.map((u) =>
        fetchText(u, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_SITEMAP_BYTES, accept: 'application/xml, text/xml' })));
      pageUrls = fetched.filter((f) => f.ok).flatMap((f) => parseSitemap(f.text).urls);
    }
    const picked = pickProductUrls(pageUrls, want);
    if (!picked.urls.length) continue;

    // 🔑 ETT STICKPROV I STÄLLET FÖR EN GISSNING (kort `ingest-learn-product-path`).
    // `matched: false` = ingen adress bar produktmönstret. Det som DÖR av att
    // listas kan MÄTAS: hämta två sidor ur var och en av de största
    // avdelningarna och behåll de avdelningar som faktiskt bar en produkt.
    // Frekvens duger inte som signal (asket: /journal/ 71 sidor, /mens/ 38).
    if (!picked.matched && timeLeft() > 20_000) {
      const groups = groupCandidatesByPath(pageUrls);
      if (groups.length > 1) {
        const probes = sampleUrlsPerGroup(groups, SAMPLE_GROUPS, SAMPLE_PER_GROUP);
        const verdicts = await Promise.all(probes.map(async (p) => {
          const r = await fetchText(p.url, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
          // Ett misslyckat prov måste kunna säga VARFÖR: "hämtningen nekades"
          // (botskydd) och "sidan bar ingen produkt" är olika problem.
          const why = !r.ok ? `http${r.status || 0}` : (pageYield(r.text, r.finalUrl || p.url).any ? 'ok' : 'no-ld');
          return { key: p.key, hasProduct: why === 'ok', why };
        }));
        // EN träff räcker för att godkänna en avdelning: stickprov, inte inventering.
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
        // En tom inlärning får aldrig göra resultatet SÄMRE än gissningen. Men
        // den säger VAD som hände: `learn:none:http403x10` är ett botskydd,
        // `learn:none:no-ldx10` en butik utan strukturerad data.
        const tally = {};
        for (const v of verdicts) tally[v.why] = (tally[v.why] || 0) + 1;
        notes.push('learn:none:' + Object.entries(tally).map(([k, n]) => `${k}x${n}`).join(','));
      }
    }

    productUrls = picked.urls;
    total = picked.total;
    break;
  }

  // Sista utvägen: skörda produktlänkar ur startsidan (och de vanligaste
  // "alla produkter"-sidorna). Startsidan återanvänds om dörr 2b redan hämtat den.
  if (!productUrls.length && timeLeft() > 12_000) {
    const harvested = [];
    for (const path of ['/', '/collections/all', '/shop', '/products']) {
      if (harvested.length >= want || timeLeft() < 10_000) break;
      if (path === '/' && homeHtml != null) { harvested.push(...productLinksFromHtml(homeHtml, origin)); continue; }
      const r = await fetchText(`${origin}${path}`, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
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
    // Samma regel som före utlyftet: varje not här betyder att något nekade oss.
    const reason = notes.length ? 'blocked' : 'no-products';
    return {
      ok: false, failure: 'no-product-urls', reason, pages: 0, engine, notes,
      error: reason === 'blocked'
        ? 'That shop blocks automated visitors. Paste your product feed URL instead (Google Merchant Center → Feeds).'
        : 'We could not find any products at that address. Try the shop\'s homepage, or paste a product feed URL — that door has a much higher limit.',
    };
  }

  // Hämta sidorna med begränsad samtidighet: snällt mot butiken, och en
  // långsam sida får inte hålla de andra gisslan.
  const items = [];
  // Hur hämtningarna gick, för att felet ska kunna säga VARFÖR det blev tomt.
  // 200 utan produkt = butiken ritar sitt innehåll i webbläsaren (vanbruun.com
  // 2026-11-03: 24 av 24 tomma skal). Nekade sidor = botskydd.
  let pagesOk = 0;
  let pagesFailed = 0;
  const sources = {};
  // 🔑 LISTNINGSSIDOR ÄR GULD (asket.com 2026-11-03: EN sida bar 57 produkter i
  // sitt tillstånd). En sida som bär en hel lista ger alla sina produkter, inte
  // bara den som matchar sidans rubrik. Poolen fyller upp efter produktsidorna.
  const pool = [];
  const poolSeen = new Set();
  let cursor = 0;
  async function worker() {
    while (cursor < productUrls.length && timeLeft() > 3_000) {
      // Ett tomt skal är ett tomt skal: har de första sidorna varken produkt
      // eller lista bär de övriga det inte heller (careofcarl.se 2026-11-30:
      // 24 av 24 tomma, 13 s innan golvet fick börja). Golvet tar över.
      if (pagesOk >= EMPTY_SHELL_STOP && !items.length && !pool.length) break;
      const u = productUrls[cursor++];
      const r = await fetchText(u, { timeoutMs: PAGE_TIMEOUT_MS, maxBytes: MAX_PAGE_BYTES, accept: 'text/html' });
      if (!r.ok) { pagesFailed++; continue; }
      pagesOk++;
      if (!engine) engine = detectStoreEngine(r.text, null);
      noteLangs(r.text);
      noteRedirect(u, r);
      const y = pageYield(r.text, r.finalUrl || u);
      if (y.item) {
        items.push(y.item);
        sources[y.item.__source] = (sources[y.item.__source] || 0) + 1;
      }
      for (const p of y.listing) {
        const key = `${p.name.toLowerCase()}|${p.image[0]}`;
        if (poolSeen.has(key)) continue;
        poolSeen.add(key);
        pool.push({ ...p, __page: {}, __source: 'listing' });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, productUrls.length) }, worker));
  // Fyll upp med listningarnas produkter, utan dubbletter mot produktsidorna.
  if (items.length < want && pool.length) {
    const have = new Set(items.map((it) => String(it.name || '').toLowerCase()));
    let added = 0;
    for (const p of pool) {
      if (items.length >= want) break;
      if (have.has(p.name.toLowerCase())) continue;
      have.add(p.name.toLowerCase());
      items.push(p);
      added++;
    }
    if (added) sources.listing = added;
    total = Math.max(total, pool.length);
  }
  for (const [k, n] of Object.entries(sources)) if (k !== 'ld') notes.push(`src:${k}x${n}`);
  flushRedirects();

  if (!items.length) {
    // 🔑 "We found product pages" fick en ny användare att tro att LÄNKEN var
    // nästan rätt och börja prova undersidor (Calle 2026-11-03, vanbruun.com).
    // Kaskaden läser alltid hela butiken från roten, så ingen undersida hade
    // hjälpt. Koden säger vad som faktiskt hände.
    const reason = pagesOk > 0 && pagesOk >= pagesFailed ? 'client-rendered' : 'blocked';
    notes.push(`pages:${productUrls.length}`, `ok:${pagesOk}`, `failed:${pagesFailed}`);
    return {
      ok: false, failure: 'no-product-data', reason, pages: productUrls.length, engine, notes,
      error: reason === 'client-rendered'
        ? 'Your shop builds its pages in the browser, so our reader only sees an empty shell. There is nothing wrong with your link. Paste a product feed URL or upload a spreadsheet instead.'
        : 'That shop blocks automated visitors. Paste your product feed URL instead (Google Merchant Center → Feeds).',
    };
  }
  // Miljöbilder även för dörr 3: sidorna är redan hämtade, noll extra kostnad.
  return ok('jsonld', items, total, { coverCandidates: moodFromLdItems(items) });
}

// Namn för jämförelse: gemener, bara bokstäver och siffror, före första "|".
const norm = (s) => String(s || '').toLowerCase().split('|')[0].replace(/[^a-z0-9åäöæøéü]+/g, ' ').trim();

/**
 * EN produktsida → EN rå produkt i JSON-LD-form, eller null.
 *
 * Tre läsare i fallande pålitlighet, och den första som svarar vinner:
 *   1. JSON-LD Product (schema.org) — butikens egen strukturerade utsaga
 *   2. inbäddat tillstånd (__NEXT_DATA__ m.fl.) — den produkt vars namn
 *      matchar sidans og:title/h1, aldrig "första bästa" (karuseller!)
 *   3. og-produkt — `og:type=product` eller `product:price:amount` på sidan
 * `__source` (ld | embedded | og) följer med så normaliseringen och loggen vet.
 */
export function productFromPage(html, url) {
  const page = pageFallbacks(html);
  const ld = extractJsonLdProducts(html);
  if (ld.length) return { ...ld[0], url: ld[0].url || url, __page: page, __source: 'ld' };

  const embedded = extractEmbeddedProducts(html, url);
  if (embedded.length) {
    const want = norm(page.ogTitle || page.h1);
    const match = want ? embedded.find((p) => want.includes(norm(p.name)) || norm(p.name).includes(want)) : null;
    const pick = match || (embedded.length === 1 ? embedded[0] : null);
    if (pick) return { ...pick, url: pick.url || url, __page: page, __source: 'embedded' };
  }

  const og = ogProductFromHtml(html);
  if (og) return { ...og, url: og.url || url, __page: page, __source: 'og' };
  return null;
}

/**
 * Vad EN sida ger: en produkt (produktsidan) och/eller en lista (en
 * listningssida vars tillstånd bär minst MIN_EMBEDDED_CATALOG produkter).
 */
export function pageYield(html, url) {
  const item = productFromPage(html, url);
  const embedded = extractEmbeddedProducts(html, url);
  const listing = embedded.length >= MIN_EMBEDDED_CATALOG ? embedded : [];
  return { item, listing, any: !!item || listing.length > 0 };
}

