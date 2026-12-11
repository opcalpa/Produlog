import { test, expect } from './fixtures';

// Vad visas vid markeringen (kort `insp-what-then-how`, steg 1, 2026-12-11).
// Calle: "hur filtrerar jag enkelt bort den?" om en cell han klickat på.
// Mätt före: dölj kolumn 3 klick via Filter, dölj produkt 4, visa igen 3–4,
// från cellen ingen väg. Nu: klicka cellen, ett klick till. Det dolda står
// kvar under Dolt (klick = visa), och ångra tar tillbaka det.

const CARD = '[data-page] [data-role="productCard"]';

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

// En priscell (eller annan datacell) i första kortet: id `row-<id>::col-<headerId>`.
async function firstCell(page) {
  const cell = page.locator('[data-page] [data-element-id*="::col-"]').first();
  const id = await cell.getAttribute('data-element-id');
  const col = id.split('::')[1];
  return { cell, id, col };
}

const colCount = (page, col) => page.locator(`[data-page] [data-element-id$="::${col}"]`).count();

test('klick på en cell ger produkt · kolumn och döljer kolumnen med ett klick, raden under Dolt tar tillbaka den', async ({ page }) => {
  await openDemoCatalog(page);
  const { cell, col } = await firstCell(page);
  const before = await colCount(page, col);
  expect(before).toBeGreaterThan(1);

  await cell.click();
  const row = page.locator('[data-what-shows]');
  await expect(row).toBeVisible();
  await expect(row.locator('[data-what-shows-label]')).toContainText(' · ');

  await row.locator('[data-hide-column]').click();
  await expect.poll(() => colCount(page, col)).toBe(0);

  const hidden = page.locator('[data-hidden-column]');
  await expect(hidden).toBeVisible();
  await hidden.click();
  await expect.poll(() => colCount(page, col)).toBe(before);
});

test('Dölj produkten tar bort den ur katalogen, och ångra tar tillbaka den', async ({ page }) => {
  await openDemoCatalog(page);
  const { cell, id } = await firstCell(page);
  const rowId = id.split('::')[0];
  const rowCells = () => page.locator(`[data-page] [data-element-id^="${rowId}::"]`).count();
  expect(await rowCells()).toBeGreaterThan(0);

  await cell.click();
  await page.locator('[data-what-shows] [data-hide-product]').click();
  await expect.poll(rowCells).toBe(0);
  await expect(page.locator('[data-hidden-product]')).toBeVisible();

  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await expect.poll(rowCells).toBeGreaterThan(0);
});

test('högerklick på ett fält ger Dölj produkt bredvid Dölj <fältet>, och det verkar', async ({ page }) => {
  await openDemoCatalog(page);
  const { cell, id } = await firstCell(page);
  const rowId = id.split('::')[0];
  const rowCells = () => page.locator(`[data-page] [data-element-id^="${rowId}::"]`).count();
  await cell.click({ button: 'right' });
  const menu = page.locator('[data-catalog-menu]');
  await expect(menu.getByRole('button', { name: /^(Dölj|Hide) (?!produkt$|product$)/ }).first()).toBeVisible();
  await menu.getByRole('button', { name: /^(Dölj produkt|Hide product)$/ }).click();
  await expect.poll(rowCells).toBe(0);
});

test('tabellmallen: högerklick på en rad ger menyn, markerar cellen och Dölj kolumnen verkar', async ({ page }) => {
  await openDemoCatalog(page);
  // Knappen bor i inspektorns hopfällda Layout; samma klick som där.
  await page.locator('[data-layout-option="table"]').first().evaluate((b) => b.click());
  const cell = page.locator('[data-page] table [data-element-id*="::col-"]').first();
  await expect(cell).toBeVisible({ timeout: 20_000 });
  const col = (await cell.getAttribute('data-element-id')).split('::')[1];
  const before = await colCount(page, col);
  await cell.click({ button: 'right' });
  const menu = page.locator('[data-card-custom-menu]');
  await expect(menu.getByRole('button', { name: /^(Dölj produkt|Hide product)$/ })).toBeVisible();
  await expect(page.locator('[data-what-shows]')).toBeVisible();
  await menu.getByRole('button', { name: /^(Dölj|Hide) (?!produkt$|product$)/ }).first().click();
  await expect.poll(() => colCount(page, col)).toBeLessThan(before);
});
