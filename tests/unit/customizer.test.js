import { describe, it, expect } from 'vitest';
import { magicWand, polygonMask, featherMask, maskBounds, maskArea, zoneMask, applyStrokes, brushCoverage, hitNodes, colourAgreement, chooseTool, zoneParts } from '../../src/lib/customizer/mask.js';
import { emptyHistory, record, undo, redo, HISTORY_LIMIT } from '../../src/lib/customizer/history.js';
import { luminance, zoneShading, paintLayer, hexToRgb, rgbToHex } from '../../src/lib/customizer/paint.js';
import { keyOutBackground, trimTransparent, logoPalette } from '../../src/lib/customizer/logo.js';
import { tileCenters, genericTileSvg, tileInside, wholeTiles } from '../../src/lib/customizer/pattern.js';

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
  // Kort custom-whole-motifs: a club's logo pattern never shows half a logo.
  it('"Bara hela motiv": no kept tile crosses the zone edge, even a wide logo', () => {
    const W = 200; const H = 200;
    const mask = new Uint8Array(W * H);
    // An odd zone: a slanted band, like the side panel of a shoe.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > 30 + x * 0.3 && y < 140 + x * 0.1) mask[y * W + x] = 255;
    const bounds = { x: 0, y: 30, w: 200, h: 130 };
    const layer = { size: 30, gap: 8, layout: 'grid', angle: 0, alternate: 0 };
    const tw = 30; const th = 12; // a wide wordmark
    const all = tileCenters(bounds, layer);
    const cut = all.filter((t) => { const f = tileInside(t, tw, th, mask, W, H); return f > 0 && f < 0.95; });
    expect(cut.length).toBeGreaterThan(0); // the plain lattice does cut logos
    const whole = wholeTiles(bounds, layer, { tw, th, mask, w: W, h: H });
    expect(whole.length).toBeGreaterThan(5);
    for (const t of whole) expect(tileInside(t, tw, th, mask, W, H)).toBeGreaterThanOrEqual(0.95);
    // Same recipe, same tiles.
    expect(wholeTiles(bounds, layer, { tw, th, mask, w: W, h: H })).toEqual(whole);
  });
  it('"Bara hela motiv" slides the lattice to fit at least as many as the fixed one', () => {
    const W = 100; const H = 100;
    const mask = new Uint8Array(W * H);
    for (let y = 20; y < 75; y++) for (let x = 10; x < 95; x++) mask[y * W + x] = 255;
    const bounds = { x: 10, y: 20, w: 85, h: 55 };
    const layer = { size: 20, gap: 6, layout: 'brick', angle: 15, alternate: 0 };
    const fixed = tileCenters(bounds, layer).filter((t) => tileInside(t, 20, 20, mask, W, H) >= 0.95);
    expect(wholeTiles(bounds, layer, { tw: 20, th: 20, mask, w: W, h: H }).length).toBeGreaterThanOrEqual(fixed.length);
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
    expect(p.cells).toEqual(['TOUR-W-TRACKMAN', 'Tour Classic White · Trackman', '', '1200', 'Trackman']);
    expect(p.insertAfter).toBe(0);
  });
  it('keeps SKUs unique', () => {
    const p = planCustomEdition({ headers, rows, originRowId: 'r1', customerName: 'Pine Hollow GC' });
    expect(p.sku).toBe('TOUR-W-PINE-HOLLOW-GC-2');
  });
  it('without an origin: an empty row named after the customer', () => {
    const p = planCustomEdition({ headers, rows, customerName: 'Åre GK' });
    expect(p.cells).toEqual(['CUSTOM-ARE-GK', 'Åre GK', '', '', 'Åre GK']);
    expect(p.insertAfter).toBe(-1);
  });
  it('from a pasted product page: the page\'s name and SKU lead', () => {
    const p = planCustomEdition({ headers, rows, customerName: 'Trackman', source: { name: 'Tour Mid Navy', sku: 'TM-N' } });
    expect(p.cells).toEqual(['TM-N-TRACKMAN', 'Tour Mid Navy · Trackman', '', '', 'Trackman']);
  });
  it('the first edition adds the Custom column with the customer\'s name; the next reuses it (kort custom-edition-column)', () => {
    const first = planCustomEdition({ headers, rows, originRowId: 'r1', customerName: 'Trackman' });
    expect(first.newHeader).toMatchObject({ name: 'Custom', role: 'custom-edition', type: 'text' });
    expect(first.customColumn).toBe(4);
    const h2 = [...headers, first.newHeader];
    const r2 = [...rows.map((r) => ({ ...r, cells: [...r.cells, ''] })), { id: 'c1', cells: first.cells }];
    const second = planCustomEdition({ headers: h2, rows: r2, originRowId: 'c1', customerName: 'Åre GK' });
    expect(second.newHeader).toBeNull();
    expect(second.cells[4]).toBe('Åre GK');
    expect(second.cells).toHaveLength(5);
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

describe('pensel: en zon är dragen, inte pixlarna', () => {
  it('coverage is full inside the hard core and fades to the edge', () => {
    expect(brushCoverage(0, 10, 0.5)).toBe(1);
    expect(brushCoverage(5, 10, 0.5)).toBe(1);
    expect(brushCoverage(7.5, 10, 0.5)).toBeCloseTo(0.5);
    expect(brushCoverage(10, 10, 0.5)).toBe(0);
    expect(brushCoverage(9.9, 10, 0)).toBe(1);
  });
  it('an add stroke paints a band, an erase stroke cuts it again', () => {
    const w = 40; const h = 20;
    const m = new Uint8Array(w * h);
    applyStrokes(m, w, h, [{ mode: 'add', size: 8, softness: 0, pts: [[5, 10], [35, 10]] }]);
    expect(m[10 * w + 20]).toBe(255);
    expect(m[2 * w + 20]).toBe(0);
    applyStrokes(m, w, h, [{ mode: 'erase', size: 8, softness: 0, pts: [[20, 10]] }]);
    expect(m[10 * w + 20]).toBe(0);
    expect(m[10 * w + 30]).toBe(255);
  });
  it('a zone from the whole product is the product, and an erase stroke takes from it (kort custom-zone-from-product)', () => {
    const img = photo(30, 30);
    rect(img, 5, 5, 24, 24, [120, 120, 120, 255]);
    const whole = zoneMask(img, { kind: 'paint', combine: true, base: 'product', feather: 0, strokes: [] });
    expect(whole[10 * 30 + 10]).toBe(255);
    expect(whole[2 * 30 + 2]).toBe(0);
    const cut = zoneMask(img, { kind: 'paint', combine: true, base: 'product', feather: 0, strokes: [{ mode: 'erase', size: 8, softness: 0, pts: [[20, 20]] }] });
    expect(cut[20 * 30 + 20]).toBe(0);
    expect(cut[8 * 30 + 8]).toBe(255);
    expect(zoneParts({ kind: 'paint', combine: true, base: 'product' }).base).toBe(1);
  });
  it('a paint zone is only its strokes; a wand zone is corrected by them', () => {
    const img = photo(30, 30);
    rect(img, 5, 5, 14, 14, [120, 120, 120, 255]);
    const paint = zoneMask(img, { kind: 'paint', feather: 0, strokes: [{ mode: 'add', size: 6, softness: 0, pts: [[22, 22]] }] });
    expect(paint[22 * 30 + 22]).toBe(255);
    expect(paint[10 * 30 + 10]).toBe(0);
    const wand = zoneMask(img, { kind: 'wand', seeds: [[10, 10]], tolerance: 10, feather: 0,
      strokes: [{ mode: 'erase', size: 4, softness: 0, pts: [[10, 10]] }, { mode: 'add', size: 4, softness: 0, pts: [[22, 22]] }] });
    expect(wand[10 * 30 + 10]).toBe(0);     // erased hole
    expect(wand[6 * 30 + 6]).toBe(255);     // rest of the wand area stays
    expect(wand[22 * 30 + 22]).toBe(255);   // painted outside the wand
  });
  it('the tools add up: clicks, outline and strokes are one area (custom-tools-add-up)', () => {
    const img = photo(30, 30);
    rect(img, 2, 2, 8, 8, [120, 120, 120, 255]);
    const z = { kind: 'paint', combine: true, feather: 0, seeds: [[4, 4]], tolerance: 10,
      pts: [[20, 20], [27, 20], [27, 27], [20, 27]],
      strokes: [{ mode: 'add', size: 4, softness: 0, pts: [[14, 4]] }, { mode: 'erase', size: 2, softness: 0, pts: [[23, 23]] }] };
    const m = zoneMask(img, z);
    expect(m[4 * 30 + 4]).toBe(255);    // the clicked area stays when the brush is in the hand
    expect(m[25 * 30 + 25]).toBe(255);  // the outline too
    expect(m[4 * 30 + 14]).toBe(255);   // painted on top
    expect(m[23 * 30 + 23]).toBe(0);    // erased from the outline
    expect(zoneParts(z)).toEqual({ pts: 4, seeds: 1, strokes: 2 });
  });
  it('an old zone draws only its own kind, and switching tools does not change the picture', () => {
    const img = photo(30, 30);
    rect(img, 2, 2, 8, 8, [120, 120, 120, 255]);
    // A wand zone the AI turned into an outline keeps its old clicks hidden.
    const old = { kind: 'poly', feather: 0, seeds: [[4, 4]], tolerance: 10, pts: [[20, 20], [27, 20], [27, 27], [20, 27]] };
    const before = Array.from(zoneMask(img, old));
    expect(before[4 * 30 + 4]).toBe(0);
    const switched = { ...old, ...chooseTool(old, 'paint') };
    expect(switched.seeds).toEqual([]);
    expect(Array.from(zoneMask(img, switched))).toEqual(before);
    expect(zoneParts(old)).toEqual({ pts: 4, seeds: 0, strokes: 0 });
  });
  it('same strokes = same mask (recipe stays deterministic)', () => {
    const img = photo(20, 20);
    const z = { kind: 'paint', feather: 1, strokes: [{ mode: 'add', size: 7, softness: 0.6, pts: [[3, 3], [16, 12]] }] };
    expect(Array.from(zoneMask(img, z))).toEqual(Array.from(zoneMask(img, structuredClone(z))));
  });
});

describe('punkterna: klick tar bort, kant lägger till', () => {
  const pts = [[0, 0], [100, 0], [100, 100], [0, 100]];
  it('hits a point within the radius', () => {
    expect(hitNodes(pts, 103, 2, 8)).toEqual({ type: 'node', index: 1 });
  });
  it('hits an edge between two points, inserting before the second', () => {
    expect(hitNodes(pts, 50, 3, 8)).toEqual({ type: 'edge', index: 1 });
    expect(hitNodes(pts, 2, 50, 8)).toEqual({ type: 'edge', index: 4 }); // closing edge 3→0
  });
  it('an open list has no closing edge, and empty space is null', () => {
    expect(hitNodes(pts, 2, 50, 8, false)).toBeNull();
    expect(hitNodes(pts, 50, 50, 8)).toBeNull();
  });
});

describe('ångra/gör om', () => {
  it('records, undoes and redoes whole recipes', () => {
    let h = emptyHistory();
    h = record(h, { v: 1 }, { now: 0 });
    h = record(h, { v: 2 }, { now: 1000 });
    let r = undo(h, { v: 3 });
    expect(r.recipe).toEqual({ v: 2 });
    r = undo(r.history, r.recipe);
    expect(r.recipe).toEqual({ v: 1 });
    expect(undo(r.history, r.recipe)).toBeNull();
    const f = redo(r.history, r.recipe);
    expect(f.recipe).toEqual({ v: 2 });
  });
  it('a slider drag (same key, quick) is one step; a new change clears redo', () => {
    let h = emptyHistory();
    h = record(h, { v: 0 }, { key: 'layer:a:size', now: 0 });
    h = record(h, { v: 1 }, { key: 'layer:a:size', now: 100 });
    h = record(h, { v: 2 }, { key: 'layer:a:size', now: 200 });
    expect(h.past).toEqual([{ v: 0 }]);
    h = record(h, { v: 3 }, { key: 'layer:a:size', now: 2000 }); // a later drag = a new step
    expect(h.past.length).toBe(2);
    const u = undo(h, { v: 4 });
    const h2 = record(u.history, u.recipe, { now: 3000 });
    expect(h2.future).toEqual([]);
  });
  it('keeps at most HISTORY_LIMIT steps', () => {
    let h = emptyHistory();
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) h = record(h, { v: i }, { now: i * 1000 });
    expect(h.past.length).toBe(HISTORY_LIMIT);
    expect(h.past[0]).toEqual({ v: 10 });
  });
});

import { componentAt, traceOutline, simplifyClosed, maskToPolygon } from '../../src/lib/customizer/contour.js';
import { polygonMask as polyMask2, maskArea as area2 } from '../../src/lib/customizer/mask.js';

describe('AI-zoner: masken blir en redigerbar kontur', () => {
  const W = 60; const H = 40;
  const blob = (x0, y0, x1, y1, m = new Uint8Array(W * H)) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * W + x] = 255; return m; };
  it('picks the component the click sits in, else the largest', () => {
    const m = blob(2, 2, 10, 10); blob(30, 5, 55, 35, m);
    expect(area2(componentAt(m, W, H, [[5, 5]]))).toBe(81);
    expect(area2(componentAt(m, W, H, [[20, 20]]))).toBe(26 * 31);
    expect(componentAt(new Uint8Array(W * H), W, H, [])).toBeNull();
  });
  it('traces a rectangle all the way round', () => {
    const ring = traceOutline(blob(10, 10, 19, 14), W, H);
    expect(ring.length).toBe(2 * 10 + 2 * 5 - 4);
    expect(ring[0]).toEqual([10, 10]);
  });
  it('simplifies a rectangle to its four corners', () => {
    const ring = traceOutline(blob(10, 10, 19, 14), W, H);
    expect(simplifyClosed(ring, 0.5).length).toBe(4);
  });
  it('the polygon covers what the AI found (same area, give or take the edge)', () => {
    // An L-shape: the hard case for a tracer.
    const m = blob(5, 5, 40, 12); blob(5, 13, 14, 35, m);
    const poly = maskToPolygon(m, W, H, [[8, 8]]);
    const back = polyMask2(W, H, poly);
    const a = area2(m); const b = area2(back);
    expect(Math.abs(a - b) / a).toBeLessThan(0.12);
    expect(poly.length).toBeLessThanOrEqual(12);
  });
  it('caps the number of points', () => {
    const m = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 30, y - 20) < 17 + 2 * Math.sin(x)) m[y * W + x] = 255;
    expect(maskToPolygon(m, W, H, [[30, 20]], { maxPts: 10 }).length).toBeLessThanOrEqual(10);
  });
});

import { depthFromGray, normalsFromDepth, warpAlbedo, shadeBySurface } from '../../src/lib/customizer/surface.js';

describe('formen: mönstret böjer sig efter djupkartan', () => {
  const W = 40; const H = 20;
  // A horizontal cylinder bulging towards the viewer: nearest along x = 20.
  const cyl = () => { const g = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round(255 * Math.sqrt(Math.max(0, 1 - ((x - 20) / 20) ** 2))); g.data.set([v, v, v, 255], (y * W + x) * 4); }
    return g; };
  it('normals point out to the sides of a bulge and straight at the middle', () => {
    const N = normalsFromDepth(depthFromGray(cyl()), W, H, { blur: 1 });
    const nx = (x) => N[(10 * W + x) * 3];
    expect(nx(30)).toBeGreaterThan(0.2);   // right flank faces right
    expect(nx(8)).toBeLessThan(-0.2);      // left flank faces left
    expect(Math.abs(nx(20))).toBeLessThan(0.1);
  });
  it('warp compresses a stripe pattern towards the flanks', () => {
    const N = normalsFromDepth(depthFromGray(cyl()), W, H, { blur: 1 });
    const stripes = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) stripes.data.set(x % 4 < 2 ? [0, 0, 0, 255] : [255, 255, 255, 255], (y * W + x) * 4);
    const flat = warpAlbedo(stripes, N, 0);
    expect(Array.from(flat.data)).toEqual(Array.from(stripes.data));
    const bent = warpAlbedo(stripes, N, 4);
    // Same pixels in the middle, moved on the flank.
    const px = (img, x) => img.data[(10 * W + x) * 4];
    expect(px(bent, 20)).toBe(px(stripes, 20));
    let moved = 0; for (let x = 26; x < 36; x++) if (px(bent, x) !== px(stripes, x)) moved++;
    expect(moved).toBeGreaterThan(2);
  });
  it('shading darkens the side facing away from the light (light from upper left)', () => {
    const N = normalsFromDepth(depthFromGray(cyl()), W, H, { blur: 1 });
    const mask = new Uint8Array(W * H).fill(255);
    const S = shadeBySurface(new Float32Array(W * H).fill(1), N, mask, 0.6);
    expect(S[10 * W + 32]).toBeLessThan(S[10 * W + 8]);
    expect(Array.from(shadeBySurface(new Float32Array(4).fill(1), N, mask, 0))).toEqual([1, 1, 1, 1]);
  });
});

import { logoDrift, DRIFT_LIMIT } from '../../src/lib/customizer/paint.js';

describe('AI-finishen: loggan kontrolleras efteråt', () => {
  const img = (rgb) => { const d = new Uint8ClampedArray(4 * 4 * 4); for (let p = 0; p < 16; p++) d.set([...rgb, 255], p * 4); return { width: 4, height: 4, data: d }; };
  const mask = new Uint8Array(16).fill(255);
  it('a light change in the logo zone passes', () => {
    expect(logoDrift(img([31, 58, 95]), img([40, 66, 101]), mask)).toBeLessThan(DRIFT_LIMIT);
  });
  it('a redrawn logo (navy → black) is caught', () => {
    expect(logoDrift(img([31, 58, 95]), img([10, 10, 10]), mask)).toBeGreaterThan(DRIFT_LIMIT);
  });
  it('only the masked pixels count', () => {
    const m = new Uint8Array(16); m[0] = 255;
    const a = img([0, 0, 0]); const b = img([255, 255, 255]); b.data.set([0, 0, 0, 255], 0);
    expect(logoDrift(a, b, m)).toBe(0);
  });
});

import { nearestAspect, padToAspect } from '../../src/lib/customizer/paint.js';
describe('AI-finishen: bilden skickas i modellens format och klipps tillbaka', () => {
  it('picks the nearest model ratio', () => {
    expect(nearestAspect(1638, 2048)).toBe('4:5');
    expect(nearestAspect(1000, 1000)).toBe('1:1');
    expect(nearestAspect(1920, 1000)).toBe('16:9');
  });
  it('pads to exactly that ratio, centred', () => {
    const a = padToAspect(1638, 2048, '4:5');           // the shoe photo
    expect(a.W / a.H).toBeCloseTo(896 / 1152, 3);        // the size Gemini really answers in
    expect(a.W).toBe(1638); expect(a.y).toBeGreaterThan(0); // wider than 0.778 → padded top and bottom
    expect(padToAspect(200, 100, '1:1')).toMatchObject({ W: 200, H: 200, x: 0, y: 50 });
  });
});

import { zoneAtPoint } from '../../src/lib/customizer/mask.js';

describe('loggan följer draget (custom-logo-follows-drop)', () => {
  const W = 20; const H = 10;
  const side = new Uint8Array(W * H).fill(255); // the whole side
  const heel = new Uint8Array(W * H);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) heel[y * W + x] = 255; // small tab inside it
  const entries = [{ id: 'side', mask: side }, { id: 'heel', mask: heel }];
  it('picks the most specific (smallest) zone under the point', () => {
    expect(zoneAtPoint(entries, W, H, 2, 2)).toBe('heel');
    expect(zoneAtPoint(entries, W, H, 15, 8)).toBe('side');
  });
  it('is null outside every zone and outside the photo', () => {
    expect(zoneAtPoint([{ id: 'heel', mask: heel }], W, H, 15, 8)).toBe(null);
    expect(zoneAtPoint(entries, W, H, -5, 2)).toBe(null);
  });
});

import { seamShade, crispEdge } from '../../src/lib/customizer/mask.js';

describe('kanten: tryckt, under söm, mjuk (custom-edge-treatment)', () => {
  const W = 40; const H = 30;
  const square = new Uint8Array(W * H);
  for (let y = 5; y < 25; y++) for (let x = 5; x < 35; x++) square[y * W + x] = 255;
  it('under söm: darkest at the edge, gone a few px in', () => {
    const s = seamShade(square, W, H, 4, 0.35);
    expect(s[15 * W + 5]).toBeLessThan(0.7);          // on the edge
    expect(s[15 * W + 6]).toBeGreaterThan(s[15 * W + 5]); // one in: lighter
    expect(s[15 * W + 20]).toBe(1);                     // the inside: untouched
    expect(s[2 * W + 2]).toBe(1);                       // outside: untouched
    expect(1 - s[15 * W + 5]).toBeGreaterThanOrEqual(0.08);
  });
  it('tryckt: the edge ramp is at most ~1 px, still not binary', () => {
    const ramp = new Uint8Array([0, 60, 128, 200, 255]);
    expect(Array.from(crispEdge(ramp))).toEqual([0, 0, 128, 255, 255]);
  });
  it('a zone without the key renders exactly as before', () => {
    const img = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4).fill(255) };
    const z = { kind: 'poly', pts: [[5, 5], [35, 5], [35, 25], [5, 25]], feather: 1 };
    expect(Array.from(zoneMask(img, z))).toEqual(Array.from(zoneMask(img, { ...z, edge: 'soft' })));
    expect(Array.from(zoneMask(img, z))).not.toEqual(Array.from(zoneMask(img, { ...z, edge: 'print' })));
  });
});

import { inkAlpha, pasteBack } from '../../src/lib/customizer/paint.js';

describe('AI-finishen: loggan läggs tillbaka (custom-polish-paste-back)', () => {
  const W = 10; const H = 4;
  const img = (fn) => { const d = new Uint8ClampedArray(W * H * 4); for (let p = 0; p < W * H; p++) { const [r, g, b] = fn(p % W, Math.floor(p / W)); d.set([r, g, b, 255], p * 4); } return { width: W, height: H, data: d }; };
  const bare = img(() => [240, 240, 240]);                              // the panel without the logo
  const ours = img((x) => (x >= 4 && x <= 5 ? [20, 40, 120] : [240, 240, 240])); // logo in columns 4–5
  const theirs = img((x) => (x >= 3 && x <= 6 ? [200, 30, 30] : [230, 225, 220])); // AI: re-lit, logo redrawn wider and red
  it('finds the ink and grows it by a pixel ring', () => {
    const a = inkAlpha(ours, bare, { grow: 1 });
    expect(a[1 * W + 4]).toBe(255);
    expect(a[1 * W + 3]).toBe(255); // grown
    expect(a[1 * W + 1]).toBe(0);
  });
  it('the mark is ours, the light around it is the AI\'s', () => {
    const out = pasteBack(ours, theirs, inkAlpha(ours, bare, { grow: 0 }));
    const px = (x) => Array.from(out.data.slice((1 * W + x) * 4, (1 * W + x) * 4 + 3));
    expect(px(4)).toEqual([20, 40, 120]);  // our logo
    expect(px(0)).toEqual([230, 225, 220]); // AI light outside
  });
});

import { growMask } from '../../src/lib/customizer/mask.js';

describe('AI-finishen: bandet utanför zonen läggs också tillbaka', () => {
  it('grows a mask by r px in every direction, not further', () => {
    const W = 12; const H = 12; const m = new Uint8Array(W * H);
    m[6 * W + 6] = 255;
    const g = growMask(m, W, H, 2);
    expect(g[6 * W + 8]).toBe(255); expect(g[4 * W + 6]).toBe(255); expect(g[8 * W + 8]).toBe(255);
    expect(g[6 * W + 9]).toBe(0); expect(g[3 * W + 6]).toBe(0);
  });
});

import { inventedMarks } from '../../src/lib/customizer/paint.js';

describe('AI-finishen: påhittade loggor tas bort', () => {
  it('flags pixels the AI painted in the logo colours outside our mark, not the re-lit leather', () => {
    const W = 6; const H = 1;
    const mk = (cols) => ({ width: W, height: H, data: new Uint8ClampedArray(cols.flatMap((c) => [...c, 255])) });
    const ours = mk([[240, 240, 240], [240, 240, 240], [31, 58, 95], [240, 240, 240], [240, 240, 240], [240, 240, 240]]);
    const theirs = mk([[232, 230, 226], [33, 60, 97], [31, 58, 95], [240, 240, 240], [201, 162, 39], [120, 120, 120]]);
    const alpha = new Uint8Array([0, 0, 255, 0, 0, 0]); // our mark sits at x = 2
    const out = inventedMarks(ours, theirs, alpha, [[31, 58, 95], [201, 162, 39]]);
    expect(Array.from(out)).toEqual([0, 255, 0, 0, 255, 0]); // navy ghost + gold ghost; grey change is not a logo colour
  });
});


import { layersInDrawOrder } from '../../src/lib/customizer/compose.js';
import { EXAMPLE_RECIPE } from '../../src/components/customizer/example.js';

describe('ytorna bär sin fyllning: ritordningen (custom-panel-areas-with-fills)', () => {
  it('paints area by area, in the areas\' order, and keeps the order within an area', () => {
    const r = { zones: [{ id: 'a' }, { id: 'b' }], layers: [{ id: 1, zone: 'b' }, { id: 2, zone: 'a' }, { id: 3, zone: 'b' }, { id: 4, zone: 'a' }, { id: 5, zone: 'gone' }] };
    expect(layersInDrawOrder(r).map((l) => l.id)).toEqual([2, 4, 1, 3, 5]);
  });
  it('the example shoe paints exactly as before (its layers already follow the areas)', () => {
    expect(layersInDrawOrder(EXAMPLE_RECIPE).map((l) => l.id)).toEqual(EXAMPLE_RECIPE.layers.map((l) => l.id));
  });
});

import { keepColour } from '../../src/lib/customizer/paint.js';
describe('keepColour: the AI brings light, never a new colour (Calle 2026-11-06)', () => {
  const img = (rgb, n = 4) => ({ width: n, height: 1, data: new Uint8ClampedArray(Array.from({ length: n }, () => [...rgb, 255]).flat()) });
  it('a navy area the AI painted white stays navy, only a little lighter', () => {
    const ours = img([31, 58, 95]); const theirs = img([240, 240, 240]);
    const out = keepColour(ours, theirs, new Uint8Array([255, 255, 255, 255]));
    expect(out.data[2]).toBeLessThanOrEqual(Math.round(95 * 1.2) + 1);
    expect(out.data[2]).toBeGreaterThan(95);
    expect(out.data[0]).toBeLessThan(45);
  });
  it('a subtle shadow from the AI comes through', () => {
    const ours = img([100, 100, 200]); const theirs = img([90, 90, 180]);
    const out = keepColour(ours, theirs, new Uint8Array([255, 255, 255, 255]));
    expect(out.data[2]).toBe(180);
  });
  it('outside the mask the AI picture is untouched', () => {
    const ours = img([31, 58, 95]); const theirs = img([240, 240, 240]);
    const out = keepColour(ours, theirs, new Uint8Array(4));
    expect([...out.data.slice(0, 3)]).toEqual([240, 240, 240]);
  });
});

import { recolouredMask } from '../../src/lib/customizer/paint.js';
describe('recolouredMask: the AI may change the light, never the colour (custom-polish-keeps-photo-colours)', () => {
  const px = (...rgbs) => ({ width: rgbs.length, height: 1, data: new Uint8ClampedArray(rgbs.flatMap((c) => [...c, 255])) });
  it('flags a navy part painted white, not a navy part made darker or a white part shaded grey', () => {
    const ours = px([31, 58, 95], [31, 58, 95], [235, 235, 232]);
    const theirs = px([240, 240, 240], [20, 38, 64], [170, 170, 168]);
    expect(Array.from(recolouredMask(ours, theirs, new Uint8Array([255, 255, 255])))).toEqual([255, 0, 0]);
  });
  it('only looks inside the mask', () => {
    const ours = px([31, 58, 95]); const theirs = px([240, 240, 240]);
    expect(Array.from(recolouredMask(ours, theirs, new Uint8Array([0])))).toEqual([0]);
  });
});

import { keepInk } from '../../src/lib/customizer/paint.js';
describe('keepInk: recolour a logo, keep its outline (custom-logo-recolour-by-colour)', () => {
  it('the darkest colour stays, the rest takes the new colour, transparency is kept', () => {
    // black outline ×2, gold fill ×6, navy ring ×2, one transparent pixel
    const px = [[10, 10, 10, 255], [10, 10, 10, 255], ...Array(6).fill([200, 160, 40, 255]), [31, 58, 95, 255], [31, 58, 95, 255], [0, 0, 0, 0]];
    const img = { width: px.length, height: 1, data: new Uint8ClampedArray(px.flat()) };
    const out = keepInk(img, [255, 255, 255]);
    expect([...out.data.slice(0, 3)]).toEqual([10, 10, 10]);        // ink stays
    expect([...out.data.slice(8, 11)]).toEqual([255, 255, 255]);    // gold → white
    expect(out.data[10 * 4 + 3]).toBe(0);                            // transparent stays transparent
  });
});

import { productMask } from '../../src/lib/customizer/mask.js';
import { PRODUCT_ZONE, allZones, zoneById } from '../../src/lib/customizer/compose.js';
describe('the whole product is an area (kort custom-product-is-default-area)', () => {
  const pic = (w, h, fill) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y); d.set([c, c, c, 255], (y * w + x) * 4); } return { width: w, height: h, data: d }; };
  it('a light product on a lighter backdrop, with a hole the backdrop cannot reach', () => {
    // backdrop 247, product 236 in the middle, a 247 "hole" inside the product
    const img = pic(20, 20, (x, y) => (x >= 5 && x < 15 && y >= 5 && y < 15 ? (x >= 9 && x < 11 && y >= 9 && y < 11 ? 247 : 236) : 247));
    const m = productMask(img);
    expect(m[0]).toBe(0);
    expect(m[6 * 20 + 6]).toBe(255);
    expect(m[9 * 20 + 9]).toBe(255); // the hole stays product
  });
  it('every recipe has it, and it is never stored', () => {
    const r = { zones: [{ id: 'z1' }] };
    expect(allZones(r).map((z) => z.id)).toEqual(['z1', PRODUCT_ZONE.id]);
    expect(zoneById(r, PRODUCT_ZONE.id)).toBe(PRODUCT_ZONE);
    expect(r.zones).toHaveLength(1);
  });
});

import { snapPrompt } from '../../src/lib/customizer/mask.js';
describe('snapPrompt: a rough painting becomes a SAM prompt that can only refine', () => {
  it('yes inside the painting, no outside it on the product, limit a little wider', () => {
    const w = 200; const h = 200; const brush = new Uint8Array(w * h);
    for (let y = 60; y < 140; y++) for (let x = 60; x < 140; x++) brush[y * w + x] = 255;
    const product = new Uint8Array(w * h).fill(255);
    const { pos, neg, limit } = snapPrompt(brush, w, h, product);
    expect(pos.length).toBeGreaterThan(0);
    for (const [x, y] of pos) expect(brush[y * w + x]).toBe(255);
    expect(neg.length).toBeGreaterThan(0);
    for (const [x, y] of neg) { expect(brush[y * w + x]).toBe(0); expect(limit[y * w + x]).toBe(0); }
    expect(limit[100 * w + 55]).toBe(255); // grown a few px past the painting
    expect(limit[100 * w + 10]).toBe(0);
  });
  it('no "no" points on the background', () => {
    const w = 200; const h = 200; const brush = new Uint8Array(w * h);
    for (let y = 60; y < 140; y++) for (let x = 60; x < 140; x++) brush[y * w + x] = 255;
    expect(snapPrompt(brush, w, h, new Uint8Array(w * h)).neg).toEqual([]);
  });
});

describe('colourAgreement (kort custom-ai-snap-edge)', () => {
  // 40×20: left half white "suede", right half beige "collar".
  const W = 40; const H = 20;
  const img = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; const beige = x >= 20;
    img.data[i] = beige ? 205 : 222; img.data[i + 1] = beige ? 190 : 220; img.data[i + 2] = beige ? 160 : 216; img.data[i + 3] = 255;
  }
  const rect = (x0, x1) => { const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) m[y * W + x] = 255; return m; };

  it('drops a strip of another colour that rode along', () => {
    const answer = rect(0, 26); // white tab + 6 px of beige collar
    const brush = rect(0, 18);
    const { mask, applied } = colourAgreement(img, answer, brush, { inset: 0.05 });
    expect(applied).toBe(true);
    expect(mask[5 * W + 10]).toBe(255);
    expect(mask[5 * W + 23]).toBe(0);
  });

  it('leaves a painted two-colour part alone', () => {
    const answer = rect(0, 40);
    const brush = rect(0, 40);
    const { mask, applied } = colourAgreement(img, answer, brush, { inset: 0.05 });
    expect(applied).toBe(false);
    expect(mask).toBe(answer);
  });
});

describe('Hela produkten är grunden (custom-whole-product-draws-first)', () => {
  it('helproduktens färg ritas först, ytans färg ovanpå, helproduktens logga sist', () => {
    const recipe = {
      zones: [{ id: 'side-r', kind: 'poly', pts: [] }],
      layers: [
        { id: 'navy', kind: 'color', zone: 'side-r', color: '#001f5b' },
        { id: 'gul', kind: 'color', zone: PRODUCT_ZONE.id, color: '#ffd400' },
        { id: 'logga', kind: 'logo', zone: PRODUCT_ZONE.id, logo: 'x' },
        { id: 'monster', kind: 'pattern', zone: PRODUCT_ZONE.id, tile: 'dots' },
      ],
    };
    expect(layersInDrawOrder(recipe).map((l) => l.id)).toEqual(['gul', 'monster', 'navy', 'logga']);
  });
  it('ett recept utan helproduktslager ritas som förut', () => {
    const recipe = { zones: [{ id: 'a' }, { id: 'b' }], layers: [{ id: '1', zone: 'b' }, { id: '2', zone: 'a' }, { id: '3', zone: 'b' }] };
    expect(layersInDrawOrder(recipe).map((l) => l.id)).toEqual(['2', '1', '3']);
  });
});

import { relight } from '../../src/lib/customizer/paint.js';
describe('putsen belyser om, ersätter inte (custom-polish-relight-not-replace)', () => {
  const img = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = f(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return { width: w, height: h, data: d }; };
  const W = 40; const H = 20;
  // Vårt: rutmönster (svart/vitt) — AI:n: samma rutor men hela högra halvan i skugga (×0,7).
  const check = (x, y) => (((x >> 2) + (y >> 2)) % 2 ? 230 : 30);
  const ours = img(W, H, (x, y) => { const v = check(x, y); return [v, v, v]; });
  const theirs = img(W, H, (x, y) => { const v = check(x, y) * (x >= 20 ? 0.7 : 1); return [v, v, v]; });
  const all = new Uint8Array(W * H).fill(255);
  it('behåller vår geometri och tar AI:ns skugga', () => {
    const out = relight(ours, theirs, all, { blur: 3, grain: 0 });
    const at = (x, y) => out.data[(y * W + x) * 4];
    // Vänster: oförändrat. Höger, långt från gränsen: mörkare men samma ruta (ljus ruta är fortfarande ljusast).
    expect(Math.abs(at(5, 10) - ours.data[(10 * W + 5) * 4])).toBeLessThanOrEqual(2);
    const light = at(36, 0); const dark = at(36, 4);
    expect(check(36, 0)).toBe(230); expect(check(36, 4)).toBe(30);
    expect(light).toBeLessThan(200); expect(light).toBeGreaterThan(140);
    expect(dark).toBeLessThan(light);
  });
  it('utanför alfa är det AI:ns pixlar, och kvoten klipps', () => {
    const none = new Uint8Array(W * H);
    expect(Array.from(relight(ours, theirs, none, { blur: 3 }).data)).toEqual(Array.from(theirs.data));
    const black = img(W, H, () => [0, 0, 0]);
    const out = relight(ours, black, all, { blur: 3, grain: 0, min: 0.6 });
    expect(out.data[(10 * W + 5) * 4]).toBeGreaterThanOrEqual(Math.floor(ours.data[(10 * W + 5) * 4] * 0.6) - 1);
  });
});

import { pickParts } from '../../src/lib/customizer/contour.js';
describe('AI hittar delarna (custom-ai-find-all-areas)', () => {
  const W = 20; const H = 10;
  const rect = (x0, y0, x1, y1) => { const m = new Uint8Array(W * H); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * W + x] = 1; return m; };
  const product = rect(0, 0, 20, 10);
  it('slår ihop dubbletter, kastar för små och hela produkten, största först', () => {
    const parts = pickParts([
      { mask: rect(0, 0, 20, 10), score: 0.99 }, // hela produkten: bort
      { mask: rect(0, 0, 5, 10), score: 0.9 }, // hälen
      { mask: rect(0, 0, 5, 9), score: 0.8 }, // samma häl igen: dubblett
      { mask: rect(5, 0, 15, 5), score: 0.85 }, // sidan
      { mask: rect(19, 9, 20, 10), score: 0.95 }, // en pixel: bort
    ], product, { min: 0.01 });
    expect(parts.map((p) => p.area)).toEqual([50, 50]);
    expect(parts.map((p) => p.score)).toEqual([0.9, 0.85]);
  });
  it('klipper till produkten', () => {
    const half = rect(0, 0, 10, 10);
    const [p] = pickParts([{ mask: rect(5, 0, 15, 10), score: 1 }], half);
    expect(p.area).toBe(50);
  });
});

import { logosInUse, swapLogo, clubColours } from '../../src/lib/customizer/club.js';
describe('nästa klubb på mässan (custom-fair-next-club-swap + custom-fair-colours-from-logo)', () => {
  const recipe = {
    zones: [{ id: 'heel' }, { id: 'side' }],
    logos: { a: { palette: [] } },
    layers: [
      { id: 'c1', kind: 'color', zone: 'heel', color: '#000000' },
      { id: 'l1', kind: 'logo', zone: 'side', logo: 'a', x: 10, y: 20, width: 30, rotation: 5, tint: '#ffffff' },
      { id: 'p1', kind: 'pattern', zone: 'side', tile: 'logo', logo: 'a' },
      { id: 'p2', kind: 'pattern', zone: 'side', tile: 'stripes', logo: 'a' },
    ],
  };
  it('loggan som används', () => { expect([...logosInUse(recipe)]).toEqual(['a']); });
  it('nya loggan tar den gamlas plats, storlek och vridning, i sina egna färger', () => {
    const { recipe: r, count } = swapLogo({ ...recipe, logos: { ...recipe.logos, b: {} } }, 'a', 'b');
    expect(count).toBe(2);
    expect(r.layers.find((l) => l.id === 'l1')).toMatchObject({ logo: 'b', x: 10, y: 20, width: 30, rotation: 5 });
    expect(r.layers.find((l) => l.id === 'l1').tint).toBeUndefined();
    expect(r.layers.find((l) => l.id === 'p1').logo).toBe('b');
    expect(r.layers.find((l) => l.id === 'p2').logo).toBe('a'); // ränder är inte loggan
    expect(r.logos.a).toBeDefined(); // p2 pekar fortfarande dit
  });
  it('största ytan får loggans huvudfärg', () => {
    const area = { heel: 100, side: 900 };
    const r0 = { zones: recipe.zones, layers: [] };
    let n = 0;
    const { recipe: r, count, colours } = clubColours(r0, ['#123456', '#abcdef'], (z) => area[z], () => `new${++n}`);
    expect(count).toBe(2);
    expect(colours).toEqual([{ zone: 'side', color: '#123456' }, { zone: 'heel', color: '#abcdef' }]);
    expect(r.layers.map((l) => [l.zone, l.color])).toEqual([['side', '#123456'], ['heel', '#abcdef']]);
  });
  it('ytor med färg behåller sitt lager och får den nya färgen; ytor utan färg rörs inte', () => {
    const { recipe: r, count } = clubColours(recipe, ['#ff0000'], () => 1, () => 'x');
    expect(count).toBe(1);
    expect(r.layers.find((l) => l.id === 'c1').color).toBe('#ff0000');
    expect(r.layers).toHaveLength(4);
  });
});

import { qrDataUrl } from '../../src/lib/qr.js';
describe('provlänken som QR (custom-try-link-qr)', () => {
  it('ger en SVG som bär länken', async () => {
    const d = await qrDataUrl('https://getprodulog.com/t/abc123');
    expect(d.startsWith('data:image/svg+xml')).toBe(true);
    const svg = decodeURIComponent(d.split(',')[1]);
    expect(svg).toMatch(/<svg[\s\S]*<path/);
  });
});

import { snapToPalette } from '../../src/lib/customizer/paint.js';
describe('mönstret följer ytan men behåller klubbens färger (custom-polish-pattern-follows-surface)', () => {
  const px = (rgbs) => ({ width: rgbs.length, height: 1, data: new Uint8ClampedArray(rgbs.flatMap(([r, g, b]) => [r, g, b, 255])) });
  const red = [227, 18, 27]; const purple = [122, 31, 209]; const white = [240, 240, 240];
  it('AI:ns nyanser snäpps till mönstrets färger, i AI:ns ljus; bar läderyta lämnas', () => {
    // AI: en skuggad röd (mörkare, lite förskjuten nyans), en ljus lila, ett vitt läder.
    const theirs = px([[170, 30, 45], [150, 70, 235], [235, 236, 238]]);
    const out = snapToPalette(theirs, new Uint8Array(3).fill(255), [red, purple], { ground: white });
    const at = (j) => Array.from(out.data.slice(j * 4, j * 4 + 3));
    const [r0, g0, b0] = at(0);
    expect(r0).toBeGreaterThan(g0 * 5); expect(r0).toBeLessThan(227); // röd, i skugga
    expect(b0).toBeLessThan(r0);
    const [r1, , b1] = at(1); expect(b1).toBeGreaterThan(r1); // lila
    expect(at(2)).toEqual([235, 236, 238]); // lädret orört
  });
});

import { smoothMask } from '../../src/lib/customizer/mask.js';
import { smoothContour } from '../../src/lib/customizer/contour.js';
describe('custom-brush-smooth-edge: the hand wobbles, the edge does not', () => {
  const edgeLen = (m, w, h) => { let n = 0; for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) if ((m[y * w + x] > 127) !== (m[y * w + x - 1] > 127)) n++; for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if ((m[y * w + x] > 127) !== (m[(y - 1) * w + x] > 127)) n++; return n; };
  it('smoothMask removes small teeth and keeps the area', () => {
    const w = 120; const h = 120; const m = new Uint8Array(w * h);
    for (let y = 20; y < 100; y++) for (let x = 20; x < 100; x++) m[y * w + x] = 255;
    // teeth along the top edge, 2 px deep every 4 px
    for (let x = 20; x < 100; x += 4) for (let y = 18; y < 20; y++) { m[y * w + x] = 255; m[y * w + x + 1] = 255; }
    const out = smoothMask(m, w, h, 3);
    expect(edgeLen(out, w, h)).toBeLessThan(edgeLen(m, w, h) * 0.85);
    const area = (a) => a.reduce((n, v) => n + (v > 127), 0);
    expect(Math.abs(area(out) - area(m)) / area(m)).toBeLessThan(0.03);
  });
  it('smoothContour keeps sharp corners and rounds gentle bends', () => {
    // a square with a wobbly top side: corners turn 90°, wobbles < 60°
    const sq = [[0, 0], [25, 3], [50, -2], [75, 2], [100, 0], [100, 100], [0, 100]];
    const out = smoothContour(sq, { corner: 60, passes: 2 });
    for (const c of [[0, 0], [100, 0], [100, 100], [0, 100]]) expect(out.some(([x, y]) => x === c[0] && y === c[1])).toBe(true);
    // the wobble is damped: the top side's points stay within ±2 px of y=0
    const top = out.filter(([x, y]) => x > 10 && x < 90 && y < 10);
    expect(Math.max(...top.map(([, y]) => Math.abs(y)))).toBeLessThan(3);
  });
});

import { markAgreement, meanColour } from '../../src/lib/customizer/paint.js';
describe('custom-polish-mark-as-print: the mark is the customer\'s shape, not its pixels', () => {
  const img = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = f(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return { width: w, height: h, data: d }; };
  const all = (w, h) => new Uint8Array(w * h).fill(255);
  const maroon = [110, 20, 40]; const white = [240, 240, 240];
  it('the same mark under different light agrees', () => {
    const ours = img(20, 20, (x) => (x < 10 ? maroon : white));
    const theirs = img(20, 20, (x, y) => (x < 10 ? maroon.map((c) => c * 0.8 + y) : white.map((c) => c - 30 + y)));
    expect(markAgreement(ours, theirs, all(20, 20), [maroon], white)).toBeGreaterThan(0.95);
  });
  it('a mark the AI moved or dropped does not', () => {
    const ours = img(20, 20, (x) => (x < 10 ? maroon : white));
    const moved = img(20, 20, (x) => (x >= 10 ? maroon : white));
    const gone = img(20, 20, () => white);
    expect(markAgreement(ours, moved, all(20, 20), [maroon], white)).toBeLessThan(0.1);
    expect(markAgreement(ours, gone, all(20, 20), [maroon], white)).toBe(0);
  });
  it('meanColour reads the ground under a mask', () => {
    const a = img(4, 1, (x) => (x < 2 ? [0, 0, 0] : [200, 100, 50]));
    expect(meanColour(a, new Uint8Array([0, 0, 255, 255]))).toEqual([200, 100, 50]);
  });
});

import { partPrompts } from '../../src/lib/customizer/contour.js';
describe('custom-parts-understand-product: named parts become SAM prompts', () => {
  const w = 100; const h = 50;
  const product = new Uint8Array(w * h); for (let y = 10; y < 40; y++) for (let x = 10; x < 90; x++) product[y * w + x] = 255;
  it('keeps printable parts, clips the box, puts the point on the product', () => {
    const out = partPrompts({ parts: [
      { name: 'toe cap', box: [70, 20, 40, 40], printable: true, edge: 'seam' },
      { name: 'laces', box: [40, 10, 20, 10], printable: false },
      { name: 'outsole', box: [0, 85, 100, 15], printable: true, edge: 'print' }, // below the product
    ] }, product, w, h);
    expect(out.map((p) => p.name)).toEqual(['toe cap']);
    const [p] = out;
    expect(p.box.x + p.box.w).toBeLessThanOrEqual(w);
    expect(product[p.point[1] * w + p.point[0]]).toBe(255);
    expect(p.edge).toBe('seam');
  });
  it('a box that misses the product gives no prompt', () => {
    expect(partPrompts({ parts: [{ name: 'x', box: [0, 0, 8, 15] }] }, product, w, h)).toEqual([]);
  });
});

import { fitToNeighbours } from '../../src/lib/customizer/mask.js';
describe('custom-fit-to-neighbours: an area meets its neighbours cleanly', () => {
  const w = 60; const h = 20;
  const rect = (x0, x1) => { const m = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 255; return m; };
  const product = rect(0, 60);
  it('fills a narrow gap up to the neighbour', () => {
    const out = fitToNeighbours(rect(0, 26), [rect(30, 60)], product, null, w, h, 6);
    expect(out[10 * w + 28]).toBe(255);   // the 4 px gap is filled
    expect(out[10 * w + 31]).toBe(0);     // the neighbour stays the neighbour's
  });
  it('leaves a wide gap alone', () => {
    const out = fitToNeighbours(rect(0, 10), [rect(40, 60)], product, null, w, h, 6);
    expect(out[10 * w + 25]).toBe(0);
  });
  it('gives back a thin spill onto the neighbour', () => {
    const out = fitToNeighbours(rect(0, 34), [rect(30, 60)], product, null, w, h, 6);
    expect(out[10 * w + 32]).toBe(0);     // drawn 4 px over the neighbour: back
    expect(out[10 * w + 20]).toBe(255);   // the rest stays
  });
  it('stops a gap fill at a seam in the photo', () => {
    const L = new Float32Array(w * h).fill(0.9);
    for (let y = 0; y < h; y++) L[y * w + 28] = 0.2; // a dark seam line at x = 28
    const out = fitToNeighbours(rect(0, 26), [], product, L, w, h, 6);
    expect(out[10 * w + 27]).toBe(255);   // up to the seam
    expect(out[10 * w + 30]).toBe(0);     // not past it
  });
});

import { outlineOf } from '../../src/lib/customizer/mask.js';
import { smoothContour as smoothC } from '../../src/lib/customizer/contour.js';

describe('outlineOf (kort custom-curve-nodes)', () => {
  const W = 200; const H = 140;
  const iou = (a, b) => { let i = 0; let u = 0; for (let p = 0; p < a.length; p++) { const x = a[p] > 127; const y = b[p] > 127; if (x && y) i++; if (x || y) u++; } return i / u; };
  it('few nodes drawn as a curve stay on a round shape', () => {
    const ellipse = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - 100) / 80) ** 2 + ((y - 70) / 50) ** 2 <= 1) ellipse[y * W + x] = 255;
    const poly = maskToPolygon(ellipse, W, H, [], { maxPts: 80 });
    let eps = 1.5; let nodes = simplifyClosed(smoothC(poly, { corner: 60, passes: 2 }), eps);
    while (nodes.length > 16) { eps *= 1.3; nodes = simplifyClosed(smoothC(poly, { corner: 60, passes: 2 }), eps); }
    expect(nodes.length).toBeLessThanOrEqual(16);
    const curved = polyMask2(W, H, outlineOf({ pts: nodes, curve: true }));
    const straight = polyMask2(W, H, outlineOf({ pts: nodes }));
    expect(iou(curved, ellipse)).toBeGreaterThan(0.97);
    expect(iou(curved, ellipse)).toBeGreaterThanOrEqual(iou(straight, ellipse) - 0.01);
  });
  it('a sharp corner stays sharp', () => {
    const sq = [[40, 30], [160, 30], [160, 110], [40, 110]];
    const m = polyMask2(W, H, outlineOf({ pts: sq, curve: true }));
    expect(m[31 * W + 41]).toBeGreaterThan(127);
    expect(m[109 * W + 159]).toBeGreaterThan(127);
  });
  it('a plain outline is the nodes as they are', () => {
    const pts = [[1, 1], [9, 1], [9, 9], [1, 9]];
    expect(outlineOf({ pts })).toBe(pts);
  });
});

import { logoShading } from '../../src/lib/customizer/compose.js';
import { zoneShading as zoneShading2 } from '../../src/lib/customizer/paint.js';

describe('a logo is lit by the material under it (kort custom-logo-local-light)', () => {
  it('on dark leather above a white sole, the logo keeps its colour (shading near 1, not 0.2)', () => {
    const W = 60; const H = 60;
    const L = new Float32Array(W * H); const mask = new Uint8Array(W * H).fill(255);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L[y * W + x] = y < 40 ? (40 + (x % 3)) / 255 : 240 / 255; // navy upper, white sole
    const whole = zoneShading2(L, mask);
    expect(whole[15 * W + 30]).toBeLessThan(0.3); // the bug: against the sole, leather reads as near black
    const S = logoShading(L, mask, { logo: 'a', x: 30, y: 15, width: 10, rotation: 0 }, { a: { width: 10, height: 10 } }, W, H);
    expect(S[15 * W + 30]).toBeGreaterThan(0.9);
  });
});

import { productBox, registerBoxes } from '../../src/lib/customizer/paint.js';

describe('the AI answer is lined up with ours (kort custom-polish-register)', () => {
  const pic = (w, h, box) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; const inside = x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      data[i] = inside ? 40 : 247; data[i + 1] = inside ? 50 : 247; data[i + 2] = inside ? 90 : 247; data[i + 3] = 255;
    }
    return { width: w, height: h, data };
  };
  it('finds the product box on a plain backdrop', () => {
    const b = productBox(pic(100, 80, { x: 20, y: 30, w: 50, h: 20 }));
    expect(b.x).toBe(20); expect(b.y).toBe(30);
    expect(Math.abs(b.w - 50)).toBeLessThanOrEqual(2); expect(Math.abs(b.h - 20)).toBeLessThanOrEqual(2);
  });
  it('a product moved and a little bigger maps back onto ours; a reshaped one is a reframe', () => {
    const ours = productBox(pic(100, 80, { x: 20, y: 30, w: 50, h: 20 }));
    const theirs = productBox(pic(100, 80, { x: 24, y: 32, w: 54, h: 22 }));
    const r = registerBoxes(ours, theirs, 100, 80);
    expect(r.shape).toBeLessThan(0.05);
    expect(r.x + 20 * (theirs.w / ours.w)).toBeCloseTo(theirs.x, 5);
    const squashed = productBox(pic(100, 80, { x: 20, y: 20, w: 50, h: 40 }));
    expect(registerBoxes(ours, squashed, 100, 80).shape).toBeGreaterThan(0.05);
  });
});

import { panelColourMatch, backToPhoto, inventedMarks as inventedMarks2 } from '../../src/lib/customizer/paint.js';

describe('putsens grindar: veto bara på märket (kort custom-polish-gates-mark-only)', () => {
  const img = (w, h, f) => { const data = new Uint8ClampedArray(w * h * 4); for (let p = 0; p < w * h; p++) { const c = f(p % w, Math.floor(p / w)); data.set([...c, 255], p * 4); } return { width: w, height: h, data }; };
  const W = 20; const H = 10;
  const photo = img(W, H, () => [240, 240, 240]);             // white shoe
  const ours = img(W, H, (x) => (x < 15 ? [110, 30, 45] : [240, 240, 240])); // flat burgundy, rough outline over the laces (x 10..14)
  const pro = img(W, H, (x) => (x < 10 ? [100, 28, 40] : [240, 240, 240]));  // Pro: burgundy to the seam at x 10, laces white (= photo)
  const mask = new Uint8Array(W * H); for (let p = 0; p < mask.length; p++) mask[p] = (p % W) < 15 ? 255 : 0;
  it('going back to the photo is never an invented mark', () => {
    const before = inventedMarks2(ours, pro, new Uint8Array(W * H), [[240, 240, 240]]);
    expect(before.some((v) => v)).toBe(true); // the old gate: white laces = "invented"
    const after = inventedMarks2(ours, pro, new Uint8Array(W * H), [[240, 240, 240]], { base: photo });
    expect(after.some((v) => v)).toBe(false);
  });
  it('a panel in our colour is kept as the AI made it; the part back to the photo is found', () => {
    const m = panelColourMatch(ours, pro, photo, mask);
    expect(m.dist).toBeLessThan(40);
    expect(m.kept).toBeCloseTo(10 / 15, 2);
    const back = backToPhoto(pro, photo, mask);
    expect(back[5 * W + 12]).toBe(255); // a lace pixel
    expect(back[5 * W + 3]).toBe(0);    // the leather
  });
  it('a panel in the wrong colour is not a match', () => {
    const navy = img(W, H, (x) => (x < 10 ? [30, 50, 95] : [240, 240, 240]));
    expect(panelColourMatch(ours, navy, photo, mask).dist).toBeGreaterThan(40);
  });
});

import { gridOutline } from '../../src/lib/customizer/mask.js';
import { maskToPolygon as m2p } from '../../src/lib/customizer/contour.js';

describe('gridOutline (kort custom-find-parts-clear-and-findable)', () => {
  // A slanted band, like a sole seen from the side: on a coarse grid its top edge is a staircase.
  const gw = 64; const gh = 32; const cell = 10;
  const grid = new Uint8Array(gw * gh);
  for (let x = 4; x < 60; x++) { const top = 10 + Math.floor(x / 6); for (let y = top; y < top + 8; y++) grid[y * gw + x] = 1; }
  // One stray cell bitten out of the edge, the kind SAM leaves on a shadowed sole.
  grid[(10 + Math.floor(30 / 6)) * gw + 30] = 0;
  // And a row of teeth along the bottom edge, the saw the screenshot showed.
  for (let x = 8; x < 56; x += 4) { const bottom = 10 + Math.floor(x / 6) + 7; grid[bottom * gw + x] = 0; grid[(bottom - 1) * gw + x] = 0; }

  it('draws the band in photo pixels without the staircase', () => {
    const raw = m2p(Uint8Array.from(grid, (v) => (v ? 255 : 0)), gw, gh, []);
    const smooth = gridOutline(grid, gw, gh, cell);
    expect(smooth.length).toBeGreaterThanOrEqual(3);
    // Total turning: a clean outline turns ≈ 2π; a staircase turns back and forth at every step.
    const turning = (poly) => poly.reduce((sum, p, i) => {
      const a = poly[(i + poly.length - 1) % poly.length]; const b = poly[(i + 1) % poly.length];
      let d = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
      while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      return sum + Math.abs(d);
    }, 0);
    expect(turning(raw)).toBeGreaterThan(4 * Math.PI);
    expect(turning(smooth)).toBeLessThan(2 * Math.PI + 0.5);
    const xs = smooth.map((p) => p[0]); const ys = smooth.map((p) => p[1]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(35); expect(Math.max(...xs)).toBeLessThanOrEqual(605);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(95); expect(Math.max(...ys)).toBeLessThanOrEqual(285);
  });

  it('returns [] for an empty grid', () => {
    expect(gridOutline(new Uint8Array(16), 4, 4, 10)).toEqual([]);
  });
});

import { productZoneOf, editableZone, PRODUCT_ZONE as PZ } from '../../src/lib/customizer/compose.js';
import { zoneMask as zm3, maskArea as ma3 } from '../../src/lib/customizer/mask.js';

describe('Hela produkten går att rätta (kort custom-whole-product-correctable)', () => {
  // A dark square product with a dark "shoe tree" sticking out on a white backdrop.
  const w = 40; const h = 40;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const dark = (x, y) => { const i = (y * w + x) * 4; data[i] = 30; data[i + 1] = 30; data[i + 2] = 30; };
  for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) dark(x, y);
  for (let y = 4; y < 10; y++) for (let x = 18; x < 22; x++) dark(x, y);
  const img = { width: w, height: h, data };

  it('a recipe without corrections gives the frozen zone, so old recipes are untouched', () => {
    expect(productZoneOf({ zones: [] })).toBe(PZ);
  });

  it('an erase stroke takes the shoe tree out of the product', () => {
    const before = ma3(zm3(img, productZoneOf({})));
    const r = { zones: [] };
    editableZone(r, PZ.id).strokes = [{ mode: 'erase', size: 8, softness: 0, pts: [[20, 4], [20, 9]] }];
    const z = productZoneOf(r);
    expect(z.id).toBe(PZ.id); expect(z.kind).toBe('product');
    const after = ma3(zm3(img, z));
    expect(after).toBeLessThan(before);
    expect(zm3(img, z)[6 * w + 20]).toBe(0);
    expect(zm3(img, z)[20 * w + 20]).toBe(255);
  });

  it('an AI start outline replaces the flood fill', () => {
    const z = productZoneOf({ productZone: { aiPts: [[10, 10], [30, 10], [30, 30], [10, 30]] } });
    const m = zm3(img, z);
    expect(m[6 * w + 20]).toBe(0);
    expect(m[20 * w + 20]).toBe(255);
  });
});
