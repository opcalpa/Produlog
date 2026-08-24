import { test, expect } from './fixtures';

// Två typsnittsluckor som båda var TYSTA — inget felmeddelande, bara fel text
// på skärmen. Sådana buggar upptäcks först av en kund som redan betalat, så de
// hör hemma i CI.

// 9a: en roll-familj (pris/namn/beskrivning) som skiljer sig från både brödtext
// och rubrik samlades aldrig in och begärdes därför aldrig från Google Fonts.
// Användaren väljer ett typsnitt i Inspektorn, ser namnet stå kvar i väljaren,
// och texten ritas i systemfallback.
//
// 🔑 `document.fonts.check()` DUGER INTE som verifiering — den svarar true även
// när fallback används. Testet mäter i stället nätverksanropet OCH textbredden.
test('roll-typsnitt som avviker från brödtext/rubrik laddas faktiskt', async ({ page }) => {
  const css2 = [];
  page.on('request', (r) => {
    const u = r.url();
    if (u.includes('fonts.googleapis.com/css2')) css2.push(u);
  });

  // __preview/catalog monterar CatalogPage och exponerar appens EGEN
  // store-instans; en dynamisk import i evaluate ger en annan instans.
  await page.goto('/__preview/catalog?seed=nordbrenn&template=luxury-noir');
  await page.waitForFunction(() => window.__produlog_ready === true, null, { timeout: 60_000 });

  const base = await page.evaluate(() => {
    const ds = window.__produlogDev.useCatalogPageStore.getState().documentStyles;
    return { body: ds.fontFamily, heading: ds.headerFontFamily };
  });
  // Testet bevisar bara något om familjen verkligen är en TREDJE.
  expect(base.body).not.toBe('Abril Fatface');
  expect(base.heading).not.toBe('Abril Fatface');

  css2.length = 0;
  await page.evaluate(() => {
    window.__produlogDev.useCatalogPageStore.setState((s) => ({
      documentStyles: { ...s.documentStyles, priceFontFamily: 'Abril Fatface' },
    }));
  });

  await expect
    .poll(() => css2.some((u) => /Abril\+Fatface/.test(u)), { timeout: 15_000 })
    .toBe(true);

  // …och den ritas verkligen: egen bredd, skild från både serif och sans.
  // POLLAS, inte mätt en gång: css2-svaret kommer före fontfilen, så en enda
  // mätning direkt efter nätverksanropet fångar fortfarande fallbacken.
  const widths = async () =>
    page.evaluate(() => {
      const mk = (fam) => {
        const s = document.createElement('span');
        s.textContent = 'Handgloves 123';
        s.style.cssText = `position:absolute;visibility:hidden;font-size:40px;font-family:${fam}`;
        document.body.appendChild(s);
        const x = s.offsetWidth;
        s.remove();
        return x;
      };
      return { abril: mk('"Abril Fatface"'), serif: mk('serif'), sans: mk('sans-serif') };
    });

  await expect
    .poll(async () => {
      const w = await widths();
      return w.abril !== w.serif && w.abril !== w.sans;
    }, { timeout: 20_000 })
    .toBe(true);
});

// 9b: Tokyo Precision (IBM Plex Serif) och Luxury Noir (Cormorant, Jost) satte
// typsnitt som inte fanns i FontPicker. Fonten laddades — men syntes inte i
// väljaren, så den som ändrade rubriktypsnittet i de mallarna kunde inte välja
// TILLBAKA mallens eget. En ändring utan väg tillbaka.
test('varje malls typsnitt går att välja i FontPicker', async ({ page }) => {
  await page.goto('/demo');
  await expect.poll(() => page.evaluate(() => document.readyState), { timeout: 20_000 }).toBe('complete');

  const missing = await page.evaluate(async () => {
    const { CATALOG_TEMPLATES } = await import('/src/data/catalogTemplates.js');
    const { FONT_LIST } = await import('/src/hooks/useGoogleFonts.js');
    const known = new Set(FONT_LIST.map((f) => f.value));
    const out = {};
    for (const t of CATALOG_TEMPLATES) {
      const fams = Object.entries(t.styles || {})
        .filter(([k]) => /[Ff]ontFamily$/.test(k) || k === 'headingFont')
        .map(([, v]) => v)
        .filter(Boolean);
      const miss = [...new Set(fams)].filter((f) => !known.has(f));
      if (miss.length) out[t.id] = miss;
    }
    return out;
  });

  expect(missing).toEqual({});
});
