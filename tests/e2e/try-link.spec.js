import { test, expect } from './fixtures';
import { EXAMPLE_RECIPE } from '../../src/components/customizer/example.js';

// Kort plg-try-link: /try/<id> lägger en delad katalog i besökarens EGET
// gästvarumärke och går rakt in i studion med produkten och designen öppna.
// Servern (get_shared_catalog_meta / get_shared_catalog) mockas; fotot är
// samma syntetiska sko som i custom-studio.spec.js.

const PHOTO_URL = 'https://cdn.shopify.com/s/files/1/0399/2194/2683/files/TheTourClassicwhite-try.png';
const FAKE_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1638" height="2048">
<rect width="1638" height="2048" fill="#f7f7f7"/>
<rect x="240" y="780" width="1160" height="360" fill="#ececec"/>
<rect x="262" y="800" width="130" height="140" fill="#d2ceca"/>
</svg>`;

const { photo, ...design } = EXAMPLE_RECIPE; // eslint-disable-line no-unused-vars
const ROW = 'row-try-tour';
const SNAPSHOT = {
  v: 1,
  table: {
    headers: [{ id: 'h1', name: 'Name', type: 'text' }, { id: 'h2', name: 'SKU', type: 'text' }, { id: 'h3', name: 'Image', type: 'image' }],
    rows: [
      { id: ROW, cells: ['Tour Classic White', 'TC-WHITE', PHOTO_URL] },
      { id: 'row-try-2', cells: ['The Contour Sand', 'CT-SAND', ''] },
    ],
    categoryImages: {}, categoryDescriptions: {},
  },
  profile: { brandName: 'Goatlane', websiteUrl: 'https://goatlane.com' },
  try: { next: `/custom?row=${ROW}&via=try` },
  custom: { byOrigin: { [ROW]: { recipe: design, at: 1 } } },
};

async function mockLink(page, { password = null } = {}) {
  let views = 0;
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog_meta/, (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ row_exists: true, expired: false, has_password: !!password, title: 'Goatlane' }]), // prod's real shape
  }));
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog$/, async (route) => {
    const body = route.request().postDataJSON() || {};
    if (password && body.p_password !== password) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    views += 1;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ snapshot: SNAPSHOT, title: 'Goatlane' }]) });
  });
  await page.route(/TheTourClassicwhite-try/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  return () => views;
}

test('provlänken: rakt in i studion med produkten och designen, i ett eget varumärke', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await mockLink(page);
  await page.goto('/try/goatlane-abc123');

  await expect(page).toHaveURL(/\/demo\/custom\?row=row-try-tour&via=try/, { timeout: 30_000 });
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  // Den som kom via en provlänk ska leka: Ytor är öppen, inte sparformuläret.
  await expect(page.locator('[data-custom-section="zones"]')).toHaveAttribute('data-open', 'true');
  await expect(page.locator('[data-custom-section="save"]')).toHaveAttribute('data-open', 'false');

  // Ett eget gästvarumärke, knutet till länken; designen ligger i dess utrymme.
  const state = await page.evaluate(() => {
    const ws = localStorage.getItem('produlog-guest-workspace-id');
    const reg = JSON.parse(localStorage.getItem('pl-guest-brands') || '[]');
    const recipe = JSON.parse(localStorage.getItem(`ws-${ws}-pl-custom-studio-v1`) || 'null');
    return { ws, sid: reg.find((b) => b.id === ws)?.sid, layers: recipe?.layers?.length || 0 };
  });
  expect(state.ws).toMatch(/^guest/);
  expect(state.sid).toBe('goatlane-abc123');
  expect(state.layers).toBeGreaterThan(0);

  // Hennes ändring vinner: ett nytt klick på samma länk skriver inte över hennes kopia.
  await page.evaluate((ws) => {
    const k = `ws-${ws}-pl-custom-studio-v1`;
    const r = JSON.parse(localStorage.getItem(k)); r.layers = r.layers.slice(0, 1); localStorage.setItem(k, JSON.stringify(r));
  }, state.ws);
  await page.goto('/try/goatlane-abc123');
  await expect(page).toHaveURL(/\/demo\/custom/, { timeout: 30_000 });
  const again = await page.evaluate(() => {
    const ws = localStorage.getItem('produlog-guest-workspace-id');
    return { ws, layers: JSON.parse(localStorage.getItem(`ws-${ws}-pl-custom-studio-v1`) || 'null')?.layers?.length };
  });
  expect(again.ws).toBe(state.ws);
  expect(again.layers).toBe(1);
});

test('provlänken med lösenord frågar efter det, och fel lösenord släpper inte in', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await mockLink(page, { password: 'klubb' });
  await page.goto('/try/goatlane-locked');
  await expect(page.locator('[data-try-problem="password"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-try-problem] input[type="password"]').fill('klubb');
  await page.locator('[data-try-problem] button[type="submit"]').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=row-try-tour/, { timeout: 30_000 });
});

// Kort share-edit-door-to-try: samma rad som läsrum. Ägarens länk (?owner=1)
// visar katalogen som kunden ser den plus EN rad som öppnar provkopian; utan
// owner är länken exakt det kunden får (ingen rad).
test('provlänkens läsrum: ägaren får en rad som öppnar en egen kopia, kunden får ingen', async ({ page, context }) => {
  // Dörren öppnar en NY flik: mockarna ligger på kontexten så att den ser samma server.
  await context.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await mockLink(context);
  await context.route(/\/rest\/v1\/rpc\/get_shared_catalog$/, (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ snapshot: SNAPSHOT, title: 'Goatlane', recipient_name: 'Djursholms Golfklubb' }]),
  }));

  await page.goto('/share/goatlane-abc123');
  await expect(page.locator('[data-share-bar]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.pl-share-recipient')).toContainText('Djursholms Golfklubb');
  await expect(page.locator('[data-share-owner-door]')).toHaveCount(0);

  await page.goto('/share/goatlane-abc123?owner=1');
  const door = page.locator('[data-share-owner-door]');
  await expect(door).toBeVisible({ timeout: 30_000 });
  await expect(door).toHaveAttribute('data-share-door-kind', 'try');
  await expect(door).toHaveAttribute('href', '/try/goatlane-abc123');
  await expect(door).toContainText('opens your own copy');

  const [copy] = await Promise.all([context.waitForEvent('page'), door.click()]);
  await expect(copy).toHaveURL(/\/demo\/custom\?row=row-try-tour&via=try/, { timeout: 30_000 });
  await copy.close();
});

// Kort custom-send-is-a-presentation-page (Calle 2026-11-12): the customer of the customer gets a
// page with the chosen picture, the sender's name, the message and ONE thing to do. Nothing to edit.
test('säljsidan: bilden, meddelandet och en svarsknapp, ingen dörr till editorn', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQBcvHMkAAAAAElFTkSuQmCC';
  const presentation = { v: 1, lang: 'sv', images: [{ src: PIXEL }], product: 'Tour', customer: 'Djursholms Golfklubb', message: 'Här är skon i klubbens färger.', from: { brand: 'Goatlane', email: 'hello@goatlane.example' } };
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog_meta/, (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ row_exists: true, expired: false, has_password: false, title: 'Tour för Djursholms Golfklubb' }]),
  }));
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog$/, (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([{ snapshot: { presentation }, title: 'Tour', recipient_name: 'Djursholms Golfklubb' }]),
  }));
  await page.goto('/share/goatlane-sale123');
  const view = page.locator('[data-presentation]');
  await expect(view).toBeVisible({ timeout: 30_000 });
  await expect(view.locator('[data-presentation-image]')).toHaveAttribute('src', PIXEL);
  await expect(view.locator('[data-presentation-to]')).toHaveText('Till Djursholms Golfklubb');
  await expect(view.locator('[data-presentation-message]')).toHaveText('Här är skon i klubbens färger.');
  const reply = view.locator('[data-presentation-reply]');
  await expect(reply).toHaveText('Svara Goatlane');
  await expect(reply).toHaveAttribute('href', /^mailto:hello@goatlane\.example\?subject=Tour%20f%C3%B6r%20Djursholms%20Golfklubb$/);
  await expect(page.locator('[data-share-owner-door], [data-share-bar], [data-custom-studio]')).toHaveCount(0);
  await expect(view.locator('[data-presentation-made] a')).toHaveAttribute('href', /getprodulog\.com\/\?ref=share&sid=goatlane-sale123/);
});

// Kort custom-share-page-sells (Calle 2026-11-12): the page's own title (not the original's colour
// words), "To" on its own line above it, the logo on the centre axis, the brand's dark colour and
// its website under the reply.
test('säljsidan: egen rubrik, Till ovanför, en axel, varumärkets färg och webbadress', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQBcvHMkAAAAAElFTkSuQmCC';
  const presentation = { v: 1, lang: 'sv', images: [{ src: PIXEL }], product: 'Tour Classic White/Navy', title: 'Tour Classic × Djursholms Golfklubb', customer: 'Djursholms Golfklubb', to: 'Gustav', message: 'Hej!', from: { brand: 'Goatlane', email: 'hello@goatlane.example', web: 'https://www.goatlane.com/sv' }, look: { bg: '#000000', font: '' } };
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog_meta/, (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ row_exists: true, expired: false, has_password: false, title: 'Tour Classic × Djursholms Golfklubb' }]),
  }));
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog$/, (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([{ snapshot: { presentation }, title: 'Tour', recipient_name: 'Gustav' }]),
  }));
  await page.goto('/share/goatlane-sale124');
  const view = page.locator('[data-presentation]');
  await expect(view).toBeVisible({ timeout: 30_000 });
  await expect(view.locator('[data-presentation-product]')).toHaveText('Tour Classic × Djursholms Golfklubb');
  await expect(view.locator('[data-presentation-to]')).toHaveText('Till Gustav');
  const toBox = await view.locator('[data-presentation-to]').boundingBox();
  const h1Box = await view.locator('[data-presentation-product]').boundingBox();
  expect(toBox.y).toBeLessThan(h1Box.y);
  const brandBox = await view.locator('[data-presentation-brand]').boundingBox();
  const vw = page.viewportSize().width;
  expect(Math.abs(brandBox.x + brandBox.width / 2 - vw / 2)).toBeLessThan(8);
  await expect(view).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(view.locator('[data-presentation-web]')).toHaveText('goatlane.com');
  await expect(view.locator('[data-presentation-reply]')).toHaveAttribute('href', /subject=Tour%20Classic%20%C3%97%20Djursholms%20Golfklubb$/);
});
