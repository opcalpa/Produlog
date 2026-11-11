// "Låt AI hitta hela ytan" (korten custom-auto-zones + custom-ai-select).
//
// SlimSAM (Segment Anything, 77 % pruned) runs IN THE BROWSER via
// transformers.js: ~14 MB downloaded once (the browser caches it), then 0 kr
// per click and no key (mätt 2026-11-06: vision encoder q8 8.9 MB + prompt
// decoder 4.9 MB). The image is encoded once per photo (a second or two), and
// every set of clicks after that is a fast decode.
//
// The library is imported lazily from the CDN, so nobody who never presses
// the button downloads a byte of it. The answer is a pixel mask; contour.js turns it into
// an editable outline so the recipe still stores a gesture, not pixels.

const MODEL_ID = 'Xenova/slimsam-77-uniform';
// Loaded from the CDN at the click, never bundled: the npm build drags a
// 26.9 MB wasm into dist/, over Cloudflare Pages' 25 MiB per-file limit
// (mätt 2026-11-06). This self-contained build fetches its wasm from jsDelivr
// itself. Pinned version: same code every time.
const LIB_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

let loading = null;
let cached = null; // { key, raw, inputs, emb }

function load(onProgress) {
  if (!loading) {
    loading = (async () => {
      const { SamModel, AutoProcessor, RawImage } = await import(/* @vite-ignore */ LIB_URL);
      const files = {};
      const progress_callback = (p) => {
        if (!onProgress || p.status !== 'progress' || !p.total) return;
        files[p.file] = [p.loaded, p.total];
        const vals = Object.values(files);
        const done = vals.reduce((s, [l]) => s + l, 0); const total = vals.reduce((s, [, t]) => s + t, 0);
        onProgress({ phase: 'download', fraction: total ? done / total : 0 });
      };
      const [model, processor] = await Promise.all([
        SamModel.from_pretrained(MODEL_ID, { dtype: 'q8', progress_callback }),
        AutoProcessor.from_pretrained(MODEL_ID),
      ]);
      return { model, processor, RawImage };
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/**
 * Segment the area the points sit in.
 * @param {ImageData} image  the photo as the studio renders it
 * @param {string} key       identifies the photo (embeddings are reused per key)
 * @param {number[][]} points [[x, y], ...] in photo pixels
 * @param {number[]} [labels]  1 = inside, 0 = outside, one per point (default all 1)
 * @param {Uint8Array} [prefer] a w*h mask of what the person meant (their rough
 *   painting): of SAM's three candidates, the one closest to it wins instead of
 *   SAM's own favourite (kort custom-ai-snap-edge).
 * @returns {Promise<Uint8Array>} a w*h 0/255 mask
 */
export async function segmentAt(image, key, points, onProgress, labels = null, prefer = null) {
  const { model, processor, inputs, emb } = await encoded(image, key, onProgress);
  onProgress?.({ phase: 'decode' });
  // The point helpers live on the image processor (the processor only forwards some).
  const ip = processor.image_processor || processor;
  const input_points = ip.reshape_input_points([points], inputs.original_sizes, inputs.reshaped_input_sizes);
  const input_labels = ip.add_input_labels([labels || points.map(() => 1)], input_points);
  const out = await model({ ...emb, input_points, input_labels });
  const masks = await processor.post_process_masks(out.pred_masks, inputs.original_sizes, inputs.reshaped_input_sizes);
  const m = masks[0]; // [1, 3, H, W], three candidate masks
  const [, n, H, W] = m.dims;
  const scores = out.iou_scores.data;
  let best = 0;
  if (prefer && prefer.length === H * W) {
    let bestIou = -1;
    for (let c = 0; c < n; c++) {
      const pl = m.data.subarray(c * H * W, (c + 1) * H * W);
      let inter = 0; let uni = 0;
      for (let i = 0; i < pl.length; i++) { const a = !!pl[i]; const b = prefer[i] > 127; if (a && b) inter++; if (a || b) uni++; }
      const iou = uni ? inter / uni : 0;
      if (iou > bestIou) { bestIou = iou; best = c; }
    }
  } else {
    for (let i = 1; i < n; i++) if (scores[i] > scores[best]) best = i;
  }
  const planeOf = (c) => {
    const pl = m.data.subarray(c * H * W, (c + 1) * H * W);
    const out = new Uint8Array(W * H); let area = 0;
    for (let i = 0; i < out.length; i++) if (pl[i]) { out[i] = 255; area++; }
    return { mask: out, area, score: scores[c] };
  };
  // Kort custom-kit-drag-to-part: SAM answers with three parts (small, middle, large); the
  // other two used to be thrown away. `candidates` = all of them, `best` = the chosen one.
  const candidates = Array.from({ length: n }, (_, c) => planeOf(c));
  return { mask: candidates[best].mask, width: W, height: H, score: scores[best], candidates, best };
}

/** Encode the photo once per key (shared by segmentAt and segmentAll). */
async function encoded(image, key, onProgress) {
  const { model, processor, RawImage } = await load(onProgress);
  if (!cached || cached.key !== key) {
    onProgress?.({ phase: 'encode' });
    const raw = new RawImage(new Uint8ClampedArray(image.data), image.width, image.height, 4).rgb();
    const inputs = await processor(raw);
    const emb = await model.get_image_embeddings(inputs);
    cached = { key, raw, inputs, emb };
  }
  return { model, processor, ...cached };
}

/**
 * Kort custom-ai-find-all-areas: SAM's "everything" mode. A grid of single-point
 * prompts over the product, decoded `batch` at a time; each gives three masks.
 * Read straight from SAM's 256×256 low-res logits (the padded 1024 square / 4), so
 * a hundred prompts stay cheap: no upsampling to the photo's size here.
 * Returns { cands: [{ mask (gw×gh, 0/1), score, point }], gw, gh, cell } where a
 * grid cell is `cell` photo pixels; product: the photo-sized 0/255 product mask.
 */
export async function segmentAll(image, key, product, onProgress, { grid = 12, batch = 16 } = {}) {
  const { model, processor, inputs, emb } = await encoded(image, key, onProgress);
  const W = image.width; const H = image.height;
  const scale = 1024 / Math.max(W, H);           // photo → SAM's 1024 square
  const cell = 4 / scale;                          // one low-res cell in photo px
  const gw = Math.ceil(W / cell); const gh = Math.ceil(H / cell);
  // Grid points inside the product's bounding box that land on the product.
  let x0 = W; let y0 = H; let x1 = 0; let y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (product[y * W + x] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const points = [];
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const x = Math.round(x0 + ((i + 0.5) / grid) * (x1 - x0)); const y = Math.round(y0 + ((j + 0.5) / grid) * (y1 - y0));
      if (product[y * W + x] > 127) points.push([x, y]);
    }
  }
  const ip = processor.image_processor || processor;
  const cands = [];
  for (let b = 0; b < points.length; b += batch) {
    onProgress?.({ phase: 'all', fraction: b / points.length });
    const chunk = points.slice(b, b + batch);
    const input_points = ip.reshape_input_points([chunk.map((p) => [p])], inputs.original_sizes, inputs.reshaped_input_sizes);
    const input_labels = ip.add_input_labels([chunk.map(() => [1])], input_points);
    const out = await model({ ...emb, input_points, input_labels });
    const [, P, C, LH, LW] = out.pred_masks.dims; // [1, P, 3, 256, 256]
    const logits = out.pred_masks.data; const scores = out.iou_scores.data;
    for (let p = 0; p < P; p++) {
      for (let c = 0; c < C; c++) {
        const off = (p * C + c) * LH * LW;
        const m = new Uint8Array(gw * gh);
        for (let y = 0; y < gh && y < LH; y++) for (let x = 0; x < gw && x < LW; x++) if (logits[off + y * LW + x] > 0) m[y * gw + x] = 1;
        cands.push({ mask: m, score: scores[p * C + c], point: chunk[p] });
      }
    }
  }
  return { cands, gw, gh, cell, points: points.length };
}

// ── The product's shape (kort custom-surface-maps) ─────────────────────────
// Depth Anything V2 small, q8 ≈ 27 MB once, in the browser like SAM. The
// answer is stored in the recipe as a small grey PNG (max 512 px), so the
// render after that is deterministic and needs no model.
const DEPTH_ID = 'onnx-community/depth-anything-v2-small';
let depthLoading = null;

export async function estimateDepth(image, onProgress, maxSide = 512) {
  if (!depthLoading) {
    depthLoading = (async () => {
      const { pipeline, RawImage } = await import(/* @vite-ignore */ LIB_URL);
      const files = {};
      const progress_callback = (p) => {
        if (!onProgress || p.status !== 'progress' || !p.total) return;
        files[p.file] = [p.loaded, p.total];
        const vals = Object.values(files);
        const done = vals.reduce((s, [l]) => s + l, 0); const total = vals.reduce((s, [, t]) => s + t, 0);
        onProgress({ phase: 'download', fraction: total ? done / total : 0 });
      };
      const depth = await pipeline('depth-estimation', DEPTH_ID, { dtype: 'q8', progress_callback });
      return { depth, RawImage };
    })();
    depthLoading.catch(() => { depthLoading = null; });
  }
  const { depth, RawImage } = await depthLoading;
  onProgress?.({ phase: 'encode' });
  const k = Math.min(1, maxSide / Math.max(image.width, image.height));
  const raw = new RawImage(new Uint8ClampedArray(image.data), image.width, image.height, 4).rgb();
  const small = k < 1 ? await raw.resize(Math.round(image.width * k), Math.round(image.height * k)) : raw;
  const { depth: grey } = await depth(small);
  const canvas = grey.toCanvas();
  if (canvas.convertToBlob) {
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  }
  return canvas.toDataURL('image/png');
}
