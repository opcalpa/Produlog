// Hur en cell VISAS i tabellen, skilt från vad den innehåller.
//
// Kort `tbl-import-first-view` (mätt 2026-11-01, goatlane.com): en butiksimport
// gav en beskrivningskolumn på 300–1500 tecken. Utan satt kolumnbredd
// renderades hela texten: i Normal blev första raden ~1000 px hög, i Kompakt
// blev kolumnen ~800 px bred och tryckte ut Pris och Bild ur skärmen. Tabellen
// var oläslig exakt när importen lyckats bäst.
//
// Regeln: textkolumner utan satt bredd klipps efter två rader (och en rimlig
// maxbredd) som standard. "Visa hela texten" är ett val i kolumnmenyn.
// Visningen ändrar ALDRIG cellens värde.

export const CLAMPABLE_TYPES = new Set(['text', 'category', 'colors', 'accessory']);

export function isClamped(header, hasWidth) {
  if (hasWidth) return false;
  if (header?.textDisplay === 'full') return false;
  return CLAMPABLE_TYPES.has(header?.type || 'text');
}

// En bildcell kan bära en kommaseparerad lista ("Fler bilder" ur en butik).
// Första adressen visas, resten räknas.
export function imageUrlsOf(value) {
  if (typeof value !== 'string') return [];
  return value.split(/[\s,]+/).filter((u) => /^https?:\/\//i.test(u));
}
