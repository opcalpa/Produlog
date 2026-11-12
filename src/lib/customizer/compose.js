// Render a design recipe onto a product photo (browser: needs a canvas).
//
// recipe = {
//   zones:  [{ id, name, kind: 'wand'|'poly'|'paint', seeds?, tolerance?, pts?, subtract?, feather?, edge?: 'print'|'seam'|'soft',
//              strokes?: [{ mode: 'add'|'erase', size, softness, pts }] }],
//   layers: [
//     { id, kind: 'color',   zone, color, opacity?, gloss? },
//     { id, kind: 'logo',    zone, logo, x, y, width, rotation?, tint?, opacity?, contrast? },
//     { id, kind: 'pattern', zone, tile: 'logo'|'stripes'|'checks'|'dots'|'diamonds',
//       logo?, size, gap, layout, angle, alternate?, whole?, colorA?, colorB?, tint?, opacity? },
//       (whole: true = only motifs that fit the zone whole; the lattice slides to fit most)
//   ],                                      (logo/pattern: bend? 0..1, needs `surface`)
//   surface?: { depth: <grey PNG data URL> }  — the product's shape, read once per photo
// }
// Layers paint in order. Everything is data: the same recipe on the same
// photo gives the same pixels, so a club's design can be saved, re-opened,
// copied to the next shoe model and rendered again for the PDF.

import { zoneShape, zoneEdge, refineMask, maskBounds, seamShade } from './mask.js';
import { luminance, zoneShading, paintLayer, keepInk, hexToRgb } from './paint.js';
import { tileCenters, wholeTiles, genericTileSvg, lineTiling, LINE_TILES } from './pattern.js';
import { warpAlbedo, shadeBySurface, bendPixels } from './surface.js';

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Kunde inte läsa bilden: ${String(src).slice(0, 80)}`));
    img.src = src;
  });
}

/** Pixels of any drawable (img, canvas, bitmap), at its natural size or w×h. */
export function imageDataOf(source, w, h) {
  const W = w || source.naturalWidth || source.width;
  const H = h || source.naturalHeight || source.height;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, W, H);
  return ctx.getImageData(0, 0, W, H);
}

/** ImageData-like → canvas (for drawing a processed logo). */
export function canvasOf(img) {
  const c = makeCanvas(img.width, img.height);
  const ctx = c.getContext('2d');
  const id = ctx.createImageData(img.width, img.height);
  id.data.set(img.data);
  ctx.putImageData(id, 0, 0);
  return c;
}

/**
 * The logo in the colours the customer chose (kort custom-logo-recolour-by-colour):
 * no tint = its own colours; `tintMode: 'keepInk'` = the outline stays, the rest
 * takes the colour; else one colour (a silhouette). Cached per source and choice.
 */
const recolourCache = new WeakMap();
function recoloured(source, layer) {
  if (!layer.tint) return source;
  const mode = layer.tintMode === 'keepInk' ? 'keepInk' : 'one';
  let per = recolourCache.get(source);
  if (!per) { per = new Map(); recolourCache.set(source, per); }
  const key = `${mode}:${layer.tint}`;
  if (!per.has(key)) {
    if (mode === 'one') per.set(key, tinted(source, layer.tint));
    else {
      const w = source.width; const h = source.height;
      const c = makeCanvas(w, h); const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(source, 0, 0);
      const out = keepInk(ctx.getImageData(0, 0, w, h), hexToRgb(layer.tint));
      const id = ctx.createImageData(w, h); id.data.set(out.data); ctx.putImageData(id, 0, 0);
      per.set(key, c);
    }
  }
  return per.get(key);
}

/** A single-colour version of a drawable (a white logo on a navy panel). */
function tinted(source, color) {
  const w = source.width; const h = source.height;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

const svgCache = new Map();
async function genericTile(kind, size, a, b, opts = {}) {
  const key = `${kind}|${size}|${a}|${b}|${opts.thickness ?? ''}|${opts.length ?? ''}|${opts.amp ?? ''}`;
  if (!svgCache.has(key)) {
    const svg = genericTileSvg(kind, size, a, b, opts);
    svgCache.set(key, loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`));
  }
  return svgCache.get(key);
}

/**
 * A cache for one photo: luminance once, a mask + shading per zone recipe.
 * Re-rendering after a colour change then costs only the paint pass.
 */
/**
 * The whole product as an area that always exists (kort custom-product-is-default-area,
 * Calle 2026-11-06: a new tester drags the logo first, and it vanished outside the
 * drawn areas). Never stored in a recipe: every recipe has it implicitly, so old
 * recipes, try links and saved editions get it for free.
 */
export const PRODUCT_ZONE = Object.freeze({ id: 'zone-product', kind: 'product', edge: 'print' });
/**
 * Kort custom-whole-product-correctable: the whole product is still the ground every
 * recipe has, but its outline can be corrected (brush/erase strokes, later an AI start
 * outline `aiPts`). The corrections live in `recipe.productZone`; id and kind never change.
 */
export const productZoneOf = (recipe) => (recipe?.productZone ? { ...recipe.productZone, ...PRODUCT_ZONE } : PRODUCT_ZONE);
export const allZones = (recipe) => [...(recipe?.zones || []), productZoneOf(recipe)];
export const zoneById = (recipe, id) => (id === PRODUCT_ZONE.id ? productZoneOf(recipe) : (recipe?.zones || []).find((z) => z.id === id) || null);
/** The zone object to change inside a draft recipe (the whole product's corrections included). */
export const editableZone = (r, id) => {
  if (id !== PRODUCT_ZONE.id) return (r.zones || []).find((z) => z.id === id) || null;
  if (!r.productZone) r.productZone = {};
  return r.productZone;
};

/**
 * Kort custom-material-neutral-terms: a colour's shine follows the material the
 * customer picked for the AI finish (velour and knit are matte, glass is glossy).
 * Unset = 0.6, as before. Stored in the recipe, so the same recipe gives the same pixels.
 */
export const GLOSS_BY_MATERIAL = Object.freeze({ knit: 0.2, paper: 0.2, textile: 0.3, leather: 0.6, plastic: 0.9, glass: 0.9, metal: 0.9 });
export const defaultGloss = (recipe) => GLOSS_BY_MATERIAL[recipe?.material] ?? 0.6;
/**
 * Kort custom-area-material: in our own sketch an area's material only sets the shine of the
 * colour on it (the photo's highlights, more or less). The real material comes with the AI.
 */
export const FINISH_GLOSS = Object.freeze({ smooth: 0.75, patent: 1, grained: 0.5, canvas: 0.2, mesh: 0.15, suede: 0, nubuck: 0.05 });
/** The choices, grouped by surface (the card's "group by finish, not just material"). */
export const FINISH_GROUPS = Object.freeze([['smooth', ['smooth', 'patent']], ['textured', ['grained', 'canvas', 'mesh']], ['napped', ['suede', 'nubuck']]]);

export function createPhotoCache(base) {
  const L = luminance(base);
  const zones = new Map();
  const shapes = new Map();
  let ver = 0;
  return {
    base, L,
    /** Kort custom-area-shape-sliders: the recipe's zones, so "Större" stops at the neighbours. */
    context: null,
    /** The drawn shape (before Rundare / Större and the edge), cached with a version. */
    shapeOf(z) {
      const key = JSON.stringify([z.kind, z.seeds, z.tolerance, z.pts, z.curve, z.base, z.subtract, z.strokes, z.aiPts]);
      let hit = shapes.get(z.id);
      if (!hit || hit.key !== key) {
        hit = { key, shape: zoneShape(base, z), ver: ++ver };
        shapes.set(z.id, hit);
      }
      return hit;
    },
    zone(z) {
      const shape = this.shapeOf(z);
      let ctx = null; let ctxKey = '';
      if (z.grow > 0) {
        const others = (this.context?.zones || []).filter((o) => o.id !== z.id).map((o) => this.shapeOf(o));
        const prod = this.context?.product && z.kind !== 'product' ? this.shapeOf(this.context.product) : null;
        ctx = { others: others.map((o) => o.shape), product: prod?.shape || null };
        ctxKey = [...others.map((o) => o.ver), prod?.ver || 0].join(',');
      }
      const key = `${shape.ver}|${z.feather}|${z.edge}|${z.round || 0}|${z.grow || 0}|${ctxKey}`;
      let hit = zones.get(z.id);
      if (!hit || hit.key !== key) {
        const { width: W, height: H } = base;
        const refined = z.round || z.grow ? refineMask(shape.shape, W, H, z, ctx || {}) : shape.shape;
        const mask = zoneEdge(refined, W, H, z);
        hit = { key, mask, bounds: maskBounds(mask, W, H), shading: new Map() };
        zones.set(z.id, hit);
      }
      return hit;
    },
    shading(z, contrast = 1) {
      const hit = this.zone(z);
      if (!hit.shading.has(contrast)) {
        const S = zoneShading(L, hit.mask, { contrast });
        if (z.edge === 'seam') {
          // Kort custom-edge-treatment: the shadow where the panel folds under its seam.
          const shade = hit.seam || (hit.seam = seamShade(hit.mask, base.width, base.height, Math.max(2, Math.round(base.width / 400))));
          for (let p = 0; p < S.length; p++) S[p] *= shade[p];
        }
        hit.shading.set(contrast, S);
      }
      return hit.shading.get(contrast);
    },
  };
}

/**
 * Kort custom-logo-local-light (Calle 2026-11-10: a magenta logo on navy leather came
 * out black): a logo's light is measured against the material UNDER the logo, not
 * against the brightest part of its area. On "Hela produkten" that was the white sole,
 * so dark leather read as shading 0.2 and every colour went black. Cached per placement.
 */
const logoShadeCache = new WeakMap();
const L0 = (cache) => cache.L;
export function logoShading(L, mask, layer, logos, W, H) {
  const src = logos[layer.logo];
  let per = logoShadeCache.get(mask);
  if (!per) { per = new Map(); logoShadeCache.set(mask, per); }
  const key = `${layer.x}|${layer.y}|${layer.width}|${layer.rotation || 0}|${layer.contrast ?? 1}`;
  if (per.has(key)) return per.get(key);
  const w = layer.width || 1; const h = src ? (w * src.height) / src.width : w;
  const r = Math.hypot(w, h) * 0.6; // the rotated box, a little grown
  const x0 = Math.max(0, Math.floor(layer.x - r)); const x1 = Math.min(W - 1, Math.ceil(layer.x + r));
  const y0 = Math.max(0, Math.floor(layer.y - r)); const y1 = Math.min(H - 1, Math.ceil(layer.y + r));
  const local = new Uint8Array(mask.length);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = y * W + x; local[p] = mask[p]; }
  const S = zoneShading(L, local, { contrast: layer.contrast ?? 1, q: 0.9 });
  if (per.size > 32) per.clear();
  per.set(key, S);
  return S;
}

/** Draw one layer's albedo (colour + coverage) on a photo-sized canvas. */
async function albedoFor(layer, zoneHit, W, H, logos) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (layer.kind === 'color') {
    ctx.fillStyle = layer.color || '#000000';
    ctx.fillRect(0, 0, W, H);
  } else if (layer.kind === 'logo') {
    let src = logos[layer.logo];
    if (!src) return null;
    src = recoloured(src, layer);
    const w = layer.width; const h = (w * src.height) / src.width;
    ctx.translate(layer.x, layer.y);
    ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
    ctx.drawImage(src, -w / 2, -h / 2, w, h);
  } else if (layer.kind === 'pattern') {
    if (!zoneHit.bounds) return null;
    if (layer.colorB && layer.tile !== 'logo') {
      // Two-colour generic patterns: colour B is the ground under the tiles.
      ctx.fillStyle = layer.colorB; ctx.fillRect(0, 0, W, H);
    }
    if (LINE_TILES.includes(layer.tile)) {
      // Kort custom-stripes-are-lines: touching tiles, one px of overlap along the line so the
      // seams between tiles never show at an angle.
      const { thickness, step, length, tiling } = lineTiling(layer);
      const src = await genericTile(layer.tile, step, layer.colorA || '#1d1d1f', 'none', { thickness, length, amp: layer.amp ?? 0.5 });
      const along = { ...tiling, size: step };
      for (const t of tileCenters(zoneHit.bounds, along)) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate((t.rot * Math.PI) / 180);
        // A wave tile is three steps long: each column draws its third of it, so the wave runs on.
        if (length > step) {
          const sx = (((t.i % 3) + 3) % 3) * step;
          ctx.drawImage(src, sx, 0, step, step, -step / 2 - 0.5, -step / 2, step + 1, step);
        } else {
          ctx.drawImage(src, -step / 2 - 0.5, -step / 2, step + 1, step);
        }
        ctx.restore();
      }
      return ctx.getImageData(0, 0, W, H);
    }
    let src;
    if (layer.tile === 'logo') {
      src = logos[layer.logo];
      if (!src) return null;
      src = recoloured(src, layer);
    } else {
      src = await genericTile(layer.tile, Math.max(4, Math.round(layer.size)), layer.colorA || '#1d1d1f', 'none');
    }
    const size = layer.size || 40;
    const sw = src.naturalWidth || src.width; const sh = src.naturalHeight || src.height;
    const tw = sw >= sh ? size : (size * sw) / sh;
    const th = sw >= sh ? (size * sh) / sw : size;
    const tiles = layer.whole
      ? wholeTiles(zoneHit.bounds, layer, { tw, th, mask: zoneHit.mask, w: W, h: H })
      : tileCenters(zoneHit.bounds, layer);
    for (const t of tiles) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate((t.rot * Math.PI) / 180);
      ctx.drawImage(src, -tw / 2, -th / 2, tw, th);
      ctx.restore();
    }
  }
  return ctx.getImageData(0, 0, W, H);
}

/**
 * Kort custom-panel-areas-with-fills: layers paint area by area (in the order
 * of the areas), and within an area in their own order. A stable sort, so a
 * recipe whose layers already follow the areas paints exactly as before.
 *
 * Kort custom-whole-product-draws-first: the whole product is the ground, so its
 * colours and patterns paint FIRST and the drawn areas sit on top of them; its
 * logos paint LAST (a logo is always on top).
 */
export function layersInDrawOrder(recipe) {
  const at = new Map((recipe.zones || []).map((z, i) => [z.id, i]));
  const rank = (l) => {
    if (l.zone === PRODUCT_ZONE.id) return l.kind === 'logo' ? Infinity : -1;
    return at.has(l.zone) ? at.get(l.zone) : Infinity;
  };
  return (recipe.layers || [])
    .map((l, i) => ({ l, i, z: rank(l) }))
    .sort((a, b) => a.z - b.z || a.i - b.i)
    .map((x) => x.l);
}

/**
 * Render the recipe. Returns a fresh ImageData (the cache's base is never
 * mutated). `logos` maps a logo id to a drawable (canvas/img).
 */
export async function renderDesign(cache, recipe, logos = {}, surface = null) {
  const { base } = cache;
  const W = base.width; const H = base.height;
  cache.context = { zones: recipe.zones || [], product: productZoneOf(recipe) };
  const out = { width: W, height: H, data: new Uint8ClampedArray(base.data) };
  const zonesById = Object.fromEntries(allZones(recipe).map((z) => [z.id, z]));
  for (const layer of layersInDrawOrder(recipe)) {
    if (layer.hidden) continue;
    const z = zonesById[layer.zone];
    if (!z) continue;
    const hit = cache.zone(z);
    let albedo = await albedoFor(layer, hit, W, H, logos);
    if (!albedo) continue;
    let shading = layer.kind === 'logo'
      ? logoShading(L0(cache), hit.mask, layer, logos, W, H)
      : cache.shading(z, layer.contrast ?? 1);
    // Kort custom-surface-maps: a logo/pattern follows the product's shape.
    const bend = layer.kind !== 'color' && surface?.normals ? (layer.bend || 0) : 0;
    if (bend > 0) {
      albedo = warpAlbedo(albedo, surface.normals, bendPixels(bend, W, H), hit.mask);
      shading = shadeBySurface(shading, surface.normals, hit.mask, bend * 0.6);
    }
    paintLayer(out, albedo, hit.mask, shading, {
      opacity: layer.opacity ?? 1,
      gloss: layer.gloss ?? (layer.kind === 'color' ? (FINISH_GLOSS[z.finish] ?? defaultGloss(recipe)) : 0.25),
    });
  }
  return out;
}
