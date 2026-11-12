// Mask → editable outline. The AI (SAM) answers with a pixel mask; a recipe
// stores gestures, not pixels, so the mask becomes a polygon zone: the outer
// edge of the component the clicks sit in, simplified to a few dozen points
// that can then be moved, removed and added one by one (kort custom-auto-zones).
// Pure functions on { mask: Uint8Array(w*h), w, h } — tested in vitest.

const on = (mask, w, h, x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] > 127;

/**
 * The connected component (4-connected) that contains the first seed that
 * lands inside the mask; without one, the largest component. Returns a new
 * 0/255 mask, or null when the mask is empty.
 */
export function componentAt(mask, w, h, seeds = []) {
  const seen = new Uint8Array(w * h);
  const fill = (sx, sy) => {
    const out = []; const stack = [sy * w + sx]; seen[sy * w + sx] = 1;
    while (stack.length) {
      const p = stack.pop(); out.push(p);
      const x = p % w; const y = (p - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (on(mask, w, h, nx, ny) && !seen[ny * w + nx]) { seen[ny * w + nx] = 1; stack.push(ny * w + nx); }
      }
    }
    return out;
  };
  const toMask = (pix) => { const m = new Uint8Array(w * h); for (const p of pix) m[p] = 255; return m; };
  for (const [x, y] of seeds) {
    const sx = Math.round(x); const sy = Math.round(y);
    if (on(mask, w, h, sx, sy)) return toMask(fill(sx, sy));
  }
  let best = null;
  for (let p = 0; p < w * h; p++) {
    if (seen[p] || mask[p] <= 127) continue;
    const comp = fill(p % w, (p - (p % w)) / w);
    if (!best || comp.length > best.length) best = comp;
  }
  return best ? toMask(best) : null;
}

// Clockwise from west: W, NW, N, NE, E, SE, S, SW (y grows downwards).
const DIRS = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];

/**
 * Moore-neighbour trace of the outer boundary of the (single) component in
 * `mask`. Returns boundary pixel coordinates in order, or [] when empty.
 */
export function traceOutline(mask, w, h) {
  let sx = -1; let sy = -1;
  for (let p = 0; p < w * h; p++) if (mask[p] > 127) { sx = p % w; sy = (p - sx) / w; break; }
  if (sx < 0) return [];
  const pts = [[sx, sy]];
  let cx = sx; let cy = sy;
  let b = 0; // the west neighbour of the first pixel is outside (scan order)
  let firstDir = -1;
  for (let step = 0; step < 4 * w * h; step++) {
    let d = -1;
    for (let i = 0; i < 8; i++) {
      const k = (b + i) % 8;
      if (on(mask, w, h, cx + DIRS[k][0], cy + DIRS[k][1])) { d = k; break; }
    }
    if (d < 0) break; // a single pixel
    if (firstDir < 0) firstDir = d;
    else if (cx === sx && cy === sy && d === firstDir) break; // Jacob's stop
    cx += DIRS[d][0]; cy += DIRS[d][1];
    // Restart the search at the outside pixel we last passed.
    b = (d + (d % 2 ? 5 : 6)) % 8;
    if (!(cx === sx && cy === sy)) pts.push([cx, cy]);
  }
  return pts;
}

function perpDist([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax; const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (!len) return Math.hypot(px - ax, py - ay);
  return Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
}

function dp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  let idx = 0; let max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= eps) return [pts[0], pts[pts.length - 1]];
  const a = dp(pts.slice(0, idx + 1), eps);
  const b = dp(pts.slice(idx), eps);
  return [...a.slice(0, -1), ...b];
}

/** Douglas–Peucker on a CLOSED ring (split at the point farthest from the start). */
export function simplifyClosed(pts, eps) {
  if (pts.length <= 4) return pts.slice();
  let far = 0; let max = -1;
  pts.forEach(([x, y], i) => { const d = Math.hypot(x - pts[0][0], y - pts[0][1]); if (d > max) { max = d; far = i; } });
  const a = dp(pts.slice(0, far + 1), eps);
  const b = dp([...pts.slice(far), pts[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/**
 * The whole step: mask + the user's clicks → a polygon in photo pixels with
 * at most `maxPts` points (the tolerance grows until it fits). [] when the
 * clicks hit nothing.
 */
export function maskToPolygon(mask, w, h, seeds = [], { maxPts = 60, minEps = 1.5 } = {}) {
  const comp = componentAt(mask, w, h, seeds);
  if (!comp) return [];
  const ring = traceOutline(comp, w, h).map(([x, y]) => [x + 0.5, y + 0.5]);
  if (ring.length < 3) return [];
  let eps = Math.max(minEps, Math.hypot(w, h) * 0.0015);
  let poly = simplifyClosed(ring, eps);
  while (poly.length > maxPts) { eps *= 1.4; poly = simplifyClosed(ring, eps); }
  return poly.map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/**
 * Kort custom-ai-find-all-areas: SAM's answers for a grid of points over the
 * product → the parts worth proposing. Pure, on low-res masks (gw×gh, 0/1).
 * Each mask is cut to the product; too small (< `min` of the product) or too
 * large (> `max`, that is the whole product) goes; of two masks overlapping by
 * IoU > `iou`, the one with the better score stays. Sorted largest first.
 * cands: [{ mask: Uint8Array, score, point }]; product: Uint8Array (0/1).
 */
export function pickParts(cands, product, { iou = 0.8, min = 0.005, max = 0.7 } = {}) {
  let prodArea = 0; for (let i = 0; i < product.length; i++) if (product[i]) prodArea++;
  if (!prodArea) return [];
  const live = [];
  for (const c of cands) {
    const m = new Uint8Array(c.mask.length); let area = 0;
    for (let i = 0; i < m.length; i++) if (c.mask[i] && product[i]) { m[i] = 1; area++; }
    const share = area / prodArea;
    if (share < min || share > max) continue;
    live.push({ ...c, mask: m, area, share });
  }
  live.sort((a, b) => b.score - a.score || b.area - a.area);
  const kept = [];
  for (const c of live) {
    let dup = false;
    for (const k of kept) {
      let inter = 0;
      for (let i = 0; i < c.mask.length; i++) if (c.mask[i] && k.mask[i]) inter++;
      if (inter / (c.area + k.area - inter) > iou) { dup = true; break; }
    }
    if (!dup) kept.push(c);
  }
  return kept.sort((a, b) => b.area - a.area);
}

/** Overlap of the smaller with the larger (0..1): > 0.3 = an ambiguous pair, show both. */
export function overlapShare(a, b) {
  let inter = 0; let aa = 0; let bb = 0;
  for (let i = 0; i < a.length; i++) { if (a[i]) aa++; if (b[i]) bb++; if (a[i] && b[i]) inter++; }
  return Math.min(aa, bb) ? inter / Math.min(aa, bb) : 0;
}

/**
 * Kort custom-brush-smooth-edge, "Jämna till kanten": a closed polygon with its
 * gentle bends rounded (Chaikin, `passes` times) and its sharp corners kept. A
 * corner is a point where the direction turns by `corner` degrees or more; it
 * stays exactly where it was, so a cap toe keeps its point and loses its wobble.
 */
export function smoothContour(pts, { corner = 60, passes = 2 } = {}) {
  if (!pts || pts.length < 4) return (pts || []).slice();
  const turn = (a, b, c) => {
    const u = Math.atan2(b[1] - a[1], b[0] - a[0]); const v = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = Math.abs(v - u) * (180 / Math.PI); if (d > 180) d = 360 - d; return d;
  };
  let ring = pts.map((p, i) => ({ p, hard: turn(pts[(i - 1 + pts.length) % pts.length], p, pts[(i + 1) % pts.length]) >= corner }));
  for (let k = 0; k < passes; k++) {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]; const b = ring[(i + 1) % ring.length];
      if (a.hard) out.push(a);
      const q = [a.p[0] * 0.75 + b.p[0] * 0.25, a.p[1] * 0.75 + b.p[1] * 0.25];
      const r = [a.p[0] * 0.25 + b.p[0] * 0.75, a.p[1] * 0.25 + b.p[1] * 0.75];
      out.push({ p: q, hard: false }, { p: r, hard: false });
    }
    ring = out;
  }
  return ring.map(({ p }) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
}

/**
 * Kort custom-parts-understand-product: the parts the AI named → what SAM is asked.
 * Boxes are percent of the picture; only printable parts; a box is clipped to the
 * picture and must hold some of the product. Returns [{ name, edge, material,
 * box: {x, y, w, h} in photo px, point: [x, y] }], the point being the product pixel
 * nearest the box's centre (a box centre can fall between the laces).
 */
export function partPrompts(answer, product, w, h) {
  const out = [];
  for (const p of answer?.parts || []) {
    if (p.printable === false || !Array.isArray(p.box)) continue;
    const [bx, by, bw, bh] = p.box;
    const x0 = Math.max(0, Math.floor((bx / 100) * w)); const y0 = Math.max(0, Math.floor((by / 100) * h));
    const x1 = Math.min(w - 1, Math.ceil(((bx + bw) / 100) * w)); const y1 = Math.min(h - 1, Math.ceil(((by + bh) / 100) * h));
    if (x1 - x0 < 4 || y1 - y0 < 4) continue;
    const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
    let best = null; let bd = Infinity;
    const step = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 24));
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
      if (!(product[y * w + x] > 127)) continue;
      const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; best = [x, y]; }
    }
    if (!best) continue;
    out.push({ name: p.name, edge: p.edge === 'print' ? 'print' : 'seam', material: p.material || '', box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, point: best });
  }
  return out;
}

/**
 * Kort custom-curve-nodes: a closed curve that passes THROUGH every node (Catmull-Rom),
 * so dragging a node drags the edge with it. A node where the outline turns `corner`
 * degrees or more is a sharp corner: the curve meets it straight, nothing is rounded off.
 */
export function curveThrough(pts, { corner = 60, steps = 8 } = {}) {
  const n = pts?.length || 0;
  if (n < 4) return (pts || []).slice();
  const at = (i) => pts[(i + n) % n];
  const turn = (i) => {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
    const u = Math.atan2(b[1] - a[1], b[0] - a[0]); const v = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = Math.abs(v - u) * (180 / Math.PI); if (d > 180) d = 360 - d; return d;
  };
  const hard = pts.map((_, i) => turn(i) >= corner);
  const tangent = (i) => (hard[(i + n) % n] ? [0, 0] : [(at(i + 1)[0] - at(i - 1)[0]) / 2, (at(i + 1)[1] - at(i - 1)[1]) / 2]);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p1 = at(i); const p2 = at(i + 1); const m1 = tangent(i); const m2 = tangent(i + 1);
    for (let s = 0; s < steps; s++) {
      const t = s / steps; const t2 = t * t; const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1; const h10 = t3 - 2 * t2 + t; const h01 = -2 * t3 + 3 * t2; const h11 = t3 - t2;
      out.push([
        Math.round((h00 * p1[0] + h10 * m1[0] + h01 * p2[0] + h11 * m2[0]) * 10) / 10,
        Math.round((h00 * p1[1] + h10 * m1[1] + h01 * p2[1] + h11 * m2[1]) * 10) / 10,
      ]);
    }
  }
  return out;
}

/**
 * Kort custom-kit-drag-to-part: SAM's candidates at a point → the distinct parts as
 * outlines, smallest first. Two answers of nearly the same size are one part; an answer
 * that is almost the whole picture is no part. Returns { polys, index } where index is
 * the place of the AI's own favourite among them (or the next smaller one when the
 * favourite is most of the product, `productArea` px).
 */
export function partChoices(candidates = [], best = 0, w, h, seed, { same = 1.15, max = 0.6, productArea = 0, whole = 0.7 } = {}) {
  // Kort custom-drop-never-whole-product (UX-rond 2026-11-12): a drop on the laces turned the
  // whole shoe orange. Most of the product is never a part: it is not offered at all, and with
  // nothing smaller the answer is "no part here".
  const cap = productArea > 0 ? Math.min(w * h * max, productArea * whole) : w * h * max;
  const sorted = candidates.map((c, i) => ({ ...c, fav: i === best })).filter((c) => c.area > 0 && c.area <= cap).sort((a, b) => a.area - b.area);
  const out = [];
  for (const c of sorted) {
    const prev = out[out.length - 1];
    if (prev && c.area / prev.area < same) { if (c.fav) prev.fav = true; continue; }
    const poly = maskToPolygon(c.mask, w, h, seed ? [seed] : []);
    if (poly.length >= 3) out.push({ poly, area: c.area, fav: c.fav });
  }
  const fav = out.findIndex((c) => c.fav);
  // The favourite was too large to be a part: start at the largest part that is offered.
  let index = fav >= 0 ? fav : Math.max(0, out.length - 1);
  return { polys: out.map((c) => c.poly), index };
}
