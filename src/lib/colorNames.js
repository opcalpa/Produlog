// colorNames.js — färglexikon för färgvarianter (kort `color-variants-display`).
//
// VARFÖR: `ColorChips` skickade cellvärdet rakt in i `backgroundColor`. Mätt i
// Chrome 2026-08-26 med `CSS.supports('color', …)`: navy/beige/olive/ivory är
// giltiga CSS-färger — men **sand, oat, charcoal, sage, terracotta, moss, rust,
// camel, bone, ecru, graphite, stone, forest, cream är det INTE**. Ett
// modevarumärke som skriver "Sand, Ecru, Charcoal" fick tre tomma ringar och
// drog slutsatsen att funktionen var trasig. Nordbrenn-seeden dolde felet genom
// att skriva hex (`#c4814f`) — riktiga varumärken skriver aldrig hex.
//
// TVÅ HÅRDA REGLER:
// 1. **Datat skrivs aldrig om.** Cellen förblir "Sand". Lexikonet är en
//    RENDERINGS-uppslagning, inte en normalisering. Byter användaren språk
//    eller exporterar sin CSV är det hennes ord som ligger där.
// 2. **Ärlig reserv.** Kan namnet inte lösas visas NAMNET, aldrig en tom
//    cirkel. En tom cirkel påstår "det finns en färg här och den är osynlig";
//    texten "Sand" påstår bara det vi faktiskt vet.
//
// Ren modul utan DOM — `CSS.supports` finns inte i Node, och lexikonet måste
// gå att pröva i testsviten (och köra i PDF-renderaren).

/**
 * Normalisera ett färgord till uppslagsnyckel: gemener, utan diakriter, utan
 * mellanrum/bindestreck. Gör att "Mossgrön", "mossgron" och "moss-grön" alla
 * hittar samma post — och att en CSV från ett system som tappat å/ä/ö ändå
 * fungerar.
 */
export function normalizeColorToken(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s._/\\-]+/g, '');
}

// Kuraterat lexikon: svenska + engelska mode- och inredningsfärger som faktiskt
// står i produktdata. Tonerna är dämpade med flit — en katalogprick ska ligga
// nära tyget, inte nära en webbfärg. Nycklarna är FÖR-normaliserade.
//
// Utökas fritt: en post kostar en rad och gör en tom cirkel till en riktig färg.
const LEXICON = {
  // --- Vitt / benvitt / gräddvitt ---
  vit: '#ffffff', white: '#ffffff',
  offwhite: '#f4f1ea', brutenvit: '#f4f1ea', gammelvit: '#f2ede3',
  benvit: '#eae3d6', bone: '#e6ded0', ben: '#e6ded0',
  elfenben: '#f0e6d2', ivory: '#f0e6d2',
  ecru: '#d9cfbc',
  gradvit: '#f5ecd9', cream: '#f5ecd9', creme: '#f5ecd9', gradde: '#f5ecd9',
  parlemor: '#efe9e1', pearl: '#efe9e1', parlvit: '#efe9e1',
  snovit: '#fbfbf9', snow: '#fbfbf9',
  krita: '#eeeae2', chalk: '#eeeae2',
  ull: '#e3dccd', wool: '#e3dccd', natur: '#ded3bd', natural: '#ded3bd',
  linne: '#e0d8c5', linen: '#e0d8c5',

  // --- Sand / beige / kamel / taupe ---
  sand: '#d8c3a0', sandbeige: '#d8c3a0',
  oat: '#ddd0b8', havre: '#ddd0b8', oatmeal: '#ddd0b8',
  beige: '#d5c4a8',
  greige: '#c2b8a8',
  taupe: '#a89a8c',
  khaki: '#b3a375',
  camel: '#c19a6b', kamel: '#c19a6b',
  cognac: '#9a5b2c',
  karamell: '#a86a3d', caramel: '#a86a3d',
  honung: '#c08a3e', honey: '#c08a3e',
  latte: '#c4ab8e',
  nougat: '#c8a17d',
  vete: '#cfb997', wheat: '#cfb997',
  sten: '#b8b2a7', stone: '#b8b2a7',
  pebble: '#b5aea3', kiselsten: '#b5aea3',
  lera: '#a9765c', clay: '#a9765c',
  ler: '#a9765c',

  // --- Brunt ---
  brun: '#6f4e37', brown: '#6f4e37',
  ljusbrun: '#a1734f', lightbrown: '#a1734f',
  morkbrun: '#43301f', darkbrown: '#43301f',
  choklad: '#4a2c20', chocolate: '#4a2c20',
  espresso: '#37251b',
  kaffe: '#4b3621', coffee: '#4b3621',
  mocka: '#6b5142', mocha: '#6b5142',
  mullvad: '#5d5148', mole: '#5d5148',
  tobak: '#7a5c3e', tobacco: '#7a5c3e',
  kastanj: '#6c3b2a', chestnut: '#6c3b2a',
  mahogny: '#69382c', mahogany: '#69382c',
  valnot: '#5c4433', walnut: '#5c4433',
  ek: '#b08a5f', oak: '#b08a5f',
  konjak: '#9a5b2c',

  // --- Grått / svart / metaller ---
  gra: '#8a8a8a', gray: '#8a8a8a', grey: '#8a8a8a',
  ljusgra: '#c9c9c7', lightgray: '#c9c9c7', lightgrey: '#c9c9c7',
  morkgra: '#4a4a4a', darkgray: '#4a4a4a', darkgrey: '#4a4a4a',
  varmgra: '#a39d95', warmgray: '#a39d95', warmgrey: '#a39d95',
  silvergra: '#b6b8b5',
  charcoal: '#36393b', koks: '#36393b',
  antracit: '#31363a', anthracite: '#31363a',
  grafit: '#3b3f42', graphite: '#3b3f42',
  skiffer: '#4e565c', slate: '#4e565c',
  cement: '#9d9c98', concrete: '#9d9c98', betong: '#9d9c98',
  aska: '#b0aca4', ash: '#b0aca4',
  svart: '#111111', black: '#111111',
  bleck: '#1c1c1c', ink: '#1c1c1c',
  onyx: '#1b1b1d',
  kol: '#2a2a2a', coal: '#2a2a2a',
  silver: '#c0c0c0',
  guld: '#c9a227', gold: '#c9a227',
  massing: '#b5a642', brass: '#b5a642',
  koppar: '#b87333', copper: '#b87333',
  brons: '#8c7853', bronze: '#8c7853',
  tenn: '#8e8b84', pewter: '#8e8b84',
  nickel: '#a5a9a8',
  platina: '#d5d3cb', platinum: '#d5d3cb',
  stal: '#8b959c', steel: '#8b959c',

  // --- Grönt ---
  gron: '#3f6b4a', green: '#3f6b4a',
  ljusgron: '#8fb996', lightgreen: '#8fb996',
  morkgron: '#25412f', darkgreen: '#25412f',
  olivgron: '#6b6b3a', oliv: '#6b6b3a', olive: '#6b6b3a',
  mossgron: '#5a6b4a', moss: '#5a6b4a', mossa: '#5a6b4a',
  salvia: '#9aab8e', sage: '#9aab8e', salviagron: '#9aab8e',
  eukalyptus: '#7d9a8b', eucalyptus: '#7d9a8b',
  tallgron: '#2f4f39', pine: '#2f4f39', tall: '#2f4f39',
  skogsgron: '#22402c', forest: '#22402c', forestgreen: '#22402c',
  jaktgron: '#33523c', hunter: '#33523c',
  flaskgron: '#0f5132', bottlegreen: '#0f5132',
  smaragd: '#2e7d5b', emerald: '#2e7d5b',
  jade: '#4d8c72',
  mynta: '#a8d5ba', mint: '#a8d5ba', myntgron: '#a8d5ba',
  pistage: '#b8c98a', pistachio: '#b8c98a',
  lime: '#a3b846',
  armygron: '#4b5320', army: '#4b5320', militargron: '#4b5320',
  sjogron: '#7fb3a3', seafoam: '#7fb3a3',
  teal: '#2c6e6b',
  petrol: '#1f5560',

  // --- Blått ---
  bla: '#3a5a8c', blue: '#3a5a8c',
  ljusbla: '#a8c4dd', lightblue: '#a8c4dd',
  morkbla: '#1d2c4a', darkblue: '#1d2c4a',
  marinbla: '#1b2a44', marin: '#1b2a44', navy: '#1b2a44',
  midnattsbla: '#141d33', midnight: '#141d33',
  kungsbla: '#2b4c9b', royal: '#2b4c9b', royalblue: '#2b4c9b',
  koboltbla: '#1f4fa3', kobolt: '#1f4fa3', cobalt: '#1f4fa3',
  denim: '#40587a', jeansbla: '#40587a',
  indigo: '#33456b',
  himmelsbla: '#9dc3de', sky: '#9dc3de', skyblue: '#9dc3de',
  pudderbla: '#c2d4e0', powderblue: '#c2d4e0', puderbla: '#c2d4e0',
  isbla: '#d3e3ea', iceblue: '#d3e3ea',
  dimbla: '#aebcc7', mist: '#aebcc7',
  turkos: '#3fa9a3', turquoise: '#3fa9a3',
  akvamarin: '#6fbfb4', aquamarine: '#6fbfb4', aqua: '#6fbfb4',
  azur: '#2f7fbf', azure: '#2f7fbf', azurbla: '#2f7fbf',
  stalbla: '#5a7a92', steelblue: '#5a7a92',
  blaklint: '#6f8fc4', cornflower: '#6f8fc4',

  // --- Rött / rosa ---
  rod: '#a32c26', red: '#a32c26',
  morkrod: '#6e1f1c', darkred: '#6e1f1c',
  vinrod: '#5c1f2b', burgundy: '#5c1f2b', bordeaux: '#5c1f2b',
  rubinrod: '#8b1a32', ruby: '#8b1a32',
  korsbar: '#8d2439', cherry: '#8d2439',
  scharlakan: '#b5271f', scarlet: '#b5271f',
  tegelrod: '#9c4a35', brick: '#9c4a35', tegel: '#9c4a35',
  terrakotta: '#b4654a', terracotta: '#b4654a',
  rost: '#8f4b28', rust: '#8f4b28',
  ember: '#a8502e', glod: '#a8502e',
  korall: '#e08a72', coral: '#e08a72',
  laxrosa: '#e3a08b', salmon: '#e3a08b', lax: '#e3a08b',
  rosa: '#dda0b0', pink: '#dda0b0',
  puderrosa: '#e6c8c4', blush: '#e6c8c4', pudderrosa: '#e6c8c4',
  dammrosa: '#c99aa0', dustyrose: '#c99aa0',
  gammelrosa: '#c08f96',
  fuchsia: '#c2418c', fuksia: '#c2418c',
  magenta: '#b5307f',
  cerise: '#c62368',
  hallon: '#9e2b52', raspberry: '#9e2b52',
  tomat: '#c34a34', tomato: '#c34a34',
  chili: '#a52f22',

  // --- Gult / orange ---
  gul: '#d4b038', yellow: '#d4b038',
  ljusgul: '#e8d78c', lightyellow: '#e8d78c',
  senap: '#b8860b', mustard: '#b8860b', senapsgul: '#b8860b',
  ockra: '#c08a2e', ochre: '#c08a2e', ocker: '#c08a2e',
  saffran: '#d9a13b', saffron: '#d9a13b',
  barnsten: '#c68b28', amber: '#c68b28',
  citron: '#e2d05a', lemon: '#e2d05a', citrongul: '#e2d05a',
  solgul: '#e6c034',
  smor: '#e8d9a0', butter: '#e8d9a0',
  orange: '#cc7326',
  apelsin: '#d2782a',
  aprikos: '#e0a276', apricot: '#e0a276',
  persika: '#e8b795', peach: '#e8b795',
  mandarin: '#d97b30',
  pumpa: '#c26b23', pumpkin: '#c26b23',
  brandorange: '#a85526', burntorange: '#a85526',

  // --- Lila / violett ---
  lila: '#6b4c8a', purple: '#6b4c8a',
  violett: '#6d4f9c', violet: '#6d4f9c',
  lavendel: '#b3a5c9', lavender: '#b3a5c9',
  syren: '#c2aacd', lilac: '#c2aacd',
  plommon: '#5c3a52', plum: '#5c3a52',
  aubergine: '#4a2b3d',
  malva: '#a67f92', mauve: '#a67f92',
  orkide: '#a878ad', orchid: '#a878ad',
  ametist: '#7a5c9e', amethyst: '#7a5c9e',
  vinlila: '#553351',
};

// Kvalificerare som får strippas när ordet inte hittas rakt av: "Sand melange"
// löses som sand, "Ljus beige" som en ljusare beige. Listan är kort med flit —
// varje post är ett ord som bevisligen INTE ändrar grundkulören.
const MODIFIERS = {
  // neutrala: påverkar inte kulören
  plain: ['melange', 'mele', 'meliert', 'heather', 'marl', 'solid', 'uni',
    'matt', 'blank', 'glossy', 'metallic', 'metallise', 'washed', 'tvattad',
    'color', 'colour', 'farg', 'fargad'],
  lighter: ['ljus', 'light', 'pale', 'blek', 'pastell', 'pastel', 'soft'],
  darker: ['mork', 'dark', 'deep', 'djup'],
};

/** Klampa och konvertera en hex till {r,g,b}. */
function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/**
 * Flytta en färg mot vitt (amount > 0) eller svart (amount < 0). Deterministisk
 * och identisk i PDF-renderaren — ingen mätning, ingen slump.
 */
export function shade(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const t = amount > 0 ? 255 : 0;
  const p = Math.abs(amount);
  return rgbToHex({ r: r + (t - r) * p, g: g + (t - g) * p, b: b + (t - b) * p });
}

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const FUNC_RE = /^(rgb|rgba|hsl|hsla)\(\s*[-\d.,%\s/]+\)$/i;

/**
 * Lös ETT färgord till en ritbar swatch.
 *
 * @returns {{ hex: string|null, label: string, source: 'hex'|'lexicon'|'none' }}
 *   `hex: null` betyder "kunde inte lösas" — kallaren MÅSTE då visa `label`
 *   som text i stället för att rita en tom cirkel (regel 2 överst).
 *   `label` är alltid användarens eget ord, orört.
 */
export function resolveSwatch(token) {
  const label = String(token ?? '').trim();
  if (!label) return { hex: null, label: '', source: 'none' };

  // Skrivna färgkoder vinner alltid — de är otvetydiga.
  if (HEX_RE.test(label)) return { hex: label.toLowerCase(), label, source: 'hex' };
  if (FUNC_RE.test(label)) return { hex: label, label, source: 'hex' };

  const key = normalizeColorToken(label);
  if (LEXICON[key]) return { hex: LEXICON[key], label, source: 'lexicon' };

  // Sammansatt ord: strippa kvalificerare och pröva grundordet.
  let rest = key;
  let lightness = 0;
  let changed = true;
  while (changed && rest) {
    changed = false;
    for (const [kind, words] of Object.entries(MODIFIERS)) {
      for (const w of words) {
        if (rest.length > w.length && (rest.startsWith(w) || rest.endsWith(w))) {
          rest = rest.startsWith(w) ? rest.slice(w.length) : rest.slice(0, -w.length);
          if (kind === 'lighter') lightness += 0.28;
          if (kind === 'darker') lightness -= 0.3;
          changed = true;
        }
      }
    }
    if (LEXICON[rest]) {
      const base = LEXICON[rest];
      return { hex: lightness ? shade(base, lightness) : base, label, source: 'lexicon' };
    }
  }

  return { hex: null, label, source: 'none' };
}

/** Dela ett cellvärde på samma avgränsare som tabellen använder. */
export function splitColorTokens(val) {
  if (!val) return [];
  return String(val)
    .split(/[;,/|]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 14);
}

/** Cellvärde → array av swatchar, i ordning. */
export function resolveSwatches(val) {
  return splitColorTokens(val).map(resolveSwatch);
}

/**
 * RENDERINGSBESLUTET, som ren funktion: vad ska varje färgord bli på papperet?
 *
 * `kind: 'swatch'` = rita en prick/kvadrat i `hex`.
 * `kind: 'label'`  = skriv ut `label` som text (den ärliga reserven).
 *
 * Ligger här och inte i komponenten av samma skäl som `currencyOptions`: kortets
 * ENDA hårda löfte — "aldrig en tom cirkel" — ska gå att pröva utan att ett test
 * behöver montera React. Ett `kind: 'swatch'` utan hex är per definition buggen
 * kortet skrevs för.
 *
 * Tar antingen råa strängar eller redan lösta swatchar.
 *
 * `limit` kapar listan och lägger till `{ kind: 'more', count }` sist — ÄRLIG
 * ÖVERSPILLNING. En produkt i tolv färger ska inte spränga kortet, men den ska
 * heller inte tyst se ut som om den fanns i fyra: "+8" säger vad som göms.
 * Kapas inget läggs ingen 'more'-post till.
 */
export function swatchPlan(input, { limit } = {}) {
  const arr = Array.isArray(input) ? input : splitColorTokens(input);
  const all = arr
    .map((x) => (typeof x === 'string' ? resolveSwatch(x) : x))
    .filter((sw) => sw && sw.label !== '')
    .map((sw) => (sw.hex
      // `source` följer med: en hex-kod HAR inget namn, och "#c4814f" bredvid
      // pricken är sämre än ingen etikett alls (sett i Nordbrenn 2026-08-26).
      ? { kind: 'swatch', hex: sw.hex, label: sw.label, source: sw.source }
      : { kind: 'label', hex: null, label: sw.label, source: 'none' }));

  const n = Number(limit);
  if (!Number.isFinite(n) || n < 1 || all.length <= n) return all;
  return [...all.slice(0, n), { kind: 'more', hex: null, count: all.length - n, source: 'none' }];
}

/**
 * Andel av värdena som går att rita — detekteringens grind i
 * `inferColumnTypes`. En kolumn som heter "Färg" men innehåller "se bild"
 * ska förbli text, inte bli en rad tomma prickar.
 */
export function resolvableShare(values = []) {
  const tokens = values.flatMap((v) => splitColorTokens(v));
  if (!tokens.length) return 0;
  let ok = 0;
  for (const tk of tokens) if (resolveSwatch(tk).hex) ok++;
  return ok / tokens.length;
}
