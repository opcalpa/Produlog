// Kort custom-area-shape-sliders: Rundare keeps the area, Större stops at the
// neighbours and the product, 0 = as drawn, and old recipes give the same mask.
import { describe, it, expect } from 'vitest';
import { refineMask, polygonMask, maskArea, zoneMask, zoneShape, zoneEdge } from '../../src/lib/customizer/mask.js';
import { createPhotoCache } from '../../src/lib/customizer/compose.js';

const W = 400; const H = 300;
const bin = (m) => m.map((v) => (v > 127 ? 255 : 0));
const area = (m) => maskArea(bin(m));
const rect = polygonMask(W, H, [[100, 80], [300, 80], [300, 220], [100, 220]]);
// A wobbly hand-drawn blob: a circle with a 3 px wobble.
const blob = polygonMask(W, H, Array.from({ length: 40 }, (_, i) => {
  const t = (i / 40) * Math.PI * 2; const r = 90 + (i % 2 ? 3 : -3);
  return [200 + r * Math.cos(t), 150 + r * Math.sin(t)];
}));

describe('refineMask', () => {
  it('0 and 0 = exactly the drawn shape', () => {
    expect(refineMask(rect, W, H, { round: 0, grow: 0 })).toEqual(bin(rect));
  });
  it('Rundare keeps the area within 0,5 % at every setting, square and round', () => {
    for (const m of [rect, blob]) {
      const a = area(m);
      for (const round of [0.2, 0.5, 1]) {
        const out = refineMask(m, W, H, { round });
        expect(Math.abs(maskArea(out) - a) / a).toBeLessThan(0.005);
      }
    }
  });
  it('Rundare rounds a corner', () => {
    const out = refineMask(rect, W, H, { round: 1 });
    expect(out[81 * W + 101]).toBe(0); // the corner pixel is gone
    expect(out[150 * W + 200]).toBe(255); // the middle stays
  });
  it('Större grows, Mindre shrinks', () => {
    const a = area(rect);
    expect(maskArea(refineMask(rect, W, H, { grow: 1 }))).toBeGreaterThan(a);
    expect(maskArea(refineMask(rect, W, H, { grow: -1 }))).toBeLessThan(a);
  });
  it('Större never enters a neighbour and never leaves the product', () => {
    const neighbour = polygonMask(W, H, [[302, 80], [380, 80], [380, 220], [302, 220]]);
    const product = polygonMask(W, H, [[20, 70], [395, 70], [395, 290], [20, 290]]);
    const out = refineMask(rect, W, H, { grow: 1, round: 0.5 }, { product, others: [neighbour] });
    for (let p = 0; p < out.length; p++) {
      if (!out[p]) continue;
      expect(neighbour[p] > 127).toBe(false);
      if (!(rect[p] > 127)) expect(product[p] > 127).toBe(true);
    }
    expect(out[150 * W + 97]).toBe(255); // it did grow to the left, inside the product
    expect(out[75 * W + 200]).toBe(255); // and up to the product's edge
    expect(out[68 * W + 200]).toBe(0); // but not past it
  });
  it('a patch drawn on another area grows within it (UX-rond 2026-11-12: +100 did nothing)', () => {
    const patch = polygonMask(W, H, [[170, 130], [230, 130], [230, 170], [170, 170]]);
    const side = polygonMask(W, H, [[40, 60], [360, 60], [360, 240], [40, 240]]);
    const out = refineMask(patch, W, H, { grow: 1 }, { others: [side] });
    expect(maskArea(out)).toBeGreaterThan(area(patch) * 1.2);
  });
});

describe('zoneMask with the sliders', () => {
  const img = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4).fill(200) };
  const zone = { id: 'z1', kind: 'poly', combine: true, pts: [[100, 80], [300, 80], [300, 220], [100, 220]], edge: 'print' };
  it('a recipe without round/grow gives the same mask as before', () => {
    expect(zoneMask(img, zone)).toEqual(zoneEdge(zoneShape(img, zone), W, H, zone));
    expect(Math.abs(maskArea(bin(zoneMask(img, zone))) - area(zoneShape(img, zone)))).toBeLessThan(10);
  });
  it('the cache stops Större at the other zones and updates when they move', () => {
    const cache = createPhotoCache(img);
    const other = { id: 'z2', kind: 'poly', combine: true, pts: [[305, 80], [380, 80], [380, 220], [305, 220]], edge: 'print' };
    const grown = { ...zone, grow: 1 };
    cache.context = { zones: [grown, other], product: null };
    const a = cache.zone(grown).mask;
    expect(a[150 * W + 310] > 127).toBe(false);
    const moved = { ...other, pts: [[340, 80], [380, 80], [380, 220], [340, 220]] };
    cache.context = { zones: [grown, moved], product: null };
    const b = cache.zone(grown).mask;
    expect(b[150 * W + 304] > 127).toBe(true);
  });
});
