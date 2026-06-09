// Multi-Collection — Fas 1 (column + filter). A "Collection" is a higher-level
// grouping than a category: categories add dividers WITHIN one product flow,
// whereas collections slice the catalog into separate sections (each with its
// own intro page + filtered flow — that's Fas 2). Fas 1 only adds the data
// column + a sidebar filter so the mapping UX (copy/paste/filter) and the
// comma-value parsing are validated before the structural work.
//
// Detection is by ROLE, never by column name — a column literally named
// "Collection" must NOT be confused with a category column (categories are
// name-detected via /category|kategori/i). Decision log: [[decision_multi_collection]].

export const COLLECTION_ROLE = 'collection-1';

// A collection column's name is locked to this (like category columns) so it's
// self-describing. Fixed English string — it's a persisted data key, must
// survive a UI-language switch.
export const COLLECTION_COLUMN_NAME = 'Collection';

export function isCollectionRole(role) {
  return role === COLLECTION_ROLE;
}

// Cell value → array of trimmed, de-duped collection names. Multi-membership is
// expressed by comma-separating names in a single cell (e.g. "Autumn, New In"),
// so one product can belong to several collections.
export function parseCollections(cellValue) {
  const out = [];
  const seen = new Set();
  for (const part of String(cellValue || '').split(',')) {
    const v = part.trim();
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

// Unique collection names across all rows for a given column index, sorted.
// These become the selectable values in the sidebar Collection filter.
export function uniqueCollections(rows, colIndex) {
  const seen = new Set();
  for (const r of rows) {
    for (const v of parseCollections(r.cells[colIndex])) seen.add(v);
  }
  return [...seen].sort((a, b) => a.localeCompare(b));
}

// Index of the (single) collection column in headers, or -1 if none is tagged.
export function collectionColumnIndex(headers) {
  return headers.findIndex((h) => isCollectionRole(h.role));
}
