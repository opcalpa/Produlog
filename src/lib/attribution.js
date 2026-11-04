// Where did this visitor come from? — survives the OAuth round trip.
//
// Measured 2026-08-25: all 5 signups in 90 days were attributed to `$direct`,
// 156 ms after a pageview. That is the Google OAuth return landing on our own
// origin — the real referrer (85 % of traffic is Facebook) is lost the moment
// the browser leaves for accounts.google.com. So we snapshot the FIRST touch
// ourselves, before any redirect, and attach it to activation_signup.
//
// Split like readinessCore/readiness: `buildAttribution` is a PURE function of
// the three inputs, so it is testable in the node test environment (which has
// no `window` on purpose), and `captureAttribution` is the thin browser shell.
//
// Storage: localStorage, first-touch-wins (never overwritten by a later visit).
// It holds no identifiers — campaign metadata and a referrer HOST, never a path.

const KEY = 'pl-attr';

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

/**
 * Pure: ({ search, referrer, pathname, now }) → the snapshot to store.
 * Never throws on malformed input — a bad referrer just means no domain.
 */
export function buildAttribution({ search = '', referrer = '', pathname = '/', now } = {}) {
  const snap = { landedAt: now || new Date().toISOString() };
  let params;
  try { params = new URLSearchParams(search); } catch { params = new URLSearchParams(); }
  UTM_KEYS.forEach((k) => {
    const v = params.get(k);
    if (v) snap[k] = v.slice(0, 120);
  });
  // Vägen in via en delad katalog (badgen: ?ref=share&sid=<delnings-id>).
  // Bärs till activation_signup som `via`/`share_id`, så det går att svara på
  // "hur många konton kom ur en länk" (kort adopt-guest-share-link).
  // sid är länkens id, inte något om personen.
  const ref = params.get('ref');
  if (ref === 'share' || ref === 'owner') {
    snap.via = ref;
    const sid = (params.get('sid') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 64);
    if (sid) snap.share_id = sid;
  }
  // Host only, never the full URL: the referring path can carry personal
  // context (a private group, a search query) that we have no business storing.
  if (referrer) {
    try { snap.referrer_domain = new URL(referrer).hostname; } catch { /* malformed */ }
  }
  snap.landing_path = String(pathname || '/').slice(0, 120);
  return snap;
}

/**
 * Pure: (stored, fresh) → what to keep. First touch wins for everything EXCEPT
 * the way in via a shared catalog: a visitor who came from Facebook last week
 * and clicks a badge today came "via share" for the question that matters
 * ("how many accounts came from a link"). Without this, every returning
 * visitor's badge click was invisible. The FIRST share wins too, so one
 * person's later visits never rewrite which link brought them.
 */
export function mergeAttribution(stored, fresh) {
  if (!stored || typeof stored !== 'object') return fresh;
  if (stored.via || !fresh?.via) return stored;
  const out = { ...stored, via: fresh.via, viaAt: fresh.landedAt };
  if (fresh.share_id) out.share_id = fresh.share_id;
  return out;
}

/**
 * Capture first-touch attribution once per browser. Safe to call on every load.
 * Returns the stored snapshot (existing or newly written), or null when there
 * is no browser / storage is blocked.
 */
export function captureAttribution() {
  if (typeof window === 'undefined') return null;
  try {
    const fresh = buildAttribution({
      search: window.location.search,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      pathname: window.location.pathname,
    });
    const raw = localStorage.getItem(KEY);
    const stored = raw ? JSON.parse(raw) : null;
    const snap = stored ? mergeAttribution(stored, fresh) : fresh;
    if (snap !== stored) localStorage.setItem(KEY, JSON.stringify(snap));
    return snap;
  } catch {
    return null; // storage blocked / private mode — attribution is best-effort
  }
}

/** The stored snapshot, or an empty object. Never throws. */
export function readAttribution() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
