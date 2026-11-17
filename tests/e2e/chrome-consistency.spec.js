import { test, expect } from './fixtures';

// Appens två horisontella rader ska inte spreta av misstag
// (kort `toolbar-appbar-consistency`).
//
// Calle 2026-08-27: "se ifall det är oproffsiga ojämnheter i stil och font,
// marginal etc. … skillnader kan ju finnas, men måste väl vara motiverade då."
//
// MÄTT: den enda ÄKTA ojämnheten var versaletikettens VIKT — samma storlek
// (11px), samma tracking (0.88px), samma roll, men 400 i toolbaren mot 500 i
// app-baren. Nu läser båda samma token (lib/chromeMetrics.js CAPS).
//
// Höjd, kontrollhöjd och etikettfärg SKILJER SIG med flit; skälen står i
// chromeMetrics.js. Testet vaktar därför två saker: att den delade token är
// delad, och att de motiverade skillnaderna fortfarande ser ut som de ska —
// så nästa "städning" inte tyst river motiveringen.

const VISIBLE_CARD = '[data-page] [data-role="productCard"]';

test('versaletiketten är EN token på båda raderna, och de motiverade skillnaderna står kvar', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('pl-analytics-consent', 'denied'); } catch { /* storage blocked */ }
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await expect(page.getByRole('combobox', { name: 'Demo brand' })).toHaveValue('maja', { timeout: 20_000 });
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator(VISIBLE_CARD).count(), { timeout: 45_000 }).toBeGreaterThan(1);

  const m = await page.evaluate(() => {
    const read = (el) => {
      const c = getComputedStyle(el);
      return { size: c.fontSize, weight: c.fontWeight, ls: c.letterSpacing, tt: c.textTransform };
    };
    const appbar = document.querySelector('[data-editor-appbar]');
    const add = document.querySelector('[data-add-menu-trigger]');
    // App-barens navigation: den versala etiketten som INTE är den primära
    // export-åtgärden (den är ett dokumenterat undantag).
    const nav = [...(appbar?.querySelectorAll('button') || [])]
      .find((b) => /^(PRODUCTS|CATALOG|PRODUKTER|KATALOG)$/i.test((b.innerText || '').trim()));
    return {
      nav: nav ? read(nav) : null,
      add: add ? read(add) : null,
      appbarH: appbar ? Math.round(appbar.getBoundingClientRect().height) : null,
      addH: add ? Math.round(add.getBoundingClientRect().height) : null,
    };
  });

  expect(m.nav, 'app-barens navigation ska finnas').not.toBeNull();
  expect(m.add, 'toolbarens ADD ska finnas').not.toBeNull();

  // DELAT: storlek, vikt, tracking, versalisering.
  expect(m.add.size).toBe(m.nav.size);
  expect(m.add.weight, 'versaletikettens vikt ska vara EN token').toBe(m.nav.weight);
  expect(m.add.ls).toBe(m.nav.ls);
  expect(m.add.tt).toBe(m.nav.tt);
  expect(m.add.weight).toBe('500');

  // MOTIVERAT OLIKA: app-baren är appens ram, toolbaren hör till canvasen och
  // ligger i linje med panelrubrikerna (33 px). Se chromeMetrics.js punkt 2-3.
  expect(m.appbarH).toBe(48);
  expect(m.addH).toBe(28);
});
