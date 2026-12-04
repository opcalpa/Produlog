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

// Kort try-link-redirect-not-shareable: Calle kopierade adressfältet efter omdirigeringen och
// skickade DEN till Gustav; i en ren webbläsare visade den fel produkt (13 nov) och en tom studio (4 dec).
test('provlänken: adressen den landar på visar samma sko i en annan webbläsare', async ({ page, browser }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await mockLink(page);
  await page.goto('/try/goatlane-abc123');
  await expect(page).toHaveURL(/\/demo\/custom\?row=row-try-tour&via=try&try=goatlane-abc123/, { timeout: 30_000 });
  const copied = page.url();

  const other = await browser.newContext();
  try {
    await other.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
    await mockLink(other);
    const p2 = await other.newPage();
    await p2.goto(copied);
    await expect(p2).toHaveURL(/\/demo\/custom\?row=row-try-tour&via=try&try=goatlane-abc123/, { timeout: 30_000 });
    const canvas = p2.locator('[data-custom-canvas]');
    await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
    const sid = await p2.evaluate(() => {
      const ws = localStorage.getItem('produlog-guest-workspace-id');
      return JSON.parse(localStorage.getItem('pl-guest-brands') || '[]').find((b) => b.id === ws)?.sid;
    });
    expect(sid).toBe('goatlane-abc123');
  } finally { await other.close(); }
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
  await expect(reply).toContainText('Svara Goatlane');
  await expect(reply).toHaveAttribute('href', /^mailto:hello@goatlane\.example\?subject=Tour%20f%C3%B6r%20Djursholms%20Golfklubb$/);
  await expect(page.locator('[data-share-owner-door], [data-share-bar], [data-custom-studio]')).toHaveCount(0);
  await expect(view.locator('[data-presentation-made] a')).toHaveAttribute('href', /getprodulog\.com\/\?ref=share&sid=goatlane-sale123/);
});

// Kort custom-share-page-sells (Calle 2026-11-12): the page's own title (not the original's colour
// words), "To" on its own line above it, the logo on the centre axis, the brand's dark colour and
// its website under the reply.
test('säljsidan: egen rubrik, Till i remsan bredvid loggan, varumärkets färg och webbadress', async ({ page }) => {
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
  // The strip: the brand and the addressee on ONE ruled line (Calle: "lite random" when they floated apart).
  const brandBox = await view.locator('[data-presentation-brand]').boundingBox();
  const stripTo = await view.locator('[data-presentation-to]').boundingBox();
  expect(Math.abs((brandBox.y + brandBox.height / 2) - (stripTo.y + stripTo.height / 2))).toBeLessThan(6);
  await expect(view).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(view.locator('[data-presentation-web]')).toHaveText('goatlane.com');
  await expect(view.locator('[data-presentation-reply]')).toHaveAttribute('href', /subject=Tour%20Classic%20%C3%97%20Djursholms%20Golfklubb$/);
});

// Kort share-page-wears-the-brand + share-page-presentations + share-page-zoom-like-a-shop (Calle 2026-11-12):
// a brand whose catalog is white gets a white page with dark text (the placeholder palette never paints it);
// the details table, the swatches and the close-up show; a click on the picture opens it and further clicks
// zoom 2× → 4× → back while the picture stays open; Esc closes.
test('säljsidan: varumärkets papper, detaljer, närbild, och bilden zoomar som i en butik', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  const PNG = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#f2f2f2"/><rect x="200" y="400" width="400" height="200" fill="#1f3a5f"/></svg>').toString('base64');
  const presentation = { v: 2, lang: 'sv', at: Date.UTC(2026, 10, 12), images: [{ src: PNG }, { src: PNG, role: 'detail' }], title: 'Tour Classic × Djursholms GK', to: 'Gustav',
    message: 'Hej!', swatches: [{ hex: '#1f3a5f', name: 'Hälflik', material: 'Lack (blankt)' }], details: [{ label: 'Pris', value: '1 450 kr' }, { label: 'Leverans', value: '8 veckor' }],
    from: { brand: 'Goatlane', email: 'hello@goatlane.example' }, look: { paper: '#ffffff', ink: '#000000', font: '' } };
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog_meta/, (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([{ row_exists: true, expired: false, has_password: false, title: 'Tour Classic × Djursholms GK' }]) }));
  await page.route(/\/rest\/v1\/rpc\/get_shared_catalog$/, (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([{ snapshot: { presentation }, title: 'Tour', recipient_name: 'Gustav' }]) }));
  await page.goto('/share/goatlane-sale125');
  const view = page.locator('[data-presentation]');
  await expect(view).toBeVisible({ timeout: 30_000 });
  await expect(view).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(view.locator('[data-presentation-product]')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(view.locator('[data-presentation-when]')).toHaveText('nov 2026');
  await expect(view.locator('[data-presentation-details]')).toContainText('1 450 kr');
  await expect(view.locator('[data-presentation-swatches]')).toContainText('Hälflik · Lack (blankt)');
  await expect(view.locator('[data-presentation-detail-img]')).toBeVisible();
  // Wide: the picture left, the words right.
  const img = await view.locator('[data-presentation-image]').boundingBox();
  const h1 = await view.locator('[data-presentation-product]').boundingBox();
  expect(h1.x).toBeGreaterThan(img.x + img.width - 2);

  await view.locator('[data-presentation-image]').click();
  const viewer = page.locator('[data-presentation-viewer]');
  await expect(viewer).toBeVisible();
  const big = viewer.locator('[data-presentation-viewer-img]');
  await big.click(); await expect(viewer).toHaveAttribute('data-zoom', '2');
  await big.click(); await expect(viewer).toHaveAttribute('data-zoom', '4');
  await big.click(); await expect(viewer).toHaveAttribute('data-zoom', '1');
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);

  // A phone: the same parts stacked.
  await page.setViewportSize({ width: 390, height: 844 });
  const img2 = await view.locator('[data-presentation-image]').boundingBox();
  const h12 = await view.locator('[data-presentation-product]').boundingBox();
  expect(h12.y).toBeGreaterThan(img2.y + img2.height - 2);
});
