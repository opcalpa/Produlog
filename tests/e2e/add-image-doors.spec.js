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

  // 🔑 ALLA TRE dörrarna måste gå att NÅ, inte bara finnas i koden. Fram till
  // 2026-08-27 låg växlaren i den gren som bara renderas när `tab !== 'library'`
  // — och `tab` startar på 'library'. Mätt: 0 flikar, 0 uppladdningsknapp, 0
  // URL-fält. Dörr 2 och 3 var oåtkomliga. Testet ovan var grönt hela tiden,
  // för det frågade bara efter dörr 1.
  await expect(page.locator('[data-add-image-tab]')).toHaveCount(3);
});

test('Ladda upp och URL går att nå från biblioteket — och tillbaka', async ({ page }) => {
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
  await expect(page.locator('[data-library-picker]')).toBeVisible({ timeout: 10_000 });

  await page.locator('[data-add-image-tab="upload"]').click();
  await expect(page.locator('[data-add-image-action="upload"]')).toBeVisible();

  await page.locator('[data-add-image-tab="url"]').click();
  await expect(page.locator('[data-add-image-url]')).toBeVisible();

  // Vägen tillbaka måste också finnas — annars är biblioteket en fälla åt andra
  // hållet i stället.
  await page.locator('[data-add-image-tab="library"]').click();
  await expect(page.locator('[data-library-picker]')).toBeVisible();
});
