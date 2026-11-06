// The pattern bends with the product (kort custom-surface-maps).
//
// Today's blend takes the photo's LIGHT (albedo × luminance) but lays a
// pattern flat in the image plane. What is missing is the surface's
// CURVATURE. A depth map of the photo (Depth Anything, once per photo, stored
// in the recipe as a small grey picture) gives normals; a pattern's
// coordinates are then pushed along them (uv' = uv + n.xy × amount, so the
// motif compresses where the surface turns away), and a soft extra shading
// from the normal's angle to the light is added on top of the usual blend.
// Same recipe = same pixels: the depth map is data in the recipe.
//
// Pure functions over ImageData-like { width, height, data }.

/** A grey image (any channel) → Float32 depth 0..1, larger = nearer. */
export function depthFromGray(img) {
  const n = img.width * img.height;
  const D = new Float32Array(n);
  let lo = 255; let hi = 0;
  for (let p = 0; p < n; p++) { const v = img.data[p * 4]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = Math.max(1, hi - lo);
  for (let p = 0; p < n; p++) D[p] = (img.data[p * 4] - lo) / span;
  return D;
}

function boxBlur(src, w, h, r) {
  if (r <= 0) return src;
  const tmp = new Float32Array(w * h); const out = new Float32Array(w * h);
  const span = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / span;
      acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / span;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/**
 * Normals from depth. Returns Float32Array(3*w*h) [nx, ny, nz] per pixel,
 * nx > 0 where the surface turns away to the right, ny > 0 downwards.
 * `relief` scales how deep the depth range is relative to the image size.
 */
export function normalsFromDepth(D, w, h, { blur = null, relief = 0.25 } = {}) {
  // The stored map is 8-bit and smaller than the photo: upscaled, it is a
  // staircase, and every step would flip the normal (mätt 2026-11-06: the
  // logos shredded). Blur over ~1.5 % of the image (two passes ≈ a soft bell)
  // so only the product's real shape is left.
  const r = blur ?? Math.max(2, Math.round(0.015 * Math.max(w, h)));
  const B = boxBlur(boxBlur(D, w, h, r), w, h, r);
  const S = relief * Math.max(w, h);
  const N = new Float32Array(3 * w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const gx = (B[y * w + Math.min(w - 1, x + 1)] - B[y * w + Math.max(0, x - 1)]) / 2;
      const gy = (B[Math.min(h - 1, y + 1) * w + x] - B[Math.max(0, y - 1) * w + x]) / 2;
      // Depth grows towards the viewer, so the surface faces away where it falls.
      let nx = -gx * S; let ny = -gy * S; let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      N[p * 3] = nx; N[p * 3 + 1] = ny; N[p * 3 + 2] = nz;
    }
  }
  return N;
}

/**
 * Push a layer's albedo along the normals: each output pixel samples the
 * albedo at (x, y) + n.xy × amount (bilinear). Only pixels inside `mask`
 * move; outside them the albedo is returned as is. Returns a new image.
 */
export function warpAlbedo(albedo, N, amount, mask = null) {
  const { width: w, height: h, data: a } = albedo;
  const out = new Uint8ClampedArray(a);
  if (!amount) return { width: w, height: h, data: out };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (mask && !mask[p]) continue;
      const sx = Math.min(w - 1, Math.max(0, x + N[p * 3] * amount));
      const sy = Math.min(h - 1, Math.max(0, y + N[p * 3 + 1] * amount));
      const x0 = Math.floor(sx); const y0 = Math.floor(sy);
      const x1 = Math.min(w - 1, x0 + 1); const y1 = Math.min(h - 1, y0 + 1);
      const fx = sx - x0; const fy = sy - y0;
      const i00 = (y0 * w + x0) * 4; const i10 = (y0 * w + x1) * 4;
      const i01 = (y1 * w + x0) * 4; const i11 = (y1 * w + x1) * 4;
      const o = p * 4;
      for (let c = 0; c < 4; c++) {
        const top = a[i00 + c] + (a[i10 + c] - a[i00 + c]) * fx;
        const bot = a[i01 + c] + (a[i11 + c] - a[i01 + c]) * fx;
        out[o + c] = top + (bot - top) * fy;
      }
    }
  }
  return { width: w, height: h, data: out };
}

// Light from above-left, towards the viewer (studio product light).
const LIGHT = (() => { const v = [-0.35, -0.5, 0.8]; const l = Math.hypot(...v); return v.map((c) => c / l); })();

/**
 * Multiply a zone's shading by how much each pixel faces the light, relative
 * to a surface facing the camera. strength 0 = unchanged. Returns a new array.
 */
export function shadeBySurface(shading, N, mask, strength) {
  const out = new Float32Array(shading);
  if (!strength) return out;
  const flat = LIGHT[2];
  for (let p = 0; p < out.length; p++) {
    if (!mask[p]) continue;
    const dot = N[p * 3] * LIGHT[0] + N[p * 3 + 1] * LIGHT[1] + N[p * 3 + 2] * LIGHT[2];
    out[p] = Math.max(0, Math.min(1.25, out[p] * (1 + strength * (dot - flat))));
  }
  return out;
}

/** How far a pattern moves at bend = 1, in photo pixels. */
export const bendPixels = (bend, w, h) => (bend || 0) * 0.03 * Math.max(w, h);
