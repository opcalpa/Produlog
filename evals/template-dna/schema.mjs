// TEMPLATE DNA — grind 2 i template-fabriken (BACKLOG: template-factory-pipeline).
//
// VARFÖR: en mall är 55 varierande style-fält, men en Art Director tänker inte i
// 55 fält — hen tänker i ett tiotal dimensioner: vilket papper, vilket typsnittspar,
// hur dramatisk hierarkin är, hur luftigt det andas, hur bilderna behandlas, hur
// omslaget är komponerat. DNA:t är den översättningen: 55 fält → 11 KATEGORISKA
// axlar som går att jämföra mellan mallar.
//
// Kategoriska, inte kontinuerliga, är ett medvetet val. "Skiljer sig på 3 axlar"
// måste betyda något en människa känner igen ("mörkt papper vs vitt", "dramatisk
// hierarki vs platt"), inte "luminans 0.031 vs 0.028". Trösklarna nedan är satta
// så att de 7 befintliga mallarna hamnar i olika fack där de FAKTISKT ser olika ut.
//
// Rent + importerbart: inga sidoeffekter, ingen DOM, ingen I/O. extract.mjs och
// framtida kandidat-grindar importerar härifrån.

// — typsnittsklassning —
// Familjens KARAKTÄR, inte dess namn: det är paret (display-röst + brödröst) som
// gör en mall igenkännlig, och två mallar med olika serifer men samma parform
// (serif-display över geometrisk sans) läser som släktingar, inte som syskon.
// Täcker hela appens FONT_LIST (useGoogleFonts.js) + de familjer mallarna
// faktiskt använder. En okänd familj ska aldrig tyst bli "unknown" och göra
// typsnittspar-axeln blind — därför faller fallbacken tillbaka på formen på
// namnet, och lint-läget nedan listar allt som inte är explicit klassat.
const FONT_CLASS = {
  // sans (neutrala/humanistiska)
  'DM Sans': 'sans', 'Inter': 'sans', 'Open Sans': 'sans', 'Lato': 'sans',
  'Nunito': 'sans', 'Nunito Sans': 'sans', 'Work Sans': 'sans', 'Rubik': 'sans',
  'Cabin': 'sans', 'Mulish': 'sans', 'Figtree': 'sans', 'Albert Sans': 'sans',
  'Helvetica': 'sans', 'Arial': 'sans', 'Verdana': 'sans', 'Trebuchet MS': 'sans',
  'Karla': 'sans', 'Barlow': 'sans', 'Roboto': 'sans', 'Raleway': 'sans',
  // grotesk (schweizisk/industriell röst)
  'Space Grotesk': 'grotesk', 'Archivo': 'grotesk', 'Archivo Black': 'grotesk',
  'Sora': 'grotesk', 'Lexend': 'grotesk',
  // geometric
  'Jost': 'geometric', 'Outfit': 'geometric', 'Poppins': 'geometric',
  'Montserrat': 'geometric', 'Quicksand': 'geometric', 'Josefin Sans': 'geometric',
  'Plus Jakarta Sans': 'geometric',
  // serif-display (hög kontrast, för rubriker)
  'Playfair Display': 'serif-display', 'DM Serif Display': 'serif-display',
  'Cormorant': 'serif-display', 'Cormorant Garamond': 'serif-display',
  'Abril Fatface': 'serif-display', 'Fraunces': 'serif-display',
  // serif-text (läsbara brödserifer)
  'IBM Plex Serif': 'serif-text', 'Lora': 'serif-text', 'Georgia': 'serif-text',
  'Merriweather': 'serif-text', 'PT Serif': 'serif-text', 'Bitter': 'serif-text',
  'Libre Baskerville': 'serif-text', 'Crimson Text': 'serif-text',
  'EB Garamond': 'serif-text', 'Source Serif 4': 'serif-text',
  'Noto Serif': 'serif-text', 'Vollkorn': 'serif-text', 'Spectral': 'serif-text',
  'Times New Roman': 'serif-text',
  // condensed-display
  'Bebas Neue': 'condensed-display', 'Oswald': 'condensed-display',
  'Anton': 'condensed-display', 'Barlow Condensed': 'condensed-display',
  'Impact': 'condensed-display',
  // mono
  'Roboto Mono': 'mono', 'Source Code Pro': 'mono', 'Fira Code': 'mono',
  'JetBrains Mono': 'mono', 'IBM Plex Mono': 'mono', 'Space Mono': 'mono',
  'Courier New': 'mono',
};
export function fontClass(name) {
  if (FONT_CLASS[name]) return FONT_CLASS[name];
  if (!name) return 'unknown';
  // Formbaserad fallback så en oklassad familj ändå landar rätt fack.
  if (/mono|code/i.test(name)) return 'mono';
  if (/condensed|narrow/i.test(name)) return 'condensed-display';
  if (/display/i.test(name) && /serif/i.test(name)) return 'serif-display';
  if (/serif/i.test(name)) return 'serif-text';
  if (/sans|grotesk|grotesque/i.test(name)) return 'sans';
  return 'unknown';
}

/** Familjer i mall-biblioteket som saknar EXPLICIT klassning (blind-fläck-varning). */
export function unclassifiedFonts(templates) {
  const out = new Set();
  for (const t of templates) {
    for (const key of ['fontFamily', 'headingFont', 'nameFontFamily', 'priceFontFamily', 'descFontFamily']) {
      const f = t.styles?.[key];
      if (f && !FONT_CLASS[f]) out.add(f);
    }
  }
  return [...out];
}

// — färghjälp —
function hexToRgb(hex) {
  if (typeof hex !== 'string' || hex[0] !== '#' || hex.length < 7) return null;
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}
function luminance(hex) {
  const c = hexToRgb(hex);
  if (!c) return null;
  const chan = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(c.r) + 0.7152 * chan(c.g) + 0.0722 * chan(c.b);
}
// Kromatisk mättnad 0–1. Skiljer en färgstark accent (#e63b2e) från en
// neutral-som-råkar-vara-mörk accent (#1a1a1a) — helt olika designavsikter.
function chroma(hex) {
  const c = hexToRgb(hex);
  if (!c) return 0;
  const max = Math.max(c.r, c.g, c.b);
  const min = Math.min(c.r, c.g, c.b);
  return max === 0 ? 0 : (max - min) / max;
}
// Varm/kall/neutral papperston — "off-white" räcker inte, en varm sandton och en
// kall grå läser som olika världar även vid samma ljushet.
function temperature(hex) {
  const c = hexToRgb(hex);
  if (!c) return 'neutral';
  const warmth = (c.r - c.b) / 255;
  if (warmth > 0.035) return 'warm';
  if (warmth < -0.035) return 'cool';
  return 'neutral';
}

// — axeldefinitioner —
// Varje axel: id, human-label, och en pure extract(styles) → kategoriskt värde.
export const AXES = [
  {
    id: 'paper',
    domain: ['white', 'tinted-warm', 'tinted-cool', 'tinted-neutral', 'dark'],
    label: 'Papper',
    why: 'Det första ögat läser. Mörkt vs vitt vs varmtonat är den största enskilda skillnaden mellan två kataloger.',
    extract: (s) => {
      const bg = s.catalogBgColor || s.bgColor;
      const l = luminance(bg);
      if (l == null) return 'unknown';
      if (l < 0.15) return 'dark';
      if (l > 0.92) return 'white';
      return `tinted-${temperature(bg)}`;
    },
  },
  {
    id: 'typePairing',
    domain: ['serif-display+sans', 'serif-display+geometric', 'serif-text+sans', 'serif-text+grotesk', 'serif-text+geometric', 'condensed-display+sans', 'condensed-display+grotesk', 'sans+sans', 'grotesk+grotesk', 'geometric+geometric'],
    label: 'Typsnittspar',
    why: 'Parformen (display-röst över brödröst) är mallens röst.',
    extract: (s) => `${fontClass(s.headingFont)}+${fontClass(s.fontFamily)}`,
  },
  {
    id: 'typeHierarchy',
    domain: ['flat', 'moderate', 'strong', 'dramatic'],
    label: 'Hierarki',
    why: 'Skalhoppet mellan produktnamn och pris — platt läser som en lista, dramatiskt som en editorial.',
    extract: (s) => {
      const name = Number(s.nameFontSize) || 0;
      const price = Number(s.priceFontSize) || 0;
      if (!name || !price) return 'unknown';
      const ratio = name / price;
      if (ratio < 1.15) return 'flat';
      if (ratio < 1.5) return 'moderate';
      if (ratio < 1.9) return 'strong';
      return 'dramatic';
    },
  },
  {
    id: 'displayScale',
    domain: ['small', 'medium', 'large', 'oversized'],
    label: 'Displayskala',
    why: 'Hur stort rubriken tar plats — 14px teknisk vs 36px oversized är två olika temperament.',
    extract: (s) => {
      const h = Number(s.headingSize) || 0;
      if (h < 16) return 'small';
      if (h < 24) return 'medium';
      if (h < 32) return 'large';
      return 'oversized';
    },
  },
  {
    id: 'layout',
    domain: ['cards-2up', 'cards-3up', 'cards-4up', 'grid-2up', 'grid-3up', 'table', 'editorial'],
    label: 'Layout',
    why: 'Grundformen på produktsidan: kort, tabell, rutnät eller editorial.',
    extract: (s) => {
      const l = s.layout || 'cards';
      const n = s.cardsPerRow;
      return l === 'table' || l === 'editorial' ? l : `${l}-${n || '?'}up`;
    },
  },
  {
    id: 'density',
    domain: ['tight', 'normal', 'airy', 'expansive'],
    label: 'Täthet',
    why: 'Hur mycket luft sidan andas. Mäts på faktiska gap, inte på spacing-etiketten (den ljuger ibland).',
    extract: (s) => {
      const row = Number(s.rowGap) || 0;
      const col = Number(s.columnGap) || 0;
      const sec = Number(s.sectionSpacing) || 0;
      const score = (row + col) / 2 + sec / 2;
      if (score < 20) return 'tight';
      if (score < 34) return 'normal';
      if (score < 44) return 'airy';
      return 'expansive';
    },
  },
  {
    id: 'imageShape',
    domain: ['1:1', '3:4', '2:3', '4:3', '16:9', '3:4-fullbleed', '2:3-fullbleed'],
    label: 'Bildform',
    why: 'Kvadrat läser produktkatalog, porträtt läser mode/editorial, full-bleed läser magasin.',
    extract: (s) => {
      const r = s.productImageRatio || '3:4';
      return s.heroFullBleed ? `${r}-fullbleed` : r;
    },
  },
  {
    id: 'imageTreatment',
    domain: ['none/none', 'none/soft', 'none/lift', 'mono/none', 'mono/soft', 'mono/lift', 'warm-duotone/soft', 'warm-duotone/lift', 'cool-duotone/soft'],
    label: 'Bildbehandling',
    why: 'Mono/duotone/orörd + skugga — mallens fotografiska signatur.',
    extract: (s) => {
      const t = s.coverImageTreatment || 'none';
      const sh = s.imageShadow || 'none';
      return `${t}/${sh}`;
    },
  },
  {
    id: 'accentUse',
    domain: ['none', 'neutral', 'muted-warm', 'muted-cool', 'chromatic-warm', 'chromatic-cool'],
    label: 'Accentbruk',
    why: 'En färgstark accent är ett varumärkeslöfte; en accent som bara är mörk text är ett tyst val.',
    extract: (s) => {
      const a = s.accentColor;
      if (!a) return 'none';
      const c = chroma(a);
      if (c < 0.12) return 'neutral';
      if (c < 0.45) return `muted-${temperature(a)}`;
      return `chromatic-${temperature(a)}`;
    },
  },
  {
    id: 'coverArchetype',
    domain: ['type-led', 'band-bottom', 'center-low', 'panel', 'split-left', 'full-bleed', 'grid-index'],
    label: 'Omslagsarketyp',
    why: 'Omslagets komposition — den enskilt mest minnesvärda sidan.',
    extract: (s) => s.coverLayout || 'type-led',
  },
  {
    id: 'nameTreatment',
    domain: ['sentence', 'uppercase', 'uppercase-wide'],
    label: 'Namnbehandling',
    why: 'Versalt med spärr vs gemener — sätter tonen på varje produktkort.',
    extract: (s) => {
      const up = s.productNameTransform === 'uppercase';
      const track = Number(s.productNameSpacing) || 0;
      if (!up) return 'sentence';
      return track >= 8 ? 'uppercase-wide' : 'uppercase';
    },
  },
];

// — signaturdrag —
// Ett signaturdrag är ett strukturellt val som en mall äger ENSAM i biblioteket.
// Det är skillnaden mellan "ännu en beige mall" och "den med registreringsramen".
// Kandidater listas här; vilka som faktiskt ÄR signaturer avgörs mot biblioteket
// (ett drag två mallar delar är per definition ingen signatur).
export const SIGNATURE_TRAITS = [
  { id: 'coverFrame', label: 'registreringsram på omslaget', test: (s) => s.coverFrame === true },
  { id: 'cardEyebrow', label: 'numrerad överrad på korten', test: (s) => s.cardEyebrow === true },
  { id: 'cardRule', label: 'avdelare under produktnamnet', test: (s) => s.cardRule === true },
  { id: 'coverScrim', label: 'scrim över omslagsfotot', test: (s) => s.coverScrim != null },
  { id: 'featuredMode', label: 'utvald produkt per kategori', test: (s) => !!s.featuredMode },
  { id: 'solidImageBg', label: 'solid bildplatta', test: (s) => s.imageBgMode === 'solid' },
  { id: 'editorialLayout', label: 'editorial-layout', test: (s) => s.layout === 'editorial' },
  { id: 'cellBorders', label: 'fullt cellrutnät', test: (s) => s.tableBorderStyle === 'cells' },
  { id: 'darkPaper', label: 'mörkt papper', test: (s) => (luminance(s.catalogBgColor || s.bgColor) ?? 1) < 0.15 },
  { id: 'condensedDisplay', label: 'kondenserad display-typ', test: (s) => fontClass(s.headingFont) === 'condensed-display' },
  { id: 'duotone', label: 'duotone-bildbehandling', test: (s) => /duotone/.test(s.coverImageTreatment || '') },
  { id: 'italicSerifDesc', label: 'kursiv serif-beskrivning', test: (s) => s.descFontStyle === 'italic' && /serif/.test(fontClass(s.descFontFamily)) },
  { id: 'wideTracking', label: 'brett spärrat produktnamn', test: (s) => (Number(s.productNameSpacing) || 0) >= 8 },
  { id: 'centeredCover', label: 'centrerat omslag', test: (s) => s.coverAlign === 'center' },
  { id: 'taperedAccent', label: 'avsmalnande omslagsaccent', test: (s) => s.coverAccent === 'tapered' },
  { id: 'diamondAccent', label: 'romb-accent', test: (s) => s.coverAccent === 'diamond' },
  { id: 'dotAccent', label: 'punkt-accent', test: (s) => s.coverAccent === 'dot' },
];

// DNA för EN mall: {axelId: värde} + vilka signaturkandidater den bär.
export function dnaOf(template) {
  const s = template.styles || {};
  const axes = {};
  for (const axis of AXES) axes[axis.id] = axis.extract(s);
  const traits = SIGNATURE_TRAITS.filter((t) => {
    try { return t.test(s); } catch { return false; }
  }).map((t) => t.id);
  return { id: template.id, name: template.name, axes, traits };
}

// Antal axlar där två DNA:n skiljer sig — fabrikens distinkthetsmått.
export function axisDistance(a, b) {
  let n = 0;
  const differing = [];
  for (const axis of AXES) {
    if (a.axes[axis.id] !== b.axes[axis.id]) { n += 1; differing.push(axis.id); }
  }
  return { distance: n, differing };
}

// Vilka av en malls STRUKTURELLA drag som är unika i biblioteket.
export function uniqueTraits(dna, library) {
  return dna.traits.filter((t) => library.filter((o) => o.traits.includes(t)).length === 1);
}

// Axelvärden mallen är ENSAM om. Minst lika mycket signatur som ett strukturellt
// drag: "den enda med kallt papper" eller "den enda som är genomgående grotesk"
// är precis hur en formgivare pekar ut en mall i ett bibliotek.
export function uniqueAxisValues(dna, library) {
  return AXES.filter(
    (axis) => library.filter((o) => o.axes[axis.id] === dna.axes[axis.id]).length === 1
  ).map((axis) => ({ axis: axis.id, label: axis.label, value: dna.axes[axis.id] }));
}

// SIGNATUR = unika strukturella drag + unika axelvärden.
// Att bara räkna den handskrivna SIGNATURE_TRAITS-listan var för trubbigt: en ny
// mall kan bära ett äkta eget uttryck som listan aldrig förutsåg (upptäckt när
// grinden fällde "Swiss Index", vars register-omslag och genomgående grotesk
// INTE fanns bland de fördefinierade dragen). Härledda unika axelvärden fångar
// den klassen utan att listan måste hållas fullständig.
export function signatureOf(dna, library) {
  const traits = uniqueTraits(dna, library);
  const axes = uniqueAxisValues(dna, library);
  return { traits, axes, count: traits.length + axes.length };
}

// Fabrikens två regler (BACKLOG template-factory-pipeline, grind 2).
export const RULES = {
  minAxisDistance: 3,   // (a) minst 3 axlar från ALLA befintliga
  minSignature: 1,      // (b) minst ETT eget uttryck (unikt drag ELLER unikt axelvärde)
};

// — renderbarhet —
// Ett DNA-kort får inte lova något motorn inte kan leverera. Renderarna faller
// TYST tillbaka på default för okända värden (FrontCoverContent: okänt
// coverLayout → centrerat; PreviewGrid: okänd ratio → 3:4), så en kandidat kan
// se distinkt ut på papperet och sedan rendera som något helt annat. Listorna
// speglar vad koden faktiskt hanterar i dag.
export const RENDERABLE = {
  // FrontCoverContent.jsx: L-tabellen + de fyra strukturella varianterna.
  coverLayout: ['top-left', 'bottom-left', 'bottom-center', 'center-low', 'center',
    'frame', 'split-left', 'panel', 'band-bottom', 'type-led'],
  // PreviewGrid.jsx RATIO_MAP.
  productImageRatio: ['1:1', '2:3', '3:4', '4:3', '16:9'],
  // pickRenderer.
  layout: ['cards', 'grid', 'table', 'editorial'],
  // CoverDivider-varianterna.
  coverAccent: ['rule', 'double', 'dot', 'diamond', 'tapered'],
};

/**
 * Renderbarhet i två allvarlighetsgrader.
 * `fontList` = appens FONT_LIST (skickas in så schemat förblir I/O-fritt).
 *
 * errors   — motorn känner inte värdet och faller TYST tillbaka på default.
 *            Kortet skulle ljuga om vad mallen blir → fäller.
 * warnings — går att rendera, men med en känd baksida. En familj utanför
 *            FONT_LIST laddas visserligen on-demand (useGoogleFonts bygger
 *            css2-URL:en av vilken familj som helst, verifierat i nätverksloggen
 *            2026-08-23), men den går inte att VÄLJA i FontPicker och täcks inte
 *            av preloadAllFonts — så användaren kan inte byta tillbaka.
 */
export function renderabilityIssues(styles, fontList = null) {
  const errors = [];
  const warnings = [];
  for (const [key, allowed] of Object.entries(RENDERABLE)) {
    const v = styles[key];
    if (v != null && !allowed.includes(v)) {
      errors.push(`${key}="${v}" finns inte i renderaren (faller tyst tillbaka på default) — stöds: ${allowed.join(', ')}`);
    }
  }
  if (Array.isArray(fontList) && fontList.length) {
    // FONT_LIST-posterna är objekt ({name, value, isSystem}), inte strängar —
    // normalisera, annars blir varje familj falskt "saknas".
    const known = new Set(
      fontList.flatMap((f) => (typeof f === 'string' ? [f] : [f?.name, f?.value].filter(Boolean)))
    );
    for (const key of ['fontFamily', 'headingFont', 'nameFontFamily', 'priceFontFamily', 'descFontFamily']) {
      const f = styles[key];
      if (f && !known.has(f)) warnings.push(`${key}="${f}" saknas i FONT_LIST → går inte att välja i FontPicker`);
    }
    // Laddningsluckan är STÄNGD sedan 2026-08-25 (`fontsinuse-role-families`):
    // CatalogPage.fontsInUse samlar numera varje nyckel som slutar på
    // FontFamily (CatalogPage.jsx:101), så en roll-familj som skiljer sig från
    // brödtexten laddas. Regeln som fällde det låg kvar här och fällde
    // Monochrome Lookbook (priceFontFamily: IBM Plex Mono) 2026-08-26 — en
    // grind som mäter mot en motor som inte längre finns är värre än ingen
    // grind, för den ser ut att bevisa något. Kvar är bara FONT_LIST-varningen
    // ovan: en familj utanför listan laddas men går inte att välja tillbaka.
  }
  return { errors, warnings };
}
