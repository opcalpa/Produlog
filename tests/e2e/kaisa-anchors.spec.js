import { test, expect } from './fixtures';
import { TOUR_TARGETS } from '../../src/components/layout/tourTargets.js';

// Grinden för kort `kaisa-knowledge-from-registry`: Kaisa pekar bara på
// ställen ur registret (tourTargets.js). Varje ställe som alltid ska finnas på
// sin sida måste finnas där som [data-tour] — annars pekar hon ut en kontroll
// som flyttats eller döpts om, och ringen hamnar ingenstans. Ställen med
// `needs` finns bara i ett visst läge (en öppen sektion, en sparad skiss) och
// kontrolleras i enhetstestet (att ankaret står i koden) i stället.

const FAKE_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1638" height="2048"><rect width="1638" height="2048" fill="#f7f7f7"/><rect x="240" y="780" width="1160" height="360" fill="#ececec"/></svg>`;

const onPage = (surface, alsoNeeds = []) => Object.entries(TOUR_TARGETS)
  .filter(([, t]) => t.surface === surface && t.anchor !== false && (!t.needs || alsoNeeds.includes(t.needs)))
  .map(([id]) => id);

async function expectAnchors(page, ids) {
  for (const id of ids) {
    // Ställen i huvudmenyn finns bara när den är öppen; Kaisa öppnar den själv
    // via registrets `prep` innan hon pekar, så testet gör samma sak.
    const ev = TOUR_TARGETS[id]?.prep?.event;
    if (ev) await page.evaluate((name) => window.dispatchEvent(new CustomEvent(name)), ev);
    await expect(page.locator(`[data-tour="${id}"]`).first(), `ankaret ${id} saknas på sidan`).toBeAttached({ timeout: 20_000 });
  }
}

test('varje ställe Kaisa kan peka på i Majas demo finns på sin sida', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });

  // Överallt: flikarna och bildikonen.
  await expectAnchors(page, [...onPage('current'), ...onPage('data')]);

  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(0);
  await expectAnchors(page, onPage('catalog'));

  await page.goto('/demo/images');
  await expectAnchors(page, onPage('images'));

  await page.goto('/demo/profile');
  await expectAnchors(page, onPage('brand'));
});

test('varje ställe i studion finns när en produktbild är laddad', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.route(/cdn\.shopify\.com\/.*TheTourClassicwhite/, (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: FAKE_PHOTO,
  }));
  await page.goto('/demo/custom');
  await expect.poll(() => page.locator('[data-custom-canvas]').evaluate((c) => c.width), { timeout: 20_000 }).toBe(1638);
  await expectAnchors(page, onPage('studio', ['a product photo']));
});
