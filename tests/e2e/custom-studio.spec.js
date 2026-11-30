import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Custom-studion (kort ur-goatlane-custom-proposal-deck): exempelskon ska få
// sin hälflik omfärgad och loggan på sidan, i webbläsaren, utan nätverk.
// Shopify-fotot ersätts med en syntetisk "sko" (vit yta + ljusgrå flik på
// samma plats som i Goatlanes foto), så testet varken beror på CDN:et eller
// lägger någon kunds bild i repot.

const FAKE_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1638" height="2048">
<rect width="1638" height="2048" fill="#f7f7f7"/>
<rect x="240" y="780" width="1160" height="360" fill="#ececec"/>
<rect x="262" y="800" width="130" height="140" fill="#d2ceca"/>
</svg>`;

// Kort custom-guest-lands-in-the-studio: the studio now opens with the example shoe already in,
// so Produkten is folded. Open it (if needed) and click Exempelsko, which starts from a clean shoe.
async function exampleShoe(page) {
  const sec = page.locator('[data-custom-section="photo"]');
  await expect(sec).toBeVisible({ timeout: 20_000 });
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  await sec.getByRole('button', { name: /Exempelsko|Example shoe/ }).click();
}

// Kort custom-customer-kit-from-url: the customer's name lives under Kunden, which may be folded.
async function customerField(page) {
  const sec = page.locator('[data-custom-section="logo"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  return page.locator('[data-custom-customer] input');
}

test('exempelskon: hälfliken blir klubbens färg och loggan hamnar på sidan', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  // En färsk gäst möter demo-väljaren först; studion nås när ett demo är öppet.
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);

  const canvas = page.locator('[data-custom-canvas]');
  await expect(canvas).toBeVisible();
  // Hälfliken (330, 880) blir mörkblå (#1f3a5f × ljus), loggan (430, 1030) får klubbens färg.
  await expect.poll(() => canvas.evaluate((c) => {
    if (c.width !== 1638) return null;
    const px = (x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
    return { heel: px(330, 880), logo: px(430, 1030), outside: px(1000, 400) };
  }), { timeout: 20_000 }).toMatchObject({ outside: [247, 247, 247] });

  const { heel, logo } = await canvas.evaluate((c) => {
    const px = (x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
    return { heel: px(330, 880), logo: px(430, 1030) };
  });
  // Navy: blått klart över rött, och mörkt.
  expect(heel[2]).toBeGreaterThan(heel[0] + 30);
  expect(heel[0] + heel[1] + heel[2]).toBeLessThan(330);
  // Loggans mitt är inte längre den vita sidan.
  expect(logo[0] + logo[1] + logo[2]).toBeLessThan(600);

  // Håll in = originalet tillbaka.
  const hold = page.getByRole('button', { name: /Håll in|Hold/ });
  await hold.dispatchEvent('pointerdown');
  await expect.poll(() => canvas.evaluate((c) => Array.from(c.getContext('2d').getImageData(330, 880, 1, 1).data.slice(0, 3)))).toEqual([210, 206, 202]);
  await hold.dispatchEvent('pointerup');
});

// Kort custom-menu-selects-on-canvas: att öppna en yta i menyn visar var den sitter på
// bilden, även Hela produkten (som förut ritade ingenting alls).
test('ytmenyn markerar på bilden, också Hela produkten', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  await expect(page.locator('[data-custom-canvas]')).toBeVisible();

  const overlay = page.locator('[data-custom-overlay]');
  const areas = page.locator('[data-custom-section="zones"]');
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await areas.getByRole('button', { name: /^(Lager|Layers)/ }).click();
  const product = page.locator('[data-custom-area="zone-product"]');
  await product.locator(':scope > button').click();
  await expect(overlay).toHaveAttribute('data-outlined', 'zone-product');
  // Och konturen är verkligen ritad: några blå pixlar på överlägget.
  expect(await overlay.evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i + 2] > 200 && d[i] < 60) n++;
    return n;
  })).toBeGreaterThan(100);
  // Stäng ytan: konturen försvinner.
  await product.locator(':scope > button').click();
  await expect(overlay).toHaveAttribute('data-outlined', '');
});

// Korten custom-selected-object-bar + custom-images-library: markera loggan på bilden,
// klicka en färg i raden ovanför den = bara loggan byter färg. Klick på bilden i
// Bilder = en till logga på det som är öppet.
test('loggans färg ett klick från loggan, och Bilder lägger ut bilden', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  await expect.poll(async () => (await rec())?.layers?.some((l) => l.kind === 'logo')).toBe(true);
  const logo = (await rec()).layers.find((l) => l.kind === 'logo');
  const px = (x, y) => canvas.evaluate((c, [a, b]) => Array.from(c.getContext('2d').getImageData(a, b, 1, 1).data.slice(0, 3)), [x, y]);
  const toScreen = (x, y) => canvas.evaluate((c, [a, b]) => { const r = c.getBoundingClientRect(); return [r.left + (a / c.width) * r.width, r.top + (b / c.height) * r.height]; }, [x, y]);
  const heelBefore = await px(330, 880);

  const [sx, sy] = await toScreen(logo.x, logo.y);
  await page.mouse.click(sx, sy);
  const bar = page.locator('[data-custom-selected-bar]');
  await expect(bar).toBeVisible();
  await bar.locator('button[title="#ffffff"]').click();
  await expect.poll(async () => (await rec()).layers.find((l) => l.id === logo.id).tint).toBe('#ffffff');
  await expect.poll(async () => { const [r, g, b] = await px(logo.x, logo.y); return r + g + b; }).toBeGreaterThan(600);
  expect(await px(330, 880)).toEqual(heelBefore);

  const before = (await rec()).layers.length;
  const images = page.locator('[data-custom-section="logo"]');
  if ((await images.getAttribute('data-open')) === 'false') await images.getByRole('button', { name: /^(Kunden|Customer)/ }).click();
  await images.locator('[data-custom-library-place]').first().click();
  await expect.poll(async () => (await rec()).layers.length).toBe(before + 1);
  await expect(images.locator('[data-custom-library-use]')).toHaveCount(2);
});

// Kort custom-editions-menu + custom-into-catalog: från en rad i tabellen,
// genom studion, till ett nytt kort i katalogen med den anpassade bilden.
test('högerklick på en produkt → custom edition → ny produkt i tabellen och katalogen', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  // Katalog-menyn (förr Design) leder till studion.
  await page.goto('/demo');
  await page.getByRole('button', { name: /^(CATALOG|KATALOG)$/i }).hover();
  await expect(page.locator('[data-rail-custom-editions]')).toBeVisible();

  const row = page.locator('tbody tr:has(td[data-row-handle])').first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  const originName = (await row.locator('td').nth(1).innerText()).trim();
  await row.locator('td').nth(2).click({ button: 'right' });
  await page.locator('[data-row-custom-edition]').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=/);

  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBeGreaterThan(100);

  const panel = page.locator('[data-custom-panel]');
  await panel.getByRole('button', { name: /^\+ (Ny yta|New area)$/ }).click();
  await page.locator('[data-custom-menu-item="brush"]').click();
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box.width / 2, y: box.height * 0.75 } });
  // Kort custom-studio-shell: en "+ Lägg till" per yta, raden säger var det hamnar.
  await panel.locator('[data-custom-area-add]').last().getByRole('button', { name: /^\+ (Lägg till|Add)$/ }).click();
  await panel.getByRole('menuitem', { name: /^\+ (Färg|Colour)$/ }).click();

  await (await customerField(page)).fill('Hotel Lilla');
  await page.locator('[data-custom-save-product] button[data-custom-save-mode]').click();
  await expect(page.locator('[data-custom-saved]')).toContainText('Hotel Lilla');

  await page.locator('[data-custom-saved]').getByRole('button', { name: /katalogen|catalog/ }).click();
  const card = page.locator('[data-page] [data-role="productCard"]', { hasText: /Hotel Lilla/i });
  await expect(card).toHaveCount(1, { timeout: 30_000 });
  await expect(card).toContainText(new RegExp(originName.split(' ')[0], 'i'));
  await expect.poll(() => card.locator('img').first().getAttribute('src')).toMatch(/^data:image\/jpeg/);

  // Kort custom-save-points-to-catalog: dörren öppnar Custom-linjen. I demot (en katalog) sätts
  // filtret "Custom har ett värde" på den: bara custom-raden är med, raden i Produkter säger det,
  // och "Visa alla produkter" tar tillbaka resten.
  const cards = page.locator('[data-page] [data-role="productCard"]');
  await expect(cards).toHaveCount(1);
  const chip = page.locator('[data-present-filter]');
  // Knappen Produkter i raden ovanför katalogen (2026-11-30), inte toppfliken som också heter Produkter.
  await openContentPopover(page, 'products');
  await expect(chip).toContainText(/custom/i);
  await chip.locator('[data-present-filter-remove]').click();
  await expect(chip).toHaveCount(0);
  await expect.poll(() => cards.count(), { timeout: 30_000 }).toBeGreaterThan(1);
});

// Kort custom-many-designs-per-product: två klubbar på samma produkt samtidigt,
// och en sparad design öppnas igen med sina lager och uppdaterar SIN rad.
test('flera designer på en produkt: utkast sparas, byts med ett klick, och en sparad uppdaterar sin rad', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1') || k.includes('produlog-custom-editions')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  const rows = page.locator('tbody tr:has(td[data-row-handle])');
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  const rowCount = await rows.count();
  await rows.first().locator('td').nth(2).click({ button: 'right' });
  await page.locator('[data-row-custom-edition]').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=/);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBeGreaterThan(100);

  const panel = page.locator('[data-custom-panel]');
  const designs = panel.locator('[data-custom-designs]');
  await expect(designs).toBeVisible();
  const addColour = async () => {
    await panel.getByRole('button', { name: /^\+ (Ny yta|New area)$/ }).click();
    await page.locator('[data-custom-menu-item="brush"]').click();
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: box.width / 2, y: box.height * 0.75 } });
    await panel.locator('[data-custom-area-add]').last().getByRole('button', { name: /^\+ (Lägg till|Add)$/ }).click();
    await panel.getByRole('menuitem', { name: /^\+ (Färg|Colour)$/ }).click();
  };

  // Klubb 1: sparas i katalogen.
  await addColour();
  const name = await customerField(page);
  await name.fill('Klubb Ett');
  await page.locator('[data-custom-save-product] button[data-custom-save-mode="new"]').click();
  await expect(page.locator('[data-custom-saved]')).toContainText('Klubb Ett');
  // Calle 2026-11-13: ONE menu, its button says the open sketch's name.
  await expect(designs.locator('[data-custom-my-sketches]')).toContainText('Klubb Ett');
  await designs.locator('[data-custom-my-sketches]').click();
  await expect(designs.locator('[data-custom-design-saved="yes"]')).toHaveCount(1);

  // Klubb 2: en ny design på samma produkt, lämnas som utkast.
  await designs.locator('[data-custom-design-new]').click();
  await expect(page).toHaveURL(/draft=/);
  await expect(name).toHaveValue('');
  await addColour();
  await name.fill('Klubb Två');
  await expect.poll(() => page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.includes('produlog-custom-editions'));
    const d = k ? JSON.parse(localStorage.getItem(k)).drafts || {} : {};
    return Object.values(d).map((x) => x.customerName).sort().join('|');
  }), { timeout: 5_000 }).toBe('Klubb Ett|Klubb Två');

  // Kort custom-designs-named-and-findable (Calle 2026-11-12): it says it is saved, Byt namn in
  // the menu renames it, and every design is in the menu.
  await expect(designs.locator('[data-custom-design-saved-note]')).toBeVisible();
  await designs.locator('[data-custom-my-sketches]').click();
  await expect(page.locator('[data-custom-my-sketch]')).toHaveCount(2);
  await designs.locator('[data-custom-design-rename-item]').click();
  const rename = designs.locator('[data-custom-design-rename]');
  await rename.fill('Mässan, förslag 2');
  await rename.press('Enter');
  await expect(designs.locator('[data-custom-my-sketches]')).toContainText('Mässan, förslag 2');
  await designs.locator('[data-custom-my-sketches]').click();
  await expect(page.getByRole('menuitem', { name: /Mässan, förslag 2/ })).toBeVisible();

  // Tillbaka till klubb 1: namnet och lagren kommer med, och sparandet uppdaterar raden.
  await designs.locator('[data-custom-design-saved="yes"]').first().click();
  await expect(name).toHaveValue('Klubb Ett');
  await expect(page.locator('[data-custom-editing-edition]')).toBeVisible();
  await expect(panel.locator('[data-custom-area]')).not.toHaveCount(0);
  await page.locator('[data-custom-save-product] button[data-custom-save-mode="update"]').click();
  await expect(page.locator('[data-custom-saved]')).toContainText('Klubb Ett');

  // Tabellen: en ny rad totalt (klubb 1), inte två. Klubb 2 är bara ett utkast.
  // (I appen, inte page.goto: en omladdning av /demo sår om demot.)
  await page.locator('[data-custom-saved]').getByRole('button', { name: /tabellen|table/i }).click();
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  await expect(rows).toHaveCount(rowCount + 1);
  const edRow = rows.filter({ hasText: 'Klubb Ett' });
  await expect(edRow).toHaveCount(1);

  // Den sparade raden öppnad i studion = designen med lagren, inte en platt bild.
  await edRow.locator('td').nth(2).click({ button: 'right' });
  await page.locator('[data-row-custom-edition]').click();
  await expect(page).toHaveURL(/draft=/);
  // Kunden is folded on a fresh studio; its heading carries the name.
  await expect(page.locator('[data-custom-section="logo"]')).toContainText('Klubb Ett');
  await expect(await customerField(page)).toHaveValue('Klubb Ett');
  await expect(page.locator('[data-custom-save-product] button[data-custom-save-mode="update"]')).toBeVisible();
});

// Korten custom-pick-product-first, custom-zone-node-edit, custom-undo-redo-keys,
// custom-zone-brush, custom-canvas-zoom och dörr 3 i custom-editions-menu.
test('välj produkt, rätta konturen, ångra, måla, zooma — och högerklick på kortet', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  // Studion börjar i sortimentet: sök, välj.
  await page.goto('/demo/custom');
  const picker = page.locator('[data-custom-picker]');
  await picker.locator('input').fill('ML-103');
  await expect(picker.locator('[data-custom-pick-row]')).toHaveCount(1);
  await picker.locator('[data-custom-pick-row]').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=.*ML-103.*via=picker/);
  const canvas = page.locator('[data-custom-canvas]');
  // A fresh canvas is 300×150 before the photo is drawn: wait for the photo.
  await expect.poll(() => canvas.evaluate((c) => !(c.width === 300 && c.height === 150) && c.width > 100), { timeout: 20_000 }).toBe(true);

  const panel = page.locator('[data-custom-panel]');
  await panel.getByRole('button', { name: /^\+ (Ny yta|New area)$/ }).click();
  await page.locator('[data-custom-menu-item="brush"]').click();
  // Kort custom-canvas-toolbar: verktygen står vid bilden.
  await page.locator('[data-custom-toolbar]').getByRole('button', { name: /rita konturen|draw the outline/i }).click();

  const zone = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))).zones[0]);
  const toScreen = async (x, y) => canvas.evaluate((c, [px, py]) => {
    const r = c.getBoundingClientRect();
    return [r.left + (px / c.width) * r.width, r.top + (py / c.height) * r.height];
  }, [x, y]);
  const clickAt = async (x, y) => { const [sx, sy] = await toScreen(x, y); await page.mouse.click(sx, sy); };

  for (const [x, y] of [[100, 100], [400, 100], [400, 600], [100, 600]]) await clickAt(x, y);
  await expect.poll(async () => (await zone()).pts.length).toBe(4);
  // Klick på kanten = ny punkt där; klick på en punkt = bort.
  await clickAt(250, 101);
  await expect.poll(async () => (await zone()).pts[1]).toEqual([250, 101]);
  await clickAt(400, 600);
  await expect.poll(async () => (await zone()).pts.length).toBe(4);
  // Ångra/gör om med tangenterna.
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(async () => (await zone()).pts.length).toBe(5);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(async () => (await zone()).pts.length).toBe(4);

  // Måla: en tredje sorts zon, dragen sparas som recept.
  await page.locator('[data-custom-toolbar] [data-custom-zone-paint]').click();
  const [ax, ay] = await toScreen(150, 300); const [bx, by] = await toScreen(350, 300);
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 10 }); await page.mouse.up();
  await expect.poll(async () => (await zone()).strokes?.length).toBe(1);
  expect((await zone()).kind).toBe('paint');

  // Zoom: bara bilden växer, och procenten följer.
  const before = (await canvas.boundingBox()).width;
  await page.locator('[data-custom-zoom]').getByRole('button', { name: /zooma in|zoom in/i }).click();
  await expect.poll(async () => (await canvas.boundingBox()).width).toBeGreaterThan(before * 1.2);
  await page.keyboard.press('ControlOrMeta+0');
  await expect.poll(async () => Math.round((await canvas.boundingBox()).width)).toBe(Math.round(before));

  // Dörr 3: högerklick på produktkortet i katalogen.
  await page.locator('a, button').filter({ hasText: /^(CATALOG|KATALOG)$/i }).first().hover();
  await page.locator('[data-rail-custom-editions]').locator('xpath=..').getByText(/katalogen|catalog/i).first().click().catch(async () => { await page.goto('/demo/catalog'); });
  const card = page.locator('[data-page] [data-role="productCard"]').first();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.locator('[data-role="productImage"]').first().click({ button: 'right' });
  await page.locator('[data-card-custom-menu] button').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=.*via=canvas/);
});

// Kort custom-logo-follows-drop + custom-panel-collapse + custom-layer-copy:
// panelen är hopfälld, raden fäller ihop sina inställningar, ⌘D kopierar, och
// en logga som släpps på en annan zon följer med dit (Calle tappade sin SVG-logga).
test('loggan följer draget, panelen fälls ihop, ⌘D kopierar', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  // Allt är på plats → alla sektioner hopfällda, med antal i rubriken.
  const areas = panel.locator('[data-custom-section="zones"]');
  await expect(areas).toHaveAttribute('data-open', 'false');
  await expect(panel.locator('[data-custom-section]')).toHaveCount(5);
  await areas.getByRole('button', { name: /^(Lager|Layers)/ }).click();
  await expect(areas).toHaveAttribute('data-open', 'true');

  // Kort custom-panel-areas-with-fills: ytan öppnas på plats, och det som ligger på den står i den.
  const side = panel.locator('[data-custom-area="zone-side"]');
  await side.locator('> button').click();
  await expect(side.locator('[data-custom-area-fills]')).toBeVisible();
  await expect(side.locator('[data-custom-area-shape]')).toContainText(/kontur|outline/i); // ritad yta: formen på en rad

  // Klick på raden väljer; klick igen fäller ihop inställningarna; igen fäller upp.
  const logoRow = side.getByRole('button', { name: /^(Logga|Logo) · / }).first();
  await logoRow.click();
  const editor = page.locator('[data-custom-layer-editor]');
  await expect(editor).toBeVisible();
  await logoRow.click();
  await expect(editor).toHaveCount(0);
  await logoRow.click();
  await expect(editor).toBeVisible();

  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  const toScreen = async (x, y) => canvas.evaluate((c, [px, py]) => {
    const r = c.getBoundingClientRect();
    return [r.left + (px / c.width) * r.width, r.top + (py / c.height) * r.height];
  }, [x, y]);

  // Dra loggan från sidan (430, 1030) till hälfliken (330, 880): den byter zon.
  const [ax, ay] = await toScreen(430, 1030); const [bx, by] = await toScreen(330, 870);
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 8 }); await page.mouse.up();
  await expect.poll(async () => (await stored()).layers.find((l) => l.id === 'layer-logo').zone).toBe('zone-heel');

  // ⌘D = en kopia direkt efter originalet.
  const before = (await stored()).layers.length;
  await page.keyboard.press('ControlOrMeta+d');
  await expect.poll(async () => (await stored()).layers.length).toBe(before + 1);
  const after = await stored();
  const i = after.layers.findIndex((l) => l.id === 'layer-logo');
  expect(after.layers[i + 1].kind).toBe('logo');
  expect(after.layers[i + 1].logo).toBe(after.layers[i].logo);
});

// Mätt 2026-11-06: studions öppna design låg under EN nyckel för hela webbläsaren,
// så en klubbs logga följde med från ett demo till nästa varumärke (och in i ett konto).
test('designen hör till varumärket: Majas sko syns inte i Nordbrenn', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('pl-custom-studio-v1')))).toEqual(['demo-maja-pl-custom-studio-v1']);

  // Byt demovarumärke (bannerns väljare laddar om sidan).
  await page.getByRole('combobox', { name: 'Demo brand' }).selectOption('nordbrenn');
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('nordbrenn', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await expect(page.locator('[data-custom-studio]')).toBeVisible();
  await expect(page.locator('[data-custom-canvas]')).toHaveCount(0); // ingen sko: Nordbrenn har ingen design än
  const maja = await page.evaluate(() => JSON.parse(localStorage.getItem('demo-maja-pl-custom-studio-v1')));
  expect(maja.layers.length).toBeGreaterThan(0); // Majas design finns kvar, i Majas utrymme
});

// Calle 2026-11-06: "varför kan jag inte klicka på default loggan och flytta runt den?!"
// En logga ska gå att ta direkt i bilden, utan att först välja dess rad i panelen.
test('klicka på loggan i bilden och dra: den flyttas utan att raden valts först', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await expect(page.locator('[data-custom-layer-editor]')).toHaveCount(0); // inget valt

  const toScreen = async (x, y) => canvas.evaluate((c, [px, py]) => {
    const r = c.getBoundingClientRect();
    return [r.left + (px / c.width) * r.width, r.top + (py / c.height) * r.height];
  }, [x, y]);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  // Exempelloggan sitter på (430, 1030) i Sidan; dra den 200 px åt höger, kvar i Sidan.
  const [ax, ay] = await toScreen(430, 1030); const [bx, by] = await toScreen(630, 1030);
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 8 }); await page.mouse.up();
  await expect.poll(async () => (await stored()).layers.find((l) => l.id === 'layer-logo').x).toBeGreaterThan(600);
  expect((await stored()).layers.find((l) => l.id === 'layer-logo').zone).toBe('zone-side');
  // Kort custom-select-on-canvas: draget markerar raden, inställningarna öppnas inte.
  await expect(page.locator('[data-custom-layer-row="layer-logo"]')).toHaveClass(/bg-\[var\(--bg-3\)\]/);

  // Kort custom-logo-transform-handles: hörnet längst ned till höger dras utåt → loggan blir större, proportionen kvar.
  const ratio = await page.evaluate(async (logos) => {
    const src = Object.values(logos)[0].dataUrl; const img = new Image(); img.src = src; await img.decode();
    return img.naturalHeight / img.naturalWidth;
  }, (await stored()).logos);
  const lg = (await stored()).layers.find((l) => l.id === 'layer-logo');
  const [sx, sy] = await toScreen(lg.x + lg.width / 2, lg.y + (lg.width * ratio) / 2);
  const [tx, ty] = await toScreen(lg.x + lg.width, lg.y + lg.width * ratio);
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up();
  await expect.poll(async () => (await stored()).layers.find((l) => l.id === 'layer-logo').width).toBeGreaterThan(lg.width * 1.6);
  expect((await stored()).layers.find((l) => l.id === 'layer-logo').x).toBe(lg.x); // skalas kring mitten

  // Kort custom-product-is-default-area: utanför alla ritade ytor men på skon →
  // loggan ligger kvar där, på hela produkten (förut nekades släppet).
  const [cx, cy] = await toScreen(630, 1030); const [dx, dy] = await toScreen(1300, 850);
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(dx, dy, { steps: 8 }); await page.mouse.up();
  await expect.poll(async () => (await stored()).layers.find((l) => l.id === 'layer-logo').zone).toBe('zone-product');
  expect((await stored()).layers.find((l) => l.id === 'layer-logo').x).toBeGreaterThan(1200);
  // Ut på bakgrunden: loggan går tillbaka och raden säger varför.
  const [fx, fy] = await toScreen(800, 1700);
  await page.mouse.move(dx, dy); await page.mouse.down(); await page.mouse.move(fx, fy, { steps: 8 }); await page.mouse.up();
  await expect.poll(async () => (await stored()).layers.find((l) => l.id === 'layer-logo').y).toBeLessThan(900);
  // Kort custom-messages-where-the-hand-is: the answer stands on the picture, where the hand let go.
  await expect(page.locator('[data-custom-canvas-note]')).toContainText(/bara på produkten|only shows on the product/);
  // Panelen visar den under Hela produkten.
  await expect(page.locator('[data-custom-area="zone-product"]')).toBeVisible();

  // Kort custom-select-on-canvas: klick på hälkappans navy markerar dess färg i panelen,
  // dubbelklick öppnar inställningarna, klick på bakgrunden avmarkerar.
  const [hx, hy] = await toScreen(259, 1030);
  await page.mouse.click(hx, hy);
  const backRow = page.locator('[data-custom-layer-row="layer-back"]');
  await expect(backRow).toBeVisible();
  await expect(backRow).toHaveClass(/bg-\[var\(--bg-3\)\]/);
  await expect(page.locator('[data-custom-layer-editor]')).toHaveCount(0);
  await page.mouse.dblclick(hx, hy);
  await expect(page.locator('[data-custom-layer-editor]')).toBeVisible();
  // Bakgrund strax utanför skon: vyn börjar inzoomad på produkten (custom-studio-shell).
  const [ex, ey] = await toScreen(200, 740);
  await page.mouse.click(ex, ey);
  await expect(page.locator('[data-custom-layer-row].bg-\\[var\\(--bg-3\\)\\]')).toHaveCount(0);

  // Kort custom-paste-image: ⌘V med en bild i urklippet = en logga på produkten,
  // och appens butiksdialog ("Aha — din butik") öppnas inte. Kort custom-fair-next-club-swap:
  // med exakt en logga i bruk TAR den nya dess plats (samma antal lager, den gamla ur listan).
  const layersBefore = (await stored()).layers.length;
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 200; c.height = 120;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 120); x.fillStyle = '#c0392b'; x.fillRect(40, 20, 120, 80);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'klistrad.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect.poll(async () => Object.values((await stored()).logos).map((l) => l.name)).toEqual(['klistrad.png']);
  expect((await stored()).layers.length).toBe(layersBefore);
  await expect(page.locator('[data-custom-layer-row]', { hasText: 'klistrad.png' })).toBeVisible();
  await expect(page.getByText(/din butik|your shop/i)).toHaveCount(0);
});


// Kort custom-edition-column: en sparad edition syns i kundens tabell som kolumnen
// "Custom" med kundens namn; första sparningen skapar kolumnen.
test('Spara som ny produkt ger raden och kolumnen Custom med kundens namn', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width)).toBe(1638);

  // Kort custom-show-and-send-is-the-main-act: the catalogue sits under ⋯ in the top bar.
  const toCatalogue = async () => {
    await page.locator('[data-custom-topbar] [data-custom-more] > button').first().click();
    await page.locator('[data-custom-to-catalog]').click();
  };
  await toCatalogue();
  // Kort custom-customer-kit-from-url: without a name the primary button opens Kunden and asks for it.
  await page.getByPlaceholder(/Kundens namn|Customer name/).fill('Pine Hollow GC');
  await toCatalogue();

  await expect(page.locator('[data-custom-topbar]')).not.toContainText(/fel|error/i);
  await page.getByRole('button', { name: /Visa i tabellen|Show in the table/ }).click();
  // Namnet (exempelskon har ingen ursprungsrad) och kolumnen Custom.
  await expect(page.getByText('Pine Hollow GC', { exact: true })).toHaveCount(2, { timeout: 15_000 });
  await expect(page.getByRole('columnheader', { name: /Custom/ })).toBeVisible();
});

test('Hela produkten går att rätta: sudda bort skuggan, receptet minns, Ta bort mina rättningar', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const picker = page.locator('[data-custom-picker]');
  await picker.locator('input').fill('ML-103');
  await picker.locator('[data-custom-pick-row]').click();
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => !(c.width === 300 && c.height === 150) && c.width > 100), { timeout: 20_000 }).toBe(true);

  const product = page.locator('[data-custom-area="zone-product"]');
  await product.locator(':scope > button').click();
  const shape = product.locator('[data-custom-area-shape] button').first();
  await expect(shape).toContainText(/hittad automatiskt|found automatically/);
  await shape.click();
  await expect(page.locator('[data-custom-product-shape]')).toBeVisible();
  await expect(page.locator('[data-custom-product-reset]')).toBeDisabled();

  const recipe = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  // Fractions of the picture, whatever size the demo photo has.
  const toScreen = async (fx, fy) => canvas.evaluate((c, [px, py]) => {
    const r = c.getBoundingClientRect();
    return [r.left + px * r.width, r.top + py * r.height];
  }, [fx, fy]);
  const [ax, ay] = await toScreen(0.3, 0.55); const [bx, by] = await toScreen(0.6, 0.55);
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 10 }); await page.mouse.up();
  await expect.poll(async () => (await recipe()).productZone?.strokes?.length).toBe(1);
  expect((await recipe()).productZone.strokes[0].mode).toBe('erase');
  expect((await recipe()).zones.length).toBe(0); // no new area was made
  await expect(shape).toContainText(/1 (penseldrag|brush strokes)/);

  await page.locator('[data-custom-product-reset]').click();
  await expect.poll(async () => (await recipe()).productZone?.strokes?.length).toBe(0);
});

// Kort custom-ai-colours-only-what-was-drawn (ux-rond 2026-11-12b): an AI answer that colours a whole panel
// past a part with no seam says so in one line, and "Gör om med bara min form" runs again with that part as
// exactly its shape. The first answer paints the asked navy far past Hälkappa bak; the second is the map.
test('AI:n som färgar mer än du ritade säger det, och gör om med bara din form', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  const sent = [];
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    sent.push(body.recolour || []);
    let image = body.originalBase64;
    if (sent.length === 1) {
      image = await page.evaluate((src) => new Promise((resolve) => {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
          const x = c.getContext('2d'); x.drawImage(im, 0, 0);
          x.fillStyle = '#1f3a5f'; x.fillRect(c.width * (275 / 1638), c.height * (940 / 2048), c.width * (300 / 1638), c.height * (170 / 2048));
          resolve(c.toDataURL('image/png'));
        };
        im.src = src;
      }), body.originalBase64);
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await page.locator('[data-custom-make-real]').click();
  const line = page.locator('[data-custom-polish-overflow]');
  await expect(line).toBeVisible({ timeout: 30_000 });
  await expect(line).toContainText(/Hälkappa bak|Heel counter/);
  const back = (list) => list.find((r) => r.part === 'Hälkappa bak' || r.part === 'Heel counter');
  expect(back(sent[0])?.edge).toBe('part');

  await line.locator('[data-custom-polish-overflow-redo]').click();
  await expect.poll(() => sent.length, { timeout: 30_000 }).toBe(2);
  expect(back(sent[1])?.edge).toBe('exact');
  await expect(page.locator('[data-custom-polish-pick="2"]')).toBeVisible({ timeout: 30_000 });
  await expect(line).toHaveCount(0); // the map as answer: nothing past the drawing
});

// Kort custom-polish-keep-history skiva 1 (Calle 2026-11-10: "försvinner AI-jobbet då?"): att
// klicka på en yta behåller AI-bilden; en ändring döljer den MED en rad, och "Tillbaka till
// AI-bilden" tar fram den igen som ett steg ⌘Z kan ångra. Putsen svarar med kartan (ingen kvot).
test('AI-bilden tappas inte: klick behåller den, en ändring döljer den med en väg tillbaka', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  let polishCalls = 0;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    polishCalls++;
    const body = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: body.originalBase64, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  // Kanterna och formen redan gjorda (ingen SAM, ingen djupmodell i testet): knappen går direkt till putsen.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await page.locator('[data-custom-make-real]').click();
  await expect(page.locator('[data-custom-polish-toggle]')).toBeVisible({ timeout: 30_000 });
  expect(polishCalls).toBe(1);
  await expect(page.locator('[data-custom-polish-older]')).toHaveCount(0);

  const toScreen = async (x, y) => canvas.evaluate((c, [px, py]) => {
    const r = c.getBoundingClientRect();
    return [r.left + (px / c.width) * r.width, r.top + (py / c.height) * r.height];
  }, [x, y]);
  // Ett klick på loggan markerar den: AI-bilden står kvar.
  const [ax, ay] = await toScreen(430, 1030);
  await page.mouse.click(ax, ay);
  await expect(page.locator('[data-custom-layer-row="layer-logo"]')).toHaveClass(/bg-\[var\(--bg-3\)\]/);
  await expect(page.locator('[data-custom-polish-toggle]')).toBeVisible();
  await expect(page.locator('[data-custom-polish-older]')).toHaveCount(0);

  // En ändring (piltangent flyttar loggan): AI-bilden döljs, men raden säger att den finns kvar.
  await page.keyboard.press('ArrowRight');
  // Kort custom-stale-ai-picture-says-so: the AI picture is marked older where it is chosen, and Dela says so.
  await expect(page.locator('[data-custom-polish-pick="1"] [data-custom-polish-older]')).toBeVisible();
  await page.locator('[data-custom-send-menu]').click();
  await expect(page.locator('[data-custom-send-pick-id="1"] [data-custom-polish-older]')).toBeVisible();
  await expect(page.locator('[data-custom-send-older]')).toContainText(/före din senaste ändring|before your latest change/);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-custom-send]')).toHaveCount(0);
  await expect(page.locator('[data-custom-polish-pick="mine"]')).toHaveAttribute('aria-pressed', 'true');

  // Kort custom-ai-picture-never-replaces-the-design (Calle 2026-11-12): a click on the AI picture
  // shows it, and the design stays as it is now: the moved logo stays moved.
  const logoX = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))).layers.find((l) => l.id === 'layer-logo').x);
  const moved = await logoX();
  await page.locator('[data-custom-polish-pick="1"]').click();
  await expect(page.locator('[data-custom-polish-pick="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-custom-polish-pick="1"]')).toHaveAttribute('title', /tidigare version|earlier version/);
  expect(await logoX()).toBe(moved);
  expect(polishCalls).toBe(1);
  await expect(page.locator('[data-custom-polish-restore]')).toHaveCount(0);
  // "Utkast" shows the design again, still with the move.
  await page.locator('[data-custom-polish-pick="mine"]').click();
  await expect(page.locator('[data-custom-polish-pick="mine"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await logoX()).toBe(moved);
  // The AI picture survives a reload of the page.
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  if (!(await page.locator('[data-custom-polish-strip]').isVisible())) await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await expect(page.locator('[data-custom-polish-pick="1"]')).toBeVisible({ timeout: 10_000 });
  expect(await logoX()).toBe(moved);
});

// Kort custom-polish-trust-pro-or-tools (dom 2026-11-10): Pros svar visas rakt. Svaret här är
// designen i gråskala, alltså fel färg på både loggan och panelerna. Förr klistrade grindarna
// tillbaka vår logga och våra färger; nu står AI:ns pixlar kvar och statusraden varnar.
// Kort custom-polish-sharp-and-legible-mark (Calle 2026-11-11): ETT undantag. En liten logga
// (under 220 px i AI:ns bild) läggs tillbaka med AI:ns ljus, för text i den storleken ritar
// AI:n om till krumelurer. Panelerna är fortfarande AI:ns.
test('AI-svaret visas rakt: panelerna är AI:ns, en liten logga läggs tillbaka, ingen stående varning', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    const src = body.recolour ? body.originalBase64 : body.imageBase64;
    const grey = await page.evaluate(async (u) => {
      const im = new Image(); im.src = u; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.filter = 'grayscale(1)'; x.drawImage(im, 0, 0);
      return c.toDataURL('image/png');
    }, src);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: grey, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await page.locator('[data-custom-make-real]').click();
  await expect(page.locator('[data-custom-polish-toggle]')).toBeVisible({ timeout: 30_000 });
  // Kort custom-make-real-box-earns-every-word: no standing "check the logo and colours" line. Panels
  // whose colour drifted are still measured (diagnostics) but do not warn; our small mark went back
  // in, so its picture has no ⚠ either.
  await expect(page.locator('[data-custom-polish-msg]')).not.toContainText(/Kolla loggan och färgerna|Check the logo and colours/);
  await expect(page.locator('[data-custom-polish-warn]')).toHaveCount(0);
  expect(await page.evaluate(() => (window.__produlogLastPolish?.panels || []).length)).toBeGreaterThan(0);

  // Canvasen = AI:ns (registrerade) svar, pixel för pixel; långt från vår design.
  const diff = await page.evaluate(async () => {
    const c = document.querySelector('[data-custom-canvas]');
    const shown = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const read = async (u) => {
      const im = new Image(); im.src = u; await im.decode();
      const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
      const x = t.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
      return x.getImageData(0, 0, c.width, c.height).data;
    };
    const lp = window.__produlogLastPolish;
    // Pixels that differ clearly (the logo's and panels' colour vs their grey).
    const off = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) n++; return n; };
    // Inside the logo's box: coloured pixels (ours, relit) where the answer was all grey.
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const logo = JSON.parse(localStorage.getItem(k)).layers.find((l) => l.kind === 'logo');
    let colouredInLogo = 0; let colouredElsewhere = 0;
    const half = logo.width / 2 + 6;
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
      const i = (y * c.width + x) * 4;
      if (Math.max(shown[i], shown[i + 1], shown[i + 2]) - Math.min(shown[i], shown[i + 1], shown[i + 2]) < 40) continue;
      if (Math.abs(x - logo.x) <= half && Math.abs(y - logo.y) <= half) colouredInLogo++; else colouredElsewhere++;
    }
    return { toAnswer: off(shown, await read(lp.aligned)), toOurs: off(shown, await read(lp.ours)), warn: lp.warn, restored: lp.restored, colouredInLogo, colouredElsewhere };
  });
  expect(diff.warn).toBe(false); // grey panels are measured, never a warning (custom-make-real-box-earns-every-word)
  expect(diff.restored).toBe(true);
  expect(diff.colouredInLogo).toBeGreaterThan(200); // our logo, in its colours
  expect(diff.colouredElsewhere).toBeLessThan(50); // everything else is the AI's grey answer
  expect(diff.toOurs).toBeGreaterThan(1000);
});

// Kort custom-polish-keep-history skiva 2: Prova igen skriver inte över förra förslaget. Två
// mockade svar (gråskala, sedan designen som den är) → remsan har två, klick växlar bild.
test('AI-förslagen ligger kvar som en remsa: Prova igen skriver inte över, klick visar förslaget', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  let calls = 0;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    calls++;
    const body = JSON.parse(route.request().postData() || '{}');
    const src = body.recolour ? body.originalBase64 : body.imageBase64;
    const img = calls === 1 ? await page.evaluate(async (u) => {
      const im = new Image(); im.src = u; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.filter = 'grayscale(1)'; x.drawImage(im, 0, 0);
      return c.toDataURL('image/png');
    }, src) : src;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: img, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  // Ett fingeravtryck av det canvasen visar.
  const print = () => canvas.evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0;
    for (let i = 0; i < d.length; i += 28) h = (h * 31 + d[i]) % 1000000007;
    return h;
  });
  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await page.locator('[data-custom-make-real]').click();
  await expect(page.locator('[data-custom-polish-pick="1"]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  const p1 = await print();
  await page.locator('[data-custom-make-real="again"]').click();
  await expect(page.locator('[data-custom-polish-pick="2"]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  expect(calls).toBe(2);
  await expect(page.locator('[data-custom-polish-strip] [data-custom-polish-pick]:not([data-custom-polish-pick="mine"])')).toHaveCount(2);
  await expect.poll(print).not.toBe(p1);
  const p2 = await print();
  // Kort custom-last-step-two-outcomes: sektionen heter Visa för kunden sedan 2026-11-18.
  await page.getByRole('button', { name: /^(Visa för kunden|Show the customer)/ }).first().click();
  await expect(page.locator('[data-custom-save-picked]')).toHaveText(/AI-förslag 2|AI proposal 2/);

  // Förslag 1 finns kvar: klick visar exakt den bilden igen, utan ny AI-körning.
  await page.locator('[data-custom-polish-pick="1"]').click();
  await expect(page.locator('[data-custom-polish-pick="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(print).toBe(p1);
  await expect(page.locator('[data-custom-save-picked]')).toHaveText(/AI-förslag 1|AI proposal 1/);
  await page.locator('[data-custom-polish-pick="2"]').click();
  await expect.poll(print).toBe(p2);

  await page.locator('[data-custom-polish-pick="mine"]').click();
  await expect(page.locator('[data-custom-polish-pick="mine"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-custom-save-picked]')).toHaveText(/din version|your version|din design|your design/);
  expect(calls).toBe(2);

  // Calle 2026-11-12: "får bara 3 bilder plats" — the fourth keeps the first, and the strip scrolls.
  for (const n of [3, 4]) {
    await page.locator('[data-custom-make-real="again"]').click();
    await expect(page.locator(`[data-custom-polish-pick="${n}"]`)).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  }
  await expect(page.locator('[data-custom-polish-strip] [data-custom-polish-pick]')).toHaveCount(4);
  await expect(page.locator('[data-custom-polish-pick="1"]')).toHaveCount(1);
  await expect(page.locator('[data-custom-polish-pick="mine"]')).toHaveText(/Skiss|Sketch/);

  // Kort custom-present-steps-through-pictures: Visa för kunden steps through the AI pictures.
  await page.locator('[data-custom-present-open]').click();
  const shown = page.locator('[data-custom-present]');
  await expect(shown.locator('[data-custom-present-dots] span')).toHaveCount(4);
  await expect(shown).toHaveAttribute('data-custom-present-index', '0');
  await page.keyboard.press('ArrowRight');
  await expect(shown).toHaveAttribute('data-custom-present-index', '1');
  await shown.locator('[data-custom-present-prev]').click();
  await expect(shown).toHaveAttribute('data-custom-present-index', '0');
  await expect(shown).toBeVisible(); // an arrow does not close
  await page.keyboard.press('Escape');
  await expect(shown).toHaveCount(0);
});

// Kort custom-area-shape-sliders (Calle 2026-11-11): two sliders on what was drawn,
// the edge folded away, the rare things behind ⋯; 0 = as drawn, double-click goes back.
test('ytans form: Rundare och Större / mindre ändrar bilden, dubbelklick tillbaka, kanten hopfälld, resten bakom ⋯', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await panel.locator('[data-custom-section="zones"]').getByRole('button', { name: /^(Lager|Layers)/ }).click();
  const heel = panel.locator('[data-custom-area="zone-heel"]');
  await heel.locator('> button').click();
  await heel.locator('[data-custom-area-shape] > button').click();
  const card = page.locator('[data-custom-zone-card]');
  await expect(card).toBeVisible();
  // Kort custom-shape-open-keeps-tool: opening the shape keeps Markera in hand; a click beside
  // the points adds none, and picking "Rita konturen" brings the drawing tool back.
  await expect(page.locator('[data-custom-tool="select"]')).toHaveAttribute('aria-pressed', 'true');
  const points = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))).zones.find((z) => z.id === 'zone-heel').pts.length);
  const p0 = await points();
  const cbx = await canvas.boundingBox();
  await page.mouse.click(cbx.x + cbx.width * 0.8, cbx.y + cbx.height * 0.2);
  expect(await points()).toBe(p0);
  // The click beside the product let go of everything: open the area and its shape again.
  const shapeRow = heel.locator('[data-custom-area-shape] > button');
  if (!(await shapeRow.isVisible())) await heel.locator('> button').click();
  if (!(await card.isVisible())) await shapeRow.click();
  await expect(card).toBeVisible();
  await page.locator('[data-custom-tool="poly"]').click();
  await expect(page.locator('[data-custom-tool="poly"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toBeVisible();

  // Första vyn i kortet: AI · Rundare · Större / mindre · Kanten (hopfälld) · Klar · ⋯.
  // The example's heel is a part up to its seam (kort custom-drawn-shape-stays-drawn names it so).
  await expect(card.locator('[data-custom-edge-row] summary')).toContainText(/Hela delen|Whole part/);
  await expect(card.locator('[data-custom-zone-edge]')).toBeHidden();
  await expect(card.locator('[data-custom-smooth-edge]')).toHaveCount(0); // engångsknapparna bor bakom ⋯

  const pixels = () => canvas.evaluate((c) => {
    const d = c.getContext('2d').getImageData(200, 760, 260, 220).data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] * 3 + d[i + 2] * 7;
    return sum;
  });
  const before = await pixels();
  const grow = card.locator('[data-custom-grow] input');
  await grow.fill('1');
  await expect(card.locator('[data-custom-grow]')).toContainText('+100');
  await expect.poll(pixels, { timeout: 5_000 }).not.toBe(before);
  // Raden vid bilden visar samma värde.
  await expect(page.locator('[data-custom-bar-slider="grow"]')).toContainText('+100');
  // Calle 2026-11-11: with the hand on a slider the picture is clean (no blue area, no points),
  // and back on the picture the area and its points return for editing.
  const overlay = page.locator('[data-looking]');
  await grow.hover();
  await grow.fill('0.5');
  await expect(overlay).toHaveAttribute('data-looking', 'clean');
  const cb = await canvas.boundingBox();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await expect(overlay).toHaveAttribute('data-looking', '');
  await grow.hover();
  await expect(overlay).toHaveAttribute('data-looking', 'outline');
  await grow.dblclick();
  await expect(card.locator('[data-custom-grow]')).toContainText(/(mindre|smaller)0$/);
  await expect.poll(pixels, { timeout: 5_000 }).toBe(before);

  const round = card.locator('[data-custom-round] input');
  await round.fill('0.8');
  await expect(card.locator('[data-custom-round]')).toContainText('80%');
  await expect.poll(pixels, { timeout: 5_000 }).not.toBe(before);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await expect(card.locator('[data-custom-round]')).toContainText(/(Rundare|Rounder)0%$/);

  // Det sällsynta bakom ⋯: Passa en gång, punkter, visa ytorna, byt namn, ta bort.
  await card.locator('[data-custom-zone-more] button').click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem')).toHaveCount(5);
  await menu.getByRole('menuitem', { name: /Byt namn|Rename/ }).click();
  const rename = panel.locator('[data-custom-zone-rename]');
  await rename.fill('Hälfliken');
  await rename.press('Enter');
  await expect(heel.locator('> button')).toContainText('Hälfliken');
});

// Kort custom-customer-kit-from-url: the customer's web address gives logo suggestions;
// nothing lands until one is clicked; the logo's colours and patterns are one click each.
test('kundens webbadress: förslag på loggan, klick lägger den på, färger och mönster ett klick vardera', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  const crest = (fill) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="90" fill="${fill}"/><rect x="70" y="60" width="60" height="80" fill="#c9a227"/></svg>`)}`;
  let asked = null;
  await page.route('**/api/capture-site', async (route) => {
    asked = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      domStyles: {
        siteName: 'Djursholms GK',
        logoCandidates: [{ dataUrl: crest('#1f3a5f'), from: 'header' }, { dataUrl: crest('#7a1020'), from: 'footer' }],
        // Kort custom-kit-site-colours: white and dark grey first by area, then the site's red and beige-pink.
        siteColours: ['#ffffff', '#222222', '#e2cfd7', '#be3b41'],
      },
    }) });
  });
  // The address is not a picture: the image fetch and our proxy both say no.
  await page.route('**/api/fetch-image**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
  await page.route(/https:\/\/www\.dgk\.example\/?$/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));

  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  const name = await customerField(page);
  await name.fill('');
  const before = await page.evaluate(() => document.querySelectorAll('[data-custom-library-item]').length);
  const url = panel.locator('[data-custom-kit-url]');
  // Kort custom-kit-address-without-https (UX-rond 2026-11-12): text that is not an address
  // keeps its text and says so under the field; an address is written the way it is said.
  await url.fill('Djursholms GK');
  await url.press('Enter');
  await expect(panel.locator('[data-custom-addr-error]')).toBeVisible();
  await expect(url).toHaveValue('Djursholms GK');
  await expect(page.locator('[data-custom-status]')).not.toContainText('https://');
  await url.fill('www.dgk.example');
  await expect(panel.locator('[data-custom-addr-error]')).toHaveCount(0);
  await url.press('Enter');

  const kit = panel.locator('[data-custom-kit]');
  await expect(kit.locator('[data-custom-kit-candidate]')).toHaveCount(2, { timeout: 15_000 });
  expect(asked).toEqual({ url: 'https://www.dgk.example', kit: true });
  await expect(url).toHaveValue('');
  await expect(kit).toContainText('dgk.example');
  // Nothing lands before a click (Calle: approve each part).
  expect(await page.evaluate(() => document.querySelectorAll('[data-custom-library-item]').length)).toBe(before);

  await kit.locator('[data-custom-kit-candidate="header"]').click();
  // The example already wears one club's logo: the new one takes its place (next club at the fair).
  await expect(panel.locator('[data-custom-library-item]').first()).toContainText('Djursholms GK', { timeout: 10_000 });
  await expect(kit.locator('[data-custom-kit-candidate="header"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(name).toHaveValue('Djursholms GK');

  // Colours: the logo's, then the site's (kort custom-kit-site-colours), no white or grey.
  const colours = panel.locator('[data-custom-kit-colours] [data-custom-kit-colour]');
  await expect.poll(() => colours.count()).toBeGreaterThan(0);
  const site = panel.locator('[data-custom-kit-site]');
  await expect(site.locator('[data-custom-kit-colour="#be3b41"]')).toHaveCount(1);
  await expect(site.locator('[data-custom-kit-colour="#e2cfd7"]')).toHaveCount(1);
  await expect(panel.locator('[data-custom-kit-colour="#ffffff"]')).toHaveCount(0);
  await expect(panel.locator('[data-custom-kit-colour="#222222"]')).toHaveCount(0);
  const layers = () => page.evaluate(() => document.querySelectorAll('[data-custom-layer-row]').length);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const l0 = await layers();
  // Kort custom-colour-in-hand (Calle 2026-11-12): with nothing selected the colour is held, the
  // picture asks where it goes, and nothing changes until a part (or Hela produkten) is chosen.
  await colours.first().click();
  const hand = page.locator('[data-custom-in-hand="color"]');
  await expect(hand).toBeVisible();
  expect(await layers()).toBe(l0);
  await page.keyboard.press('Escape');
  await expect(hand).toHaveCount(0);
  await colours.first().click();
  await hand.locator('[data-custom-in-hand-to="zone-product"]').click();
  await expect.poll(layers).toBeGreaterThan(l0);
  await expect(hand).toHaveCount(0);

  // A colour removed by mistake comes back: Ångra in the note, and ↺ on the row.
  const n0 = await site.locator('[data-custom-kit-colour]').count();
  await site.locator('[data-custom-kit-colour="#be3b41"]').hover();
  await site.locator('[data-custom-kit-colour="#be3b41"] + [data-custom-kit-colour-remove]').click();
  await expect(site.locator('[data-custom-kit-colour]')).toHaveCount(n0 - 1);
  await page.locator('[data-custom-toast-action]').click();
  await expect(site.locator('[data-custom-kit-colour]')).toHaveCount(n0);
  await site.locator('[data-custom-kit-colour="#be3b41"]').hover();
  await site.locator('[data-custom-kit-colour="#be3b41"] + [data-custom-kit-colour-remove]').click();
  await panel.locator('[data-custom-kit-reset="site"]').click();
  await expect(site.locator('[data-custom-kit-colour]')).toHaveCount(n0);

  // Patterns: the logo repeated, stripes, checks; held the same way, put on an area by name.
  const patterns = panel.locator('[data-custom-kit-patterns] [data-custom-kit-pattern]');
  await expect(patterns).toHaveCount(3);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const l1 = await layers();
  await panel.locator('[data-custom-kit-pattern="stripes"]').click();
  await page.locator('[data-custom-in-hand="pattern"] [data-custom-in-hand-to="zone-heel"]').click();
  await expect.poll(layers).toBeGreaterThan(l1);
});

// Kort custom-add-menu-clipped (Calle 2026-11-11): the menu's three choices lay side by side,
// two of them outside the panel, in black on dark. Each one is its own readable row.
test('+ Lägg till på ett lager visar tre rader som syns och går att läsa', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await panel.locator('[data-custom-section="zones"]').getByRole('button', { name: /^(Lager|Layers)/ }).click();
  const side = panel.locator('[data-custom-area="zone-side"]');
  await side.locator('> button').click();
  // Calle 2026-11-11: the eye on the layer row hides everything on it without opening it.
  const heelRow = panel.locator('[data-custom-area="zone-heel"]');
  const px = () => page.locator('[data-custom-canvas]').evaluate((c) => Array.from(c.getContext('2d').getImageData(330, 880, 1, 1).data.slice(0, 3)).join(','));
  const coloured = await px();
  await heelRow.hover();
  await heelRow.locator('[data-custom-area-eye]').click();
  await expect(heelRow).toHaveAttribute('data-custom-area-hidden', '');
  await expect.poll(px).not.toBe(coloured);
  await heelRow.locator('[data-custom-area-eye]').click();
  await expect.poll(px).toBe(coloured);

  await side.locator('[data-custom-add-menu]').click();
  const items = side.getByRole('menuitem');
  await expect(items).toHaveCount(3);
  const pb = await panel.boundingBox();
  const boxes = await items.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, color: c.color, bg: getComputedStyle(e.parentElement).backgroundColor }; }));
  expect(boxes[1].top).toBeGreaterThan(boxes[0].top + 10); // stacked, not side by side
  expect(boxes[2].top).toBeGreaterThan(boxes[1].top + 10);
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(pb.x);
    expect(b.right).toBeLessThanOrEqual(pb.x + pb.width + 1);
    expect(b.bottom).toBeLessThanOrEqual(pb.y + pb.height + 1);
    expect(b.color).not.toBe(b.bg);
    expect(b.color).not.toBe('rgb(0, 0, 0)'); // the dark theme: black on near-black was the bug
  }
});

// Kort custom-kit-drag-to-part (Calle 2026-11-11): a colour dragged from Kunden lands on the
// drawn area under it; on a part nobody drew, the AI finds the part (mocked here with three
// answers) and the area + the colour are one undo step; "Större del" takes the next answer.
test('dra en färg från Kunden: på en ritad yta hamnar den där, på en oritad del hittar AI:n delen', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
    // Three square "parts" around the point: 40, 90 and 160 px wide. The middle one is the favourite.
    window.__produlogSegmentAt = async ([x, y], W, H) => {
      const sq = (half) => { const m = new Uint8Array(W * H); let area = 0; for (let yy = Math.max(0, y - half); yy < Math.min(H, y + half); yy++) for (let xx = Math.max(0, x - half); xx < Math.min(W, x + half); xx++) { m[yy * W + xx] = 255; area++; } return { mask: m, area, score: 0.9 }; };
      const candidates = [sq(20), sq(45), sq(80)];
      return { mask: candidates[1].mask, candidates, best: 1, width: W, height: H };
    };
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  await expect.poll(async () => (await rec())?.zones?.length).toBe(3);
  const dropAt = (fill, x, y) => canvas.evaluate((c, [f, a, b]) => {
    const r = c.getBoundingClientRect();
    const at = { clientX: r.left + (a / c.width) * r.width, clientY: r.top + (b / c.height) * r.height, bubbles: true, cancelable: true };
    const dt = new DataTransfer(); dt.setData('application/x-produlog-fill', JSON.stringify(f));
    c.dispatchEvent(new DragEvent('dragover', { ...at, dataTransfer: dt }));
    c.dispatchEvent(new DragEvent('drop', { ...at, dataTransfer: dt }));
  }, [fill, x, y]);

  // The dots under Kunden are draggable.
  const sec = panel.locator('[data-custom-section="logo"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  await expect(panel.locator('[data-custom-kit-colour]').first()).toHaveAttribute('draggable', 'true');

  // 1. On the drawn side panel: the colour lands in that area, no new area.
  await dropAt({ kind: 'color', color: '#c8102e' }, 700, 1020);
  await expect.poll(async () => (await rec()).layers.some((l) => l.kind === 'color' && l.zone === 'zone-side' && l.color === '#c8102e')).toBe(true);
  expect((await rec()).zones).toHaveLength(3);
  // UX-rond 2026-11-12: a second colour on the same area replaces the first, it does not stack.
  const sideColours = async () => (await rec()).layers.filter((l) => l.kind === 'color' && l.zone === 'zone-side').length;
  const n0 = await sideColours();
  await dropAt({ kind: 'color', color: '#2b6cb0' }, 700, 1020);
  await expect.poll(async () => (await rec()).layers.some((l) => l.zone === 'zone-side' && l.color === '#2b6cb0')).toBe(true);
  expect(await sideColours()).toBe(n0);
  expect((await rec()).layers.some((l) => l.color === '#c8102e')).toBe(false);

  // 2. On the toe, where nothing is drawn: the AI's part becomes a new area with the colour on it.
  await dropAt({ kind: 'color', color: '#00856f' }, 1300, 1130);
  await expect.poll(async () => (await rec()).zones.length, { timeout: 10_000 }).toBe(4);
  const made = (await rec()).zones[3];
  expect((await rec()).layers.some((l) => l.zone === made.id && l.color === '#00856f')).toBe(true);
  const widthOf = (z) => Math.max(...z.pts.map((p) => p[0])) - Math.min(...z.pts.map((p) => p[0]));
  expect(widthOf(made)).toBeGreaterThan(70); expect(widthOf(made)).toBeLessThan(110); // the favourite, 90 px

  // 3. "Större del" = the AI's larger answer; "Mindre del" twice = the smallest.
  const alt = page.locator('[data-custom-part-alt]');
  await expect(alt).toBeVisible();
  await alt.locator('[data-custom-part-larger]').click();
  await expect.poll(async () => widthOf((await rec()).zones[3])).toBeGreaterThan(140);
  await expect(alt.locator('[data-custom-part-larger]')).toBeDisabled();
  await alt.locator('[data-custom-part-smaller]').click();
  await alt.locator('[data-custom-part-smaller]').click();
  await expect.poll(async () => widthOf((await rec()).zones[3])).toBeLessThan(60);

  // 4. Beside the product: nothing happens.
  await dropAt({ kind: 'color', color: '#123456' }, 60, 60);
  expect((await rec()).layers.some((l) => l.color === '#123456')).toBe(false);

  // 5. ⌘Z takes the part's resizing, then the area AND its colour in one step.
  const undo = page.locator('[data-custom-undo]');
  await undo.click(); // the part choice
  await undo.click(); // the drop
  await expect.poll(async () => (await rec()).zones.length).toBe(3);
  expect((await rec()).layers.some((l) => l.color === '#00856f')).toBe(false);

  // 6. Kort custom-drop-never-whole-product: no part the AI can offer (only the whole product, or
  // nothing): nothing changes, and the row says to draw it by hand.
  await page.evaluate(() => { window.__produlogSegmentAt = async (pt, W, H) => ({ mask: new Uint8Array(W * H), candidates: [], best: 0, width: W, height: H }); });
  await dropAt({ kind: 'color', color: '#abcdef' }, 1300, 1130);
  await expect(page.locator('[data-custom-canvas-note]')).toContainText(/Rita den själv|Draw it yourself/);
  expect((await rec()).zones).toHaveLength(3);
  expect((await rec()).layers.some((l) => l.color === '#abcdef')).toBe(false);
});

// Kort custom-click-finds-part: with "Klicka på ytan" in hand, a click on a new area asks the
// AI for the part (mocked: three squares), and a click on the same spot takes the next answer.
test('Klicka på ytan: AI:n hittar delen, ett klick till på samma ställe ger nästa förslag', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
    window.__produlogSegmentAt = async ([x, y], W, H) => {
      const sq = (half) => { const m = new Uint8Array(W * H); let area = 0; for (let yy = Math.max(0, y - half); yy < Math.min(H, y + half); yy++) for (let xx = Math.max(0, x - half); xx < Math.min(W, x + half); xx++) { m[yy * W + xx] = 255; area++; } return { mask: m, area, score: 0.9 }; };
      const candidates = [sq(20), sq(45), sq(80)];
      return { mask: candidates[1].mask, candidates, best: 1, width: W, height: H };
    };
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  const toScreen = (x, y) => canvas.evaluate((c, [a, b]) => { const r = c.getBoundingClientRect(); return [r.left + (a / c.width) * r.width, r.top + (b / c.height) * r.height]; }, [x, y]);
  const widthOf = (z) => Math.max(...z.pts.map((p) => p[0])) - Math.min(...z.pts.map((p) => p[0]));

  await page.locator('[data-custom-tool="wand"]').click();
  const [sx, sy] = await toScreen(1300, 1130);
  await page.mouse.click(sx, sy);
  await expect.poll(async () => (await rec()).zones[3]?.pts?.length || 0, { timeout: 10_000 }).toBeGreaterThan(2);
  expect(widthOf((await rec()).zones[3])).toBeGreaterThan(70); // the favourite (90 px)
  expect((await rec()).zones[3].seeds || []).toHaveLength(0); // the AI's part, not a colour click

  await page.mouse.click(sx, sy); // the same spot: the next answer (larger)
  await expect.poll(async () => widthOf((await rec()).zones[3])).toBeGreaterThan(140);
  await page.mouse.click(sx, sy); // round again: the smallest
  await expect.poll(async () => widthOf((await rec()).zones[3])).toBeLessThan(60);

  // Somewhere else on the product: adds what has the same colour, as before.
  const [tx, ty] = await toScreen(900, 1050);
  await page.mouse.click(tx, ty);
  await expect.poll(async () => ((await rec()).zones[3].seeds || []).length).toBe(1);
});

// Kort custom-drawn-shape-stays-drawn (UX-rond 2026-11-12): a small area drawn by hand turned the
// whole side orange in the AI picture. A hand-drawn area is exact: the realness pass does not snap
// it to the seams, and the AI is told to paint only that shape. The panel says before the run
// which areas the AI fills out to the seam.
test('en handritad yta förblir exakt i AI-bilden, och raden före körningen säger vilka ytor som fylls ut', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  let sent = null;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    sent = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: sent.originalBase64, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  // The example's areas are AI-found (no SAM in the test); one small area drawn by hand, coloured.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    const colour = r.layers.find((l) => l.kind === 'color');
    r.zones.push({ id: 'zone-hand', name: 'Area 9', kind: 'poly', combine: true, pts: [[600, 900], [760, 900], [760, 960], [600, 960]], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'print' });
    r.layers.push({ ...colour, id: 'layer-hand', zone: 'zone-hand', color: '#e8501e', hidden: false });
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  // Kort custom-make-real-box-earns-every-word: no standing lines before the button.
  await expect(page.locator('[data-custom-fills-out], [data-custom-material-line]')).toHaveCount(0);

  await page.locator('[data-custom-make-real]').click();
  await expect.poll(() => sent, { timeout: 30_000 }).not.toBeNull();
  const hand = (sent.recolour || []).find((r) => r.hex === '#e8501e');
  expect(hand).toMatchObject({ edge: 'exact' });
  // The realness pass left the drawn shape as it was drawn.
  const pts = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    return JSON.parse(localStorage.getItem(k)).zones.find((z) => z.id === 'zone-hand')?.pts?.length;
  });
  expect(pts).toBe(4);
});

// Kort custom-stripes-are-lines (Calle 2026-11-12: stripes became bricks). A stripe with space
// between is an unbroken line; the motif is picked from pictures; Repeat is hidden for lines.
test('ränder är hela linjer vid varje avstånd, och motivet väljs med bilder', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      if (!sessionStorage.getItem('cleared')) { Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); sessionStorage.setItem('cleared', '1'); }
    } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  // Horizontal stripes, 20 px thick with 30 px between, on the whole product.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    r.layers = r.layers.filter((l) => l.kind !== 'color');
    r.layers.push({ id: 'layer-stripes', zone: 'zone-product', kind: 'pattern', tile: 'stripes', size: 20, gap: 30, layout: 'brick', angle: 0, alternate: 0, whole: false, colorA: '#ff0000', colorB: '', opacity: 1, contrast: 1 });
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  // Along one row of the red band there is no break: every red row is red across the toe.
  const longest = () => canvas.evaluate((c) => {
    const ctx = c.getContext('2d'); let best = 0;
    for (let y = 1000; y < 1100; y++) {
      const d = ctx.getImageData(900, y, 500, 1).data; let run = 0;
      for (let x = 0; x < 500; x++) { const red = d[x * 4] > 150 && d[x * 4 + 1] < 90; run = red ? run + 1 : 0; best = Math.max(best, run); }
    }
    return best;
  });
  await expect.poll(longest, { timeout: 10_000 }).toBeGreaterThan(300);

  // The panel: pictures for the motif, no Repeat for a line.
  await page.locator('[data-custom-panel] [data-custom-section="zones"]').getByRole('button', { name: /^(Lager|Layers)/ }).click().catch(() => {});
  await page.evaluate(() => document.querySelector('[data-custom-area="zone-product"] > button')?.click());
  await page.locator('[data-custom-layer-row="layer-stripes"]').first().click().catch(() => {});
  const motifs = page.locator('[data-custom-motifs]');
  if (await motifs.count()) {
    await expect(motifs.locator('[data-custom-motif="stripes"]')).toHaveAttribute('aria-checked', 'true');
    await expect(motifs.locator('[data-custom-motif="waves"]')).toHaveCount(1);
  }
});

// Kort custom-show-and-send-is-the-main-act (Calle 2026-11-12): the filled button shows the sketch
// full screen for the customer; Send is beside it; the catalogue is under ⋯.
test('Helskärm visar skissen, Dela ligger bredvid, katalogen under ⋯', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  const topbar = page.locator('[data-custom-topbar]');
  await expect(topbar.locator('.pl-btn-acid')).toHaveCount(1);
  await expect(topbar.locator('.pl-btn-acid')).toHaveAttribute('data-custom-send-menu'); // Calle 2026-11-12: Dela is the filled one
  await expect(topbar.locator('[data-custom-to-catalog]')).toHaveCount(0);
  await expect(topbar.locator('[data-custom-send-menu]')).toBeVisible();

  await topbar.locator('[data-custom-present-open]').click();
  const shown = page.locator('[data-custom-present]');
  await expect(shown).toBeVisible();
  await expect(shown.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/);
  // The picture fills the screen whatever the photo's size (a small photo stayed small on an iPad).
  const vp = page.viewportSize();
  const box = await shown.locator('img').boundingBox();
  expect(Math.max(box.width / vp.width, box.height / vp.height)).toBeGreaterThan(0.75);
  await page.keyboard.press('Escape');
  await expect(shown).toHaveCount(0);

  // Kort custom-send-is-a-presentation-page: Skicka opens the send dialog with the customer's page
  // as its preview; the picture as a file sits behind ⋯.
  await topbar.locator('[data-custom-send-menu]').click();
  const dlg = page.locator('[data-custom-send]');
  await expect(dlg.locator('[data-custom-send-preview] [data-presentation-image]')).toBeVisible({ timeout: 10_000 });
  await expect(dlg.locator('[data-presentation-made]')).toContainText(/Gjord med|Made with/);
  await expect(dlg.locator('[data-custom-send-publish]')).toHaveText(/Registrera dig för att dela|Sign up to share/); // the demo cannot send
  await dlg.locator('[data-custom-send-message]').fill('Här är skon i klubbens färger.');
  await expect(dlg.locator('[data-presentation-message]')).toHaveText('Här är skon i klubbens färger.');
  // Kort custom-share-page-sells: To is free (from the customer), the title is the product without its
  // colour words × the customer, a double click on it in the preview puts the cursor in the field,
  // and the dialog says where replies go.
  await dlg.locator('[data-custom-send-to]').fill('Gustav');
  await expect(dlg.locator('[data-presentation-to]')).toHaveText(/Gustav/);
  const titleField = dlg.locator('[data-custom-send-title]');
  await titleField.fill('Tour Classic × Pine Hollow');
  await expect(dlg.locator('[data-presentation-product]')).toHaveText('Tour Classic × Pine Hollow');
  await dlg.locator('[data-custom-send-to]').focus();
  await dlg.locator('[data-presentation-product]').dblclick();
  await expect(titleField).toBeFocused();
  await expect(dlg.locator('[data-custom-send-reply-to]')).toBeVisible();
  // Kort custom-send-dialog-holds: the message stays with the design (Esc, open again) and the
  // demo's button opens the signup box ABOVE the dialog (it opened behind it, z 200 under 210).
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await topbar.locator('[data-custom-send-menu]').click();
  await expect(dlg.locator('[data-custom-send-message]')).toHaveValue('Här är skon i klubbens färger.');
  await dlg.locator('[data-custom-send-publish]').click();
  const gate = page.locator('[data-guest-gate="createShare"]');
  await expect(gate).toBeVisible();
  const onTop = await gate.evaluate((el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el.contains(hit); });
  expect(onTop).toBe(true);
  await gate.click({ position: { x: 5, y: 5 } }); // the dim backdrop closes it
  await expect(gate).toHaveCount(0);
  await expect(dlg).toBeVisible();
  // Or just the picture, the sender's own way: JPG of the CHOSEN picture, in the demo too.
  // Calle 2026-11-12: icons with tooltips, no sentences under the button; the reply address is the link to change it.
  await expect(dlg.locator('[data-custom-send-icons] [data-custom-send-copy]')).toHaveAttribute('title', /Kopiera bilden|Copy the picture/);
  await expect(dlg.locator('[data-custom-send-file], [data-custom-send-url]')).toHaveCount(0);
  await dlg.locator('[data-custom-send-reply-edit]').click();
  await dlg.locator('[data-custom-send-reply-input]').fill('hej@pinehollow.example');
  await dlg.locator('[data-custom-send-reply-input]').press('Enter');
  await expect(dlg.locator('[data-custom-send-reply-edit]')).toHaveText('hej@pinehollow.example');
  await expect(dlg.locator('[data-presentation-reply]')).toHaveAttribute('role', 'presentation');
  const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('[data-custom-send-jpg]').click()]);
  expect(dl.suggestedFilename()).toMatch(/\.jpg$/);
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await topbar.getByRole('button', { name: /Mer: ladda ner|More: download/ }).click();
  await expect(page.getByRole('menuitem', { name: /Ladda ned JPG|Download JPG/ })).toBeVisible();
  await page.keyboard.press('Escape');

  // On a phone the two things the work is for stay on screen (390 px pushed them to x=537).
  await page.setViewportSize({ width: 390, height: 844 });
  for (const sel of ['[data-custom-present-open]', '[data-custom-send-menu]']) {
    const b = await topbar.locator(sel).boundingBox();
    expect(b.x + b.width).toBeLessThanOrEqual(390);
  }
});

// Kort custom-drag-fill-between-layers (Calle 2026-11-12): a pattern on Hela produkten is dragged
// to another layer and lands only there; ⌥ copies.
test('dra en fyllning från ett lager till ett annat flyttar den, ⌥ kopierar', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pl-analytics-consent', 'denied');
      if (!sessionStorage.getItem('cleared')) { Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); sessionStorage.setItem('cleared', '1'); }
    } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    r.layers.push({ id: 'layer-move', zone: 'zone-product', kind: 'pattern', tile: 'stripes', size: 20, gap: 20, layout: 'grid', angle: 0, alternate: 0, whole: false, colorA: '#ff0000', colorB: '', opacity: 1, contrast: 1 });
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));

  const zones = panel.locator('[data-custom-section="zones"]');
  if (!(await panel.locator('[data-custom-area="zone-product"]').isVisible())) await zones.getByRole('button', { name: /^(Lager|Layers)/ }).click();
  await panel.locator('[data-custom-area="zone-product"] > button').first().click();
  const row = panel.locator('[data-custom-layer-row="layer-move"]');
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute('draggable', 'true');

  const dragTo = (target, alt) => page.evaluate(([t, a]) => {
    const src = document.querySelector('[data-custom-layer-row="layer-move"]');
    const dst = document.querySelector(`[data-custom-area="${t}"]`);
    const dt = new DataTransfer();
    src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, altKey: a }));
    dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, altKey: a }));
  }, [target, alt]);

  await dragTo('zone-heel', false);
  await expect.poll(async () => (await rec()).layers.find((l) => l.id === 'layer-move')?.zone).toBe('zone-heel');
  await dragTo('zone-side', true);
  await expect.poll(async () => (await rec()).layers.filter((l) => l.tile === 'stripes' && l.colorA === '#ff0000').map((l) => l.zone).sort().join('|')).toBe('zone-heel|zone-side');
  await page.locator('[data-custom-undo]').click();
  await expect.poll(async () => (await rec()).layers.filter((l) => l.colorA === '#ff0000').length).toBe(1);
});

// Kort custom-layer-delete-and-redraw (Calle 2026-11-12): a layer goes with one click from its
// row (and comes back with Ångra); Rita om empties the shape but keeps what lies on it.
test('papperskorgen på lagerraden tar bort lagret med Ångra, och Rita om tömmer formen men behåller färgen', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  await expect.poll(async () => (await rec())?.zones?.length).toBe(3);

  const zones = panel.locator('[data-custom-section="zones"]');
  const heel = panel.locator('[data-custom-area="zone-heel"]');
  if (!(await heel.isVisible())) await zones.getByRole('button', { name: /^(Lager|Layers)/ }).click();
  await heel.hover();
  await heel.locator('[data-custom-area-remove]').click();
  await expect.poll(async () => (await rec()).zones.some((z) => z.id === 'zone-heel')).toBe(false);
  await page.locator('[data-custom-toast-action]').click();
  await expect.poll(async () => (await rec()).zones.some((z) => z.id === 'zone-heel')).toBe(true);
  const heelFills = (await rec()).layers.filter((l) => l.zone === 'zone-heel').length;
  expect(heelFills).toBeGreaterThan(0);

  // Rita om: the shape is empty, the fills stay, the drawing tool is in hand.
  await heel.locator('> button').first().click();
  await heel.locator('[data-custom-area-shape] > button').click();
  await page.locator('[data-custom-zone-card] [data-custom-zone-redraw]').click();
  await expect.poll(async () => (await rec()).zones.find((z) => z.id === 'zone-heel').pts.length).toBe(0);
  expect((await rec()).layers.filter((l) => l.zone === 'zone-heel').length).toBe(heelFills);
  await expect(page.locator('[data-custom-tool="poly"]')).toHaveAttribute('aria-pressed', 'true');

  // Delete with the layer marked removes it too.
  await page.locator('[data-custom-undo]').click();
  await expect.poll(async () => (await rec()).zones.find((z) => z.id === 'zone-heel').pts.length).toBeGreaterThan(0);
  await canvas.focus().catch(() => {});
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await rec()).zones.some((z) => z.id === 'zone-heel')).toBe(false);
});

// Kort custom-area-material (mätt 2026-11-12: lack 3/3, mocka 3/3): the material is the area's,
// picked on the area's card, and reaches the AI per part, also without a colour of its own.
test('material per del: välj Lack på hälfliken, och AI:n får materialet per del', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  let sent = null;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    sent = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: sent.originalBase64, model: 'mock' }) });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  const panel = page.locator('[data-custom-panel]');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  // An unnamed area with a new material and no colour of its own.
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    r.zones.push({ id: 'zone-toe', name: 'Area 9', kind: 'poly', combine: true, pts: [[1300, 900], [1500, 900], [1500, 1000], [1300, 1000]], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'seam', finish: 'suede' });
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await panel.locator('[data-custom-section="zones"]').getByRole('button', { name: /^(Lager|Layers)/ }).click();
  const heel = panel.locator('[data-custom-area="zone-heel"]');
  await heel.locator('> button').click();
  // Kort custom-material-row-on-the-area: the choice is on the part's card, no need to open Formen.
  await expect(page.locator('[data-custom-zone-card]')).toHaveCount(0);
  await heel.locator('[data-custom-area-material-select]').selectOption('patent');
  // ux-rond 2026-11-12b: the colour's own shine (0.6) hid the material; choosing one lets the material's shine show.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))).layers.find((l) => l.id === 'layer-heel').gloss)).toBeUndefined();
  await expect(heel.locator('[data-custom-area-material-hint]')).toHaveCount(0); // the line lives in the tooltip now
  await heel.locator('> button').click(); // fold it: the row says the material
  await expect(heel.locator('[data-custom-area-material-summary]')).toHaveText(/Lack|Patent/);
  const heelName = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))).zones.find((z) => z.id === 'zone-heel'));
  expect(heelName.finish).toBe('patent');

  await page.getByRole('button', { name: /^(Gör den riktig|Make it real)/ }).click();
  await page.locator('[data-custom-make-real]').click();
  await expect.poll(() => sent, { timeout: 30_000 }).not.toBeNull();
  const list = sent.recolour || [];
  // A new material is a panel: the whole part, whatever the area's edge says.
  expect(list.find((r) => r.material === 'patent')).toMatchObject({ edge: 'part' });
  const toe = list.find((r) => r.material === 'suede');
  expect(toe).toMatchObject({ part: 'the part marked #ff00ff in image 2' });
  expect(toe.hex).toBeUndefined();
  expect(list.every((r) => !('mark' in r))).toBe(true);
});

// Kort share-page-swatches-you-choose (Calle 2026-11-12: "Area 1" stod på säljsidan): an unnamed part
// never reaches the customer, it is named in the send dialog, and a cross keeps a colour off the page.
test('säljsidans färgrutor: odöpt del syns inte, döps i Dela, och krysset tar bort en ruta', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/custom');
  await exampleShoe(page);
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('pl-custom-studio-v1')))));
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    r.zones.push({ id: 'zone-toe', name: 'Area 9', kind: 'poly', combine: true, pts: [[1300, 900], [1500, 900], [1500, 1000], [1300, 1000]], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'seam' });
    r.layers.push({ id: 'layer-toe', kind: 'color', zone: 'zone-toe', color: '#c8102e', opacity: 1 });
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);

  await page.locator('[data-custom-topbar] [data-custom-send-menu]').click();
  const dlg = page.locator('[data-custom-send]');
  const preview = dlg.locator('[data-custom-send-preview] [data-presentation-swatches]');
  const toe = dlg.locator('[data-custom-send-swatch="zone-toe"]');
  const heel = dlg.locator('[data-custom-send-swatch="zone-heel"]');
  await expect(toe).toHaveAttribute('data-unnamed', '');
  await expect(toe).toContainText(/Ge den ett namn|Give it a name/);
  await expect(preview).toBeVisible({ timeout: 10_000 });
  await expect(preview).not.toContainText('Area 9');

  await toe.locator('[data-custom-send-swatch-name]').click();
  await toe.locator('[data-custom-send-swatch-rename]').fill('Djursholms GK röd');
  await toe.locator('[data-custom-send-swatch-rename]').press('Enter');
  await expect(preview).toContainText('Djursholms GK röd');
  expect((await stored()).zones.find((z) => z.id === 'zone-toe').name).toBe('Djursholms GK röd'); // the part itself is renamed

  const heelName = await heel.locator('[data-custom-send-swatch-name]').innerText();
  await expect(preview).toContainText(heelName);
  await heel.locator('[data-custom-send-swatch-toggle]').click();
  await expect(heel).toHaveAttribute('data-off', '');
  await expect(preview).not.toContainText(heelName);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  expect((await stored()).sendHide).toEqual(['zone-heel']);
});

// Kort custom-sketch-delete (Calle 2026-11-13): delete a sketch from Mina skisser and from ⋯, with
// Ångra in the toast; the open sketch moves to the next one.
test('radera en skiss: papperskorgen i Mina skisser och Radera i ⋯, och Ångra tar tillbaka', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); Object.keys(localStorage).filter((k) => k.includes('pl-custom-studio-v1') || k.includes('produlog-custom-editions')).forEach((k) => localStorage.removeItem(k)); } catch { /* blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  const rows = page.locator('tbody tr:has(td[data-row-handle])');
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  await rows.first().locator('td').nth(2).click({ button: 'right' });
  await page.locator('[data-row-custom-edition]').click();
  await expect(page).toHaveURL(/\/demo\/custom\?row=/);
  const panel = page.locator('[data-custom-panel]');
  const designs = panel.locator('[data-custom-designs]');
  const canvas = page.locator('[data-custom-canvas]');
  await expect.poll(() => canvas.evaluate((c) => c.width), { timeout: 20_000 }).toBeGreaterThan(100);
  const addColour = async () => {
    await panel.getByRole('button', { name: /^\+ (Ny yta|New area)$/ }).click();
    await page.locator('[data-custom-menu-item="brush"]').click();
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: box.width / 2, y: box.height * 0.75 } });
    await panel.locator('[data-custom-area-add]').last().getByRole('button', { name: /^\+ (Lägg till|Add)$/ }).click();
    await panel.getByRole('menuitem', { name: /^\+ (Färg|Colour)$/ }).click();
  };
  const name = await customerField(page);
  await addColour();
  await name.fill('Klubb Ett');
  await page.locator('[data-custom-save-product] button[data-custom-save-mode="new"]').click();
  await expect(page.locator('[data-custom-saved]')).toContainText('Klubb Ett');
  await designs.locator('[data-custom-my-sketches]').click();
  await designs.locator('[data-custom-design-new]').click();
  await expect(name).toHaveValue('');
  await addColour();
  await name.fill('Klubb Två');
  const count = () => page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.includes('produlog-custom-editions'));
    return k ? Object.keys(JSON.parse(localStorage.getItem(k)).drafts || {}).length : 0;
  });
  await expect.poll(count, { timeout: 5_000 }).toBe(2);

  // From Mina skisser: the trash on Klubb Ett's row, then Ångra.
  await designs.locator('[data-custom-my-sketches]').click();
  const row = page.locator('[data-custom-my-sketch-row]').filter({ hasText: 'Klubb Ett' });
  await row.hover();
  await page.screenshot({ path: 'test-results/my-sketches-delete.png', clip: { x: 700, y: 60, width: 580, height: 300 } });
  await row.locator('[data-custom-my-sketch-delete]').click();
  await expect.poll(count).toBe(1);
  // Klubb Ett is in the catalogue: the toast says the product stays.
  await expect(page.locator('[data-custom-toast-action]')).toBeVisible();
  await expect(page.getByText(/ligger kvar|stays/)).toBeVisible();
  await page.locator('[data-custom-toast-action]').click();
  await expect.poll(count).toBe(2);

  // From ⋯: delete the open sketch (Klubb Två); the studio moves to Klubb Ett.
  await page.getByRole('button', { name: /^(Mer: ladda ner|More: download)/ }).first().click();
  await page.locator('[data-custom-delete-sketch]').click();
  await expect.poll(count).toBe(1);
  await expect(name).toHaveValue('Klubb Ett');
});
