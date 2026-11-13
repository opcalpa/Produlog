// Kort custom-save-points-to-catalog (Calle 2026-11-13: "hur Catalog för sådana Custom inslag
// pekas på från Custom delen när man är färdig därinne"). En custom edition är en rad i
// varumärkets enda tabell, med kolumnen Custom = kundens namn (customColumn.js). Custom-linjen
// är en vanlig katalog på varumärket vars filter släpper igenom raderna där Custom har ett
// värde. Klubbdäcket är samma katalog med filtret på en klubb; linesheeten är samma utan filter.
// Inget nytt begrepp i datat: en katalogpost med `kind`, och `productFilter.present`.
//
// Rena funktioner (testade). Storen och studion anropar dem.

import { CUSTOM_ROLE } from '../customColumn';
import { defaultDocumentStyles, defaultSpecialPages, defaultPageOrder } from '../../data/catalogDefaults';

export const CUSTOM_LINE_KIND = 'custom-line';

/** Katalogposten som är varumärkets Custom-linje, eller null. Namnet får bytas; `kind` består. */
export function findCustomLine(catalogs = []) {
  return (catalogs || []).find((c) => c?.kind === CUSTOM_LINE_KIND) || null;
}

/** Id på kolumnen Custom (hittas på roll, aldrig på namn), eller null. */
export function customHeaderId(headers = []) {
  return (headers || []).find((h) => h?.role === CUSTOM_ROLE)?.id || null;
}

/**
 * `productFilter.present`: kolumner som måste ha ett värde för att raden ska vara med.
 * En kolumn som inte längre finns hoppas över (samma vakt som kategorifiltret: ett gammalt
 * filter får aldrig tömma katalogen). Tom eller saknad lista = allt passerar.
 */
export function rowsWithValue(rows = [], headers = [], present = []) {
  if (!Array.isArray(present) || present.length === 0) return rows;
  const idx = present
    .map((id) => (headers || []).findIndex((h) => h?.id === id))
    .filter((i) => i >= 0);
  if (idx.length === 0) return rows;
  return rows.filter((r) => idx.every((i) => String(r?.cells?.[i] ?? '').trim() !== ''));
}

/**
 * Dokumentet en ny Custom-linje börjar med: varumärkets vanliga nolläge (samma som en ny tom
 * katalog får av storen) plus filtret. Utan kolumnen Custom: inget filter (katalogen visar då
 * allt, hellre än ingenting).
 */
export function customLineDocument(headerId) {
  const documentStyles = { ...defaultDocumentStyles };
  if (headerId) {
    documentStyles.productFilter = { categories: {}, collections: null, excluded: [], present: [headerId] };
  }
  return { specialPages: defaultSpecialPages(), pageOrder: defaultPageOrder(), _nextId: 1, documentStyles };
}
