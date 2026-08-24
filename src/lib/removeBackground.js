// Client-side background removal (no API key, no server). Wraps
// @imgly/background-removal, which runs an ONNX model in WASM in the
// browser. The model assets are lazy-fetched from the CDN on first use,
// so the import is dynamic to keep them out of the main bundle.

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

// Returns a transparent PNG data URL for `src` (data URL, blob URL, or http
// URL). `onProgress(0..1)` is optional. Throws on failure so callers can
// surface an error without leaving the image in a half-state.
// @imgly resolves a plain string source itself, and a RELATIVE path ('/demo-
// assets/x.jpg' — what every demo image and every path-stored image uses) does
// not survive that: it comes back as the SPA's index.html and the library dies
// with "Invalid format: text/html". Absolute URLs, data: URLs and Blobs all
// work. So normalise a relative path to an absolute URL on this origin before
// handing it over — measured: relative failed in 2.4s, the same image as an
// absolute URL cut cleanly in 9.3s.
function absolutise(src) {
  if (typeof src !== 'string') return src;                 // Blob / File
  if (/^(data:|blob:|https?:)/i.test(src)) return src;     // already resolvable
  try {
    return new URL(src, window.location.href).href;
  } catch {
    return src;
  }
}

export async function cutoutImage(src, onProgress) {
  const { removeBackground } = await import('@imgly/background-removal');
  const blob = await removeBackground(absolutise(src), {
    output: { format: 'image/png' },
    progress: (_key, current, total) => {
      if (onProgress && total) onProgress(current / total);
    },
  });
  return blobToDataURL(blob);
}
