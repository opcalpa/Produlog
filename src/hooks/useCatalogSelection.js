// Phase 4 — data-page element selection (Direction B interactive Design
// mode). Deliberately a PARALLEL, transient slice: it has nothing to do
// with usePageEditor (the special-page canvas machine) and is never
// persisted. Renderers stay dumb; selection is resolved off the DOM
// (`e.target.closest('[data-element-id]')`) and reflected back purely via
// CSS attribute selectors so it survives any renderer re-render.
//
// Each entry is { id, role } — role (productName/productPrice/…) is the
// renderer's data-role, captured at click time so the Inspector never has
// to re-query the DOM.

import { create } from 'zustand';

const useCatalogSelectionStore = create((set) => ({
  selected: [], // Array<{ id, role }>

  // Den sida användaren SENAST tog i — sätts vid varje klick på canvasen och i
  // SIDOR-rälsen. Ett insert (+ Lägg till) landar här, inte på "sidan i vyn":
  // markeringen är användarens uttryckliga påstående, vyn är en gissning (och
  // Add-menyn är ett toolbar-klick, så muspekaren står inte ens på sidan).
  // { kind: 'special'|'data', id, dataIndex, firstRowId }. Transient som resten
  // av slicen — aldrig persisterad.
  anchorPage: null,
  setAnchorPage: (anchorPage) => set({ anchorPage }),

  // Single select — replaces the whole selection.
  select: (id, role) => set({ selected: id ? [{ id, role }] : [] }),

  // Replace the whole selection with an explicit list (Shift-range select).
  setSelected: (items) => set({ selected: Array.isArray(items) ? items : [] }),

  // Cmd/Ctrl+click — additive toggle (matched by id).
  toggle: (id, role) =>
    set((s) => {
      if (!id) return s;
      const has = s.selected.some((e) => e.id === id);
      return {
        selected: has
          ? s.selected.filter((e) => e.id !== id)
          : [...s.selected, { id, role }],
      };
    }),

  clear: () => set((s) => (s.selected.length ? { selected: [] } : s)),
}));

export default useCatalogSelectionStore;
