import { describe, it, expect } from 'vitest';
import { productRowsPerPage } from '../../src/lib/chunkByVisualRows.js';
import { fitLadder, nextFitStep, FIT_MIN_SCALE, FIT_MAX_PER_ROW } from '../../src/lib/fitRows.js';

// Kort `fit-three-rows` (Calle 2026-11-05): minsta förminskning som ger tre
// produktrader per sida, aldrig för litet.

// En visuell rad = `perRow` element med samma top.
function items(rowSpecs, perRow = 3) {
  const out = [];
  for (const { top, h, header } of rowSpecs) {
    const n = header ? 1 : perRow;
    for (let i = 0; i < n; i += 1) out.push({ top, bottom: top + h, row: header ? { _groupHeader: true } : { id: `${top}-${i}` } });
  }
  return out;
}

describe('productRowsPerPage: mätt ur sidbrytningens egna mått', () => {
  it('Björk-sidan: 400 px rader med 24 px mellanrum ryms två gånger på 1 000 px', () => {
    const it = items([{ top: 0, h: 400 }, { top: 424, h: 400 }, { top: 848, h: 400 }]);
    expect(productRowsPerPage(it, 1000)).toBe(2);
  });

  it('tre rader när de ryms exakt', () => {
    const it = items([{ top: 0, h: 300 }, { top: 324, h: 300 }]);
    expect(productRowsPerPage(it, 948)).toBe(3);
    expect(productRowsPerPage(it, 947)).toBe(2);
  });

  it('kapitlet börjar med sin rubrik: sidan ska rymma rubrik + tre rader (prodprov Björk)', () => {
    // rubrik 40 px + 20 px luft, rader 300 px, 24 px mellanrum
    const it = items([{ top: 0, h: 40, header: true }, { top: 60, h: 300 }, { top: 384, h: 300 }, { top: 708, h: 40, header: true }]);
    expect(productRowsPerPage(it, 1000)).toBe(2);  // 60 + 300 + 324 × 2 = 1 008 > 1 000
    expect(productRowsPerPage(it, 1008)).toBe(3);
  });

  it('utan rubriker mäts bara raderna', () => {
    const it = items([{ top: 0, h: 300 }, { top: 324, h: 300 }]);
    expect(productRowsPerPage(it, 1000)).toBe(3);
  });

  it('en enda produktrad: höjden räcker som mått', () => {
    expect(productRowsPerPage(items([{ top: 0, h: 300 }]), 1000)).toBe(3);
  });

  it('inget att mäta', () => {
    expect(productRowsPerPage([], 1000)).toBeNull();
    expect(productRowsPerPage(items([{ top: 0, h: 40, header: true }]), 1000)).toBeNull();
  });
});

describe('fitLadder: minsta förminskning först, aldrig under golvet', () => {
  it('Nordic Minimal (2:3, 3 per rad): 3:4 först, sedan 4 per rad, sedan 1:1', () => {
    const l = fitLadder({ ratio: '2:3', perRow: 3 });
    expect(l.map((s) => `${s.productImageRatio}@${s.cardsPerRow}`)).toEqual(['3:4@3', '2:3@4', '1:1@3', '3:4@4']);
  });

  it.each([['2:3', 2], ['2:3', 3], ['3:4', 3], ['3:4', 4], ['1:1', 2], ['1:1', 5]])('golvet håller från %s @ %i', (ratio, perRow) => {
    for (const s of fitLadder({ ratio, perRow })) {
      expect(s.scale).toBeLessThan(1);
      expect(s.scale).toBeGreaterThanOrEqual(FIT_MIN_SCALE);
      expect(s.cardsPerRow).toBeLessThanOrEqual(Math.max(perRow, FIT_MAX_PER_ROW));
      expect(s.cardsPerRow).toBeGreaterThanOrEqual(perRow);
    }
  });

  it('ordningen är fallande förminskning', () => {
    const l = fitLadder({ ratio: '2:3', perRow: 2 });
    for (let i = 1; i < l.length; i += 1) expect(l[i].scale).toBeLessThanOrEqual(l[i - 1].scale);
  });
});

describe('nextFitStep: ett steg i taget, stopp vid tre rader', () => {
  const ds = { fitRows: 'pending', layout: 'cards', productImageRatio: '2:3', cardsPerRow: 3 };

  it('gör inget utan väntande uppdrag eller utan mätning', () => {
    expect(nextFitStep({ ...ds, fitRows: 'done' }, 2)).toBeNull();
    expect(nextFitStep(ds, null)).toBeNull();
  });

  it('tre rader redan: klart, inget ändras', () => {
    expect(nextFitStep(ds, 3)).toEqual({ fitRows: 'done' });
  });

  it('två rader: första steget, och mallens läge sparas', () => {
    expect(nextFitStep(ds, 2)).toEqual({
      fitRowsFrom: { ratio: '2:3', perRow: 3 }, fitRowsStep: 0, productImageRatio: '3:4', cardsPerRow: 3,
    });
  });

  it('går vidare från förra steget', () => {
    const after = { ...ds, fitRowsFrom: { ratio: '2:3', perRow: 3 }, fitRowsStep: 0, productImageRatio: '3:4' };
    expect(nextFitStep(after, 2)).toMatchObject({ fitRowsStep: 1, productImageRatio: '2:3', cardsPerRow: 4 });
  });

  it('inget steg räckte: mallens layout tillbaka', () => {
    const last = { ...ds, fitRowsFrom: { ratio: '2:3', perRow: 3 }, fitRowsStep: 3, productImageRatio: '3:4', cardsPerRow: 4 };
    expect(nextFitStep(last, 2)).toEqual({ fitRows: 'done', productImageRatio: '2:3', cardsPerRow: 3, fitRowsStep: -1 });
  });

  it('tabell och editorial har inga produktrader: klart direkt', () => {
    expect(nextFitStep({ ...ds, layout: 'table' }, null)).toEqual({ fitRows: 'done' });
    expect(nextFitStep({ ...ds, layout: 'editorial' }, null)).toEqual({ fitRows: 'done' });
  });
});
