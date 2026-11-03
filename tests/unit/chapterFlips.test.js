import { describe, it, expect } from 'vitest';
import { formAxesOf, differingAxes, flipCandidates, formPatchOf } from '../../src/lib/chapterFlips';
import { DISPOSITIONS, ENGINE_DISPOSITIONS, closestDispositionId, dispositionById } from '../../src/data/dispositions';

const form = (id) => dispositionById(id).form;

describe('dispositioner — biblioteket', () => {
  it('varje motorklar disposition skiljer ≥ 3 formaxlar från varje annan (annars är det en variant)', () => {
    for (const a of ENGINE_DISPOSITIONS) {
      for (const b of ENGINE_DISPOSITIONS) {
        if (a.id === b.id) continue;
        const axes = differingAxes(a.form, b.form);
        expect(axes.length, `${a.id} vs ${b.id}: ${axes.join(',')}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('en disposition bär aldrig identitet', () => {
    for (const d of DISPOSITIONS) {
      expect(d.form.fontFamily).toBeUndefined();
      expect(d.form.accentColor).toBeUndefined();
      expect(d.form.catalogBgColor).toBeUndefined();
      expect(d.form.headingFont).toBeUndefined();
    }
  });

  it('varje disposition har en förlaga i tryck', () => {
    for (const d of DISPOSITIONS) expect(d._reference.length).toBeGreaterThan(20);
  });

  it('closestDispositionId känner igen sin egen form', () => {
    for (const d of ENGINE_DISPOSITIONS) expect(closestDispositionId(d.form)).toBe(d.id);
  });

  it('closestDispositionId ger null för en form som inte är någon disposition', () => {
    expect(closestDispositionId({ layout: 'cards', cardsPerRow: 6, productImageRatio: '16:9' })).toBeNull();
  });
});

describe('flipCandidates', () => {
  it('erbjuder bara motorklara dispositioner', () => {
    const ids = flipCandidates(form('classic-grid'), { limit: 20 }).map((c) => c.id);
    expect(ids).not.toContain('spec-sheet');
    expect(ids).not.toContain('accessory-block');
  });

  it('erbjuder aldrig kapitlets egen disposition', () => {
    expect(flipCandidates(form('lookbook'), { limit: 20 }).map((c) => c.id)).not.toContain('lookbook');
  });

  it('mest OLIK först', () => {
    const counts = flipCandidates(form('classic-grid'), { limit: 5 }).map((c) => c.axes.length);
    expect([...counts].sort((a, b) => b - a)).toEqual(counts);
  });

  it('kandidaterna bär i18n-nycklar, inte hårdkodade namn', () => {
    for (const c of flipCandidates(form('classic-grid'))) {
      expect(c.labelKey).toMatch(/^disp/);
      expect(c.descKey).toMatch(/^disp/);
    }
  });
});

describe('formPatchOf', () => {
  it('bär form — aldrig papper eller marginal', () => {
    const patch = formPatchOf({ ...form('lookbook'), catalogBgColor: '#000', pageMargin: 40 });
    expect(patch.layout).toBe('grid');
    expect(patch.catalogBgColor).toBeUndefined();
    expect(patch.pageMargin).toBeUndefined();
  });

  it('en flip rör aldrig miljöbilden — den är ett tillägg, inte ett upplägg', () => {
    const patch = formPatchOf({ ...form('lookbook'), lifestyleEnabled: true, lifestyleEdge: 'left' });
    expect(patch.lifestyleEnabled).toBeUndefined();
    expect(patch.lifestyleEdge).toBeUndefined();
    // …och ingen disposition bär den heller.
    for (const d of DISPOSITIONS) expect(d.form.lifestyleEnabled).toBeUndefined();
  });

  it('täthet mäts på gapen, inte på spacing-etiketten', () => {
    expect(formAxesOf({ rowGap: 8, columnGap: 8, sectionSpacing: 16 }).density).toBe('tight');
    expect(formAxesOf({ rowGap: 30, columnGap: 26, sectionSpacing: 32 }).density).toBe('expansive');
  });
});

describe('bandet är ett eget objekt (Calle 2026-11-03)', () => {
  it('ett upplägg skriver aldrig kapitelrubrikens presentation', () => {
    // Mätt: Klassiskt rutnät bytte tyst Regel mot ett målat band i mallens mörka färg.
    const patch = formPatchOf({ ...form('classic-grid'), categoryHeaderStyle: 'inline' });
    expect(patch).not.toHaveProperty('categoryHeaderStyle');
    expect(patch.layout).toBe('cards');
  });
  it('presentationen räknas inte som en skillnad en flip gör', () => {
    expect(differingAxes({ categoryHeaderStyle: 'rule' }, { categoryHeaderStyle: 'banner' })).not.toContain('categoryHeader');
  });
});
