import { test, expect } from './fixtures';

// Kort find-the-setting-anywhere (dom 2026-12-01): en del slås på där dess sida
// är markerad. Produktsidor → Delar på sidan: klick på namnet slår på delen och
// markerar den; att slå av ger ett kvitto med Visa igen; smulmenyn visar avslagna.

test('Delar på sidan: sidhuvudet tillbaka från produktsidan, aldrig tomt', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });

  await page.evaluate(async () => {
    const sel = (await import('/src/hooks/useCatalogSelection.js')).default;
    sel.getState().select('page::page', 'page');
  });
  const list = page.locator('[data-page-parts="product"]');
  await expect(list).toBeVisible();
  const header = list.locator('[data-page-part="header"]');
  await expect(header).toHaveAttribute('data-on', 'false');

  // Crumb-menyn listar den avslagna delen med Visa.
  const crumb = page.locator('[data-crumb="page"], [data-crumb-current]').first();
  await crumb.click();
  await expect(page.locator('[data-crumb-off-part="header"]')).toBeVisible();
  await crumb.click();

  await header.locator('[data-page-part-name]').click();
  const onPage = page.locator('[data-page] [data-role="pageHeader"]').first();
  await expect(onPage).toBeVisible();
  // På betyder synlig: varumärkets logga eller namn, aldrig ett tomt band.
  await expect.poll(async () => onPage.evaluate((el) => !!el.querySelector('img') || el.innerText.trim().length > 0)).toBe(true);
  await expect.poll(() => page.evaluate(async () => {
    const sel = (await import('/src/hooks/useCatalogSelection.js')).default;
    return sel.getState().selected[0]?.role;
  })).toBe('pageHeader');

  // Av från listan: kvittot, och Visa igen tar tillbaka det.
  await page.evaluate(async () => {
    const sel = (await import('/src/hooks/useCatalogSelection.js')).default;
    sel.getState().select('page::page', 'page');
  });
  await list.locator('[data-page-part="header"] [data-page-part-switch]').click();
  await expect(onPage).toHaveCount(0);
  await page.locator('[data-notice-action]').click();
  await expect(page.locator('[data-page] [data-role="pageHeader"]').first()).toBeVisible();
});
