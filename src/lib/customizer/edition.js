// A custom edition IS a product (kort custom-into-catalog, Fable-dom
// 2026-11-06): "Spara som produkt" copies the origin row, gives it its own
// SKU and the customer's name, empties the copy's image cells, and the
// rendered picture becomes the new SKU's main image in the library. The
// catalog then shows it like any other product: a card reads the image cell
// first and the library by SKU second (PreviewCards), so the empty cell is
// what lets the custom picture through.
//
// planCustomEdition is pure (tested); applyCustomEdition writes through the
// stores' public actions only (skyddsräcke 1).

import { NAME_PATTERNS, SKU_PATTERNS } from '../../utils/cardColumns';
import { CUSTOM_COLUMN_NAME, CUSTOM_ROLE, customColumnIndex } from '../customColumn.js';

const isImageHeader = (h) => h?.type === 'image' || h?.type === 'image-library';

export function skuIndexOf(headers) {
  return (headers || []).findIndex((h) => h?.name && SKU_PATTERNS.test(String(h.name).trim()));
}

export function nameIndexOf(headers) {
  const skuIdx = skuIndexOf(headers);
  const byName = (headers || []).findIndex((h) => h?.name && NAME_PATTERNS.test(String(h.name).trim()));
  if (byName >= 0) return byName;
  return (headers || []).findIndex((h, i) => i !== skuIdx && h && !isImageHeader(h));
}

/** "Pine Hollow GC" → "PINE-HOLLOW-GC" (A–Z0–9, max 16). */
export function skuSuffix(name) {
  const s = String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (s || 'CUSTOM').slice(0, 16).replace(/-+$/, '');
}

/**
 * Plan the new row. Returns { cells, sku, name, insertAfter } where
 * insertAfter is the origin row's index (or -1 to append), or null when
 * there is nothing to plan from.
 *  - origin row present: copy of its cells, image cells emptied
 *  - no origin (a photo uploaded in the studio): an empty row; `source`
 *    ({ name, sku } read from a pasted product page) names it
 * The SKU is `<origin SKU or CUSTOM>-<NAME>`, made unique against the table.
 */
/**
 * Kort custom-edition-column: the plan also says which column holds the customer's
 * name. The first edition ever adds that column (last, role `custom-edition`);
 * later ones reuse it. Nothing is added for a sheet that never saves an edition.
 */
export function planCustomEdition({ headers = [], rows = [], originRowId = null, customerName = '', source = null }) {
  if (!headers.length) return null;
  const idx = originRowId ? rows.findIndex((r) => r.id === originRowId) : -1;
  const origin = idx >= 0 ? rows[idx] : null;
  const skuIdx = skuIndexOf(headers);
  const nameIdx = nameIndexOf(headers);
  const cells = origin ? [...origin.cells] : headers.map(() => '');
  while (cells.length < headers.length) cells.push('');
  headers.forEach((h, i) => { if (isImageHeader(h)) cells[i] = ''; });

  const label = String(customerName || '').trim();
  // No origin row but a product read from a shop page: its SKU and name lead.
  const baseSku = (skuIdx >= 0 && origin ? String(origin.cells[skuIdx] || '').trim() : '')
    || String(source?.sku || '').trim() || 'CUSTOM';
  const taken = new Set(skuIdx >= 0 ? rows.map((r) => String(r.cells[skuIdx] || '').trim()) : []);
  let sku = `${baseSku}-${skuSuffix(label)}`;
  for (let n = 2; taken.has(sku); n++) sku = `${baseSku}-${skuSuffix(label)}-${n}`;
  if (skuIdx >= 0) cells[skuIdx] = sku;

  const originName = (nameIdx >= 0 && origin ? String(origin.cells[nameIdx] || '').trim() : '')
    || String(source?.name || '').trim();
  const name = originName && label ? `${originName} · ${label}` : (originName || label || 'Custom edition');
  if (nameIdx >= 0) cells[nameIdx] = name;

  let customIdx = customColumnIndex(headers);
  let newHeader = null;
  if (customIdx < 0) {
    newHeader = { id: `col-custom-${Date.now().toString(36)}`, name: CUSTOM_COLUMN_NAME, type: 'text', role: CUSTOM_ROLE };
    customIdx = headers.length;
    cells.length = headers.length;
    cells.push('');
  }
  cells[customIdx] = label || 'Custom';

  return { cells, sku, name, insertAfter: idx, skuColumn: skuIdx, customColumn: customIdx, newHeader };
}

/**
 * Write the planned edition through the stores. `stores` is injected
 * ({ table, images, prefs, custom } — each a zustand store) so the function
 * has no import cycle with the UI. Returns { rowId, sku, name }.
 */
export function applyCustomEdition(stores, { originRowId, customerName, imageDataUrl, recipe, source = null, folderName = 'Custom editions' }) {
  const table = stores.table.getState();
  const plan = planCustomEdition({ headers: table.headers, rows: table.rows, originRowId, customerName, source });
  if (!plan) throw new Error('no-table');
  const rowId = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const newRow = { id: rowId, cells: plan.cells };
  // The first edition: the column comes first, every existing row gets an empty cell.
  if (plan.newHeader) table.setHeaders([...table.headers, plan.newHeader]);
  const rows = plan.newHeader ? table.rows.map((r) => ({ ...r, cells: [...r.cells, ''] })) : [...table.rows];
  rows.splice(plan.insertAfter >= 0 ? plan.insertAfter + 1 : rows.length, 0, newRow);
  table.setRows(rows);

  // The picture: main image of the new SKU, in one "Custom editions" folder
  // the catalog reads from.
  const images = stores.images.getState();
  const folder = images.folders.find((f) => f.name === folderName && !f.deletedAt);
  const folderId = folder?.id || images.addFolder(null, folderName, { types: ['product'] });
  stores.images.getState().addImage(folderId, {
    name: `${plan.sku}.jpg`,
    src: imageDataUrl,
    tags: { skus: [plan.sku], roles: ['main'] },
  });
  // A user who picked the catalog's product folders by hand gets this one
  // added; null (auto-detect) finds it by SKU on its own.
  const prefs = stores.prefs.getState();
  const chosen = prefs.catalogProductImageType;
  if (Array.isArray(chosen) && !chosen.includes(folderId)) prefs.setPref('catalogProductImageType', [...chosen, folderId]);

  stores.custom.getState().saveEdition(rowId, { originRowId, customerName, recipe });
  return { rowId, sku: plan.sku, name: plan.name };
}

/**
 * Kort custom-many-designs-per-product: save a design AGAIN onto the row it was
 * saved as. The row keeps its id and SKU (catalogues and links point at them);
 * the customer's name in the Custom column and the product name follow the
 * field, and the picture is swapped. Returns { rowId, sku, name, updated: true },
 * or null when the row is gone (the caller then saves a new edition).
 */
export function updateCustomEdition(stores, { rowId, customerName, imageDataUrl, recipe, folderName = 'Custom editions' }) {
  const table = stores.table.getState();
  const row = table.rows.find((r) => r.id === rowId);
  if (!row) return null;
  const { headers } = table;
  const skuIdx = skuIndexOf(headers);
  const nameIdx = nameIndexOf(headers);
  const customIdx = customColumnIndex(headers);
  const sku = skuIdx >= 0 ? String(row.cells[skuIdx] || '').trim() : '';
  const label = String(customerName || '').trim();
  const ed = stores.custom.getState().editions?.[rowId];
  const originRowId = ed?.originRowId ?? recipe?.origin?.rowId ?? null;
  const origin = originRowId ? table.rows.find((r) => r.id === originRowId) : null;
  const originName = (nameIdx >= 0 && origin ? String(origin.cells[nameIdx] || '').trim() : '') || String(recipe?.origin?.name || '').trim();

  const updates = [];
  if (customIdx >= 0 && label) updates.push({ rowId, colIndex: customIdx, value: label });
  let name = nameIdx >= 0 ? String(row.cells[nameIdx] || '') : '';
  if (nameIdx >= 0 && label && originName) { name = `${originName} · ${label}`; updates.push({ rowId, colIndex: nameIdx, value: name }); }
  if (updates.length) table.setCells(updates);

  // The picture: the edition's main image is swapped, in the same folder.
  const images = stores.images.getState();
  const folder = images.folders.find((f) => f.name === folderName && !f.deletedAt);
  const folderId = folder?.id || images.addFolder(null, folderName, { types: ['product'] });
  if (sku && folder) {
    for (const img of folder.images || []) {
      if (img.tags?.skus?.includes(sku)) stores.images.getState().removeImage(img.id);
    }
  }
  stores.images.getState().addImage(folderId, {
    name: `${sku || 'custom'}.jpg`,
    src: imageDataUrl,
    tags: { skus: sku ? [sku] : [], roles: ['main'] },
  });

  stores.custom.getState().saveEdition(rowId, { originRowId, customerName: label, recipe });
  return { rowId, sku, name, updated: true };
}
