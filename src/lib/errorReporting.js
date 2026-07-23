// Global error reporting: uncaught exceptions + unhandled promise rejections
// → PostHog captureException (loaded in index.html, consent-gated there).
// Dedupe + rate-limit so a render loop can't flood the event pipeline.

const seen = new Map(); // message -> last sent timestamp
const DEDUPE_WINDOW_MS = 60_000;
const MAX_PER_SESSION = 20;
let sentCount = 0;

function shouldReport(message) {
  if (sentCount >= MAX_PER_SESSION) return false;
  const now = Date.now();
  const last = seen.get(message);
  if (last && now - last < DEDUPE_WINDOW_MS) return false;
  seen.set(message, now);
  sentCount += 1;
  return true;
}

export function reportError(error, context = {}) {
  const message = String(error?.message || error || 'Unknown error');
  if (!shouldReport(message)) return;
  try {
    if (typeof window !== 'undefined' && window.posthog?.captureException) {
      const err = error instanceof Error ? error : new Error(message);
      window.posthog.captureException(err, context);
    }
  } catch { /* reporting must never throw */ }
  console.error('[errorReporting]', message, context);
}

export function installGlobalErrorReporting() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (event) => {
    // Ignore cross-origin script noise ("Script error.") and resource-load errors.
    if (!event.error && event.target !== window) return;
    reportError(event.error || event.message, {
      source: 'window.onerror',
      filename: event.filename,
      lineno: event.lineno,
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, { source: 'unhandledrejection' });
  });
}
