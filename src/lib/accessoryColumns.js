// Accessories ("Tillbehör till") — link a product row to one or more PARENT
// products it is an add-on for (lamp → 3 m cord). The accessory stays a fully
// normal product row (own SKU, price, image); this column only declares the
// relationship. Multi-parent is expressed by comma-separating parent refs in
// one cell (same pattern as Collections' multi-membership).
//
// A parent ref is matched against the parent's SKU first, then its product
// name (case-insensitive) — SKUs are the stable key, names are the friendly
// fallback for tables without a SKU column.
//
// Detection is by ROLE, never by column name (mirrors collectionColumns.js),
// so a renamed column keeps working and no name-heuristic can misfire.

export const ACCESSORY_ROLE = 'accessory-of';

// Persisted data key — fixed English string so it survives a UI-language
// switch (same rule as COLLECTION_COLUMN_NAME).
export const ACCESSORY_COLUMN_NAME = 'Accessory of';

export function isAccessoryRole(role) {
  return role === ACCESSORY_ROLE;
}

// Index of the (single) accessory column in headers, or -1 if none is tagged.
export function accessoryColumnIndex(headers) {
  return headers.findIndex((h) => isAccessoryRole(h.role));
}

// Cell value → array of trimmed, de-duped parent refs (SKUs or names).
export function parseParentRefs(cellValue) {
  const out = [];
  const seen = new Set();
  for (const part of String(cellValue || '').split(',')) {
    const v = part.trim();
    const key = v.toLowerCase();
    if (v && !seen.has(key)) {
      seen.add(key);
      out.push(v);
    }
  }
  return out;
}

const norm = (v) => String(v ?? '').trim().toLowerCase();

// Build the parent → accessories lookup for one render pass.
//
// Returns:
//   byParentId       — Map<parentRowId, accessoryRow[]> (render: strip under card)
//   linkedAccessoryIds — Set<rowId> of accessory rows that resolved to at least
//                        one existing parent (these can be hidden from the main
//                        flow; an accessory pointing at a non-existent parent
//                        stays visible so data mistakes never vanish products)
//
// Self-references are ignored. Accessory order under a parent follows row order.
export function buildAccessoryMap(rows, accIdx, skuIdx, nameIdx) {
  const byParentId = new Map();
  const linkedAccessoryIds = new Set();
  if (accIdx == null || accIdx < 0) return { byParentId, linkedAccessoryIds };

  // ref (normalized sku or name) → parent row. First owner wins on collision.
  const refToRow = new Map();
  for (const r of rows) {
    if (skuIdx >= 0) {
      const k = norm(r.cells[skuIdx]);
      if (k && !refToRow.has(k)) refToRow.set(k, r);
    }
    if (nameIdx >= 0) {
      const k = norm(r.cells[nameIdx]);
      if (k && !refToRow.has(k)) refToRow.set(k, r);
    }
  }

  for (const r of rows) {
    for (const ref of parseParentRefs(r.cells[accIdx])) {
      const parent = refToRow.get(norm(ref));
      if (!parent || parent.id === r.id) continue;
      if (!byParentId.has(parent.id)) byParentId.set(parent.id, []);
      const list = byParentId.get(parent.id);
      if (!list.some((a) => a.id === r.id)) list.push(r);
      linkedAccessoryIds.add(r.id);
    }
  }
  return { byParentId, linkedAccessoryIds };
}
