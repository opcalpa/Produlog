import { test, expect } from './fixtures';

// Kort custom-last-step-two-outcomes (Calle 2026-11-18): studions sista steg är EN knapp,
// "Skapa förslag till <kund>". Den sparar skissen som custom-produkt och öppnar Katalog i
// upplägget Uppslaget, filtrerad på kolumnen Custom = kunden. I demot finns en katalog, så
// formen och filtret läggs på den.

async function customerField(page) {
  const sec = page.locator('[data-custom-section="logo"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  return page.locator('[data-custom-customer] input');
}

test('Skapa förslag sparar skissen och öppnar kundens förslag i Katalog', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ }
  });
  await page.goto('/demo/custom?example=apron&via=landing');
  await expect.poll(() => page.url(), { timeout: 20_000 }).toMatch(/via=landing$/);
  // Förklädet är laddat (receptet har fotot).
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
    .filter((k) => k.includes('pl-custom-studio-v1'))
    .some((k) => (localStorage.getItem(k) || '').includes('apron-base'))), { timeout: 20_000 }).toBe(true);

  const name = await customerField(page);
  await name.fill('Hotell Strand');

  const sec = page.locator('[data-custom-section="save"]');
  if ((await sec.getAttribute('data-open')) === 'false') await sec.locator('button').first().click();
  const btn = page.locator('[data-custom-proposal]');
  await expect(btn).toHaveText(/Hotell Strand/);
  await btn.click();

  await expect(page).toHaveURL(/\/demo\/catalog$/, { timeout: 30_000 });
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);

  // Katalogen står i Uppslaget och visar bara kundens skiss.
  const ds = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((key) => /catalog/i.test(key) && (localStorage.getItem(key) || '').includes('"dispositionId":"spread"'));
    return k ? JSON.parse(localStorage.getItem(k)).documentStyles : null;
  });
  expect(ds, 'förslagets form ligger i katalogens dokument').not.toBeNull();
  expect(ds.layout).toBe('editorial');
  const filters = Object.values(ds.productFilter?.categories || {});
  expect(filters).toContainEqual(['Hotell Strand']);
});
