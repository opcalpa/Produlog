import { test, expect } from './fixtures';

// Kort `column-group-collapse-hides-all` (Calle 2026-11-23): "när jag döljer
// gruppen döljs bara kolumnerna till höger om den första, men alla ska ju
// döljas." Fällningen byggdes för språk (originalet stod kvar). Nu fälls hela
// gruppen ihop till EN smal ‹›-markör under rubriken, som i Sheets, och ett
// klick på rubriken ger tillbaka alla kolumner i samma ordning.

const NAMES = ['Category', 'Fabric', 'Color'];

function header(page, name) {
  return page.locator('thead th:not([colspan])').filter({ has: page.getByText(name, { exact: true }) });
}

test('en ihopfälld grupp döljer ALLA sina kolumner och kommer tillbaka hel', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);

  // Markera Category…Color (klick + shift-klick), gruppera via högerklick.
  await header(page, 'Category').getByText('Category', { exact: true }).click();
  await header(page, 'Color').getByText('Color', { exact: true }).click({ modifiers: ['Shift'] });
  await header(page, 'Category').getByText('Category', { exact: true }).click({ button: 'right' });
  await page.getByText(/Group 2 selected under|Gruppera 2 markerade/).click();

  // Rubriken hittas som användaren ser den (första raden i thead, texten
  // Category), inte via data-attributet: då faller A/B-körningen utan fixen på
  // BETEENDET och inte på en lokator som saknas.
  const tab = page.locator('thead tr').first().locator('th', { hasText: 'Category' });
  await expect(tab).toBeVisible();
  for (const n of NAMES) await expect(header(page, n)).toHaveCount(1);

  // Fäll ihop: ALLA tre borta, även första kolumnen.
  await tab.click();
  for (const n of NAMES) await expect(header(page, n)).toHaveCount(0);
  // Kolumnerna runt gruppen står kvar.
  await expect(header(page, 'SKU')).toHaveCount(1);

  // Fäll ut: ihopfälld visar rubriken bara ▸ (namnet ryms inte i den smala
  // remsan), så klicka på den via sin title.
  await page.locator('thead tr').first().locator('th[title*="Category"]').click();
  const order = await page.locator('thead th').allInnerTexts();
  const pos = NAMES.map((n) => order.findIndex((t) => t.includes(n)));
  expect(pos.every((p) => p >= 0)).toBe(true);
  expect(pos).toEqual([...pos].sort((a, b) => a - b));
});
