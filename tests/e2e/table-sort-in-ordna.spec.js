import { test, expect } from './fixtures';

// Kort tbl-sort-and-group-where-the-hand-looks (UX-rond 2026-12-07): Håkan letade efter
// sortering under Ordna och hittade två städverktyg; Esc stängde inte menyn.

test('Ordna sorterar tabellen efter en kolumn, och Esc stänger menyn', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/table');
  await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 45_000 });
  const firstName = () => page.locator('tbody tr').first().locator('td').nth(1).innerText();

  const ordna = page.locator('[data-tour="tools-menu"] > button');
  await ordna.click();
  await expect(page.locator('[data-table-sort]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-table-sort]')).toHaveCount(0);

  await ordna.click();
  const sel = page.locator('[data-table-sort-col]');
  const nameIdx = await sel.locator('option', { hasText: /^Name$/ }).first().getAttribute('value');
  await sel.selectOption(nameIdx);
  await page.locator('[data-table-sort-dir="desc"]').click();
  const desc = await firstName();
  await ordna.click();
  await page.locator('[data-table-sort-dir="asc"]').click();
  const asc = await firstName();
  expect(asc.localeCompare(desc)).toBeLessThan(0);

  await ordna.click();
  await expect(page.locator('[data-table-sort-clear]')).toBeVisible();
});
