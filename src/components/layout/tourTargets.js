// Registry for the guided-spotlight targets. Each key is a data-tour anchor
// placed on a real control somewhere in the app; `surface` tells the helper
// which view the control lives on so it can navigate there first.
//
//   data    → the tables / Data view        (/ or /demo)
//   catalog → the catalog editor (Design)   (/catalog or /demo/catalog)
//   images  → the Images page               (/images or /demo/images)
//   current → already in the visible top bar; no navigation needed
//
// `prep` (optional) is a CustomEvent the overlay fires while polling, to put
// the UI into a state where the anchor exists — e.g. switch the catalog
// sidebar to its Design tab so the Template/Brand sections render.
// Keep the anchor names in sync with the data-tour attributes in the JSX.
export const TOUR_TARGETS = {
  'csv-menu': { surface: 'data' },
  'tools-menu': { surface: 'data' },
  'add-row': { surface: 'data' },
  'column-header': { surface: 'data' },
  images: { surface: 'current' },
  // Kaisa bulk image-role recommendation lands the user on the Images page
  // (where Select all → Assign role lives). No specific anchor — the message
  // text carries the steps; navigation is the useful part.
  'images-bulk': { surface: 'images' },
  'section-template': { surface: 'catalog', prep: { event: 'produlog:sidebar-tab', detail: 'design' } },
  'section-brand': { surface: 'catalog', prep: { event: 'produlog:sidebar-tab', detail: 'design' } },
  export: { surface: 'catalog' },
};

// Optional CustomEvent to fire while waiting for a target to appear.
export function prepForTarget(target) {
  return TOUR_TARGETS[target]?.prep || null;
}

// Resolve the route for a target's surface (demo-aware). Returns null when no
// navigation is needed (surface 'current' or unknown target).
export function routeForTarget(target, isDemo) {
  const surface = TOUR_TARGETS[target]?.surface;
  const base = isDemo ? '/demo' : '';
  switch (surface) {
    case 'data': return base || '/';
    case 'catalog': return `${base}/catalog`;
    case 'images': return `${base}/images`;
    default: return null; // 'current' or unknown — stay put
  }
}

// Is the target already in the DOM right now? Used for hover "peek".
export function targetIsVisible(target) {
  return !!document.querySelector(`[data-tour="${target}"]`);
}
