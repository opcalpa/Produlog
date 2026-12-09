import { test, expect } from './fixtures';

// Kort onboarding-thinking-screen (Calle 2026-11-30): medan en inklistrad butik
// läses visas bara butikens adress och tre steg som bockas av. Ingen knapp som
// ser ut att vänta på henne, bara Avbryt, och sedan katalogen av sig själv.

const SHOP = {
  platform: 'shopify', origin: 'https://tankebutik.se', host: 'tankebutik.se', shopName: 'Tänkebutik', count: 6, total: 40,
  items: Array.from({ length: 6 }, (_, i) => ({
    title: `Vas ${i + 1}`, handle: `v${i + 1}`, body_html: '<p>Handgjord.</p>', vendor: 'Tänkebutik',
    variants: [{ sku: `TB-${i + 1}`, price: '450.00', available: true }],
    images: [{ src: `https://tankebutik.se/v${i + 1}.jpg` }],
  })),
};

async function start(page, { captureDelayMs, png = null }) {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SHOP) }));
  await page.route('**/api/capture-site', async (route) => {
    await new Promise((r) => setTimeout(r, captureDelayMs));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ domStyles: { textColor: '#222222', bgColor: '#ffffff', accentColor: '#7a4b2a', logo: '' } }) }).catch(() => {});
  });
  await page.route('**/api/site-story', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('https://tankebutik.se/**', (route) => (png && /\/v[1-5]\.jpg$/.test(route.request().url())
    ? route.fulfill({ status: 200, contentType: 'image/png', body: png })
    : route.fulfill({ status: 404, body: '' })));
  await page.goto('/');
  await page.getByPlaceholder(/dittvarumärke|yourbrand/i).filter({ visible: true }).first().fill('tankebutik.se');
  await page.getByRole('button', { name: /Bygg min katalog|Build my catalog/i }).filter({ visible: true }).first().click();
}

test('butiken läses på en tänkande skärm utan knappar, och katalogen öppnas av sig själv', async ({ page }) => {
  await start(page, { captureDelayMs: 3000 });
  const screen = page.locator('[data-thinking-screen]');
  await expect(screen).toBeVisible({ timeout: 20_000 });
  await expect(screen).toContainText('tankebutik.se');
  await expect(screen.locator('[data-thinking-step="products"]')).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
  await expect(screen.locator('[data-thinking-step="products"]')).toContainText(/6 av 40|6 of 40/);
  // Inget att klicka på utom Avbryt.
  await expect(page.getByRole('button', { name: /Generera|Generate|Bygger din katalog|Building your catalog/i })).toHaveCount(0);
  await expect(screen.getByRole('button')).toHaveCount(1);
  await page.waitForURL(/\/catalog/, { timeout: 30_000 });
});

test('Avbryt stoppar: ingen katalog byggs efteråt', async ({ page }) => {
  await start(page, { captureDelayMs: 6000 });
  const screen = page.locator('[data-thinking-screen]');
  await expect(screen.locator('[data-thinking-step="products"]')).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
  await screen.locator('[data-thinking-cancel]').click();
  await page.waitForURL((u) => !/\/catalog|\/onboarding/.test(u.pathname), { timeout: 10_000 });
  await page.waitForTimeout(8000);
  expect(new URL(page.url()).pathname).not.toMatch(/\/catalog/);
});

// Calle 2026-12-09: skärmen i startsidans mörka hand, hennes produktbilder när
// produkterna är lästa, och en bild som inte laddar syns inte alls.
test('produktbilderna tonar in på den mörka skärmen, och en trasig bild syns inte', async ({ page }) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  // v1–v5 laddar, v6 svarar 404 och ska inte synas.
  await start(page, { captureDelayMs: 4000, png });
  const screen = page.locator('[data-thinking-screen]');
  await expect(screen).toBeVisible({ timeout: 20_000 });
  await expect(screen).toHaveCSS('background-color', 'rgb(10, 10, 12)');
  await expect(screen.getByRole('heading', { level: 1 })).toHaveText('tankebutik.se');
  await expect(screen.locator('[data-thinking-step="products"]')).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
  await expect(screen.locator('img[data-thinking-thumb]')).toHaveCount(5, { timeout: 5_000 });
  await page.waitForURL(/\/catalog/, { timeout: 30_000 });
});
