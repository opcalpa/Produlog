import { test, expect } from './fixtures';

// 2026-11-30 (careofcarl.se): golvet läser upp till tre kategorier ur menyn
// samtidigt. Katalogen får kapitlen, och kvittot säger vilka som lästes.

const tiles = (cat, pre, n) => Array.from({ length: n }, (_, i) => ({
  '@type': 'Product', name: `${pre} ${i + 1}`, image: [`https://kapitelbutik.se/${pre}-${i}.jpg`],
  url: `https://kapitelbutik.se/${pre}/${i}`, offers: { price: '499', priceCurrency: 'SEK' }, category: cat,
}));

test('butiken läses ur tre kategorier, och kvittot säger vilka', async ({ page }) => {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 422, contentType: 'application/json',
    body: JSON.stringify({ reason: 'client-rendered', error: 'client-rendered', notes: [] }),
  }));
  // Feed-dörren är kaskadens andra försök: utan den här raden går testet till prod-servern (felvakten 2026-12-11).
  await page.route('**/functions/v1/ingest-feed', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"Could not reach that address."}' }));
  await page.route('**/api/capture-site', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      domStyles: { textColor: '#222222', bgColor: '#ffffff', accentColor: '#7a4b2a', logo: '' },
      listing: {
        products: [...tiles('Kläder', 'Jacka', 8), ...tiles('Skor', 'Sko', 8), ...tiles('Väskor', 'Väska', 8)],
        total: 90, chapter: 'Kläder', chapters: ['Kläder', 'Skor', 'Väskor'], url: 'https://kapitelbutik.se/klader', from: 'nav', siteName: 'Kapitelbutik',
      },
    }),
  }));
  await page.route('**/api/site-story', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('https://kapitelbutik.se/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('kapitelbutik.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
  await page.waitForURL(/\/catalog/, { timeout: 40_000 });
  await expect(page.getByText(/24 av 90 produkter ur Kläder, Skor och Väskor|24 of 90 products from Kläder, Skor and Väskor/).first()).toBeVisible({ timeout: 10_000 });
});
