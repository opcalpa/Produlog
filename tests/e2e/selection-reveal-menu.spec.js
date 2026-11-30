import { test, expect } from './fixtures';
import { openContentPopover } from './contentPopover';

// Klick i katalogen → Produktinfo pekar ut VAR saken styrs (kort
// `selection-reveals-left-menu-row`, Calle 2026-08-26).
//
// Sedan 2026-11-30 (kort insp-root-content, svar (a)) öppnar en markering
// INGENTING: inspektorn visar det markerade, och Produktinfo är en knapp i
// raden ovanför katalogen. Öppnar man den är markeringens fält utpekat.
//   1. En markering öppnar ingen ruta.
//   2. Öppnar man Produktinfo är raden som hör till det markerade utpekad.
//   3. Ett sidobjekt (omslag, fri text) pekar inte ut någon rad.

const CARD = '[data-page] [data-role="productCard"]';
const HIGHLIGHT = '[data-highlighted="true"]';

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });
}

test('klick på ett produktnamn: ingen ruta öppnas, men Produktinfo pekar ut namnkolumnen', async ({ page }) => {
  await openCatalog(page);

  const name = page.locator(`${CARD} [data-role="productName"]`).first();
  await name.scrollIntoViewIfNeeded();
  await name.click();
  await expect(page.locator('[data-content-popover]'), 'markeringen öppnar ingen ruta').toHaveCount(0);

  await openContentPopover(page, 'info');
  const row = page.locator(`[data-content-popover="info"] ${HIGHLIGHT}`).first();
  await expect(row, 'raden som styr det markerade ska pekas ut').toBeVisible({ timeout: 10_000 });
  const label = (await row.textContent()).trim();
  expect(label.length, 'markerad rad ska ha ett kolumnnamn').toBeGreaterThan(0);
});

test('ett sidobjekt pekar inte ut någon rad', async ({ page }) => {
  await openCatalog(page);

  await page.locator(`${CARD} [data-role="productName"]`).first().click();
  const cover = page.locator('[data-page][data-special-page-id="page_front"]').first();
  await cover.scrollIntoViewIfNeeded();
  await cover.click({ position: { x: 40, y: 40 } });

  await openContentPopover(page, 'info');
  await expect.poll(() => page.locator(`[data-content-popover="info"] ${HIGHLIGHT}`).count(), { timeout: 10_000 }).toBe(0);
});
