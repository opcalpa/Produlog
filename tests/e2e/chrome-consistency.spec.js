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

// Sedan toppradsstädningen 2026-12-01 har app-baren ingen versal navigering
// kvar (huvudmenyn heter "Katalog" i gemener). + Lägg till var den sista
// versala etiketten på canvasraden, och den stod på engelska bredvid Filter
// och Design. Nu delar raden EN stil; höjderna är fortfarande motiverat olika.
test('canvasradens knappar delar en stil, och de motiverade höjderna står kvar', async ({ page }) => {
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
      return { size: c.fontSize, weight: c.fontWeight, tt: c.textTransform, h: Math.round(el.getBoundingClientRect().height) };
    };
    const appbar = document.querySelector('[data-editor-appbar]');
    const add = document.querySelector('[data-add-menu-trigger]');
    const row = add?.parentElement?.parentElement;
    const filter = [...(row?.querySelectorAll('button') || [])].find((b) => /^Filter$/i.test((b.innerText || '').trim()));
    return {
      add: add ? read(add) : null,
      filter: filter ? read(filter) : null,
      appbarH: appbar ? Math.round(appbar.getBoundingClientRect().height) : null,
    };
  });

  expect(m.add, 'canvasradens Lägg till ska finnas').not.toBeNull();
  expect(m.filter, 'canvasradens Filter ska finnas').not.toBeNull();
  expect(m.add.size).toBe(m.filter.size);
  expect(m.add.weight).toBe(m.filter.weight);
  expect(m.add.tt).toBe('none');

  // MOTIVERAT OLIKA: app-baren är appens ram, canvasraden hör till canvasen.
  expect(m.appbarH).toBe(48);
  expect(m.add.h).toBe(28);
});
