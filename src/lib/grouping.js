// grouping.js — kapitelindelningen som DOKUMENTDATA, inte UI-state.
//
// BUGGEN DETTA LÖSER (mätt 2026-08-26, lokal dev/Nordbrenn): "Gruppera efter →
// Main" gav 2 kapitelrubriker; en omladdning gav 0. `groupBy` var `useState` i
// CatalogPage — ingen store, ingen moln-synk, ingen delningslänk. Och `?bare=1`
// (PDF-renderaren) monterar editorn FRÄSCH, så PDF:en kunde aldrig visa kapitel
// oavsett vad skärmen visade. Dirigentens `buildCatalogPlan` räknade dessutom ut
// en gruppering som ingenting applicerade ("Ingen (platt lista)"-fyndet).
//
// VAR DEN BOR: i `documentStyles.grouping`. Specen (`specs/kapitel-som-ankare`)
// föreslog ett eget store-fält, men mätningen av payload-vägarna vände det:
// specialPages/pageOrder/documentStyles/overrides är de FYRA nycklar som
// persist, loadCatalogState, delningslänken, moln-synken, gäst-claimet och
// agent-snapshoten alla bär. Ett femte fält hade krävt ändring i var och en av
// dem — och den som glömdes hade blivit exakt samma tysta tapp igen.
// documentStyles rider med gratis. Mall-läckage är inte en risk: SaveAsTemplate
// kopierar en allow-lista, och `grouping` står inte i den (kapitelindelning är
// katalogens data, inte mallens smak).
//
// NYCKELN ÄR ROLLEN, inte kolumnindex: index flyttar när användaren drar om
// kolumner, rollen (`category-1`) är den moderna sanningen (categoryColumns.js).
// Legacy-kataloger utan rolltaggar faller tillbaka på kolumnNAMNET — annars
// hade "gruppera på Category" tystnat för alla som aldrig taggat sina kolumner.
import { CATEGORY_ROLES } from './categoryLevels';
import { categoryColumnsOf } from './categoryColumns';

/** Hur en kolumn refereras i sparad data: roll först, namn som fallback. */
function keyOfHeader(header) {
  if (!header) return null;
  if (CATEGORY_ROLES.includes(header.role)) return { role: header.role };
  const name = String(header.name || '').trim();
  return name ? { name } : null;
}

/** Hitta kolumnindex för en sparad referens. Returnerar -1 när den är borta. */
function indexOfKey(key, headers = []) {
  if (!key) return -1;
  if (key.role) {
    const i = headers.findIndex((h) => h?.role === key.role);
    if (i >= 0) return i;
    // Rollen finns inte längre (kolumnen borttagen eller avtaggad) — försök
    // inte gissa en ersättare. Tyst omgruppering är värre än ingen gruppering.
    return -1;
  }
  if (key.name) {
    const lower = key.name.toLowerCase();
    return headers.findIndex((h) => String(h?.name || '').trim().toLowerCase() === lower);
  }
  return -1;
}

/**
 * Sparad `grouping` → den `groupBy` UI:t och renderaren redan talar
 * (kolumnINDEX). `undefined`/null = av, exakt som förr → nollregression för
 * varje befintlig katalog.
 */
export function groupingToGroupBy(grouping, headers = []) {
  const off = {
    enabled: false, columnIndex: null, secondaryColumnIndex: null,
    showPrimaryImage: true, showSecondaryImage: true, showDescription: true,
    showPrimaryHeader: true, showSecondaryHeader: true,
  };
  if (!grouping || !grouping.primary) return off;

  const primaryIndex = indexOfKey(grouping.primary, headers);
  if (primaryIndex < 0) return off;

  const secondaryIndex = grouping.secondary ? indexOfKey(grouping.secondary, headers) : -1;
  return {
    enabled: true,
    columnIndex: primaryIndex,
    secondaryColumnIndex: secondaryIndex >= 0 ? secondaryIndex : null,
    showPrimaryImage: grouping.showPrimaryImage !== false,
    showSecondaryImage: grouping.showSecondaryImage !== false,
    // Default PÅ: en katalog som redan visar sina kategoribeskrivningar får
    // inte tappa dem för att nyckeln tillkom (nollregression, samma regel som
    // bildflaggorna följer).
    showDescription: grouping.showDescription !== false,
    // "Dölj kapitelindelningen" (Calle 2026-11-03): rubriken per nivå. DÖLJA ≠
    // AVGRUPPERA — sorteringen i kapitel och innehållsförteckningen står kvar,
    // bara rubrikraden lämnar sidan. Default PÅ (nollregression).
    showPrimaryHeader: grouping.showPrimaryHeader !== false,
    showSecondaryHeader: grouping.showSecondaryHeader !== false,
  };
}

/**
 * `groupBy` (index, från panelen) → sparbar `grouping` (roll/namn).
 * Avstängd gruppering sparas som `null` — inte som ett objekt med enabled:false,
 * så "aldrig grupperat" och "avstängt" ser likadana ut i datan.
 */
export function groupByToGrouping(groupBy, headers = []) {
  if (!groupBy || !groupBy.enabled || groupBy.columnIndex == null) return null;
  const primary = keyOfHeader(headers[groupBy.columnIndex]);
  if (!primary) return null;
  const secondary = groupBy.secondaryColumnIndex != null
    ? keyOfHeader(headers[groupBy.secondaryColumnIndex])
    : null;
  return {
    primary,
    ...(secondary ? { secondary } : {}),
    showPrimaryImage: groupBy.showPrimaryImage !== false,
    showSecondaryImage: groupBy.showSecondaryImage !== false,
    showDescription: groupBy.showDescription !== false,
    showPrimaryHeader: groupBy.showPrimaryHeader !== false,
    showSecondaryHeader: groupBy.showSecondaryHeader !== false,
  };
}

// ── KAPITLENS ORDNING ───────────────────────────────────────────────────────
//
// Mätt 2026-09-01 (goatlane.com, 76 produkter): kapitlen sorterades med rå
// `localeCompare` på kategorivärdet. Två följder, båda fel:
//   1. **(Uncategorized) hamnade FÖRST** — tom sträng sorterar före allt.
//   2. **Sneakers hamnade SIST** — huvudprodukten (24 av 76 rader, och det
//      butiken själv leder med) föll i alfabetet efter Accessories, Gloves,
//      Hats, Headcovers och Polos.
//
// Radernas ordning i källan ÄR handlarens egen kuratering — Shopify visar den
// ordningen, och feeden bär den. Att sortera om den alfabetiskt är att kasta
// bort ett gratis-bevis om vad hon tycker är viktigast. Ingen tryckt katalog
// ordnar sina kapitel i bokstavsordning.
//
// MEN alfabetiskt är ibland ett riktigt val (ett register — Swiss Index-mallen
// bygger på det), så detta är en KONTROLL, inte en tyst omkastning:
// `documentStyles.chapterOrder` = 'source' | 'alpha'. Saknas nyckeln gäller
// 'alpha' — varje befintlig katalog renderar exakt som förut (nollregression).
// Dirigenten sätter 'source' på nya importer.
//
// Det kategorilösa kapitlet läggs SIST i BÅDA lägena. Det är ingen smakfråga:
// ett namnlöst kapitel först är alltid fel, och det var aldrig någons val.
//
// 'size' (mätt 2026-12-11, tre butiksimporter): Shopifys lista kommer i
// publiceringsordning, inte i handlarens. Tônns katalog öppnade därför med en ensam
// takskruv på en hel sida. Störst först = det butiken har mest av leder; vid lika
// gäller källans ordning. Importen väljer det, och det är ett val bland de andra.
export const CHAPTER_ORDERS = ['size', 'source', 'alpha'];

/**
 * Jämförare för kapitelordning.
 *
 * @param {object[]} rows    raderna i KÄLLANS ordning (före sortering)
 * @param {number}   colIdx  primär kategorikolumn
 * @param {number|null} subColIdx sekundär kategorikolumn
 * @param {string}   mode    'source' | 'alpha'
 */
export function chapterComparator(rows, colIdx, subColIdx, mode = 'alpha') {
  const val = (row, i) => String(row?.cells?.[i] ?? '').trim();
  // Första förekomst = handlarens ordning. Byggs EN gång, inte per jämförelse.
  const firstSeen = new Map();
  const size = new Map();
  const ordered = mode === 'source' || mode === 'size';
  if (ordered) {
    rows.forEach((row, i) => {
      if (row?._groupHeader) return;
      const v = val(row, colIdx);
      if (!firstSeen.has(v)) firstSeen.set(v, i);
      size.set(v, (size.get(v) || 0) + 1);
    });
  }
  // Störst först: rang = färre rader ger högre tal; källans ordning bryter lika.
  const n = rows.length + 1;
  // Tomt kapitel sist, alltid. Infinity gör det till en ren rangordning i
  // stället för ett specialfall inne i jämförelsen.
  const rank = (v) => {
    if (!v) return Infinity;
    if (mode === 'size') return (n - (size.get(v) || 0)) * n + (firstSeen.get(v) ?? n);
    return mode === 'source' ? (firstSeen.get(v) ?? Infinity) : 0;
  };
  return (a, b) => {
    const av = val(a, colIdx);
    const bv = val(b, colIdx);
    const ar = rank(av);
    const br = rank(bv);
    if (ar !== br) return ar - br;
    // Samma rang: i alfa-läget avgör bokstäverna, i källäget är de samma kapitel.
    const cmp1 = ordered ? 0 : av.localeCompare(bv);
    if (cmp1 !== 0 || subColIdx === null || subColIdx === undefined) return cmp1;
    const asv = val(a, subColIdx);
    const bsv = val(b, subColIdx);
    // Underkapitel utan namn sist inom sitt kapitel, av samma skäl.
    if (!asv !== !bsv) return asv ? -1 : 1;
    return asv.localeCompare(bsv);
  };
}

/**
 * Dirigentens default: gruppera på de kategorikolumner datan faktiskt har.
 * Används av `applyCatalogPlan` så planens löfte ("jag väljer gruppering från
 * din data") blir sant i katalogen och inte bara i sammanfattningstexten.
 * Returnerar null när ingen kategorikolumn finns — då ÄR "platt lista" ärligt.
 */
export function groupingFromHeaders(headers = []) {
  const cols = categoryColumnsOf(headers);
  if (!cols.length) return null;
  const primary = keyOfHeader(cols[0].header);
  if (!primary) return null;
  const secondary = cols[1] ? keyOfHeader(cols[1].header) : null;
  return {
    primary,
    ...(secondary ? { secondary } : {}),
    showPrimaryImage: true,
    showSecondaryImage: true,
    showDescription: true,
  };
}

/** Andelen produkter som måste stå i kapitel som fyller en rad (R0). */
export const CHAPTERS_CARRY_SHARE = 0.6;

/**
 * BÄR KAPITLEN SIG? (kort `chapters-thin-pack-rules`, R0)
 *
 * En färsk import grupperar bara när kapitlen bär det. Mätt 2026-11-05 på de
 * frusna butikerna (tests/fixtures/shell-stores, 4 per rad): asket 100 %,
 * eytys 92 %, goatlane 75 % av produkterna står i kapitel som fyller minst
 * en rad. toteme 17 % (11 kapitel på 24 produkter) gör det inte, och inte
 * heller Björk (7 kapitel på 14 produkter, alla tunna i prod).
 * 🔑 Prodprovet samma dag flyttade tröskeln 50 % → 60 %: Nordic Minimal har 3
 * per rad, och där når toteme 54 % (kapitel om 3–4 fyller raden). Med 50 %
 * behölls 11 kapitel, och 24 produkter blev 10 sidor. Vid 3 per rad: asket
 * 100, eytys 92, goatlane 88, Björk-roten (24 st) 71, toteme 54. Vid 4 per
 * rad: 100, 92, 75, 71, 17. 60 % skiljer dem i båda. Startgissningen i kortet
 * (median per kapitel) föll på eytys: median 1, men 22 av 24 produkter står
 * i två fylliga kapitel. Det är PRODUKTERNA som ska bäras, inte kapitlen.
 *
 * Uttryckt i RADER, inte px eller produkter (Calles villkor): "fyller en rad"
 * = minst `perRow` produkter, och perRow är den layout katalogen faktiskt har.
 * Tabell-layouten undantas: en produkt är redan en rad, rubriken redan tunn.
 *
 * @param {object[]} headers
 * @param {object[]} rows      `{ cells }`-rader
 * @param {object}  [opts]
 * @param {number}  [opts.perRow]   kort per rad i katalogens layout
 * @param {string}  [opts.layout]
 * @returns {{ carry: boolean, chapters: number, products: number, share: number }}
 */
export function chaptersCarry(headers = [], rows = [], { perRow = 4, layout = '' } = {}) {
  const col = categoryColumnsOf(headers)[0];
  const none = { carry: true, chapters: 0, products: 0, share: 1 };
  if (!col || layout === 'table') return none;
  const sizes = new Map();
  for (const row of rows) {
    const cells = Array.isArray(row) ? row : row?.cells;
    const key = String(cells?.[col.index] ?? '').trim();
    sizes.set(key, (sizes.get(key) || 0) + 1);
  }
  const products = rows.length;
  if (!products) return none;
  const n = Math.max(1, Number(perRow) || 1);
  let carried = 0;
  for (const size of sizes.values()) if (size >= n) carried += size;
  const share = carried / products;
  return { carry: share >= CHAPTERS_CARRY_SHARE, chapters: sizes.size, products, share };
}
