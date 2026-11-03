// Mäter PRODUKTKÄRNAN — med vår egen dörrlogik, inte en kopia av den.
//
// Calle 2026-09-04: "produkterna, datan plus produktbilder är ju kärnan i
// Produlog, allt annat vi får över det är bonus." Den första matrisen
// (specs/plattformstest-2026-09-04.md) gav produkter 4/9 — men den siffran mätte
// en förenklad harness med EN dörr. Vår import har tre. Att prioritera kärnan på
// den siffran hade varit att bygga på sand.
//
// Därför körs kaskaden RAKT UR `supabase/functions/_shared/storeCascade.js`,
// samma modul som `ingest-store/index.ts` kör:
//   1. Shopify /products.json
//   2. WooCommerce Store API
//   3. sitemap → produktsidor → JSON-LD  (robots → sitemap → startsida)
// Butikerna kontaktas direkt, aldrig vår egen endpoint: gästkvoten är 5/dygn per
// IP och delas av curl och Chrome ([reference_guest_quota_measurement]).
//
//   node tools/ingest-doors-probe.mjs goatlane.com teklafabrics.com …

import { storeOriginFromUrl } from '../supabase/functions/_shared/storeCrawl.js';
import { runStoreCascade } from '../supabase/functions/_shared/storeCascade.js';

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
    // ProductGroup bär priset i varianterna (axelarigato); klientens
    // flattenProductGroup lyfter det, så räkna det som prissatt här också.
    if (p?.variants?.[0]?.price || p?.prices?.price || p?.offers || p?.price || (Array.isArray(p?.hasVariant) && p.hasVariant.some((v) => v?.offers))) priced++;
    if (p?.title || p?.name) named++;
  }
  return { images: imgs, mood, priced, named };
}

// 🔑 Sedan 2026-11-03 kör proben DEN DELADE KASKADEN (`_shared/storeCascade.js`)
// i stället för sin egen avskrift av den. Avskriften mätte en annan produkt än
// den vi levererar så fort index.ts ändrades. Bara `fetchText` skiljer: här
// går den rakt mot butiken med node-fetch.
const fetchText = (url, { timeoutMs = 15000, accept = 'text/html' } = {}) => grab(url, { timeout: timeoutMs, accept });

async function probe(site) {
  const origin = storeOriginFromUrl(site) || `https://${site}`;
  const out = { site, origin };
  try {
    const r = await runStoreCascade({ origin, want: WANT, fetchText });
    out.notes = r.notes || [];
    if (r.engine) out.engine = r.engine;
    if (!r.ok) { out.door = null; out.reason = r.reason; out.pages = r.pages ?? 0; return out; }
    out.door = r.platform;
    out.total = r.total;
    out.got = r.items.length;
    out.covers = r.coverCandidates.length;
    Object.assign(out, tally(r.items));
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
  console.error(`${s.padEnd(24)} ${String(d).padEnd(13)} ${r.got ?? 0}/${r.total ?? 0} produkter · ${r.priced ?? 0} med pris · ${r.images ?? 0} bilder · ${r.mood ?? 0} miljö ${r.reason ? '· ' + r.reason : ''} ${(r.notes || []).join(' ')}`);
}
console.log(JSON.stringify(results, null, 1));
