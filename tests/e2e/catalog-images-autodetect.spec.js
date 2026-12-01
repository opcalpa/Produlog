import { test, expect } from './fixtures';

// Kort catalog-images-autodetect-latch (Calle 2026-12-01: "varför ser jag inte
// några produktbilder i katalogerna?!"). Kopplingen mellan produkterna och
// bildmappen gjordes EN gång per besök. Nollade sedan något pekaren (en
// butiksimport, demots seed, guiden) visade katalogen bokstavsringar trots ett
// fullt bibliotek. Nu kopplas den om så fort pekaren är tom.

const IMGS = '[data-page] [data-role="productCard"] img';

async function prefs(page, patch) {
  return page.evaluate(async (p) => {
    const mod = await import('/src/store/useUiPrefsStore.js');
    if (p) mod.default.setState(p);
    return mod.default.getState().catalogProductImageType;
  }, patch);
}

test('en nollad bildmapps-pekare kopplas om medan katalogen är öppen', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(IMGS).count(), { timeout: 45_000 }).toBeGreaterThan(0);

  await prefs(page, { catalogProductImageType: null, catalogCategoryImageType: null });
  await expect.poll(() => prefs(page), { timeout: 10_000 }).not.toBeNull();
  await expect.poll(() => page.locator(IMGS).count(), { timeout: 10_000 }).toBeGreaterThan(0);

  // Ett eget val att tömma ([]) är hennes och skrivs inte över.
  await prefs(page, { catalogProductImageType: [] });
  await page.waitForTimeout(800);
  expect(await prefs(page)).toEqual([]);
});
