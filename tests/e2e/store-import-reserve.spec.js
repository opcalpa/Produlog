import { test, expect } from './fixtures';

// Reserven (Calle + omdömesmodellen 2026-11-26): en butik som inte går att
// läsa ger inte bara en felrad. Hennes logga och färger läses ändå, och EN
// knapp visar en exempelkatalog i hennes stil, tydligt märkt som exempel.

const LOGO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="30"><text x="0" y="22" font-size="22">RESERV</text></svg>');

async function failingShop(page, { ingest }) {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill(ingest));
  await page.route('**/api/capture-site', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ domStyles: { logo: LOGO, headingFont: 'Inter', textColor: '#141414', bgColor: '#ffffff', accentColor: '#c0d3f6' }, listing: { products: [], total: 0, from: 'none', siteName: 'Reservbutiken' } }),
  }));
  await page.route('**/api/site-story', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('https://reservbutiken.se/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('reservbutiken.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
}

test('en butik som inte går att läsa ger en exempelkatalog i hennes stil, märkt som exempel', async ({ page }) => {
  await failingShop(page, { ingest: { status: 422, contentType: 'application/json', body: JSON.stringify({ reason: 'client-rendered', error: 'client-rendered', notes: [] }) } });
  const cta = page.locator('[data-import-reserve]').getByRole('button', { name: /exempelkatalog|sample catalog/i });
  await expect(cta).toBeEnabled({ timeout: 30_000 });
  await expect(page.locator('[data-import-reserve]')).toContainText(/logga och dina färger|logo and your colours/);
  await cta.click();
  await expect(page.locator('[data-reserve-receipt]')).toContainText(/Exempelprodukter i din stil|Sample products in your style/, { timeout: 20_000 });
  // Rubriken är butikens namn, inte vår exempelfil, och ingen rad påstår att produkterna kom ur hennes feed.
  await expect(page.getByText('Reservbutiken', { exact: true })).toBeVisible();
  await expect(page.getByText(/sample-feed\.xml|straight from your feed|direkt från din feed/i)).toHaveCount(0);
  await page.getByRole('button', { name: /Generera min katalog|Generate my catalog/i }).first().click();
  await page.waitForURL(/\/catalog/, { timeout: 30_000 });
  await expect(page.getByText(/Exempel i din stil|Sample in your style/i).first()).toBeVisible({ timeout: 20_000 });
});

test('för få produkter med bild räknas som för tunt och ger reserven', async ({ page }) => {
  const shop = {
    platform: 'jsonld', origin: 'https://reservbutiken.se', host: 'reservbutiken.se', count: 1, total: 1,
    items: [{ name: 'Ensam produkt', offers: { price: '100', priceCurrency: 'SEK' } }],
  };
  await failingShop(page, { ingest: { status: 200, contentType: 'application/json', body: JSON.stringify(shop) } });
  await expect(page.getByText(/för få produkter med bild|too few products with images/i)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-import-reserve]')).toBeVisible();
  await expect(page.getByRole('button', { name: /Generera min katalog|Generate my catalog/i })).toHaveCount(0);
});
