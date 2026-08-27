// Fria objekt på PRODUKTSIDOR — ankrade i en RAD, aldrig i ett sidnummer.
//
// Produktsidorna är HÄRLEDDA: en enda `pageOrder`-post (`__data_pages__`)
// expanderar till N fysiska sidor utifrån vad pagineringen MÄTER. Lägg till en
// produkt eller ändra en typsnittsstorlek och kort nr 7 flyttar från sida 2 till
// sida 3 — ett objekt nycklat på "sida 3" skulle alltså tyst byta sammanhang.
// Samma slutsats som overrides drog (catalogOverrides.js): ankra i radens id,
// aldrig i ett index.
//
// Lagringen är en SENTINEL-sida i `specialPages` — `row::<rowId>` — med exakt
// samma form som en vanlig sida ({ id, type, elements }). Det gör att hela den
// befintliga maskinen (addElement/updateElement/drag/transform/kopiera/Ångra/
// persist/delningslänk) fungerar OFÖRÄNDRAD; sentinels ligger medvetet UTANFÖR
// `pageOrder`, så rälsen, TOC:en och sidräkningen ser dem aldrig som egna sidor.
// Samma trick som `master-free-objects` föreslår för `__master__`.

export const ROW_ANCHOR_PREFIX = 'row::';

export function rowAnchorPageId(rowId) {
  return `${ROW_ANCHOR_PREFIX}${rowId}`;
}

export function isRowAnchorPageId(id) {
  return typeof id === 'string' && id.startsWith(ROW_ANCHOR_PREFIX);
}

export function rowIdFromAnchorPageId(id) {
  return isRowAnchorPageId(id) ? id.slice(ROW_ANCHOR_PREFIX.length) : null;
}

// Sentinelsidans form. `enabled` finns bara för att sidobjekt i övrigt har det;
// den läses aldrig, eftersom sentinels inte kan slås av eller på i rälsen.
export function makeRowAnchorPage(id) {
  return { id, type: 'rowAnchor', label: '', enabled: true, elements: [] };
}
