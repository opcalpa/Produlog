import { test, expect } from './fixtures';

// Kort brand-fetch-preview-and-template-fonts, Läge 2026-12-07 (UX-rond): typsnitt följde
// varumärket men färger gjorde det inte, och tre knappar gjorde nästan samma sak.

const docStyle = (page, key) => page.evaluate(async (k) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useCatalogPageStore.js'));
  return (await import(url)).default.getState().documentStyles?.[k] ?? null;
}, key);

test('katalogen på Varumärkets färger byter accent när varumärkets färg ändras, utan fler klick', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/catalog');
  await expect(page.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });
  // Ett varumärke med färgroller, som efter en butiksimport (demots färger heter Noir, Brass…).
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useProfileStore.js'));
    const ps = (await import(url)).default.getState();
    ps.setBrandColors([{ name: 'Background', hex: '#f4efe6' }, { name: 'Text', hex: '#1d1a16' }, { name: 'Accent', hex: '#b5651d' }]);
    for (const f of ['paper', 'text', 'accent']) ps.claimBrandField(f);
  });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('produlog:inspector-root', { detail: 'brand' })));

  // En växel i stället för tre knappar.
  const brandOpt = page.locator('[data-brand-look-option="brand"]');
  await expect(brandOpt).toBeVisible();
  await expect(page.getByRole('button', { name: /Apply brand colors|Revert to template default/i })).toHaveCount(0);
  await brandOpt.click();
  await expect(brandOpt).toHaveAttribute('aria-checked', 'true');
  const before = await docStyle(page, 'accentColor');

  // Färgerna bor i dörren Färger (kort insp-what-then-how).
  await page.locator('[data-look-door-back]').click();
  await page.locator('[data-look-door="colours"]').click();
  // Varumärkets egna färger ligger under Mer sedan 2026-12-15.
  const more = page.locator('[data-insp-more="colours-more"]');
  if (!(await more.evaluate((d) => d.open))) await more.locator('> summary').click();
  const swatches = page.locator('[data-catalog-root] label').filter({ hasText: /accent/i }).locator('input[type="color"]');
  await swatches.first().fill('#00aa55');
  await expect.poll(() => docStyle(page, 'accentColor')).not.toBe(before);
  // Palettbiblioteket säger att det inte ändrar varumärket.
  await expect(page.locator('[data-palette-library-title]')).toContainText(/does not change your brand|ändrar inte ditt varumärke/);
});
