import { test, expect } from './fixtures';

// Kort `tbl-header-rename-in-place` (ux-rond 2026-11-23): dubbelklick på ett
// kolumnhuvud gjorde om ALLA rubriker till fält med en röd "-" (ta bort
// kolumn) bredvid kanten, och varken Esc eller klick tog en ur läget. "Byt
// namn" i menyn satte aldrig markören i fältet, så testarens "Description"
// hamnade i ett pris. Nu: en kolumn i taget, som grupprubriken.

async function open(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);
}
const header = (page, name) => page.locator('tr[data-tour="column-header"] th').filter({ has: page.getByText(name, { exact: true }) });
const inputs = (page) => page.locator('[data-col-name-input]');
const storeState = (page) => page.evaluate(async () => {
  const u = performance.getEntriesByType('resource').map((e) => e.name).find((x) => x.includes('/src/store/useTableStore.js')) || '/src/store/useTableStore.js';
  const s = (await import(u)).default.getState();
  return { names: s.headers.map((h) => h.name), cells: s.rows.map((r) => r.cells.join('|')) };
});

test('dubbelklick på namnet byter namn på EN kolumn; Esc ångrar; inga celler rörs', async ({ page }) => {
  await open(page);
  const before = await storeState(page);

  await header(page, 'Fabric').getByText('Fabric', { exact: true }).dblclick();
  await expect(inputs(page)).toHaveCount(1);
  await expect(inputs(page)).toBeFocused();
  // Inget "ta bort kolumn"-tecken eller typlista i rubrikraden.
  await expect(page.locator('tr[data-tour="column-header"] select')).toHaveCount(0);

  await page.keyboard.type('Material');
  await page.keyboard.press('Enter');
  await expect(inputs(page)).toHaveCount(0);
  await expect(header(page, 'Material')).toHaveCount(1);

  // Esc ångrar.
  await header(page, 'Material').getByText('Material', { exact: true }).dblclick();
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  await expect(inputs(page)).toHaveCount(0);
  await expect(header(page, 'Material')).toHaveCount(1);

  const after = await storeState(page);
  expect(after.cells).toEqual(before.cells);
});

test('"Rename column" i menyn sätter markören i fältet; texten hamnar i rubriken, inte i en cell', async ({ page }) => {
  await open(page);
  // En aktiv cell först, som när testaren gjorde det.
  await page.locator('tbody tr').nth(3).locator('td').nth(6).click();
  const before = await storeState(page);

  await header(page, 'Color').getByText('Color', { exact: true }).click({ button: 'right' });
  await page.getByText(/^Rename column$|^Byt namn$/).click();
  await expect(inputs(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Description');
  await page.keyboard.press('Enter');

  await expect(header(page, 'Description')).toHaveCount(1);
  expect((await storeState(page)).cells).toEqual(before.cells);
});

test('dubbelklick på kanten passar bredden och öppnar inget fält', async ({ page }) => {
  await open(page);
  const th = header(page, 'Name');
  const w0 = (await th.boundingBox()).width;
  const edge = th.locator('.pl-resize-handle');
  await edge.dblclick();
  await expect(inputs(page)).toHaveCount(0);
  await expect.poll(async () => Math.round((await th.boundingBox()).width)).not.toBe(Math.round(w0));
});

test('en ny kolumn föds med namnfältet öppet', async ({ page }) => {
  await open(page);
  await page.locator('tr[data-tour="column-header"] th').last().locator('button').first().click();
  await page.getByText(/^Text$/).first().click();
  await expect(inputs(page)).toHaveCount(1);
  await expect(inputs(page)).toBeFocused();
  await page.keyboard.type('Description');
  await page.keyboard.press('Enter');
  await expect(header(page, 'Description')).toHaveCount(1);
});
