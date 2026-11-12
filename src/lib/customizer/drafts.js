// Kort custom-many-designs-per-product: several designs on one product at once
// (a club each, or two alternatives for the same club), and a saved design that
// opens again with its layers instead of as a flat picture.
//
// A draft = { id, originRowId, customerName, recipe, editionRowId?, at }.
// `editionRowId` is the catalogue row the draft was saved as; saving again
// updates that row. Pure functions here, the store and the studio call them.

export const newDraftId = () => `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** The designs on one product, newest first. */
export function draftsForOrigin(drafts = {}, originRowId) {
  if (!originRowId) return [];
  return Object.values(drafts)
    .filter((d) => d && d.originRowId === originRowId)
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}

/** The design to continue when a product is opened without naming one: the newest not yet in the catalogue. */
export function draftToContinue(drafts = {}, originRowId, liveRowIds = null) {
  const live = (id) => !!id && (!liveRowIds || liveRowIds.has(id));
  return draftsForOrigin(drafts, originRowId).find((d) => !live(d.editionRowId)) || null;
}

/**
 * A saved edition row opened in the studio: the draft behind it, or one made
 * from the recipe saved with the edition (editions saved before drafts existed).
 * null when the row is not a custom edition.
 */
export function draftForEdition({ drafts = {}, editions = {} } = {}, rowId) {
  if (!rowId) return null;
  const linked = Object.values(drafts).find((d) => d?.editionRowId === rowId);
  if (linked) return linked;
  const ed = editions[rowId];
  if (!ed?.recipe) return null;
  return {
    id: `draft-ed-${rowId}`,
    originRowId: ed.originRowId || null,
    customerName: ed.customerName || '',
    recipe: ed.recipe,
    editionRowId: rowId,
    at: ed.at || Date.now(),
  };
}

/** "+ New design": the same areas and shape (the one-off work per photo), no logos or colours. */
export function blankFromDesign(recipe = {}) {
  const { layers, logos, polishNote, ...rest } = recipe; // eslint-disable-line no-unused-vars
  return { ...structuredClone(rest), layers: [], logos: {} };
}

/**
 * Kort custom-designs-named-and-findable (Calle 2026-11-12: "vill kunna spara drafts och döpa
 * dessa … en tydlig dropdown som visar alla sparade designs"). A design's name: its own if
 * given, else the customer's, else the product's. Every design that can be opened (it belongs
 * to a product), newest first.
 */
export function designTitle(d = {}, untitled = '') {
  return String(d.name || '').trim() || String(d.customerName || '').trim() || String(d.recipe?.origin?.name || '').trim() || untitled;
}

export function allDesigns(drafts = {}, liveRowIds = null) {
  return Object.values(drafts)
    .filter((d) => d && d.originRowId)
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .map((d) => ({
      id: d.id,
      originRowId: d.originRowId,
      name: String(d.name || '').trim(),
      customerName: String(d.customerName || '').trim(),
      product: String(d.recipe?.origin?.name || '').trim(),
      inCatalog: !!d.editionRowId && (!liveRowIds || liveRowIds.has(d.editionRowId)),
      at: d.at || 0,
    }));
}
