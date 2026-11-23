import { test, expect } from './fixtures';

// Kort `column-group-collapse-hides-all` (Calle 2026-11-23): "när jag döljer
// gruppen döljs bara kolumnerna till höger om den första, men alla ska ju
// döljas." Fällningen byggdes för språk (originalet stod kvar). Nu fälls hela
// gruppen ihop till EN smal ‹›-markör under rubriken, som i Sheets, och ett
// klick på rubriken ger tillbaka alla kolumner i samma ordning.

const NAMES = ['Category', 'Fabric', 'Color'];

async function openAndGroup(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await expect.poll(() => page.locator('td').count(), { timeout: 30_000 }).toBeGreaterThan(10);
  await header(page, 'Category').getByText('Category', { exact: true }).click();
  await header(page, 'Color').getByText('Color', { exact: true }).click({ modifiers: ['Shift'] });
  await header(page, 'Category').getByText('Category', { exact: true }).click({ button: 'right' });
  await page.getByText(/Group 2 selected under|Gruppera 2 markerade/).click();
  await expect(page.locator('[data-column-group="Category"]')).toBeVisible();
}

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

  // Fäll ihop med pilen (klick på namnet markerar gruppen sedan
  // column-group-tab-own-name): ALLA tre borta, även första kolumnen.
  await tab.locator('[data-group-toggle]').click();
  for (const n of NAMES) await expect(header(page, n)).toHaveCount(0);
  // Kolumnerna runt gruppen står kvar.
  await expect(header(page, 'SKU')).toHaveCount(1);

  // Fäll ut: ihopfälld visar rubriken bara ▸ (namnet ryms inte i remsan).
  await page.locator('[data-column-group="Category"] [data-group-toggle]').click();
  const order = await page.locator('thead th').allInnerTexts();
  const pos = NAMES.map((n) => order.findIndex((t) => t.includes(n)));
  expect(pos.every((p) => p >= 0)).toBe(true);
  expect(pos).toEqual([...pos].sort((a, b) => a - b));
});

// Kort `column-group-tab-own-name` (Calle 2026-11-23): "hur ska jag byta namn
// på dessa parent-kolumner? Så fort jag klickar på den göms den ju bara."
test('gruppen får ett eget namn (dubbelklick) och en egen färg (högerklick), kolumnerna behåller sina', async ({ page }) => {
  await openAndGroup(page);
  const tab = page.locator('[data-column-group="Category"]');

  // Dubbelklick DIREKT, utan klick före: ett enkelklick som knuffade
  // layouten fick andra klicket att missa namnet (mätt i Chrome).
  await tab.locator('[data-group-name]').dblclick();
  await expect(page.locator('[data-group-name-input]')).toBeVisible();
  await page.keyboard.press('Escape');
  // Ett klick på namnet fäller INTE ihop gruppen.
  await tab.locator('[data-group-name]').click();
  for (const n of NAMES) await expect(header(page, n)).toHaveCount(1);

  // Dubbelklick → skriv → Enter.
  await tab.locator('[data-group-name]').dblclick();
  const input = page.locator('[data-group-name-input]');
  await expect(input).toBeVisible();
  await input.fill('Details');
  await input.press('Enter');
  const renamed = page.locator('[data-column-group="Details"]');
  await expect(renamed).toBeVisible();
  // Kolumnen heter fortfarande Category: datafältet bytte inte namn.
  await expect(header(page, 'Category')).toHaveCount(1);

  // Högerklick → färg.
  await renamed.click({ button: 'right' });
  const menu = page.locator('[data-group-menu]');
  await expect(menu).toBeVisible();
  await menu.locator('button[title="#9ec9a8"]').click();
  await expect(menu).toHaveCount(0);
  const border = await renamed.locator('div').first().evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(border).toBe('rgb(158, 201, 168)');

  // Sparat där det ska: på föräldern, skilt från kolumnens namn. (Omladdning
  // går inte att pröva i Maja-demot: exempelvarumärket läses in rent vid varje
  // sidladdning, för alla ändringar, inte bara gruppens.)
  const parent = await page.evaluate(async () => {
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    const h = useTableStore.getState().headers.find((x) => x.name === 'Category');
    return { name: h?.name, groupName: h?.groupName, groupColor: h?.groupColor };
  });
  expect(parent).toEqual({ name: 'Category', groupName: 'Details', groupColor: '#9ec9a8' });
});
