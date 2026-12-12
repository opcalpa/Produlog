// Phase 4 — per-element style override helpers (Direction B interactive
// Design mode). Renderers stay dumb: they synthesize a stable element-id,
// look it up in the catalog store's `overrides` map, and merge.
//
// CRITICAL (perf + zero-diff): applyStyle MUST return the SAME object
// reference when there is no override, so React prop-diffing and the
// overwhelmingly-common no-override path stay free and the render is
// byte-identical (including the bare/PDF path).

const EMPTY = {};

/**
 * Merge a per-element override on top of the global/role style.
 * Returns `globalStyle` unchanged (same ref) when there is no override.
 */
export function applyStyle(globalStyle, override) {
  if (!override) return globalStyle;
  // override is the `.overrides` partial-style object from the store entry.
  for (const _ in override) {
    // has at least one own key → merge
    return { ...globalStyle, ...override };
  }
  return globalStyle; // empty override object → no-op
}

/** Pull the partial-style for an element-id out of the store overrides map. */
export function overrideStyle(overrides, elementId) {
  return (overrides && overrides[elementId] && overrides[elementId].overrides) || undefined;
}

/** Replaced image src for an element-id (Phase 4.6), or undefined. */
export function overrideImageSrc(overrides, elementId) {
  return (overrides && overrides[elementId] && overrides[elementId].imgSrc) || undefined;
}

/** Override text for an element-id (P1d), or undefined. Category descriptions,
 *  product names etc. when edited with "this catalog only" scope. */
export function overrideText(overrides, elementId) {
  return (overrides && overrides[elementId] && overrides[elementId].text) || undefined;
}

/** Per-image colour override `{ preset, sat, warm, bright, contrast }` for an
 *  element-id, or undefined. Lives in the same `.overrides` partial but is NOT
 *  a CSS prop — it's resolved into a filter via imageTreatment, so HeroImage
 *  strips it out before spreading the rest into inline style. */
export function overrideImgColor(overrides, elementId) {
  return (overrides && overrides[elementId] && overrides[elementId].overrides
    && overrides[elementId].overrides.imgColor) || undefined;
}

// Kortets textskala/uniform bor i kortets override-post men är INTE CSS —
// precis som `imgColor` ovan. De måste därför strippas innan resten spreds in i
// en inline-style, annars hamnar `cardTextScale: 1.1` som en CSS-egenskap.
// (Precedens finns redan för mönstret: `sizeVariant` i inspectorTextStyle.)
export const CARD_META_KEYS = ['cardTextScale', 'cardTextUniform'];

/** `{ cardTextScale, cardTextUniform }` för ett kort, eller undefined. */
export function cardTextMeta(overrides, elementId) {
  const o = overrideStyle(overrides, elementId);
  if (!o) return undefined;
  if (o.cardTextScale == null && o.cardTextUniform === undefined) return undefined;
  return { cardTextScale: o.cardTextScale, cardTextUniform: o.cardTextUniform };
}

/**
 * Kortets override utan de icke-CSS-nycklarna. Returnerar SAMMA referens när
 * det inte finns något att strippa — samma nollkostnadsregel som applyStyle.
 */
export function cardBoxOverride(overrides, elementId) {
  const o = overrideStyle(overrides, elementId);
  if (!o) return undefined;
  let hit = false;
  for (const k of CARD_META_KEYS) if (k in o) { hit = true; break; }
  if (!hit) return o;
  const out = { ...o };
  for (const k of CARD_META_KEYS) delete out[k];
  return out;
}

/** True if the element has any override at all — style keys OR a replaced image OR a text override. */
export function hasAnyOverride(entry) {
  if (!entry) return false;
  if (entry.imgSrc) return true;
  if (entry.text) return true;
  return !!(entry.overrides && Object.keys(entry.overrides).length);
}

// --- Stable element-id synthesis -----------------------------------------
// Ids are derived from store-stable ids (row.id, header.id) — never array
// index — so an override stays attached to the right product across filter,
// sort, group and column reorder. Orphans (deleted row/col) are GC'd lazily
// by useCatalogPageStore.gcOverrides.

export function cellElementId(rowId, headerId) {
  return `row-${rowId}::col-${headerId}`;
}
export function nameElementId(rowId) {
  return `row-${rowId}::name`;
}
export function eyebrowElementId(rowId) {
  return `row-${rowId}::eyebrow`;
}
export function ruleElementId(rowId) {
  return `row-${rowId}::rule`;
}
// Table column header cell. Keyed by the COLUMN (not a row) — one identity per
// column title, shared across every page the table spans.
export function columnHeaderElementId(headerId) {
  return `col-${headerId}::title`;
}
export function imageElementId(rowId) {
  return `row-${rowId}::image`;
}
export function cardElementId(rowId) {
  return `row-${rowId}::card`;
}
export function categoryElementId(type, value) {
  return `cat-${type}::${value}`;
}

// Inspector roles (precise — distinct from the coarser data-style-target).
export const ROLE = {
  name: 'productName',
  price: 'productPrice',
  meta: 'productMeta',
  desc: 'productDesc',
  image: 'productImage',
  card: 'productCard',
  section: 'sectionTitle',
  eyebrow: 'productEyebrow',
  rule: 'productRule',
  columnHeader: 'tableColumnHeader',
};

/** Build the set of currently-valid element-ids for gcOverrides(). */
export function collectValidIds(rows, headers) {
  const ids = new Set();
  for (const row of rows || []) {
    if (row._groupHeader) continue;
    ids.add(nameElementId(row.id));
    ids.add(imageElementId(row.id));
    ids.add(cardElementId(row.id));
    ids.add(eyebrowElementId(row.id));
    ids.add(ruleElementId(row.id));
    for (const h of headers || []) ids.add(cellElementId(row.id, h.id));
  }
  for (const h of headers || []) ids.add(columnHeaderElementId(h.id));
  return ids;
}

export { EMPTY };

/** Spänner kortet över två rader eller fler? Kortets egen storlek (Normal/Stor/
 *  Hela raden i inspektorn) vinner över regeln "framhävd produkt". */
export function spansRows(isFeatured, cardOverride) {
  const row = cardOverride && cardOverride.gridRow != null
    ? String(cardOverride.gridRow)
    : (isFeatured ? 'span 2' : '');
  return /span\s*([2-9]|\d{2,})/.test(row);
}
