import { create } from 'zustand';

// Feature discovery bookkeeping (plg-feature-discovery).
//
// Two things live here, and both had to exist before a "Try this" card could
// be honest about when to appear:
//
// 1. MILESTONES. Export and share only existed as fire-and-forget PostHog
//    events, so nothing in the app could ask "has this person ever exported?"
//    — which is exactly the question a contextual helper needs. They are now
//    state, and they are the ONLY new data this system introduces.
// 2. PER-CARD MEMORY. shown / tried / dismissedAt per capability id, so the
//    smell rules can be enforced in one place instead of a localStorage flag
//    per helper (the four ad-hoc helpers this replaces each had their own).
//
// Device-local on purpose: this is a nudge ledger, not user data. It must
// never gate a real feature, and losing it should cost nothing but one
// repeated tip.

const KEY = 'pl-plg';

// Dismissed cards stay quiet for a month; that is long enough that the
// re-offer reads as new rather than as nagging.
export const DISMISS_QUIET_MS = 30 * 24 * 60 * 60 * 1000;
// Seen this many times without acting = it is not landing. Stop.
export const MAX_SHOWS = 3;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      milestones: parsed?.milestones || {},
      cards: parsed?.cards || {},
    };
  } catch {
    return { milestones: {}, cards: {} };
  }
}

function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ milestones: state.milestones, cards: state.cards }));
  } catch { /* storage blocked — nudges simply repeat */ }
}

const initial = load();

const usePlgStore = create((set, get) => ({
  milestones: initial.milestones, // { firstImportAt, firstExportAt, firstShareAt }
  cards: initial.cards,           // { [id]: { shown, tried, dismissedAt } }

  /** Record a milestone the FIRST time it happens; later calls are no-ops. */
  markMilestone(name) {
    if (get().milestones[name]) return;
    const milestones = { ...get().milestones, [name]: new Date().toISOString() };
    set({ milestones });
    save({ ...get(), milestones });
  },

  cardState(id) {
    return get().cards[id] || { shown: 0, tried: false, dismissedAt: null };
  },

  /** Is this capability allowed to show right now, ignoring its own predicate? */
  isQuiet(id, now = Date.now()) {
    const c = get().cardState(id);
    if (c.tried) return true;                       // learned it — never again
    if (c.shown >= MAX_SHOWS) return true;          // not landing — stop asking
    if (c.dismissedAt && now - c.dismissedAt < DISMISS_QUIET_MS) return true;
    return false;
  },

  noteShown(id) {
    const prev = get().cardState(id);
    const cards = { ...get().cards, [id]: { ...prev, shown: prev.shown + 1 } };
    set({ cards });
    save({ ...get(), cards });
  },

  noteTried(id) {
    const prev = get().cardState(id);
    const cards = { ...get().cards, [id]: { ...prev, tried: true } };
    set({ cards });
    save({ ...get(), cards });
  },

  noteDismissed(id) {
    const prev = get().cardState(id);
    const cards = { ...get().cards, [id]: { ...prev, dismissedAt: Date.now() } };
    set({ cards });
    save({ ...get(), cards });
  },
}));

export default usePlgStore;
