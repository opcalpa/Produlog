import { test, expect } from './fixtures';

test('landing page renders for signed-out visitors', async ({ page }) => {
  await page.goto('/');
  // Rubriken säger vilken sorts sak Produlog är (kort `landing-says-what-it-is`,
  // 2026-11-16): "A product catalog for every customer." Bilden bredvid är en
  // riktig katalog, inte en chatt.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('for every customer.', { timeout: 20_000 });
  await expect(page.locator('[data-hero-catalog] img').first()).toBeVisible();
});

test('första skärmen: högst fem handlingar och katalogen syns före scroll (dator och telefon)', async ({ browser }) => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('[data-hero-catalog]')).toBeVisible({ timeout: 20_000 });
    const m = await page.evaluate(() => {
      const vh = innerHeight;
      const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      const above = (el) => el.getBoundingClientRect().top < vh;
      // Katalogens egna flikar räknas inte: de är bilden, inte en väg vidare.
      const clicks = [...document.querySelectorAll('a,button,input')].filter((el) => vis(el) && above(el) && !el.closest('[data-hero-catalog]'));
      return { clicks: clicks.length, catalogTop: document.querySelector('[data-hero-catalog]').getBoundingClientRect().top, vh, overflowX: document.documentElement.scrollWidth > innerWidth };
    });
    // logga · Logga in · fältet · Bygg min katalog · se ett exempel
    expect(m.clicks, `${w}px`).toBeLessThanOrEqual(5);
    expect(m.catalogTop, `${w}px`).toBeLessThan(m.vh);
    expect(m.overflowX).toBe(false);
    await ctx.close();
  }
});
