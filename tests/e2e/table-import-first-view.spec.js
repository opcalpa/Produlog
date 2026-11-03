import { test, expect } from './fixtures';

// Kort `tbl-import-first-view` (mätt i prod 2026-11-01, goatlane.com): en
// butiksimport gav en beskrivningskolumn på 300–1500 tecken. Normal täthet →
// första raden ~1000 px hög; Kompakt → kolumnen ~800 px bred och Bild utanför
// skärmen. "Fler bilder" (kommaseparerad) visade ett tomt plus.

const LONG = 'Handsydd i tvättat linne från Litauen. '.repeat(40); // ~1500 tecken

const SHOP = {
  platform: 'shopify', origin: 'https://teststore.example', host: 'teststore.example', shopName: 'Teststore',
  count: 6, total: 6,
  items: Array.from({ length: 6 }, (_, i) => ({
    title: `Produkt ${i + 1}`, handle: `p${i + 1}`, body_html: `<p>${LONG}</p>`, vendor: 'Teststore',
    variants: [{ sku: `TS-${i + 1}`, price: '1990.00', available: true }],
    images: [1, 2, 3, 4, 5].map((n) => ({ src: `https://teststore.example/p${i + 1}-${n}.jpg` })),
  })),
};

async function importShop(page) {
  await page.route('**/functions/v1/ingest-store', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(SHOP),
  }));
  await page.route('https://teststore.example/**', (route) => route.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.getByRole('button', { name: /^Import \/ save$/i }).click();
  await page.getByText(/Från butik \/ feed-adress|From shop \/ feed URL/).click();
  await page.getByPlaceholder(/.+/).last().fill('teststore.example');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^(Tillämpa|Apply)$/ }).click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Produkt 1' }).first()).toBeVisible({ timeout: 20_000 });
  // Raderna kan synas innan rubrikraden fått importens kolumner (CI är
  // långsammare, mätningen fångade bildRight: null). Vänta in Bild-rubriken.
  await expect.poll(async () => (await measure(page)).bildRight, { timeout: 10_000 }).not.toBeNull();
}

async function measure(page) {
  return page.evaluate(() => {
    const row = [...document.querySelectorAll('tbody tr')].find((r) => r.textContent.includes('Produkt 1'));
    const ths = [...document.querySelectorAll('thead th')];
    const bild = ths.find((th) => /^\W*Bild\s*$/.test(th.textContent.trim().replace(/^[^A-Za-zÅÄÖåäö]+/, '')));
    const r = bild?.getBoundingClientRect();
    return {
      rowHeight: row?.getBoundingClientRect().height ?? 0,
      bildRight: r ? r.right : null,
      viewport: window.innerWidth,
    };
  });
}

test('förstavyn efter import: texten klipps, bilden syns', async ({ page }) => {
  await importShop(page);

  const normal = await measure(page);
  console.log('normal', JSON.stringify(normal));
  expect(normal.rowHeight).toBeLessThan(80);
  expect(normal.bildRight).not.toBeNull();
  expect(normal.bildRight).toBeLessThanOrEqual(normal.viewport);

  // Fler bilder (bild 2–5 ur butiken): första + "+3", inte ett tomt plus.
  await expect(page.locator('tbody tr').filter({ hasText: 'Produkt 1' }).first().getByText('+3')).toBeVisible();

  // Cellens värde är orört: hela texten finns kvar i storen.
  const stored = await page.evaluate(async () => {
    const s = (await import('/src/store/useTableStore.js')).default.getState();
    const ci = s.headers.findIndex((h) => /Beskrivning|Description/.test(h.name));
    return String(s.rows[0].cells[ci]).length;
  });
  expect(stored).toBeGreaterThan(1400);
});

test('kompakt täthet klipper också', async ({ page }) => {
  await importShop(page);
  // Täthetsknappen är en växel (Luftiga ⇄ Täta rader; hette Normal ⇄ Compact).
  await page.getByRole('button', { name: /^Roomy rows$/i }).click();
  await expect(page.getByRole('button', { name: /^Dense rows$/i })).toBeVisible();
  const compact = await measure(page);
  console.log('compact', JSON.stringify(compact));
  expect(compact.rowHeight).toBeLessThan(80);
  expect(compact.bildRight).toBeLessThanOrEqual(compact.viewport);
});
