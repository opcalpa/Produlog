import { useEffect, useState } from 'react';

// Auto image-darkening (scrim) for full-bleed covers. Samples a downscaled copy
// of the hero photo, measures its average luminance, and returns a suggested
// scrim opacity: a BRIGHT / loud photo gets more darkening so white text + logo
// stay legible; a dark photo gets little or none. This is the "good default"
// that activates on full-bleed templates — the user can still override it with
// the sidebar slider (a manual coverScrim wins over this).
//
// Returns a number 0..~0.55, or null while loading / when the image can't be
// read (cross-origin taint), in which case callers fall back to a fixed default.

const cache = new Map(); // url -> number | null | Promise<number|null>

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function analyze(url) {
  if (cache.has(url)) {
    const v = cache.get(url);
    return v instanceof Promise ? v : Promise.resolve(v);
  }
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 32, h = 32;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let sum = 0;
        const n = w * h;
        for (let i = 0; i < data.length; i += 4) {
          // Rec.709 relative luminance, weighted toward perceived brightness.
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        }
        const avg = sum / n / 255; // 0 (black) .. 1 (white)
        // Map luminance → scrim. A dark image (avg ≤ 0.25) needs ~0.12; a bright
        // image (avg ≥ 0.85) needs ~0.52. Linear between, clamped.
        const scrim = clamp(0.12 + (avg - 0.25) * (0.52 - 0.12) / (0.85 - 0.25), 0.12, 0.55);
        const rounded = Math.round(scrim * 100) / 100;
        cache.set(url, rounded);
        resolve(rounded);
      } catch {
        cache.set(url, null); // cross-origin taint — caller uses its fallback
        resolve(null);
      }
    };
    img.onerror = () => { cache.set(url, null); resolve(null); };
    img.src = url;
  });
  cache.set(url, p);
  return p;
}

export default function useAutoScrim(url, enabled = true) {
  const initial = url && cache.has(url) && !(cache.get(url) instanceof Promise) ? cache.get(url) : null;
  const [val, setVal] = useState(initial);
  useEffect(() => {
    if (!enabled || !url) { setVal(null); return; }
    let alive = true;
    analyze(url).then((v) => { if (alive) setVal(v); });
    return () => { alive = false; };
  }, [url, enabled]);
  return val;
}
