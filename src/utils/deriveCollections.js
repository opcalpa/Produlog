// Multi-Collection Fas 1 — auto-derive the collection list shown in the
// CollectionsTable (mirrors deriveCategories for the Categories table). A
// collection is any unique value found in the single role-tagged Collection
// column. Cells are comma-separated (multi-membership), so each cell can
// contribute several collections and a product can be counted in more than one.
//
// Returns objects keyed by the plain collection name (the per-collection
// metadata maps — collectionImages / collectionDescriptions — use the same
// plain-name key). See [[decision_multi_collection]].

import { collectionColumnIndex, parseCollections } from '../lib/collectionColumns';

export function deriveCollections(headers, rows) {
  const idx = collectionColumnIndex(headers);
  if (idx < 0) return [];
  const counts = {};
  for (const row of rows) {
    if (row?._groupHeader) continue;
    for (const name of parseCollections(row.cells[idx])) {
      counts[name] = (counts[name] || 0) + 1;
    }
  }
  return Object.keys(counts)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ key: name, name, count: counts[name] }));
}
