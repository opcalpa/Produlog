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
