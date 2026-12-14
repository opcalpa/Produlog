import { test, expect } from './fixtures';

// Kort undo-covers-text-and-brand (UX-rond 2026-12-07): efter ett färgbyte i Varumärke var
// Ångra grå, och en titel skriven i panelen tappade ett tecken per tryck på Ångra.

async function appModule(page, name) {
  // I dev är import('/src/…') en annan modulinstans än appens: ta appens URL.
  return page.evaluate(async (n) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes(n)) || n;
    const m = await import(url);
    return Boolean(m.default);
  }, name);
}

async function profileColor(page) {
  return page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useProfileStore.js'));
    const m = await import(url);
    return m.default.getState().brandColors?.[0]?.hex;
  });
}

test('en färg ändrad i Varumärke går att ångra från katalogen, i ett steg', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  expect(await appModule(page, '/src/store/useProfileDrawer.js')).toBe(true);
  const before = await profileColor(page);

  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useProfileDrawer.js'));
    (await import(url)).default.getState().openProfile();
  });
  const swatch = page.locator('[data-profile-brand] input[type="color"]').first();
  await swatch.fill('#123456');
  await swatch.fill('#123457');
  await expect.poll(() => profileColor(page)).toBe('#123457');
  await page.keyboard.press('Escape');

  const undo = page.locator('button[title="Undo (Ctrl+Z)"]').first();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect.poll(() => profileColor(page)).toBe(before);
});

// Kontrollkörningen 2026-12-08 (punkt 8): ett typsnittsbyte i menyns Varumärke lämnade
// Ångra grå. Menyns dörr tar nu en ögonblicksbild; fet rubrik går genom samma dörr.
test('en ändring i menyns Varumärke (fet rubrik) går att ångra', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo/catalog');
  await page.getByText(/Open Maja|Öppna Maja/i).first().click();
  await expect(page.locator('[data-catalog-root]')).toBeVisible({ timeout: 30_000 });
  const bold = () => page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes('/src/store/useCatalogPageStore.js'));
    return !!(await import(url)).default.getState().documentStyles.headerBold;
  });
  // Fet rubrik bor i dörren Typsnitt (kort insp-what-then-how).
  await page.locator('[data-look-door="type"]').click();
  const section = page.locator('[data-look-door-open="type"]');
  const before = await bold();
  await section.getByTitle(/Bold heading|Fet rubrik/).click();
  await expect.poll(bold).toBe(!before);
  const undo = page.locator('button[title="Undo (Ctrl+Z)"], button[title="Ångra (Ctrl+Z)"]').first();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect.poll(bold).toBe(before);
});
