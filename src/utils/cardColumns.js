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

// Index of the table's SKU column, or -1. The ONE place that answers "which
// column is the SKU?" for the image-library join, the duplicate warning and the
// catalog's image fallback — the table once matched only 'sku'/'artikelnr' and
// the catalog matched SKU_PATTERNS, so an "Artikel" column joined images in the
// catalog but not in the table (kort `datatable-sku-canonical`).
export function skuColumnIndex(headers) {
  return (headers || []).findIndex((h) => SKU_PATTERNS.test(String(h?.name || '').trim()));
}

// A column reads as price when it is TYPED as price (import inference or a
// manual type pick) or when the header name says so. This is the SINGLE source
// every module imports (inference, cell rendering, commands, proactive nudges,
// add_product) so they can never disagree — when they did, a price silently
// vanished: an "Amount"/"Belopp"/"MSRP" column that inference didn't type
// (many empty cells) rendered as a price via formatCell but was invisible to
// add_product's isPriceHeader, so "…, 2995 kr" was dropped. The stem list is
// the UNION of every module's historical list; word-boundary (not anchored) so
// "Retail Price (SEK)" and empty-heavy columns match too. Swedish compounds
// (Utpris/Inpris/Rek. pris) match via the trailing-pris rule.
const PRICE_NAME_RE = /\b(price|cost|kostnad|retail|msrp|rrp|amount|sum|belopp)\b|pris\b/i;
export function isPriceName(name) {
  return PRICE_NAME_RE.test((name || '').trim());
}
// 🔑 BESKRIVNINGEN FÖRSVANN PÅ SVENSKA. Cards och Editorial letade var för sig
// efter kolumnnamn som innehåller "desc" — så "Beskrivning" (det namn VÅR EGEN
// butiks-/feed-import ger kolumnen) matchade aldrig, och svenska kataloger
// renderade aldrig någon beskrivning på korten. Calle läste det som platsbrist
// ("bilderna är så stora") — det var en strängjämförelse. Två renderare med var
// sin kopia = samma två-bilder-av-datat-klass som redan slagit fyra gånger.
// Härifrån finns EN regel; renderarna får inte ha egna.
const DESC_PATTERNS = /desc|beskriv|about|detail|produkttext|om produkten|brödtext|body/i;
export function isDescriptionHeader(header) {
  if (!header) return false;
  return DESC_PATTERNS.test(String(header.name || ''));
}
export function descriptionColumnIndex(headers) {
  return Array.isArray(headers) ? headers.findIndex((h) => isDescriptionHeader(h)) : -1;
}

export function isPriceHeader(header) {
  if (!header) return false;
  if (header.type === 'price') return true;
  return isPriceName(header.name);
}
export function priceColumnIndex(headers) {
  return Array.isArray(headers) ? headers.findIndex((h) => isPriceHeader(h)) : -1;
}

// Wholesale price detection (linesheet mode, fable-4) — additive on top of the
// price canon: a wholesale column IS a price column whose name also says so.
// Swedish B2B exports: Inpris/Inköpspris/Grossistpris; English: Wholesale/Trade.
const WHOLESALE_NAME_RE = /\b(wholesale|grossist(pris)?|inpris|ink[öo]pspris|trade|b2b)\b/i;
export function isWholesaleName(name) {
  return WHOLESALE_NAME_RE.test((name || '').trim());
}
export function isWholesaleHeader(header) {
  return isPriceHeader(header) && isWholesaleName(header?.name);
}
export function wholesalePriceColumnIndex(headers) {
  return Array.isArray(headers) ? headers.findIndex((h) => isWholesaleHeader(h)) : -1;
}

// Value-level wholesale swap: the index whose CELL VALUE should render in a
// given column's slot, honoring documentStyles.priceMode. In wholesale mode
// every RETAIL price slot reads the wholesale column's value instead — layout
// slots stay intact, so the price never renders twice or disappears
// (cowork R6b: a visual card showed retail big + wholesale small at once).
export function priceCellSourceIndex(ci, headers, priceMode) {
  if (priceMode !== 'wholesale') return ci;
  const h = headers?.[ci];
  if (!isPriceHeader(h) || isWholesaleName(h?.name)) return ci;
  const w = wholesalePriceColumnIndex(headers);
  return w >= 0 ? w : ci;
}

// The price column a catalog should RENDER given documentStyles.priceMode.
// 'wholesale' → the wholesale column when one exists (never a blank catalog
// when none does). Default/retail → first NON-wholesale price column, so a
// sheet with "Inpris" before "Utpris" doesn't leak purchase prices into a
// retail-facing catalog; falls back to the plain first-price pick.
export function renderPriceColumnIndex(headers, priceMode) {
  if (!Array.isArray(headers)) return -1;
  const wholesale = wholesalePriceColumnIndex(headers);
  if (priceMode === 'wholesale' && wholesale >= 0) return wholesale;
  const retail = headers.findIndex((h) => isPriceHeader(h) && !isWholesaleName(h?.name));
  return retail >= 0 ? retail : priceColumnIndex(headers);
}

// Category-header detection — same single-source reasoning as price. Union of
// inference's loose typing list and proactive's anchored nudge list.
const CATEGORY_NAME_RE = /\b(category|categories|kateg|grupp|group|section|sub)\b|kategori(er)?\b/i;
export function isCategoryName(name) {
  return CATEGORY_NAME_RE.test((name || '').trim());
}
export function isCategoryHeader(header) {
  if (!header) return false;
  if (header.type === 'category') return true;
  return isCategoryName(header.name);
}

// Placeholder-initial för bildlösa kort: namn-initial → artikelnummer-
// initial → neutral romb. Aldrig "?" — en namnlös produkt läste som
// "trasig, inte lyxig" på Luxury Noir-botten (Vanessa dödssynd 3 sista 10 %,
// cowork R7 fynd 2).
export function placeholderInitial(name, sku) {
  const n = String(name || '').trim();
  if (n) return n.charAt(0).toUpperCase();
  const m = String(sku || '').trim().match(/[0-9A-Za-zÅÄÖåäö]/);
  if (m) return m[0].toUpperCase();
  return '◇';
}

// The product NAME column for a header set — the SINGLE canonical pick shared
// by the catalog cards, the grid, the agent context and the table. Name pattern
// first (Swedish synonyms incl. "Produkt"/"Ben."), then the first text column
// that is neither a SKU/article-number nor a price column, then a code column,
// and only as a last resort anything text-ish. Never returns a SKU column when
// a real name exists — otherwise every card is titled "LYK-101" (cowork
// 2026-08-18 F7: CatalogPage had a local /name/i-only pick that missed
// "Produkt" and fell back to the first non-image column = SKU).
//
// The price exclusion is the same rule fallbackNameIndex already had, and it
// belongs here too: an UNTYPED price column ("Pris" on a sheet inference never
// typed) reads as a plain text column, so a name-less sheet titled every card
// "349". Found by the unit tests 2026-08-25 — the two sibling picks disagreed,
// which is the same two-images-of-the-data class that has hit four times. When
// codes are the only thing left, a SKU title is honest; a price title is not.
const isTextish = (h) => !h.type || h.type === 'text';
export function nameColumnIndex(headers) {
  if (!Array.isArray(headers)) return -1;
  let i = headers.findIndex((h) => NAME_PATTERNS.test((h.name || '').trim()));
  if (i < 0) {
    i = headers.findIndex((h) =>
      isTextish(h) && !SKU_PATTERNS.test((h.name || '').trim()) && !isPriceHeader(h));
  }
  if (i < 0) i = headers.findIndex((h) => isTextish(h) && !isPriceHeader(h));
  if (i < 0) i = headers.findIndex(isTextish);
  return i;
}

// Är kolumnen en av de FÅ som en katalog visar som standard vid första besöket?
//
// Regeln bodde tidigare som en handskriven namnlista i CatalogPage
// (['name','namn','product','size','storlek','price','pris','sku','artikelnr']).
// Den saknade `produktnamn` — en synonym NAME_PATTERNS täckt hela tiden — så en
// Google-feed (SKU · Produktnamn · Pris) fick namnkolumnen bortvald ur katalogen
// helt, och korten kunde bara titulera med SKU. Mätt på riktig data 2026-08-25.
//
// Att den bor HÄR är hela poängen: det var den fjärde parallella namnlistan i
// kodbasen, och varje sådan lista driver isär från de andra i tysthet.
// Storleks-synonymerna saknar egen kanon och listas därför fortfarande här.
const SIZE_NAMES = ['size', 'storlek'];
export function isKeyCatalogColumn(header) {
  const name = (header?.name || '').trim();
  if (!name) return false;
  if (NAME_PATTERNS.test(name) || SKU_PATTERNS.test(name)) return true;
  if (SIZE_NAMES.includes(name.toLowerCase())) return true;
  // Inköps-/grossistpris visas aldrig som standard — bara via linesheet-swappen.
  return isPriceHeader(header) && !isWholesaleName(name);
}

/**
 * Rensa bort NYCKELKOLUMNER SOM ÄNDÅ ÄR BRUS PÅ ETT KORT.
 *
 * 🔑 Mätt på goatlane.com 2026-09-03, en riktig Shopify-butik. Varje produktkort
 * såg ut så här:
 *
 *     Tour Edition Navy
 *     20069,125-36 · 195 USD
 *     156 USD
 *
 * Två fel, båda från att `isKeyCatalogColumn` säger ja till för mycket:
 *
 *  1. ARTIKELNUMRET stod som kortets mest framträdande sekundärtext. SKU är en
 *     nyckelkolumn av goda skäl (den identifierar när inget namn finns, och den
 *     är bildmatchningens join-nyckel) — men när det FINNS ett riktigt namn
 *     tillför koden ingenting till en läsare. Den är intern lagerdata i en
 *     lookbook.
 *  2. TVÅ PRISER utan förklaring. Butiken hade både `Pris` och `Ordinarie pris`
 *     (Shopifys compare-at), och båda renderades som jämbördiga värden. Det
 *     läser inte som en rea utan som en bugg — priset är det som stänger
 *     affären, och ett kort ska visa ETT.
 *
 * Regeln bor här och inte i CatalogPage av exakt samma skäl som
 * `isKeyCatalogColumn` gör det: det här är fjärde gången en kolumnregel frestas
 * att bli en lokal lista, och varje sådan lista driver isär i tysthet.
 *
 * Rensningen är ADDITIV i användarens riktning: kolumnerna finns kvar i
 * väljaren och i tabellen, de auto-väljs bara inte in i katalogen — samma
 * behandling grossistpriset redan har.
 *
 * @param {object[]} headers  hela header-listan
 * @param {number[]} indices  index som annars skulle renderas
 * @returns {number[]} samma lista, minus bruset
 */
export function pruneCardNoise(headers = [], indices = [], { minimal = false } = {}) {
  const has = (pred) => indices.some((i) => headers[i] && pred(headers[i]));
  const hasRealName = has((h) => NAME_PATTERNS.test((h.name || '').trim())
    && !SKU_PATTERNS.test((h.name || '').trim()));

  let seenPrice = false;
  return indices.filter((i) => {
    const h = headers[i];
    if (!h) return false;
    const name = (h.name || '').trim();
    // 1. SKU faller i LOOKBOOK-läget (cardDensity 'minimal'), och bara när ett
    //    riktigt namn bär identiteten.
    //
    //    Sömmen finns redan och är inte påhittad för det här: `minimal` ÄR
    //    lookbooken (Nordic Minimal, Editorial m.fl.), där förlagorna visar namn
    //    och pris och inget annat. `normal` är den tätare katalogen — och en
    //    grossist som beställer ur den BEHÖVER artikelnumret; att tysta det där
    //    hade varit att laga en fulhet genom att ta bort en funktion.
    //    Mätt: goatlane kör minimal (koden 20069,125-36 skavde), Maja kör normal.
    //    Utan namn är artikelnumret det enda som skiljer produkterna åt oavsett
    //    läge, och stannar då alltid.
    if (minimal && SKU_PATTERNS.test(name) && !NAME_PATTERNS.test(name) && hasRealName) return false;
    // 2. Första prisspalten vinner; resten (compare-at, ordinarie, listpris)
    //    auto-visas inte. Gäller ALLA lägen — två priser utan förklaring läser
    //    som en bugg oavsett täthet, aldrig som en rea.
    if (isPriceHeader(h)) {
      if (seenPrice) return false;
      seenPrice = true;
    }
    return true;
  });
}

// Fallback name pick: first candidate whose header isn't SKU-ish AND isn't a
// price column (a price fallback title rendered "349" as the product name on
// name-less sheets — cowork R6b). If every text column looks like a code or
// price column, keep the old first-column behavior.
export function fallbackNameIndex(candidateIndexes, headers) {
  if (!candidateIndexes || candidateIndexes.length === 0) return null;
  const good = candidateIndexes.find(
    (ci) => !SKU_PATTERNS.test((headers[ci]?.name || '').trim()) && !isPriceHeader(headers[ci])
  );
  // Aldrig priset som namn: renderaren ritar då samma pris två gånger, en gång
  // som namn och en gång som pris (Calle 2026-12-15, Namn och Artikel dolda,
  // "189 KR" två gånger). Hellre ett kort utan namn.
  return good ?? candidateIndexes.find((ci) => !isPriceHeader(headers[ci])) ?? null;
}

// ── Card FIELD ORDER — the single resolver (catalog-direct-manipulation) ────
//
// Three forms, in one place so the renderer, the Layout panel and Kaisa can
// never disagree about what "the order" means:
//
//   'smart' (default) — the designed reading order: name identifies, the
//                       description sells, the price closes.
//   'table'           — follow the data table's own column order.
//   [colId, colId…]   — an explicit user order, dragged directly on a card.
//
// The explicit form stores column IDs, not indexes: a column that is moved,
// hidden or renamed in the table must not silently reshuffle the cards. IDs
// that no longer exist are dropped; columns the user has since added are
// appended in table order, so a new column APPEARS instead of vanishing.
export function resolveCardFieldOrder(cardFieldOrder, ctx) {
  const { headers = [], textColumns = [], nameColIndex = null, descColIndex = null, priceColIndex = null } = ctx || {};

  if (Array.isArray(cardFieldOrder)) {
    const indexOfId = new Map(headers.map((h, i) => [h?.id, i]));
    const allowed = new Set(textColumns);
    const seen = new Set();
    const picked = [];
    cardFieldOrder.forEach((id) => {
      const ci = indexOfId.get(id);
      // Only columns that are actually rendered on the card, and only once.
      if (ci === undefined || !allowed.has(ci) || seen.has(ci)) return;
      seen.add(ci);
      picked.push(ci);
    });
    // Anything the saved order doesn't mention (added later, or hidden then
    // shown again) keeps its table position at the end — never dropped.
    textColumns.forEach((ci) => { if (!seen.has(ci)) picked.push(ci); });
    return picked;
  }

  if (cardFieldOrder === 'table') return [...textColumns];

  return [
    ...(nameColIndex !== null ? [nameColIndex] : []),
    ...(descColIndex !== null ? [descColIndex] : []),
    ...textColumns.filter((ci) => ci !== nameColIndex && ci !== descColIndex && ci !== priceColIndex),
    ...(priceColIndex !== null ? [priceColIndex] : []),
  ];
}

// ── `minimal` täthet: mallen formar, den FILTRERAR inte ────────────────────
//
// 🔑 DEN HÄR FUNKTIONEN VAR ETT FILTER, OCH DET VAR BUGGEN. Fram till
// 2026-08-27 returnerade den `[nameColIndex, priceColIndex]` och kastade allt
// annat användaren bockat i. Sex av elva mallar kör `cardDensity: 'minimal'`,
// så på majoriteten av biblioteket kunde man bocka i SKU, Material och
// Light source och se — namnet. Tyst, utan besked, och kryssrutepanelen visste
// ingenting om det (0 träffar på `cardDensity` i ColumnFilter).
//
// Regeln nu: **ibockat = renderat, alltid.** Mallen äger HUR ett fält ser ut,
// aldrig OM det finns. Skillnaden mot `normal` är typografisk, inte ett urval:
//
//   name   → egen rad, kortets rubrik
//   price  → egen rad, kortets avslut (Cowork R2 fynd 3: ett produktkort utan
//            pris läses som trasigt — priset får aldrig grindas bort)
//   övriga → EN sammanfogad meta-rad ("NB-201 · Brass · LED E27"), liten och
//            dämpad. Fyra fält kostar en rad, inte fyra — det är vad som gör
//            att full-bleed-mallarna (Luxury Noir, Editorial Red) överlever
//            att bära mer data ovanpå fotot.
//
// Meta-raden får sin plats där dess FÖRSTA fält låg i den upplösta ordningen,
// så ett drag som flyttar ett metafält före namnet flyttar hela raden dit.
//
// Ryggraden (namn + pris) renderas även när den upplösta ordningen inte
// innehåller den: `priceColIndex` kan peka på en retail-kolumn användaren
// aldrig valt (wholesale-bytet i renderaren), och den ska ändå synas. Det var
// vad den gamla fallbacken skyddade, och skyddet finns kvar.
//
// Båda renderarna (PreviewCards, PreviewGrid) läser samma lista, så de kan
// inte glida isär — det var därför resolvern bröts ut från början: greppet
// fanns bara i den ena grenen och såg trasigt ut i produktion.
export function resolveMinimalFieldSlots(resolvedIndexes, { nameColIndex, priceColIndex }) {
  const has = (ci) => ci !== null && ci !== undefined && ci >= 0;
  const isName = (ci) => has(nameColIndex) && ci === nameColIndex;
  const isPrice = (ci) => has(priceColIndex) && ci === priceColIndex;

  const order = [];
  const seen = new Set();
  for (const ci of resolvedIndexes || []) {
    if (seen.has(ci)) continue;
    seen.add(ci);
    order.push(ci);
  }

  const metaCis = order.filter((ci) => !isName(ci) && !isPrice(ci));
  const slots = [];
  let metaPlaced = false;
  for (const ci of order) {
    if (isName(ci)) slots.push({ kind: 'name', ci });
    else if (isPrice(ci)) slots.push({ kind: 'price', ci });
    else if (!metaPlaced) { metaPlaced = true; slots.push({ kind: 'meta', cis: metaCis }); }
  }

  if (has(nameColIndex) && !seen.has(nameColIndex)) slots.unshift({ kind: 'name', ci: nameColIndex });
  if (has(priceColIndex) && !seen.has(priceColIndex)) slots.push({ kind: 'price', ci: priceColIndex });
  return slots;
}

// Move one column to another position and return the explicit ID order to
// store. Takes the CURRENTLY RESOLVED order so a drag from the smart order
// produces exactly what the user sees, plus the one change they made — never
// a jump back to table order.
export function reorderCardFields(resolvedIndexes, headers, fromIndex, toIndex) {
  const ids = resolvedIndexes.map((ci) => headers[ci]?.id).filter((id) => id !== undefined);
  const from = resolvedIndexes.indexOf(fromIndex);
  const to = resolvedIndexes.indexOf(toIndex);
  if (from === -1 || to === -1 || from === to) return ids;
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
