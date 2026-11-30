import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Ruta för antal som en kolumn bland de andra (kort `tpl-gallery-by-purpose`,
// Calle 2026-11-18: "Order Antal är bara en sorts kolumn man kan aktivera på
// vilken katalog som helst"). Fanns förut bara per delningslänk. Kryssrutan
// står i Produktinfo och ritar en skrivrad på varje produkt i kortform, och en
// Antal-kolumn i tabellen.

test('rutan för antal slås på i Produktinfo och syns på varje produkt', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  const box = page.locator('[data-toggle="order-column"]');
  // Produktinfo är en knapp i raden ovanför katalogen; öppna den som en hand gör.
  await openContentPopover(page, 'info');
  await expect(box, 'raden står i Produktinfo').toBeVisible({ timeout: 15_000 });
  await expect(box).not.toBeChecked();
  const productsBefore = await page.locator('[data-page] [data-order-line]').count();
  expect(productsBefore).toBe(0);

  await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await box.check();
  // Maja öppnar i kortform: en skrivrad per produkt.
  await expect.poll(() => page.locator('[data-page] [data-order-line]').count(), { timeout: 20_000 }).toBeGreaterThan(0);

  // Av igen: raderna försvinner, inget blir kvar.
  await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await box.uncheck();
  await expect.poll(() => page.locator('[data-page] [data-order-line]').count(), { timeout: 20_000 }).toBe(0);
});
