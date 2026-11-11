// Kort custom-kit-drag-to-part: SAM's three answers → the distinct parts, smallest first.
import { describe, it, expect } from 'vitest';
import { partChoices } from '../../src/lib/customizer/contour.js';
import { polygonMask, maskArea } from '../../src/lib/customizer/mask.js';

const W = 200; const H = 200;
const box = (s) => { const m = polygonMask(W, H, [[100 - s, 100 - s], [100 + s, 100 - s], [100 + s, 100 + s], [100 - s, 100 + s]]); const b = m.map((v) => (v > 127 ? 255 : 0)); return { mask: b, area: maskArea(b), score: 0.9 }; };

describe('partChoices', () => {
  it('sorts by size and keeps the place of the AI favourite', () => {
    const { polys, index } = partChoices([box(60), box(15), box(30)], 2, W, H, [100, 100]);
    expect(polys).toHaveLength(3);
    expect(index).toBe(1); // the middle one was the favourite
    const width = (p) => Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0]));
    expect(width(polys[0])).toBeLessThan(width(polys[1]));
    expect(width(polys[1])).toBeLessThan(width(polys[2]));
  });
  it('two answers of nearly the same size are one part; the whole picture is no part', () => {
    const { polys, index } = partChoices([box(30), box(31), box(99)], 1, W, H, [100, 100]);
    expect(polys).toHaveLength(1);
    expect(index).toBe(0);
  });
  it('a favourite that is most of the product gives way to the next smaller part', () => {
    const cands = [box(15), box(30), box(60)];
    const { polys, index } = partChoices(cands, 2, W, H, [100, 100], { productArea: cands[2].area * 1.1 });
    expect(polys).toHaveLength(3);
    expect(index).toBe(1);
  });
  it('nothing found gives nothing', () => {
    expect(partChoices([{ mask: new Uint8Array(W * H), area: 0, score: 0 }], 0, W, H).polys).toEqual([]);
  });
});
