import { test, expect } from './fixtures';

// Kort tbl-image-swap-from-the-cell (UX-rond 2026-12-07): ett klick på en bild i tabellen
// visade bilden men kunde inte byta den.

test('ett klick på en bild i tabellen ger valen vid cellen, och Visa stor öppnar bilden', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja/ }).click();
  await page.goto('/demo/table');
  await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 45_000 });
  // En bildkolumn och en biblioteksbild för ML-101, genom appens egna stores.
  await page.evaluate(async () => {
    const find = (n) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes(n));
    const img = (await import(find('/src/store/useImageStore.js'))).default.getState();
    const tbl = (await import(find('/src/store/useTableStore.js'))).default.getState();
    const folderId = img.addFolder(null, 'Prov');
    const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    img.addImage(folderId, { name: 'ml-101.png', src: px, tags: { skus: ['ML-101'], roles: ['main'] } });
    tbl.addTypedColumn('Huvudbild', 'image-library', '__all__', 'main');
  });
  const cell = page.locator('[data-cell-image]').first();
  await expect(cell).toBeVisible({ timeout: 45_000 });
  await cell.click();
  const menu = page.locator('[data-cell-image-menu="swap"]');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button')).toHaveCount(4); // bibliotek, ladda upp, visa stor, avbryt (+ adressfält)
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);

  await cell.click();
  await page.locator('[data-cell-image-view]').click();
  await expect(page.locator('.fixed.inset-0 img').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-image-preview-open]')).toHaveCount(0);

  // En bildadress i menyn ersätter bilden i cellen (den blir huvudbild, inte en fjärde bild).
  const next = 'https://images.example/ml-101-ny.jpg';
  await cell.click();
  const url = page.locator('[data-cell-image-menu="swap"] input[type="text"]');
  await url.fill(next);
  await url.press('Enter');
  await expect(page.locator('[data-cell-image] img').first()).toHaveAttribute('src', next);
});
