import { test, expect } from './fixtures';

// The golden guest flow: /demo → pick a sample brand → catalog editor
// paginates real pages → seeded data table → image library. This exercises
// the riskiest wiring in the app (brand switch fanning out into 5 stores).
test('demo: brand pick → catalog pages → data table → images', async ({ page }) => {
  await page.goto('/demo');
  // "real catalog" fram till 2026-09-01, då demot började leda med besökarens
  // EGEN butik i stället för med exempelvarumärkena (kort
  // `demo-leads-with-your-shop`). Raden finns för att veta att sidan laddat.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('your catalog', { timeout: 20_000 });

  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();

  // Picking seeds the guest workspace — the demo banner switcher reflects it.
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  // Catalog editor: the pagination engine mounts [data-page] nodes once
  // measuring settles (the __produlog_ready signal is bare-mode only).
  await page.goto('/demo/catalog');
  await expect
    .poll(() => page.locator('[data-page]').count(), { timeout: 45_000 })
    .toBeGreaterThan(1);

  // Data table shows the seeded product rows.
  await page.goto('/demo');
  await expect(page.getByText('Signe Robe').first()).toBeVisible({ timeout: 20_000 });

  // Image library renders.
  await page.goto('/demo/images');
  await expect(page.locator('main')).toBeVisible();
});

// Identity separation: picking another demo brand must swap the whole seed —
// the catalog renders THAT brand's identity (guards the 07-19 leak class).
test('demo: switching demo brand swaps the seed identity', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn Lighting/ }).click();

  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('nordbrenn', { timeout: 20_000 });

  await page.goto('/demo/catalog');
  await expect
    .poll(() => page.locator('[data-page]').count(), { timeout: 45_000 })
    .toBeGreaterThan(0);
  await expect(page.locator('[data-page]').filter({ hasText: /Nordbrenn/i }).first()).toBeVisible({ timeout: 20_000 });
});
