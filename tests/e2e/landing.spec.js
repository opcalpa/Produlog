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

// Kort `landing-one-purpose-three-sections` (2026-11-17): hjälten, exemplen,
// avslutet. Allt annat flyttade till Funktioner och Kontakt, nåbart från sidfoten.
test('startsidan har tre sektioner och resten nås från sidfoten', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/');
  await expect(page.locator('[data-landing-examples]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.pl-root > section')).toHaveCount(3);
  await expect(page.locator('[data-example]')).toHaveCount(3);
  const footer = page.locator('[data-landing-footer]');
  for (const href of ['/features', '/pricing', '/contact', '/privacy-policy', '/tos']) {
    await expect(footer.locator(`a[href="${href}"]`)).toHaveCount(1);
  }
  await footer.locator('a[href="/features"]').click();
  await expect(page).toHaveURL(/\/features$/);
  // Det som flyttade finns kvar, oförändrat.
  await expect(page.locator('#how')).toBeAttached();
  await expect(page.locator('#features')).toBeAttached();
  await expect(page.locator('#live')).toBeAttached();
  await expect(page.locator('#kaisa')).toBeAttached();
});

test('gamla ankare leder till sidorna sektionerna flyttat till', async ({ page }) => {
  await page.goto('/#how');
  await expect(page).toHaveURL(/\/features#how$/, { timeout: 20_000 });
  await page.goto('/#contact');
  await expect(page).toHaveURL(/\/contact$/, { timeout: 20_000 });
  await expect(page.locator('#contact form')).toBeVisible();
});

test('avslutets fält leder till samma dörr som hjältens', async ({ page }) => {
  await page.goto('/');
  const field = page.locator('[data-hero-shop-url="end-shop-url"]');
  await field.scrollIntoViewIfNeeded({ timeout: 20_000 });
  await field.fill('teklafabrics.com');
  await page.locator('[data-hero-shop-go="end-shop-url"]').click();
  await expect(page).toHaveURL(/\/demo\/onboarding\?feed=/);
});

// Calle 2026-11-17: hjältens katalog har två rader, Innehåll och Layout, som
// ändras var för sig. Ett klick stannar uppspelningen.
test('hjältens katalog: innehåll och layout ändras var för sig', async ({ page }) => {
  await page.goto('/');
  const cat = page.locator('[data-hero-catalog]');
  await expect(cat).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-hero-variant="customer"]').click();
  await page.locator('[data-hero-layout="table"]').click();
  await expect(cat).toHaveAttribute('data-variant', 'customer');
  await expect(cat).toHaveAttribute('data-layout', 'table');
  await page.waitForTimeout(3600); // längre än ett uppspelningssteg
  await expect(cat).toHaveAttribute('data-layout', 'table');
  await page.locator('[data-hero-layout="lookbook"]').click();
  await expect(cat).toHaveAttribute('data-variant', 'customer');
});

// Calle 2026-11-17: hover visar alternativet utan klick och håller
// uppspelningen (4 s per steg) stilla tills pekaren lämnar katalogen.
test('hjältens katalog: hover visar utan klick och pausar uppspelningen', async ({ page }) => {
  await page.goto('/');
  const cat = page.locator('[data-hero-catalog]');
  await expect(cat).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-hero-layout="lookbook"]').hover();
  await expect(cat).toHaveAttribute('data-layout', 'lookbook');
  await page.locator('[data-hero-variant="customer"]').hover();
  await expect(cat).toHaveAttribute('data-variant', 'customer');
  await page.waitForTimeout(4600); // längre än ett steg: står still under pekaren
  await expect(cat).toHaveAttribute('data-variant', 'customer');
  await expect(cat).toHaveAttribute('data-layout', 'lookbook');
  await page.mouse.move(5, 5); // lämna katalogen: uppspelningen fortsätter
  await page.waitForTimeout(4600);
  const after = `${await cat.getAttribute('data-variant')}/${await cat.getAttribute('data-layout')}`;
  expect(after).not.toBe('customer/lookbook');
});
