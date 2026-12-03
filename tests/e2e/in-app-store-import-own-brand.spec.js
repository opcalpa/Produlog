import { test, expect } from './fixtures';

// Kort `tbl-in-app-store-import-own-brand` (mätt i prod 2026-11-01): appens
// CSV-meny → "Från butik / feed-adress" skrev rakt över Majas demo. Startsidans
// dörr gav ett eget varumärke, den här gav inget — två dörrar, två sanningar.
//
// Butiken svarar från en fejkad ingest-store (page.route), så testet äter
// ingen gästkvot. Det prövar UTRYMMET, VÄLJAREN och ÅNGRA, inte hämtningen.

const SHOP = {
  platform: 'shopify',
  origin: 'https://teststore.example',
  host: 'teststore.example',
  shopName: 'Teststore',
  count: 1,
  total: 1,
  items: [{
    title: 'Teststore Ocean Steel', handle: 'ocean-steel', body_html: '<p>Klocka</p>', vendor: 'Teststore',
    variants: [{ sku: 'TS-1', price: '1990.00', available: true }],
    images: [{ src: 'https://teststore.example/ocean.jpg' }],
  }],
};

test('appens butiksimport ger ett eget varumärke, och Maja står orörd', async ({ page }) => {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(SHOP),
  }));

  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  const picker = () => page.getByRole('combobox', { name: /Demo brand|Demo-brand/ });
  await expect(picker()).toHaveValue('maja', { timeout: 20_000 });
  const majaBefore = await page.evaluate(() => localStorage.getItem('produlog-data') || '');
  // Demots rader ligger i minnet (seeden), inte nödvändigtvis på disk.
  const majaFirst = await page.evaluate(async () => {
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    const { headers, rows } = useTableStore.getState();
    const nameCol = headers.findIndex((h) => /name|namn/i.test(h.name));
    return String(rows[0]?.cells?.[nameCol >= 0 ? nameCol : 0] || '');
  });
  expect(majaFirst).not.toBe('');

  await page.getByRole('button', { name: /^Import \/ save$/i }).click();
  await page.getByText(/Från butik \/ feed-adress|From shop \/ feed URL/).click();
  await page.getByPlaceholder(/.+/).last().fill('teststore.example');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^(Tillämpa|Apply)$/ }).click();

  // Väljaren står på butiken, inte på Maja.
  await expect(picker()).not.toHaveValue('maja', { timeout: 20_000 });
  await expect(picker().locator('option', { hasText: 'teststore.example' })).toHaveCount(1);

  // 🔑 Produkterna landade i butikens eget utrymme, och Majas basnyckel är orörd.
  const disk = await page.evaluate(() => {
    const id = localStorage.getItem('produlog-guest-workspace-id');
    return {
      id,
      shop: id ? localStorage.getItem(`ws-${id}-produlog-data`) || '' : '',
      maja: localStorage.getItem('produlog-data') || '',
      claim: JSON.parse(localStorage.getItem('pl-guest-claim') || 'null'),
    };
  });
  expect(disk.id).toBeTruthy();
  expect(disk.shop).toContain('Teststore Ocean Steel');
  expect(disk.maja).not.toContain('Teststore Ocean Steel');
  expect(disk.maja).toBe(majaBefore);
  expect(disk.claim?.workspaceId).toBe(disk.id);
  // Samma första mall som startsidans dörr (kort template-journey-preview-revert).
  await expect.poll(() => page.evaluate((id) => JSON.parse(localStorage.getItem(`ws-${id}-produlog-catalog-pages`) || '{}').documentStyles?.templateId, disk.id), { timeout: 10_000 }).toBe('nordic-minimal');

  // Ångra-kopian finns, precis som från startsidan.
  expect(await page.evaluate(() => !!localStorage.getItem('pl-ingest-undo'))).toBe(true);

  // Ångra hela inläsningen: tillbaka på Maja med hennes egna produkter,
  // samma väg som från startsidan.
  await page.getByRole('button', { name: /^(Ångra inläsningen|Undo import)$/ }).first().click();
  await expect(picker()).toHaveValue('maja', { timeout: 30_000 });
  await expect(page.locator('body')).not.toContainText('Teststore Ocean Steel');
  // Ångra sår om demot (samma väg som startsidans ångra), så nyckeln skrivs om
  // — men med Majas rader, inte butikens.
  expect(await page.evaluate(() => localStorage.getItem('produlog-data') || '')).not.toContain('Teststore Ocean Steel');
  await expect(page.locator('body')).toContainText(majaFirst, { timeout: 30_000 });
});

// Kort `lib-store-images-survive-reload` (mätt i prod 2026-11-01): tabellen
// överlevde en omladdning men biblioteket var tomt, eftersom bildstoren aldrig
// skrev i gästläge. Ett EGET gästvarumärke sparar nu sitt bibliotek, och ett
// nytt varumärke börjar utan demots seed-bilder.
test('butikens bilder finns kvar i biblioteket efter en omladdning, utan Majas', async ({ page }) => {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(SHOP),
  }));
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });

  await page.getByRole('button', { name: /^Import \/ save$/i }).click();
  await page.getByText(/Från butik \/ feed-adress|From shop \/ feed URL/).click();
  await page.getByPlaceholder(/.+/).last().fill('teststore.example');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^(Tillämpa|Apply)$/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).not.toHaveValue('maja', { timeout: 20_000 });

  const librarySrcs = () => page.evaluate(async () => {
    const useImageStore = (await import('/src/store/useImageStore.js')).default;
    const out = [];
    (function walk(list) { for (const f of list || []) { for (const i of f.images || []) out.push(i.src); walk(f.children); } })(useImageStore.getState().folders);
    return out;
  });
  // IDB-skrivningen är fire-and-forget; vänta tills den hunnit.
  await expect.poll(librarySrcs, { timeout: 10_000 }).toContain('https://teststore.example/ocean.jpg');
  expect((await librarySrcs()).every((s) => !String(s).startsWith('data:') && !String(s).includes('/demo'))).toBe(true);
  await page.waitForTimeout(500);

  await page.reload();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).not.toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(librarySrcs, { timeout: 20_000 }).toEqual(['https://teststore.example/ocean.jpg']);
});
