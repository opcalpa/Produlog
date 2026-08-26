import { describe, it, expect } from 'vitest';
import { formAxesOf, differingAxes, flipCandidates, formPatchOf } from '../../src/lib/chapterFlips';
import { CATALOG_TEMPLATES } from '../../src/data/catalogTemplates';

const byId = (id) => CATALOG_TEMPLATES.find((t) => t.id === id).styles;

describe('chapterFlips', () => {
  it('en flip måste synas — minst tre formaxlar skiljer', () => {
    const cands = flipCandidates(byId('nordic-grid'));
    expect(cands.length).toBeGreaterThan(0);
    for (const c of cands) expect(c.axes.length).toBeGreaterThanOrEqual(3);
  });

  it('mest OLIK först — inte närmast (annars ser man ingen skillnad)', () => {
    const cands = flipCandidates(byId('nordic-grid'), { limit: 5 });
    const counts = cands.map((c) => c.axes.length);
    expect([...counts].sort((a, b) => b - a)).toEqual(counts);
  });

  it('erbjuder aldrig kapitlets egen form som flip', () => {
    const cands = flipCandidates(byId('luxury-noir'), { limit: 8 });
    expect(cands.map((c) => c.id)).not.toContain('luxury-noir');
  });

  it('tabell och editorial står utanför v1', () => {
    const cands = flipCandidates(byId('nordic-grid'), { limit: 20 });
    const layouts = cands.map((c) => CATALOG_TEMPLATES.find((t) => t.id === c.id).styles.layout);
    expect(layouts).not.toContain('table');
    expect(layouts).not.toContain('editorial');
  });

  it('patchen bär FORM — aldrig identitet, aldrig papper', () => {
    const patch = formPatchOf(byId('monochrome-lookbook'));
    expect(patch.layout).toBeDefined();
    expect(patch.productImageRatio).toBe('16:9');
    expect(patch.fontFamily).toBeUndefined();
    expect(patch.accentColor).toBeUndefined();
    expect(patch.catalogBgColor).toBeUndefined();
    expect(patch.pageMargin).toBeUndefined();
  });

  it('täthet mäts på gapen, inte på spacing-etiketten', () => {
    expect(formAxesOf({ rowGap: 8, columnGap: 8, sectionSpacing: 16 }).density).toBe('tight');
    expect(formAxesOf({ rowGap: 30, columnGap: 26, sectionSpacing: 32 }).density).toBe('expansive');
  });

  it('kort-per-rad är irrelevant för tabell/editorial', () => {
    expect(formAxesOf({ layout: 'table', cardsPerRow: 3 }).perRow).toBe('-');
  });

  it('identiska former ger noll skillnad', () => {
    expect(differingAxes(byId('nordic-grid'), byId('nordic-grid'))).toEqual([]);
  });
});
