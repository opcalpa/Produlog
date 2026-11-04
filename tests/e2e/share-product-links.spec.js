import { test, expect } from './fixtures';

// Kort `share-product-links-to-shop` (2026-11-04): i en delad katalog leder
// varje produkt till sin sida i varumärkets butik, och klicket mäts.
//
// Ögonblicksbilden byggs ur appens EGEN katalog (/__preview/catalog, Maja) så
// testet kör mot riktiga renderare, inte en handskriven fixtur. Supabase-RPC:erna
// för delningen ersätts, så inget skrivs i prod.

async function snapshotFromPreview(page) {
  await page.goto('/__preview/catalog?seed=maja&template=warm-sand');
  await page.waitForFunction(() => window.__produlogDev && window.__produlogDev.useTableStore.getState().rows.length > 0);
  return page.evaluate(() => {
    const plain = (o) => JSON.parse(JSON.stringify(o));
    const table = plain(window.__produlogDev.useTableStore.getState());
    const catalog = plain(window.__produlogDev.useCatalogPageStore.getState());
    // Produktlänk som butiksimporten skriver den; rad två saknar adress.
    table.headers.push({ id: 'plink', name: 'Produktlänk', type: 'text' });
    table.rows = table.rows.map((r, i) => ({
      ...r,
      cells: [...r.cells, i === 1 ? '' : `https://shop.example.com/products/item-${i}?ref=x`],
    }));
    return { table, catalog, firstRowId: String(table.rows[0].id), secondRowId: String(table.rows[1].id) };
  });
}

async function mockShare(page, snapshot) {
  const logged = [];
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const url = route.request().url();
    const body = route.request().postDataJSON?.() || {};
    if (url.endsWith('/get_shared_catalog_meta')) {
      return route.fulfill({ json: [{ row_exists: true, expired: false, has_password: false, title: 'Test', recipient_name: null, show_powered_by: true }] });
    }
    if (url.endsWith('/get_shared_catalog')) {
      return route.fulfill({ json: [{ snapshot, title: 'Test', recipient_name: null, show_powered_by: true }] });
    }
    if (url.endsWith('/log_share_event')) {
      logged.push(body);
      return route.fulfill({ status: 204, body: '' });
    }
    return route.continue();
  });
  return logged;
}

test('en produkt med adress öppnar butikssidan och loggar product_click', async ({ page, context }) => {
  const { table, catalog, firstRowId, secondRowId } = await snapshotFromPreview(page);
  const logged = await mockShare(page, { table, catalog: { ...catalog, documentStyles: { ...catalog.documentStyles } } });

  await page.goto('/share/test-product-links');
  const first = page.locator(`[data-element-id="row-${firstRowId}::card"]`).first();
  await expect(first).toBeVisible({ timeout: 20_000 });

  // Markören prövas inte: produktkorten har redan pekarmarkör i delningsvyn
  // (markerbara objekt), så den skiljer inte länkat från olänkat (mätt 2026-11-04).
  // Beteendet prövas i stället: raden UTAN adress öppnar inget och loggar inget.
  const second = page.locator(`[data-element-id="row-${secondRowId}::card"]`).first();
  if (await second.count()) {
    await second.click();
    await page.waitForTimeout(300);
    expect(logged.some((e) => e.p_kind === 'product_click')).toBe(false);
  }

  // Butikssidan finns inte på riktigt: testet svarar för den.
  await context.route('https://shop.example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>shop</title>' }));
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    first.click(),
  ]);
  await popup.waitForURL(/shop\.example\.com\/products\/item-0/, { timeout: 10_000 });
  await popup.close();

  await expect.poll(() => logged.filter((e) => e.p_kind === 'product_click').length).toBe(1);
  const click = logged.find((e) => e.p_kind === 'product_click');
  expect(click.p_target).toBe('shop.example.com/products/item-0'); // aldrig frågesträngen
  // open/page_view skickar inget mål (fungerar mot en äldre funktionsversion).
  expect(logged.filter((e) => e.p_kind === 'open').every((e) => !('p_target' in e))).toBe(true);
});

test('grossistläget leder inte till konsumentbutiken', async ({ page }) => {
  const { table, catalog, firstRowId } = await snapshotFromPreview(page);
  const logged = await mockShare(page, { table, catalog: { ...catalog, documentStyles: { ...catalog.documentStyles, priceMode: 'wholesale' } } });

  await page.goto('/share/test-product-links-wholesale');
  const first = page.locator(`[data-element-id="row-${firstRowId}::card"]`).first();
  await expect(first).toBeVisible({ timeout: 20_000 });
  await first.click();
  await page.waitForTimeout(300);
  expect(logged.some((e) => e.p_kind === 'product_click')).toBe(false);
});
