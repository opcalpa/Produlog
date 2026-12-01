import { test, expect } from './fixtures';

// Calle 2026-12-01: en butik importerad DIREKT från demot ärvde demots sidor
// och profil. stikkan.com fick Nordbrenns "After dark." med dess omslagsbild,
// och Care of Carl stod ovanpå Majas produkter. Villkoret för att börja rent
// var `previousId` (bara butik → annan butik). Nu börjar varje nytt varumärke
// rent. Varumärket sås genom appens egna moduler, inte en riktig hämtning
// (gästkvoten per IP), som i guest-two-shops.spec.

test('en butik importerad från demot ärver inte demots sidor', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect(page.locator('[data-page]').filter({ hasText: /After dark\./i })).not.toHaveCount(0);

  await page.evaluate(async () => {
    const { beginStoreIngest } = await import('/src/lib/brandIngest.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    await beginStoreIngest({ kind: 'ingestProducts', url: 'https://stikkan.com' });
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'Price', type: 'text' }],
      [{ id: 'r1', cells: ['Flamman', '99 EUR'] }],
    );
    // Som finishImport: importen skriver sidhuvud och varumärke, och det är
    // de skrivningarna som sparade demots sidor och profil i det nya utrymmet.
    const useCatalogPageStore = (await import('/src/store/useCatalogPageStore.js')).default;
    const useProfileStore = (await import('/src/store/useProfileStore.js')).default;
    useCatalogPageStore.getState().setDocumentStyle({ showHeader: true, headerContent: 'stikkan.com' });
    useProfileStore.getState().setField('websiteUrl', 'https://stikkan.com');
  });

  await page.goto('/demo/catalog');
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('[data-page]').filter({ hasText: 'Flamman' })).not.toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('[data-page]').filter({ hasText: /After dark\./i })).toHaveCount(0);
  await expect(page.locator('[data-page] img[src*="demo-assets/nordbrenn"]')).toHaveCount(0);

  // Demot ligger kvar orört i sitt eget utrymme.
  await page.getByRole('combobox', { name: /Demo brand|Demo-brand/ }).selectOption('nordbrenn');
  await expect(page.locator('[data-page]').filter({ hasText: /After dark\./i })).not.toHaveCount(0, { timeout: 45_000 });
});
