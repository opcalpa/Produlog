// Handarbetsgrindens register — "en mall är ett sparat handarbete".
//
// Varje nyckel en inbyggd mall sätter hör till EN av tre klasser. Testet
// `tests/unit/templateParity.test.js` läser registret och faller på allt som
// inte är klassat, på värden utanför sin kontroll, och på nycklar som dör i
// `mapTemplateToDocumentStyles`.
//
// Bakgrund: `specs/mall-verktyg-paritet-2026-08-28.md`. Kortet: `tpl-parity-gate`.
// Regeln: CLAUDE.md SIL-regel 5 + `.claude/skills/mallparitet/SKILL.md`.
//
// 🔑 ENUM-LISTOR IMPORTERAS FRÅN KONTROLLEN där kontrollen exporterar dem
// (PAGE_LAYOUTS, DIVIDER_VARIANTS). Där alternativen bara finns som JSX står
// listan här MED fil:rad — och det är listans enda ursäkt för att existera.

import { PAGE_LAYOUTS } from '../lib/pageLayouts';
import { DIVIDER_VARIANTS, normalizeDividerVariant } from '../components/catalog/CoverDivider';
import { SPACING_RANGE, OPACITY_RANGE, TEXT_TRANSFORMS } from '../lib/inspectorTextStyle';
import { PRESET_TO_TREATMENT } from '../lib/coverTreatments';
import { SECTION_STYLES, SUB_SECTION_STYLES } from '../lib/sectionStyles';

// ── Klass 1: METADATA ────────────────────────────────────────────────────────
// Galleriets text och bild. Ingen kontroll SKA finnas; de renderas aldrig i
// katalogen. `paletteStrategy` är ett undantag som bekräftar regeln: den
// beskriver HUR en palett landar och visas skrivskyddat i Palette Library
// (PaletteLibrary.jsx:17), men författas aldrig för hand.
export const META_TEMPLATE_KEYS = ['id', 'name', 'description', 'coverLine', 'personality', 'styles'];
export const META_STYLE_KEYS = ['previewImage', 'paletteStrategy'];

// ── Klass 2: KONTROLLERADE ───────────────────────────────────────────────────
// `where` = yta · gest · fil:rad. `mapsTo` = documentStyles-nyckeln när mallen
// byter namn på vägen. `values` = tillåtna värden. `min`/`max` = reglagets
// intervall. `accepts` = validator när en enkel lista inte räcker.
const RATIO = ['1:1', '2:3', '3:4', '4:3', '16:9'];

export const CONTROLLED_STYLE_KEYS = {
  // Vänstermenyn DESIGN ▸ Brand
  fontFamily: { where: 'DESIGN ▸ Brand ▸ Body ▸ typsnittsväljare · DocumentStylePanel.jsx:57' },
  fontSize: { where: 'DESIGN ▸ Brand ▸ Body ▸ sifferfält · DocumentStylePanel.jsx:63', min: 6, max: 48 },
  headingFont: { where: 'DESIGN ▸ Brand ▸ Head ▸ typsnittsväljare · DocumentStylePanel.jsx:73', mapsTo: 'headerFontFamily' },
  headingSize: { where: 'DESIGN ▸ Brand ▸ Head ▸ sifferfält · DocumentStylePanel.jsx:74', mapsTo: 'headerFontSize', min: 6, max: 48 },

  // DESIGN ▸ Format
  catalogBgColor: { where: 'DESIGN ▸ Format ▸ Sidbakgrund · DocumentStylePanel.jsx:222' },

  // Klicka en produktsida ▸ Tabellfärger
  color: { where: 'Klicka sida ▸ Tabellfärger ▸ Body text · DocumentStylePanel.jsx:208', mapsTo: 'cellColor' },
  tableHeaderBg: { where: 'Klicka sida ▸ Tabellfärger ▸ Header bg · DocumentStylePanel.jsx:210', mapsTo: 'headerBg' },
  tableHeaderColor: { where: 'Klicka sida ▸ Tabellfärger ▸ Header text · DocumentStylePanel.jsx:209', mapsTo: 'headerColor' },
  tableBorderColor: { where: 'Klicka sida ▸ Tabellfärger ▸ Borders · DocumentStylePanel.jsx:212', mapsTo: 'borderColor' },
  tableBorderStyle: { where: 'Klicka sida ▸ Tabellfärger ▸ Border · DocumentStylePanel.jsx:215', values: ['cells', 'rows', 'none'] },

  // Klicka en produktsida ▸ Bilder
  imageBgMode: { where: 'Klicka sida ▸ Bilder ▸ Background · DocumentStylePanel.jsx:120', values: ['solid', 'transparent'] },
  imageShadow: { where: 'Klicka sida ▸ Bilder ▸ Shadow · DocumentStylePanel.jsx:123', values: ['none', 'soft', 'lift', 'glow'] },
  productImageBg: { where: 'Klicka sida ▸ Bilder ▸ Image bg · DocumentStylePanel.jsx:136' },
  productImageRatio: { where: 'Klicka sida ▸ Bilder ▸ Ratio · DocumentStylePanel.jsx:111', values: RATIO },
  heroFullBleed: { where: 'Klicka sida ▸ Bilder ▸ Full bleed · DocumentStylePanel.jsx:131', values: [true, false] },

  // Klicka en produktsida ▸ Spacing
  spacing: {
    where: 'Klicka sida ▸ Spacing ▸ Page margin · DocumentStylePanel.jsx:169',
    mapsTo: 'pageMargin',
    values: ['compact', 'normal', 'relaxed'],
  },
  rowGap: { where: 'Klicka sida ▸ Spacing ▸ Row gap · DocumentStylePanel.jsx:183', min: 0, max: 60 },
  columnGap: { where: 'Klicka sida ▸ Spacing ▸ Col gap · DocumentStylePanel.jsx:185', min: 0, max: 60 },
  sectionSpacing: { where: 'Klicka sida ▸ Spacing ▸ Section · DocumentStylePanel.jsx:205', min: 0, max: 60 },

  // Klicka en produktsida ▸ Layout
  layout: {
    where: 'Klicka sida ▸ Layout ▸ Table/Visual + Items per row + Label style · LayoutPanel.jsx:45,51,62',
    // Renderarna nås via layoutNormalize.pickRenderer: 1 per rad → editorial,
    // ≥2 + inline → cards, ≥2 + caps → grid, table → table.
    values: ['table', 'visual', 'cards', 'grid', 'editorial'],
  },
  cardsPerRow: { where: 'Klicka sida ▸ Layout ▸ Items per row · LayoutPanel.jsx:51', min: 1, max: 6 },
  cardDensity: { where: 'Klicka sida ▸ Layout ▸ Density · LayoutPanel.jsx:67', values: ['normal', 'minimal'] },
  featuredMode: {
    where: 'Klicka sida ▸ Layout ▸ Featured · LayoutPanel.jsx:96',
    values: ['none', 'first-in-category', 'every-nth'],
  },

  // Klicka en kategorirubrik (SectionBody)
  categoryHeaderStyle: {
    where: 'Klicka kategorirubrik ▸ Presentation ▸ Style · elementBodies.jsx',
    // 🔑 LISTAN ÄR IMPORTERAD, INTE AVSKRIVEN. Fram till 2026-09-02 stod de fem
    // värdena handskrivna här med ursäkten "alternativen finns bara som JSX".
    // Den ursäkten dog samma dag: alternativen bor nu i ett riktigt register
    // (lib/sectionStyles.js), som både panelen och miniatyrvakten läser. Att
    // låta kopian stå kvar hade betytt att nästa karaktär fäller grinden av fel
    // skäl — vilket den gjorde, direkt, när `rule` och `numbered` tillkom.
    // Filens egen regel högst upp säger just detta; nu följer den den.
    values: SECTION_STYLES.map((o) => o.value),
  },
  subCategoryHeaderStyle: {
    where: 'Klicka underkategorirubrik ▸ Presentation ▸ Style · elementBodies.jsx',
    values: SUB_SECTION_STYLES.map((o) => o.value),
  },
  // Egen ruta sedan `tpl-accent-swatch`. Kategorirubrikens Bg-fält skriver
  // fortfarande `groupHeaderBg` (som mappningen dessutom härleder ur
  // accentColor, catalogTemplates.js:857) — det är bandets färg, en annan sak
  // än accenten som värde.
  accentColor: { where: 'DESIGN ▸ Format ▸ Accent · DocumentStylePanel.jsx:231' },

  // Klicka en text ▸ scope "Alla …" (inspectorTextStyle.js GLOBAL_KEYS)
  nameFontFamily: { where: 'Klicka produktnamn ▸ Alla ▸ Family · inspectorTextStyle.js:36' },
  nameFontSize: { where: 'Klicka produktnamn ▸ Alla ▸ Size · elementBodies.jsx:813', min: 6, max: 72 },
  nameFontWeight: { where: 'Klicka produktnamn ▸ Alla ▸ Weight · inspectorTextStyle.js:36' },
  nameColor: { where: 'Klicka produktnamn ▸ Alla ▸ Color · inspectorTextStyle.js:36' },
  priceFontFamily: { where: 'Klicka pris ▸ Alla ▸ Family · inspectorTextStyle.js:37' },
  priceFontSize: { where: 'Klicka pris ▸ Alla ▸ Size · elementBodies.jsx:813', min: 6, max: 72 },
  priceFontWeight: { where: 'Klicka pris ▸ Alla ▸ Weight · inspectorTextStyle.js:37' },
  priceColor: { where: 'Klicka pris ▸ Alla ▸ Color · inspectorTextStyle.js:37' },
  descFontFamily: { where: 'Klicka beskrivning ▸ Alla ▸ Family · inspectorTextStyle.js:38' },
  descFontSize: { where: 'Klicka beskrivning ▸ Alla ▸ Size · elementBodies.jsx:813', min: 6, max: 72 },
  descFontWeight: { where: 'Klicka beskrivning ▸ Alla ▸ Weight · inspectorTextStyle.js:38' },
  descColor: { where: 'Klicka beskrivning ▸ Alla ▸ Color · inspectorTextStyle.js:38' },
  descFontStyle: { where: 'Klicka beskrivning ▸ Alla ▸ Kursiv · inspectorTextStyle.js:121', values: ['normal', 'italic'] },
  // Skiftläge · spärr · opacitet (`tpl-name-transform-control`). Intervallen
  // IMPORTERAS från kontrollen — samma regel som PAGE_LAYOUTS och
  // DIVIDER_VARIANTS: registret får aldrig skriva av ett tal som bor någon
  // annanstans, för då hinner de två glida isär.
  productNameTransform: { where: 'Klicka produktnamn ▸ Alla ▸ Skiftläge · elementBodies.jsx (TextBody)', values: TEXT_TRANSFORMS },
  productNameSpacing: { where: 'Klicka produktnamn ▸ Alla ▸ Tecken · elementBodies.jsx (TextBody)', ...SPACING_RANGE },
  priceLetterSpacing: { where: 'Klicka pris ▸ Alla ▸ Tecken · elementBodies.jsx (TextBody)', ...SPACING_RANGE },
  descOpacity: { where: 'Klicka beskrivning ▸ Alla ▸ Opacitet · elementBodies.jsx (TextBody)', ...OPACITY_RANGE },

  // Kortets delar (`tpl-card-anatomy-toggles`). Visas bara i rutnätsläget —
  // det är den enda renderare som läser dem (PreviewGrid.jsx:397,443).
  cardEyebrow: { where: 'Klicka ett kort ▸ Kortets delar ▸ Kicker · elementBodies.jsx (CardBody)', values: [true, false] },
  cardRule: { where: 'Klicka ett kort ▸ Kortets delar ▸ Linje under namnet · elementBodies.jsx (CardBody)', values: [true, false] },

  // Omslaget
  coverAccent: {
    where: 'Klicka avdelaren på omslaget ▸ Form · pageBodies.jsx:216',
    // Formväljaren skriver variant-id; äldre mallvärden ('rule', 'asterisk')
    // normaliseras av normalizeDividerVariant och renderas som en riktig form.
    accepts: (v) => DIVIDER_VARIANTS.some((d) => d.id === normalizeDividerVariant(v)),
  },
  coverLayout: {
    where: 'Klicka omslaget ▸ upplägg-miniatyrer · elementBodies.jsx:182 (per sida, kaskad sida → mall)',
    values: PAGE_LAYOUTS.front.options.map((o) => o.v),
  },
  coverScrim: { where: 'Klicka omslaget ▸ Dim · elementBodies.jsx:232 (per sida)', min: 0, max: 0.7 },
  // Ramen är per SIDA med mallen som fallback; toggeln visas bara på type-led,
  // som är den enda gren som ritar den (FrontCoverContent.jsx:258-259).
  coverFrame: { where: 'Klicka omslaget ▸ Ram · elementBodies.jsx (CoverBody, endast type-led)', values: [true, false] },
  // Placeringen är DOKUMENTBRED — Innehåll, Collection och baksidan läser
  // samma nyckel, och det står i klartext under kontrollen.
  coverAlign: { where: 'Klicka omslaget ▸ Placering · elementBodies.jsx (CoverBody)', values: ['left', 'center'] },
  // Katalogbrett värde via "All pages" i omslagets Color-popup. Sepia och Cool
  // finns bara per bild och göms därför i det läget.
  coverImageTreatment: {
    where: 'Klicka omslaget ▸ Color ▸ All pages · ImageColorControl.jsx',
    values: Object.values(PRESET_TO_TREATMENT),
  },
};

// Toppnivå-nycklar på mallobjektet (utanför `styles`).
export const CONTROLLED_TEMPLATE_KEYS = {
  cardFields: {
    where: 'Product info-kryssrutorna — mallen skriver dem vid uttryckligt mallbyte · lib/templateCardFields.js',
    mapsTo: null, // går till catalogSelectedColumns, inte documentStyles
  },
};

// ── Klass 3: KÄNDA LUCKOR ────────────────────────────────────────────────────
// Nyckeln renderas men ingen kontroll skriver den. Varje post MÅSTE peka på ett
// öppet backlog-kort; är kortet `done` faller testet med "ta bort ur registret".
// `values` = nyckeln HAR en kontroll, men just de här värdena når den inte.
//
// TOM sedan 2026-08-31: de tio luckorna spec §9 mätte upp är stängda av korten
// `tpl-name-transform-control`, `tpl-cover-archetypes-selectable`,
// `tpl-card-anatomy-toggles`, `tpl-accent-swatch` och `tpl-treatment-all-pages`.
// Att listan är tom är INTE ett skäl att ta bort den: nästa mall som sätter en
// nyckel utan kontroll ska landa här med sitt backlog-id, inte smygas in i
// CONTROLLED_STYLE_KEYS med en `where` som pekar på en kontroll som inte finns.
export const KNOWN_GAPS = {};

// Nyckeln HAR en kontroll, men bara en paketerad väg dit. Tom sedan
// `tpl-accent-swatch` gav accentfärgen en egen ruta.
export const PARTIAL_GAPS = {};
