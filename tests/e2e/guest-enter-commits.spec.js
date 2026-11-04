import { test, expect } from './fixtures';

// Mätt i prod 2026-11-04: i demots tabell kastade Enter gästens ändring och
// fällde upp registreringsrutan, medan Tab och klick utanför behöll den.
// Samma gest ska betyda samma sak för gäst och medlem: Enter sparar cellen.
// Kontrollfasen (Tab) körs inte här — det är Enter som var trasig, och
// asserten kräver att det inskrivna värdet faktiskt syns i cellen.

test('Enter i en cell sparar gästens ändring och visar ingen ruta', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  const cell = page.locator('td', { hasText: 'Astrid Tablecloth' }).first();
  await expect(cell).toBeVisible({ timeout: 30_000 });

  await cell.dblclick();
  const input = page.locator('td input[type="text"]').first();
  await expect(input).toBeFocused();
  await input.fill('Astrid Enter-test');
  await input.press('Enter');

  await expect(page.locator('td', { hasText: 'Astrid Enter-test' }).first()).toBeVisible();
  await expect(page.getByText(/Sign up to save your changes|Registrera dig för att spara dina ändringar/)).toHaveCount(0);
});
