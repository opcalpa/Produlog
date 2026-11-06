// A partner's logo, made ready to print: background out, colours read.
//
// Club logos arrive as JPEGs on a white plate as often as clean PNG/SVG. The
// plate is removed with the same wand the zones use, seeded from the four
// corners, so a logo that already has transparency passes through untouched.

import { magicWand, featherMask } from './mask.js';
import { rgbToHex } from './paint.js';

/** True when any corner pixel is (nearly) transparent: nothing to remove. */
export function hasTransparentCorner(img) {
  const { width: w, height: h, data } = img;
  return [0, w - 1, (h - 1) * w, h * w - 1].some((p) => data[p * 4 + 3] < 16);
}

/**
 * Remove a flat background plate. Returns a NEW ImageData-like with alpha 0
 * where the plate was and a 1 px soft edge. `tolerance` in RGB units.
 */
export function keyOutBackground(img, tolerance = 40) {
  const { width: w, height: h, data } = img;
  const out = { width: w, height: h, data: new Uint8ClampedArray(data) };
  if (hasTransparentCorner(img)) return out;
  const plate = new Uint8Array(w * h);
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) {
    const m = magicWand(img, x, y, tolerance);
    for (let i = 0; i < m.length; i++) if (m[i]) plate[i] = 255;
  }
  // Soften only the plate's own rim (min with the hard plate), so the mark
  // keeps its full edge and the JPEG halo pixels just outside it fade.
  const soft = featherMask(plate, w, h, 1);
  for (let p = 0; p < w * h; p++) {
    const cut = Math.min(plate[p], soft[p]);
    out.data[p * 4 + 3] = Math.round(out.data[p * 4 + 3] * (1 - cut / 255));
  }
  return out;
}

/** Trim to the opaque bounding box, so placement sizes the MARK, not the file. */
export function trimTransparent(img, threshold = 8) {
  const { width: w, height: h, data } = img;
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > threshold) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return img;
  const tw = x1 - x0 + 1; const th = y1 - y0 + 1;
  const out = { width: tw, height: th, data: new Uint8ClampedArray(tw * th * 4) };
  for (let y = 0; y < th; y++) {
    out.data.set(data.subarray(((y0 + y) * w + x0) * 4, ((y0 + y) * w + x1 + 1) * 4), y * tw * 4);
  }
  return out;
}

/**
 * The logo's own colours, most used first: k-means (k ≤ 4) over opaque
 * pixels, near-white and near-black kept as candidates but ranked last, since
 * a club's colour is rarely its outline. Deterministic seeding.
 */
export function logoPalette(img, k = 4) {
  const { data } = img;
  const px = [];
  const step = Math.max(1, Math.floor((img.width * img.height) / 20000));
  for (let p = 0; p < img.width * img.height; p += step) {
    const i = p * 4;
    if (data[i + 3] > 200) px.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (!px.length) return [];
  // Seed with evenly spaced samples after sorting by luma: stable across runs.
  const sorted = px.slice().sort((a, b) => (a[0] * 2 + a[1] * 7 + a[2]) - (b[0] * 2 + b[1] * 7 + b[2]));
  let centers = Array.from({ length: Math.min(k, sorted.length) }, (_, j) => sorted[Math.floor(((j + 0.5) / k) * sorted.length)].slice());
  let counts = [];
  for (let iter = 0; iter < 8; iter++) {
    const sums = centers.map(() => [0, 0, 0]);
    counts = centers.map(() => 0);
    for (const c of px) {
      let best = 0; let bd = Infinity;
      centers.forEach((m, j) => {
        const d = (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      });
      sums[best][0] += c[0]; sums[best][1] += c[1]; sums[best][2] += c[2]; counts[best]++;
    }
    centers = centers.map((m, j) => (counts[j] ? sums[j].map((s) => s / counts[j]) : m));
  }
  const isNeutral = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 24 && (r > 225 || r < 40);
  return centers
    .map((c, j) => ({ hex: rgbToHex(c), share: counts[j] / px.length, neutral: isNeutral(c) }))
    .filter((c) => c.share > 0.03)
    .sort((a, b) => (a.neutral - b.neutral) || (b.share - a.share));
}
