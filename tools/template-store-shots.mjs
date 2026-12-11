/* eslint-env browser */
/* global window, document */
// Fotar riktiga butiker i varje mall (kort templates-art-direction-bar).
// En import per butik (gästkvoten är 5 per dygn), sedan byts mallen i samma
// flik via samma väg som galleriet (templateApplyPatch). Bara dev-servern.
//   node tools/template-store-shots.mjs <utmapp> <butik> [butik…]
import { launchBrowser } from '../evals/lib/harness.mjs';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [out, ...stores] = process.argv.slice(2);
const BASE = 'http://localhost:5003';
const PAGES = 6;
fs.mkdirSync(out, { recursive: true });
const browser = await launchBrowser();

for (const store of stores) {
  const host = new URL(store).hostname.replace(/^www\./, '');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(`${BASE}/demo/onboarding?feed=${encodeURIComponent(store)}`);
  try { await page.waitForURL(/\/demo\/catalog/, { timeout: 90_000 }); } catch { console.log(host, 'IMPORT FÖLL', page.url()); await ctx.close(); continue; }
  await page.waitForTimeout(6000); // afterImport: logga, färger, typsnitt
  console.log(host, 'importerad', Math.round((Date.now() - t0) / 1000), 's');
  // Ren visning (utan redigerarens rader). Importen ligger kvar i gästens lagring.
  await page.goto(`${BASE}/demo/catalog?bare=1`);
  await page.waitForFunction(() => window.__produlogDevApp && document.querySelectorAll('[data-page]').length > 0, { timeout: 30_000 });
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const d = window.__produlogDevApp;
    window.__base = structuredClone(d.useCatalogPageStore.getState().documentStyles);
    const p = d.useProfileStore.getState();
    return { ids: d.CATALOG_TEMPLATES.map((t) => t.id), rows: d.useTableStore.getState().rows?.length, brand: p.brandName, colors: (p.brandColors || []).map((c) => c.hex), fonts: [p.headingFont, p.bodyFont], sources: Object.keys(p.brandFieldSources || {}), startTemplate: window.__base.templateId, brandColours: window.__base.brandColours, brandFonts: window.__base.brandFonts };
  });
  console.log(host, JSON.stringify(info));
  const looks = [['marke', {}]];
  if (stores.indexOf(store) === 0) looks.push(['mallen', { useBrandColours: false, useBrandFonts: false }]);
  for (const [look, opts] of looks) for (const id of info.ids) {
    await page.evaluate(([tid, o]) => {
      const d = window.__produlogDevApp;
      const t = d.CATALOG_TEMPLATES.find((x) => x.id === tid);
      d.useCatalogPageStore.setState({ documentStyles: structuredClone(window.__base) });
      const { patch } = d.templateApplyPatch(t, { brand: d.brandOf(d.useProfileStore.getState()), current: window.__base, ...o });
      d.useCatalogPageStore.getState().setDocumentStyle(patch);
      const cols = d.resolveTemplateCardFields(t, d.useTableStore.getState().headers, d.useUiPrefsStore.getState().catalogSelectedColumns);
      if (cols) d.useUiPrefsStore.getState().setPref('catalogSelectedColumns', cols);
    }, [id, opts]);
    await page.waitForTimeout(2500);
    await page.evaluate(() => document.fonts.ready);
    const n = Math.min(PAGES, await page.locator('[data-page]').count());
    const tiles = [];
    for (let i = 0; i < n; i++) {
      const el = page.locator('[data-page]').nth(i);
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const buf = await el.screenshot();
      tiles.push(await sharp(buf).resize({ height: 620 }).png().toBuffer());
    }
    const metas = await Promise.all(tiles.map((b) => sharp(b).metadata()));
    const W = metas.reduce((a, m) => a + m.width + 12, 12);
    let x = 12;
    const comp = tiles.map((b, i) => { const c = { input: b, left: x, top: 12 }; x += metas[i].width + 12; return c; });
    const file = path.join(out, `${host}__${look}__${id}.jpg`);
    await sharp({ create: { width: W, height: 644, channels: 3, background: '#8a8a8a' } }).composite(comp).jpeg({ quality: 82 }).toFile(file);
    console.log('  ', path.basename(file), n, 'sidor');
  }
  await ctx.close();
}
await browser.close();
