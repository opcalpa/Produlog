import { test, expect } from './fixtures';

// /demo ska LEDA med besökarens egen butik (kort `demo-leads-with-your-shop`).
//
// Calle 2026-09-01: "klickar man try demo får man bara upp dessa tre demos …
// och måste via deras upplevelser hitta Import URL i produkten". Landningssidan
// sa redan "Paste your shop URL"; demot glömde det direkt.
//
// Testet rör ALDRIG nätet: butiksimporten är onboardingens befintliga,
// redan testade väg, och gästkvoten per IP ska inte brännas på ett
// routningstest (den delas av curl och Chrome — se
// reference_guest_quota_measurement).

test('fältet för egen butik ligger FÖRE demo-varumärkena', async ({ page }) => {
  await page.goto('/demo');

  const field = page.locator('[data-demo-shop-url]');
  await expect(field).toBeVisible({ timeout: 20_000 });

  // Ordningen ÄR budskapet: står fältet under korten har vi bara flyttat
  // problemet en skärm ned.
  const fieldFirst = await page.evaluate(() => {
    const f = document.querySelector('[data-demo-shop-url]');
    const card = [...document.querySelectorAll('button')].find((b) => /open maja/i.test(b.textContent || ''));
    if (!f || !card) return null;
    return !!(f.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(fieldFirst).toBe(true);

  // Exempelvarumärkena finns kvar — de är ett alternativ, inte enda ingången.
  await expect(page.getByRole('button', { name: /Maja Linen Studio/ })).toBeVisible();
});

test('knappen väcks först av en adress som går att hämta', async ({ page }) => {
  await page.goto('/demo');
  const field = page.locator('[data-demo-shop-url]');
  const go = page.locator('[data-demo-shop-go]');
  await expect(field).toBeVisible({ timeout: 20_000 });

  await expect(go).toBeDisabled();
  await field.fill('inte en adress');
  await expect(go).toBeDisabled();
  await field.fill('tekla.com');
  await expect(go).toBeEnabled();
});

test('adressen skickar vidare till samma dörr som direktlänken', async ({ page }) => {
  // Hämtningen blockeras: vi mäter routingen, inte butiksimporten.
  await page.route('**/functions/v1/**', (route) => route.abort());
  await page.goto('/demo');

  await page.locator('[data-demo-shop-url]').fill('tekla.com');
  await page.locator('[data-demo-shop-go]').click();

  await expect(page).toHaveURL(/\/demo\/onboarding\?feed=https%3A%2F%2Ftekla\.com/, { timeout: 20_000 });
  // Väljaren är borta — vi står i genererings-flödet, inte kvar på valsidan.
  await expect(page.locator('[data-demo-shop-url]')).toHaveCount(0);
});
