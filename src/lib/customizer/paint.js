// The one blend every layer goes through: albedo × shading.
//
// A product photo is (roughly) albedo × light. The light is what makes a
// logo look printed ON the leather instead of pasted over the photo: grain,
// creases, the shadow under the collar. We estimate it per zone as the
// photo's luminance divided by the zone's brightest typical value, so a white
// panel has shading ≈ 1 where it is lit and < 1 in its folds. Every layer
// (a colour, a pattern, a logo) is then written as its own colour × that
// shading. Recolouring the heel tab and printing a logo on the side are the
// same operation with different albedo.
//
// Pure functions over ImageData-like { width, height, data }.

/** Rec. 709 luma of every pixel, 0..1. */
export function luminance(img) {
  const { data } = img;
  const n = img.width * img.height;
  const L = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    L[p] = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  }
  return L;
}

/** The q-th percentile (0..1) of L over the pixels where mask > 127. */
export function maskedPercentile(L, mask, q = 0.95) {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let p = 0; p < L.length; p++) {
    if (mask[p] > 127) { hist[Math.min(255, Math.round(L[p] * 255))]++; n++; }
  }
  if (!n) return 1;
  const target = q * n;
  let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return Math.max(1 / 255, v / 255); }
  return 1;
}

/**
 * Shading for one zone: L / Lref, clamped. Lref is the zone's 95th percentile,
 * so the lit part of the panel maps to ~1 and a light-grey suede tab
 * recolours to the full target colour instead of a dimmed one. `contrast`
 * (default 1) exaggerates or flattens the leather texture.
 */
export function zoneShading(L, mask, { contrast = 1, q = 0.95 } = {}) {
  const ref = maskedPercentile(L, mask, q);
  const S = new Float32Array(L.length);
  for (let p = 0; p < L.length; p++) {
    if (!mask[p]) continue;
    let s = L[p] / ref;
    if (contrast !== 1) s = 1 + (s - 1) * contrast;
    S[p] = Math.max(0, Math.min(1.25, s));
  }
  return S;
}

/**
 * Write albedo × shading into `dst` through `mask`.
 *  - albedo: ImageData-like, same size; its alpha is the layer's coverage
 *    (a logo's shape, a pattern's tiles, 255 everywhere for a flat colour).
 *  - opacity 0..1 for the whole layer.
 *  - gloss 0..1: how much of the photo's highlights (shading > 1) is added
 *    back on top, so a navy panel still catches light on its ridge.
 * Mutates and returns dst.
 */
export function paintLayer(dst, albedo, mask, shading, { opacity = 1, gloss = 0.6 } = {}) {
  const d = dst.data; const a = albedo.data;
  const n = dst.width * dst.height;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const m = mask[p];
    if (!m) continue;
    const cov = (a[i + 3] / 255) * (m / 255) * opacity;
    if (cov <= 0) continue;
    const s = shading[p];
    const hi = s > 1 ? (s - 1) * gloss * 255 : 0;
    const k = Math.min(1, s);
    const r = a[i] * k + hi; const g = a[i + 1] * k + hi; const b = a[i + 2] * k + hi;
    d[i] = d[i] + (r - d[i]) * cov;
    d[i + 1] = d[i + 1] + (g - d[i + 1]) * cov;
    d[i + 2] = d[i + 2] + (b - d[i + 2]) * cov;
  }
  return dst;
}

// Kort custom-ai-polish: did an AI version keep the customer's mark?
/** Mean RGB distance (0..441) between two same-size images inside mask > 127. */
export function logoDrift(ours, theirs, mask) {
  const a = ours.data; const b = theirs.data;
  let sum = 0; let n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (mask[p] <= 127) continue;
    const i = p * 4;
    const dr = a[i] - b[i]; const dg = a[i + 1] - b[i + 1]; const db = a[i + 2] - b[i + 2];
    sum += Math.sqrt(dr * dr + dg * dg + db * db); n++;
  }
  return n ? sum / n : 0;
}

/** Above this mean distance in the logo zones the AI changed the customer's mark. */
export const DRIFT_LIMIT = 38;

/**
 * The image models' ratios and the pixel size they really answer in (mätt
 * 2026-11-06: "4:5" comes back 896×1152 = 0.778, not 0.800). Padding to the
 * REAL size makes the answer lie on ours with one uniform scale.
 */
export const MODEL_SIZES = {
  '1:1': [1024, 1024], '2:3': [832, 1248], '3:2': [1248, 832], '3:4': [864, 1184], '4:3': [1184, 864],
  '4:5': [896, 1152], '5:4': [1152, 896], '9:16': [768, 1344], '16:9': [1344, 768], '21:9': [1536, 672],
};
export const MODEL_ASPECTS = Object.keys(MODEL_SIZES);
const ratioOf = (a) => MODEL_SIZES[a][0] / MODEL_SIZES[a][1];
export function nearestAspect(w, h) {
  const r = Math.log(w / h);
  let best = MODEL_ASPECTS[0]; let d = Infinity;
  for (const a of MODEL_ASPECTS) {
    const dd = Math.abs(Math.log(ratioOf(a)) - r);
    if (dd < d) { d = dd; best = a; }
  }
  return best;
}
/** Padding that turns w×h into exactly the model's answer ratio (centred): { W, H, x, y, ratio }. */
export function padToAspect(w, h, aspect) {
  const target = ratioOf(aspect);
  if (w / h > target) { const H = Math.round(w / target); return { W: w, H, x: 0, y: Math.round((H - h) / 2), ratio: target }; }
  const W = Math.round(h * target); return { W, H: h, x: Math.round((W - w) / 2), y: 0, ratio: target };
}

/** '#rrggbb' → [r, g, b]. */
export function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return [parseInt(v.slice(0, 2), 16) || 0, parseInt(v.slice(2, 4), 16) || 0, parseInt(v.slice(4, 6), 16) || 0];
}

/** [r, g, b] → '#rrggbb'. */
export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
