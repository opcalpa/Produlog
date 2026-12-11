import { test, expect } from './fixtures';

// Kort custom-guest-lands-in-the-studio (Calle 2026-11-13): a fresh guest who opens a link to the
// studio lands IN the studio with a shoe, never in the catalog's brand picker. `?url=` brings the
// product from that page; a page that cannot be read gives the example shoe and a line.

const FAKE_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1638" height="2048"><rect width="1638" height="2048" fill="#f7f7f7"/><rect x="240" y="780" width="1160" height="360" fill="#ececec"/></svg>`;
const OTHER_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="#efe9e1"/><rect x="200" y="300" width="800" height="300" fill="#c8a27a"/></svg>`;

async function fresh(page) {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
}
const canvasWidth = (page) => page.locator('[data-custom-canvas]').evaluate((c) => c.width);

test('en färsk gäst på /demo/custom hamnar i studion med en sko, utan väljaren', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/custom');
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);
  await expect(page.getByText(/See it with|Se den med/)).toHaveCount(0);
  await expect(page).toHaveURL(/\/demo\/custom/);
});

test('?url= öppnar studion med produkten från sidan, och en omladdning läser inte butiken igen', async ({ page }) => {
  await fresh(page);
  await page.route('**/api/fetch-image**', (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: OTHER_PHOTO }));
  await page.route(/teststore\.example\/contour\.(jpg|svg)/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: OTHER_PHOTO,
  }));
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      platform: 'shopify', origin: 'https://teststore.example', host: 'teststore.example', shopName: 'Teststore', count: 1, total: 1,
      items: [{ title: 'The Contour Sand', handle: 'the-contour-sand', body_html: '<p>Sko</p>', vendor: 'Teststore',
        variants: [{ sku: 'CS-1', price: '1990.00', available: true }], images: [{ src: 'https://teststore.example/contour.svg' }] }],
    }),
  }));
  await page.goto('/demo/custom?url=' + encodeURIComponent('https://teststore.example/products/the-contour-sand'));
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1200);
  await expect(page.locator('[data-custom-panel]')).toContainText('The Contour Sand');
  await expect(page).not.toHaveURL(/url=/);
});

test('en sida som inte går att läsa ger exempelskon och en rad', async ({ page }) => {
  await fresh(page);
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"nope"}' }));
  // Feed-dörren är kaskadens andra försök: utan den här raden går testet till prod-servern (felvakten 2026-12-11).
  await page.route('**/functions/v1/ingest-feed', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"Could not reach that address."}' }));
  await page.goto('/demo/custom?url=' + encodeURIComponent('https://broken.example/products/x'));
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);
  await expect(page.getByText(/Kunde inte läsa sidan|Could not read that page/)).toBeVisible();
});

test('en gäst ser aldrig AI-bilder från den gamla delade lådan', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/custom');
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);
  // A picture left in the old shared drawer (as a signed-in user's was, before the drawers were per brand).
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('produlog-custom', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('polishes');
    req.onsuccess = () => {
      const tx = req.result.transaction('polishes', 'readwrite');
      const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      tx.objectStore('polishes').put([{ id: 1, n: 1, thumb: px, key: 'x', src: px, at: 1 }], 'studio');
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);
  const sec = page.locator('[data-custom-section="polish"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  await expect(sec).toHaveAttribute('data-open', 'true');
  await page.waitForTimeout(800);
  await expect(page.locator('[data-custom-polish-pick]')).toHaveCount(0);
});

// Kort custom-customers-are-saved (Calle 2026-11-13): a club read once stays in a list under Kunden,
// comes back on a click, and × takes it out with Ångra.
test('kunderna sparas: två klubbar i listan efter omladdning, klick lägger på, × tar bort med Ångra', async ({ page }) => {
  await fresh(page);
  const crest = (fill) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="90" fill="${fill}"/></svg>`)}`;
  const sites = {
    'https://www.dgk.example': { siteName: 'Djursholms GK', fill: '#1f3a5f', colours: ['#be3b41'] },
    'https://www.pebble.example': { siteName: 'Pebble Beach', fill: '#00856f', colours: ['#004c42'] },
  };
  await page.route('**/api/capture-site', async (route) => {
    const s = sites[JSON.parse(route.request().postData() || '{}').url];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ domStyles: { siteName: s.siteName, logoCandidates: [{ dataUrl: crest(s.fill), from: 'header' }], siteColours: s.colours } }) });
  });
  await page.route('**/api/fetch-image**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
  await page.route(/https:\/\/www\.(dgk|pebble)\.example\/?$/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/demo/custom');
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);

  const panel = page.locator('[data-custom-panel]');
  const sec = page.locator('[data-custom-section="logo"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  const name = page.locator('[data-custom-customer] input');
  const read = async (addr, club) => {
    await panel.locator('[data-custom-kit-url]').fill(addr);
    await panel.locator('[data-custom-kit-url]').press('Enter');
    await panel.locator('[data-custom-kit] [data-custom-kit-candidate="header"]').click({ timeout: 15_000 });
    await expect(name).toHaveValue(club);
  };
  await read('www.dgk.example', 'Djursholms GK');
  await page.waitForTimeout(1000); // saved by itself after a short pause
  await read('www.pebble.example', 'Pebble Beach');
  await page.waitForTimeout(1000);

  await page.reload();
  await expect.poll(() => canvasWidth(page), { timeout: 20_000 }).toBe(1638);
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  await name.click();
  const list = page.locator('[data-custom-customer-list]');
  await expect(list.locator('[data-custom-customer-item]')).toHaveCount(2);
  await expect(list).toContainText('dgk.example');

  // Pick Djursholm: its logo takes Pebble's place, and the kit is Djursholm's again.
  await list.locator('[data-custom-customer-item]', { hasText: 'Djursholms GK' }).locator('[data-custom-customer-pick]').click();
  await expect(name).toHaveValue('Djursholms GK');
  await expect(panel.locator('[data-custom-kit-site]')).toContainText('dgk.example');

  // × takes Pebble out, Ångra brings it back.
  await name.click();
  await list.locator('[data-custom-customer-item]', { hasText: 'Pebble Beach' }).locator('[data-custom-customer-remove]').click();
  await expect(list.locator('[data-custom-customer-item]')).toHaveCount(1);
  await page.locator('[data-custom-toast-action]').click();
  await name.click();
  await expect(list.locator('[data-custom-customer-item]')).toHaveCount(2);
});
