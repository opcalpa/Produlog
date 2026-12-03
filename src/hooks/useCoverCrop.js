import { create } from 'zustand';

// Vilken sidas bild som beskärs just nu (kort cover-image-crop-zoom, dom
// 2026-12-03). EN sida åt gången; null = inget beskärningsläge. Bara redigeraren
// läser den, så delningsvyn och PDF:en ritar aldrig verktyget.
const useCoverCrop = create((set) => ({
  pageId: null,
  start: (pageId) => set({ pageId }),
  stop: () => set({ pageId: null }),
}));

export default useCoverCrop;
