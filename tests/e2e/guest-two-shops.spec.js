import { test, expect } from './fixtures';

// Kort `adopt-one-brand-per-shop` (Calle 2026-11-01): en ANNAN butik blir ett
// eget varumärke bredvid den förra, och de två delar ingenting. Före det
// ersatte Galo Goatlane i samma utrymme och ärvde sidhuvudet "goatlane.com".
//
// Som guest-own-brand.spec: varumärkena sås genom appens egna moduler i
// stället för riktiga URL-inläsningar (gästkvoten per IP). Testet prövar
// UTRYMMENA och VÄLJAREN, inte hämtningen.

async function seedShop(page, host, product) {
  return page.evaluate(async ({ h, p }) => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    const useCatalogPageStore = (await import('/src/store/useCatalogPageStore.js')).default;
    const entry = startOwnStoreBrand(h);
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'Price', type: 'text' }],
      [{ id: 'r1', cells: [p, '100 SEK'] }],
    );
    useCatalogPageStore.getState().setDocumentStyle({ showHeader: true, headerContent: h });
    return entry;
  }, { h: host, p: product });
}

test('två butiker blir två varumärken som inte läcker in i varandra', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);

  const goat = await seedShop(page, 'goatlane.com', 'Goatlane Classic');
  const galo = await seedShop(page, 'watchesgalo.com', 'Galo Ocean Steel');
  expect(galo.id).not.toBe(goat.id);
  expect(galo.previousId).toBe(goat.id);

  const disk = await page.evaluate(({ g, w }) => ({
    goatTable: localStorage.getItem(`ws-${g}-produlog-data`) || '',
    galoTable: localStorage.getItem(`ws-${w}-produlog-data`) || '',
  }), { g: goat.id, w: galo.id });
  expect(disk.goatTable).toContain('Goatlane Classic');
  expect(disk.goatTable).not.toContain('Galo Ocean Steel');
  expect(disk.galoTable).toContain('Galo Ocean Steel');

  // Väljaren visar båda, och Galo är vald.
  await page.goto('/demo/catalog');
  const picker = page.getByRole('combobox', { name: /Demo brand|Demo-brand/ });
  await expect(picker).toBeVisible({ timeout: 30_000 });
  await expect(picker).toHaveValue(galo.id);
  await expect(picker.locator('option', { hasText: 'goatlane.com' })).toHaveCount(1);
  await expect(picker.locator('option', { hasText: 'watchesgalo.com' })).toHaveCount(1);
  await expect(page.locator('[data-master-header]').first()).toContainText('watchesgalo.com', { timeout: 30_000 });

  // Byt till Goatlane: dess egen katalog och dess eget sidhuvud.
  await picker.selectOption(goat.id);
  await expect(page.getByRole('combobox', { name: /Demo brand|Demo-brand/ })).toHaveValue(goat.id, { timeout: 30_000 });
  await expect(page.locator('[data-master-header]').first()).toContainText('goatlane.com', { timeout: 30_000 });
  await expect(page.locator('[data-page]').first()).not.toContainText('Galo Ocean Steel');
});
