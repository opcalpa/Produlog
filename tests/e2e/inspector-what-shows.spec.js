import { test, expect } from './fixtures';

// Vad visas vid markeringen (kort `insp-what-then-how`, steg 1, 2026-12-11).
// Calle: "hur filtrerar jag enkelt bort den?" om en cell han klickat på.
// Mätt före: dölj kolumn 3 klick via Filter, dölj produkt 4, visa igen 3–4,
// från cellen ingen väg. Nu: klicka cellen, ett klick till. Det dolda står
// kvar under fliken Vad visas (klick = visa), och ångra tar tillbaka det.
// Under Utseende står bara en rad dit (Calle 2026-12-14).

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

test('klick på en cell ger produkt · kolumn och döljer kolumnen med ett klick, uppgiften under Vad visas tar tillbaka den', async ({ page }) => {
  await openDemoCatalog(page);
  const { cell, col } = await firstCell(page);
  const before = await colCount(page, col);
  expect(before).toBeGreaterThan(1);

  await cell.click();
  const row = page.locator('[data-what-shows]');
  // Under Utseende står inget om dolt; antalet står på fliken Vad visas.
  await expect(page.locator('[data-insp-tab="look"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(row).toHaveCount(0);
  const hiddenOnTab = page.locator('[data-insp-tab="what"] [data-insp-tab-hidden]');
  const hiddenBefore = await hiddenOnTab.count() ? Number((await hiddenOnTab.textContent()).replace(/\D/g, '')) : 0;
  await page.locator('[data-insp-tab="what"]').click();
  await expect(row).toBeVisible();
  await expect(row.locator('[data-what-shows-label]')).toContainText(' · ');
  const name = await row.locator('[data-hide-column]').textContent();
  await row.locator('[data-hide-column]').click();
  await expect.poll(() => colCount(page, col)).toBe(0);

  await expect(hiddenOnTab).toContainText(String(hiddenBefore + 1));
  const chip = page.locator(`[data-what-column="${name.trim()}"]`);
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await chip.click();
  await expect.poll(() => colCount(page, col)).toBe(before);
});

test('Dölj produkten tar bort den ur katalogen, och ångra tar tillbaka den', async ({ page }) => {
  await openDemoCatalog(page);
  const { cell, id } = await firstCell(page);
  const rowId = id.split('::')[0];
  const rowCells = () => page.locator(`[data-page] [data-element-id^="${rowId}::"]`).count();
  expect(await rowCells()).toBeGreaterThan(0);

  await cell.click();
  await page.locator('[data-insp-tab="what"]').click();
  await page.locator('[data-what-shows] [data-hide-product]').click();
  await expect.poll(rowCells).toBe(0);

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
  // Knappen bor bakom dörren Visa som (kort insp-what-then-how, steg 1).
  await page.locator('[data-look-door="view"]').click();
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  const cell = page.locator('[data-page] table [data-element-id*="::col-"]').first();
  await expect(cell).toBeVisible({ timeout: 20_000 });
  const col = (await cell.getAttribute('data-element-id')).split('::')[1];
  const before = await colCount(page, col);
  await cell.click({ button: 'right' });
  const menu = page.locator('[data-card-custom-menu]');
  await expect(menu.getByRole('button', { name: /^(Dölj produkt|Hide product)$/ })).toBeVisible();
  await menu.getByRole('button', { name: /^(Dölj|Hide) (?!produkt$|product$)/ }).first().click();
  await expect.poll(() => colCount(page, col)).toBeLessThan(before);
});

// Förslag A (Calle ja 2026-12-13): fliken Vad visas har uppgifter och grupper
// som knappar, och det klickade ringas in i stället för att panelen byter vy.
test('fliken Vad visas: det klickade ringas in, en uppgift döljs med ett tryck och markeringen står kvar', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator('[data-insp-tab="what"]').click();
  await expect(page.locator('[data-what-panel]')).toBeVisible();
  const { cell, col } = await firstCell(page);
  await cell.click();
  // Uppgiften och produkten som klickades har en ring.
  await expect(page.locator('[data-what-panel] [data-what-column][data-ring]')).toHaveCount(1);
  await expect(page.locator('[data-what-panel] [data-what-product][data-ring]')).toHaveCount(1);
  // En ANNAN påslagen uppgift döljs, och markeringen står kvar.
  const other = page.locator('[data-what-column][aria-pressed="true"]:not([data-ring])').first();
  const name = await other.getAttribute('data-what-column');
  await other.click();
  await expect(page.locator(`[data-what-column="${name}"]`)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-what-shows-label]')).toBeVisible();
  expect(await colCount(page, col)).toBeGreaterThan(0);
  // En grupp döljs med ett tryck och kommer tillbaka med ångra.
  const cards = () => page.locator(CARD).count();
  const before = await cards();
  await page.locator('[data-what-group-value][aria-pressed="true"]:not([data-ring])').first().click();
  await expect.poll(cards).toBeLessThan(before);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await expect.poll(cards).toBe(before);
});

// Calle 2026-12-14: en katalog utan kategorier men med många produkter ska också
// gå att filtrera under Innehåll › Produkter. Före: över 40 produkter utan grupper
// gav ingen knapp alls. Nu: sök, de 40 första som knappar och "Visa alla".
test('utan kategorier: produkterna går att söka fram och dölja under Produkter', async ({ page }) => {
  await openDemoCatalog(page);
  const total = await page.evaluate(async () => {
    // Samma modul som appen använder (Vite-dev serverar en instans per sökväg).
    const { default: useTableStore } = await import('/src/store/useTableStore.js');
    const t = useTableStore.getState();
    const cats = t.headers.map((h, i) => ({ h, i })).filter(({ h }) => /^category/.test(h.role || '') || h.type === 'category').map(({ i }) => i);
    const src = t.rows.filter((r) => !r._groupHeader);
    const rows = [];
    for (let n = 0; n < 50; n++) {
      const base = src[n % src.length];
      const cells = [...base.cells];
      for (const i of cats) cells[i] = '';
      rows.push({ ...base, id: `nocat-${n}`, cells });
    }
    useTableStore.setState({ rows });
    return rows.length;
  });
  await page.locator('[data-insp-tab="what"]').click();
  const panel = page.locator('[data-what-panel]');
  await expect(panel.locator('[data-what-group-value]')).toHaveCount(0);
  await expect(panel.locator('[data-what-product-search]')).toBeVisible();
  await expect(panel.locator('[data-what-product]')).toHaveCount(40);
  await panel.locator('[data-what-show-all-products]').click();
  await expect(panel.locator('[data-what-product]')).toHaveCount(total);

  const first = await panel.locator('[data-what-product]').first().getAttribute('data-what-product');
  await panel.locator('[data-what-product-search]').fill(first);
  const hits = await panel.locator('[data-what-product]').count();
  expect(hits).toBeGreaterThan(0);
  expect(hits).toBeLessThan(total);
  const chip = panel.locator('[data-what-product]').first();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');

  await panel.locator('[data-what-product-search]').fill('finns-inte-xyz');
  await expect(panel.locator('[data-what-product-none]')).toBeVisible();
  // Den dolda produkten står kvar som streckad knapp även när sökningen inte träffar den.
  await expect(panel.locator('[data-what-hidden-product]')).toHaveCount(1);
});
