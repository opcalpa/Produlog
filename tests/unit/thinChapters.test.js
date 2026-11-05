import { describe, it, expect } from 'vitest';
import { chapterHeaderStyle, THIN_MAX_ROWS } from '../../src/lib/chapters.js';

// Kort `chapters-thin-pack-rules`, R1 (Calle 2026-11-05): ett kapitel som ryms
// på en rad får den tunna rubriken. Calles villkor: "olika layout-options gör
// att bilderna tar olika storlek" — därför avgörs det mot kapitlets EGNA kort
// per rad, när sidan ritas. Testmatrisen: kort per rad × kapitelstorlek.

const head = (size, key = 'cat::Lampor') => ({ _groupHeader: true, _groupLevel: 0, _chapterKey: key, _chapterSize: size });
const on = (extra = {}) => ({ categoryHeaderStyle: 'overlay', thinChapterHeader: 'inline', ...extra });

describe('chapterHeaderStyle: matrisen kort per rad × kapitelstorlek', () => {
  const cases = [];
  for (const perRow of [2, 3, 4, 5, 6]) {
    for (const size of [1, 3, 5, perRow, perRow + 1, 2 * perRow, 2 * perRow + 1]) {
      cases.push([perRow, size, Math.ceil(size / perRow) <= THIN_MAX_ROWS ? 'rule' : 'overlay']);
    }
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
    expect(chapterHeaderStyle(head(5), ds)).toBe('overlay'); // 3 rader vid 2 per rad
    expect(chapterHeaderStyle(head(5, 'cat::Annat'), ds)).toBe('rule'); // 2 rader vid 4
  });

  it('hennes egen rubrikstil för kapitlet vinner alltid', () => {
    const ds = on({ cardsPerRow: 4, chapterStyles: { 'cat::Lampor': { categoryHeaderStyle: 'banner' } } });
    expect(chapterHeaderStyle(head(1), ds)).toBe('banner');
  });

  it('hjältekortet tar två spalter av första raden', () => {
    expect(chapterHeaderStyle(head(8), on({ cardsPerRow: 4, featuredMode: 'first-in-category' }))).toBe('overlay');
    expect(chapterHeaderStyle(head(7), on({ cardsPerRow: 4, featuredMode: 'first-in-category' }))).toBe('rule');
  });

  it('en redan tunn stil rörs inte, och okänd storlek ger dokumentets stil', () => {
    expect(chapterHeaderStyle(head(1), on({ categoryHeaderStyle: 'inline', cardsPerRow: 4 }))).toBe('inline');
    expect(chapterHeaderStyle(head(0), on({ cardsPerRow: 4 }))).toBe('overlay');
  });
});

describe('R1′: enheten är rader (Fable 2026-11-05)', () => {
  it('Drakenberg 6 · 7 · 4 vid 4 per rad: alla kapitel tunna (var: alla band, tre halvtomma sidor)', () => {
    for (const n of [6, 7, 4]) expect(chapterHeaderStyle(head(n), on({ cardsPerRow: 4 }))).toBe('rule');
  });
  it('ett kapitel som fyller en sida (tre rader) behåller bandet', () => {
    expect(chapterHeaderStyle(head(9), on({ cardsPerRow: 4 }))).toBe('overlay');
    expect(chapterHeaderStyle(head(12), on({ cardsPerRow: 4 }))).toBe('overlay');
  });
});
