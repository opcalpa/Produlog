import { test, expect } from './fixtures';
import { goToCrumb } from './contentPopover';

// "Ta mig till det jag just ändrade" (kort `preview-reveals-first-affected-page`).
//
// Calle 2026-08-26: "när man ändrar designval i vänstermenyn, skulle katalogen
// automatiskt kunna gå till första produktsidan … annars vilar den kvar på Front
// page och så ser man inte riktigt ändringarna."
//
// Två beteenden, och det andra är lika viktigt som det första: vyn ska hoppa när
// man INTE ser det man ändrar, och stå stilla när man redan gör det.

const PAGE = '[data-page]';

/** Vilken sida som ligger mitt i vyn just nu (1-indexerad, som räknaren). */
function currentPage(page) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)?.closest('[class*=overflow]') || document.scrollingElement;
    const container = document.querySelector(sel)?.parentElement?.parentElement;
    const scroller = [container, el].find((c) => c && c.scrollHeight > c.clientHeight) || document.scrollingElement;
    const mid = scroller.scrollTop + scroller.clientHeight / 2;
    let best = 1; let dist = Infinity;
    document.querySelectorAll(sel).forEach((p, i) => {
      const m = p.offsetTop + p.offsetHeight / 2;
      if (Math.abs(m - mid) < dist) { dist = Math.abs(m - mid); best = i + 1; }
    });
    return best;
  }, PAGE);
}

/** Index (0-baserat) för första produktsidan — den utan data-special-page-id. */
function firstProductPage(page) {
  return page.evaluate((sel) => {
    const all = [...document.querySelectorAll(sel)];
    const i = all.findIndex((p) => !p.getAttribute('data-special-page-id'));
    return i < 0 ? null : i + 1;
  }, PAGE);
}

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(PAGE).count(), { timeout: 45_000 }).toBeGreaterThan(2);
  await page.waitForTimeout(1200);
}

/** Tabell/Visuell-växeln bor i inspektorns rot (kort `insp-root-design`):
 *  första brödsmulan tar dit, sedan fälls Layout ut. */
async function openRootLayout(page) {
  const rootCrumb = page.locator('[data-panel-title="selection"] [data-crumb="catalog"]');
  if (await rootCrumb.count()) await goToCrumb(page, 'catalog');
  await page.locator('[data-catalog-root]').getByRole('button', { name: /^Layout$/ }).click();
}

test('byte av layout i katalogens rot tar vyn till första produktsidan', async ({ page }) => {
  await openCatalog(page);

  // Vi står på framsidan — alltså INTE på något som layoutvalet formar.
  await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'start' }), PAGE);
  await page.waitForTimeout(500);
  expect(await currentPage(page), 'utgångsläge: framsidan').toBe(1);

  const product = await firstProductPage(page);
  expect(product, 'demot måste ha en produktsida').not.toBeNull();

  // Design-fliken → Table/Visual-växeln. Det är exakt gesten Calle beskrev.
  // 🔑 Väljaren är en miniatyrväljare sedan 2026-08-27: beskrivningen
  // ("Data-first rows") är en hover-titel, inte text — ett test som klickade
  // på texten föll i smoke utan att någon lokal körning hann fånga det.
  await openRootLayout(page);
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();

  await expect.poll(() => currentPage(page), { timeout: 15_000 }).toBe(product);
});

test('ändrar man något man REDAN ser står vyn stilla', async ({ page }) => {
  await openCatalog(page);
  await openRootLayout(page);
  await page.locator('[data-layout-picker="mode"] [data-layout-option="table"]').click();
  await page.waitForTimeout(1200);

  const product = await firstProductPage(page);
  await expect.poll(() => currentPage(page), { timeout: 15_000 }).toBe(product);

  // Nu SER vi en produktsida. Ett nytt produktsid-val får då inte flytta vyn —
  // "alltid" betyder "alltid när jag inte redan ser den".
  const before = await currentPage(page);
  await page.locator('[data-layout-picker="mode"] [data-layout-option="visual"]').click();
  await page.waitForTimeout(1500);
  expect(await currentPage(page), 'vyn ska inte rycka iväg från något man tittar på').toBe(before);
});
