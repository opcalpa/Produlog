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

// Public Kaisa hero (landing) funnel — which scripted flow drives signups.
// Top-of-funnel, fires before consent for anonymous visitors is common, so it
// stays no-op until opt-in like every other event here. Join to
// activation_signup in PostHog to see flow → conversion.
export const KAISA_HERO = {
  FLOW: 'kaisa_hero_flow',        // { flow, via: 'chip' | 'text' }
  BUILT: 'kaisa_hero_built',      // { flow } — artifact revealed (the wow moment)
  CTA: 'kaisa_hero_cta',          // { flow, action: 'signup' | 'demo' }
  FALLBACK: 'kaisa_hero_fallback',// {} — free text matched no flow
};

export function trackActivation(event, props = {}) {
  try {
    if (typeof window !== 'undefined') window.posthog?.capture?.(event, props);
  } catch {
    /* consent off / posthog absent — activation tracking must never break a flow */
  }
}
