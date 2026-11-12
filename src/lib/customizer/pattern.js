// Repeat patterns: where each tile goes.
//
// A pattern is a TILE (the partner's logo, or a generic stripe/check/dot/
// monogram) repeated on a lattice and clipped to a zone. The lattice is the
// part every pattern tool exposes (Illustrator's pattern maker, Spoonflower):
// size, spacing, layout (grid · half-drop · brick), rotation of the whole
// field, and an optional alternate turn of every other tile. Rendering lives
// in compose.js; this file is the geometry, so it is testable.

export const LAYOUTS = ['grid', 'halfdrop', 'brick'];
export const GENERIC_TILES = ['stripes', 'waves', 'checks', 'dots', 'diamonds'];
/** Motifs that are lines: one tile per step, touching, so the line never breaks. */
export const LINE_TILES = ['stripes', 'waves'];

/**
 * Kort custom-stripes-are-lines (Calle 2026-11-12: "hur får jag stripes att bli hela linjer och
 * inte bricks?"). A stripe was the top half of a tile and Avstånd left space between tiles, so
 * any gap broke each line into bricks. For a line motif, Storlek is the line's thickness and
 * Avstånd the air between lines: the tile is one step tall (thickness + air) and the tiles touch
 * along the line. Waves are three steps long, so one tile holds a whole wave.
 */
export function lineTiling(layer = {}) {
  const thickness = Math.max(2, Math.round(layer.size || 40));
  const step = Math.max(thickness + 1, Math.round(thickness + Math.max(0, layer.gap ?? 0)));
  const length = layer.tile === 'waves' ? step * 3 : step;
  return { thickness, step, length, tiling: { ...layer, size: step, gap: 0, layout: 'grid', alternate: 0, whole: false } };
}

/**
 * Tile centres covering `bounds` (a zone's bounding box), in photo pixels.
 *  size: tile edge in px · gap: extra space between tiles in px
 *  layout: 'grid' | 'halfdrop' (every other column down half a step)
 *          | 'brick' (every other row right half a step)
 *  angle: rotation of the whole field in degrees, around the bounds centre
 *  alternate: degrees added to every other tile (0 = none, 180 = tête-bêche)
 * Returns [{ x, y, rot }] with rot in degrees.
 */
export function tileCenters(bounds, { size = 40, gap = 10, layout = 'grid', angle = 0, alternate = 0, phase = null } = {}) {
  const step = Math.max(2, size + gap);
  // phase: { u, v } shifts the lattice inside its own axes (wholeTiles picks it).
  const cx = bounds.x + bounds.w / 2 + (phase ? phase.u * Math.cos((angle * Math.PI) / 180) - phase.v * Math.sin((angle * Math.PI) / 180) : 0);
  const cy = bounds.y + bounds.h / 2 + (phase ? phase.u * Math.sin((angle * Math.PI) / 180) + phase.v * Math.cos((angle * Math.PI) / 180) : 0);
  // Cover the rotated box: iterate over the bounding circle.
  const R = Math.hypot(bounds.w, bounds.h) / 2 + step;
  const n = Math.ceil(R / step) + 1;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad); const sin = Math.sin(rad);
  const out = [];
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      let u = i * step; let v = j * step;
      if (layout === 'halfdrop' && (i & 1)) v += step / 2;
      if (layout === 'brick' && (j & 1)) u += step / 2;
      const x = cx + u * cos - v * sin;
      const y = cy + u * sin + v * cos;
      if (x < bounds.x - step || x > bounds.x + bounds.w + step) continue;
      if (y < bounds.y - step || y > bounds.y + bounds.h + step) continue;
      const odd = ((i + j) & 1) === 1;
      out.push({ x, y, rot: angle + (odd ? alternate : 0), i, j });
    }
  }
  return out;
}

/**
 * Share (0..1) of a tile's footprint that lies inside the mask. The footprint
 * is the drawn rectangle tw × th turned by `rot`, sampled on a 7 × 7 grid
 * (edges included), so a wide logo is judged by its real ends, not a circle.
 */
export function tileInside(t, tw, th, mask, w, h) {
  const r = (t.rot * Math.PI) / 180; const c = Math.cos(r); const s = Math.sin(r);
  const N = 7; let inside = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1) - 0.5) * tw; const v = (j / (N - 1) - 0.5) * th;
      const x = Math.round(t.x + u * c - v * s); const y = Math.round(t.y + u * s + v * c);
      if (x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] > 127) inside++;
    }
  }
  return inside / (N * N);
}

/**
 * "Bara hela motiv": only tiles whose whole footprint sits in the zone, with
 * the lattice slid (phase) so as many whole motifs as possible fit. Phases are
 * tried on a fixed 4 × 4 grid of the step; ties go to the most centred, so the
 * same recipe always gives the same tiles. A real print never shows half a
 * logo at the seam, and that was the first thing the AI finish "fixed".
 */
export function wholeTiles(bounds, layer, { tw, th, mask, w, h, minInside = 0.95 }) {
  const step = Math.max(2, (layer.size || 40) + (layer.gap ?? 10));
  let best = null;
  const K = 4;
  for (let b = 0; b < K; b++) {
    for (let a = 0; a < K; a++) {
      const phase = { u: ((a / K + 0.5) % 1 - 0.5) * step, v: ((b / K + 0.5) % 1 - 0.5) * step };
      const kept = tileCenters(bounds, { ...layer, phase }).filter((t) => tileInside(t, tw, th, mask, w, h) >= minInside);
      const off = Math.abs(phase.u) + Math.abs(phase.v);
      if (!best || kept.length > best.kept.length || (kept.length === best.kept.length && off < best.off)) best = { kept, off };
    }
  }
  return best.kept;
}

/**
 * A generic tile as SVG (size × size), in two colours. Kept as SVG so the
 * same tile renders crisp at any scale and can be inspected in a test.
 */
export function genericTileSvg(kind, size, a = '#1d1d1f', b = 'none', { thickness = null, length = null, amp = 0.5 } = {}) {
  const s = size; const h = s / 2;
  if (kind === 'stripes' || kind === 'waves') {
    // A line tile: `length` wide, `size` tall (one step), a band `thickness` thick.
    const L = length || s; const t = Math.min(s, thickness ?? h);
    const bg = b && b !== 'none' ? `<rect width="${L}" height="${s}" fill="${b}"/>` : '';
    let band;
    if (kind === 'stripes') band = `<rect x="0" y="0" width="${L}" height="${t}" fill="${a}"/>`;
    else {
      // One sine period across the tile; the band's centre sways ±A, kept inside the tile.
      const A = Math.max(0, Math.min(1, amp)) * Math.max(0, (s - t) / 2);
      const mid = s / 2; const n = 48; const up = []; const down = [];
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * L; const y = mid + A * Math.sin((i / n) * Math.PI * 2);
        up.push(`${x.toFixed(2)} ${(y - t / 2).toFixed(2)}`); down.push(`${x.toFixed(2)} ${(y + t / 2).toFixed(2)}`);
      }
      band = `<path d="M${up.join(' L')} L${down.reverse().join(' L')} Z" fill="${a}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${s}" viewBox="0 0 ${L} ${s}">${bg}${band}</svg>`;
  }
  const bg = b && b !== 'none' ? `<rect width="${s}" height="${s}" fill="${b}"/>` : '';
  let body = '';
  if (kind === 'stripes') body = `<rect x="0" y="0" width="${s}" height="${h}" fill="${a}"/>`;
  else if (kind === 'checks') body = `<rect width="${h}" height="${h}" fill="${a}"/><rect x="${h}" y="${h}" width="${h}" height="${h}" fill="${a}"/>`;
  else if (kind === 'dots') body = `<circle cx="${h}" cy="${h}" r="${s * 0.22}" fill="${a}"/>`;
  else if (kind === 'diamonds') body = `<path d="M${h} ${s * 0.1} L${s * 0.9} ${h} L${h} ${s * 0.9} L${s * 0.1} ${h} Z" fill="${a}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${bg}${body}</svg>`;
}
