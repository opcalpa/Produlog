// handoff/components/useGuestModal.js
// Zustand store for the contextual signup modal.
// Single modal component reads `reason` and renders the right copy.

import { create } from 'zustand';

const useGuestModal = create((set) => ({
  open: false,
  reason: null,        // 'save' | 'exportPdf' | 'createShare' | 'upload' | null
  payload: null,       // optional context for analytics

  show: ({ reason, payload }) => set({ open: true, reason, payload }),
  dismiss: () => set({ open: false, reason: null, payload: null }),
}));

export default useGuestModal;

/* The modal component reads from this store and renders the right copy.
   See spec 02 for the per-reason copy map.
*/
