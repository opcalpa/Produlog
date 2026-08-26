import { test, expect } from './fixtures';

// Kortet `ingest-url-into-own-brand-not-over-demo`: en inläst butik ska stå som
// ett EGET varumärke bredvid demot i samma väljare, och demot ska vara ett
// klick bort — inte överskrivet.
//
// Testet SÅR gästvarumärket direkt i localStorage i stället för att köra en
// riktig URL-inläsning. Skälet är mätt: butiksdörren har en gästkvot per IP
// (5/dygn) som delas av allt som kör mot samma maskin, så ett e2e-test som
// importerar på riktigt hade ätit Calles egen kvot och blivit flakigt när den
// tog slut. Det testet prövar är VÄLJAREN och UTRYMMET, inte hämtningen.

const GUEST_ID = 'guesttest123';

test('den inlästa butiken står i väljaren, och demot är ett klick bort', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });

  // Så ett eget varumärke, som en inläsning hade gjort.
  await page.evaluate((id) => {
    localStorage.setItem('pl-guest-brands', JSON.stringify([{ id, host: 'byredo.com', at: Date.now() }]));
    localStorage.setItem('produlog-guest-workspace-id', id);
  }, GUEST_ID);
  await page.reload();

  const picker = page.getByRole('combobox', { name: /Demo brand|Demo-brand/ });
  await expect(picker).toBeVisible({ timeout: 20_000 });

  // Butiken finns som val, under sin egen grupp, och är den VALDA.
  await expect(picker.locator('option', { hasText: 'byredo.com' })).toHaveCount(1);
  await expect(picker).toHaveValue(GUEST_ID);
  await expect(picker.locator('optgroup')).toHaveCount(2);

  // 🔑 Utrymmet är ett annat än demots. Det är hela skyddsräcket.
  const prefixed = await page.evaluate(() => {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) keys.push(localStorage.key(i));
    return keys.some((k) => k.startsWith('ws-guesttest123-'));
  });
  expect(prefixed, 'gästens skrivningar ska landa i ett prefixat utrymme').toBe(true);

  // Byt tillbaka till demot: pekaren släpps, varumärket ligger kvar i listan.
  await picker.selectOption('maja');
  await expect(picker).toHaveValue('maja', { timeout: 20_000 });
  expect(await page.evaluate(() => localStorage.getItem('produlog-guest-workspace-id'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('pl-guest-brands'))).toContain('byredo.com');

  // Och tillbaka igen.
  await page.getByRole('combobox', { name: /Demo brand|Demo-brand/ }).selectOption(GUEST_ID);
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue(GUEST_ID, { timeout: 20_000 });
});
