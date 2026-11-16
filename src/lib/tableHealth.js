// Tabellens hälsa i ord (kort `tbl-health-strip`).
//
// Tabellen sa ingenting om vad som fattas för en snygg katalog: priser,
// bilder, texter som inte får plats. Kaisa visste det, men bara om man
// öppnade henne. Raden ovanför tabellen räknar samma sak deterministiskt
// (0 credits) och varje del filtrerar tabellen till just de raderna.
//
// Ren modul: läser headers/rows (+ bildlistan för bildkolumnen), skriver
// ingenting. Filtren är samma vaktposter som DataTable redan förstår.

import { isPriceHeader, isDescriptionHeader, nameColumnIndex, SKU_PATTERNS } from '../utils/cardColumns';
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
 *   → [{ id, count, colIndex, filter, rowIds }]  (bara det som har count > 0)
 *
 * `rowIds` = de berörda raderna, så den som visar luckan kan NAMNGE dem
 * (kort `help-names-the-product`: "Astrid Tablecloth saknar foto", inte
 * "1 products missing a photo").
 *
 * `imagesForImageColumn` = bildbibliotekets bilder för huvudbildskolumnen
 * (anroparen äger biblioteksuppslaget, samma som tabellens filter).
 */
export function tableHealth(headers, rows, { imagesForImageColumn = [], skuColumnIndex = -1 } = {}) {
  const live = (rows || []).filter((r) => !r.hidden && (r.cells || []).some((c) => text(c)));
  if (!live.length) return [];
  const out = [];
  const push = (id, colIndex, filter, hit) => {
    const ids = live.filter(hit).map((r) => r.id);
    if (ids.length) out.push({ id, count: ids.length, colIndex, filter, rowIds: ids });
  };

  const nameIdx = nameColumnIndex(headers);
  if (nameIdx >= 0 && !headers[nameIdx]?.hidden) push('missingName', nameIdx, FILTER_EMPTY, (r) => !text(r.cells?.[nameIdx]));

  const priceIdx = headers.findIndex((h) => h && !h.hidden && isPriceHeader(h));
  if (priceIdx >= 0) push('missingPrice', priceIdx, FILTER_EMPTY, (r) => !text(r.cells?.[priceIdx]));

  const imgIdx = mainImageColumnIndex(headers);
  if (imgIdx >= 0) push('missingImage', imgIdx, FILTER_MISSING_IMAGE, (r) => rowMissingImage(r, imgIdx, headers[imgIdx], imagesForImageColumn, skuColumnIndex));

  const descIdx = headers.findIndex((h) => h && !h.hidden && isDescriptionHeader(h));
  if (descIdx >= 0) push('longDescription', descIdx, FILTER_LONG, (r) => text(r.cells?.[descIdx]).length > LONG_DESCRIPTION_CHARS);

  return out;
}

/**
 * Ett namn per rad att visa för en människa: produktnamnet, annars
 * artikelnumret, annars "rad N" (1-baserat, i tabellens ordning).
 * @returns {string[]} i samma ordning som rowIds
 */
export function rowNames(headers, rows, rowIds) {
  const nameIdx = nameColumnIndex(headers);
  const skuIdx = (headers || []).findIndex((h) => h?.name && SKU_PATTERNS.test(String(h.name).trim()));
  const pos = new Map((rows || []).map((r, i) => [r.id, i]));
  return (rowIds || []).map((id) => {
    const i = pos.get(id);
    const r = i == null ? null : rows[i];
    const name = nameIdx >= 0 ? text(r?.cells?.[nameIdx]) : '';
    if (name) return name;
    const sku = skuIdx >= 0 ? text(r?.cells?.[skuIdx]) : '';
    if (sku) return sku;
    return `#${(i ?? 0) + 1}`;
  });
}

/**
 * Namnen som en mening-del: "A", "A och B", "A, B och 4 till".
 * `and` och `more(n)` kommer från översättningen.
 */
export function namesPhrase(names, { and = 'och', more = (n) => `${n} till` } = {}) {
  const list = (names || []).filter(Boolean);
  if (list.length <= 1) return list[0] || '';
  if (list.length === 2) return `${list[0]} ${and} ${list[1]}`;
  return `${list[0]}, ${list[1]} ${and} ${more(list.length - 2)}`;
}
