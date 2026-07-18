// Activation-funnel events — one thin, deterministic helper so every milestone
// fires the same shape and the funnel can't drift.
//
// Consent-safe: PostHog only captures after the user opts in via ConsentBanner
// (opt_in_capturing); before that capture() is a no-op, and the try/catch also
// tolerates posthog being absent entirely (blocked, offline, not yet loaded).
// Never throws into the calling flow.
//
// North-star: activation_first_export — accounts that reach a finished, exported
// catalog. Funnel: signup → data_imported → first_export / first_share.

export const ACTIVATION = {
  SIGNUP: 'activation_signup',
  DATA_IMPORTED: 'activation_data_imported',
  FIRST_EXPORT: 'activation_first_export',
  FIRST_SHARE: 'activation_first_share',
  CHECKLIST_STEP: 'activation_checklist_step',
};

export function trackActivation(event, props = {}) {
  try {
    if (typeof window !== 'undefined') window.posthog?.capture?.(event, props);
  } catch {
    /* consent off / posthog absent — activation tracking must never break a flow */
  }
}
