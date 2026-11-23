import { test, expect } from './fixtures';

// Kort `tbl-cell-range-visible` (ux-rond 2026-11-23): Shift-klick markerade
// nio celler, men bara den sista fick en ram, och Delete tömde alla nio.
// En stilregel med !important målade över markeringens ton och kolumnfärgen.
// Testet läser den UTRÄKNADE färgen i webbläsaren, inte att koden sätter den.

const bg = (loc) => loc.evaluate((el) => getComputedStyle(el).backgroundColor);
const cell = (page, r, c) => page.locator('tbody tr').nth(r).locator('td').nth(c);

async function open(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);
}

for (const mode of ['light', 'dark']) {
  test(`ett markerat område syns, och kolumnfärgen når cellerna (${mode})`, async ({ page }) => {
    await open(page);
    await page.evaluate(async (m) => {
      const useUiPrefsStore = (await import('/src/store/useUiPrefsStore.js')).default;
      useUiPrefsStore.getState().setPref('appColorMode', m);
    }, mode);

    const plain = await bg(cell(page, 5, 2));
    await cell(page, 0, 2).click();
    await cell(page, 2, 4).click({ modifiers: ['Shift'] });
    // Mus bort från tabellen: hover får inte vara det som färgar.
    await page.mouse.move(5, 5);

    // Alla nio cellerna i rektangeln skiljer sig från en omarkerad cell.
    for (let r = 0; r <= 2; r++) {
      for (let c = 2; c <= 4; c++) {
        expect(await bg(cell(page, r, c)), `cell ${r}:${c}`).not.toBe(plain);
      }
    }
    // Utanför rektangeln är det omarkerat.
    expect(await bg(cell(page, 3, 2))).toBe(plain);
    // Ytterkanten: övre vänstra cellen har en linje upptill och till vänster.
    const shadow = await cell(page, 0, 2).evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).toContain('inset');

    // Kolumnfärg: färga en kolumn, dess celler får en annan bakgrund.
    await page.keyboard.press('Escape');
    await cell(page, 7, 0).click();
    await page.mouse.move(5, 5);
    const before = await bg(cell(page, 4, 3));
    await page.evaluate(async () => {
      const u = performance.getEntriesByType('resource').map((e) => e.name).find((x) => x.includes('/src/store/useTableStore.js')) || '/src/store/useTableStore.js';
      const s = (await import(u)).default;
      const i = s.getState().headers.findIndex((h) => h.name === 'Category');
      s.getState().setHeaderColor(i, '#b9a3d9');
    });
    await expect.poll(() => bg(cell(page, 4, 3))).not.toBe(before);
  });
}
