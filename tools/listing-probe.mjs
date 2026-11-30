// Kör capture-sites LISTNINGSLÄSARE lokalt (Playwright i stället för
// Cloudflare Browser Rendering). Samma `readListing` och `upgradeImages` som
// prod kör: de använder bara page.goto/page.evaluate, som båda har.
// Dev-servern har ingen /api, så det här är enda sättet att mäta läsaren före
// en deploy. Kort `ingest-brand-book-floor`.
//
//   node tools/listing-probe.mjs vanbruun.com/sv-se bellroy.com …
//   node tools/listing-probe.mjs --check   (golvpanelen: varje butik mot sitt golv, exit 1 vid fall)

import { chromium } from '@playwright/test';
import { readListing, upgradeImages } from '../functions/api/capture-site.js';

// Golvpanelen: uppmätt 2026-11-03/04. Ett golv får bara höjas när ett nytt
// mätvärde är stabilt; sänks det är det en regression i readListing.
// `name` = ett produktnamn som ska komma ut RENT (ingen ihoplimmad märkning).
const FLOORS = {
  'vanbruun.com/sv-se': { min: 12, name: 'Celeste' },
  'bellroy.com': { min: 12, name: 'Hide & Seek RFID safe' },
  // 12 → 7 2026-11-26: samma 7 med och utan dagens ändring (A/B) och i prod,
  // alltså butiken som ändrats, inte läsaren.
  'happysocks.com': { min: 7 },
  // Betyget lästes som namn ("Betyg: 4.5 utav 5 stjärnor") på alla tolv.
  'granit.com': { min: 12, name: 'Elljusstake Träd 7 Ljus Trä' },
  // Priset skrivs "2 499:-" och varje kort länkar även till märkets sida
  // (2026-11-30). Båda gav noll kort; startsidan och /sv/klader ger nu 12.
  'www.careofcarl.se/sv/klader': { min: 12 },
  'stutterheim.com': { min: 8 },
  'troubadourgoods.com': { min: 9 },
  // Utanför Sverige (2026-11-30): priserna läses i alla länders form.
  // Norrøna gav 0 före, 12 efter: korten bär en länk per färg (fler än tre). Manufactum (EUR) och
  // Ganni (dansk butik) gav samma före och efter: de vaktar att det håller.
  'norrona.com/nb-no': { min: 8 },
  'manufactum.de': { min: 8 },
  'ganni.com/dk': { min: 6 },
};
const check = process.argv.includes('--check');
const sites = check ? Object.keys(FLOORS) : process.argv.slice(2).filter((a) => !a.startsWith('--'));

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
for (const site of sites) {
  const url = /^https?:\/\//.test(site) ? site : `https://${site}`;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' });
  const t0 = Date.now();
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }));
    const listing = await readListing(page, url);
    if (listing.products.length) listing.images = await upgradeImages(listing.products);
    const p = listing.products;
    results.push({ site, ...listing });
    console.error(`${site.padEnd(28)} ${String(listing.from).padEnd(5)} ${p.length}/${listing.total} · kapitel "${listing.chapter}" · pris ${p.filter((x) => x.offers).length} · bilder ${listing.images || '-'} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const x of p.slice(0, 3)) console.error(`    ${x.name} · ${x.offers ? x.offers.price + ' ' + x.offers.priceCurrency : '–'} · ${x.image[0].slice(0, 90)}`);
  } catch (e) {
    console.error(`${site.padEnd(28)} FEL ${e.message.slice(0, 80)}`);
    results.push({ site, products: [], total: 0, error: e.message });
  } finally {
    await page.close();
  }
}
await browser.close();
console.log(JSON.stringify(results.map((r) => ({ site: r.site, siteName: r.siteName, from: r.from, n: r.products.length, total: r.total, chapter: r.chapter, url: r.url, images: r.images })), null, 1));

if (check) {
  const fails = [];
  for (const r of results) {
    const f = FLOORS[r.site];
    const n = (r.products || []).length;
    if (n < f.min) fails.push(`${r.site}: ${n} < golvet ${f.min}`);
    if (f.name && !(r.products || []).some((p) => p.name === f.name)) fails.push(`${r.site}: hittade inte namnet "${f.name}"`);
  }
  console.error(fails.length ? `\nGOLVET FÖLL:\n  ${fails.join('\n  ')}` : `\nGolvet håller: ${results.length}/${results.length} butiker.`);
  process.exitCode = fails.length ? 1 : 0;
}
