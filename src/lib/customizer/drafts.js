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

// When a design was made: newDraftId carries it in base 36; `at` moves on every save.
function madeAt(d) {
  const m = /^draft-([0-9a-z]+)-/.exec(String(d.id || ''));
  const t = m ? parseInt(m[1], 36) : NaN;
  return Number.isFinite(t) ? t : (d.at || 0);
}

/**
 * Every design that can be opened, newest first. `title` is what the lists show (Calle
 * 2026-11-13: "varför har dom döpts till No customer yet?"): its own name, else the
 * customer's, else the product's. Two with the same title are told apart by a number in the
 * order they were made ("Tour Classic", "Tour Classic 2"), so a list never shows twins.
 */
export function allDesigns(drafts = {}, liveRowIds = null) {
  const list = Object.values(drafts)
    .filter((d) => d && d.originRowId)
    .map((d) => {
      const name = String(d.name || '').trim();
      const customerName = String(d.customerName || '').trim();
      const product = String(d.recipe?.origin?.name || '').trim();
      return {
        id: d.id,
        originRowId: d.originRowId,
        name,
        customerName,
        product,
        title: name || customerName || product,
        inCatalog: !!d.editionRowId && (!liveRowIds || liveRowIds.has(d.editionRowId)),
        at: d.at || 0,
        made: madeAt(d),
      };
    });
  const seen = new Map();
  for (const d of [...list].sort((a, b) => a.made - b.made || String(a.id).localeCompare(String(b.id)))) {
    if (!d.title) continue;
    const k = d.title.toLowerCase();
    const n = (seen.get(k) || 0) + 1;
    seen.set(k, n);
    if (n > 1) d.title = `${d.title} ${n}`;
  }
  return list.sort((a, b) => b.at - a.at).map(({ made, ...d }) => d); // eslint-disable-line no-unused-vars
}
