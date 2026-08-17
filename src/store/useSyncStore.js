import { create } from 'zustand';

// Reactive "initial cloud sync finished" flag. App.jsx flips it to true once the
// bootstrap hydrate/loadTeams pass resolves — the SAME moment it sets the
// non-reactive window.__produlog_data_synced signal the PDF renderer waits on.
//
// Why a store and not just that window global: components need to REACT to sync
// completion. The empty-table onramp, for example, must not appear while the
// table only *looks* empty because cloud rows haven't landed yet — it waits for
// `synced` before deciding. Session-only, never persisted.
const useSyncStore = create((set) => ({
  synced: false,
  setSynced: (v) => set({ synced: !!v }),
}));

export default useSyncStore;
