import { luminance, ensureReadable, readableAccent } from '../utils/contrast';

// Smart palette — map a brand/library palette onto a template's colour ROLES,
// contrast-guarded, so it looks intentional instead of muddy. The key idea:
// classify each colour by fitness (light/dark/vivid) and place it where it
// BELONGS, not by index — the vivid one sings as accent, the darkest anchors
// strong text, the template's canvas stays readable.
//
// Fas 1 = one universal strategy (accent-first, keep canvas). Fas 2 = each
// template declares HOW the palette should land on it via `paletteStrategy`, so
// "Apply brand colors" looks intentional PER template: a minimalist white page
// stays quiet (accent only on price), Editorial goes loud, Luxury Noir anchors
// the canvas on your darkest colour and mutes the accent metallic, earthy
// templates warm their canvas. Deterministic, 0 credits. Same engine powers
// "apply my brand colors" and the curated Palette Library.

const HEX6 = /^#[0-9a-f]{6}$/i;
// Under denna HSV-mättnad räknas en färg som grå (#f6f6f6 = 0, beige #f5efe8 ≈ 0,05).
const GREY_SAT = 0.12;

function hexRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return { r: 0, g: 0, b: 0 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex({ r, g, b }) {
  const ch = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return '#' + ch(r) + ch(g) + ch(b);
}

// Linear blend between two hexes: t=0 → a, t=1 → b.
function blend(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return toHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}

// Pull a colour toward its own grey (reduce saturation) — the Noir accent is
// muted this way so it reads metallic instead of loud on a dark page.
function mute(hex, amount) {
  const { r, g, b } = hexRgb(hex);
  const grey = (r + g + b) / 3;
  return toHex({ r: r + (grey - r) * amount, g: g + (grey - g) * amount, b: b + (grey - b) * amount });
}

// HSV saturation as a vividness proxy (0 = grey/neutral, 1 = pure hue).
function saturation(hex) {
  const { r, g, b } = hexRgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

// Classify a palette: the most vivid (→ accent), darkest and lightest (→ text
// vs background fitness). Handles 1–4 colours gracefully.
export function classifyPalette(brandColors) {
  const cols = (brandColors || []).map((c) => (typeof c === 'string' ? c : c?.hex)).filter((h) => HEX6.test(h || ''));
  if (!cols.length) return null;
  const meta = cols.map((hex) => ({ hex, lum: luminance(hex), sat: saturation(hex) }));
  const byVivid = [...meta].sort((a, b) => b.sat - a.sat);
  const byLum = [...meta].sort((a, b) => a.lum - b.lum);
  // En helt grå palett (Tekla 2026-12-10: svart, vitt, #f6f6f6) har ingen livfull färg.
  // Då vann den som råkade stå först, ofta en nästan vit, och accenten (linjer, märken)
  // försvann mot pappret. Grått märke = den mörkaste tonen är accenten; är även den ljus
  // mörkas den tills den läses mot vitt.
  let vivid = byVivid[0].hex;
  if (byVivid[0].sat < GREY_SAT) {
    vivid = byLum[0].lum < 0.4 ? byLum[0].hex : readableAccent(byLum[0].hex, '#ffffff');
  }
  return {
    vivid,
    darkest: byLum[0].hex,
    lightest: byLum[byLum.length - 1].hex,
    all: cols,
  };
}

// Fas 2 — per-template mapping strategies. Three knobs:
//   canvas : 'keep' (readability-first) | 'tint' (warm the light canvas toward
//            your lightest) | 'anchor' (dark template takes your darkest as bg)
//   accent : 'restrained' | 'balanced' | 'bold' (also colours group headers) |
//            'metallic' (muted toward grey for noir)
//   heading: 'brand' (your darkest/lightest) | 'template' (keep the neutral)
//   borderAlpha : hairline strength (faint quiet → loud editorial)
// Each strategy carries not just its mechanical knobs but a human/agent-readable
// `label` + `desc`. This is the SEMANTIC CONTROL SURFACE: one documented
// vocabulary that the UI shows ("why did this palette land like that?") and that
// a future agent (Kaisa) can read to explain — or, later, pick — how a customer's
// colours should map ("make it bolder" → editorial). Same single source, no
// divergent copies.
const STRATEGIES = {
  // Minimalist white/mono templates: stay quiet. Accent only on price + a faint
  // hairline; headings keep the template's near-black so the page stays calm.
  quiet:     { canvas: 'keep',   accent: 'restrained', heading: 'template', borderAlpha: 0.10,
               label: 'Tyst',        desc: 'Behåller vit duk — accent bara på pris & linjer, neutrala rubriker' },
  // Editorial: loud. Warm the canvas from the palette's light, brand-dark
  // headings, a strong accent on price/lines AND the category headers.
  editorial: { canvas: 'tint',   accent: 'bold',       heading: 'brand',    borderAlpha: 0.45,
               label: 'Editoriell',  desc: 'Tonar duken varmt, stark accent på pris & grupprubriker' },
  // Luxury Noir: dark. Anchor the canvas on the palette's darkest, mute the
  // accent toward metallic so it fits the noir, light contrast-guarded headings.
  noir:      { canvas: 'anchor', accent: 'metallic',   heading: 'brand',    borderAlpha: 0.28,
               label: 'Noir',        desc: 'Förankrar mörk duk i din mörkaste färg, dämpad metallisk accent' },
  // Earthy tinted templates: warm the canvas subtly, a balanced (not loud)
  // accent, brand-dark headings.
  earthy:    { canvas: 'tint',   accent: 'balanced',   heading: 'brand',    borderAlpha: 0.28,
               label: 'Jordnära',    desc: 'Tonar duken subtilt, balanserad accent, brand-mörka rubriker' },
  // Default (custom catalogs with no template strategy): Fas 1 behaviour.
  balanced:  { canvas: 'keep',   accent: 'balanced',   heading: 'brand',    borderAlpha: 0.25,
               label: 'Balanserad',  desc: 'Accent på pris & linjer, brand-mörka rubriker, duk behålls' },
};

// Resolve the strategy for a set of anchor styles (a template's styles or a live
// catalog's documentStyles). Exported so UI + agent read the SAME descriptor —
// name + one-line explanation of how palettes map onto this template.
export function paletteStrategyOf(anchorStyles = {}) {
  const key = STRATEGIES[anchorStyles.paletteStrategy] ? anchorStyles.paletteStrategy : 'balanced';
  const s = STRATEGIES[key];
  return { key, label: s.label, desc: s.desc };
}

// Map palette → a documentStyles PATCH (shallow-merged) + human decisions.
// anchorStyles = the template's own styles, or the live documentStyles for a
// custom catalog; its `paletteStrategy` selects how the palette lands (Fas 2).
export function mapPaletteToTemplate(brandColors, anchorStyles = {}) {
  const cls = classifyPalette(brandColors);
  if (!cls) return { patch: {}, decisions: [] };

  const strat = STRATEGIES[anchorStyles.paletteStrategy] || STRATEGIES.balanced;
  const templateBg = anchorStyles.catalogBgColor || anchorStyles.bgColor || '#ffffff';
  const { vivid, darkest, lightest } = cls;

  // 1. CANVAS — keep / tint (light templates) / anchor-dark (noir).
  let bg = templateBg;
  let canvasReason = 'Behåller mallens duk för läsbarhet';
  if (strat.canvas === 'tint' && luminance(templateBg) >= 0.5) {
    const tinted = blend(templateBg, lightest, 0.14);
    if (luminance(tinted) >= 0.55) { bg = tinted; canvasReason = 'Mallens duk lätt tonad mot din ljusaste färg'; }
  } else if (strat.canvas === 'anchor' && luminance(templateBg) < 0.35 && luminance(darkest) < 0.18) {
    bg = darkest;
    canvasReason = 'Mörk duk förankrad i din mörkaste färg';
  }
  const darkBg = luminance(bg) < 0.35;

  // 2. ACCENT — sings on price + lines + marks; muted metallic for noir.
  let accent = vivid;
  let accentReason = 'Din mest livfulla färg → pris, linjer, accenter';
  if (strat.accent === 'metallic') {
    accent = mute(vivid, 0.35);
    accentReason = 'Din livfulla färg, dämpad mot metallisk för noir-känslan';
  }
  // Price is TEXT → guard readability; accentColor/border keep the raw hue.
  // Priset är TEXT och ofta katalogens minsta — det ska nå AA, inte bara
  // ensureReadables 2.5-golv. Mätt 2026-08-26: en identitetsbevarande
  // applicering av Luxury Noir gav 3.29:1. readableAccent behåller kulören och
  // flyttar bara ljusheten tills 4.5 nås; en accent som redan klarar det lämnas
  // orörd.
  const priceReadable = readableAccent(accent, bg);

  // 3. HEADINGS — brand-dark (or brand-light on dark) vs the template's neutral,
  // always contrast-guarded so headings are NEVER unreadable.
  const brandStrong = darkBg
    ? ensureReadable(lightest, bg, { lightColor: '#ededed', darkColor: '#ededed' })
    : ensureReadable(darkest, bg, { darkColor: '#1a1a1a', lightColor: '#1a1a1a' });
  const templateStrong = ensureReadable(
    anchorStyles.headingColor || (darkBg ? '#ededed' : '#1a1a1a'),
    bg,
    darkBg ? { lightColor: '#ededed', darkColor: '#ededed' } : { darkColor: '#1a1a1a', lightColor: '#1a1a1a' },
  );
  const strongText = strat.heading === 'template' ? templateStrong : brandStrong;
  const headingReason = strat.heading === 'template'
    ? 'Mallens neutrala rubrikfärg behålls (lugn look)'
    : (darkBg ? 'Ljus färg (mörk mall)' : 'Din mörkaste färg') + ', kontrast-säkrad';

  const alphaHex = Math.round(strat.borderAlpha * 255).toString(16).padStart(2, '0');

  const patch = {
    accentColor: accent,
    priceColor: priceReadable,
    borderColor: accent + alphaHex,
    headingColor: strongText,
    nameColor: strongText,
    // Keep the canvas resolved above; body neutrals stay from the template.
    catalogBgColor: bg,
  };

  // Bold strategies also carry the accent into the category/group header fill,
  // with a text colour picked to stay readable on it.
  if (strat.accent === 'bold') {
    patch.groupHeaderBg = accent;
    patch.groupHeaderColor = luminance(accent) < 0.5 ? '#ffffff' : '#1a1a1a';
  }

  const decisions = [
    { key: 'accent', label: 'Accent', value: accent, reason: accentReason },
    { key: 'headings', label: 'Rubriker', value: strongText, reason: headingReason },
    { key: 'canvas', label: 'Bakgrund', value: bg, reason: canvasReason },
  ];

  return { patch, decisions, strategy: paletteStrategyOf(anchorStyles) };
}
