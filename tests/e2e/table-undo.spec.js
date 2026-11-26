import { test, expect } from './fixtures';

// Kort `tbl-undo-via-undobus` (2026-11-01): tabellen hade bara ett ångra-steg
// för klistra/fyll/klipp. Nu bokförs varje ändring i tabellstoren, och Cmd+Z i
// tabellen går dit. Seeden (byte av tabell) är ingen redigering och går inte
// att ångra bort.

const tableState = (page) => page.evaluate(async () => {
  const s = (await import('/src/store/useTableStore.js')).default.getState();
  return { rows: s.rows.length, cols: s.headers.length, first: String(s.rows[0]?.cells?.[1] ?? '') };
});

test('Cmd+Z ångrar en raderad kolumn, en cellredigering och en radering av rader', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 20_000 });

  const start = await tableState(page);
  expect(start.rows).toBeGreaterThan(2);

  // Seeden går inte att ångra bort.
  await page.locator('thead').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press('ControlOrMeta+z');
  expect(await tableState(page)).toEqual(start);

  // 1) Ta bort en kolumn via storen (samma action som kolumnmenyn).
  await page.evaluate(async () => (await import('/src/store/useTableStore.js')).default.getState().removeColumn(1));
  expect((await tableState(page)).cols).toBe(start.cols - 1);

  // 2) Skriv i en cell tecken för tecken: ETT steg.
  await page.evaluate(async () => {
    const st = (await import('/src/store/useTableStore.js')).default.getState();
    const id = st.rows[0].id;
    for (const v of ['N', 'Ny', 'Ny t', 'Ny text']) (await import('/src/store/useTableStore.js')).default.getState().updateCell(id, 1, v);
    return id;
  });
  expect((await tableState(page)).first).toBe('Ny text');

  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(async () => (await tableState(page)).first).not.toBe('Ny text');
  expect((await tableState(page)).cols).toBe(start.cols - 1);

  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(async () => (await tableState(page)).cols).toBe(start.cols);
  expect(await tableState(page)).toEqual(start);
  await expect(page.getByText(/^(Ångrat|Undone)$/)).toBeVisible();

  // Gör om tar tillbaka borttagningen.
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(async () => (await tableState(page)).cols).toBe(start.cols - 1);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(async () => (await tableState(page)).cols).toBe(start.cols);

  // 3) Markera två rader och ta bort dem: ett steg, ingen systemruta.
  page.on('dialog', () => { throw new Error('ingen systemruta ska visas'); });
  const boxes = page.locator('tbody tr input[type="checkbox"]');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  // Ta bort ligger i verktygsraden när rader är markerade (kort tbl-select-no-layout-shift).
  await page.locator('[data-tbl-sel-bar]').getByRole('button', { name: /^(Delete|Ta bort)$/ }).click();
  await expect.poll(async () => (await tableState(page)).rows).toBe(start.rows - 2);
  await page.getByRole('button', { name: /⌘Z (Ångra|Undo)/ }).click();
  await expect.poll(async () => (await tableState(page)).rows).toBe(start.rows);
});
