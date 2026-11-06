import { test, expect } from './fixtures';

// Kort `tbl-meta-font-not-read` (2026-11-06). Calle bytte font på Meta i
// tabellmallen och ingenting hände: tabellens textceller bar data-role
// productMeta men ritades med bara cellens färg och kant, så inspektorns
// Meta- och Pris-reglage skrev nycklar tabellen aldrig läste (en kontroll som
// ljuger, samma klass som `insp-card-text-lies-in-table`).
//
// Testet går via __preview-fixturen och storen, inte via panelerna: det som
// prövas är renderaren. Att inspektorn skriver `metaFontFamily` prövas redan
// av inspektorns egna specar.

test('tabellmallen ritar Meta- och Pris-fonten i sina celler', async ({ page }) => {
  await page.goto('/__preview/catalog?seed=nordbrenn&template=tokyo-precision');
  await page.waitForFunction(() => window.__produlog_ready === true, null, { timeout: 60_000 });
  await expect.poll(() => page.locator('[data-page] th[data-role="tableColumnHeader"]').count(), { timeout: 30_000 }).toBeGreaterThan(1);

  // Priset har egen roll i tabellen, precis som i rutnätet och editorial.
  await expect.poll(() => page.locator('[data-page] td[data-role="productPrice"]').count(), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect.poll(() => page.locator('[data-page] td[data-role="productMeta"]').count()).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.__produlogDev.useCatalogPageStore.setState((s) => ({
      documentStyles: { ...s.documentStyles, metaFontFamily: 'Abril Fatface', priceFontFamily: 'Courier Prime' },
    }));
  });

  const fam = (role) => page.locator(`[data-page] td[data-role="${role}"]`).first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
  await expect.poll(() => fam('productMeta')).toContain('Abril Fatface');
  await expect.poll(() => fam('productPrice')).toContain('Courier Prime');
  // Namnet rörs inte av Meta- och Pris-nycklarna.
  const name = await fam('productName');
  expect(name).not.toContain('Abril Fatface');
  expect(name).not.toContain('Courier Prime');
});
