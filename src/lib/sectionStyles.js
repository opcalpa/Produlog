// sectionStyles.js — registret över hur ett KAPITELBAND kan presenteras.
//
// Calle 2026-09-02: "options borde väl också vara visuella indikerande
// ikon-knappar likt Visual style options?" Orden "Editorial" och "Overlay"
// säger ingenting förrän man provat dem; en miniatyr säger det på en blick.
//
// 🔑 VARFÖR ETT REGISTER OCH INTE EN LISTA I PANELEN. LayoutThumb.jsx bär
// regeln redan: "REGISTRET ÄR SANNINGEN, INTE DEN HÄR FILEN", och
// tests/unit/layoutThumbs.test.js har en föräldralös-vakt som faller på en
// teckning ingen väljare visar. En hårdkodad options-array i elementBodies
// hade legat utanför båda vakterna — alltså exakt så ett nytt val tyst blir en
// tom ruta i väljaren.
//
// Värdena är OFÖRÄNDRADE (samma strängar `categoryHeaderStyle` /
// `subCategoryHeaderStyle` alltid haft, samma som CategoryHeader.jsx läser).
// Bara kontrollens FORM byts — Handarbetsgrinden är därför oberörd: varje
// nyckel har fortfarande en synlig kontroll, och varje värde ligger inom
// kontrollens alternativ.

/** Huvudkategorins fem presentationer. `labelKey` slås upp i i18n. */
// EN KARAKTÄR = ETT DOMINANT ELEMENT (Fable-domen 2026-09-02, specens §8).
// Fram till dess varierade behandlingarna bara i LUFT — padding, en titelskala
// på 1,15× och en fyllning — medan kompositionen var identisk: bild till
// vänster, titel, beskrivning under. Källorna dömer båda halvorna av det:
// den starkaste öppnaren binder sig vid ETT dominant element i stället för
// konkurrerande fokuspunkter, och hierarki ska vara "obviously larger … not
// marginally so" (1,15× är per definition marginellt).
//
// `imageless: true` betyder att karaktären ÄGER sin bildlöshet — den är inte en
// karaktär som råkar sakna bild. Panelen blockerar därför "Visa bild" där, med
// skäl synligt: en bild som smyger in återskapar exakt "alla bär allt"-felet,
// och en växel som ignoreras tyst är kryssrutan som ljög (2026-08-28).
export const SECTION_STYLES = [
  { value: 'inline', labelKey: 'elInline' },
  // Tomrummet som dominant. Nordic Grid-mallens DNA-kort BESTÄLLDE den här
  // redan och tvingades falla ned till 'inline' (catalogTemplates.js) — den
  // hade alltså en beställare före domen.
  { value: 'rule', labelKey: 'elRule', imageless: true },
  // Siffran som dominant. Numret är kapitlets plats i läsordningen, räknat i
  // CatalogPage där ordningen avgörs — inte ett fält i datan.
  { value: 'numbered', labelKey: 'elNumbered', imageless: true },
  { value: 'editorial', labelKey: 'elEditorial', imageless: true },
  { value: 'banner', labelKey: 'elBanner' },
  { value: 'overlay', labelKey: 'elOverlay' },
  { value: 'full-page', labelKey: 'elFullPage' },
];

// Banner är RENDERAR-BEROENDE och det är avsiktligt: i kort-läget är den en
// helbilds-hero med texten under (CategoryHeader:274), i tabell-läget en ren
// FÄRGYTA — en färgruta med en fotominiatyr i vore varken det ena eller det
// andra. Därför tar frågan emot vilken renderare som är aktiv i stället för att
// svara likadant överallt: annars hade växeln stått kvar och inte gjort något i
// tabellen, alltså precis den tysta lögnen resten av den här filen finns för.
const IMAGELESS_IN_TABLE = ['banner'];

/**
 * Äger karaktären sin bildlöshet? (Panelen blockerar "Visa bild" då.)
 * @param {string} value
 * @param {{ renderer?: 'table'|'cards' }} [opts]
 */
export function isImagelessSection(value, { renderer } = {}) {
  if (SECTION_STYLES.some((o) => o.value === value && o.imageless)) return true;
  return renderer === 'table' && IMAGELESS_IN_TABLE.includes(value);
}

// VILKA KARAKTÄRER MÅLAR BANDET (`groupHeaderBg`)? Renderar-beroende, precis som
// bildlösheten: kortens CategoryHeader fyller bandet i fyra av dem, tabellen bara
// i Banner. Övriga lägger titeln direkt på pappret, hur mörk BG:n än är satt.
// 🔑 Mätt 2026-11-03 (Calle, Aesop Clean): inspektorn visade BG #4a4a4a och Färg
// #ffffff under Regel, där ingen av dem når sidan — titeln ritades mörk av
// kontrastvakten. Samma lista styr nu både renderaren och om panelen visar BG.
// Underkategorins BG (`subGroupHeaderBg`) läses av ingen renderare alls.
const BAND_PAINTING = {
  cards: ['inline', 'editorial', 'overlay', 'full-page'],
  table: ['banner'],
};

/**
 * Målar karaktären ett band i `groupHeaderBg`? (Panelen visar BG bara då.)
 * @param {string} value
 * @param {{ renderer?: 'table'|'cards', isSub?: boolean }} [opts]
 */
export function sectionPaintsBand(value, { renderer, isSub } = {}) {
  if (isSub) return false;
  return BAND_PAINTING[renderer === 'table' ? 'table' : 'cards'].includes(value || 'inline');
}

// Underkategorin har BARA två verkliga behandlingar i renderaren
// (CategoryHeader.jsx:108-112: allt utom 'inline' faller till samma
// avdelar-gren). Att erbjuda fem hade varit en kontroll som ljuger — samma
// klass av fel som kryssrutan som ljög 2026-08-28.
export const SUB_SECTION_STYLES = [
  { value: 'inline', labelKey: 'elInlineRow' },
  { value: 'banner', labelKey: 's3Divider' },
];

/** Alla `section:<v>`-nycklar en teckning måste finnas för. */
export const SECTION_THUMB_VALUES = [
  ...SECTION_STYLES.map((o) => o.value),
  ...SUB_SECTION_STYLES.map((o) => `sub-${o.value}`),
];
