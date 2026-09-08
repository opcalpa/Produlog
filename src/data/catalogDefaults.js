// Katalogens NOLLTILLSTÅND — rena data, noll store, noll nätverk.
//
// 🔑 VARFÖR DEN HÄR FILEN FINNS (kort `mcp-plan-to-snapshot`, 2026-09-03).
//
// De tre defaultarna bodde som modul-lokala konstanter inne i
// `useCatalogPageStore.js`. Det höll så länge det ENDA sättet att föda en
// katalog var att skriva till zustand i en webbläsare. Server-vägen (MCP, och
// senare Shopify-appen) måste komponera samma nolltillstånd UTAN store — och
// storen drar in `cloudStorage` → supabase, som varken hör hemma eller får
// köras i en edge-funktion som bara ska räkna.
//
// Alternativet hade varit att skriva av dem i serverkoden. Det är exakt den
// defektklass som redan kostat oss dyrt fyra gånger ("två bilder av samma
// data") och senast dagen före: `labelStyle` ärvdes från fel lager för att
// ingen ägde sanningen. Så: EN definition, två konsumenter, inga kopior.
//
// ⚠️ OCH JAG GICK NÄSTAN I DEN FÄLLAN SJÄLV. Första versionen av den här filen
// skrevs ur en PARTIELL läsning av storen och tappade tyst halva
// dokumentstilarna — `hideColumnHeaders`, `pageMargin: 24` och hela
// roll-typografin försvann (88 nycklar blev ~40). Bygget gick igenom och 738
// unit-tester var gröna; e2e fällde det först, på två kontroller i inspektorn.
// Blocken nedan är därför KLIPPTA ur den fungerande koden, inte återskrivna.
// Flytta aldrig defaults genom att skriva av dem.
//
// `defaultSpecialPages` och `defaultPageOrder` är FABRIKER: storen muterar dem
// under migreringen av äldre sparade kataloger, och en delad instans hade
// läckt mellan arbetsytor.

import { DEFAULT_COVER_EYEBROW } from '../lib/coverDefaults';
import { defaultCoverFields } from '../lib/coverObjects';
import { dispositionById } from './dispositions';

const baseDocumentStyles = {
  fontFamily: 'Arial',
  fontSize: 12,
  headerFontFamily: 'Arial',
  headerFontSize: 13,
  headerBold: true,
  headerBg: '#f3f4f6',
  headerColor: '#374151',
  cellColor: '#000000',
  borderColor: '#d1d5db',
  tableBorderStyle: 'cells', // 'cells' | 'rows' | 'none'
  groupHeaderBg: '#eef2ff',
  groupHeaderColor: '#3730a3',
  pageMargin: 24,
  catalogBgColor: '#ffffff', // global page background — per-page customBg overrides this
  productImageSize: 40,
  categoryImageSize: 32,
  // Hide "PRODUKTNAMN:", "PRIS (SEK):" prefixes from Cards/Grid/Editorial by default.
  // Users can re-enable in the column panel.
  hideColumnHeaders: true,
  // Table layout's <thead> is a SEPARATE decision — a table without column
  // titles is unreadable, so it defaults to visible. (Until 2026-08-23 the
  // table read hideColumnHeaders, i.e. the card-field-prefix flag, so every
  // table catalog silently shipped headerless against the intent stated
  // above. Own key = the two can no longer leak into each other.)
  tableHeaderHidden: false,
  categoryHeaderStyle: 'inline', // inline, banner, editorial, overlay, full-page
  productNameTransform: 'none', // none, uppercase, capitalize
  productNameSpacing: 0, // letter-spacing in em * 100 (e.g. 8 = 0.08em)
  // Per-role typography — null = inherit from global body/header defaults
  nameFontFamily: null,
  nameFontSize: null,
  nameFontWeight: '600',
  nameColor: null,
  priceFontFamily: null,
  priceFontSize: null,
  priceFontWeight: '400',
  priceColor: null,
  priceLetterSpacing: 0,
  descFontFamily: null,
  descFontSize: null,
  descFontWeight: '400',
  descFontStyle: 'italic', // italic, normal
  descColor: null,
  descOpacity: 80, // 0-100
  // productMeta — secondary cells (SKU, Category labels, etc). Independent
  // keys so meta-typography no longer rides on Price's settings.
  metaFontFamily: null,
  metaFontSize: null,
  metaFontWeight: '400',
  metaColor: null,
  metaLetterSpacing: 0,
  // Special-page semantic text roles — shared across ALL special pages
  // (Front / Collection / Brand / Back / TOC). Three universal roles instead
  // of one per page+slot, so a single "Description" style drives the brand
  // story, collection blurb and closing message at once. null = inherit from
  // the role base in lib/pageTextStyle.js (which itself cascades to
  // header*/body fonts). Resolved size = base × S/M/L scale + per-element px
  // override; see pageTextStyle().
  pageTitleFontFamily: null,
  pageTitleFontSize: null,
  pageTitleFontWeight: null,
  pageTitleColor: null,
  pageEyebrowFontFamily: null,
  pageEyebrowFontSize: null,
  pageEyebrowFontWeight: null,
  pageEyebrowColor: null,
  pageDescFontFamily: null,
  pageDescFontSize: null,
  pageDescFontWeight: null,
  pageDescColor: null,
  pageDescFontStyle: null, // italic | normal
  productImageRatio: '3:4', // 1:1, 3:4, 4:3, 16:9
  productImageFocalX: 50, // object-position x% (0=left, 100=right)
  productImageFocalY: 50, // object-position y% (0=top, 100=bottom)
  heroFullBleed: false,   // remove card padding/borders, image extends to edges
  cardDensity: 'normal', // normal, minimal
  featuredMode: 'none', // none, first-in-category, every-nth
  featuredNth: 5, // when featuredMode is every-nth
  layout: 'table',
  cardsPerRow: 3,
  rowGap: 12,     // vertical gap between rows/cards (px)
  columnGap: 12,  // horizontal gap between columns/cards (px)
  sectionSpacing: 16, // extra space before category headers (px)
  // Master header/footer
  headerLogoEnabled: false,
  // left | right — vilken sida av sidhuvudet loggan står på (den andra bär
  // texten). Var en död nyckel fram till 2026-09-03; kontrollen bor nu i
  // PageHeaderBody bredvid justeringen. 'center' fanns aldrig som beteende.
  headerLogoPosition: 'left',
  headerLayout: 'center', // center, left, right, space-between
  footerLayout: 'center',
  // Page numbers
  showPageNumbers: true,
  pageNumberPosition: 'bottom-center', // bottom-left, bottom-center, bottom-right
  pageNumberFormat: 'plain', // plain, dash, of-total (matches Inspector PageNumberBody)
  // Master elements (repeat on every data page)
  showHeader: false,
  headerContent: '', // text shown in header area
  headerHeight: 24,
  showFooter: false,
  footerContent: '',
  footerHeight: 24,
};

// Lookbook-formen läggs SIST så den vinner över tabell-arvet i basen (layout,
// cardsPerRow, rowGap, columnGap, sectionSpacing m.fl.). Egen sats och inte en
// spread inne i literalen: det senare gav `no-dupe-keys` på categoryHeaderStyle,
// och en dubblettnyckel som "råkar" fungera på nyckelordning är exakt den sorts
// tyst beroende som spricker vid nästa omflyttning.
// 🔑 FYRA PER RAD ÄR STARTLÄGET (Calle 2026-09-04). Dispositionen `lookbook`
// bär 3 — det talet är MÄTT för att lookbooken ska få två produktrader på
// sidan, och det står orört: väljer man Lookbook i uppläggsmenyn får man
// fortfarande 3. Här sätts bara det läge en NY katalog (nytt varumärke, katalog
// från scratch) startar i. Befintliga kataloger rörs aldrig: deras `cardsPerRow`
// ligger i `stored.documentStyles` och vinner över den här basen.
//
// `dispositionId` sätts explicit av samma skäl: `closestDispositionId` matchar
// på exakt signatur (layout|perRow|ratio|density|featured), så 4/rad hade gjort
// startläget omatchbart och lämnat uppläggsmenyn UTAN markering på varje ny
// katalog. Ett sparat id är den mekanism som redan finns för "det här upplägget,
// med en spak justerad".
export const defaultDocumentStyles = {
  ...baseDocumentStyles,
  ...(dispositionById('lookbook')?.form || {}),
  categoryHeaderStyle: 'overlay',
  cardsPerRow: 4,
  dispositionId: 'lookbook',
};

export const defaultSpecialPages = () => ({
  page_front: {
    id: 'page_front',
    type: 'front',
    label: 'Front Page',
    enabled: false,
    elements: [],
    coverFields: defaultCoverFields(),
    // Riktig text, inte en platshållare (se coverDefaults.js). Bara NYA
    // kataloger får den: befintliga sidor ligger sparade som de är, så inget
    // omslag ändrar sig bakom ryggen på någon. Titeln seedas separat
    // (`seedCoverText`) eftersom den behöver varumärkets namn.
    frontEyebrow: DEFAULT_COVER_EYEBROW,
  },
  page_toc: {
    id: 'page_toc',
    type: 'toc',
    label: 'Table of Contents',
    enabled: false,
    elements: [],
    tocAutoGenerated: true,
  },
  page_back: {
    id: 'page_back',
    type: 'back',
    label: 'Back Page',
    enabled: false,
    elements: [],
    coverFields: defaultCoverFields(),
  },
  page_brand: {
    id: 'page_brand',
    type: 'brand',
    label: 'Brand Introduction',
    enabled: false,
    elements: [],
  },
  page_season: {
    id: 'page_season',
    type: 'season',
    label: 'Collection',
    enabled: false,
    elements: [],
  },
});

export const defaultPageOrder = () => ([
  { id: 'page_front', type: 'special' },
  { id: 'page_toc', type: 'special' },
  { id: 'page_brand', type: 'special' },
  { id: 'page_season', type: 'special' },
  { id: '__data_pages__', type: 'data' },
  { id: 'page_back', type: 'special' },
]);
