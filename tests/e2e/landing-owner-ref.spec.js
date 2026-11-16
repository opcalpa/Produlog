import { test, expect } from './fixtures';

// Kortet `share-url-carries-the-brand`, del 2: landningen som möter HANDLAREN
// vars egen butik katalogen är byggd av (`?ref=owner`).
//
// Tre blickar, tre rubriker, EN sida — WOW-grinden: kontexten ERSÄTTER
// hjälterubriken, den lägger inte till en yta.
//   ingen ref  → "A product catalog for every customer." (främlingen, sedan 2026-11-16)
//   ref=share  → "Like that catalog? Make yours." (mottagaren av någon annans)
//   ref=owner  → "That's <Butik>. It's yours to keep." (ägaren själv)

test('ägaren möts av sitt eget butiksnamn, hämtat ur delningslänken', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/?ref=owner&sid=goatlane-x7k2m9q4bn3r');
  await expect(page.locator('h1')).toContainText("That's Goatlane.");
  await expect(page.locator('h1')).toContainText('yours to keep');
});

test('utan butiksnamn i länken faller den tillbaka på "your shop" — aldrig en tom mening', async ({ page }) => {
  await page.goto('/?ref=owner');
  await expect(page.locator('h1')).toContainText("That's your shop.");
});

test('de två andra blickarna är oförändrade', async ({ page }) => {
  await page.goto('/?ref=share&sid=abc123');
  await expect(page.locator('h1')).toContainText('Like that catalog?');
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('for every customer.');
});

test('sid saneras — en URL vem som helst kan skriva får inte injicera text', async ({ page }) => {
  // Bara [a-z0-9-] överlever, och bara fram till första bindestrecket.
  await page.goto('/?ref=owner&sid=%3Cimg%20src%3Dx%3E-abc');
  const h1 = await page.locator('h1').innerText();
  expect(h1).not.toContain('<');
  expect(h1).not.toContain('img');
});
