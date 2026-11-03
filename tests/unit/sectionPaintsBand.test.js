import { describe, it, expect } from 'vitest';
import { sectionPaintsBand } from '../../src/lib/sectionStyles';
import { categoryHeaderTextBg } from '../../src/components/catalog/CategoryHeader';

// Inspektorn visar BG bara där bandet faktiskt målas (Calle 2026-11-03: BG
// #4a4a4a och Färg #ffffff stod under Regel, där ingen av dem nådde sidan).
describe('sectionPaintsBand', () => {
  it('kortläget målar Inline, Redaktionell, Överlägg och Helsida', () => {
    for (const v of ['inline', 'editorial', 'overlay', 'full-page']) expect(sectionPaintsBand(v)).toBe(true);
    for (const v of ['rule', 'numbered', 'banner']) expect(sectionPaintsBand(v)).toBe(false);
  });
  it('tabelläget målar bara Banner', () => {
    expect(sectionPaintsBand('banner', { renderer: 'table' })).toBe(true);
    expect(sectionPaintsBand('inline', { renderer: 'table' })).toBe(false);
  });
  it('underkategorins BG läses av ingen renderare', () => {
    expect(sectionPaintsBand('inline', { isSub: true })).toBe(false);
  });
  it('renderaren och panelen delar regeln', () => {
    expect(categoryHeaderTextBg({ categoryHeaderStyle: 'rule', groupHeaderBg: '#4a4a4a' })).toBe('#ffffff');
    expect(categoryHeaderTextBg({ categoryHeaderStyle: 'inline', groupHeaderBg: '#4a4a4a' })).toBe('#4a4a4a');
  });
});
