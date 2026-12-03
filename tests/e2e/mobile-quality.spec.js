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

test('tabellens verktygsrad: EN rad (sök + ⋯), första produkten syns, och ⋯-menyn ryms på skärmen', async ({ page }) => {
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
  // C (dom 2026-12-02): sök och antal syns, resten bakom ⋯, så raden är EN rad.
  expect((await bar.boundingBox()).height).toBeLessThan(70);
  const firstRow = page.locator('tbody tr').first();
  const fr = await firstRow.boundingBox();
  expect(fr.y + fr.height).toBeLessThanOrEqual(627);
  await page.locator('[data-tbl-more]').click();
  const menu = page.locator('.pl-grid-menu').last();
  await expect(menu).toBeVisible();
  const r = await menu.boundingBox();
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.x + r.width).toBeLessThanOrEqual(390);
  await expect(menu).toContainText(/Skriv i cellerna|Type in cells/i);
});

// B (dom 2026-12-02): Kaisa i telefonen är en chatt, inte en svävande ruta.
test('Kaisa i telefonen: helskärm, ett fält, och + fäller ut fil, mapp och prata', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await page.locator('[data-mobile-adjust-open]').waitFor({ timeout: 30_000 });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /kaisa/i.test(b.getAttribute('aria-label') || b.title || ''))?.click());
  const panel = page.getByTestId('assistant-panel');
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(Math.round(box.width)).toBe(390);
  expect(box.y).toBeLessThanOrEqual(1);
  await expect(page.getByTestId('assistant-attach')).toHaveCount(0);
  await page.locator('[data-kaisa-plus]').click();
  await expect(page.locator('[data-kaisa-plus-row] button')).toHaveCount(2, { timeout: 5_000 }).catch(async () => {
    await expect(page.locator('[data-kaisa-plus-row] button')).toHaveCount(3);
  });
  // Hälsningen nämner en produkt ur katalogen, aldrig ett annat varumärkes.
  await expect(panel).not.toContainText('Cloudberry');
});

// Arket Anpassa (kort mobile-quality-2026-12, dom 2 dec): telefonen väljer för
// hela katalogen, och valen skrivs till samma ställen som datorns meny.
test('arket Anpassa: urval, layout och uppgifter ändrar katalogen och syns i räknaren', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await page.locator('[data-mobile-adjust-open]').click({ timeout: 30_000 });
  // Startvyn (kort mobile-adjust-start-view): tre rader som säger läget.
  const summary = (id) => page.locator(`[data-adjust-part="${id}"] [data-adjust-part-summary]`);
  await expect(summary('products')).toHaveText(/8 (av|of) 8/);
  await expect(page.locator('[data-adjust-templates]')).toHaveCount(0);
  const open = (id) => page.locator(`[data-adjust-part="${id}"]`).click();
  const back = () => page.locator('[data-adjust-back]').click();
  await open('products');
  const count = page.locator('[data-adjust-count]');
  await expect(count).toHaveText(/8 (av|of) 8/);
  await page.locator('[data-adjust-chip="Outdoor"]').click();
  await expect(count).toHaveText(/6 (av|of) 8/);
  await back();
  await expect(summary('products')).toHaveText(/6 (av|of) 8/);
  await open('look');
  await page.locator('[data-adjust-layout="table"]').click();
  await expect(page.locator('[data-adjust-layout="table"]')).toHaveAttribute('aria-pressed', 'true');
  await back();
  await expect(summary('look')).toHaveText(/Tabell|Table/);
  await open('fields');
  const material = page.locator('[data-adjust-field="Material"]');
  await material.click();
  await expect(material).toHaveAttribute('aria-pressed', 'true');
  await back();
  await expect(summary('fields')).toContainText('Material');
  await open('products');
  await page.getByRole('button', { name: /^(Visa alla|Show all)$/ }).click();
  await expect(count).toHaveText(/8 (av|of) 8/);
  await back();
  // Hitta en produkt: arket stängs och sidan med produkten visas.
  await page.locator('[data-mobile-adjust] input').fill('glöd');
  await page.locator('[data-adjust-hit]', { hasText: 'Glöd Table Lamp' }).click();
  await expect(page.locator('[data-mobile-adjust]')).toHaveCount(0);
  await expect(page.locator('[data-jump-hit]')).toBeInViewport();
});

// Kort template-journey-preview-revert: ett tryck på en mall PROVAR den (arket
// krymper, katalogen visar mallen, inget sparas), Tillbaka ger exakt det förra.
test('mobilens mallrad: tryck = prova, Tillbaka sparar inget, Använd byter', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  await page.locator('[data-mobile-adjust-open]').click({ timeout: 30_000 });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('produlog-catalog-pages') || '{}').documentStyles?.templateId);
  const before = await saved();
  await page.locator('[data-adjust-part="look"]').click();
  await expect(page.locator('[data-adjust-template="warm-sand"] [data-adjust-template-line]')).toHaveText(/·.*·/);
  await page.locator('[data-adjust-template="warm-sand"]').click();
  await expect(page.locator('[data-mobile-trial="warm-sand"]')).toBeVisible();
  expect(await saved()).toBe(before);
  await page.locator('[data-trial-back]').click();
  await expect(page.locator('[data-sheet-close]')).toBeVisible();
  expect(await saved()).toBe(before);
  await page.locator('[data-adjust-template="nordic-minimal"]').click();
  await page.locator('[data-trial-apply]').click();
  await expect.poll(saved).toBe('nordic-minimal');
  await expect(page.locator('[data-adjust-template="mine"]')).toBeVisible();
});

// Mottagarpasset 2026-12-03: sidan ritades i fast skala 0,42 och texten blev
// ~5 px. Nu fyller sidan skärmens bredd utan sidledsglapp, och Förstora visar
// den i full storlek att läsa.
test('telefonen: sidan fyller bredden, Förstora visar full storlek', async ({ page }) => {
  await fresh(page);
  await page.goto('/demo/catalog');
  const box = page.locator('[data-mobile-pages]');
  await expect(box.locator('[data-page]').first()).toBeVisible({ timeout: 45_000 });
  const fit = await box.locator('[data-page]').first().boundingBox();
  expect(fit.width).toBeGreaterThan(350);
  expect(await box.locator('.preview-canvas').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.locator('[data-mobile-zoom]').click();
  await expect.poll(async () => (await box.locator('[data-page]').first().boundingBox()).width).toBeGreaterThan(700);
  await page.locator('[data-mobile-zoom]').click();
  await expect.poll(async () => (await box.locator('[data-page]').first().boundingBox()).width).toBeLessThan(400);
});
