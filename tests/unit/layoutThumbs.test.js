import { describe, it, expect } from 'vitest';
import { hasThumb, THUMB_KEYS } from '../../src/components/catalog/LayoutThumb';
import { PAGE_LAYOUTS } from '../../src/lib/pageLayouts';
import { DISPOSITIONS } from '../../src/data/dispositions';
import { SECTION_THUMB_VALUES } from '../../src/lib/sectionStyles';

// Calle 2026-08-27: varje upplägg ska visas som en liten bild, inte bara ord.
// Vakten: REGISTREN är sanningen. Ett nytt val i PAGE_LAYOUTS eller
// DISPOSITIONS utan teckning ska falla här — inte tyst bli en tom ruta i
// väljaren som ser ut som ett fel för Vanessa.

describe('varje upplägg har en miniatyr', () => {
  it('alla sidtypers val i PAGE_LAYOUTS', () => {
    const missing = [];
    for (const [kind, cfg] of Object.entries(PAGE_LAYOUTS)) {
      for (const o of cfg.options) if (!hasThumb(kind, o.v)) missing.push(`${kind}:${o.v || "''"}`);
    }
    expect(missing, `saknar teckning: ${missing.join(', ')}`).toEqual([]);
  });

  it('alla dispositioner — även de som inte har motor än', () => {
    const missing = DISPOSITIONS.filter((d) => !hasThumb('disposition', d.id)).map((d) => d.id);
    expect(missing, `saknar teckning: ${missing.join(', ')}`).toEqual([]);
  });

  it('kapitelbandets presentationer (section:*)', () => {
    const missing = SECTION_THUMB_VALUES.filter((v) => !hasThumb('section', v));
    expect(missing, `saknar teckning: ${missing.join(', ')}`).toEqual([]);
  });

  it('Table och Visual', () => {
    expect(hasThumb('mode', 'table')).toBe(true);
    expect(hasThumb('mode', 'visual')).toBe(true);
  });

  it('…och inga föräldralösa teckningar som ingen väljare visar', () => {
    const known = new Set(['mode:table', 'mode:visual']);
    for (const v of SECTION_THUMB_VALUES) known.add(`section:${v}`);
    for (const [kind, cfg] of Object.entries(PAGE_LAYOUTS)) for (const o of cfg.options) known.add(`${kind}:${o.v || ''}`);
    for (const d of DISPOSITIONS) known.add(`disposition:${d.id}`);
    const orphans = THUMB_KEYS.filter((k) => !known.has(k));
    expect(orphans, `teckningar utan val: ${orphans.join(', ')}`).toEqual([]);
  });
});
