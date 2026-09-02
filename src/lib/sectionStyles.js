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
export const SECTION_STYLES = [
  { value: 'inline', labelKey: 'elInline' },
  { value: 'banner', labelKey: 'elBanner' },
  { value: 'editorial', labelKey: 'elEditorial' },
  { value: 'overlay', labelKey: 'elOverlay' },
  { value: 'full-page', labelKey: 'elFullPage' },
];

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
