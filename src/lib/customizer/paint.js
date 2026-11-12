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

import { srgbToLab, growMask } from './mask.js';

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

// Kort custom-polish-paste-back: the AI may re-light the product, never redraw
// the customer's mark. Where our logo/pattern ink sits, our pixels go back on top.

/**
 * Where the ink is: our render with the logo/pattern layers vs. without them.
 * Alpha 0..255 rises from `lo` to `hi` (mean channel difference) and is grown
 * by `grow` px so the antialiased rim of the mark comes back too.
 */
export function inkAlpha(withInk, without, { lo = 4, hi = 24, grow = 2 } = {}) {
  const { width: w, height: h } = withInk;
  const a = withInk.data; const b = without.data;
  let out = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < out.length; p++, i += 4) {
    const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
    out[p] = d <= lo ? 0 : d >= hi ? 255 : Math.round(((d - lo) / (hi - lo)) * 255);
  }
  for (let g = 0; g < grow; g++) {
    const nx = new Uint8Array(out);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        let m = out[p];
        if (x > 0 && out[p - 1] > m) m = out[p - 1];
        if (x < w - 1 && out[p + 1] > m) m = out[p + 1];
        if (y > 0 && out[p - w] > m) m = out[p - w];
        if (y < h - 1 && out[p + w] > m) m = out[p + w];
        nx[p] = m;
      }
    }
    out = nx;
  }
  return out;
}

/** The AI picture with our pixels put back where alpha says (same size). */
export function pasteBack(ours, theirs, alpha) {
  const out = { width: theirs.width, height: theirs.height, data: new Uint8ClampedArray(theirs.data) };
  const o = ours.data; const d = out.data;
  for (let p = 0, i = 0; p < alpha.length; p++, i += 4) {
    const k = alpha[p] / 255;
    if (!k) continue;
    d[i] += (o[i] - d[i]) * k; d[i + 1] += (o[i + 1] - d[i + 1]) * k; d[i + 2] += (o[i + 2] - d[i + 2]) * k;
  }
  return out;
}

/**
 * Marks the AI invented (mätt 2026-11-06: a ghost logo on the heel tab, one on
 * the collar): pixels outside `alpha` that the AI painted in one of the logo's
 * colours where our picture had something else. Returns a 0/255 mask to grow
 * and paste back. `palette` = [[r,g,b], …] from the customer's logos.
 */
export function inventedMarks(ours, theirs, alpha, palette, { near = 45, changed = 70, base = null, photo = 24, slack = 8 } = {}) {
  const out = new Uint8Array(alpha.length);
  if (!palette.length) return out;
  const o = ours.data; const t = theirs.data;
  const w = theirs.width; const h = theirs.height;
  for (let p = 0, i = 0; p < alpha.length; p++, i += 4) {
    if (alpha[p] > 127) continue;
    // Kort custom-polish-gates-mark-only: going back to the PHOTO is never an invention
    // (Pro left the laces white under a rough burgundy outline; that was the point).
    // Near the photo within a few px: the answer is lined up by its box, not to the pixel.
    if (base && nearPhoto(t, base, i, p % w, (p / w) | 0, w, h, photo, slack)) continue;
    const dr = t[i] - o[i]; const dg = t[i + 1] - o[i + 1]; const db = t[i + 2] - o[i + 2];
    if (Math.sqrt(dr * dr + dg * dg + db * db) < changed) continue;
    for (const [r, g, b] of palette) {
      const er = t[i] - r; const eg = t[i + 1] - g; const eb = t[i + 2] - b;
      if (Math.sqrt(er * er + eg * eg + eb * eb) < near) { out[p] = 255; break; }
    }
  }
  return out;
}

/** Is the AI's pixel the photo's, here or within `slack` px (registration is not exact)? */
function nearPhoto(t, base, i, x, y, w, h, photo, slack) {
  const b = base.data;
  for (let dy = -slack; dy <= slack; dy += slack) {
    const yy = y + dy; if (yy < 0 || yy >= h) continue;
    for (let dx = -slack; dx <= slack; dx += slack) {
      const xx = x + dx; if (xx < 0 || xx >= w) continue;
      const j = (yy * w + xx) * 4;
      if (Math.hypot(t[i] - b[j], t[i + 1] - b[j + 1], t[i + 2] - b[j + 2]) < photo) return true;
    }
  }
  return false;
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

/**
 * The customer's colour stays theirs (Calle 2026-11-06: the AI painted half the
 * navy side panel back to white and left blue streaks at the heel). Inside `mask`
 * the AI may only bring light: our pixel times the AI's brightness relative to
 * ours, held to a narrow band so it can shade but never repaint.
 * Returns a copy of `theirs` with that applied.
 */
export function keepColour(ours, theirs, mask, { min = 0.8, max = 1.2 } = {}) {
  const out = { width: theirs.width, height: theirs.height, data: new Uint8ClampedArray(theirs.data) };
  const o = ours.data; const t = theirs.data; const d = out.data;
  const lum = (a, i) => 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const k = mask[p] / 255;
    if (!k) continue;
    const lo = lum(o, i);
    let r = lo > 1 ? lum(t, i) / lo : 1;
    r = r < min ? min : r > max ? max : r;
    for (let c = 0; c < 3; c++) d[i + c] = t[i + c] + (Math.min(255, o[i + c] * r) - t[i + c]) * k;
  }
  return out;
}

/**
 * Where the AI changed the COLOUR, not the light (kort custom-polish-keeps-photo-colours,
 * Calle 2026-11-08: Gemini painted the photo's own navy heel tab white, outside
 * every area the customer drew). Compares a/b in Lab and ignores L, so shadows and
 * gloss stay the AI's. Returns a 0/255 mask inside `mask`.
 */
export function recolouredMask(ours, theirs, mask, { maxDelta = 12 } = {}) {
  const out = new Uint8Array(mask.length);
  const o = ours.data; const t = theirs.data;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (mask[p] < 128) continue;
    const a = srgbToLab(o[i], o[i + 1], o[i + 2]); const b = srgbToLab(t[i], t[i + 1], t[i + 2]);
    if (Math.hypot(a[1] - b[1], a[2] - b[2]) > maxDelta) out[p] = 255;
  }
  return out;
}

/**
 * Recolour a logo but keep its ink (kort custom-logo-recolour-by-colour): the
 * darkest colour (the outline, the lettering) stays, every other colour becomes
 * `rgb`. A crest in white on navy keeps its black lines. Antialiased edges blend.
 * Pure over { width, height, data }; returns a new image.
 */
export function keepInk(img, rgb) {
  const { data } = img;
  const out = { width: img.width, height: img.height, data: new Uint8ClampedArray(data) };
  const L = (i) => (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  const ls = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) ls.push(L(i));
  if (!ls.length) return out;
  ls.sort((a, b) => a - b);
  // The ink = the darkest tone in the logo, if it is clearly darker than the rest.
  const dark = ls[Math.floor(ls.length * 0.05)];
  const cut = dark + 0.15;
  const d = out.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const l = L(i);
    const t = Math.min(1, Math.max(0, (l - (cut - 0.06)) / 0.12)); // 0 = ink, 1 = recolour
    d[i] = data[i] + (rgb[0] - data[i]) * t;
    d[i + 1] = data[i + 1] + (rgb[1] - data[i + 1]) * t;
    d[i + 2] = data[i + 2] + (rgb[2] - data[i + 2]) * t;
  }
  return out;
}

/** Separable box blur of a w×h Float32Array (radius r), clamped at the edges. */
export function boxBlur(src, w, h, r) {
  if (r < 1) return Float32Array.from(src);
  const tmp = new Float32Array(w * h); const out = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w; let s = 0;
    for (let k = -r; k <= r; k++) s += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / n;
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / n;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/**
 * Kort custom-polish-relight-not-replace (Calle 2026-11-08: "mönstret förblir en
 * platt dekal"): inside `alpha` keep OUR albedo (shape, colour, motif geometry)
 * and take the AI's LIGHT. ratio = blur(L theirs) / blur(L ours), held to
 * [min, max]; the blur (≈1 % of the width) keeps a motif the AI nudged from
 * leaking in as a ghost edge. `grain` adds the AI's fine detail (creases, the
 * material's grain), each pixel's offset clipped to ±`grainClip` so a moved
 * motif edge (high contrast) never comes through, only texture (low contrast).
 * Returns a copy of `onto` (default `theirs`) with ours-relit blended in by alpha.
 */
export function relight(ours, theirs, alpha, { min = 0.6, max = 1.3, blur, grain = 0.3, grainClip = 10, onto = theirs } = {}) {
  const { width: w, height: h } = theirs;
  const o = ours.data; const t = theirs.data;
  const out = { width: w, height: h, data: new Uint8ClampedArray(onto.data) };
  const d = out.data;
  const n = w * h;
  const Lo = new Float32Array(n); const Lt = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    Lo[p] = 0.299 * o[i] + 0.587 * o[i + 1] + 0.114 * o[i + 2];
    Lt[p] = 0.299 * t[i] + 0.587 * t[i + 1] + 0.114 * t[i + 2];
  }
  const r = Math.max(1, Math.round(blur ?? w * 0.01));
  const Bo = boxBlur(Lo, w, h, r); const Bt = boxBlur(Lt, w, h, r);
  // Fine detail = the AI's luminance minus a small blur of it (a few px).
  const Ft = grain ? boxBlur(Lt, w, h, Math.max(1, Math.round(r / 4))) : null;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const k = alpha[p] / 255;
    if (!k) continue;
    let ratio = Bo[p] > 1 ? Bt[p] / Bo[p] : 1;
    ratio = ratio < min ? min : ratio > max ? max : ratio;
    let g = 0;
    if (Ft) { g = (Lt[p] - Ft[p]) * grain; g = g < -grainClip ? -grainClip : g > grainClip ? grainClip : g; }
    for (let c = 0; c < 3; c++) {
      const v = o[i + c] * ratio + g;
      d[i + c] = d[i + c] + (v - d[i + c]) * k;
    }
  }
  return out;
}

/** Chamfer distance (px, 3-4 metric / 3) from every pixel to the nearest ink pixel (255). */
function distanceToInk(solid, w, h) {
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let p = 0; p < d.length; p++) d[p] = solid[p] ? 0 : INF;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x; let v = d[p];
    if (x > 0) v = Math.min(v, d[p - 1] + 3);
    if (y > 0) { v = Math.min(v, d[p - w] + 3); if (x > 0) v = Math.min(v, d[p - w - 1] + 4); if (x < w - 1) v = Math.min(v, d[p - w + 1] + 4); }
    d[p] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const p = y * w + x; let v = d[p];
    if (x < w - 1) v = Math.min(v, d[p + 1] + 3);
    if (y < h - 1) { v = Math.min(v, d[p + w] + 3); if (x < w - 1) v = Math.min(v, d[p + w + 1] + 4); if (x > 0) v = Math.min(v, d[p + w - 1] + 4); }
    d[p] = v;
  }
  for (let p = 0; p < d.length; p++) d[p] /= 3;
  return d;
}

/**
 * Kort custom-mark-patch-stays-on-its-part: the surface a mark sits on, as a mask. Each pixel's
 * surface is WHICH of the coloured areas cover it (none = the bare photo, e.g. a gap between two
 * drawn areas); the mark's surface is the most common one under its ink. Shrunk by `shrink` px
 * so the patch stops short of the edge instead of on it.
 */
export function markSurface(areaMasks, ink, w, h, { shrink = 2 } = {}) {
  const n = w * h;
  const sig = new Uint32Array(n);
  areaMasks.slice(0, 31).forEach((m, k) => { const bit = 1 << k; for (let p = 0; p < n; p++) if (m[p] > 127) sig[p] |= bit; });
  const votes = new Map();
  for (let p = 0; p < n; p++) if (ink[p] >= 128) votes.set(sig[p], (votes.get(sig[p]) || 0) + 1);
  if (!votes.size) return null;
  const s0 = [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const outside = new Uint8Array(n);
  for (let p = 0; p < n; p++) outside[p] = sig[p] === s0 ? 0 : 255;
  const grown = shrink > 0 ? growMask(outside, w, h, shrink) : outside;
  const within = new Uint8Array(n);
  for (let p = 0; p < n; p++) within[p] = grown[p] > 127 ? 0 : 255;
  return within;
}

/**
 * Kort custom-polish-one-mark (Calle 2026-11-12: "den la typ en logga ovanpå den genererade
 * snyggare loggan"): when our small mark goes back into the AI picture, the AI's own drawing of
 * it must go. Putting back only our ink left the AI's mark around it wherever the AI drew it a
 * little larger or off, so two marks showed. The whole footprint (the ink grown by `spread` of
 * its width, feathered) takes OUR pixels with the AI's light, and the light is blurred over a
 * large radius so the AI's mark cannot come through as a brighter ghost.
 */
export function restoreMark(ours, theirs, ink, { spread = 0.22, grain = 0.35, grainClip = 6, within = null, keepBelow = 10 } = {}) {
  const { width: w, height: h } = theirs;
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let p = 0; p < ink.length; p++) {
    if (ink[p] < 128) continue;
    const x = p % w; const y = (p - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return { image: theirs, footprint: new Uint8Array(w * h) };
  const size = Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const g = Math.max(2, Math.round(size * spread));
  const solid = new Uint8Array(w * h);
  for (let p = 0; p < ink.length; p++) solid[p] = ink[p] >= 128 ? 255 : 0;
  // Kort custom-mark-patch-keeps-the-ai-leather (Calle 2026-11-12: "en svag fyrkantig linje runt
  // loggan"). Mätt: growMask grows with two straight sweeps (a SQUARE), and the edge faded over a
  // third of it, so our smooth sketch leather met the AI's grained leather in a square line. Now:
  // the reach is ROUND (distance to the ink), fades over its whole outer half, and inside it every
  // pixel decides for itself: the AI's own leather stays the AI's, only the AI's drawing of the
  // mark (pixels unlike the leather around) takes our material.
  const dist = distanceToInk(solid, w, h);
  const reach = new Uint8Array(w * h);
  for (let p = 0; p < reach.length; p++) {
    const d = dist[p];
    reach[p] = d <= g * 0.5 ? 255 : d >= g ? 0 : Math.round(255 * (g - d) / (g * 0.5));
  }
  // Kort custom-mark-patch-stays-on-its-part (Calle 2026-11-12, mätt): the patch carried our
  // sketch's edge and the unpainted gap between two areas into the AI picture as a light line
  // where the leather met the suede. `within` = the surface the mark sits on; outside it the
  // AI picture stays the AI's (our ink is always ours).
  if (within) {
    for (let p = 0; p < reach.length; p++) if (!(within[p] > 127) && !solid[p]) { reach[p] = 0; }
  }
  // The AI's leather colour, measured in a ring just outside the reach.
  const ring = new Uint8Array(w * h);
  for (let p = 0; p < ring.length; p++) if (dist[p] > g && dist[p] <= g * 1.5 && (!within || within[p] > 127)) ring[p] = 255;
  const o = ours.data; const t = theirs.data;
  const sumO = [0, 0, 0]; const sumT = [0, 0, 0]; let n = 0;
  for (let p = 0, i = 0; p < ring.length; p++, i += 4) {
    if (!ring[p]) continue;
    for (let c = 0; c < 3; c++) { sumO[c] += o[i + c]; sumT[c] += t[i + c]; }
    n++;
  }
  const gain = [0, 1, 2].map((c) => (n && sumO[c] > n ? Math.min(3, Math.max(0.2, sumT[c] / sumO[c])) : 1));
  const leather = n ? srgbToLab(sumT[0] / n, sumT[1] / n, sumT[2] / n) : null;
  const adj = { width: w, height: h, data: new Uint8ClampedArray(o) };
  const a = adj.data;
  const footprint = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < solid.length; p++, i += 4) {
    if (!reach[p]) continue;
    const material = 1 - Math.min(1, (ink[p] || 0) / 255);
    for (let c = 0; c < 3; c++) a[i + c] = o[i + c] * (1 + (gain[c] - 1) * material);
    if (solid[p] || !leather) { footprint[p] = reach[p]; continue; }
    // Like the leather around (chroma first, light as a tie-breaker, as snapToPalette) = keep the AI.
    const L = srgbToLab(t[i], t[i + 1], t[i + 2]);
    const dE = Math.hypot(L[1] - leather[1], L[2] - leather[2]) + Math.abs(L[0] - leather[0]) * 0.25;
    const replace = dE <= keepBelow ? 0 : dE >= keepBelow * 2 ? 1 : (dE - keepBelow) / keepBelow;
    footprint[p] = Math.round(reach[p] * Math.max(replace, (ink[p] || 0) / 255));
  }
  const image = relight(adj, theirs, footprint, { min: 1, max: 1, grain, grainClip });
  return { image, footprint, gain };
}

/**
 * Kort custom-polish-pattern-follows-surface (skyddsräcke v2): inside a pattern panel
 * the AI's GEOMETRY stays (the print bends with the shoe, tucks under a seam) but every
 * pixel takes the nearest of the pattern's own colours (compared in Lab a/b + L), lit
 * by the AI: colour × (AI luminance / colour luminance), held to [min, max]. Pixels the
 * AI left as the bare material (nearer `ground` than any print colour) stay the AI's.
 * `palette` = [[r,g,b], …] print colours; `ground` = [r,g,b] or null.
 */
export function snapToPalette(theirs, mask, palette, { ground = null, min = 0.5, max = 1.4 } = {}) {
  const out = { width: theirs.width, height: theirs.height, data: new Uint8ClampedArray(theirs.data) };
  if (!palette.length) return out;
  const t = theirs.data; const d = out.data;
  const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const labs = palette.map(([r, g, b]) => srgbToLab(r, g, b));
  const groundLab = ground ? srgbToLab(...ground) : null;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const k = mask[p] / 255;
    if (!k) continue;
    const L = srgbToLab(t[i], t[i + 1], t[i + 2]);
    // Chroma first (shading changes L, not a/b), L as a light tie-breaker.
    const dist = (q) => Math.hypot(L[1] - q[1], L[2] - q[2]) + Math.abs(L[0] - q[0]) * 0.25;
    let best = 0; let bd = Infinity;
    labs.forEach((q, j) => { const dd = dist(q); if (dd < bd) { bd = dd; best = j; } });
    if (groundLab && dist(groundLab) < bd) continue;
    const [r, g, b] = palette[best];
    const lp = lum(r, g, b);
    let ratio = lp > 1 ? lum(t[i], t[i + 1], t[i + 2]) / lp : 1;
    ratio = ratio < min ? min : ratio > max ? max : ratio;
    d[i] = t[i] + (Math.min(255, r * ratio) - t[i]) * k;
    d[i + 1] = t[i + 1] + (Math.min(255, g * ratio) - t[i + 1]) * k;
    d[i + 2] = t[i + 2] + (Math.min(255, b * ratio) - t[i + 2]) * k;
  }
  return out;
}

/**
 * Kort custom-polish-mark-as-print: did the AI keep the customer's MARK? Inside `mask`,
 * each pixel is ink when it is nearer one of the mark's `prints` than the `ground`
 * (chroma first, as in snapToPalette). The answer is the IoU of ours and theirs: 1 =
 * the same mark, lit differently; low = the AI moved, redrew or dropped it.
 */
export function markAgreement(ours, theirs, mask, prints, ground) {
  if (!prints.length || !ground) return 0;
  const labs = prints.map(([r, g, b]) => srgbToLab(r, g, b));
  const gl = srgbToLab(...ground);
  const isInk = (d, i) => {
    const L = srgbToLab(d[i], d[i + 1], d[i + 2]);
    const dist = (q) => Math.hypot(L[1] - q[1], L[2] - q[2]) + Math.abs(L[0] - q[0]) * 0.25;
    return Math.min(...labs.map(dist)) < dist(gl);
  };
  let inter = 0; let uni = 0;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (mask[p] <= 127) continue;
    const a = isInk(ours.data, i); const b = isInk(theirs.data, i);
    if (a && b) inter++; if (a || b) uni++;
  }
  return uni ? inter / uni : 0;
}

/** The average colour of `img` inside `mask` (0/255), or null when empty. */
export function meanColour(img, mask) {
  let r = 0; let g = 0; let b = 0; let n = 0;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) if (mask[p] > 127) { r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++; }
  return n ? [r / n, g / n, b / n] : null;
}

/**
 * Kort custom-polish-register (mätt 2026-11-10: Nano Banana Pro håller utsnittet för
 * ögat men skon ligger ~10 px förskjuten och något större, så loggan föll på drift 76):
 * the box of everything that is not the backdrop (the corner colour). Returns
 * { x, y, w, h } in pixels, or null when the picture is only backdrop.
 */
export function productBox(img, tol = 24) {
  const { width: w, height: h, data: d } = img;
  const ref = [0, 0, 0];
  for (const p of [0, w - 1, (h - 1) * w, h * w - 1]) for (let c = 0; c < 3; c++) ref[c] += d[p * 4 + c] / 4;
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  // Every other row and column: plenty for a box, a quarter of the work.
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      if (Math.abs(d[i] - ref[0]) + Math.abs(d[i + 1] - ref[1]) + Math.abs(d[i + 2] - ref[2]) <= tol) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Where to read the answer so its product lies on ours: the source rectangle (in the
 * answer's pixels) that maps onto our whole W×H picture, plus how far the two boxes'
 * shapes differ (0 = same shape; > 0.05 = the AI reframed or redrew the product).
 */
export function registerBoxes(ours, theirs, W, H) {
  if (!ours || !theirs) return null;
  const sx = theirs.w / ours.w; const sy = theirs.h / ours.h;
  const shape = Math.abs(sx / sy - 1);
  return { x: theirs.x - ours.x * sx, y: theirs.y - ours.y * sy, w: W * sx, h: H * sy, shape };
}

/**
 * Kort custom-polish-gates-mark-only: a colour panel is judged as a PANEL. Mean colour of
 * the AI's pixels and ours inside `mask`, leaving out where the AI went back to the photo
 * (`base`). Returns { dist, kept } — dist = RGB distance of the two means (0..441),
 * kept = share of the panel the AI coloured (not the photo). null when nothing to judge.
 */
export function panelColourMatch(ours, theirs, base, mask, { photo = 24 } = {}) {
  const o = ours.data; const t = theirs.data; const b = base.data;
  let n = 0; let all = 0; const so = [0, 0, 0]; const st = [0, 0, 0];
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (mask[p] < 128) continue;
    all++;
    if (Math.hypot(t[i] - b[i], t[i + 1] - b[i + 1], t[i + 2] - b[i + 2]) < photo) continue;
    for (let c = 0; c < 3; c++) { so[c] += o[i + c]; st[c] += t[i + c]; }
    n++;
  }
  if (!n) return null;
  return { dist: Math.hypot(so[0] / n - st[0] / n, so[1] / n - st[1] / n, so[2] / n - st[2] / n), kept: n / all };
}

/** Where the AI's answer is the photo again (RGB distance < `photo`): 0/255 inside `mask`. */
export function backToPhoto(theirs, base, mask, { photo = 24 } = {}) {
  const out = new Uint8Array(mask.length);
  const t = theirs.data; const b = base.data;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (mask[p] < 128) continue;
    if (Math.hypot(t[i] - b[i], t[i + 1] - b[i + 1], t[i + 2] - b[i + 2]) < photo) out[p] = 255;
  }
  return out;
}

/**
 * Kort custom-polish-colour-as-instruction (mätt 2026-11-10, ex-colour): asked to recolour
 * "Sidan" the model dyes the whole panel to its seams, past our rough map. Those pixels
 * are the instruction carried out, not a recolour nobody asked for and not an invented
 * mark. Where the answer has one of the asked colours (the same hue angle in Lab, any shade
 * of it: dyed leather in shadow is darker AND less saturated) within `reach` px of the area
 * that colour was asked for: 255. Greys and whites never count (chroma below `minChroma`).
 * Shadows (mätt 2026-11-10, ex-logo replay: the collar under the heel tab, Lab L≈11, hue 27°
 * off the asked navy): near-black has no reliable hue, so a dark pixel (L < `shadowL`) within
 * `shadowReach` px of a pixel already counted is the same dyed material in shadow: 255 too.
 * zones: [{ mask: Uint8Array (0/255), rgb: [r, g, b] }].
 */
export function instructedSpill(theirs, zones, w, h, { reach = 0, maxHue = 20, minChroma = 8, shadowReach = 0, shadowL = 25 } = {}) {
  const out = new Uint8Array(w * h);
  const t = theirs.data;
  for (const { mask, rgb } of zones) {
    const near = growMask(mask, w, h, reach);
    const want = srgbToLab(rgb[0], rgb[1], rgb[2]);
    // An asked colour that is itself grey/white has no hue to follow: nothing spills.
    if (Math.hypot(want[1], want[2]) < minChroma) continue;
    const wantHue = Math.atan2(want[2], want[1]);
    const lim = (maxHue * Math.PI) / 180;
    for (let p = 0, i = 0; p < out.length; p++, i += 4) {
      if (out[p] || near[p] < 128) continue;
      const got = srgbToLab(t[i], t[i + 1], t[i + 2]);
      if (Math.hypot(got[1], got[2]) < minChroma) continue;
      let d = Math.abs(Math.atan2(got[2], got[1]) - wantHue);
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d <= lim) out[p] = 255;
    }
  }
  if (shadowReach > 0) {
    const close = growMask(out, w, h, shadowReach);
    const shade = new Uint8Array(w * h);
    for (let p = 0, i = 0; p < out.length; p++, i += 4) {
      if (out[p] || close[p] < 128) continue;
      if (srgbToLab(t[i], t[i + 1], t[i + 2])[0] < shadowL) shade[p] = 255;
    }
    for (let p = 0; p < out.length; p++) if (shade[p]) out[p] = 255;
  }
  return out;
}
