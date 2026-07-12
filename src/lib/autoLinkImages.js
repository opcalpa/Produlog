import { SKU_PATTERNS } from '../utils/cardColumns';

// Deterministic image→SKU linking (0 credits). Matches a library image to a
// product by filename ("ABC-123_main.jpg" → SKU "ABC-123"), so well-named
// uploads tag themselves and only the leftovers need a human eye. The SKU
// column is found via the canonical SKU_PATTERNS (cardColumns) — never a
// bespoke heuristic (the "two-images-of-the-data" bug class).

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Unique, non-empty SKU values from the table's SKU column.
export function collectSkus(headers, rows) {
  const idx = (headers || []).findIndex((h) => h?.name && SKU_PATTERNS.test(h.name));
  if (idx < 0) return [];
  const set = new Set();
  for (const r of rows || []) {
    const v = r.cells?.[idx];
    if (v != null && String(v).trim()) set.add(String(v).trim());
  }
  return [...set];
}

// The longest SKU whose normalized form is a substring of the filename, so
// "ABC-1" doesn't win over "ABC-123" when both appear.
export function matchSku(filename, normalizedSkus) {
  const nf = norm(filename);
  if (!nf) return null;
  let best = null;
  for (const s of normalizedSkus) {
    if (s.n.length >= 2 && nf.includes(s.n) && (!best || s.n.length > best.n.length)) best = s;
  }
  return best?.raw || null;
}

// Match a set of images to SKUs. Images that already carry a SKU tag are left
// alone (respect prior curation). Returns matches + the unmatched image ids
// (the confidence-gated "needs your eye" queue).
export function matchImagesToSkus(images, skus) {
  const normalizedSkus = (skus || []).map((raw) => ({ raw, n: norm(raw) })).filter((x) => x.n.length >= 2);
  const matches = [];
  const unmatched = [];
  for (const img of images || []) {
    if (img.tags?.skus?.length) continue;
    const sku = matchSku(img.name || img.src || '', normalizedSkus);
    if (sku) matches.push({ imageId: img.id, sku });
    else unmatched.push(img.id);
  }
  return { matches, unmatched };
}
