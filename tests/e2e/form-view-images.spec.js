import { test, expect } from './fixtures';

// Kort form-view-images-and-columns (Calle 2026-12-03): formulärvyn visar
// produktens bilder ur biblioteket med sin roll, klick = stor bild med ← →,
// varje fält visar sin sort, och + Ny kolumn lägger kolumnen på alla produkter.

test('formulärvyn: produktens bilder, stor förhandsvisning och + Ny kolumn', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Studio Argile/ }).click();
  await page.goto('/demo/');
  await page.getByRole('button', { name: /Formulärvy|Form view/ }).first().click();

  const images = page.locator('[data-form-images]');
  await expect(images).toContainText(/AR-301/, { timeout: 30_000 });
  const thumbs = page.locator('[data-form-image]');
  await expect(thumbs).toHaveCount(3);
  await expect(images).toContainText(/Huvudbild|Main image/);

  await thumbs.first().click();
  await expect(page.locator('[data-preview-position]')).toHaveText('1 / 3');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-preview-position]')).toHaveText('2 / 3');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-preview-position]')).toHaveCount(0);

  // Varje fält säger sin sort, som tabellens rubriker.
  await expect(page.locator('label', { hasText: 'Subcategory' }).first()).toContainText(/Kategori|Category/);

  const headerCount = () => page.evaluate(async () => (await import('/src/store/useTableStore.js')).default.getState().headers.length);
  const before = await headerCount();
  await page.locator('[data-form-new-column]').click();
  const form = page.locator('[data-form-new-column-form]');
  await form.locator('input').fill('Glasyr');
  await form.locator('input').press('Enter');
  await expect.poll(headerCount).toBe(before + 1);
  await expect(page.locator('label', { hasText: 'Glasyr' })).toBeVisible();
});
