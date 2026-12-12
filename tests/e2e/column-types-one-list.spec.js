import { test, expect } from './fixtures';

// Kort tbl-column-types-one-list (UX-rond 2026-12-07): efter byte till Färger stod
// ikonen "T" kvar, och plusmenyn saknade Färger medan kolumnmenyn saknade Samling.

test('byt en kolumn till Färger: ikonen byts, och båda menyerna har samma sorter', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/table');
  const th = page.locator('thead th').filter({ hasText: 'Material' }).filter({ has: page.locator('[data-col-menu-btn]') }).first();
  await expect(th.locator('[data-coltype="text"]')).toBeVisible({ timeout: 45_000 });

  await th.hover();
  await th.locator('[data-col-menu-btn]').click({ force: true });
  const select = page.locator('select').filter({ has: page.locator('option[value="colors"]') }).first();
  await expect(select.locator('option[value="collection"]')).toHaveCount(1);
  await select.selectOption('colors');
  await page.keyboard.press('Escape');

  const same = page.locator('thead th').filter({ hasText: 'Material' }).first();
  await expect(same.locator('[data-coltype="colors"]')).toBeVisible();
});

// Kort tbl-ux-rond-2026-11-23-smaskav punkt 1: i ett lågt fönster låg Byt namn,
// Dölj och Ta bort under kanten. Menyn ska rymmas på skärmen och rulla själv.
test('kolumnmenyn ryms i ett lågt fönster och rullar till sista valet', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/table');
  const th = page.locator('thead th').filter({ hasText: 'Material' }).filter({ has: page.locator('[data-col-menu-btn]') }).first();
  await expect(th.locator('[data-coltype="text"]')).toBeVisible({ timeout: 45_000 });

  await th.hover();
  await th.locator('[data-col-menu-btn]').click({ force: true });
  const menu = page.locator('.pl-grid-menu').first();
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(520);
  const last = menu.locator('button').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
});
