// Activation-funnel events — one thin, deterministic helper so every milestone
// fires the same shape and the funnel can't drift.
//
// Consent model (Calle's decision 2026-08-25, "vi trackar det vi kan"):
// PostHog runs in ONE of three modes, decided in index.html before React mounts.
//   no choice yet → anonymous, COOKIELESS funnel measurement (persistence:'memory',
//                   no identify, no autocapture, no replay). Nothing is stored on
//                   the visitor's device, so every page load is a new anonymous
//                   visitor: we get volume per step, never cross-session identity.
//   accepted      → full capture with cookie persistence (ConsentBanner switches).
//   declined      → opt_out_capturing, nothing fires at all.
// capture() is a no-op in the declined mode, and the try/catch below also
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
  // Was a raw string in useWorkspaceStore — moved in so the vocabulary is the
  // only source of event names (funnel-measure-the-middle, point 6).
  SAMPLE_LOADED: 'activation_sample_loaded',
  // Första bilden hon själv lade på en produkt i Bilder › Produkter
  // (kort `lib-products-view-add`). En gång per webbläsare/konto, via
  // milstolpen `firstImageAddedAt` i usePlgStore.
  IMAGE_ADDED: 'activation_image_added',
};

// Public Kaisa hero (landing) funnel — which scripted flow drives signups.
// Top-of-funnel, fires before consent for anonymous visitors is common, so it
// stays no-op until opt-in like every other event here. Join to
// activation_signup in PostHog to see flow → conversion.
export const KAISA_HERO = {
  FLOW: 'kaisa_hero_flow',        // { flow, via: 'chip' | 'text' | 'url' }
  BUILT: 'kaisa_hero_built',      // { flow } — artifact revealed (the wow moment)
  CTA: 'kaisa_hero_cta',          // { flow, action: 'signup' | 'demo' | 'handoff' }
  FALLBACK: 'kaisa_hero_fallback',// {} — free text matched no flow
};

// The MIDDLE of the funnel — everything between landing and signup that was
// dark until 2026-08-25. Measured 90 days: 294 landed → 58 reached /demo →
// 26 reached /demo/catalog → 0 signed up that way, and we could not see why.
export const FUNNEL = {
  // A guest pasted a shop/feed URL. Fires on the OUTCOME, never on intent, so
  // "ok:false" is a real failure and not an abandoned typing session.
  // { source, ok, products, failReason }
  GUEST_IMPORT: 'guest_import',
  // Golvet bar: produktdörrarna föll men den RENDERADE butiken gav produkter
  // (kort `ingest-brand-book-floor`). Följer alltid på ett guest_import ok:false.
  // { source, host, products, total, from: 'page' | 'nav', chapter, images }
  GUEST_IMPORT_FLOOR: 'guest_import_floor',
  // The hard signup gate. 'shown' is the one we have never been able to count.
  // { reason, action: 'shown' | 'signup' | 'dismiss' }
  GUEST_GATE: 'guest_gate',
  // A URL import was taken back. `secondsSinceImport` is the reason this exists:
  // the old undo lived in a 12-second toast, and this is the only way to learn
  // whether that window was ever long enough. A high median here means the
  // toast was never the right surface.
  // { kind, host, secondsSinceImport, reseeded }
  INGEST_UNDO: 'ingest_undo',
  // The guest asked for the sample brand back. Distinct from INGEST_UNDO: this
  // one is reachable even when no snapshot survives, so it is the floor of
  // "could they get out at all".  { brand }
  DEMO_RESTORE: 'demo_restore',
  // Onboarding wizard progress. Named with the produlog_ prefix because the
  // PostHog project is shared with Renofine, which owns plain `onboarding_*`.
  // { step, mode }
  ONBOARDING_STEP: 'produlog_onboarding_step',
  // Hälsoraden ovanför tabellen (kort `tbl-health-strip`): visad, en del
  // klickad (= filtrera), eller "Låt Kaisa korta dem".
  // { action: 'shown' | 'filter' | 'kaisa', id?, count? }
  TABLE_HEALTH: 'produlog_table_health',
  // Grupperingen ändrad (kort `sidebar-group-by-back`): från vänstermenyn
  // eller inspektorn. { via: 'sidebar' | 'inspector', levels: 0 | 1 | 2 }
  GROUP_BY_CHANGED: 'produlog_group_by_changed',
  // Custom-studion (kort custom-editions-menu / custom-into-catalog): öppnad,
  // och en edition sparad som produkt. { via: 'menu' | 'row' | 'direct' } och
  // { fromRow: bool, layers: n }.
  CUSTOM_OPENED: 'produlog_custom_opened',
  CUSTOM_EDITION_SAVED: 'produlog_custom_edition_saved',
  CUSTOM_AI_ZONE: 'produlog_custom_ai_zone', // "Låt AI hitta hela ytan" {ok, points, ms}
  CUSTOM_EDGE_SET: 'produlog_custom_edge_set', // zonens kant: tryckt/under söm/mjuk {edge}
  CUSTOM_PRESENTATION_PUBLISHED: 'produlog_custom_presentation_published', // säljsidan publicerad/uppdaterad {picture, message, update}
  CUSTOM_AREA_MATERIAL: 'produlog_custom_area_material', // material på en del: lack/mocka … {material}
  CUSTOM_SHAPE_SLIDER: 'produlog_custom_shape_slider', // ytans reglage släppt: Rundare/Större {slider, value} (kort custom-area-shape-sliders)
  CUSTOM_KIT_READ: 'produlog_custom_kit_read', // kundens adress läst i studion {host, logos, ok} (kort custom-customer-kit-from-url)
  CUSTOM_PRESENT_OPEN: 'produlog_custom_present_open', // Visa för kunden {ai}
  CUSTOM_SEND_OPEN: 'produlog_custom_send_open', // ett val i Skicka {how: copy|share|jpg|link}
  CUSTOM_CUSTOMER_PICKED: 'produlog_custom_customer_picked', // en sparad kund vald {how: apply|copy, swapped}
  CUSTOM_KIT_CHOICE: 'produlog_custom_kit_choice', // ett förslag valt {host, part: logo|colour|pattern, from, index}
  CUSTOM_EXPORT: 'produlog_custom_export', // bilden ut ur studion: {how: copy|jpg|share}
  CUSTOM_FILL_ADDED: 'produlog_custom_fill_added', // färg/logga/mönster lagd på en yta {kind}
  CUSTOM_TRY_LINK: 'produlog_custom_try_link', // provlänk skapad ur studion {layers}
  CUSTOM_LINE_OPENED: 'produlog_custom_line_opened', // kvittots dörr till Custom-linjen {demo, filtered} (kort custom-save-points-to-catalog)
  MOBILE_ADJUST_OPEN: 'produlog_mobile_adjust_open', // arket Anpassa öppnat i mobilkatalogen {demo} (kort mobile-quality-2026-12)
  TEMPLATE_TRIAL: 'produlog_template_trial', // prova-läget för mallar: {action: apply|back, id, via?} (kort template-journey-preview-revert)
  MOBILE_ADJUST_CHANGE: 'produlog_mobile_adjust_change', // ett val i arket {what: template|layout|disposition|category|collection|show-all|field|find}
};

export function trackActivation(event, props = {}) {
  try {
    if (typeof window !== 'undefined') window.posthog?.capture?.(event, props);
  } catch {
    /* consent off / posthog absent — activation tracking must never break a flow */
  }
}
