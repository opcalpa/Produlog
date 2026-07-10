// Shared header heuristics for picking which column is the product NAME /
// PRICE on catalog cards, grids and tables. Swedish ERP/Excel exports often
// abbreviate ("Ben." = Benämning) and put the article-number column
// ("Artikel") first, so the name pattern must cover the Swedish synonyms and
// the first-text-column fallback must skip SKU-ish columns — otherwise every
// card is titled "LMP-005".

export const NAME_PATTERNS =
  /^(name|namn|produktnamn|artikelnamn|product(\s*name)?|produkt|title|titel|item|ben\.?|ben[äa]mning|artikelben[äa]mning|beteckning)$/i;

// Header names that identify a SKU/article-number column — never a good
// product title, even as a last-resort fallback.
export const SKU_PATTERNS =
  /^(sku|art\.?\s*(nr|no)\.?|artikel|artikelnr\.?|artikelnummer|item\s*(no|nr|number)\.?|ean|gtin|id)$/i;

// A column reads as price when it is TYPED as price (import inference or a
// manual type pick) or when the header name says so. The name fallback keeps
// old untyped tables working; compounds like "Utpris"/"Inpris" match via the
// trailing-pris rule (same reasoning as inferColumnTypes: Swedish compounds
// have no word boundary before the stem).
const PRICE_NAME = /^(price|pris|cost|kostnad|retail|rek\.?\s*pris)$/i;
const PRICE_COMPOUND = /pris\b/i;
export function isPriceHeader(header) {
  if (!header) return false;
  if (header.type === 'price') return true;
  const name = (header.name || '').trim();
  return PRICE_NAME.test(name) || PRICE_COMPOUND.test(name);
}

// Fallback name pick: first candidate whose header isn't SKU-ish; if every
// text column looks like a code column, keep the old first-column behavior.
export function fallbackNameIndex(candidateIndexes, headers) {
  if (!candidateIndexes || candidateIndexes.length === 0) return null;
  const nonSku = candidateIndexes.find(
    (ci) => !SKU_PATTERNS.test((headers[ci]?.name || '').trim())
  );
  return nonSku ?? candidateIndexes[0];
}
