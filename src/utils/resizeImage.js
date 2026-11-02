// The one image reader for everything a user uploads. Every upload path goes
// through here so no raw camera file (4–12 MB, 4000+ px) ever lands in the
// library tree, which is rewritten to IndexedDB and synced as one jsonb row on
// each change. Measured 2026-11-02 (e2e library-upload-resize): a 4032×3024
// worst-case (noise) JPEG was a 16.5 MB data URL raw and 1.08 MB at 1600 px,
// so 50 phone photos go from ~800 MB to ~50 MB, typical photos far less.
//
// (Lived in EditorToolbar.jsx until 2026-07-23; src/lib/resizeImage.js wraps
// this for the logo uploads that want a bare data URL.)

export const LIBRARY_MAX_EDGE = 1600;
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

// Formats the canvas would ruin: SVG stays vector, GIF keeps its animation.
const KEEP_RAW = /^image\/(svg\+xml|gif)$/;

function readRaw(file) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = (e) => resolve(String(e.target.result || ''));
    r.onerror = () => resolve('');
    r.readAsDataURL(file);
  });
}

function hasAlpha(ctx, width, height) {
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

// Downscale to `maxSize` on the long edge. An image already within the edge
// keeps its original bytes (no needless re-encode). A larger one becomes JPEG
// q0.85, or PNG only when it actually has transparency (a cut-out product
// would turn black as JPEG). A file the browser can't decode (HEIC in Chrome)
// falls back to the raw data URL, so the upload never hangs.
// Resolves { dataUrl, width, height }; width/height are 0 when unknown.
export function resizeImage(file, maxSize = 1200) {
  if (KEEP_RAW.test(file?.type || '')) return readRaw(file).then((dataUrl) => ({ dataUrl, width: 0, height: 0 }));
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      readRaw(file).then((dataUrl) => resolve({ dataUrl, width: 0, height: 0 }));
    };
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxSize && height <= maxSize) {
        readRaw(file).then((dataUrl) => resolve({ dataUrl, width, height }));
        return;
      }
      if (width > height) {
        height = Math.round((height / width) * maxSize);
        width = maxSize;
      } else {
        width = Math.round((width / height) * maxSize);
        height = maxSize;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const keepAlpha = file.type !== 'image/jpeg' && hasAlpha(ctx, width, height);
      const dataUrl = keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
      resolve({ dataUrl, width, height });
    };
    img.src = url;
  });
}

// Read an uploaded file for the image library: refuses files over the cap
// (with a reason the caller shows), otherwise downscales to LIBRARY_MAX_EDGE.
// Resolves { dataUrl, width, height } | { error: 'too-large' | 'unreadable' }.
export async function readImageFile(file, maxSize = LIBRARY_MAX_EDGE) {
  if (!file) return { error: 'unreadable' };
  if (file.size > MAX_UPLOAD_BYTES) return { error: 'too-large' };
  const out = await resizeImage(file, maxSize);
  return out.dataUrl ? out : { error: 'unreadable' };
}
