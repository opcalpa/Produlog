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
    showPrimaryImage: true, showSecondaryImage: true,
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
  };
}
