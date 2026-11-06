// Repeat patterns: where each tile goes.
//
// A pattern is a TILE (the partner's logo, or a generic stripe/check/dot/
// monogram) repeated on a lattice and clipped to a zone. The lattice is the
// part every pattern tool exposes (Illustrator's pattern maker, Spoonflower):
// size, spacing, layout (grid · half-drop · brick), rotation of the whole
// field, and an optional alternate turn of every other tile. Rendering lives
// in compose.js; this file is the geometry, so it is testable.

export const LAYOUTS = ['grid', 'halfdrop', 'brick'];
export const GENERIC_TILES = ['stripes', 'checks', 'dots', 'diamonds'];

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
      out.push({ x, y, rot: angle + (odd ? alternate : 0) });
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
export function genericTileSvg(kind, size, a = '#1d1d1f', b = 'none') {
  const s = size; const h = s / 2;
  const bg = b && b !== 'none' ? `<rect width="${s}" height="${s}" fill="${b}"/>` : '';
  let body = '';
  if (kind === 'stripes') body = `<rect x="0" y="0" width="${s}" height="${h}" fill="${a}"/>`;
  else if (kind === 'checks') body = `<rect width="${h}" height="${h}" fill="${a}"/><rect x="${h}" y="${h}" width="${h}" height="${h}" fill="${a}"/>`;
  else if (kind === 'dots') body = `<circle cx="${h}" cy="${h}" r="${s * 0.22}" fill="${a}"/>`;
  else if (kind === 'diamonds') body = `<path d="M${h} ${s * 0.1} L${s * 0.9} ${h} L${h} ${s * 0.9} L${s * 0.1} ${h} Z" fill="${a}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${bg}${body}</svg>`;
}
