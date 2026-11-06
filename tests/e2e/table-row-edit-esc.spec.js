import { test, expect } from './fixtures';

// Kort tbl-row-edit-esc (Calle 2026-11-06): radläget (hela raden som fält)
// stängdes bara med Enter. Escape ska alltid ta henne ur, och det hon skrev
// ska stå kvar, för varje tecken är redan skrivet.

test('Escape stänger radläget och behåller det som skrevs', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo');

  const row = page.locator('tbody tr:has(td[data-row-handle])').first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.locator('td').nth(2).click({ button: 'right' });
  await page.getByRole('button', { name: /^(Redigera|Edit)$/ }).click();

  const inputs = row.locator('input[type="text"], input[type="date"], textarea');
  await expect.poll(() => inputs.count()).toBeGreaterThan(0);
  const first = inputs.first();
  await first.fill('Escape-test 42');

  await page.keyboard.press('Escape');
  await expect(inputs).toHaveCount(0);
  await expect(row).toContainText('Escape-test 42');
});
