// Kort custom-stripes-are-lines (Calle 2026-11-12): stripes are whole lines at any spacing.
import { describe, it, expect } from 'vitest';
import { lineTiling, tileCenters, genericTileSvg, LINE_TILES } from '../../src/lib/customizer/pattern.js';

describe('lineTiling', () => {
  it('Storlek is the thickness, Avstånd the air, and the tiles touch along the line', () => {
    const { thickness, step, tiling } = lineTiling({ tile: 'stripes', size: 73, gap: 44, layout: 'brick', alternate: 90 });
    expect(thickness).toBe(73);
    expect(step).toBe(117);
    expect(tiling).toMatchObject({ size: 117, gap: 0, layout: 'grid', alternate: 0 });
    const t = tileCenters({ x: 0, y: 0, w: 1000, h: 600 }, tiling);
    const row = t.filter((c) => c.j === 0).sort((a, b) => a.x - b.x);
    for (let k = 1; k < row.length; k++) expect(row[k].x - row[k - 1].x).toBeCloseTo(117, 5);
  });
  it('an old recipe with a gap of 0 keeps its look: thickness = size, one step = size + 1', () => {
    expect(lineTiling({ tile: 'stripes', size: 40, gap: 0 }).step).toBe(41);
  });
  it('waves are three steps long; both are line motifs', () => {
    expect(lineTiling({ tile: 'waves', size: 20, gap: 20 }).length).toBe(120);
    expect(LINE_TILES).toEqual(['stripes', 'waves']);
  });
  it('the stripe tile is a full-width band, the wave tile a closed path', () => {
    expect(genericTileSvg('stripes', 100, '#c00', 'none', { thickness: 60, length: 100 })).toContain('width="100" height="60"');
    expect(genericTileSvg('waves', 40, '#c00', 'none', { thickness: 10, length: 120, amp: 1 })).toMatch(/<path d="M[^"]+Z"/);
  });
});
