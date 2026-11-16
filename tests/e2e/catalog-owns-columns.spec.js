import { test, expect } from './fixtures';

// Kort `catalog-owns-its-columns` (Calle 2026-11-16): "man kan spara en viss
// katalog med vissa kolumn- och produktval". Priset följer valet: samma
// produkter med "Pris SEK" och "Pris EUR", och katalogens kolumnval avgör
// vilket pris korten visar. Valet sparas i katalogens dokument som ID:n.

test('katalogens kolumnval styr priset på korten och sparas i katalogen', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: /Demo brand|Demovarumärke|Demo-brand/ })).toHaveValue('maja', { timeout: 20_000 });
  await page.evaluate(async () => {
    const t = (await import('/src/store/useTableStore.js')).default.getState();
    t.importData(
      [
        { id: 'c-name', name: 'Produktnamn', type: 'text' },
        { id: 'c-sek', name: 'Pris SEK', type: 'price', currency: 'kr' },
        { id: 'c-eur', name: 'Pris EUR', type: 'price', currency: '€' },
      ],
      [{ id: 'r1', cells: ['Linnelakan', '1495', '129'] }],
    );
  });
  await page.goto('/demo/catalog');
  const card = page.locator('[data-page] [data-role="productCard"]').filter({ hasText: 'Linnelakan' }).first();
  await expect(card).toBeVisible({ timeout: 30_000 });

  const setIds = (ids) => page.evaluate(async (ids) => {
    const p = (await import('/src/store/useCatalogPageStore.js')).default;
    p.getState().setDocumentStyle({ selectedColumnIds: ids });
  }, ids);

  await setIds(['c-name', 'c-eur']);
  await expect(card).toContainText('129');
  await expect(card).not.toContainText('1495');

  await setIds(['c-name', 'c-sek']);
  await expect(card).toContainText(/1\s?495/);
  await expect(card).not.toContainText('129');

  // Valet ligger i katalogens dokument (det som delas och blir PDF).
  const saved = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /catalog-pages/.test(k));
    return JSON.parse(localStorage.getItem(key) || '{}')?.documentStyles?.selectedColumnIds;
  });
  expect(saved).toEqual(['c-name', 'c-sek']);
});
