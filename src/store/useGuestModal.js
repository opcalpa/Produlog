// Zustand store for the contextual signup modal (Direction B / spec 02).
// A single modal component reads `reason` and renders the right copy.
// Ported from Design/20260518/handoff/components/useGuestModal.js (canonical).

import { create } from 'zustand';
import { trackActivation, FUNNEL } from '../lib/activation';

const useGuestModal = create((set) => ({
  open: false,
  reason: null, // 'save' | 'createShare' | 'upload' | 'importQuota' | 'styleMatch' | null
  // 'importQuota' = butiksimporten stängd för gästen (kvoten slut eller konto krävs).
  payload: null, // optional context; `payload.message` replaces the modal's body text

  show: ({ reason, payload }) => {
    // The gate is 100 % hard, and until now completely invisible in the funnel:
    // we could not tell how many guests hit it, or which action they were
    // reaching for when they did (funnel-measure-the-middle, point 2).
    trackActivation(FUNNEL.GUEST_GATE, { reason: reason || 'save', action: 'shown' });
    set({ open: true, reason, payload });
  },
  dismiss: () => set({ open: false, reason: null, payload: null }),
}));

export default useGuestModal;
