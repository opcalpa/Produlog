import { test, expect } from './fixtures';

// Lagerstegen (kort `inspector-layer-ladder`, Calle 2026-11-05: kortet är
// "nästan omöjligt att nå med klick"). Mätt: kortets fria klickyta är 5 %.
// Vägen upp bor i rubrikraden (smulor), vägen ner i "Inuti:", och Escape går
// ett steg ut.

async function openDemoCatalog(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page] [data-role="productCard"]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
}

test('smulan tar en upp till kortet, och Inuti tar en ner till namnet', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator('[data-page] [data-role="productName"]').first().click();
  const title = page.locator('[data-panel-title="selection"]');
  const crumb = title.locator('[data-crumb="productCard"]');
  await expect(crumb).toBeVisible({ timeout: 10_000 });
  await expect(title.locator('[data-crumb="page"]')).toBeVisible();

  await crumb.click();
  await expect(title.locator('[data-crumb="productCard"]')).toHaveCount(0);
  await expect(title).toContainText(/(Product card|Produktkort)/i);

  const inside = page.locator('[data-inside] [data-rung="productName"]');
  await expect(inside).toBeVisible();
  await inside.click();
  await expect(title.locator('[data-crumb="productCard"]')).toBeVisible();
});

test('Escape går ett steg ut: bild → kort → produktsidorna → inget valt, och då syns trappan', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator('[data-page] [data-role="productImage"]').first().click({ force: true });
  const title = page.locator('[data-panel-title="selection"]');
  await expect(title.locator('[data-crumb="productCard"]')).toBeVisible({ timeout: 10_000 });

  await page.locator('body').press('Escape');
  await expect(title).toContainText(/(Product card|Produktkort)/i);
  await page.locator('body').press('Escape');
  await expect(title).toContainText(/(Product pages|Produktsidor)/i);
  await page.locator('body').press('Escape');

  // Utan markering fäller Inspektorn ihop sig (auto-läget följer selektionen).
  // Öppnar man den då själv står trappan där "Inget valt" stod.
  await expect(page.locator('[data-panel-edge="inspector"]')).toHaveAttribute('aria-expanded', 'false');
  const box = await page.locator('[data-panel-edge="inspector"]').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 200);
  await page.mouse.down();
  await page.mouse.up();

  const ladder = page.locator('[data-ladder]');
  await expect(ladder).toBeVisible();
  await expect(ladder.locator('[data-rung="page"]')).toBeVisible();
  await expect(ladder.locator('[data-rung="productCard"]')).toBeVisible();
  await ladder.locator('[data-rung="productCard"]').click();
  await expect(title).toContainText(/(Product card|Produktkort)/i);
});
