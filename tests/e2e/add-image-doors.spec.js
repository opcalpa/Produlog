import { test, expect } from './fixtures';

// + Lägg till → Bild ska erbjuda BIBLIOTEKET, inte bara en ny uppladdning
// (kort `add-image-from-library`).
//
// Calle 2026-08-27: "Add image ska kunna välja bland befintligt uppladdat
// bibliotek … eller som nu med ny filuppladdning eller URL inklippning."
// Förut öppnade knappen en filväljare DIREKT — en bild som redan låg i
// biblioteket fick laddas upp en gång till för att kunna placeras fritt.
//
// Fästena är data-attribut, aldrig etiketttext (smoke blev röd 2026-08-27 på
// just det).

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

test('Bild öppnar en väljare med tre dörrar — biblioteket först', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);

  await page.locator('[data-add-menu-trigger]').first().click();
  await page.locator('[data-add-item="image"]').first().click();

  // Dörr 1 är den BEFINTLIGA biblioteksmodalen — ingen ny väljare byggd.
  await expect(page.locator('[data-library-picker]'), 'biblioteksmodalen ska öppnas')
    .toBeVisible({ timeout: 10_000 });

  // Ingen filväljare får ha öppnats bakom ryggen: dialogen ÄR svaret.
  await expect(page.locator('input[type="file"]:visible')).toHaveCount(0);
});
