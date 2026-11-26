import { test, expect } from './fixtures';

// Betyget (2026-11-26): en parkerad domän gav 1 produkt utan bild och kvittot
// sa ✓. Färre än 4 produkter MED BILD är ingen katalog: ärligt besked och
// kalkylarket som nästa steg, ingen Generera-knapp mot en katalog som ser trasig ut.

test('för få produkter med bild ger ett ärligt besked, inte en trasig katalog', async ({ page }) => {
  const shop = {
    platform: 'jsonld', origin: 'https://tunnbutik.se', host: 'tunnbutik.se', count: 1, total: 1,
    items: [{ name: 'Ensam produkt', offers: { price: '100', priceCurrency: 'SEK' } }],
  };
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(shop) }));
  await page.route('https://tunnbutik.se/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('tunnbutik.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
  await expect(page.getByText(/för få produkter med bild|too few products with images/i)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /Generera min katalog|Generate my catalog/i })).toHaveCount(0);
});
