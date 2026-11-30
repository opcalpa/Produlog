import { test, expect } from './fixtures';

// Mätt 2026-11-26: kvittot sa "dina färger följde med ✓", men förinställningen
// ur sajten lade sin egen palett ovanpå (L:a Bruket, svartvit sajt: rosaröda
// priser #c44556). Sajtens färger ska vara katalogens.

const GREEN = '#00843d';
const SHOP = {
  platform: 'shopify', origin: 'https://grontkaffe.se', host: 'grontkaffe.se', shopName: 'Grönt Kaffe', count: 6, total: 6,
  items: Array.from({ length: 6 }, (_, i) => ({
    title: `Kaffe ${i + 1}`, handle: `k${i + 1}`, body_html: '<p>Rostat i Stockholm.</p>', vendor: 'Grönt Kaffe',
    variants: [{ sku: `GK-${i + 1}`, price: '129.00', available: true }],
    images: [{ src: `https://grontkaffe.se/k${i + 1}.jpg` }],
  })),
};

test('katalogen bär sajtens färger, inte förinställningens', async ({ page }) => {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SHOP) }));
  await page.route('**/api/capture-site', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ domStyles: { headingFont: 'Inter', bodyFont: 'Inter', textColor: '#212121', bgColor: '#ffffff', accentColor: GREEN, logo: '' } }),
  }));
  await page.route('**/api/site-story', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('https://grontkaffe.se/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('grontkaffe.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
  // Adress → katalog utan mellansteg (2026-11-30): inget klick på Generera.
  await page.waitForURL(/\/catalog/, { timeout: 30_000 });
  // Kvittot står först i katalogens rad.
  await expect(page.getByText(/6 av 6 produkter|6 of 6 products/).first()).toBeVisible({ timeout: 10_000 });
  const accent = await page.evaluate(async () => {
    const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /useCatalogPageStore/.test(n));
    return (await import(u)).default.getState().documentStyles.accentColor;
  });
  expect(String(accent).toLowerCase()).toBe(GREEN);
});
