import { test, expect } from './fixtures';

// Mätt 2026-11-26 (djerfavenue.com): butiken går inte att läsa, felraden säger
// varför och vad hon kan göra i stället, men en urtonad "Generera min katalog"
// stod kvar under den, en återvändsgränd till. Efter ett fel syns bara felet.

test('en butik som inte går att läsa lämnar ingen Generera-knapp kvar', async ({ page }) => {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 422, contentType: 'application/json',
    body: JSON.stringify({ reason: 'client-rendered', error: 'client-rendered', notes: [] }),
  }));
  // Feed-dörren är kaskadens andra försök: utan den här raden går testet till prod-servern (felvakten 2026-12-11).
  await page.route('**/functions/v1/ingest-feed', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"Could not reach that address."}' }));
  await page.route('https://skalbutik-test.se/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('skalbutik-test.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
  await expect(page.getByText(/Inget fel på länken|Nothing wrong with your link/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /Generera min katalog|Generate my catalog/i })).toHaveCount(0);
});
