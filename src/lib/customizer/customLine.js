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

// ── Förslaget (kort custom-last-step-two-outcomes, Calle 2026-11-18) ────────────────────────────
// Studions sista steg är EN knapp: "Skapa förslag till <kund>". Förslaget är en vanlig katalog på
// varumärket i upplägget Uppslaget (en produkt per sida, bild vänster, text höger), filtrerad på
// kolumnen Custom = kunden. Det är samma ritare, samma redigering, samma Kopiera länk och Ladda
// ner PDF som alla kataloger. En kund = ett förslag; fler skisser till samma kund hamnar i det.

export const PROPOSAL_KIND = 'custom-proposal';

/** Förslaget till den här kunden, eller null. Kunden jämförs utan skiftläge och kantblanksteg. */
export function findProposal(catalogs = [], customer = '') {
  const want = String(customer || '').trim().toLowerCase();
  if (!want) return null;
  return (catalogs || []).find((c) => c?.kind === PROPOSAL_KIND && String(c.customer || '').trim().toLowerCase() === want) || null;
}

/**
 * Det förslaget sätter på en katalogs documentStyles: filtret Custom = kunden, så sidan Förslag
 * (och katalogen) visar just den kundens skisser. Andra filter står kvar; "Custom har ett värde"
 * ersätts av filtret på kunden. Utan kolumnen Custom eller utan kund: ingenting (hellre alla
 * produkter än ingen).
 */
export function proposalStyles(current = {}, headerId, customer) {
  const name = String(customer || '').trim();
  if (!headerId || !name) return {};
  const cur = current?.productFilter || {};
  return {
    productFilter: {
      collections: null, excluded: [], ...cur, present: [],
      categories: { ...(cur.categories || {}), [headerId]: [name] },
    },
  };
}
