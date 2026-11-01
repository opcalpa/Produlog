// Tabellens hälsa i ord (kort `tbl-health-strip`).
//
// Tabellen sa ingenting om vad som fattas för en snygg katalog: priser,
// bilder, texter som inte får plats. Kaisa visste det, men bara om man
// öppnade henne. Raden ovanför tabellen räknar samma sak deterministiskt
// (0 credits) och varje del filtrerar tabellen till just de raderna.
//
// Ren modul: läser headers/rows (+ bildlistan för bildkolumnen), skriver
// ingenting. Filtren är samma vaktposter som DataTable redan förstår.

import { isPriceHeader, isDescriptionHeader } from '../utils/cardColumns';
import { candidatesFor } from './imageResolve';

// Produktkortet klipper beskrivningen efter 1–3 rader (PreviewCards), alltså
// ungefär 150–250 tecken. Längre än så syns inte i katalogen.
export const LONG_DESCRIPTION_CHARS = 240;

export const FILTER_EMPTY = '__empty__';
export const FILTER_LONG = '__long__';
export const FILTER_MISSING_IMAGE = '__missing__';

const text = (v) => String(v ?? '').trim();

/** Saknar raden en bild i bildkolumnen? En inklistrad adress räknas som bild. */
export function rowMissingImage(row, colIndex, header, columnImages, skuColumnIndex) {
  const cell = text(row.cells?.[colIndex]);
  if (/^https?:\/\//i.test(cell)) return false;
  const sku = skuColumnIndex >= 0 ? text(row.cells?.[skuColumnIndex]) : '';
  return candidatesFor(columnImages || [], 'sku', sku, header?.imageRole).length === 0;
}

/** Huvudbildskolumnen: första synliga bildkolumnen med rollen main, annars första. */
export function mainImageColumnIndex(headers) {
  const imgs = headers.map((h, i) => ({ h, i })).filter(({ h }) => h && !h.hidden && h.type === 'image-library');
  return (imgs.find(({ h }) => (h.imageRole || 'main') === 'main') || imgs[0])?.i ?? -1;
}

/**
 * tableHealth(headers, rows, { imagesForImageColumn, skuColumnIndex })
 *   → [{ id, count, colIndex, filter }]  (bara det som har count > 0)
 *
 * `imagesForImageColumn` = bildbibliotekets bilder för huvudbildskolumnen
 * (anroparen äger biblioteksuppslaget, samma som tabellens filter).
 */
export function tableHealth(headers, rows, { imagesForImageColumn = [], skuColumnIndex = -1 } = {}) {
  const live = (rows || []).filter((r) => !r.hidden && (r.cells || []).some((c) => text(c)));
  if (!live.length) return [];
  const out = [];

  const priceIdx = headers.findIndex((h) => h && !h.hidden && isPriceHeader(h));
  if (priceIdx >= 0) {
    const count = live.filter((r) => !text(r.cells?.[priceIdx])).length;
    if (count) out.push({ id: 'missingPrice', count, colIndex: priceIdx, filter: FILTER_EMPTY });
  }

  const imgIdx = mainImageColumnIndex(headers);
  if (imgIdx >= 0) {
    const count = live.filter((r) => rowMissingImage(r, imgIdx, headers[imgIdx], imagesForImageColumn, skuColumnIndex)).length;
    if (count) out.push({ id: 'missingImage', count, colIndex: imgIdx, filter: FILTER_MISSING_IMAGE });
  }

  const descIdx = headers.findIndex((h) => h && !h.hidden && isDescriptionHeader(h));
  if (descIdx >= 0) {
    const count = live.filter((r) => text(r.cells?.[descIdx]).length > LONG_DESCRIPTION_CHARS).length;
    if (count) out.push({ id: 'longDescription', count, colIndex: descIdx, filter: FILTER_LONG });
  }

  return out;
}
