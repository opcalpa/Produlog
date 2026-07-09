import { create } from 'zustand';

// Chatt-tillstånd för Assistenten (Fas 0). Medvetet INTE persistat —
// tråden är en arbetssession, katalogen är sanningen. Ångra-punkter
// (composite-snapshots) bor på respektive kvitto-meddelande.
//
// message: { id, role: 'user'|'assistant',
//            text?,            — ren text (svar, hälsning, unknown)
//            proposals?,       — kuvert som väntar på Genomför/avfärda
//            receipt?,         — { items: [{summary, ok, nav}], snapshot }
//            showTarget? }     — show_me-mål (panelen ringar + länkar)
let _mid = 0;
const useAssistantStore = create((set) => ({
  open: false,
  messages: [],
  proactiveShown: false, // Fas 4: förslagen visas max en gång per session

  setProactiveShown(v) {
    set({ proactiveShown: v });
  },

  setOpen(open) {
    set({ open });
  },
  addMessage(msg) {
    const id = `am_${++_mid}`;
    set((s) => ({ messages: [...s.messages, { id, ...msg }] }));
    return id;
  },
  updateMessage(id, patch) {
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  },
  clearThread() {
    set({ messages: [] });
  },
}));

export default useAssistantStore;
