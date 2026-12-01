import { test, expect } from './fixtures';
import { openLadder } from './contentPopover';

// Kort catalog-text-size-global (Calle 2026-11-13): one Textstorlek for the whole catalog,
// reachable from Format and from Produktsidor · alla, also in the table layout.
async function openMaja(page) {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo/catalog');
  await page.getByText(/Open Maja|Öppna Maja/i).first().click();
  await expect(page.locator('[data-catalog-root]')).toBeVisible({ timeout: 30_000 });
}
const sizeOf = (page, role) => page.locator(`.pl-design-canvas [data-role="${role}"]`).first()
  .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));

test('Textstorlek i Format gör all text större lika mycket, och Återställ tar tillbaka', async ({ page }) => {
  await openMaja(page);
  const name0 = await sizeOf(page, 'productName');
  const title0 = await sizeOf(page, 'pageTitle');
  await page.locator('[data-catalog-root]').getByRole('button', { name: /^Layout$/ }).click();
  const row = page.locator('[data-text-scale-row]');
  await row.locator('[data-text-scale="larger"]').click();
  await row.locator('[data-text-scale="larger"]').click();
  await expect(row.locator('[data-text-scale-readout]')).toHaveText('121 %');
  await expect.poll(() => sizeOf(page, 'productName')).toBe(Math.round(name0 * 1.21));
  await expect.poll(() => sizeOf(page, 'pageTitle')).toBe(Math.round(title0 * 1.21));
  await row.locator('[data-text-scale="reset"]').click();
  await expect.poll(() => sizeOf(page, 'productName')).toBe(name0);
});

test('i tabelläget finns Produkttexter på Produktsidor · alla, och den ändrar cellerna', async ({ page }) => {
  await openMaja(page);
  await page.evaluate(async () => { const m = await import('/src/store/useCatalogPageStore.js'); m.default.getState().setDocumentStyle({ layout: 'table' }); });
  await expect(page.locator('.pl-design-canvas table').first()).toBeVisible();
  const cell0 = await sizeOf(page, 'productName');
  // Produktsidor nås via listan under rubriken Hela katalogen (2026-12-01).
  await openLadder(page);
  await page.locator('[data-ladder] [data-rung="page"]').click();
  const group = page.locator('[data-insp-card-text]');
  await expect(group).toBeVisible();
  if (!(await group.evaluate((d) => d.open))) await group.locator('summary').click();
  await group.locator('[data-card-text="larger"]').click();
  await expect.poll(() => sizeOf(page, 'productName')).toBe(Math.round(cell0 * 1.1));
});
