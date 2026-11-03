// Kör capture-sites LISTNINGSLÄSARE lokalt (Playwright i stället för
// Cloudflare Browser Rendering). Samma `readListing` och `upgradeImages` som
// prod kör: de använder bara page.goto/page.evaluate, som båda har.
// Dev-servern har ingen /api, så det här är enda sättet att mäta läsaren före
// en deploy. Kort `ingest-brand-book-floor`.
//
//   node tools/listing-probe.mjs vanbruun.com/sv-se bellroy.com …

import { chromium } from '@playwright/test';
import { readListing, upgradeImages } from '../functions/api/capture-site.js';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
for (const site of process.argv.slice(2)) {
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
  } finally {
    await page.close();
  }
}
await browser.close();
console.log(JSON.stringify(results.map((r) => ({ site: r.site, siteName: r.siteName, from: r.from, n: r.products.length, total: r.total, chapter: r.chapter, url: r.url, images: r.images })), null, 1));
