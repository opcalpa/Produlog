// productLinks.js — en delad katalog där varje produkt leder till sin sida i
// varumärkets egen butik (kort `share-product-links-to-shop`, 2026-11-04).
//
// Ingen kassa i katalogen: varje varumärke vi mött har en. Katalogen leder dit.
//
// Adressen finns redan i varje importerad katalog: kolumnen "Produktlänk"
// fylls av alla importvägar (Shopify, WooCommerce, JSON-LD, feed). Ingen ny
// kolumntyp: kolumnen känns igen på NAMNET + en giltig http-adress i cellen.
//
// Inga renderare rörs. Alla mallar bygger sina element-id som
// `row-<radens id>::…` (kort, namn, bild, cell), så delningsvyn fångar klicket
// med EN lyssnare och slår upp raden här.

const LINK_NAME_RE = /^(produktlänk|produktlank|product[\s_-]?link|product[\s_-]?url|link|länk|url)$/i;

/** Index för kolumnen som bär produktens egen adress, eller -1. */
export function productLinkColumnIndex(headers = []) {
  return (headers || []).findIndex((h) => LINK_NAME_RE.test(String(h?.name || '').trim()));
}

/** En cell → giltig http(s)-adress eller null. Aldrig javascript:, data: m.m. */
export function productHref(value) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!/^https?:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Radens id ur ett element-id (`row-<id>::card` → `<id>`), annars null. */
export function rowIdFromElementId(eid) {
  const m = /^row-(.+?)::/.exec(String(eid || ''));
  return m ? m[1] : null;
}

/**
 * Ska länken leda till butiken? Ägarens val vinner. Utan val: på, UTOM i
 * grossistläget, där en återförsäljare annars landar på konsumentpriset.
 */
export function shouldLinkProducts(documentStyles = {}) {
  const ds = documentStyles || {};
  if (typeof ds.shareLinkProducts === 'boolean') return ds.shareLinkProducts;
  return ds.priceMode !== 'wholesale';
}

/** Radens id → adress, för de rader som har en giltig produktlänk. */
export function buildProductLinkMap(headers = [], rows = []) {
  const map = new Map();
  const ci = productLinkColumnIndex(headers);
  if (ci < 0) return map;
  for (const row of rows || []) {
    if (!row || row._groupHeader || row.id == null) continue;
    const href = productHref(row.cells?.[ci]);
    if (href) map.set(String(row.id), href);
  }
  return map;
}

/** Vad statistiken sparar om klicket: host + sökväg, aldrig frågesträng. */
export function clickTarget(href) {
  try {
    const u = new URL(href);
    return `${u.host.replace(/^www\./, '')}${u.pathname}`.slice(0, 200);
  } catch {
    return '';
  }
}
