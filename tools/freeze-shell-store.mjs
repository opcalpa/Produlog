// Fryser en butik för skalbutikspanelen (kort `ingest-shell-store-panel`).
//
// Kör DEN DELADE KASKADEN (`_shared/storeCascade.js`) mot den riktiga butiken
// och spelar in varje svar den hämtar. Inspelningen sparas gzip:ad som
// tests/fixtures/shell-stores/<host>.json.gz och spelas upp av
// tests/unit/shellStorePanel.test.js utan nät. Spelas en butik in på nytt
// ändras bara dess egen fil.
//
//   node tools/freeze-shell-store.mjs vanbruun.com asket.com …
//
// Fixturerna hålls små genom att varje svar krymps till det som ger SAMMA
// utfall i läsarna (minimalHtml, minimalSitemap), aldrig genom ett lägre tak.

import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { runStoreCascade, pageYield } from '../supabase/functions/_shared/storeCascade.js';
import { storeOriginFromUrl, productLinksFromHtml, detectStoreEngine, parseSitemap } from '../supabase/functions/_shared/storeCrawl.js';

/**
 * En sitemap som bara bär sina <loc>: parseSitemap läser inget annat (loc +
 * om det är ett index). hreflang-alternativ, lastmod och bildtaggar är ofta
 * 90 % av filen.
 */
function minimalSitemap(text) {
  const { isIndex, urls } = parseSitemap(text);
  const tag = isIndex ? 'sitemap' : 'url';
  const out = `<${isIndex ? 'sitemapindex' : 'urlset'}>\n${urls.map((u) => `<${tag}><loc>${u}</loc></${tag}>`).join('\n')}\n</${isIndex ? 'sitemapindex' : 'urlset'}>`;
  const again = parseSitemap(out);
  return again.isIndex === isIndex && JSON.stringify(again.urls) === JSON.stringify(urls) ? out : text;
}

/**
 * Minsta prefix av en HTML-sida som ger EXAKT samma utfall i varje läsare
 * kaskaden kör på den (produkt, lista, produktlänkar, motor). Uppspelningen är
 * då likvärdig per konstruktion, och en 1,2 MB vanbruun-sida som inte bär
 * något krymper till sitt huvud.
 */
function minimalHtml(text, url, origin) {
  // Produktlänkar läses bara på startsidan och skördesidorna (/, /collections/all,
  // /shop, /products). På andra sidor är de inte en del av utfallet.
  const path = (() => { try { return new URL(url).pathname.replace(/\/$/, '') || '/'; } catch { return ''; } })();
  const harvestPage = ['/', '/collections/all', '/shop', '/products'].includes(path);
  const sig = (t) => JSON.stringify([pageYield(t, url), harvestPage ? productLinksFromHtml(t, origin) : 0, detectStoreEngine(t, null)]);
  const full = sig(text);
  // Först: skala bort det som aldrig läses (stilar, SVG, kommentarer). Behålls
  // bara om utfallet är oförändrat.
  const stripped = text
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const base = sig(stripped) === full ? stripped : text;
  for (const cap of [32_768, 131_072, 524_288, 1_048_576, 2_097_152]) {
    if (cap >= base.length) break;
    const cut = base.slice(0, cap);
    if (sig(cut) === full) return cut;
  }
  return base;
}

// Prods tak, inte ett mindre: med 6 föll stutterheim medan 24 gav 6 produkter
// (stickprovet och urvalet beror på taket). Panelen ska mäta det prod gör.
export const PANEL_WANT = 24;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
// En sida större än så här sparas bara till taket. Kaskaden läser ändå max
// 4 MB (startsidans tillstånd) och 1,5 MB per produktsida.
const CAP = 4 * 1024 * 1024;

async function grab(url, { timeoutMs = 15000, accept = 'text/html' } = {}) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
    const text = res.ok ? (await res.text()).slice(0, CAP) : '';
    return { ok: res.ok, status: res.status, text, finalUrl: res.url || url };
  } catch {
    return { ok: false, status: 0, text: '', finalUrl: url };
  }
}

for (const site of process.argv.slice(2)) {
  const origin = storeOriginFromUrl(site);
  const recording = {};
  const fetchText = async (url, opts) => {
    const r = await grab(url, opts);
    // Samma maxBytes som prod tillämpar: fixturen ska innehålla det prod SER.
    const text = opts?.maxBytes ? r.text.slice(0, opts.maxBytes) : r.text;
    recording[url] = { ok: r.ok, status: r.status, finalUrl: r.finalUrl, text };
    return { ...r, text };
  };
  const result = await runStoreCascade({ origin, want: PANEL_WANT, fetchText, budgetMs: 120_000 });
  const host = new URL(origin).host;
  for (const [url, r] of Object.entries(recording)) {
    if (!r.text) continue;
    const head = r.text.slice(0, 500);
    if (/<html|<!doctype/i.test(head)) r.text = minimalHtml(r.text, r.finalUrl || url, origin);
    else if (/<urlset|<sitemapindex/i.test(r.text.slice(0, 2000))) r.text = minimalSitemap(r.text);
  }
  const body = JSON.stringify({ host, origin, frozen: new Date().toISOString().slice(0, 10), recording });
  const gz = gzipSync(body, { level: 9 });
  writeFileSync(`tests/fixtures/shell-stores/${host}.json.gz`, gz);
  console.error(`${host.padEnd(24)} ${Object.keys(recording).length} svar · ${(gz.length / 1024).toFixed(0)} kB gz · ${result.ok ? `${result.platform} ${result.items.length}` : `INGEN (${result.reason})`}`);
}
