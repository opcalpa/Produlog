// Phase 4 — data-page element selection (Direction B interactive Design
// mode). Deliberately a PARALLEL, transient slice: it has nothing to do
// with usePageEditor (the special-page canvas machine) and is never
// persisted. Renderers stay dumb; selection is resolved off the DOM
// (`e.target.closest('[data-element-id]')`) and reflected back purely via
// CSS attribute selectors so it survives any renderer re-render.

import { create } from 'zustand';

const useCatalogSelectionStore = create((set) => ({
  selectedIds: [],

  // Single select — replaces the whole selection.
  select: (id) => set({ selectedIds: id ? [id] : [] }),

  // Cmd/Ctrl+click — additive toggle.
  toggle: (id) =>
    set((s) => {
      if (!id) return s;
      const has = s.selectedIds.includes(id);
      return {
        selectedIds: has
          ? s.selectedIds.filter((x) => x !== id)
          : [...s.selectedIds, id],
      };
    }),

  clear: () => set((s) => (s.selectedIds.length ? { selectedIds: [] } : s)),
}));

export default useCatalogSelectionStore;
