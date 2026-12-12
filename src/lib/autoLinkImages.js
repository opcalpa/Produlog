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

// A SKU must be at least this long (after normalizing) to be matched from a
// filename: a two-character SKU like "AB" would otherwise land on every image
// whose name happens to contain those letters (lib-autolink-short-sku).
const MIN_SKU_LEN = 3;

// Does the normalized SKU equal a run of whole consecutive filename tokens?
// "ML-105_front.jpg" → [ml,105,front,jpg] contains "ml"+"105" = ml105, so
// SKU ML-105 matches; ML-1 (ml1) does not, because it ends inside a token.
function skuOnTokenBoundary(tokens, n) {
  for (let i = 0; i < tokens.length; i++) {
    let acc = '';
    for (let j = i; j < tokens.length && acc.length < n.length; j++) {
      acc += tokens[j];
      if (acc === n) return true;
    }
  }
  return false;
}

// The longest SKU that sits on whole filename tokens, so "ABC-1" doesn't win
// over "ABC-123" when both appear, and a SKU never matches mid-word.
export function matchSku(filename, normalizedSkus) {
  const tokens = String(filename || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!tokens.length) return null;
  let best = null;
  for (const s of normalizedSkus) {
    if (s.n.length < MIN_SKU_LEN || (best && s.n.length <= best.n.length)) continue;
    if (skuOnTokenBoundary(tokens, s.n)) best = s;
  }
  return best?.raw || null;
}

// onboarding-verifying-dialog: for images that had NO SKU match, suggest the
// most likely product by fuzzy filename↔product-name (tokens, ignoring the
// role/index suffix). Returns, per image, the best guess (or null) so the
// verifying step can pre-fill a suggestion the user confirms — never a silent
// guess. products: [{ rowId, name, sku }].
// Generic words that carry no product identity — they appear across many
// products (or are photo-role words in filenames), so a match on them alone is
// noise, not a signal. A DISTINCTIVE token (a scent/variant like "lavender",
// "bergamot") is what pins an image to one product.
const IMG_MATCH_STOPWORDS = new Set([
  'hand', 'wash', 'cream', 'lotion', 'body', 'shower', 'soap', 'spray', 'balm', 'serum', 'scrub',
  'studio', 'lifestyle', 'flatlay', 'packshot', 'detail', 'hero', 'front', 'back', 'group', 'main', 'image', 'photo', 'product',
]);
const tokens = (s) =>
  String(s || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 5 && !IMG_MATCH_STOPWORDS.has(w));

export function suggestImageMatches(images, products) {
  const prods = (products || [])
    .map((p) => ({ ...p, n: norm(p.name), toks: tokens(p.name) }))
    .filter((p) => p.n.length >= 2 && p.sku);
  // Index distinctive tokens → the products carrying them, so a token is only
  // trusted for a suggestion when it points at exactly ONE product (ambiguous
  // tokens shared by several products are ignored rather than guessed wrong).
  const tokenOwners = new Map();
  for (const p of prods) {
    for (const tk of new Set(p.toks)) {
      if (!tokenOwners.has(tk)) tokenOwners.set(tk, []);
      tokenOwners.get(tk).push(p);
    }
  }
  return (images || []).map((img) => {
    const base = String(img.name || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[_\- ]+(main|packshot|lifestyle|detail|hero|front|back|group|\d+)$/i, '');
    const nf = norm(base);
    let best = null;
    for (const p of prods) {
      let score = 0;
      if (nf && p.n === nf) score = 3;
      else if (nf && nf.includes(p.n)) score = 2;
      else if (nf && p.n.includes(nf) && p.n.length >= 4) score = 1.5;
      if (score > (best?.score || 0)) best = { rowId: p.rowId, name: p.name, sku: p.sku, score };
    }
    // Token fallback: when whole-name containment found nothing, a distinctive
    // word in the filename that belongs to exactly one product is a good guess
    // — e.g. "studio-lavender-flatlay.svg" → "Lavender Dreams Body Lotion"
    // (cowork fynd 6: the dialog guessed nothing on obvious name overlaps).
    if (!best || best.score < 1.5) {
      const owned = new Map(); // product → count of distinctive tokens it uniquely owns
      for (const tk of new Set(tokens(base))) {
        const owners = tokenOwners.get(tk);
        if (owners && owners.length === 1) {
          const p = owners[0];
          owned.set(p, (owned.get(p) || 0) + 1);
        }
      }
      let tokBest = null;
      for (const [p, count] of owned) {
        if (count > (tokBest?.count || 0)) tokBest = { p, count };
      }
      if (tokBest) best = { rowId: tokBest.p.rowId, name: tokBest.p.name, sku: tokBest.p.sku, score: 1.5 };
    }
    return { imageId: img.id, filename: img.name || '', src: img.src, suggested: best && best.score >= 1.5 ? best : null };
  });
}

// Match a set of images to SKUs. Images that already carry a SKU tag are left
// alone (respect prior curation). Returns matches + the unmatched image ids
// (the confidence-gated "needs your eye" queue).
export function matchImagesToSkus(images, skus) {
  const normalizedSkus = (skus || []).map((raw) => ({ raw, n: norm(raw) })).filter((x) => x.n.length >= MIN_SKU_LEN);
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
