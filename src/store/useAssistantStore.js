import { create } from 'zustand';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

// Chatt-tillstånd för Assistenten (Kaisa). Tråden speglas till sessionStorage
// så den ÖVERLEVER en sidomladdning (F5/navigering), men rensas när fliken
// stängs — tråden är en arbetssession, katalogen är sanningen.
//
// Vad som persistas: ren text + show_me-mål + kvitto-STATUS. Det som medvetet
// INTE persistas: väntande proposals (skulle bli inaktuella mot färskt state)
// och kvittots composite-snapshot (tung + ångra kan ändå inte garanteras över
// en omladdning). Persisterade kvitton visar därför posten men ingen Ångra-knapp.
//
// message: { id, role: 'user'|'assistant',
//            text?,            — ren text (svar, hälsning, unknown)
//            proposals?,       — kuvert som väntar på Genomför/avfärda (ej persistad)
//            receipt?,         — { items: [{summary, ok, nav}], snapshot, undone }
//            showTarget?,      — show_me-mål (panelen ringar + länkar)
//            loginCta? }       — 'styleMatch' | true: gästgrindens knapp (persistas)

function storageKey() {
  return wsKey(BASE_KEYS.assistant);
}

// Strippa det som inte ska överleva en omladdning: väntande proposals och
// kvittots tunga snapshot (ångra-punkten). undone-status behålls.
function slimForStorage(messages) {
  return messages.map((m) => {
    const slim = { id: m.id, role: m.role };
    if (m.text !== undefined) slim.text = m.text;
    if (m.showTarget !== undefined) slim.showTarget = m.showTarget;
    // 🔑 loginCta MÅSTE överleva. Utan den kommer "skapa konto så matchar jag
    // stilen" tillbaka som DÖD TEXT efter en omladdning: uppmaningen står kvar
    // men vägen dit är borta. Mätt i prod 2026-08-26 — knappen fanns på båda
    // ytorna, det var persistensen som tappade den. En flagga som bara styr
    // en knapp är billig att spara och dyr att glömma.
    if (m.loginCta) slim.loginCta = m.loginCta;
    // Tolkningen ("vi läste av") är små platta värden och SKA överleva: den är
    // kvittots bevis, och i skiva 2 blir raderna redigerbara. Loggan är dock en
    // data-URL som kan vara stor — sessionStorage har ~5 MB och tråden är inte
    // rätt plats för den. Panelen faller tillbaka på "behöll din" utan bild.
    if (m.read) {
      const { logo, ...rest } = m.read; // eslint-disable-line no-unused-vars
      slim.read = rest;
      if (m.host) slim.host = m.host;
    }
    if (m.receipt) {
      const { snapshot, ...rest } = m.receipt; // eslint-disable-line no-unused-vars
      slim.receipt = rest;
    }
    return slim;
  });
}

function loadThread() {
  try {
    const raw = sessionStorage.getItem(storageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore parse/access errors — börja med tom tråd
  }
  return [];
}

function persistThread(messages) {
  try {
    sessionStorage.setItem(storageKey(), JSON.stringify(slimForStorage(messages)));
  } catch {
    // sessionStorage kan saknas/vara full — tråden funkar ändå i minnet
  }
}

const initialMessages = loadThread();
// Fortsätt id-räknaren där den hydrerade tråden slutade så nya id:n ej krockar.
let _mid = initialMessages.reduce((max, m) => {
  const n = Number(String(m.id).replace(/^am_/, ''));
  return Number.isFinite(n) && n > max ? n : max;
}, 0);

const useAssistantStore = create((set, get) => ({
  open: false,
  messages: initialMessages,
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
    persistThread(get().messages);
    return id;
  },
  updateMessage(id, patch) {
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    persistThread(get().messages);
  },
  clearThread() {
    set({ messages: [] });
    persistThread([]);
  },
}));

export default useAssistantStore;
