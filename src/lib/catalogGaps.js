// Vad som ser ut att saknas i tabellen och katalogen, med NAMN — det Kaisa
// listar när någon frågar (kort `tbl-one-help-slot-kaisa`, Calle 2026-11-16:
// "hjälpindikatorer på ställena, och Kaisa kan, om man vill, hjälpa en att
// lista och identifiera sådana saker … bara hjälp ifall den önskas").
//
// Före: två rutor ovanför tabellen ("What's left for your catalog" och
// hälsoraden) sa samma sorts sak med bara ett antal ("1 products missing a
// photo"). Nu bor luckan i cellen den gäller, och listan bor hos Kaisa.
//
// Ren: läser tillståndet, skriver ingenting. Samma motorer som förut
// (tableHealth för tabellen, catalogGapList för varumärke och omslag), så
// ingen parallell bedömning.

import { tableHealth, rowNames, mainImageColumnIndex } from './tableHealth';
import { catalogGapList } from './firstViewRules';
import { imagesForColumn, collectAllImagesFlat } from './libraryImages';
import { SKU_PATTERNS } from '../utils/cardColumns';

/**
 * @returns {{ id: string, names?: string[], count?: number, rowIds?: string[],
 *   action: { kind: 'filter', id: string } | { kind: 'ask' } | { kind: 'nav', to: string } }[]}
 */
export function listGaps({ headers = [], rows = [], folders = [], brandName = '', companyName = '', documentStyles = {}, specialPages = {} } = {}) {
  const skuColumnIndex = headers.findIndex((h) => h?.name && SKU_PATTERNS.test(String(h.name).trim()));
  const imgIdx = mainImageColumnIndex(headers);
  const health = tableHealth(headers, rows, {
    imagesForImageColumn: imgIdx >= 0 ? imagesForColumn(folders, headers[imgIdx]) : [],
    skuColumnIndex,
  });

  const out = health.map((h) => ({
    id: h.id,
    count: h.count,
    rowIds: h.rowIds,
    names: rowNames(headers, rows, h.rowIds),
    // Korta texter kan Kaisa göra själv; resten visar hon i tabellen.
    action: h.id === 'longDescription' ? { kind: 'ask' } : { kind: 'filter', id: h.id },
  }));

  const front = specialPages?.page_front;
  const catalog = catalogGapList({
    headers, rows, brandName, companyName, documentStyles,
    imageCount: collectAllImagesFlat(folders).length,
    coverEnabled: !!front?.enabled,
    coverImage: front?.heroImage || '',
  });
  for (const g of catalog) {
    // Foton per produkt står redan ovan, med namn. Bara "inga foton alls"
    // (ingen bildkolumn att räkna i) läggs till härifrån.
    if (g.key === 'photos') {
      if (!out.some((x) => x.id === 'missingImage') && !g.count) out.push({ id: 'noPhotos', action: { kind: 'nav', to: '/images' } });
      continue;
    }
    if (g.key === 'cover') out.push({ id: 'cover', action: { kind: 'nav', to: '/catalog' } });
    if (g.key === 'brand') out.push({ id: 'brand', action: { kind: 'nav', to: '/profile' } });
  }
  return out;
}
