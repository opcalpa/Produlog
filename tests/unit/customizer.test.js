import { describe, it, expect } from 'vitest';
import { magicWand, polygonMask, featherMask, maskBounds, maskArea, zoneMask } from '../../src/lib/customizer/mask.js';
import { luminance, zoneShading, paintLayer, hexToRgb, rgbToHex } from '../../src/lib/customizer/paint.js';
import { keyOutBackground, trimTransparent, logoPalette } from '../../src/lib/customizer/logo.js';
import { tileCenters, genericTileSvg } from '../../src/lib/customizer/pattern.js';

// A tiny "photo": white background, a 4×4 grey square at (3,3).
function photo(w = 10, h = 10, fill = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) data.set(fill, p * 4);
  return { width: w, height: h, data };
}
function rect(img, x0, y0, x1, y1, rgba) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) img.data.set(rgba, (y * img.width + x) * 4);
}

describe('mask', () => {
  it('wand fills exactly the connected same-colour region', () => {
    const img = photo(); rect(img, 3, 3, 6, 6, [200, 200, 200, 255]);
    const m = magicWand(img, 4, 4, 10);
    expect(maskArea(m)).toBe(16);
    expect(maskBounds(m, 10, 10)).toEqual({ x: 3, y: 3, w: 4, h: 4 });
  });
  it('wand tolerance lets near colours join (leather grain)', () => {
    const img = photo(); rect(img, 3, 3, 6, 6, [200, 200, 200, 255]); rect(img, 4, 4, 4, 4, [190, 195, 200, 255]);
    expect(maskArea(magicWand(img, 3, 3, 4))).toBe(15);
    expect(maskArea(magicWand(img, 3, 3, 20))).toBe(16);
  });
  it('polygon fill covers a rectangle', () => {
    expect(maskArea(polygonMask(10, 10, [[2, 2], [8, 2], [8, 6], [2, 6]]))).toBe(24);
  });
  it('subtract cuts a polygon out of a wand zone', () => {
    const img = photo(); rect(img, 3, 3, 6, 6, [200, 200, 200, 255]);
    const m = zoneMask(img, { kind: 'wand', seeds: [[4, 4]], tolerance: 10, feather: 0, subtract: [[3, 3], [5, 3], [5, 7], [3, 7]] });
    expect(maskArea(m)).toBe(8);
  });
  it('feather keeps the inside opaque and softens the edge', () => {
    const m = polygonMask(10, 10, [[2, 2], [8, 2], [8, 8], [2, 8]]);
    const f = featherMask(m, 10, 10, 1);
    expect(f[5 * 10 + 5]).toBe(255);
    expect(f[5 * 10 + 1]).toBeGreaterThan(0);
    expect(f[5 * 10 + 1]).toBeLessThan(255);
  });
});

describe('paint: albedo × shading', () => {
  it('recolours a grey tab to the FULL target colour where it is lit', () => {
    const img = photo(); rect(img, 3, 3, 6, 6, [200, 200, 200, 255]);
    const mask = magicWand(img, 4, 4, 10);
    const S = zoneShading(luminance(img), mask);
    const albedo = photo(10, 10, [230, 110, 30, 255]);
    const out = paintLayer({ ...img, data: new Uint8ClampedArray(img.data) }, albedo, mask, S);
    expect(Array.from(out.data.slice((4 * 10 + 4) * 4, (4 * 10 + 4) * 4 + 3))).toEqual([230, 110, 30]);
    // Outside the zone: untouched.
    expect(Array.from(out.data.slice(0, 3))).toEqual([255, 255, 255]);
  });
  it('keeps the photo shadow: a darker pixel in the zone gets a darker colour', () => {
    const img = photo(); rect(img, 3, 3, 6, 6, [200, 200, 200, 255]); rect(img, 5, 5, 5, 5, [150, 150, 150, 255]);
    const mask = magicWand(img, 4, 4, 60);
    const S = zoneShading(luminance(img), mask);
    const out = paintLayer({ ...img, data: new Uint8ClampedArray(img.data) }, photo(10, 10, [200, 100, 40, 255]), mask, S);
    const lit = out.data[(4 * 10 + 4) * 4]; const dark = out.data[(5 * 10 + 5) * 4];
    expect(dark).toBeLessThan(lit);
    expect(dark / lit).toBeCloseTo(150 / 200, 1);
  });
  it('albedo alpha is coverage: a transparent logo pixel leaves the photo', () => {
    const img = photo(); const mask = new Uint8Array(100).fill(255);
    const S = new Float32Array(100).fill(1);
    const out = paintLayer({ ...img, data: new Uint8ClampedArray(img.data) }, photo(10, 10, [0, 0, 0, 0]), mask, S);
    expect(Array.from(out.data.slice(0, 3))).toEqual([255, 255, 255]);
  });
  it('hex round-trips', () => {
    expect(rgbToHex(hexToRgb('#e86a1f'))).toBe('#e86a1f');
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
  });
});

describe('logo', () => {
  it('keys out a white plate and trims to the mark', () => {
    const img = photo(12, 12); rect(img, 4, 3, 7, 8, [232, 106, 31, 255]);
    const keyed = keyOutBackground(img);
    expect(keyed.data[3]).toBe(0);
    expect(keyed.data[(5 * 12 + 5) * 4 + 3]).toBe(255);
    const t = trimTransparent(keyed, 200);
    expect([t.width, t.height]).toEqual([4, 6]);
  });
  it('leaves a logo that already has transparency alone', () => {
    const img = photo(6, 6, [0, 0, 0, 0]); rect(img, 2, 2, 3, 3, [255, 255, 255, 255]);
    expect(keyOutBackground(img).data[(2 * 6 + 2) * 4 + 3]).toBe(255);
  });
  it('palette ranks the club colour before black/white', () => {
    const img = photo(20, 20, [255, 255, 255, 255]); rect(img, 0, 0, 19, 9, [232, 106, 31, 255]);
    const pal = logoPalette(img);
    expect(pal[0].hex).toBe('#e86a1f');
    expect(pal[0].neutral).toBe(false);
  });
});

describe('pattern', () => {
  const box = { x: 0, y: 0, w: 100, h: 100 };
  it('grid covers the zone with one tile per step', () => {
    const t = tileCenters(box, { size: 20, gap: 0, layout: 'grid' });
    const inside = t.filter((c) => c.x >= 0 && c.x <= 100 && c.y >= 0 && c.y <= 100);
    expect(inside.length).toBeGreaterThanOrEqual(25);
  });
  it('half-drop shifts every other column by half a step; brick every other row', () => {
    const hd = tileCenters(box, { size: 20, gap: 0, layout: 'halfdrop' });
    const ys = new Set(hd.map((c) => Math.round(c.y) % 20));
    expect(ys.has(0) && ys.has(10)).toBe(true);
    const br = tileCenters(box, { size: 20, gap: 0, layout: 'brick' });
    const xs = new Set(br.map((c) => Math.round(c.x) % 20));
    expect(xs.has(0) && xs.has(10)).toBe(true);
  });
  it('alternate turns every other tile', () => {
    const t = tileCenters(box, { size: 20, gap: 0, alternate: 180 });
    expect(new Set(t.map((c) => c.rot))).toEqual(new Set([0, 180]));
  });
  it('generic tiles are valid two-colour svg', () => {
    for (const k of ['stripes', 'checks', 'dots', 'diamonds']) {
      const s = genericTileSvg(k, 20, '#123456', '#ffffff');
      expect(s).toMatch(/^<svg/);
      expect(s).toContain('#123456');
    }
  });
});

import { planCustomEdition, skuSuffix } from '../../src/lib/customizer/edition.js';

describe('custom edition = a product row', () => {
  const headers = [
    { name: 'SKU', type: 'text' }, { name: 'Name', type: 'text' },
    { name: 'Image', type: 'image' }, { name: 'Price', type: 'number' },
  ];
  const rows = [
    { id: 'r1', cells: ['TOUR-W', 'Tour Classic White', 'https://cdn/x.jpg', '1200'] },
    { id: 'r2', cells: ['TOUR-W-PINE-HOLLOW-GC', 'taken', '', ''] },
  ];
  it('copies the origin, names it after the customer, empties the image cell', () => {
    const p = planCustomEdition({ headers, rows, originRowId: 'r1', customerName: 'Trackman' });
    expect(p.cells).toEqual(['TOUR-W-TRACKMAN', 'Tour Classic White · Trackman', '', '1200']);
    expect(p.insertAfter).toBe(0);
  });
  it('keeps SKUs unique', () => {
    const p = planCustomEdition({ headers, rows, originRowId: 'r1', customerName: 'Pine Hollow GC' });
    expect(p.sku).toBe('TOUR-W-PINE-HOLLOW-GC-2');
  });
  it('without an origin: an empty row named after the customer', () => {
    const p = planCustomEdition({ headers, rows, customerName: 'Åre GK' });
    expect(p.cells).toEqual(['CUSTOM-ARE-GK', 'Åre GK', '', '']);
    expect(p.insertAfter).toBe(-1);
  });
  it('sku suffix is plain A–Z0–9', () => {
    expect(skuSuffix('Trump International Scotland')).toBe('TRUMP-INTERNATIO');
    expect(skuSuffix('')).toBe('CUSTOM');
  });
});

import { FUNNEL } from '../../src/lib/activation.js';
describe('mätningarna finns i kartan de anropas ur', () => {
  it('custom- och grupperingshändelserna har namn (undefined skickades tyst)', () => {
    expect(FUNNEL.CUSTOM_OPENED).toBe('produlog_custom_opened');
    expect(FUNNEL.CUSTOM_EDITION_SAVED).toBe('produlog_custom_edition_saved');
    expect(FUNNEL.GROUP_BY_CHANGED).toBe('produlog_group_by_changed');
  });
});
