import { describe, it, expect } from 'vitest';
import {
  splitByGroupHeaders, chapterKeyOf, effectiveChapterStyles,
  formSignature, startsNewPage, buildFormRuns, CHAPTER_STYLE_KEYS,
} from '../../src/lib/chapters';

// Kapitelmodellen. Det viktigaste testet är NOLLREGRESSIONEN: utan
// chapterStyles ska hela flödet bli EN körning, alltså exakt dagens paginering.

const P = (id) => ({ id });
const HEAD = (key, level = 0) => ({ id: `h_${key}`, _groupHeader: true, _groupLevel: level, _chapterKey: key });

const FLOW = [
  HEAD('role:category-1::Inomhus'), P('a'), P('b'),
  HEAD('role:category-1::Utomhus'), P('c'), P('d'),
];

const DS = { layout: 'cards', cardsPerRow: 3, rowGap: 20, columnGap: 20, fontFamily: 'Inter' };

describe('splitByGroupHeaders', () => {
  it('en primär header startar ett kapitel', () => {
    const chapters = splitByGroupHeaders(FLOW);
    expect(chapters).toHaveLength(2);
    expect(chapters[0].key).toBe('role:category-1::Inomhus');
    expect(chapters[0].rows.map((r) => r.id)).toEqual(['h_role:category-1::Inomhus', 'a', 'b']);
  });

  it('en UNDERkategori ärver kapitlet — den bryter inte (beslut d)', () => {
    const rows = [HEAD('k::Inomhus'), P('a'), HEAD('k::Lampor', 1), P('b')];
    const chapters = splitByGroupHeaders(rows);
    expect(chapters).toHaveLength(1);
    expect(chapters[0].rows).toHaveLength(4);
  });

  it('rader före första headern bildar ett inledande kapitel utan nyckel', () => {
    const chapters = splitByGroupHeaders([P('x'), HEAD('k::A'), P('y')]);
    expect(chapters[0].key).toBeNull();
    expect(chapters[0].rows.map((r) => r.id)).toEqual(['x']);
  });

  it('ogrupperat flöde = ett kapitel', () => {
    expect(splitByGroupHeaders([P('a'), P('b')])).toHaveLength(1);
    expect(splitByGroupHeaders([])).toEqual([]);
  });

  it('nyckeln är _chapterKey, aldrig den översatta etiketten', () => {
    expect(chapterKeyOf({ _chapterKey: 'role:category-1::Inomhus', categoryName: 'INDOOR' }))
      .toBe('role:category-1::Inomhus');
    expect(chapterKeyOf({ categoryName: 'INDOOR' })).toBeNull();
  });
});

describe('effectiveChapterStyles', () => {
  it('utan kapitelstil returneras dokumentets objekt OFÖRÄNDRAT (samma referens)', () => {
    expect(effectiveChapterStyles(DS, 'k::A')).toBe(DS);
    expect(effectiveChapterStyles(DS, null)).toBe(DS);
  });

  it('formnycklar slår igenom', () => {
    const ds = { ...DS, chapterStyles: { 'k::A': { layout: 'grid', cardsPerRow: 2 } } };
    const eff = effectiveChapterStyles(ds, 'k::A');
    expect(eff.layout).toBe('grid');
    expect(eff.cardsPerRow).toBe(2);
    expect(eff.fontFamily).toBe('Inter'); // dokumentets identitet orörd
  });

  it('IDENTITET kan inte smyga in via en kapitelstil', () => {
    const ds = { ...DS, chapterStyles: { 'k::A': { fontFamily: 'Comic Sans', accentColor: '#f0f' } } };
    const eff = effectiveChapterStyles(ds, 'k::A');
    expect(eff.fontFamily).toBe('Inter');
    expect(eff.accentColor).toBeUndefined();
    expect(CHAPTER_STYLE_KEYS).not.toContain('fontFamily');
    expect(CHAPTER_STYLE_KEYS).not.toContain('accentColor');
  });
});

describe('brytregeln', () => {
  it('samma geometri = ingen brytning; ändrad geometri = brytning', () => {
    expect(startsNewPage(DS, { ...DS })).toBe(false);
    expect(startsNewPage(DS, { ...DS, cardsPerRow: 2 })).toBe(true);
  });

  it('en färgändring bryter INTE sidan', () => {
    expect(formSignature({ ...DS, accentColor: '#f00' })).toBe(formSignature(DS));
  });

  it('första körningen bryter inte', () => {
    expect(startsNewPage(null, DS)).toBe(false);
  });
});

describe('buildFormRuns — nollregressionen', () => {
  it('utan chapterStyles blir hela flödet EN körning', () => {
    const runs = buildFormRuns(FLOW, DS);
    expect(runs).toHaveLength(1);
    expect(runs[0].rows).toHaveLength(6);
    expect(runs[0].chapterKeys).toHaveLength(2);
  });

  it('ett kapitel med egen form bryter ut i en egen körning', () => {
    const ds = { ...DS, chapterStyles: { 'role:category-1::Utomhus': { layout: 'grid', cardsPerRow: 2 } } };
    const runs = buildFormRuns(FLOW, ds);
    expect(runs).toHaveLength(2);
    expect(runs[0].rows.map((r) => r.id)).toEqual(['h_role:category-1::Inomhus', 'a', 'b']);
    expect(runs[1].styles.layout).toBe('grid');
  });

  it('två kapitel med SAMMA egna form delar körning', () => {
    const own = { layout: 'grid', cardsPerRow: 2 };
    const ds = { ...DS, chapterStyles: { 'role:category-1::Inomhus': own, 'role:category-1::Utomhus': { ...own } } };
    expect(buildFormRuns(FLOW, ds)).toHaveLength(1);
  });

  it('tomt flöde ger inga körningar', () => {
    expect(buildFormRuns([], DS)).toEqual([]);
  });
});
