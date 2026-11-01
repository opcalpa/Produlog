import { test, expect } from './fixtures';

// 🔑 VARFÖR DET HÄR TESTET FINNS
//
// Calle 2026-11-01: läste in watchesgalo.com via URL-dörren på landningssidan,
// katalogen såg rätt ut, men Export → PDF gav Swedign-demot med gästens
// filnamn. render-pdf seedar gästpekaren + `ws-guest<id>-`-nycklarna i en FÄRSK
// webbläsare och öppnar /demo/catalog?bare=1. DemoPage letade efter en seedad
// katalog på den OPREFIXADE basnyckeln, hittade ingen och laddade demokontot.
//
// Testet spelar renderarens roll: en ny kontext som bara får det
// ExportDialog skickar (pekaren + gästens nycklar), och mäter vad som renderas.

test('PDF-renderaren visar gästens egen butik, inte demot', async ({ page, browser }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);

  const seed = await page.evaluate(async () => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    startOwnStoreBrand('watchesgalo.com');
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'Price', type: 'text' }],
      [
        { id: 'r1', cells: ['Galo Ocean Steel', '4900 SEK'] },
        { id: 'r2', cells: ['Galo Field Leather', '3900 SEK'] },
      ],
    );
    const id = localStorage.getItem('produlog-guest-workspace-id');
    const entries = [{ key: 'produlog-guest-workspace-id', value: id }];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(`ws-${id}-`)) entries.push({ key: k, value: localStorage.getItem(k) });
    }
    return entries;
  });
  expect(seed.length).toBeGreaterThan(1);

  // Färsk kontext = renderarens tomma webbläsare.
  const ctx = await browser.newContext();
  await ctx.addInitScript((entries) => {
    if (sessionStorage.getItem('__seeded')) return;
    for (const e of entries) localStorage.setItem(e.key, e.value);
    sessionStorage.setItem('__seeded', '1');
  }, seed);
  const pdfPage = await ctx.newPage();
  await pdfPage.goto('/demo/catalog?bare=1');
  await expect.poll(() => pdfPage.evaluate(() => window.__produlog_ready === true), { timeout: 45_000 }).toBe(true);

  const text = await pdfPage.evaluate(() => document.body.innerText);
  expect(text).toContain('Galo Ocean Steel');
  expect(text).not.toMatch(/Swedign|Sammetsoffa/);
  await ctx.close();
});
