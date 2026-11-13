// Semantic text-role typography for catalog special pages (Front / Collection
// / Brand / Back / TOC). Three universal roles — pageEyebrow, pageTitle,
// pageDescription — replace the old explosion of one-off roles (front title,
// collection title, brand name, … each separate). One "Description" now
// styles the brand story, collection blurb and closing message together.
//
// Size model = relative S/M/L scaling a template-safe base + an optional
// precise px override (power-user escape hatch). Switching templates rescales
// everything proportionally so the user's emphasis survives. Mirrors the
// product-role machinery in roleTypography.js, but resolves a *role base* +
// per-element overrides instead of pure documentStyles keys.

// pageContact = the shared contact/social block (Front + Back). Its own role so
// the brand can style every cover's contact footer from ONE place, independent
// of body descriptions, with a per-page override still available.
export const PAGE_TEXT_ROLES = ['pageEyebrow', 'pageTitle', 'pageDescription', 'pageContact'];

// Relative size steps. M = the role's natural base; S/L scale it. Stored per
// element as override.sizeVariant; each page also picks a defaultVariant so
// today's visual hierarchy (big cover title, smaller brand name) holds with
// no overrides set.
export const SIZE_SCALE = { S: 0.82, M: 1, L: 1.3 };

// Role bases — the template-safe defaults each role scales from. These echo
// the values previously hardcoded inline across the five components.
const ROLE_BASE = {
  pageTitle: {
    fontSize: 34,
    fontWeight: 300,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    lineHeight: 1.15,
    color: '#1a1a1a',
  },
  pageEyebrow: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    lineHeight: 1.4,
    color: '#64748b',
  },
  pageDescription: {
    fontSize: 13,
    fontWeight: 400,
    letterSpacing: undefined,
    textTransform: undefined,
    lineHeight: 1.7,
    color: '#475569',
  },
  pageContact: {
    fontSize: 11,
    fontWeight: 400,
    letterSpacing: '0.04em',
    textTransform: undefined,
    lineHeight: 1.6,
    color: '#475569',
  },
};

// documentStyles keys per role (global scope). Mirrors GLOBAL_KEYS in
// inspectorTextStyle.js — kept here so both the renderer and the inspector
// read the same source of truth.
const GLOBAL_KEYS = {
  pageTitle: { family: 'pageTitleFontFamily', size: 'pageTitleFontSize', weight: 'pageTitleFontWeight', color: 'pageTitleColor' },
  pageEyebrow: { family: 'pageEyebrowFontFamily', size: 'pageEyebrowFontSize', weight: 'pageEyebrowFontWeight', color: 'pageEyebrowColor' },
  pageDescription: { family: 'pageDescFontFamily', size: 'pageDescFontSize', weight: 'pageDescFontWeight', color: 'pageDescColor', style: 'pageDescFontStyle' },
  pageContact: { family: 'pageContactFontFamily', size: 'pageContactFontSize', weight: 'pageContactFontWeight', color: 'pageContactColor' },
};

function familyFallback(role, ds) {
  if (role === 'pageDescription' || role === 'pageContact') return ds.fontFamily || 'Arial, sans-serif';
  return ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
}

// The global (document-wide) base for a role, BEFORE S/M/L scaling and
// per-element overrides. Used by the inspector to show "All titles" values.
// fontSize is a number (the unscaled base).
export function pageRoleGlobalStyle(role, ds = {}) {
  const base = ROLE_BASE[role] || ROLE_BASE.pageTitle;
  const k = GLOBAL_KEYS[role] || GLOBAL_KEYS.pageTitle;
  const style = {
    fontFamily: ds[k.family] || familyFallback(role, ds),
    fontSize: ds[k.size] ?? base.fontSize,
    fontWeight: String(ds[k.weight] ?? base.fontWeight),
    color: ds[k.color] || base.color,
    letterSpacing: base.letterSpacing,
    textTransform: base.textTransform,
    lineHeight: base.lineHeight,
  };
  if (role === 'pageDescription') style.fontStyle = ds[k.style] || 'normal';
  return style;
}

// Resolve the final inline style for one special-page text element.
//   role     — 'pageTitle' | 'pageEyebrow' | 'pageDescription'
//   ds       — documentStyles (global per-role keys, all nullable)
//   override — the element's override partial (overrides[eid]?.overrides), if any
//   opts     — { defaultVariant = 'M', fallbackColor }
//
// fallbackColor lets the calling component keep its contrast-aware colour
// (white on a dark hero, pinned page text colour, etc.) as the last resort —
// an explicit override or a document-wide pageXColor still wins over it.
export function pageTextStyle(role, ds = {}, override = {}, opts = {}) {
  const base = ROLE_BASE[role] || ROLE_BASE.pageTitle;
  const k = GLOBAL_KEYS[role] || GLOBAL_KEYS.pageTitle;
  const o = override || {};
  const { defaultVariant = 'M', fallbackColor } = opts;

  const baseSize = ds[k.size] ?? base.fontSize;
  const variant = o.sizeVariant ?? defaultVariant ?? 'M';
  const scale = SIZE_SCALE[variant] ?? 1;
  const own = o.fontSize != null
    ? (typeof o.fontSize === 'number' ? o.fontSize : parseFloat(o.fontSize) || baseSize)
    : Math.round(baseSize * scale);
  // Kort catalog-text-size-global: the catalog's Textstorlek (`cardTextScale`) scales every
  // page text too, after S/M/L and a precise px. Absent = byte-identical to before.
  const docScale = ds.cardTextScale == null ? 1 : Math.min(2, Math.max(0.5, Number(ds.cardTextScale) || 1));
  const fontSize = docScale === 1 ? own : Math.round(own * docScale);

  const style = {
    fontFamily: o.fontFamily || ds[k.family] || familyFallback(role, ds),
    fontSize,
    fontWeight: String(o.fontWeight ?? ds[k.weight] ?? base.fontWeight),
    color: o.color || ds[k.color] || fallbackColor || base.color,
    letterSpacing: o.letterSpacing ?? base.letterSpacing,
    textTransform: base.textTransform,
    lineHeight: o.lineHeight != null ? Number(o.lineHeight) : base.lineHeight,
  };
  if (role === 'pageDescription') {
    style.fontStyle = o.fontStyle || ds[k.style] || 'normal';
  }
  return style;
}
