// Färglexikonet + färgkolumns-detekteringen (kort `color-variants-display`).
//
// Testet bevakar den bugg som gav upphov till kortet: cellvärdet skickades rakt
// in i `backgroundColor`, och ord som "sand"/"ecru"/"charcoal" — som INTE är
// giltiga CSS-färger — blev tomma cirklar. Mätt i Chrome 2026-08-26.

import { describe, it, expect } from 'vitest';
import {
  resolveSwatch,
  resolveSwatches,
  resolvableShare,
  normalizeColorToken,
  splitColorTokens,
  swatchPlan,
} from '../../src/lib/colorNames';
import { inferColumnTypes } from '../../src/utils/inferColumnTypes';

// Orden som mättes som ogiltiga CSS-färger i Chrome 151. Går någon av dem
// sönder är den ärliga reserven det enda som står mellan användaren och en
// tom cirkel — därför är de sitt eget test.
const NOT_CSS_COLORS = [
  'sand', 'oat', 'charcoal', 'sage', 'terracotta', 'moss', 'rust',
  'camel', 'bone', 'ecru', 'graphite', 'stone', 'forest', 'cream',
];

describe('colorNames — lexikonet', () => {
  it('löser de ord som INTE är giltiga CSS-färger', () => {
    for (const word of NOT_CSS_COLORS) {
      const sw = resolveSwatch(word);
      expect(sw.hex, `"${word}" måste kunna ritas`).toMatch(/^#[0-9a-f]{6}$/);
      expect(sw.source).toBe('lexicon');
    }
  });

  it('behåller användarens eget ord som label — datat skrivs aldrig om', () => {
    expect(resolveSwatch('Sand').label).toBe('Sand');
    expect(resolveSwatch('  Mossgrön ').label).toBe('Mossgrön');
  });

  it('läser svenska namn med och utan diakriter', () => {
    expect(resolveSwatch('Mossgrön').hex).toBe(resolveSwatch('mossgron').hex);
    expect(resolveSwatch('marinblå').hex).toBe(resolveSwatch('Navy').hex);
    expect(resolveSwatch('Benvit').hex).toBeTruthy();
  });

  it('släpper igenom skrivna färgkoder orörda', () => {
    expect(resolveSwatch('#c4814f')).toMatchObject({ hex: '#c4814f', source: 'hex' });
    expect(resolveSwatch('#FFF').hex).toBe('#fff');
    expect(resolveSwatch('rgb(10, 20, 30)').source).toBe('hex');
  });

  it('ÄRLIG RESERV: okänt ord ger hex=null och behåller namnet', () => {
    const sw = resolveSwatch('Regnbågsskimmer');
    expect(sw.hex).toBeNull();
    expect(sw.label).toBe('Regnbågsskimmer');
    expect(sw.source).toBe('none');
  });

  it('strippar kvalificerare och ljusar/mörkar grundfärgen', () => {
    expect(resolveSwatch('Sand melange').hex).toBe(resolveSwatch('Sand').hex);
    const ljus = resolveSwatch('Ljus beige').hex;
    const bas = resolveSwatch('Beige').hex;
    expect(ljus).toBeTruthy();
    expect(ljus).not.toBe(bas);
    const mork = resolveSwatch('Mörk beige').hex;
    expect(mork).toBeTruthy();
    expect(mork).not.toBe(bas);
  });

  it('demons egna färger går att rita (Maja + Nordbrenn)', () => {
    // Regression: Pebble och Ember saknades i första utkastet — vår EGEN demo
    // hade fallit på den funktion kortet byggde.
    for (const c of ['Sand', 'Oat', 'Clay', 'Pebble', 'Ember', 'Bone', 'Wheat']) {
      expect(resolveSwatch(c).hex, `Maja-färgen "${c}"`).toBeTruthy();
    }
  });

  it('delar cellvärden på alla avgränsare tabellen tillåter', () => {
    expect(splitColorTokens('Sand, Ecru | Navy / Bone; Oat')).toEqual(
      ['Sand', 'Ecru', 'Navy', 'Bone', 'Oat'],
    );
    expect(splitColorTokens('')).toEqual([]);
    expect(splitColorTokens(null)).toEqual([]);
  });

  it('normaliserar bindestreck, punkter och mellanslag', () => {
    expect(normalizeColorToken('Moss-Grön')).toBe('mossgron');
    expect(normalizeColorToken('  OFF WHITE ')).toBe('offwhite');
  });

  it('resolveSwatches ger en swatch per token i ordning', () => {
    const out = resolveSwatches('Sand, Okändfärg, #111');
    expect(out).toHaveLength(3);
    expect(out[0].hex).toBeTruthy();
    expect(out[1].hex).toBeNull();
    expect(out[2].hex).toBe('#111');
  });
});

describe('swatchPlan — kortets enda hårda löfte', () => {
  it('en prick ritas ALDRIG utan färg — det är buggen kortet skrevs för', () => {
    const plan = swatchPlan('Sand, Regnbågsskimmer, #111, Blahonga, Ecru');
    for (const item of plan) {
      if (item.kind === 'swatch') {
        expect(item.hex, `"${item.label}" ritas som prick men saknar färg`).toBeTruthy();
      }
    }
    expect(plan.some((i) => i.kind === 'swatch')).toBe(true);
  });

  it('varje oläsbart ord blir text som bär sitt namn', () => {
    const plan = swatchPlan('Regnbågsskimmer, Blahonga');
    expect(plan).toEqual([
      { kind: 'label', hex: null, label: 'Regnbågsskimmer', source: 'none' },
      { kind: 'label', hex: null, label: 'Blahonga', source: 'none' },
    ]);
  });

  it('behåller ordningen från cellen', () => {
    expect(swatchPlan('Sand, Okänd, Navy').map((i) => i.label))
      .toEqual(['Sand', 'Okänd', 'Navy']);
  });

  it('tar både råa strängar och redan lösta swatchar', () => {
    const fromString = swatchPlan('Sand, Okänd');
    const fromSwatches = swatchPlan(resolveSwatches('Sand, Okänd'));
    expect(fromSwatches).toEqual(fromString);
  });

  it('tomt värde ger en tom plan', () => {
    expect(swatchPlan('')).toEqual([]);
    expect(swatchPlan([])).toEqual([]);
  });

  // ÄRLIG ÖVERSPILLNING: en produkt i tolv färger får inte tyst se ut som om
  // den fanns i fyra. Kapas listan ska "+N" säga vad som göms.
  it('kapar vid limit och säger hur många som göms', () => {
    const plan = swatchPlan('Sand, Oat, Clay, Bone, Navy, Ecru', { limit: 3 });
    expect(plan).toHaveLength(4);
    expect(plan.slice(0, 3).every((i) => i.kind === 'swatch')).toBe(true);
    expect(plan[3]).toMatchObject({ kind: 'more', hex: null, count: 3 });
  });

  it('lägger INTE till "+N" när allt får plats', () => {
    const plan = swatchPlan('Sand, Oat', { limit: 5 });
    expect(plan.some((i) => i.kind === 'more')).toBe(false);
    expect(plan).toHaveLength(2);
  });

  it('exakt på gränsen kapas inte', () => {
    const plan = swatchPlan('Sand, Oat, Clay', { limit: 3 });
    expect(plan).toHaveLength(3);
    expect(plan.some((i) => i.kind === 'more')).toBe(false);
  });

  it('ogiltig eller saknad limit visar allt', () => {
    for (const limit of [undefined, null, 0, -2, NaN, 'tre']) {
      const plan = swatchPlan('Sand, Oat, Clay', { limit });
      expect(plan, `limit=${String(limit)}`).toHaveLength(3);
    }
  });

  it('räknar även oläsbara namn i det som göms', () => {
    const plan = swatchPlan('Sand, Blahonga, Okänd', { limit: 1 });
    expect(plan[1]).toMatchObject({ kind: 'more', hex: null, count: 2 });
  });

  // En skriven hex-kod HAR inget namn. "#c4814f" bredvid pricken är sämre än
  // ingen etikett alls — sett på Nordbrenn, som är handsatt med hex.
  it('märker hex-värden som source:hex så namnläget kan tiga', () => {
    const plan = swatchPlan('#c4814f, Sand, Blahonga');
    expect(plan[0]).toMatchObject({ kind: 'swatch', source: 'hex' });
    expect(plan[1]).toMatchObject({ kind: 'swatch', source: 'lexicon' });
    expect(plan[2]).toMatchObject({ kind: 'label', source: 'none' });
  });
});

describe('inferColumnTypes — färgkolumn', () => {
  const rows = (vals) => vals.map((v, i) => ({ id: `r${i}`, cells: ['Produkt', v] }));

  it('detekterar en färgkolumn med namn OCH ritbara värden', () => {
    const headers = [{ id: 'h1', name: 'Produkt' }, { id: 'h2', name: 'Färg' }];
    const out = inferColumnTypes(headers, rows(['Sand', 'Ecru', 'Charcoal', 'Navy']));
    expect(out[1].type).toBe('colors');
    expect(out[1].confidence).toBe('high');
  });

  it('detekterar engelska varianter', () => {
    for (const name of ['Colour', 'Colors', 'Colourway', 'Kulör']) {
      const headers = [{ id: 'h1', name: 'Produkt' }, { id: 'h2', name }];
      const out = inferColumnTypes(headers, rows(['Sand', 'Bone', 'Navy']));
      expect(out[1].type, `kolumnnamn "${name}"`).toBe('colors');
    }
  });

  it('lämnar kolumnen som text när värdena inte går att rita', () => {
    const headers = [{ id: 'h1', name: 'Produkt' }, { id: 'h2', name: 'Färg' }];
    const out = inferColumnTypes(headers, rows(['se bild', 'enligt katalog', 'varierar', 'fråga oss']));
    expect(out[1].type).toBe('text');
  });

  it('stjäl inte bildkolumner — "Färgbild" är en bild', () => {
    const headers = [{ id: 'h1', name: 'Produkt' }, { id: 'h2', name: 'Färgbild' }];
    const out = inferColumnTypes(headers, rows([
      'https://ex.com/a.jpg', 'https://ex.com/b.jpg', 'https://ex.com/c.jpg',
    ]));
    expect(out[1].type).toBe('image-library');
  });

  it('rör inte kolumner utan färgnamn', () => {
    const headers = [{ id: 'h1', name: 'Produkt' }, { id: 'h2', name: 'Material' }];
    const out = inferColumnTypes(headers, rows(['Sand', 'Ecru', 'Navy']));
    expect(out[1].type).toBe('text');
  });
});

describe('resolvableShare — detekteringens grind', () => {
  it('räknar andel ritbara tokens, inte andel celler', () => {
    expect(resolvableShare(['Sand, Ecru'])).toBe(1);
    expect(resolvableShare(['Sand, Blahonga'])).toBe(0.5);
    expect(resolvableShare([])).toBe(0);
  });
});
