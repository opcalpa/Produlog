import { create } from 'zustand';

// Global open/close state for the Profile right-panel drawer. The profile
// icon (app-bar / nav) opens this instead of navigating to /profile, so the
// user never leaves the page they're on.
const useProfileDrawer = create((set) => ({
  open: false,
  openProfile: () => set({ open: true }),
  closeProfile: () => set({ open: false }),
}));

export default useProfileDrawer;
