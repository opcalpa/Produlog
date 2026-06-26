import { create } from 'zustand';

// Tiny, non-persisted store driving the guided spotlight. The helper FAQ
// calls show(target) (optionally after navigating to the right surface); the
// single <SpotlightOverlay> mounted at the app root watches this and draws a
// non-blocking pulsing ring around [data-tour="<target>"].
//
//   poll=true  → keep looking for the element for a few seconds (used after a
//                route change, when the target mounts asynchronously).
//   poll=false → only ring it if it's already on screen right now (used for
//                hover "peek": highlight in place, do nothing if not visible).
const useSpotlightStore = create((set) => ({
  target: null,   // data-tour value to highlight, or null
  token: 0,       // bumps every show() so the same target can re-trigger
  poll: true,
  label: null,    // optional caption shown by the ring

  show(target, { poll = true, label = null } = {}) {
    set((s) => ({ target, poll, label, token: s.token + 1 }));
  },
  clear() {
    set({ target: null, label: null });
  },
}));

export default useSpotlightStore;
