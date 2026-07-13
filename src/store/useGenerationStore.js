import { create } from 'zustand';

// Holds the last "generate from a spreadsheet" run's decision list so the
// catalog editor can show a review rail of what the conductor decided
// (template / grouping / images / columns + the reason for each). Session-only
// on purpose — it's a transient post-generation summary, not persisted state.
const useGenerationStore = create((set) => ({
  decisions: [],   // [{ key, label, value, reason }]
  vibe: '',        // the vibe text the user typed (feeds optional AI refine)
  seenAt: null,    // ms epoch when set (lets the rail auto-expire if stale)

  setDecisions(decisions, vibe = '') {
    set({ decisions: Array.isArray(decisions) ? decisions : [], vibe: vibe || '', seenAt: Date.now() });
  },

  clearDecisions() {
    set({ decisions: [], vibe: '', seenAt: null });
  },
}));

export default useGenerationStore;
