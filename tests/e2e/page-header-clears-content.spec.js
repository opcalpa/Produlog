import { test, expect } from './fixtures';

// 🔑 VARFÖR DET HÄR TESTET FINNS
//
// Calle 2026-11-01, Galo-importen: sidhuvudets linje gick rakt genom
// produktbilderna på produktsidorna. Pagineringen drog av headerns höjd, men
// sidans padding var bara pageMargin — innehållet flyttades aldrig ned. Med
// en smal marginal hamnade huvudet ovanpå. Testet mäter i DOM:en (aldrig
// härlett ur documentStyles): huvudets underkant mot innehållets överkant.

test('sidhuvudet ligger aldrig ovanpå produkterna, även med smal marginal', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);
  await page.evaluate(async () => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    const useCatalogPageStore = (await import('/src/store/useCatalogPageStore.js')).default;
    startOwnStoreBrand('watchesgalo.com');
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, cells: [`Galo Watch ${i + 1}`, `${4000 + i * 100} SEK`] }));
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'Price', type: 'text' }],
      rows,
    );
    useCatalogPageStore.getState().setDocumentStyle({
      showHeader: true, headerContent: 'watchesgalo.com', headerLayout: 'space-between',
      headerHeight: 24, headerOffset: 4, pageMargin: 12,
    });
  });
  await page.goto('/demo/catalog');

  const header = page.locator('[data-master-header]').first();
  await expect(header).toBeVisible({ timeout: 30_000 });
  const gap = await page.evaluate(() => {
    const h = document.querySelector('[data-master-header]');
    const pageEl = h.closest('[data-page]');
    const hb = h.getBoundingClientRect().bottom;
    // Innehållet = varje synligt element i sidan som inte hör till huvudet,
    // en sidfot eller ett sidnummer (absolut placerade krom-element).
    let top = Infinity;
    for (const el of pageEl.querySelectorAll('*')) {
      if (el.closest('[data-master-header]')) continue;
      const cs = getComputedStyle(el);
      if (cs.position === 'absolute' || cs.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const pr = pageEl.getBoundingClientRect();
      if (r.width >= pr.width - 1 && r.height >= pr.height - 1) continue; // sidans egna lager
      top = Math.min(top, r.top);
    }
    return top - hb;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
});
