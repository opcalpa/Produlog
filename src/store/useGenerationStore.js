import { create } from 'zustand';

// Holds the last "generate from a spreadsheet" run's decision list so the
// catalog editor can show a review rail of what the conductor decided
// (template / grouping / images / columns + the reason for each). Session-only
// on purpose — it's a transient post-generation summary, not persisted state.
const useGenerationStore = create((set) => ({
  decisions: [],   // [{ key, label, value, reason }]
  gaps: [],        // [{ kind, refs, hint }] — folder-ingest "needs your input" queue
  vibe: '',        // the vibe text the user typed (feeds optional AI refine)
  seenAt: null,    // ms epoch when set (lets the rail auto-expire if stale)

  // gaps optional (folder ingest sets them; spreadsheet-generate leaves []).
  setDecisions(decisions, vibe = '', gaps = []) {
    set({
      decisions: Array.isArray(decisions) ? decisions : [],
      gaps: Array.isArray(gaps) ? gaps : [],
      vibe: vibe || '',
      seenAt: Date.now(),
    });
  },

  clearDecisions() {
    set({ decisions: [], gaps: [], vibe: '', seenAt: null });
  },
}));

export default useGenerationStore;
