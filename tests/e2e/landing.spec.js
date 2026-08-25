import { test, expect } from './fixtures';

test('landing page renders for signed-out visitors', async ({ page }) => {
  await page.goto('/');
  // Andra halvan av rubriken, inte första: det är LÖFTET (en katalog ut) och
  // det ändras inte när vi byter vad som går IN. Första halvan gick från
  // "Spreadsheet in." till "Your shop in." 2026-08-25 och fällde det här
  // testet utan att något var trasigt. Vilket löfte som står först vaktas i
  // store-url-visibility.spec.js, där det ÄR poängen.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Catalog out.', { timeout: 20_000 });
});
