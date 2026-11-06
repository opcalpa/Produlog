// Undo/redo for the studio's recipe. The recipe is ONE plain object, so the
// history is a list of whole recipes (they are small: zones are gestures, not
// pixels). A slider drag or a logo drag sends many changes in a row; they are
// coalesced into one step when they share a `key` and arrive within `windowMs`.
// Kept local to the studio: it never touches the catalog's undo stack.

export const HISTORY_LIMIT = 50;

export function emptyHistory() {
  return { past: [], future: [], lastKey: null, lastAt: 0 };
}

/**
 * Record that `prev` is about to be replaced. Returns the new history.
 * Same non-null key within the window = same step (nothing recorded).
 */
export function record(h, prev, { key = null, now = Date.now(), windowMs = 600 } = {}) {
  if (key && key === h.lastKey && now - h.lastAt < windowMs) {
    return { ...h, lastAt: now, future: [] };
  }
  const past = [...h.past, prev];
  if (past.length > HISTORY_LIMIT) past.shift();
  return { past, future: [], lastKey: key, lastAt: now };
}

/** Step back: returns { history, recipe } or null when there is nothing to undo. */
export function undo(h, current) {
  if (!h.past.length) return null;
  const recipe = h.past[h.past.length - 1];
  return {
    recipe,
    history: { past: h.past.slice(0, -1), future: [current, ...h.future], lastKey: null, lastAt: 0 },
  };
}

/** Step forward again: returns { history, recipe } or null. */
export function redo(h, current) {
  if (!h.future.length) return null;
  const [recipe, ...future] = h.future;
  return {
    recipe,
    history: { past: [...h.past, current], future, lastKey: null, lastAt: 0 },
  };
}
