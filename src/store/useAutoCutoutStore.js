import { create } from 'zustand';
import { cutoutImage } from '../lib/removeBackground';

// Render-time cutout cache for the Premium "Background remove" toggle.
// Unlike the image library's applyCutout (which needs a library image id),
// this works for ANY hero source — including data-column URLs — by keying a
// transparent-PNG cache on the original src string. Preview cards request a
// cutout for their hero src; a single sequential worker (the @imgly ONNX
// model is CPU-heavy) fills the cache; cards re-render with the cutout and
// engage transparent treatment. Session-only (base64 PNGs are heavy to
// persist — re-cut on reload is acceptable for now).
//
// Premium gating: non-Premium users get the first PREVIEW_LIMIT unique
// sources cut for free as a teaser. Subsequent requests are recorded as
// 'gated' so the banner can show a real "X of N — Upgrade" CTA.

const PREVIEW_LIMIT = 3;

const queue = [];
let working = false;
let canceled = false;

async function drain(set, get) {
  if (working) return;
  working = true;
  while (queue.length && !canceled) {
    const src = queue.shift();
    if (get().cutouts[src]) continue;
    try {
      const dataUrl = await cutoutImage(src);
      if (canceled) break;
      set((s) => ({
        cutouts: { ...s.cutouts, [src]: dataUrl },
        status: { ...s.status, [src]: 'done' },
        done: s.done + 1,
      }));
    } catch {
      set((s) => ({
        status: { ...s.status, [src]: 'error' },
        done: s.done + 1,
        failed: s.failed + 1,
      }));
    }
  }
  working = false;
}

const useAutoCutoutStore = create((set, get) => ({
  cutouts: {},
  status: {},
  total: 0,
  done: 0,
  failed: 0,
  gated: 0,
  isPremium: false,
  previewLimit: PREVIEW_LIMIT,

  setPremium(value) {
    set({ isPremium: !!value });
  },

  request(src) {
    if (!src || typeof src !== 'string') return;
    if (src.startsWith('data:')) return;
    const { cutouts, status, isPremium, total } = get();
    if (cutouts[src] || status[src]) return;
    canceled = false;

    // Premium gating: only the first PREVIEW_LIMIT unique sources are
    // processed for free. Additional sources are marked 'gated' (the UI
    // surfaces an upgrade CTA) and the original hero src is shown.
    if (!isPremium && total >= PREVIEW_LIMIT) {
      set((s) => ({
        status: { ...s.status, [src]: 'gated' },
        gated: s.gated + 1,
      }));
      return;
    }

    set((s) => ({ status: { ...s.status, [src]: 'pending' }, total: s.total + 1 }));
    queue.push(src);
    drain(set, get);
  },

  getCutout(src) {
    return get().cutouts[src] || null;
  },

  cancelAll() {
    canceled = true;
    queue.length = 0;
    set((s) => {
      const status = { ...s.status };
      for (const k of Object.keys(status)) if (status[k] === 'pending') delete status[k];
      return { status, total: s.done };
    });
  },

  // Called when the cutout toggle is turned off — clears progress
  // counters but KEEPS the cutout cache (re-enabling is instant).
  resetProgress() {
    canceled = false;
    queue.length = 0;
    set({ total: 0, done: 0, failed: 0, gated: 0 });
  },
}));

export default useAutoCutoutStore;
