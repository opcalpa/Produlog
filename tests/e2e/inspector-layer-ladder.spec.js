import { test, expect } from './fixtures';
import { openLadder, openInside, goToCrumb } from './contentPopover';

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

  await goToCrumb(page, 'productCard');
  await expect(title.locator('[data-crumb="productCard"]')).toHaveCount(0);
  await expect(title).toContainText(/(Product card|Produktkort)/i);

  await openInside(page);
  const inside = page.locator('[data-inside] [data-rung="productName"]');
  await expect(inside).toBeVisible();
  await inside.click();
  await expect(title.locator('[data-crumb="productCard"]')).toBeVisible();
});

test('Escape går ett steg ut: bild → kort → produktsidorna → hela katalogen, och då syns trappan', async ({ page }) => {
  await openDemoCatalog(page);
  await page.locator('[data-page] [data-role="productImage"]').first().click({ force: true });
  const title = page.locator('[data-panel-title="selection"]');
  await expect(title.locator('[data-crumb="productCard"]')).toBeVisible({ timeout: 10_000 });

  await page.locator('body').press('Escape');
  await expect(title).toContainText(/(Product card|Produktkort)/i);
  await page.locator('body').press('Escape');
  await expect(title).toContainText(/(Product pages|Produktsidor)/i);
  await page.locator('body').press('Escape');

  // Utan markering står Inspektorn KVAR öppen (kort `insp-root-design`): den
  // visar katalogens rot och, under den, trappan.
  await expect(page.locator('[data-panel-edge="inspector"]')).toHaveAttribute('aria-expanded', 'true');
  await expect(title).toHaveText(/^(Whole catalog|Hela katalogen)$/i);

  // Trappan visar bara sidorna (kort `insp-root-as-start`); barnen nås via Inuti.
  const ladder = page.locator('[data-ladder]');
  // Listan fälls ut från rubriken "Hela katalogen" (2026-12-01).
  await openLadder(page);
  await expect(ladder).toBeVisible();
  await expect(ladder.locator('[data-ladder-root]')).toHaveText(/(Whole catalog|Hela katalogen)/i);
  await expect(ladder.locator('[data-rung="productCard"]')).toHaveCount(0);
  await ladder.locator('[data-rung="page"]').click();
  await expect(title).toContainText(/(Product pages|Produktsidor)/i);
  await openInside(page);
  await page.locator('[data-inside] [data-rung="productCard"]').click();
  await expect(title).toContainText(/(Product card|Produktkort)/i);
});

test('editorn öppnar på Hela katalogen, inget förvalt, och trappan är bara sidorna', async ({ page }) => {
  await openDemoCatalog(page);
  const title = page.locator('[data-panel-title="selection"]');
  await expect(title).toHaveText(/^(Whole catalog|Hela katalogen)$/i, { timeout: 10_000 });
  const rungs = page.locator('[data-ladder] [data-rung]');
  // Omslagen ritas efter inspektorn: trappan måste läsa om dem (fanns inte vid start).
  const covers = await page.locator('[data-role="cover"][data-element-id]').count();
  await expect(page.locator('[data-ladder] [data-rung="cover"]')).toHaveCount(covers, { timeout: 10_000 });
  await expect(page.locator('[data-ladder] [data-rung="page"]')).toHaveCount(1);
  expect(await rungs.count()).toBeLessThanOrEqual(6);
});
