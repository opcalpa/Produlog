// Från en sajts DOM-mätningar till ETT omslagsförslag.
//
// Design-handoffen (2026-08-25) beskriver omslagsbiblioteket som elva
// kompositioner i tre familjer, valda av tre tal: KARAKTÄR (skarp↔mjuk),
// INTENSITET (material↔poster) och en FAMILJEPOÄNG. Formlerna nedan är
// handoffens, uttryckta i kod.
//
// 🔑 VARFÖR DE BOR HÄR OCH INTE I PROBEN: `capture-site`s DOM-probe är en
// sträng som körs inne i en headless sida. Ingenting i den går att
// enhetstesta, och den har redan kostat oss en tyst produktionsbugg
// (`__error`/`domStyles: {}`). Proben mäter därför bara RÅTAL — radie i px,
// bläckandel, bildandel — och all viktning som kan vara FEL bor i den här
// filen, där ett test når den.
//
// Ingenting här väljer åt användaren. Matchningen returnerar en RANKNING;
// handoffen är uttrycklig på att vinnaren bara förväljs, aldrig låses.

// ── Färg ───────────────────────────────────────────────────────────────────

const clamp01 = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);

/** #rrggbb → {r,g,b} i 0..1, eller null. */
function srgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * OKLCH-chroma för en hex-färg, normaliserad till 0..1.
 *
 * Handoffen efterfrågar "oklch chroma … normalized". Rå OKLab-chroma ligger
 * i praktiken under ~0.33 för sRGB-färger (rent rött ≈ 0.26), så vi
 * normaliserar mot 0.33 och klämmer. Varför OKLCH och inte HSL-mättnad:
 * HSL kallar #ffff00 och #0000ff lika mättade, medan ögat inte gör det —
 * och det är ögats bedömning som avgör om ett omslag tål posterstyrka.
 */
export function accentChroma(hex) {
  const c = srgb(hex);
  if (!c) return 0;
  const r = linear(c.r), g = linear(c.g), b = linear(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return clamp01(Math.hypot(a, bb) / 0.33);
}

// ── Rå mätning → normaliserade signaler ────────────────────────────────────

const SERIF = /(^|[\s-])(serif|georgia|garamond|times|didot|bodoni|playfair|fraunces|baskerville|caslon|freight|canela|tiempos|lora|merriweather|spectral)/i;
const SANS_TRAP = /sans/i;
const MONO = /(mono|courier|consolas|menlo)/i;

/** 'serif' | 'sans' | 'mono' ur ett typsnittsnamn. */
export function headingCategory(family) {
  const f = String(family || '');
  if (!f) return 'sans';
  if (MONO.test(f)) return 'mono';
  // "Open Sans" innehåller "sans"; "PT Serif" innehåller "serif". Sans vinner
  // alltid när båda orden finns, annars hade varje …Sans-typsnitt lästs som antikva.
  if (SERIF.test(f) && !SANS_TRAP.test(f)) return 'serif';
  return 'sans';
}

/**
 * Proben mäter i px och andelar; formlerna nedan vill ha 0..1.
 * `domStyles.signals` saknas på gamla svar (funktionen deployades 2026-08-26)
 * — då faller allt tillbaka på neutrala mittvärden i stället för att kasta.
 */
export function normalizeSignals(domStyles = {}) {
  const s = domStyles.signals || {};
  const heading = headingCategory(domStyles.headingFont);
  const inkShare = Number.isFinite(s.inkShare) ? clamp01(s.inkShare) : 0.5;
  // 🔑 ACCENTEN MÅSTE TVÄTTAS FÖRE CHROMA-MÄTNINGEN. Mätt mot aesop.com
  // 2026-08-26: sajten mötte oss med en botvägg, DOM:ens enda "accent" var
  // webbläsarens OSTYLADE LÄNKBLÅ #0000ee — och den har chroma 0.90, alltså
  // det högsta värdet i hela mätserien. Ett omslag hade valts på en färg
  // sajten aldrig valt. brandIngest tvättar redan bort exakt de här två
  // fällorna innan färgen appliceras; mätningen måste tvätta likadant, annars
  // mäter vi något annat än vi målar.
  const accent = usableAccent(domStyles.accentColor);
  // Textvolym mättad vid 6000 tecken i första skärmen: mer än så läser inte
  // "tätare" för ögat, det läser bara som en lång sida.
  const textVolume = clamp01((s.textChars || 0) / 6000);
  return {
    radiusPx: Math.max(0, Number(s.radiusPx) || 0),
    serifness: heading === 'serif' ? 1 : 0,
    headingCategory: heading,
    // 40 px spridning är en tydligt mjuk skugga; däröver är skillnaden inte läsbar.
    shadowSoftness: clamp01((Number(s.shadowBlurPx) || 0) / 40),
    whitespace: clamp01(1 - inkShare),
    // Handoffen: "density = 1 − whitespace weighted by text volume".
    density: clamp01(inkShare * 0.6 + textVolume * 0.4),
    // og:image ensam bevisar ingenting (nästan varje sajt har en) — den väger
    // därför lätt bredvid hur mycket bild som faktiskt syns över vikten.
    imageSignal: clamp01(0.25 * (s.hasOgImage ? 1 : 0) + 0.75 * clamp01((s.heroImageShare || 0) / 0.5)),
    accentChroma: accent ? accentChroma(accent) : 0,
    warmPaper: warmth(domStyles.bgColor),
    // Såg vi sajten över huvud taget? En botvägg eller en samtyckesruta ger en
    // sida med nästan ingen text och inga bilder — och signalerna därifrån är
    // inte svaga, de är SJÄLVSÄKERT FEL (aesop.com läste som maximal luft och
    // rankade "monument" högst; vi hade aldrig sett sajten). Konsumenten ska
    // falla tillbaka på varumärkets egen palett i stället för att föreslå.
    confident: (s.textChars || 0) >= 600 || (s.heroImageShare || 0) >= 0.05,
  };
}

/**
 * Accentfärgen om den går att lita på, annars null.
 *
 * Samma två fällor som brandIngest.cleanCapturedAccent: webbläsarens ostylade
 * länkblå och (nästan) vitt. Regeln finns i två filer med flit — den här är
 * den rena, testbara kopian, och brandIngests bor i appliceringsvägen. Ändras
 * den ena ska den andra följa med.
 */
export function usableAccent(hex) {
  const c = srgb(hex);
  if (!c) return null;
  const r = c.r * 255, g = c.g * 255, b = c.b * 255;
  if (r < 60 && g < 60 && b > 170) return null;        // ostylad länkblå
  if (r >= 240 && g >= 240 && b >= 240) return null;   // (nästan) vitt
  return hex;
}

/** Hur varmt papperet är, 0..1 — material-familjen lutar mot varmt papper. */
export function warmth(hex) {
  const c = srgb(hex);
  if (!c) return 0.5;
  // Rött över blått, skalat så att ren vit hamnar mitt på.
  return clamp01(0.5 + (c.r - c.b) * 2.5);
}

// ── Karaktär och intensitet ────────────────────────────────────────────────

/** c = 0.5·min(radius,24)/24 + 0.3·serifness + 0.2·shadowSoftness */
export function character(sig) {
  return clamp01(
    0.5 * (Math.min(sig.radiusPx, 24) / 24)
    + 0.3 * sig.serifness
    + 0.2 * sig.shadowSoftness,
  );
}

/** i = clamp(0.06 + 0.94·(0.6·accentChroma + 0.4·density), 0.06, 1) */
export function intensity(sig) {
  const i = 0.06 + 0.94 * (0.6 * sig.accentChroma + 0.4 * sig.density);
  return Math.max(0.06, Math.min(1, i));
}

/**
 * Posterstyrka är en LOUD-nivå och får aldrig erbjudas en tyst brand.
 * Handoffens egna ord: "It fails the Tekla test by design."
 *
 * 🔑 HANDOFFENS EGEN GRIND FALLER PÅ HANDOFFENS EGET TESTFALL.
 * Den skriver `accentChroma > 0.6 || density > 0.6`. Mätt mot riktiga
 * tekla.com 2026-08-26: täthet 0.94 (en innehållsrik startsida), chroma 0.39,
 * intensitet 0.63 → grinden öppnade och Tekla fick POSTER. Precis det utfall
 * texten två rader längre ned förbjuder.
 *
 * Felet är att TÄTHET INTE ÄR LJUDNIVÅ. En sida full av innehåll är inte en
 * skrikig brand; den är en välfylld sida. Det som gör ett omslag högljutt är
 * hur stark FÄRGEN är. Chroma är därför ett krav, och tätheten får bara vara
 * med och rösta ovanpå den — vilket också är den enda läsning som gör
 * handoffens egen mening ("never offer it to quiet ones") sann.
 */
export function intensityTier(sig) {
  const i = intensity(sig);
  const loudColour = sig.accentChroma > 0.6;
  if (i >= 0.5 && loudColour) return 'poster';
  if (i >= 0.2) return 'editorial';
  return 'material';
}

// ── Matchning ──────────────────────────────────────────────────────────────

export const COMPOSITIONS = [
  { id: 'monument', family: 'type' },
  { id: 'whisper', family: 'type' },
  { id: 'spine', family: 'type' },
  { id: 'index', family: 'type' },
  { id: 'fullbleed', family: 'photo' },
  { id: 'panel', family: 'photo' },
  { id: 'split', family: 'photo' },
  { id: 'bar', family: 'material' },
  { id: 'field', family: 'material' },
  { id: 'wash', family: 'material' },
  { id: 'blob', family: 'material' },
];

export function familyScores(sig) {
  return {
    photo: 0.6 * sig.imageSignal + 0.2 * sig.density + 0.2 * (1 - sig.whitespace),
    type: 0.5 * sig.whitespace + 0.3 * (1 - sig.imageSignal) + 0.2 * sig.accentChroma,
    material: 0.4 * (1 - sig.accentChroma) + 0.3 * sig.whitespace + 0.3 * sig.warmPaper,
  };
}

// Kompositions-villkoren ur handoffens `matcher.compositionBias`. En
// komposition som inte klarar sitt villkor UTESLUTS, den rankas inte ned:
// "monument" på en sajt utan luft är inte ett sämre val, det är fel val.
const GATES = {
  monument: (s) => s.whitespace >= 0.7,
  fullbleed: (s) => s.imageSignal >= 0.7,
  // 6 %-toner av en skrikig färg blir lerigt. Bandet klarar sig — det är en
  // solid form, inte en ton.
  field: (s) => s.accentChroma <= 0.6,
  wash: (s) => s.accentChroma <= 0.6,
};

/**
 * Topp-N kompositioner för en sajt, bäst först.
 *
 * Returnerar ALLTID minst ett förslag: faller varje grind faller vi tillbaka
 * på familjens ogrindade kompositioner. Ett tomt omslagsval är inget svar.
 */
export function matchCompositions(sig, limit = 3) {
  const fam = familyScores(sig);
  const scored = COMPOSITIONS
    .filter((c) => !GATES[c.id] || GATES[c.id](sig))
    .map((c) => ({ ...c, score: fam[c.family] }))
    .sort((a, b) => b.score - a.score);
  const list = scored.length ? scored : COMPOSITIONS.map((c) => ({ ...c, score: fam[c.family] })).sort((a, b) => b.score - a.score);
  return list.slice(0, limit);
}

/**
 * Hela avläsningen av en sajt, i ett objekt: signalerna, de tre talen och
 * rankningen. Det här är vad ett förslags-UI ska visa — och vad ett eval kan
 * jämföra mot Calles egen bedömning.
 */
export function readSite(domStyles) {
  const signals = normalizeSignals(domStyles);
  return {
    signals,
    character: character(signals),
    intensity: intensity(signals),
    tier: intensityTier(signals),
    families: familyScores(signals),
    // En osäker avläsning får rangordna, men aldrig föreslå. Skillnaden syns
    // för användaren: ett förslag som säger "det här är din sajt" när vi bara
    // sett en cookie-ruta är värre än inget förslag alls.
    ranked: signals.confident ? matchCompositions(signals) : [],
    confident: signals.confident,
  };
}
