import { test, expect } from './fixtures';

// Kort `catalog-exclude-product-is-document-data` (2026-11-05): produkten man
// väljer bort i Design → Produkter försvann ur förhandsvisningen men låg kvar i
// PDF:en, eftersom valet bara fanns i skärmens minne (useState). PDF-renderaren
// är en färsk webbläsare som bara får katalogens SPARADE data — så det testet
// måste bevisa är att valet hamnar där, inte bara att förhandsvisningen lyder.

test('en bortvald produkt försvinner ur förhandsvisningen och sparas i katalogens data', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demovarumärke/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.locator('[data-rail-word]').filter({ hasText: /^(Catalog|Katalog)$/i }).click();
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.locator('[data-page]', { hasText: 'Astrid Tablecloth' }).count(), { timeout: 30_000 }).toBeGreaterThan(0);

  await page.locator('button:not([data-rail-word])').filter({ hasText: /^(Products|Produkter)$/ }).first().click();
  await page.getByRole('button', { name: /All Products/ }).click();
  await page.locator('label', { hasText: 'Astrid Tablecloth' }).locator('input[type=checkbox]').uncheck();

  await expect.poll(() => page.locator('[data-page]', { hasText: 'Astrid Tablecloth' }).count(), { timeout: 15_000 }).toBe(0);

  const saved = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /catalog-pages/.test(k));
    const data = key ? JSON.parse(localStorage.getItem(key) || '{}') : {};
    return data?.documentStyles?.productFilter?.excluded || null;
  });
  expect(Array.isArray(saved)).toBe(true);
  expect(saved.length).toBe(1);
});
