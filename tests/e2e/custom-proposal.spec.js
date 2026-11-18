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

  // Sidan Förslag står först: ifylld rubrik, kundens skiss, och exempeltext märkt i editorn.
  // [data-page] = the page on the canvas (the rail's thumbnail draws the page too, without rows).
  const sheet = page.locator('[data-page] [data-proposal-page]').first();
  await expect(sheet).toBeVisible({ timeout: 45_000 });
  await expect(sheet.locator('[data-proposal-field="title"]')).toContainText('Hanna Apron × Hotell Strand');
  await expect(sheet.locator('[data-proposal-field="to"]')).toContainText('Hotell Strand');
  await expect(sheet.locator('[data-proposal-example]')).toHaveCount(3);
  await expect.poll(() => sheet.locator('[data-proposal-image]').evaluate((i) => i.complete && i.naturalWidth), { timeout: 20_000 }).toBeGreaterThan(0);
  // Kundens märke, ur den sparade kunden (sparas av knappen, inte efter fältets paus).
  await expect(sheet.locator('[data-proposal-mark]')).toHaveCount(1);

  // Hos kunden (samma sida utan redigering, som PDF:en ritas) följer exempeltext aldrig med.
  await page.goto('/demo/catalog?bare=1');
  const bare = page.locator('[data-page] [data-proposal-page]').first();
  await expect(bare).toBeVisible({ timeout: 45_000 });
  await expect(bare.locator('[data-proposal-field="title"]')).toContainText('Hanna Apron × Hotell Strand');
  await expect(bare.locator('[data-proposal-example]')).toHaveCount(0);
  await expect(bare.locator('[data-proposal-field="message"]')).toHaveCount(0);
});
