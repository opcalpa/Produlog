import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Gruppera efter i Produktinfo (kort `sidebar-group-by-back`, Calle 2026-11-05:
// "tycker ändå det ska finnas en Group by i vänstra menyn"). Fable-domen:
// Produktinfo, under Dölj fältetiketter, samma state som inspektorns grupp.
// Produktinfo flyttade 2026-11-30 till en knapp i raden ovanför katalogen.

const BAND = '[data-page] [data-role="sectionTitle"]';

test('Gruppera efter i Produktinfo delar katalogen i kapitel — samma val som i Layout', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  const select = page.locator('[data-group-by-select]');
  await openContentPopover(page, 'info');
  await expect(select, 'raden står i Produktinfo').toBeVisible({ timeout: 15_000 });
  await expect(select).toHaveValue('');
  const before = await page.locator(BAND).count();

  const first = await select.locator('option').nth(1).getAttribute('value');
  await select.selectOption(first);
  await expect.poll(() => page.locator(BAND).count(), { timeout: 30_000 }).toBeGreaterThan(before);

  // Samma state: Layoutpanelens kryssruta för samma kolumn är ibockad.
  await page.locator('[data-rail-word]').filter({ hasText: /^(Catalog|Katalog)$/i }).click();
  await page.getByRole('button', { name: /^Layout$/i }).first().click();
  // Editorn öppnar på Hela katalogen (kort `insp-root-as-start`): Gruppera efter bor i Produktsidor.
  await page.locator('[data-ladder] [data-rung="page"]').click();
  await page.getByRole('button', { name: /^(Gruppera efter|Group by)$/i }).first().click();
  await expect(page.locator(`[data-groupby-col="${first}"]`)).toBeChecked();

  // Och tillbaka: Ingen tar bort kapitlen. Klicket i inspektorn stängde rutan.
  await openContentPopover(page, 'info');
  await select.selectOption('');
  await expect.poll(() => page.locator(BAND).count(), { timeout: 30_000 }).toBe(before);
});
