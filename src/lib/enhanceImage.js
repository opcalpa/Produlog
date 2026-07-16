// AI Image Studio — Tier 1, capability 1: studio backdrop (0 credits).
//
// Turns a rough phone photo (messy background) into a clean, uniform catalog
// image WITHOUT altering the product itself: cut the product out (reusing the
// existing client-side cutout engine), then paint it centered on a clean
// backdrop at a consistent aspect + padding. Run over a whole selection and a
// jumbled set becomes one coherent, premium-looking set. Fully client-side,
// no API key, no credits.
//
// The sacred line (see BACKLOG "AI Image Studio"): we composite the REAL
// product pixels — nothing about the product is generated or approximated.
// Only the world around it (the backdrop) changes, and the original is always
// preserved for revert.
//
// This is the first capability of a shared module — the engine other doors
// (library, Assets panel, catalog inspector) and future capabilities
// (relight, upscale, scene) all build on. One implementation, many doors.

import { cutoutImage } from './removeBackground';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

// Small hex lighten for the 'soft' gradient backdrop.
function lighten(hex, amt) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
  if (!m) return hex;
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const mix = (c) => clamp(Math.round(parseInt(c, 16) + (255 - parseInt(c, 16)) * amt));
  const toHex = (v) => v.toString(16).padStart(2, '0');
  return `#${toHex(mix(m[1]))}${toHex(mix(m[2]))}${toHex(mix(m[3]))}`;
}

function paintBackdrop(ctx, w, h, backdrop, color) {
  if (backdrop === 'soft') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, lighten(color || '#e9e9ea', 0.35));
    g.addColorStop(1, color || '#e9e9ea');
    ctx.fillStyle = g;
  } else if (backdrop === 'brand') {
    ctx.fillStyle = color || '#ffffff';
  } else {
    ctx.fillStyle = '#ffffff'; // 'white' (default e-commerce packshot look)
  }
  ctx.fillRect(0, 0, w, h);
}

const ASPECTS = { square: 1, portrait: 4 / 5, landscape: 3 / 2 };

/**
 * studioBackdrop(src, opts, onProgress) → Promise<dataUrl (image/jpeg)>
 *
 * opts:
 *   backdrop: 'white' | 'brand' | 'soft'   (default 'white')
 *   color:    hex used by 'brand'/'soft'    (default white / light grey)
 *   aspect:   'square' | 'portrait' | 'landscape' | 'original'  (default 'square')
 *   padding:  0..0.4 margin fraction around the product           (default 0.12)
 *   size:     longest side in px                                   (default 1400)
 *
 * onProgress(0..1) covers cutout (0→0.85) + compositing (→1).
 */
export async function studioBackdrop(src, opts = {}, onProgress) {
  const {
    backdrop = 'white',
    color,
    aspect = 'square',
    padding = 0.12,
    size = 1400,
  } = opts;

  // 1. Isolate the product (reuse the proven cutout engine → transparent PNG).
  const cut = await cutoutImage(src, (p) => onProgress && onProgress(p * 0.85));
  const img = await loadImage(cut);
  if (onProgress) onProgress(0.9);

  // 2. Target canvas dims from the chosen aspect.
  const ar = aspect === 'original' ? (img.width / img.height) : (ASPECTS[aspect] || 1);
  let cw;
  let ch;
  if (ar >= 1) { cw = size; ch = Math.round(size / ar); } else { ch = size; cw = Math.round(size * ar); }

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  // 3. Clean backdrop.
  paintBackdrop(ctx, cw, ch, backdrop, color);

  // 4. Fit the real product, centered, with uniform padding — this is what
  //    makes a mixed set look uniform (same margins, same framing everywhere).
  const pad = Math.max(0, Math.min(0.4, padding));
  const availW = cw * (1 - pad * 2);
  const availH = ch * (1 - pad * 2);
  const scale = Math.min(availW / img.width, availH / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);

  if (onProgress) onProgress(1);
  // JPEG: the backdrop is opaque, so no transparency to keep, and JPEG keeps
  // the persisted/cloud payload small (these live as base64 in IDB + cloud).
  return canvas.toDataURL('image/jpeg', 0.9);
}
