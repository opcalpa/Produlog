// Mäter PRODUKTKÄRNAN — med vår egen dörrlogik, inte en kopia av den.
//
// Calle 2026-09-04: "produkterna, datan plus produktbilder är ju kärnan i
// Produlog, allt annat vi får över det är bonus." Den första matrisen
// (specs/plattformstest-2026-09-04.md) gav produkter 4/9 — men den siffran mätte
// en förenklad harness med EN dörr. Vår import har tre. Att prioritera kärnan på
// den siffran hade varit att bygga på sand.
//
// Därför importeras hjälparna RAKT UR `supabase/functions/_shared/storeCrawl.js`
// och dörrarna körs i samma ordning som `ingest-store/index.ts`:
//   1. Shopify /products.json
//   2. WooCommerce Store API
//   3. sitemap → produktsidor → JSON-LD  (robots → sitemap → startsida)
// Butikerna kontaktas direkt, aldrig vår egen endpoint: gästkvoten är 5/dygn per
// IP och delas av curl och Chrome ([reference_guest_quota_measurement]).
//
//   node tools/ingest-doors-probe.mjs goatlane.com teklafabrics.com …

import {
  storeOriginFromUrl, shopifyProductsUrl, wooStoreProductsUrl,
  looksLikeShopifyPayload, looksLikeWooPayload,
  parseSitemap, pickProductSitemaps, sitemapsFromRobots,
  productLinksFromHtml, pickProductUrls, extractJsonLdProducts,
  pageFallbacks, detectStoreEngine,
  groupCandidatesByPath, sampleUrlsPerGroup, keepGroups,
} from '../supabase/functions/_shared/storeCrawl.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
const WANT = 24;                       // samma tak som MAX_PRODUCTS i ingest-store
const MOOD = /(lifestyle|campaign|lookbook|editorial|mood|_env|wearing|model)/i;

async function grab(url, { timeout = 15000, accept = 'text/html' } = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ac.signal, redirect: 'follow' });
    const text = res.ok ? await res.text() : '';
    return { ok: res.ok, status: res.status, text, finalUrl: res.url || url };
  } catch (e) {
    return { ok: false, status: 0, text: '', error: e.name, finalUrl: url };
  } finally {
    clearTimeout(t);
  }
}

const imagesOf = (p) => (p?.images || p?.media || (p?.image ? [p.image] : []) || []);
const srcOf = (i) => (typeof i === 'string' ? i : i?.src || i?.url || i?.thumbnail?.src || '');

function tally(products) {
  let imgs = 0, mood = 0, priced = 0, named = 0;
  for (const p of products) {
    const list = imagesOf(p);
    imgs += list.length;
    for (const i of list) if (MOOD.test(srcOf(i))) mood++;
    if (p?.variants?.[0]?.price || p?.prices?.price || p?.offers || p?.price) priced++;
    if (p?.title || p?.name) named++;
  }
  return { images: imgs, mood, priced, named };
}

async function doorShopify(origin) {
  const r = await grab(shopifyProductsUrl(origin, 250), { accept: 'application/json' });
  if (!r.ok) return r.status ? { blocked: r.status } : null;
  let json = null;
  try { json = JSON.parse(r.text); } catch { return null; }
  if (!looksLikeShopifyPayload(json)) return null;
  const all = json.products;
  return { door: 'shopify', total: all.length, products: all.slice(0, WANT) };
}

async function doorWoo(origin) {
  const r = await grab(wooStoreProductsUrl(origin, 50), { accept: 'application/json' });
  if (!r.ok) return null;
  let json = null;
  try { json = JSON.parse(r.text); } catch { return null; }
  if (!looksLikeWooPayload(json)) return null;
  return { door: 'woocommerce', total: json.length, products: json.slice(0, WANT) };
}

async function doorJsonLd(origin) {
  const notes = [];
  let urls = [], total = 0;

  const robots = await grab(`${origin}/robots.txt`, { timeout: 8000, accept: 'text/plain' });
  const fromRobots = robots.ok ? sitemapsFromRobots(robots.text) : [];
  if (fromRobots.length) notes.push('robots-sitemap');

  for (const sm of [...fromRobots, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/sitemap/products.xml`]) {
    const r = await grab(sm, { accept: 'application/xml, text/xml' });
    if (!r.ok) continue;
    const { isIndex, urls: found } = parseSitemap(r.text);
    if (!found.length) continue;
    let pages = found;
    if (isIndex) {
      const subs = pickProductSitemaps(found, 3);
      const got = await Promise.all(subs.map((u) => grab(u, { accept: 'application/xml, text/xml' })));
      pages = got.filter((g) => g.ok).flatMap((g) => parseSitemap(g.text).urls);
    }
    const picked = pickProductUrls(pages, WANT);
    if (!picked.urls.length) continue;
    // Samma stickprov som ingest-store gör i det osäkra läget — annars mäter
    // proben en annan produkt än den vi levererar.
    if (!picked.matched) {
      const groups = groupCandidatesByPath(pages);
      if (groups.length > 1) {
        const probes = sampleUrlsPerGroup(groups, 5, 2);
        const verdicts = await Promise.all(probes.map(async (p) => {
          const r = await grab(p.url);
          return { key: p.key, hit: r.ok && extractJsonLdProducts(r.text).length > 0 };
        }));
        const good = [...new Set(verdicts.filter((v) => v.hit).map((v) => v.key))];
        if (good.length) {
          const learned = pickProductUrls(keepGroups(pages, good), WANT);
          if (learned.urls.length) {
            urls = learned.urls; total = learned.total;
            notes.push('learned:' + good.join('+'));
            break;
          }
        }
        notes.push('learn:none');
      }
    }
    urls = picked.urls; total = picked.total; notes.push('via:sitemap'); break;
  }

  if (!urls.length) {
    const harvested = [];
    for (const path of ['/', '/collections/all', '/shop', '/products']) {
      if (harvested.length >= WANT) break;
      const r = await grab(`${origin}${path}`);
      if (r.ok) harvested.push(...productLinksFromHtml(r.text, origin));
    }
    if (harvested.length) {
      const picked = pickProductUrls([...new Set(harvested)], WANT);
      urls = picked.urls; total = picked.total; notes.push('via:homepage');
    }
  }

  if (!urls.length) return { door: null, notes, pages: 0 };

  const items = [];
  let engine = '';
  let cursor = 0;
  const worker = async () => {
    while (cursor < urls.length) {
      const u = urls[cursor++];
      const r = await grab(u);
      if (!r.ok) continue;
      if (!engine) engine = detectStoreEngine(r.text, null) || '';
      const found = extractJsonLdProducts(r.text);
      if (found.length) items.push({ ...found[0], url: found[0].url || r.finalUrl, __page: pageFallbacks(r.text) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, urls.length) }, worker));
  return { door: items.length ? 'jsonld' : null, total: total || urls.length, products: items, notes, pages: urls.length, engine };
}

async function probe(site) {
  const origin = storeOriginFromUrl(site) || `https://${site}`;
  const out = { site, origin };
  try {
    let hit = await doorShopify(origin);
    if (hit?.blocked) { out.shopify_blocked = hit.blocked; hit = null; }
    if (!hit) hit = await doorWoo(origin);
    if (!hit) hit = await doorJsonLd(origin);
    if (!hit?.door) { out.door = null; out.notes = hit?.notes || []; out.pages = hit?.pages ?? 0; return out; }
    out.door = hit.door;
    out.total = hit.total;
    out.got = hit.products.length;
    out.notes = hit.notes || [];
    if (hit.engine) out.engine = hit.engine;
    Object.assign(out, tally(hit.products));
  } catch (e) {
    out.error = `${e.name}: ${String(e.message).slice(0, 80)}`;
  }
  return out;
}

const sites = process.argv.slice(2);
const results = [];
for (const s of sites) {          // seriellt: snällt mot butikerna
  const r = await probe(s);
  results.push(r);
  const d = r.door || (r.error ? `FEL ${r.error}` : 'INGEN DÖRR');
  console.error(`${s.padEnd(24)} ${String(d).padEnd(13)} ${r.got ?? 0}/${r.total ?? 0} produkter · ${r.images ?? 0} bilder · ${r.mood ?? 0} miljö`);
}
console.log(JSON.stringify(results, null, 1));
