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
  const { model, processor, RawImage } = await load(onProgress);
  if (!cached || cached.key !== key) {
    onProgress?.({ phase: 'encode' });
    const raw = new RawImage(new Uint8ClampedArray(image.data), image.width, image.height, 4).rgb();
    const inputs = await processor(raw);
    const emb = await model.get_image_embeddings(inputs);
    cached = { key, raw, inputs, emb };
  }
  onProgress?.({ phase: 'decode' });
  const { inputs, emb } = cached;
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
  const plane = m.data.subarray(best * H * W, (best + 1) * H * W);
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < mask.length; i++) mask[i] = plane[i] ? 255 : 0;
  return { mask, width: W, height: H, score: scores[best] };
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
