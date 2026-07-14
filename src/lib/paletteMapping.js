import { luminance, ensureReadable } from '../utils/contrast';

// Smart palette (Fas 1) — map a brand/library palette onto a template's colour
// ROLES, contrast-guarded, so it looks intentional instead of muddy. The key
// idea: classify each colour by fitness (light/dark/vivid) and place it where
// it BELONGS, not by index — the vivid one sings as accent, the darkest anchors
// strong text, and the template's canvas is kept neutral for readability.
// Deterministic, 0 credits. Same engine powers "apply my brand colors" and the
// future curated Palette Library.

const HEX6 = /^#[0-9a-f]{6}$/i;

function hexRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return { r: 0, g: 0, b: 0 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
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
  return {
    vivid: byVivid[0].hex,
    darkest: byLum[0].hex,
    lightest: byLum[byLum.length - 1].hex,
    all: cols,
  };
}

// Map palette → a documentStyles PATCH (shallow-merged) + human decisions.
// anchorStyles = the template's own styles, or the live documentStyles for a
// custom catalog. Fas 1 = accent-first + contrast-guarded strong text; the
// canvas is left alone (no risky background repaint).
export function mapPaletteToTemplate(brandColors, anchorStyles = {}) {
  const cls = classifyPalette(brandColors);
  if (!cls) return { patch: {}, decisions: [] };

  const bg = anchorStyles.catalogBgColor || anchorStyles.bgColor || '#ffffff';
  const darkBg = luminance(bg) < 0.35;
  const { vivid, darkest, lightest } = cls;

  // Strong text: the darkest brand colour on a light canvas, the lightest on a
  // dark canvas — but only if it clears contrast; otherwise fall back to a safe
  // near-black / near-white so headings are NEVER unreadable.
  const strongText = darkBg
    ? ensureReadable(lightest, bg, { lightColor: '#ededed', darkColor: '#ededed' })
    : ensureReadable(darkest, bg, { darkColor: '#1a1a1a', lightColor: '#1a1a1a' });

  // Accent sings on price + lines + marks. Price is TEXT, so guard its
  // readability; accentColor/border can keep the raw hue (used as fills/rules).
  const priceReadable = ensureReadable(vivid, bg, darkBg ? { lightColor: vivid } : { darkColor: vivid });

  const patch = {
    accentColor: vivid,
    priceColor: priceReadable,
    borderColor: vivid + '40', // 25% — sparing hairline accent
    headingColor: strongText,
    nameColor: strongText,
    // Keep the canvas + body neutrals from the template (readability first).
    catalogBgColor: bg,
  };

  const decisions = [
    { key: 'accent', label: 'Accent', value: vivid, reason: 'Din mest livfulla färg → pris, linjer, accenter' },
    { key: 'headings', label: 'Rubriker', value: strongText, reason: (darkBg ? 'Ljus färg (mörk mall)' : 'Din mörkaste färg') + ', kontrast-säkrad' },
    { key: 'canvas', label: 'Bakgrund', value: bg, reason: 'Behåller mallens duk för läsbarhet' },
  ];

  return { patch, decisions };
}
