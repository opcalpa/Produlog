import { test, expect } from './fixtures';

// Kort `tbl-select-no-layout-shift` (Calle 2026-11-23 och 26): "så fort man
// klickar på en kolumn dyker denna hjälprad upp, som trycker ned hela tabellen".
// Klart när: första radens top och tredje kolumnens left är oförändrade efter
// varje gest. Handlingarna ligger ovanpå verktygsraden, inga hjälpmeningar.

async function openMaja(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('.pl-data-grid tbody td').count(), { timeout: 30_000 }).toBeGreaterThan(10);
}

function header(page, name) {
  return page.locator('thead th:not([colspan])').filter({ has: page.getByText(name, { exact: true }) });
}

async function geo(page) {
  return page.evaluate(() => {
    const row = document.querySelector('.pl-data-grid tbody tr');
    const th = document.querySelectorAll('.pl-data-grid thead tr[data-tour="column-header"] th')[3];
    return { top: Math.round(row.getBoundingClientRect().top), left: Math.round(th.getBoundingClientRect().left) };
  });
}

test('att markera kolumner, rader och celler flyttar ingenting i tabellen', async ({ page }) => {
  await openMaja(page);
  const start = await geo(page);

  // En kolumn: ingen rad, bara fakta längst ned.
  await header(page, 'Color').getByText('Color', { exact: true }).click();
  await expect(page.locator('[data-tbl-col-stats]')).toHaveText(/Color · 8 filled · 0 empty/);
  await expect(page.locator('[data-tbl-sel-bar]')).toHaveCount(0);
  expect(await geo(page)).toEqual(start);

  // Två kolumner: handlingarna ovanpå verktygsraden.
  await header(page, 'Price').getByText('Price', { exact: true }).click({ modifiers: ['Shift'] });
  await expect(page.locator('[data-tbl-sel-bar]')).toContainText('2 columns');
  await expect(page.locator('[data-tbl-sel-bar]')).toContainText('Group');
  expect(await geo(page)).toEqual(start);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tbl-sel-bar]')).toHaveCount(0);
  expect(await geo(page)).toEqual(start);

  // Rader: rutorna först på raden, panelen öppnas men kolumnerna står still.
  const boxes = page.locator('.pl-data-grid tbody tr input[type=checkbox]');
  await boxes.nth(0).check();
  await boxes.nth(2).check();
  await expect(page.locator('[data-tbl-sel-bar]')).toContainText('2 products');
  expect(await geo(page)).toEqual(start);

  // En cell, sedan en bokstav (skrivläget får inte göra raden högre).
  await page.keyboard.press('Escape');
  const cell = page.locator('.pl-data-grid tbody tr').nth(1).locator('td').nth(4);
  await cell.click();
  expect(await geo(page)).toEqual(start);
});

test('Sätt värde skriver ett värde på alla markerade produkter i ett ångra-steg', async ({ page }) => {
  await openMaja(page);
  const boxes = page.locator('.pl-data-grid tbody tr input[type=checkbox]');
  await boxes.nth(0).check();
  await boxes.nth(2).check();
  await page.locator('[data-tbl-sel-bar]').getByRole('button', { name: /Set value/ }).click();
  const pop = page.locator('[data-tbl-set-value]');
  await pop.locator('select').selectOption({ label: 'Color' });
  await pop.locator('input').fill('Linen');
  await pop.locator('input').press('Enter');
  const colorOf = (i) => page.locator('.pl-data-grid tbody tr').nth(i).locator('td').nth(5);
  await expect(colorOf(0)).toHaveText('Linen');
  await expect(colorOf(1)).toHaveText('Oat');
  await expect(colorOf(2)).toHaveText('Linen');
  await page.keyboard.press('Meta+z');
  await expect(colorOf(0)).toHaveText('Sand');
  await expect(colorOf(2)).toHaveText('Clay');
});
