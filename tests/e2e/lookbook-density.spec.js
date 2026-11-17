import { test, expect } from './fixtures';

// Lookbook-dispositionen ska rymma MINST TVÅ produktrader per sida
// (kortet `lookbook-min-two-rows`, Calles smakbeslut 2026-09-03).
//
// 🔑 VARFÖR DET HÄR ÄR ETT E2E OCH INTE ETT UNIT-TEST.
// Antalet rader per sida är resultatet av paginerarens DOM-mätning, inte av en
// formel över `productImageRatio`. Ett unit-test på formens värden hade bevisat
// att vi skrev 3 i en fil — inte att en människa ser två rader. Samma lärdom som
// [reference_measure_dont_derive] och [reference_tests_prove_parts].
//
// Mätt före fixen: kort 616 px i en grid med 1067 px höjd → EN rad, två
// produkter per sida, 8 produkter = fyra datasidor. Efter: kort 233×427,
// två rader på sidan, och 2:3-beskärningen står kvar.

async function openLookbookCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  // Maja-seeden bär sina EGNA stilar (mätt: 3 kolumner, 3:4), så dispositionen
  // måste väljas explicit — annars mäter testet seeden och inte defaulten.
  await page.locator('[data-rail-word]').filter({ hasText: /^(Catalog|Katalog)$/i }).click();
  // Fälla 4 i [reference_e2e_panel_traps]: sektionen är KOLLAPSAD som default,
  // så väljaren finns inte i DOM:en förrän Layout öppnats. Den manuella
  // mätningen i Chrome lurades av att panelen redan stod öppen där.
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  await page.locator('[data-layout-picker="disposition"] [data-layout-option="lookbook"]').click();
  await expect.poll(
    () => page.locator('[data-page] [data-element-id^="row-"]').count(),
    { timeout: 30_000 },
  ).toBeGreaterThan(0);
}

/** Antal kortRADER på varje datasida — kort grupperade på sin topp-position. */
async function rowsPerPage(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('[data-page]')).map((p) => {
    const seen = new Set();
    const tops = new Set();
    for (const c of p.querySelectorAll('[data-element-id^="row-"]')) {
      const id = (c.getAttribute('data-element-id') || '').split('::')[0];
      if (seen.has(id)) continue;
      seen.add(id);
      // 6 px tolerans: kort i samma rad kan skilja någon halv pixel i topp.
      tops.add(Math.round(c.getBoundingClientRect().top / 6));
    }
    return { products: seen.size, rows: tops.size };
  }).filter((x) => x.products > 0));
}

test('lookbook rymmer minst två produktrader på en full sida', async ({ page }) => {
  await openLookbookCatalog(page);
  const pages = await rowsPerPage(page);
  expect(pages.length).toBeGreaterThan(0);
  // Sista datasidan kan vara en svans med färre produkter än en full sida —
  // den bevisar ingenting om tätheten. Den FÖRSTA måste vara full.
  expect(pages[0].rows).toBeGreaterThanOrEqual(2);
});

test('lookbookens höga beskärning överlever tätheten — karaktären sitter i 2:3', async ({ page }) => {
  await openLookbookCatalog(page);
  // Skyddar mot den enkla men fel fixen: att göra bilderna kvadratiska hade
  // också gett två rader, och tagit bort det som gör en lookbook till en
  // lookbook. Karaktären sitter i beskärningen, inte i kolumnantalet.
  const ratio = await page.evaluate(() => {
    const img = document.querySelector('[data-page] [data-element-id^="row-"] img');
    return img ? getComputedStyle(img).aspectRatio : null;
  });
  expect(ratio).toMatch(/2\s*\/\s*3/);
});
