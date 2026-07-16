// Free-taste quota for the AI Image Studio (mirrors the render-cutout teaser in
// useAutoCutoutStore: the first FREE_LIMIT runs are free, then we nudge to
// /pricing). Unlike that render-time cache this is PERSISTED — a user's free
// runs are a real conversion mechanic, so they must survive a reload rather
// than reset. Counted GLOBALLY across every studio enhancement (one shared
// "studio taste" allowance), matching Calle's "a couple of free runs" intent.
//
// Premium bypass: set localStorage 'produlog:studioPremium' = '1'. This is also
// the escape hatch for Calle's own testing until a real paid tier is wired.

const COUNT_KEY = 'produlog:studioRuns';
const PREMIUM_KEY = 'produlog:studioPremium';
export const FREE_LIMIT = 3;

export function isStudioPremium() {
  try { return localStorage.getItem(PREMIUM_KEY) === '1'; } catch { return false; }
}

export function studioRunsUsed() {
  try { return Number(localStorage.getItem(COUNT_KEY)) || 0; } catch { return 0; }
}

// Infinity for premium so callers can treat "left" uniformly.
export function studioRunsLeft() {
  if (isStudioPremium()) return Infinity;
  return Math.max(0, FREE_LIMIT - studioRunsUsed());
}

export function hasStudioRunsLeft() {
  return studioRunsLeft() > 0;
}

// Record n consumed runs (batch consumes n). No-op for premium.
export function recordStudioRuns(n = 1) {
  if (isStudioPremium()) return;
  try { localStorage.setItem(COUNT_KEY, String(studioRunsUsed() + Math.max(1, n))); } catch { /* ignore */ }
}
