import { curveThrough, maskToPolygon } from './contour.js';

// Zones on a product photo, as masks.
//
// A mask is a Uint8Array of length w*h with values 0..255 (alpha). Masks are
// never stored as pixels in a recipe: a zone is stored as the GESTURE that made
// it (a wand click + tolerance, or a polygon), and the mask is re-derived from
// the photo. Same photo + same recipe = same zone, every time, on every device.
//
// All functions take an ImageData-like { width, height, data } so they run in
// the browser and in vitest alike.

/** Squared RGB distance between pixel i and a reference colour. */
function dist2(data, i, r, g, b) {
  const dr = data[i] - r; const dg = data[i + 1] - g; const db = data[i + 2] - b;
  return dr * dr + dg * dg + db * db;
}

/**
 * Magic wand: flood fill from (x, y) over pixels whose colour lies within
 * `tolerance` (0..255, Euclidean RGB) of the SEED colour. 4-connected.
 * Transparent pixels (alpha < 8) never join.
 */
export function magicWand(img, x, y, tolerance = 24) {
  const { width: w, height: h, data } = img;
  const mask = new Uint8Array(w * h);
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return mask;
  const s = (y * w + x) * 4;
  const r = data[s]; const g = data[s + 1]; const b = data[s + 2];
  const t2 = tolerance * tolerance;
  const stack = [y * w + x];
  const seen = new Uint8Array(w * h);
  seen[y * w + x] = 1;
  while (stack.length) {
    const p = stack.pop();
    const i = p * 4;
    if (data[i + 3] < 8 || dist2(data, i, r, g, b) > t2) continue;
    mask[p] = 255;
    const px = p % w; const py = (p - px) / w;
    if (px > 0 && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
    if (px < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
    if (py > 0 && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); }
    if (py < h - 1 && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); }
  }
  return mask;
}

/** Union of several wand clicks (a zone is often two or three clicks). */
export function wandUnion(img, seeds, tolerance) {
  const out = new Uint8Array(img.width * img.height);
  for (const [x, y] of seeds) {
    const m = magicWand(img, x, y, tolerance);
    for (let i = 0; i < m.length; i++) if (m[i] > out[i]) out[i] = m[i];
  }
  return out;
}

/** Even-odd scanline fill of a polygon [[x,y], ...] into a w*h mask. */
/**
 * Kort custom-curve-nodes: the outline a zone actually has. A `curve` zone keeps few
 * nodes the hand can drag, and the edge runs smoothly between them (sharp corners stay
 * sharp); a plain outline is straight lines from node to node.
 */
export function outlineOf(zone) {
  const pts = zone?.pts || [];
  return zone?.curve && pts.length >= 4 ? curveThrough(pts) : pts;
}

export function polygonMask(w, h, pts) {
  const mask = new Uint8Array(w * h);
  if (!pts || pts.length < 3) return mask;
  for (let y = 0; y < h; y++) {
    const cy = y + 0.5;
    const xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
      if ((yi > cy) !== (yj > cy)) xs.push(xi + ((cy - yi) / (yj - yi)) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k] - 0.5));
      const x1 = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = x0; x <= x1; x++) mask[y * w + x] = 255;
    }
  }
  return mask;
}

/**
 * Close pinholes left by the wand (leather grain, stitching): a pixel outside
 * the mask whose 8 neighbours are mostly inside joins. One pass per `passes`.
 */
export function closeHoles(mask, w, h, passes = 2) {
  let cur = mask;
  for (let n = 0; n < passes; n++) {
    const next = cur.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (cur[p]) continue;
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (cur[p + dy * w + dx]) c++;
        if (c >= 5) next[p] = 255;
      }
    }
    cur = next;
  }
  return cur;
}

/** Soft edge: separable box blur of radius r (r=0 returns a copy). */
export function featherMask(mask, w, h, r = 1) {
  if (r <= 0) return mask.slice();
  const tmp = new Float32Array(w * h);
  const out = new Uint8Array(w * h);
  const span = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += mask[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / span;
      acc += mask[y * w + Math.min(w - 1, x + r + 1)] - mask[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = Math.round(acc / span);
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** Bounding box of the non-zero mask, or null when empty. */
export function maskBounds(mask, w, h) {
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * The zone a point lies in (kort custom-logo-follows-drop): of all masks that
 * cover (x, y), the one with the smallest area, i.e. the most specific panel.
 * entries: [{ id, mask }] · returns the id, or null outside every zone.
 */
export function zoneAtPoint(entries, w, h, x, y) {
  const xi = Math.round(x); const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= w || yi >= h) return null;
  let best = null; let bestArea = Infinity;
  for (const { id, mask } of entries) {
    if (!(mask[yi * w + xi] > 127)) continue;
    const a = maskArea(mask);
    if (a < bestArea) { best = id; bestArea = a; }
  }
  return best;
}

/**
 * The mask grown by `r` px (a separable max filter: rows, then columns).
 * Kort custom-polish-paste-back: the AI "completes" a cut motif past the zone,
 * so what goes back from our picture is the zone plus a band one motif wide.
 */
export function growMask(mask, w, h, r) {
  if (r <= 0) return mask.slice();
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let last = -Infinity; // x of the last pixel ≥ 128 seen
    const fw = new Int32Array(w).fill(-1);
    for (let x = 0; x < w; x++) { if (mask[row + x] > 127) last = x; fw[x] = x - last <= r ? 1 : 0; }
    last = Infinity;
    for (let x = w - 1; x >= 0; x--) { if (mask[row + x] > 127) last = x; tmp[row + x] = fw[x] || last - x <= r ? 255 : 0; }
  }
  for (let x = 0; x < w; x++) {
    let last = -Infinity;
    const fw = new Uint8Array(h);
    for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; fw[y] = y - last <= r ? 1 : 0; }
    last = Infinity;
    for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; out[y * w + x] = fw[y] || last - y <= r ? 255 : 0; }
  }
  return out;
}

/** Number of pixels with alpha > 0. */
export function maskArea(mask) {
  let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) n++;
  return n;
}

/**
 * Coverage (0..1) of a round brush of radius r with a soft edge at distance d
 * from the stroke's centre line. softness 0 = hard edge, 1 = soft all the way in.
 */
export function brushCoverage(d, r, softness = 0) {
  if (d >= r) return 0;
  const hard = r * (1 - Math.min(1, Math.max(0, softness)));
  if (d <= hard) return 1;
  return (r - d) / (r - hard);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax; const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx - px; const qy = ay + t * dy - py;
  return Math.sqrt(qx * qx + qy * qy);
}

/**
 * Apply brush strokes to a mask, in order, in place. A stroke is the GESTURE
 * (centre line + size), not pixels: { mode: 'add'|'erase', size, softness, pts }.
 * `size` is the diameter in photo pixels.
 */
export function applyStrokes(mask, w, h, strokes) {
  for (const st of strokes || []) {
    const pts = st.pts || [];
    if (!pts.length) continue;
    const r = Math.max(0.5, (st.size || 20) / 2);
    const soft = st.softness ?? 0.5;
    const erase = st.mode === 'erase';
    // Per-stroke coverage first (so overlapping segments don't double up).
    const x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0])) - r));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(...pts.map((p) => p[0])) + r));
    const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1])) - r));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(...pts.map((p) => p[1])) + r));
    if (x1 < x0 || y1 < y0) continue;
    const bw = x1 - x0 + 1;
    const cov = new Float32Array(bw * (y1 - y0 + 1));
    const segs = pts.length === 1 ? [[pts[0], pts[0]]] : pts.slice(1).map((p, i) => [pts[i], p]);
    for (const [[ax, ay], [bx, by]] of segs) {
      const sx0 = Math.max(x0, Math.floor(Math.min(ax, bx) - r)); const sx1 = Math.min(x1, Math.ceil(Math.max(ax, bx) + r));
      const sy0 = Math.max(y0, Math.floor(Math.min(ay, by) - r)); const sy1 = Math.min(y1, Math.ceil(Math.max(ay, by) + r));
      for (let y = sy0; y <= sy1; y++) {
        for (let x = sx0; x <= sx1; x++) {
          const c = brushCoverage(distToSegment(x + 0.5, y + 0.5, ax, ay, bx, by), r, soft);
          const k = (y - y0) * bw + (x - x0);
          if (c > cov[k]) cov[k] = c;
        }
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = cov[(y - y0) * bw + (x - x0)];
        if (!c) continue;
        const p = y * w + x;
        if (erase) mask[p] = Math.round(mask[p] * (1 - c));
        else mask[p] = Math.max(mask[p], Math.round(255 * c));
      }
    }
  }
  return mask;
}

/** Build the mask a zone recipe describes. */
/**
 * Everything that is not background (kort custom-product-is-default-area): a
 * flood fill from the picture's border through pixels close to the border's own
 * colour. Studio photos on an even backdrop (all of Goatlane's) come out as the
 * product; a hole inside the product is never reached, so it stays product.
 */
export function productMask(img, tol = 5) {
  const { width: w, height: h, data: d } = img;
  const bg = new Uint8Array(w * h);
  const q = new Int32Array(w * h); let head = 0; let tail = 0;
  const near = (p, r, g, b) => { const i = p * 4; return Math.abs(d[i] - r) <= tol && Math.abs(d[i + 1] - g) <= tol && Math.abs(d[i + 2] - b) <= tol; };
  const seed = (p) => { if (!bg[p]) { bg[p] = 1; q[tail++] = p; } };
  // Reference: the median-ish corner colour (the mean of the four corners).
  const ref = [0, 0, 0];
  for (const p of [0, w - 1, (h - 1) * w, h * w - 1]) for (let c = 0; c < 3; c++) ref[c] += d[p * 4 + c] / 4;
  for (let x = 0; x < w; x++) { if (near(x, ...ref)) seed(x); const b = (h - 1) * w + x; if (near(b, ...ref)) seed(b); }
  for (let y = 0; y < h; y++) { const l = y * w; if (near(l, ...ref)) seed(l); const r = l + w - 1; if (near(r, ...ref)) seed(r); }
  while (head < tail) {
    const p = q[head++]; const x = p % w; const i = p * 4;
    const r = d[i]; const g = d[i + 1]; const b = d[i + 2];
    // Step to a neighbour that is close to THIS pixel and to the backdrop (a soft
    // shadow gradient is followed, a white shoe edge next to a grey wall is not).
    const go = (n) => { if (!bg[n] && near(n, r, g, b) && near(n, ref[0], ref[1], ref[2])) { bg[n] = 1; q[tail++] = n; } };
    if (x > 0) go(p - 1);
    if (x < w - 1) go(p + 1);
    if (p >= w) go(p - w);
    if (p < w * (h - 1)) go(p + w);
  }
  const m = new Uint8Array(w * h);
  for (let p = 0; p < m.length; p++) m[p] = bg[p] ? 0 : 255;
  return m;
}

/**
 * Kort custom-area-shape-sliders: a zone's mask in three steps, so the sliders can
 * work on what was DRAWN and never on their own last result.
 *  1. zoneShape: the drawn shape (outline, clicks, strokes, AI outline), 0/255-ish.
 *  2. refineMask: Rundare (round) and Större / mindre (grow), modifiers like
 *     Photoshop's Smooth and Shift Edge. 0 = as drawn.
 *  3. zoneEdge: how the fill meets the material (print · seam · soft).
 * `ctx` = { product, others } (full-size masks): growing stops at the product's
 * outline and at the neighbouring areas.
 */
export function zoneMask(img, zone, ctx = null) {
  const { width: w, height: h } = img;
  let m = zoneShape(img, zone);
  if (zone.round || zone.grow) m = refineMask(m, w, h, zone, ctx || {});
  return zoneEdge(m, w, h, zone);
}

/** Step 1: the drawn shape of a zone, before any slider and before the edge. */
export function zoneShape(img, zone) {
  const { width: w, height: h } = img;
  let m;
  // Kort custom-whole-product-correctable: an AI start outline when there is one, else the
  // backdrop flood fill; the strokes below correct either.
  if (zone.kind === 'product') m = (zone.aiPts || []).length >= 3 ? polygonMask(w, h, zone.aiPts) : productMask(img);
  else if (zone.combine) {
    // Kort custom-tools-add-up: the tools add up. The outline and the clicks are
    // one base together; `kind` only says which tool the hand holds now.
    // Kort custom-zone-from-product: a zone may start as the whole product; strokes erase from it.
    m = zone.base === 'product' ? productMask(img).slice() : new Uint8Array(w * h);
    if ((zone.pts || []).length >= 3) {
      const pm = polygonMask(w, h, outlineOf(zone));
      for (let i = 0; i < m.length; i++) if (pm[i] > m[i]) m[i] = pm[i];
    }
    if ((zone.seeds || []).length) {
      const wm = closeHoles(wandUnion(img, zone.seeds, zone.tolerance ?? 24), w, h, 2);
      for (let i = 0; i < m.length; i++) if (wm[i] > m[i]) m[i] = wm[i];
    }
  } else if (zone.kind === 'poly') m = polygonMask(w, h, outlineOf(zone));
  else if (zone.kind === 'paint') m = new Uint8Array(w * h);
  else m = closeHoles(wandUnion(img, zone.seeds || [], zone.tolerance ?? 24), w, h, 2);
  if (zone.subtract?.length) {
    const cut = polygonMask(w, h, zone.subtract);
    for (let i = 0; i < m.length; i++) if (cut[i]) m[i] = 0;
  }
  // Brush strokes correct any base (paint zones are only strokes).
  if (zone.strokes?.length) {
    applyStrokes(m, w, h, zone.strokes);
    // Kort custom-brush-smooth-edge: the hand wobbles; the edge should not.
    // Never smooth away what is smaller than the brush itself (a dot is a dot).
    const finest = Math.min(...zone.strokes.map((st) => st.size || 20));
    m = smoothMask(m, w, h, Math.min(Math.round(Math.max(w, h) / 400), Math.floor(finest / 4)));
  }
  return m;
}

/** Step 3: how the fill meets the material. */
export function zoneEdge(m, w, h, zone) {
  // Kort custom-edge-treatment: 'print' and 'seam' end hard like a real print
  // (a 1 px antialiased edge); 'soft' or no key = the feather slider, as before.
  if (zone.edge === 'print' || zone.edge === 'seam') return crispEdge(featherMask(m, w, h, 1));
  return featherMask(m, w, h, zone.feather ?? 1);
}

/** Slider 1 = this share of the photo's long side. */
export const GROW_MAX = 0.015;
export const ROUND_MAX = 0.012;

/**
 * Step 2 (kort custom-area-shape-sliders): Rundare + Större / mindre on the drawn
 * shape. `round` 0..1 rounds the line WITHOUT changing the area (blur, then the
 * threshold that keeps the pixel count: mätt 2026-11-11, the old "Jämna till
 * kanten" lost ≈1,5 % per click). `grow` −1..1 moves the line out or in; out never
 * enters `others` and never leaves `product`. Worked in the shape's bounding box,
 * so a slider can follow the hand on a 2048 px photo. Returns a new 0/255 mask.
 */
export function refineMask(mask, w, h, { round = 0, grow = 0 } = {}, { product = null, others = [] } = {}) {
  const n = w * h;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = mask[i] > 127 ? 255 : 0;
  const unit = Math.max(w, h);
  const gr = Math.round(Math.abs(grow || 0) * unit * GROW_MAX);
  const rr = round > 0 ? Math.max(1, Math.round(round * unit * ROUND_MAX)) : 0;
  if (!gr && !rr) return out;
  const b = maskBounds(out, w, h);
  if (!b) return out;
  const pad = gr + 2 * rr + 2;
  const x0 = Math.max(0, b.x - pad); const y0 = Math.max(0, b.y - pad);
  const x1 = Math.min(w, b.x + b.w + pad); const y1 = Math.min(h, b.y + b.h + pad);
  const cw = x1 - x0; const ch = y1 - y0;
  const at = (x, y) => (y0 + y) * w + x0 + x;
  const crop = new Uint8Array(cw * ch);
  // An area drawn ON another (a patch on the side panel) is not held back by it: a neighbour is
  // one that covers less than half of this shape. Mätt 2026-11-12 (UX-rond): a patch inside
  // "Sidan" could not grow at all, since every pixel around it was Sidan's.
  let own = 0;
  const cover = others.map(() => 0);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const p = at(x, y);
      if (out[p]) { own++; others.forEach((o, k) => { if (o[p] > 127) cover[k]++; }); }
    }
  }
  const nbrs = others.filter((_, k) => cover[k] < own * 0.5);
  // Where the line may go: inside the product, outside the neighbours.
  const open = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const p = at(x, y); const q = y * cw + x;
      crop[q] = out[p];
      open[q] = (!product || product[p] > 127) && !nbrs.some((o) => o[p] > 127) ? 1 : 0;
    }
  }
  let cur = crop;
  if (gr && grow > 0) {
    const g = growMask(cur, cw, ch, gr);
    cur = cur.slice();
    for (let q = 0; q < cur.length; q++) if (!cur[q] && g[q] && open[q]) cur[q] = 255;
  } else if (gr && grow < 0) {
    const inv = new Uint8Array(cur.length);
    for (let q = 0; q < cur.length; q++) inv[q] = cur[q] ? 0 : 255;
    const g = growMask(inv, cw, ch, gr);
    cur = cur.map((v, q) => (g[q] ? 0 : v));
  }
  if (rr) {
    let area = 0;
    for (let q = 0; q < cur.length; q++) if (cur[q]) area++;
    const blur = featherMask(featherMask(cur, cw, ch, rr), cw, ch, rr);
    // The threshold that keeps the area: count from the top of the histogram.
    const hist = new Uint32Array(256);
    for (let q = 0; q < blur.length; q++) hist[blur[q]]++;
    let t = 255; let acc = hist[255];
    while (t > 1 && acc + hist[t - 1] <= area) { t--; acc += hist[t]; }
    if (t > 1 && area - acc > acc + hist[t - 1] - area) { t--; }
    const before = cur;
    cur = new Uint8Array(cur.length);
    for (let q = 0; q < cur.length; q++) cur[q] = blur[q] >= t && (before[q] || open[q]) ? 255 : 0;
  }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) out[at(x, y)] = cur[y * cw + x];
  return out;
}

/**
 * Kort custom-brush-smooth-edge: a hand-painted area gets a clean edge. Two box
 * blurs (≈ a gaussian) of radius r and a threshold at the middle: wobbles smaller
 * than r go, the shape and its area stay (a straight edge stays where it was).
 */
export function smoothMask(mask, w, h, r = 4) {
  if (r <= 0) return mask.slice();
  const bin = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) bin[i] = mask[i] > 127 ? 255 : 0;
  const b = featherMask(featherMask(bin, w, h, r), w, h, r);
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < b.length; i++) out[i] = b[i] >= 128 ? 255 : 0;
  return out;
}

/**
 * Kort custom-find-parts-clear-and-findable: SAM's "everything" answer is a coarse grid
 * (≈256 cells across), and its outline drawn cell by cell is a staircase (Calle
 * 2026-11-10: "sulan ... helt hackig"). Upsample the grid `up` times, smooth away
 * wobbles smaller than a cell, then trace: the preview looks like the area it saves.
 * Returns a polygon in photo pixels (cell = photo pixels per grid cell); [] if empty.
 */
export function gridOutline(grid, gw, gh, cell, up = 4) {
  const W = gw * up; const H = gh * up;
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / up) * gw;
    for (let x = 0; x < W; x++) if (grid[row + Math.floor(x / up)]) m[y * W + x] = 255;
  }
  // Smooth over two cells (a bite or a tooth that size is SAM's noise, not the part's
  // shape) and simplify at a cell and a half, as maskToPolygon does on the raw grid.
  const poly = maskToPolygon(smoothMask(m, W, H, 2 * up), W, H, [], { minEps: 1.5 * up });
  return poly.map(([x, y]) => [Math.round((x * cell) / up), Math.round((y * cell) / up)]);
}

/** A blurred mask made crisp again: the ramp is squeezed to ~1 px, still antialiased. */
export function crispEdge(mask) {
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) out[i] = Math.max(0, Math.min(255, (mask[i] - 128) * 2.5 + 128));
  return out;
}

/**
 * Where a print meets a seam the leather folds under: a shadow that is darkest
 * at the zone's edge and gone `px` pixels in. Returns a multiplier per pixel
 * (1 = untouched) for the zone's shading. Distance = erosion steps, 4-neighbour.
 */
export function seamShade(mask, w, h, px = 3, depth = 0.35) {
  const n = w * h;
  const out = new Float32Array(n).fill(1);
  const dist = new Uint8Array(n); // 0 = outside or not reached yet
  const inside = (p) => mask[p] > 127;
  let frontier = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!inside(p)) continue;
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1
        || !inside(p - 1) || !inside(p + 1) || !inside(p - w) || !inside(p + w);
      if (edge) { dist[p] = 1; frontier.push(p); }
    }
  }
  for (let d = 2; d <= px; d++) {
    const next = [];
    for (const p of frontier) {
      for (const q of [p - 1, p + 1, p - w, p + w]) {
        if (q < 0 || q >= n || dist[q] || !inside(q)) continue;
        dist[q] = d; next.push(q);
      }
    }
    frontier = next;
  }
  for (let p = 0; p < n; p++) {
    const d = dist[p];
    if (!d) continue;
    const t = 1 - (d - 1) / px; // 1 at the edge → 1/px at the last ring
    out[p] = 1 - depth * t * t;
  }
  return out;
}

/**
 * Hit-test a point list for node editing. `r` is the hit radius in photo px
 * (the caller converts from screen px). Returns { type: 'node', index } for a
 * point, { type: 'edge', index } to insert BEFORE `index` (closed polygon when
 * `closed`), or null.
 */
export function hitNodes(pts, x, y, r, closed = true) {
  if (!pts?.length) return null;
  let best = null; let bd = r;
  pts.forEach(([px, py], i) => {
    const d = Math.hypot(px - x, py - y);
    if (d <= bd) { bd = d; best = { type: 'node', index: i }; }
  });
  if (best || pts.length < 2) return best;
  const n = pts.length;
  const last = closed && n >= 3 ? n : n - 1;
  bd = r;
  for (let i = 0; i < last; i++) {
    const [ax, ay] = pts[i]; const [bx, by] = pts[(i + 1) % n];
    const d = distToSegment(x, y, ax, ay, bx, by);
    if (d <= bd) { bd = d; best = { type: 'edge', index: i + 1 }; }
  }
  return best;
}

/**
 * Kort custom-ai-snap-edge: a rough brush mask becomes a prompt for SAM that can
 * only refine. "Yes" points well inside the painting, "no" points on the product
 * just outside it, and the `limit` the answer is cut to (the painting grown a
 * little). Returns { pos, neg, limit } in photo px; pos is empty when the
 * painting is too thin to say anything.
 */
export function snapPrompt(brush, w, h, product = null, { inset = 0.02, margin = 0.035, maxPos = 5, maxNeg = 6 } = {}) {
  const short = Math.min(w, h);
  // Inside: the painting shrunk (grow the outside, invert).
  const outside = new Uint8Array(brush.length);
  for (let p = 0; p < brush.length; p++) outside[p] = brush[p] > 127 ? 0 : 255;
  const shrunk = growMask(outside, w, h, Math.max(1, Math.round(short * inset)));
  const limit = growMask(brush.map((v) => (v > 127 ? 255 : 0)), w, h, Math.max(2, Math.round(short * margin)));
  const b = maskBounds(brush, w, h);
  if (!b) return { pos: [], neg: [], limit };
  const pos = [];
  const grid = 5;
  for (let j = 0; j < grid && pos.length < maxPos * 3; j++) {
    for (let i = 0; i < grid; i++) {
      const x = Math.round(b.x + ((i + 0.5) / grid) * b.w); const y = Math.round(b.y + ((j + 0.5) / grid) * b.h);
      if (x >= 0 && y >= 0 && x < w && y < h && !shrunk[y * w + x]) pos.push([x, y]);
    }
  }
  // Spread: keep every k-th so the points cover the painting, not one corner.
  const step = Math.max(1, Math.ceil(pos.length / maxPos));
  const keepPos = pos.filter((_, i) => i % step === 0).slice(0, maxPos);
  // Outside: around the grown painting's box, on the product, not in the limit.
  const pad = Math.round(short * margin * 1.6);
  const bx0 = b.x - pad; const by0 = b.y - pad; const bx1 = b.x + b.w + pad; const by1 = b.y + b.h + pad;
  const cand = [];
  for (let t = 0; t < 1; t += 1 / 12) {
    cand.push([bx0 + t * (bx1 - bx0), by0], [bx0 + t * (bx1 - bx0), by1], [bx0, by0 + t * (by1 - by0)], [bx1, by0 + t * (by1 - by0)]);
  }
  const neg = [];
  for (const [fx, fy] of cand) {
    const x = Math.round(fx); const y = Math.round(fy);
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (limit[p] > 127) continue;
    if (product && !(product[p] > 127)) continue;
    neg.push([x, y]);
  }
  const nstep = Math.max(1, Math.ceil(neg.length / maxNeg));
  return { pos: keepPos, neg: neg.filter((_, i) => i % nstep === 0).slice(0, maxNeg), limit };
}

// ── Colour agreement (kort custom-ai-snap-edge) ────────────────────────────
// SAM sees edges, not "the same material". On Goatlane's white Tour it let a
// strip of the beige padded collar ride along with the heel tab (mätt
// 2026-11-06: IoU 0,77 → 0,87 against the hand-drawn tab when the strip goes,
// collar visibly gone). So after SAM: keep only pixels whose colour lies close
// to the median colour of the painted interior. If that removes much of the
// answer, the painted part is several colours (a print, a two-tone panel) and
// the answer is returned untouched.

export function srgbToLab(r, g, b) {
  const f = (c) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = f(r); const G = f(g); const B = f(b);
  const k = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = k((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = k(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = k((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/**
 * @param {{width:number,height:number,data:Uint8ClampedArray}} img the photo
 * @param {Uint8Array} mask  the AI's answer (0/255)
 * @param {Uint8Array} brush the rough painting (its shrunk interior gives the colour)
 * @param {{ maxDelta?: number, minKeep?: number, inset?: number }} [opts]
 *   maxDelta: Lab distance with lightness at half weight (shading on one
 *   material varies more in L than in hue); minKeep: below this share kept,
 *   the cut is called off.
 * @returns {{ mask: Uint8Array, kept: number, applied: boolean }}
 */
export function colourAgreement(img, mask, brush, { maxDelta = 6, minKeep = 0.75, inset = 0.02 } = {}) {
  const { width: w, height: h, data } = img;
  const outside = new Uint8Array(brush.length);
  for (let p = 0; p < brush.length; p++) outside[p] = brush[p] > 127 ? 0 : 255;
  const shrunk = growMask(outside, w, h, Math.max(1, Math.round(Math.min(w, h) * inset)));
  const labs = new Float32Array(mask.length * 3);
  const Ls = []; const As = []; const Bs = [];
  let total = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    total++;
    const c = srgbToLab(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
    labs[p * 3] = c[0]; labs[p * 3 + 1] = c[1]; labs[p * 3 + 2] = c[2];
    if (!shrunk[p]) { Ls.push(c[0]); As.push(c[1]); Bs.push(c[2]); }
  }
  if (!total) return { mask, kept: 0, applied: false };
  if (!Ls.length) { // thin painting: the whole answer gives the colour
    for (let p = 0; p < mask.length; p++) if (mask[p]) { Ls.push(labs[p * 3]); As.push(labs[p * 3 + 1]); Bs.push(labs[p * 3 + 2]); }
  }
  const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
  const mL = med(Ls); const mA = med(As); const mB = med(Bs);
  const out = new Uint8Array(mask.length);
  let kept = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const d = Math.hypot((labs[p * 3] - mL) * 0.5, labs[p * 3 + 1] - mA, labs[p * 3 + 2] - mB);
    if (d <= maxDelta) { out[p] = 255; kept++; }
  }
  const share = kept / total;
  if (share < minKeep) return { mask, kept: share, applied: false };
  return { mask: out, kept: share, applied: true };
}

/**
 * Switch the tool the hand holds on a zone (kort custom-tools-add-up). A zone from
 * before the tools added up only drew its own kind; what lay hidden in the other
 * kinds is dropped when it switches, so the picture does not change on the click.
 */
export function chooseTool(zone, kind) {
  const out = { kind, combine: true };
  if (!zone.combine) {
    if (zone.kind !== 'poly') out.pts = [];
    if (zone.kind === 'poly' || zone.kind === 'paint') out.seeds = [];
  }
  return out;
}

/** Which of the three tools have left something in the zone. */
export function zoneParts(zone) {
  const all = !!zone.combine;
  return {
    pts: (all || zone.kind === 'poly') && (zone.pts || []).length >= 3 ? zone.pts.length : 0,
    seeds: (all || zone.kind === 'wand' || !zone.kind) && (zone.seeds || []).length ? zone.seeds.length : 0,
    strokes: (zone.strokes || []).length,
    ...(zone.base === 'product' ? { base: 1 } : {}),
  };
}

/**
 * Kort custom-fit-to-neighbours, "Passa mot grannarna": a hand-drawn area meets its
 * neighbours cleanly. Two narrow bands change, nothing else:
 * - a GAP: unclaimed product pixels within `r` of this area AND within `r` of a
 *   boundary (another area, the product's edge, or a seam in the photo) are filled,
 *   growing from this area through unclaimed pixels and stopping at seams;
 * - a SPILL: pixels this area shares with another area, within `r` of this area's
 *   own edge, go back to the neighbour (the area being fitted is the one that gives way).
 * mask, product: 0/255; others: [0/255]; L: luminance 0..1 (for the seams).
 * Returns a new 0/255 mask.
 */
export function fitToNeighbours(mask, others, product, L, w, h, r = 8, { seam = 0.12 } = {}) {
  const n = w * h;
  const on = (m, p) => m[p] > 127;
  const other = new Uint8Array(n);
  for (const o of others) for (let p = 0; p < n; p++) if (on(o, p)) other[p] = 1;
  // Seams: a strong luminance step (a sewn edge is a dark line or a change of material).
  const edge = new Uint8Array(n);
  if (L) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    const gx = L[p + 1] - L[p - 1]; const gy = L[p + w] - L[p - w];
    if (Math.hypot(gx, gy) > seam) edge[p] = 1;
  }
  const out = new Uint8Array(n); for (let p = 0; p < n; p++) out[p] = on(mask, p) ? 255 : 0;
  // 1. Spill: shared with a neighbour and near this area's own edge → the neighbour's.
  const near = new Uint8Array(n); // distance (in steps) from outside this area, up to r
  let front = [];
  for (let p = 0; p < n; p++) if (!on(mask, p)) { near[p] = 1; front.push(p); }
  for (let step = 2; step <= r + 1 && front.length; step++) {
    const next = [];
    for (const p of front) {
      const x = p % w; const y = (p - x) / w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !near[q]) { near[q] = step; next.push(q); }
      }
    }
    front = next;
  }
  for (let p = 0; p < n; p++) if (out[p] && other[p] && near[p] && near[p] <= r + 1) out[p] = 0;
  // 2. Gap: grow from this area through unclaimed product, stopping at seams.
  const free = (p) => on(product, p) && !other[p] && !out[p];
  const grown = new Uint8Array(n);
  front = [];
  for (let p = 0; p < n; p++) if (out[p]) front.push(p);
  for (let step = 1; step <= r && front.length; step++) {
    const next = [];
    for (const p of front) {
      const x = p % w; const y = (p - x) / w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !grown[q] && free(q)) { grown[q] = 1; if (!edge[q]) next.push(q); }
      }
    }
    front = next;
  }
  // Only a NARROW gap: the grown pixel must also be within r of a boundary on the far side.
  const bound = new Uint8Array(n);
  front = [];
  for (let p = 0; p < n; p++) if (other[p] || !on(product, p) || edge[p]) { bound[p] = 1; front.push(p); }
  for (let step = 1; step <= r && front.length; step++) {
    const next = [];
    for (const p of front) {
      const x = p % w; const y = (p - x) / w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !bound[q] && !out[q]) { bound[q] = 1; next.push(q); }
      }
    }
    front = next;
  }
  for (let p = 0; p < n; p++) if (grown[p] && bound[p]) out[p] = 255;
  return out;
}
