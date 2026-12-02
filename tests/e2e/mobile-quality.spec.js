import { test, expect } from './fixtures';

// Calles mobilbilder (2026-11-07 + 12-01, Brave iOS): mallarket gick inte att
// stänga, Ordna-menyn hängde utanför skärmen, tabellens verktygsrad låg ovanpå
// sig själv, och en dold låda kastade en grå skugga längs högerkanten.

test.use({ viewport: { width: 390, height: 627 }, isMobile: true, hasTouch: true });

async function fresh(page) {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* blocked */ } });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Nordbrenn/ }).first().click();
  await expect(page.locator('[data-tbl-toolbar]')).toBeVisible({ timeout: 30_000 });
}

test('arket Anpassa: stäng-knappen syns även när listan är scrollad till botten', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await page.locator('[data-mobile-adjust-open]').click({ timeout: 30_000 });
  const close = page.locator('[data-sheet-close]');
  await expect(close).toBeVisible();
  await page.mouse.wheel(0, 5000);
  const box = await close.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  await close.click();
  await expect(close).toHaveCount(0);
});

test('ingen tom remsa under Dela-raden, och den stängda lådan kastar ingen skugga', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await expect(page.getByRole('button', { name: /Dela|Share/ }).last()).toBeVisible({ timeout: 20_000 });
  const gap = await page.evaluate(() => {
    const bar = [...document.querySelectorAll('button')].filter((b) => /Dela|Share/.test(b.textContent)).pop().parentElement;
    return innerHeight - bar.getBoundingClientRect().bottom;
  });
  expect(gap).toBeLessThan(2);
  const drawer = await page.locator('[data-profile-drawer]').evaluate((el) => getComputedStyle(el).visibility);
  expect(drawer).toBe('hidden');
});

test('tabellens verktygsrad: inget ligger ovanpå något annat, och Ordna-menyn ryms på skärmen', async ({ page }) => {
  await fresh(page);
  const bar = page.locator('[data-tbl-toolbar]');
  await expect(bar).toBeVisible({ timeout: 20_000 });
  const overlaps = await bar.evaluate((el) => {
    const kids = [...el.querySelectorAll(':scope > [data-tbl-sel-slot] > *, :scope > button, :scope > div')]
      .map((k) => k.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2);
    let n = 0;
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i], b = kids[j];
      const contains = (p, c) => p.left <= c.left && p.right >= c.right && p.top <= c.top && p.bottom >= c.bottom;
      if (contains(a, b) || contains(b, a)) continue;
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n++;
    }
    return n;
  });
  expect(overlaps).toBe(0);
  await page.locator('[data-tbl-toolbar] button').filter({ hasText: /^(Ordna|Organize)/i }).click();
  const menu = page.locator('.pl-grid-menu').last();
  await expect(menu).toBeVisible();
  const r = await menu.boundingBox();
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.x + r.width).toBeLessThanOrEqual(390);
});

// Arket Anpassa (kort mobile-quality-2026-12, dom 2 dec): telefonen väljer för
// hela katalogen, och valen skrivs till samma ställen som datorns meny.
test('arket Anpassa: urval, layout och uppgifter ändrar katalogen och syns i räknaren', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await page.locator('[data-mobile-adjust-open]').click({ timeout: 30_000 });
  const count = page.locator('[data-adjust-count]');
  await expect(count).toHaveText(/8 (av|of) 8/);
  await page.locator('[data-adjust-chip="Outdoor"]').click();
  await expect(count).toHaveText(/6 (av|of) 8/);
  await page.locator('[data-adjust-layout="table"]').click();
  await expect(page.locator('[data-adjust-layout="table"]')).toHaveAttribute('aria-pressed', 'true');
  const material = page.locator('[data-adjust-field="Material"]');
  await material.click();
  await expect(material).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^(Visa alla|Show all)$/ }).click();
  await expect(count).toHaveText(/8 (av|of) 8/);
  // Hitta en produkt: arket stängs och sidan med produkten visas.
  await page.locator('[data-mobile-adjust] input').fill('glöd');
  await page.locator('[data-mobile-adjust] button', { hasText: 'Glöd Table Lamp' }).click();
  await expect(page.locator('[data-mobile-adjust]')).toHaveCount(0);
  await expect(page.locator('[data-jump-hit]')).toBeInViewport();
});
