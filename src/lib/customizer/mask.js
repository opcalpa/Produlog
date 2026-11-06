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

/** Number of pixels with alpha > 0. */
export function maskArea(mask) {
  let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) n++;
  return n;
}

/** Build the mask a zone recipe describes. */
export function zoneMask(img, zone) {
  const { width: w, height: h } = img;
  let m;
  if (zone.kind === 'poly') m = polygonMask(w, h, zone.pts);
  else m = closeHoles(wandUnion(img, zone.seeds || [], zone.tolerance ?? 24), w, h, 2);
  if (zone.subtract?.length) {
    const cut = polygonMask(w, h, zone.subtract);
    for (let i = 0; i < m.length; i++) if (cut[i]) m[i] = 0;
  }
  return featherMask(m, w, h, zone.feather ?? 1);
}
