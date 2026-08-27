import { test, expect } from '@playwright/test';

// /embed/* renderas i en iframe på carlpalmquist.com. Varje besök på PORTFÖLJEN
// skulle annars räknas som ett besök på getprodulog.com — och det är den siffran
// Calle visar i intervjuer. Mätverktygen måste därför tiga i ramen.
//
// 🔑 TVÅ verktyg, TVÅ grindar. PostHog satt bakom ett villkor i index.html, men
// Google-taggen låg som en statisk <script src> UTANFÖR det villkoret. Mätt live
// 2026-08-27: /embed/kaisa sköt två träffar till region1.google-analytics.com
// (`page_view` + `scroll`, `dl=…/embed/kaisa`). Samtyckesläget gör dem cookielösa,
// inte osynliga — GA4 räknar dem ändå. Att bara grinda PostHog hade alltså sett
// löst ut och inte varit det.
//
// Vakten mäter frånvaro i ramen (kräver inget tredjepartsnät) och närvaro på en
// vanlig sida via DOM:en, så en överivrig grind som dödar GA överallt fångas här.

test('ramen skickar ingenting till Google Analytics', async ({ page }) => {
  const hits = [];
  page.on('request', (r) => {
    if (/googletagmanager|g\/collect/.test(r.url())) hits.push(r.url());
  });
  await page.goto('/embed/kaisa?lang=en', { waitUntil: 'load' });
  await page.waitForTimeout(4000);

  expect(await page.evaluate(() => window.__plEmbed), 'ramen ska känna igen sig själv').toBe(true);
  expect(hits, 'ingen GA-träff får lämna ramen').toHaveLength(0);
  expect(
    await page.evaluate(() => document.querySelectorAll('script[src*="googletagmanager"]').length),
    'gtag-taggen ska inte ens injiceras',
  ).toBe(0);
});

test('en vanlig sida mäts som förut — grinden får inte döda GA överallt', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(2000);

  expect(await page.evaluate(() => window.__plEmbed), 'landningssidan är ingen ram').toBe(false);
  // DOM, inte nätverk: att taggen INJICERAS är vårt ansvar; att Google svarar är det inte.
  expect(
    await page.evaluate(() => document.querySelectorAll('script[src*="googletagmanager"]').length),
    'gtag-taggen ska fortfarande injiceras utanför ramen',
  ).toBeGreaterThan(0);
});
