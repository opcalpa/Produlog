import { test, expect } from './fixtures';

// Kort `lib-no-native-prompts` (granskningen 2026-11-01). Biblioteket frågade
// efter mappnamn och bekräftelser med webbläsarens grå prompt/confirm, på
// engelska och utan appens utseende. Nu ställer appens egen dialog frågan
// (lib/ask.js + DialogHost i båda träden). En systemruta får testet att falla.

async function openLibrary(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  page.on('dialog', () => { throw new Error('ingen systemruta ska visas'); });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/images');
  // Bilder öppnar med Produkter sedan lib-products-view; mappar ligger under Mappar.
  await page.locator('[data-images-view]').getByRole('button', { name: /^(Folders|Mappar)$/i }).click();
  await expect(page.getByRole('button', { name: /^(New folder|Ny mapp)$/i })).toBeVisible({ timeout: 20_000 });
}

test('ny mapp frågar efter namnet i appens dialog, Enter skapar den', async ({ page }) => {
  await openLibrary(page);
  await page.getByRole('button', { name: /^(New folder|Ny mapp)$/i }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('[data-dialog-field]').fill('Skor 2027');
  await page.locator('[data-dialog-field]').press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Skor 2027').first()).toBeVisible();
});

test('Avbryt och Escape skapar ingenting', async ({ page }) => {
  await openLibrary(page);
  const newFolder = page.getByRole('button', { name: /^(New folder|Ny mapp)$/i });
  await newFolder.click();
  await page.locator('[data-dialog-field]').fill('Ska inte finnas');
  await page.getByRole('button', { name: /^(Cancel|Avbryt)$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await newFolder.click();
  await page.locator('[data-dialog-field]').fill('Ska inte finnas');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Ska inte finnas')).toHaveCount(0);
});
