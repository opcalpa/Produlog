// dragTypes.js — vem äger ett pågående drag?
//
// PROBLEMET (mätt 2026-08-26, Calles förutsägelse): tolknings-overlayen
// (`BrandIngestOverlay`) lyssnar på `drop` för HELA fönstret, så att man kan
// släppa en CSV, en mapp eller en butiks-URL var som helst i appen. Den avgör
// "är det här något att tolka?" på dataTransfer-typerna, och räknade
// `text/plain` som nyttolast.
//
// Men ett INTERNT drag sätter också text/plain: `useFieldDrag` gör det för att
// Firefox vägrar starta ett drag helt utan textnyttolast. Följden var att ett
// försök att FLYTTA ett fält i katalogen tände "släpp för att tolka"-läget, och
// att ett släpp som missade fältet gav ett import-fel — appen trodde att
// användaren importerade en länk när hon möblerade om ett kort.
//
// REGELN: varje internt drag (flytta fält, sortera sidor, dra en bild ur
// biblioteket) märker sig med en privat MIME-typ. Tolkningen håller sig utanför
// allt som bär märket. Yttre släpp — filer, mappar, länkar — saknar det per
// definition, för en annan app kan inte sätta våra typer.
//
// Lägger du till ett nytt internt drag: sätt märket FÖRST i onDragStart.

/** Märket ett internt drag bär. Tolkningen ignorerar allt som har den. */
export const INTERNAL_DRAG_TYPE = 'application/x-produlog-internal';

/** Bildbibliotekets egen nyttolast — redan privat, listad här för överblick. */
export const CATALOG_ASSET_TYPE = 'application/x-catalog-asset';

// Typer som faktiskt bär något vi kan tolka. `text/plain` står med för att en
// länk som dras från adressfältet i vissa lägen bara ger den — därför räcker
// det inte att lita på listan ensam, märket ovan måste kontrolleras först.
const INGESTABLE_TYPES = ['Files', 'text/uri-list', 'text/plain'];

/**
 * Bär detta drag något tolkningen ska reagera på?
 *
 * TVÅ SPÄRRAR, i ordning:
 *
 * 1. `internalDragActive` — draget BÖRJADE inne i appen. Detta är den breda
 *    spärren och den som faktiskt räcker: ett släpp utifrån (en fil från
 *    Finder, en länk från adressfältet, en mapp) har ALDRIG föregåtts av ett
 *    `dragstart` i vårt eget dokument. Allt som har det är per definition
 *    användarens egen möblering.
 *
 *    🔑 Den här spärren tillkom 2026-08-26 efter att Calle rapporterade att
 *    sidan fortfarande blurrades med "släpp för att tolka" mitt i ett drag i
 *    katalogen — på LIVE. Märket i punkt 2 räckte inte, för han drog i
 *    TEXTEN, inte i greppet: webbläsaren startar då ett eget text-drag som
 *    bär `text/plain` och som ingen av våra handlers hade satt något märke på.
 *    Lärdomen: att märka de drag VI startar täcker bara de drag vi kommer på
 *    att märka. Att fråga "började det här hos oss?" täcker alla.
 *
 * 2. Vårt eget märke — kvar som andra försvarslinje och som dokumentation av
 *    avsikten hos de drag vi själva startar.
 */
export function isIngestableDrag(dataTransfer, { internalDragActive = false } = {}) {
  if (internalDragActive) return false;
  const types = dataTransfer?.types;
  if (!types) return false;
  const list = Array.from(types);
  if (list.includes(INTERNAL_DRAG_TYPE) || list.includes(CATALOG_ASSET_TYPE)) return false;
  return list.some((t) => INGESTABLE_TYPES.includes(t));
}
