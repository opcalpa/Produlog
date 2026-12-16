import { test, expect } from './fixtures';

test('landing page renders for signed-out visitors', async ({ page }) => {
  await page.goto('/');
  // Rubriken säger vilken sorts sak Produlog är (kort `landing-says-what-it-is`,
  // 2026-11-16): "A product catalog for every customer." Bilden bredvid är en
  // riktig katalog, inte en chatt.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('into a catalog.', { timeout: 20_000 });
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
// Calle 2026-12-16: man scrollar IN i en riktig katalog. Uppslaget sitter fast
// i fönstret, scrollen bläddrar omslag, historien, produkterna, och på
// produkterna tonar valen in och ändrar sidan.
test('katalogen man scrollar in i: tre uppslag och valen ändrar sidan', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/');
  const sc = page.locator('[data-landing-showcase]');
  await expect(sc).toBeAttached({ timeout: 20_000 });
  const goTo = (p) => sc.evaluate((el, p) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + (el.offsetHeight - window.innerHeight) * p);
  }, p);
  await goTo(0.2);
  await expect(sc).toHaveAttribute('data-showcase-chapter', '0');
  // Uppslaget sitter fast i fönstret och fyller det mesta av bredden.
  const box = await sc.locator('[data-showcase-controls]').evaluate(() => {
    const st = document.querySelector('[data-landing-showcase] [style*="sticky"]').getBoundingClientRect();
    return { top: Math.round(st.top), h: Math.round(st.height), vh: innerHeight };
  });
  expect(box.top).toBe(0);
  expect(box.h).toBe(box.vh);
  await goTo(0.47);
  await expect(sc).toHaveAttribute('data-showcase-chapter', '1');
  await goTo(0.8);
  await expect(sc).toHaveAttribute('data-showcase-chapter', '2');
  const customer = sc.locator('[data-showcase-ctl="customer"]');
  await expect(customer).toBeVisible();
  await customer.click();
  await expect(sc).toHaveAttribute('data-showcase-customer', 'true');
  await expect(sc.locator('[data-showcase-price]').first()).toContainText('€');
  await sc.locator('[data-showcase-ctl="lookbook"]').click();
  await expect(sc).toHaveAttribute('data-showcase-layout', 'lookbook');
  await sc.locator('[data-showcase-ctl="sizes"]').click();
  await expect(sc).toHaveAttribute('data-showcase-sizes', 'true');
  // "Gör en av din butik" leder upp till fältet i hjälten.
  await sc.locator('[data-showcase-try]').click();
  await expect(page.locator('#hero-shop-url')).toBeFocused({ timeout: 5_000 });
});

// Kort `landing-custom-row` (2026-11-18): custom-raden ersatte exempelkortet
// "En egen linje" och blev en fjärde sektion mellan exemplen och avslutet.
// 2026-12-16: katalogen man scrollar in i (CatalogShowcase) blev en femte,
// mellan hjälten och exemplen.
test('startsidan har fem sektioner och resten nås från sidfoten', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/');
  await expect(page.locator('[data-landing-examples]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.pl-root > section')).toHaveCount(5);
  // Tre olika slags ändringar, inte tre valutor (kort `landing-examples-three-kinds-of-change`).
  const keys = await page.locator('[data-example]').evaluateAll((els) => els.map((e) => e.dataset.example));
  expect(keys).toEqual(['collection', 'news', 'selection']);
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

// Calle 2026-12-16: hjälten är ett kalkylark ovanför katalogen. Kolumnerna
// och bockarna i arket ändrar katalogen; ett klick stannar uppspelningen.
test('hjältens kalkylark styr katalogen under', async ({ page }) => {
  await page.goto('/');
  const cat = page.locator('[data-hero-catalog]');
  await expect(cat).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-hero-col="eur"]').click();
  await expect(cat).toHaveAttribute('data-currency', 'eur');
  await expect(cat.locator('[data-hero-price]').first()).toContainText('€');
  await page.locator('[data-hero-col="size"]').click();
  await expect(cat).toHaveAttribute('data-sizes', 'true');
  const before = Number(await cat.getAttribute('data-products'));
  await page.locator('[data-hero-row="103"]').click();
  await expect(cat).toHaveAttribute('data-products', String(before === 3 ? 2 : 3));
  await page.locator('[data-hero-layout="table"]').click();
  await expect(cat).toHaveAttribute('data-layout', 'table');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(4600); // längre än ett uppspelningssteg: låst efter klick
  await expect(cat).toHaveAttribute('data-layout', 'table');
  await expect(cat).toHaveAttribute('data-currency', 'eur');
});

// Calle 2026-11-17, kvar i arket: pekaren över bilden håller uppspelningen
// (4 s per steg) stilla, och den fortsätter när pekaren lämnar.
test('hjältens kalkylark: pekaren pausar uppspelningen', async ({ page }) => {
  await page.goto('/');
  const cat = page.locator('[data-hero-catalog]');
  await expect(cat).toBeVisible({ timeout: 20_000 });
  const state = async () => ['data-currency', 'data-sizes', 'data-products', 'data-layout'].map((a) => cat.getAttribute(a));
  const snap = async () => (await Promise.all(await state())).join('/');
  await page.locator('[data-hero-sheet]').hover();
  const held = await snap();
  await page.waitForTimeout(4600);
  expect(await snap()).toBe(held);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(4600);
  expect(await snap()).not.toBe(held);
});

// Kort `landing-custom-row`: tre kunder, klick byter bilden på förklädet,
// länken går till studion och viskar (ingen promotad knapp utanför hjälten).
test('custom-raden byter kund på förklädet och leder till studion', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/');
  const row = page.locator('[data-landing-custom]');
  await row.scrollIntoViewIfNeeded({ timeout: 20_000 });
  await expect(row.locator('[data-custom-pick]')).toHaveCount(3);
  const shown = row.locator('[data-custom-customer]');
  await expect(shown).toHaveAttribute('data-custom-customer', 'strand');
  await row.locator('[data-custom-pick="ek"]').click();
  await expect(shown).toHaveAttribute('data-custom-customer', 'ek');
  // Valet står kvar när pekaren lämnar raden.
  await page.mouse.move(2, 2);
  await expect(shown).toHaveAttribute('data-custom-customer', 'ek');
  // Bilderna finns (en trasig sökväg vore en tom ruta som ser avsiktlig ut).
  const loaded = await row.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((i) => (i.complete ? i : new Promise((r) => { i.onload = r; i.onerror = r; })))).then(() => imgs.map((i) => i.naturalWidth)));
  expect(loaded.every((w) => w > 0)).toBe(true);
  expect(await row.locator('.pl-cta-acid').count()).toBe(0);
  await expect(row.locator('a[data-custom-try]')).toHaveAttribute('href', '/demo/custom?example=apron&via=landing');
});

test('custom-raden flödar inte i sidled på telefon', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.locator('[data-landing-custom]').scrollIntoViewIfNeeded({ timeout: 20_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await ctx.close();
});

// Startsidans löfte och studion är samma sak: länken öppnar förklädet med
// Strands monogram (inte exempelskon), och adressen används en gång.
test('länken från custom-raden öppnar förklädet i studion', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/demo/custom?example=apron&via=landing');
  await expect.poll(() => page.url(), { timeout: 20_000 }).toMatch(/\/demo\/custom\?via=landing$/);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage)
    .filter((k) => k.includes('pl-custom-studio-v1'))
    .some((k) => (localStorage.getItem(k) || '').includes('apron-base'))), { timeout: 20_000 }).toBe(true);
});

// Calle 2026-11-18: en gäst utan varumärke fick sandlådans dolda tabell
// (handtvålar utan bild) i "Välj ur sortimentet", och varje val var tomt.
// Hen får de två exemplen, och båda öppnar ett foto.
test('en gäst utan varumärke väljer bland exempel som fungerar', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ } });
  await page.goto('/demo/custom?example=apron&via=landing');
  const open = page.locator('[data-custom-open-picker]');
  await expect.poll(async () => {
    if (await open.isVisible()) return true;
    await page.getByText(/^(Product|Produkten)$/).first().click().catch(() => {});
    return open.isVisible();
  }, { timeout: 20_000 }).toBe(true);
  await open.click();
  await expect(page.locator('[data-custom-example]')).toHaveCount(2);
  await expect(page.locator('[data-custom-picker]')).toHaveCount(0);
  await page.locator('[data-custom-example="shoe"]').click();
  await expect(page.locator('[data-custom-example-picker]')).toHaveCount(0);
});
