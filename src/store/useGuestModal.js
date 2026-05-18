// Zustand store for the contextual signup modal (Direction B / spec 02).
// A single modal component reads `reason` and renders the right copy.
// Ported from Design/20260518/handoff/components/useGuestModal.js (canonical).

import { create } from 'zustand';

const useGuestModal = create((set) => ({
  open: false,
  reason: null, // 'save' | 'exportPdf' | 'createShare' | 'upload' | null
  payload: null, // optional context for analytics

  show: ({ reason, payload }) => set({ open: true, reason, payload }),
  dismiss: () => set({ open: false, reason: null, payload: null }),
}));

export default useGuestModal;
