import { describe, it, expect } from 'vitest';
import { chapterHeaderStyle } from '../../src/lib/chapters.js';

// Kort `chapters-thin-pack-rules`, R1 (Calle 2026-11-05): ett kapitel som ryms
// på en rad får den tunna rubriken. Calles villkor: "olika layout-options gör
// att bilderna tar olika storlek" — därför avgörs det mot kapitlets EGNA kort
// per rad, när sidan ritas. Testmatrisen: kort per rad × kapitelstorlek.

const head = (size, key = 'cat::Lampor') => ({ _groupHeader: true, _groupLevel: 0, _chapterKey: key, _chapterSize: size });
const on = (extra = {}) => ({ categoryHeaderStyle: 'overlay', thinChapterHeader: 'inline', ...extra });

describe('chapterHeaderStyle: matrisen kort per rad × kapitelstorlek', () => {
  const cases = [];
  for (const perRow of [2, 3, 4, 5, 6]) {
    for (const size of [1, 3, 5, perRow, perRow + 1]) cases.push([perRow, size, size <= perRow ? 'inline' : 'overlay']);
  }
  it.each(cases)('%i per rad, %i produkter → %s', (perRow, size, want) => {
    expect(chapterHeaderStyle(head(size), on({ cardsPerRow: perRow }))).toBe(want);
  });
});

describe('chapterHeaderStyle: vad som vinner', () => {
  it('av som standard: befintliga kataloger ser ut som förut', () => {
    expect(chapterHeaderStyle(head(1), { categoryHeaderStyle: 'overlay', cardsPerRow: 4 })).toBe('overlay');
    expect(chapterHeaderStyle(head(1), on({ thinChapterHeader: 'band', cardsPerRow: 4 }))).toBe('overlay');
  });

  it('kapitlets egna kort per rad gäller, inte dokumentets', () => {
    const ds = on({ cardsPerRow: 4, chapterStyles: { 'cat::Lampor': { cardsPerRow: 2 } } });
    expect(chapterHeaderStyle(head(3), ds)).toBe('overlay'); // 3 > 2 i det här kapitlet
    expect(chapterHeaderStyle(head(3, 'cat::Annat'), ds)).toBe('inline');
  });

  it('hennes egen rubrikstil för kapitlet vinner alltid', () => {
    const ds = on({ cardsPerRow: 4, chapterStyles: { 'cat::Lampor': { categoryHeaderStyle: 'banner' } } });
    expect(chapterHeaderStyle(head(1), ds)).toBe('banner');
  });

  it('hjältekortet tar två spalter av första raden', () => {
    expect(chapterHeaderStyle(head(4), on({ cardsPerRow: 4, featuredMode: 'first-in-category' }))).toBe('overlay');
    expect(chapterHeaderStyle(head(3), on({ cardsPerRow: 4, featuredMode: 'first-in-category' }))).toBe('inline');
  });

  it('en redan tunn stil rörs inte, och okänd storlek ger dokumentets stil', () => {
    expect(chapterHeaderStyle(head(1), on({ categoryHeaderStyle: 'rule', cardsPerRow: 4 }))).toBe('rule');
    expect(chapterHeaderStyle(head(0), on({ cardsPerRow: 4 }))).toBe('overlay');
  });
});
