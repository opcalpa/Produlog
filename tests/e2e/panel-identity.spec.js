import { test, expect } from './fixtures';

// Tre paneler, tre svar (Calle 2026-08-27).
//
// "för att förtydliga vad Inspectorn är och vänster menyn … lägga exakt
// identiska rubriker såsom sidor railsen har idag, som alltså flyter vidare i
// samma storlek stil och vertikal höjd som PAGES."
//
// 🔑 AXELN ÄR KATALOG ↔ MARKERING, INTE GLOBAL ↔ DETALJ. Calles egen
// invändning bar hela beslutet: Inspektorns "All …" är också global, så
// "GLOBAL" hade varit ett felaktigt namn på vänstermenyn. Vänstermenyn äger
// KATALOGEN (vad som är med och hur helheten ser ut); Inspektorn äger
// MARKERINGEN (och väljer själv om ändringen gäller alla eller bara den här).

const TITLES = '[data-panel-title]';

async function openCatalog(page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: /Maja Linen Studio/ }).click();
  await page.goto('/demo/catalog');
  await expect.poll(() => page.locator('[data-page]').count(), { timeout: 45_000 }).toBeGreaterThan(1);
  await expect.poll(() => page.locator(TITLES).count(), { timeout: 20_000 }).toBe(3);
}

test('de tre panelrubrikerna ligger på samma höjd och i samma stil', async ({ page }) => {
  await openCatalog(page);

  const rows = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      name: el.getAttribute('data-panel-title'),
      text: el.textContent.trim(),
      top: Math.round(r.top),
      left: Math.round(r.left),
      w: Math.round(r.width),
      fontSize: cs.fontSize,
      letterSpacing: cs.letterSpacing,
      transform: cs.textTransform,
      color: cs.color,
      // 🔑 DE HÄR FYRA SAKNADES I FÖRSTA UTKASTET, och det var de som gjorde
      // att baren inte såg ut som en bar trots att raderna låg på samma höjd:
      // tre bakgrunder (241/250/230), tre vänstermarginaler (8/16/0) och PAGES
      // centrerad medan de andra var vänsterställda. Att mäta höjd och
      // typografi räckte inte — Calle såg det jag inte mätte.
      background: cs.backgroundColor,
      align: cs.textAlign,
      padLeft: cs.paddingLeft,
      borderBottom: `${cs.borderBottomWidth} ${cs.borderBottomStyle}`,
      height: Math.round(r.height),
    };
  }), TITLES);

  expect(rows.map((r) => r.name)).toEqual(['pages', 'catalog', 'selection']);

  // Samma vertikala höjd — det var hela poängen med att kopiera PAGES.
  const tops = rows.map((r) => r.top);
  expect(Math.max(...tops) - Math.min(...tops), `rubrikerna ligger på ${tops.join(', ')}`).toBeLessThanOrEqual(1);

  // Samma stil, mätt ur den renderade CSS:en och inte ur klassnamnen.
  // "Ska kännas som en och samma bar" = varenda en av de här måste vara EN.
  for (const key of ['fontSize', 'letterSpacing', 'transform', 'color', 'background', 'align', 'padLeft', 'borderBottom', 'height']) {
    const distinct = [...new Set(rows.map((r) => String(r[key])))];
    expect(distinct, `${key} skiljer sig mellan panelrubrikerna: ${distinct.join(' | ')}`).toHaveLength(1);
  }

  // Baren är obruten: varje cell börjar där föregående slutar, med på sin höjd
  // justerarlinjens bredd emellan (Calle: "endast bryts av bredd justerar
  // linjen"). Mitten är canvasen — den mäts inte, men kanterna ska mötas.
  const rail = rows[0];
  const catalog = rows[1];
  expect(catalog.left - (rail.left + rail.w), 'glapp mellan PAGES och CATALOG').toBeLessThanOrEqual(7);

  // Och de säger vad panelen ÄR. Markeringsraden får bära vad som är markerat
  // efter prefixet — en produktsida auto-markerar sig vid montering, så den är
  // sällan bara "Markering".
  expect(rows[1].text).toMatch(/^(Catalog|Katalog)$/i);
  expect(rows[2].text).toMatch(/^(Selection|Markering)(\s·|$)/i);
});

test('rubriken säger alltid Markering — tom som fylld', async ({ page }) => {
  await openCatalog(page);
  const sel = page.locator('[data-panel-title="selection"]');

  // 🔑 MÄTT: en produktsida AUTO-MARKERAR sig vid montering, så panelen är
  // aldrig tom här. Ett första utkast av testet antog "Nothing selected" som
  // startläge och föll. Det som ska hålla är att prefixet ALLTID är detsamma —
  // förut hette tom panel "Inspector" och fylld "Selection · X": samma yta,
  // två namn, och det var det som gjorde panelerna svåra att skilja åt.
  await expect(sel).toHaveText(/^(Selection|Markering)(\s·|$)/i);

  await page.locator('[data-page] [data-role="productName"]').first().click();
  await expect(sel, 'markerat ska rubriken namnge vad som är markerat').toHaveText(/·/, { timeout: 10_000 });
  await expect(sel).toHaveText(/^(Selection|Markering)\s·/i);

  // Och ordet "Inspector" ska inte finnas kvar som panelnamn någonstans.
  expect(await page.locator('body').innerText()).not.toMatch(/^\s*Inspector\s*$/im);
});

test('tipset talar inte längre om "global stil" — det ordet ägs av vänstermenyn', async ({ page }) => {
  await openCatalog(page);
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/global style|globala stilen/i);
});
