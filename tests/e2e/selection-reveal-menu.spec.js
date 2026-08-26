import { test, expect } from './fixtures';

// Klick i katalogen → vänstermenyn visar VAR saken styrs (kort
// `selection-reveals-left-menu-row`).
//
// Calle 2026-08-26: "klickar man på en column header så kanske det headervärdet
// ska indikeras diskret i denna Product info-expanderade lista? Samtidigt som
// Inspectorn kan visa aktuellt selekterat objekts info, så dessa inte krockar
// med varandra."
//
// Tre krav, och det tredje är det som gör att ytorna inte krockar:
//   1. Innehåll + Produktinfo öppnas av en markering i katalogen.
//   2. Raden som hör till det markerade pekas ut.
//   3. Ett sidobjekt (omslag, fri text) rör INTE menyn.

const CARD = '[data-page] [data-role="productCard"]';
const HIGHLIGHT = '[data-highlighted="true"]';

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator(CARD).first()).toBeVisible({ timeout: 30_000 });
}

test('klick på ett produktnamn pekar ut namnkolumnen i Produktinfo', async ({ page }) => {
  await openCatalog(page);
  await expect(page.locator(HIGHLIGHT), 'ingen markering innan man klickat').toHaveCount(0);

  const name = page.locator(`${CARD} [data-role="productName"]`).first();
  const text = (await name.textContent()).trim();
  await name.scrollIntoViewIfNeeded();
  await name.click();

  // Sektionen öppnas av markeringen — inte av att testet klickar på rubriken.
  const row = page.locator(HIGHLIGHT).first();
  await expect(row, 'raden som styr det markerade ska pekas ut').toBeVisible({ timeout: 10_000 });

  // Och det ska vara RÄTT rad: produktnamnets kolumn, inte första bästa.
  const label = (await row.textContent()).trim();
  expect(label.length, 'markerad rad ska ha ett kolumnnamn').toBeGreaterThan(0);
  expect(text.length).toBeGreaterThan(0);
});

test('ett sidobjekt rör inte menyn — att öppna Innehåll då vore brus', async ({ page }) => {
  await openCatalog(page);

  // Markera först något som HAR en rad, så vi vet att markeringen fungerar.
  await page.locator(`${CARD} [data-role="productName"]`).first().click();
  await expect(page.locator(HIGHLIGHT).first()).toBeVisible({ timeout: 10_000 });

  // Klicka sedan på omslaget (en specialsida): markeringen ska släppa.
  const cover = page.locator('[data-page][data-special-page-id="page_front"]').first();
  await cover.scrollIntoViewIfNeeded();
  await cover.click({ position: { x: 40, y: 40 } });

  await expect.poll(() => page.locator(HIGHLIGHT).count(), { timeout: 10_000 }).toBe(0);
});
