// Phase 4 chunk 4.5 — bridges the Inspector's text controls to the two
// divergent style namespaces:
//
//  • GLOBAL scope writes documentStyles role keys (name*/price*/desc*),
//    which roleTypography.js turns into the rendered CSS. Only the keys
//    the renderer actually honors are exposed per role — writing a key
//    the renderer ignores would be a silent no-op.
//  • OVERRIDE scope writes a CSS-style-object partial that the renderers
//    merge LAST via applyStyle(), so it supports the full control set
//    (incl. italic / line-height / letter-spacing, which the global
//    per-role path has no key for).

import { nameStyle, priceStyle, descStyle, metaStyle, eyebrowStyle, columnHeaderStyle } from '../components/catalog/roleTypography';
import { pageRoleGlobalStyle, PAGE_TEXT_ROLES } from './pageTextStyle';

// Product roles + the 3 universal special-page roles all flow through the
// same TextBody inspector. Page roles additionally expose an S/M/L size
// control (see supportedFields) on top of family/weight/colour.
export const TEXT_INSPECTOR_ROLES = ['productName', 'productPrice', 'productDesc', 'productMeta', 'productEyebrow', 'tableColumnHeader', ...PAGE_TEXT_ROLES];

const ROLE_FN = {
  productName: nameStyle,
  productPrice: priceStyle,
  productDesc: descStyle,
  productMeta: metaStyle,
  productEyebrow: eyebrowStyle,
  tableColumnHeader: columnHeaderStyle,
  pageTitle: (ds) => pageRoleGlobalStyle('pageTitle', ds),
  pageEyebrow: (ds) => pageRoleGlobalStyle('pageEyebrow', ds),
  pageDescription: (ds) => pageRoleGlobalStyle('pageDescription', ds),
  pageContact: (ds) => pageRoleGlobalStyle('pageContact', ds),
};

// documentStyles keys the renderer honors per role (global scope).
//
// `transform` / `spacing` / `opacity` finns bara på de roller vars renderare
// FAKTISKT läser nyckeln (roleTypography.js: nameStyle:75-76, priceStyle:138,
// descStyle:244). Priset har ingen transform → kontrollen visas inte för priset.
// Det är Handarbetsgrindens omvändning: en kontroll får bara visas när den
// aktiva renderaren läser dess nyckel, annars ljuger panelen.
const GLOBAL_KEYS = {
  productName: { family: 'nameFontFamily', size: 'nameFontSize', weight: 'nameFontWeight', color: 'nameColor', transform: 'productNameTransform', spacing: 'productNameSpacing' },
  productPrice: { family: 'priceFontFamily', size: 'priceFontSize', weight: 'priceFontWeight', color: 'priceColor', spacing: 'priceLetterSpacing' },
  productDesc: { family: 'descFontFamily', size: 'descFontSize', weight: 'descFontWeight', color: 'descColor', italic: 'descFontStyle', opacity: 'descOpacity' },
  productMeta: { family: 'metaFontFamily', size: 'metaFontSize', weight: 'metaFontWeight', color: 'metaColor' },
  productEyebrow: { family: 'eyebrowFontFamily', size: 'eyebrowFontSize', weight: 'eyebrowFontWeight', color: 'eyebrowColor' },
  tableColumnHeader: { family: 'columnHeaderFontFamily', size: 'columnHeaderFontSize', weight: 'columnHeaderFontWeight', color: 'columnHeaderColor' },
  pageTitle: { family: 'pageTitleFontFamily', size: 'pageTitleFontSize', weight: 'pageTitleFontWeight', color: 'pageTitleColor' },
  pageEyebrow: { family: 'pageEyebrowFontFamily', size: 'pageEyebrowFontSize', weight: 'pageEyebrowFontWeight', color: 'pageEyebrowColor' },
  pageDescription: { family: 'pageDescFontFamily', size: 'pageDescFontSize', weight: 'pageDescFontWeight', color: 'pageDescColor', italic: 'pageDescFontStyle' },
  pageContact: { family: 'pageContactFontFamily', size: 'pageContactFontSize', weight: 'pageContactFontWeight', color: 'pageContactColor' },
};

const PAGE_ROLES = PAGE_TEXT_ROLES;

function pxToNum(v, fallback) {
  if (typeof v === 'number') return v;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

// Which controls a given role+scope can actually drive.
export function supportedFields(role, scope) {
  const isPage = PAGE_ROLES.includes(role);
  if (scope === 'override') {
    const base = ['fontFamily', 'fontSize', 'fontWeight', 'color', 'italic', 'lineHeight', 'letterSpacing'];
    // Page roles get the relative S/M/L size step on top of the precise px
    // slider — S/M/L is the everyday control, px the power-user override.
    return isPage ? ['sizeVariant', ...base] : base;
  }
  // sectionTitle has no per-role global key (category-header style/layout
  // lives in the left Design tab); inspector shows a "use Just this" hint.
  if (role === 'sectionTitle') return [];
  // global: only the per-role documentStyles keys the renderer reads. Listan
  // HÄRLEDS ur GLOBAL_KEYS i stället för att räknas upp per roll — annars är
  // det två beskrivningar av samma sak, och den ena hinner bli fel.
  const keys = GLOBAL_KEYS[role] || {};
  const base = ['fontFamily', 'fontSize', 'fontWeight', 'color'];
  if (keys.italic) base.push('italic');
  if (keys.transform) base.push('transform');
  if (keys.spacing) base.push('spacing');
  if (keys.opacity) base.push('opacity');
  return base;
}

// Kontrollernas intervall — samma tal som paritetsregistret validerar mallarnas
// värden mot, så en mall aldrig kan sätta något reglaget klämmer bort.
export const SPACING_RANGE = { min: 0, max: 20 };   // em × 100
export const OPACITY_RANGE = { min: 30, max: 100 }; // procent
export const TEXT_TRANSFORMS = ['none', 'uppercase', 'capitalize'];

const clamp = (v, { min, max }) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));

// Resolved control values for the role's *global* style (post-cascade).
function globalControls(role, ds) {
  const fn = ROLE_FN[role] || nameStyle;
  const s = fn(ds);
  // Spärr och opacitet läses RÅTT ur documentStyles, inte ur den renderade
  // stilen: renderaren har redan gjort om dem till 'em' respektive 0–1, och att
  // räkna tillbaka därifrån är precis den härledning som blir fel på första
  // specialfallet ([[reference_measure_dont_derive]]).
  const keys = GLOBAL_KEYS[role] || {};
  return {
    fontFamily: s.fontFamily || 'Arial',
    fontSize: pxToNum(s.fontSize, 12),
    fontWeight: String(s.fontWeight || '400'),
    color: s.color || '#000000',
    italic: s.fontStyle === 'italic',
    lineHeight: typeof s.lineHeight === 'number' ? s.lineHeight : 1.3,
    letterSpacing: 0,
    sizeVariant: 'M', // page-role relative size step; per-element only
    transform: (keys.transform && ds[keys.transform]) || 'none',
    spacing: keys.spacing ? Number(ds[keys.spacing] ?? 0) : 0,
    // 80 = descStyle:244:s egen fallback. Panelen måste visa det renderaren gör.
    opacity: keys.opacity ? Number(ds[keys.opacity] ?? 80) : 100,
  };
}

// Effective control values shown in the inspector for the current scope.
export function effectiveControls(role, scope, ds, overridePartial) {
  const base = globalControls(role, ds);
  if (scope !== 'override' || !overridePartial) return base;
  const o = overridePartial;
  return {
    ...base, // transform/spacing/opacity finns bara i global scope — bär dem
    fontFamily: o.fontFamily ?? base.fontFamily,
    fontSize: o.fontSize != null ? pxToNum(o.fontSize, base.fontSize) : base.fontSize,
    fontWeight: o.fontWeight != null ? String(o.fontWeight) : base.fontWeight,
    color: o.color ?? base.color,
    italic: o.fontStyle != null ? o.fontStyle === 'italic' : base.italic,
    lineHeight: o.lineHeight != null ? Number(o.lineHeight) : base.lineHeight,
    letterSpacing: o.letterSpacing != null ? pxToNum(o.letterSpacing, 0) : base.letterSpacing,
    sizeVariant: o.sizeVariant ?? base.sizeVariant,
  };
}

// Har någon valt rollens färg, eller räknar sidan fram den (kontrast mot bakgrunden)?
// Kort cat-inspector-follows-the-page: panelen visade #1a1a1a för en vit rubrik,
// eftersom sidan ritar en framräknad färg när inget är valt. Är den framräknad ska
// panelen visa färgen som RITAS (mätt i DOM:en) och säga "auto".
export function colorIsExplicit(role, scope, ds = {}, overridePartial) {
  if (scope === 'override' && overridePartial?.color) return true;
  const key = GLOBAL_KEYS[role]?.color;
  return !!(key && ds[key]);
}

/** "rgb(255, 255, 255)" eller "rgba(…)" → "#ffffff". Annat → null. */
export function cssColorToHex(css) {
  const m = String(css || '').match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!m) return null;
  return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
}

// Translate one control change into a documentStyles patch (global scope).
export function globalPatch(role, field, value) {
  const keys = GLOBAL_KEYS[role];
  if (!keys) return null;
  switch (field) {
    case 'fontFamily': return { [keys.family]: value };
    case 'fontSize': return { [keys.size]: Number(value) };
    case 'fontWeight': return { [keys.weight]: String(value) };
    case 'color': return { [keys.color]: value };
    case 'italic':
      return keys.italic ? { [keys.italic]: value ? 'italic' : 'normal' } : null;
    // Produktnamnet är HENNES data, inte mallens form: sex mallar skrev det i
    // versaler utan väg tillbaka (`tpl-name-transform-control`). 'none' skrivs
    // uttryckligen — nameStyle:75 tolkar det som "ingen omskrivning".
    case 'transform':
      return keys.transform && TEXT_TRANSFORMS.includes(value) ? { [keys.transform]: value } : null;
    // em × 100 som heltal. Override-scopet skriver px (overridePatch:132); de
    // två enheterna konverteras ALDRIG tyst in i varandra — panelen visar vilken
    // som gäller i stället.
    case 'spacing':
      return keys.spacing ? { [keys.spacing]: clamp(value, SPACING_RANGE) } : null;
    case 'opacity':
      return keys.opacity ? { [keys.opacity]: clamp(value, OPACITY_RANGE) } : null;
    default: return null; // lineHeight / letterSpacing have no global per-role key
  }
}

// Translate one control change into a CSS-style-object partial (override).
export function overridePatch(field, value) {
  switch (field) {
    case 'fontFamily': return { fontFamily: value };
    case 'fontSize': return { fontSize: `${Number(value)}px` };
    case 'fontWeight': return { fontWeight: String(value) };
    case 'color': return { color: value };
    case 'italic': return { fontStyle: value ? 'italic' : 'normal' };
    case 'lineHeight': return { lineHeight: Number(value) };
    case 'letterSpacing': return { letterSpacing: `${Number(value)}px` };
    // Page-role relative size step. Not a CSS property — pageTextStyle() reads
    // it off the override entry to scale the role base. Only page-role
    // overrides carry it, and only pageTextStyle consumes them, so it never
    // reaches a raw CSS spread.
    case 'sizeVariant': return { sizeVariant: value };
    default: return null;
  }
}
