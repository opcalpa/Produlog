// Kort custom-share-page-sells (Calle 2026-11-12, Goatlane → Gustav): the pure parts of the
// sales page. The title a custom product gets, how the page follows the brand, and the two ways
// the link reaches the customer through the sender's OWN mail (no mail server of ours: mail
// from a Produlog address lands in spam and the answer goes to the wrong place).

import { resolveSwatch } from '../colorNames.js';

/** "Tour Classic White/Navy" → "Tour Classic": trailing words that are all colours go. */
export function stripColourWords(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  const isColour = (w) => {
    const parts = w.split(/[/&+,-]/).filter(Boolean);
    return parts.length > 0 && parts.every((x) => resolveSwatch(x).hex);
  };
  while (words.length > 1 && isColour(words[words.length - 1])) words.pop();
  return words.join(' ');
}

/** The default title: the product without its colour, "× the customer" (fashion's word for a collaboration). */
export function customTitle(originName, customer) {
  const base = stripColourWords(originName);
  const c = String(customer || '').trim();
  if (!base) return c;
  return c ? `${base} × ${c}` : base;
}

const lum = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

const SYSTEM_DEFAULTS = new Set(['', 'arial', 'helvetica', 'system-ui']);

const ratio = (a, b) => { const la = lum(a); const lb = lum(b); if (la == null || lb == null) return 21; const [hi, lo] = la > lb ? [la, lb] : [lb, la]; return (hi + 0.05) / (lo + 0.05); };

/** Text that reads on the paper: the brand's own when it has 4.5:1, else near-black or white. */
export function readableInk(paper, ink) {
  if (ink && ratio(paper, ink) >= 4.5) return ink.toLowerCase();
  return (lum(paper) ?? 1) > 0.4 ? '#111111' : '#ffffff';
}

/**
 * Kort share-page-wears-the-brand (mätt 2026-11-12: Goatlanes palett var förvalets platshållare,
 * #1a1a2e, och sidan blev blålila): the page wears what the CATALOG renders (documentStyles),
 * never the palette list. A brand nobody styled renders white paper and black text, so the
 * fallback is white (Calle: "Vit får bli default fallback").
 */
export function pageLook({ catalogBgColor, cellColor, headerFontFamily } = {}, { brandColors = [], brandFieldSources = {}, headingFont = '' } = {}) {
  // Kort brand-identity-from-store-url: a paper or text colour a source gave (the store import, a brand
  // read) or the user set is the brand's own and wins; otherwise what the catalog renders.
  const named = (n) => brandColors.find((c) => String(c?.name || '').toLowerCase() === n)?.hex || '';
  if (brandFieldSources.paper && named('background')) catalogBgColor = named('background');
  if (brandFieldSources.text && named('text')) cellColor = named('text');
  const paper = /^#[0-9a-f]{6}$/i.test(String(catalogBgColor || '')) ? catalogBgColor.toLowerCase() : '#ffffff';
  // Kort profile-drawer-everywhere-and-polished: the brand's own heading font wins over a catalog's.
  const font = String(headingFont || headerFontFamily || '').trim();
  return {
    paper,
    ink: readableInk(paper, /^#[0-9a-f]{6}$/i.test(String(cellColor || '')) ? cellColor : ''),
    font: SYSTEM_DEFAULTS.has(font.toLowerCase()) ? '' : font,
  };
}

/** Old pages: `look.bg` (dark, white text) or no look at all (the first dark page). */
export function lookOf(p) {
  const l = p?.look || {};
  if (l.paper) return { paper: l.paper, ink: readableInk(l.paper, l.ink), font: l.font || '' };
  return { paper: l.bg || '#0d0d0f', ink: '#ffffff', font: l.font || '' };
}

/** "Hälflik: Lack" lines → [{ label, value }], at most four; a line without ":" is a value alone. */
export function parseDetails(text) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 4).map((l) => {
    const i = l.indexOf(':');
    return i > 0 ? { label: l.slice(0, i).trim().slice(0, 30), value: l.slice(i + 1).trim().slice(0, 80) } : { label: '', value: l.slice(0, 80) };
  });
}

/** "https://www.goatlane.com/sv" → "goatlane.com". */
export function hostOf(url) {
  try { return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** The sender's own mail program, with the title, the message and the link filled in. */
export function mailtoHref({ title, message, url }) {
  const body = [String(message || '').trim(), url].filter(Boolean).join('\n\n');
  return `mailto:?subject=${encodeURIComponent(title || '')}&body=${encodeURIComponent(body)}`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * A block to paste into Gmail or Outlook: the message, the picture (a public address: mail
 * programs drop data: images) linking to the page, and the title as a link.
 */
export function mailHtml({ title, message, url, imageUrl }) {
  const msg = String(message || '').trim();
  return [
    msg ? `<p>${esc(msg).replace(/\n/g, '<br>')}</p>` : '',
    imageUrl ? `<p><a href="${esc(url)}"><img src="${esc(imageUrl)}" alt="${esc(title)}" width="480" style="max-width:100%;height:auto;border:0"></a></p>` : '',
    `<p><a href="${esc(url)}">${esc(title || url)}</a></p>`,
  ].join('');
}

export function mailText({ title, message, url }) {
  return [String(message || '').trim(), title, url].filter(Boolean).join('\n\n');
}

/**
 * Kort share-page-swatches-you-choose (Calle 2026-11-12: "Area 1" stod på säljsidan): a part still
 * carrying the name the studio gave it ("Area 3", "Yta 2", in whatever language it was made) is ours,
 * not the seller's, and never reaches the customer. `words` = the studio's word for a part, per language.
 */
export function isPlaceholderZoneName(name, words = []) {
  const n = String(name || '').trim();
  if (!n) return true;
  const m = /^(.+?)\s+\d+$/.exec(n);
  return !!m && words.some((w) => String(w || '').toLowerCase() === m[1].toLowerCase());
}

/**
 * The colour swatches the sales page can show, one per coloured part, in layer order:
 * { zone, hex, name, material, unnamed, hidden }. The page takes the named, not-hidden ones (at most
 * five); the send dialog shows them all so an unnamed part can be named instead of vanishing.
 */
export function swatchChoices(layers = [], { zoneOf = () => null, productId = '', productName = '', finishName = () => '', words = [], hidden = [] } = {}) {
  const seen = new Set(); const out = [];
  const off = new Set(hidden || []);
  for (const l of layers) {
    if (!l || l.kind !== 'color' || l.hidden || !l.color || seen.has(l.zone)) continue;
    seen.add(l.zone);
    const z = zoneOf(l.zone);
    const isProduct = l.zone === productId;
    const name = isProduct ? productName : (z?.name || '');
    out.push({ zone: l.zone, hex: l.color, name, material: z?.finish ? finishName(z.finish) || '' : '', unnamed: !isProduct && isPlaceholderZoneName(name, words), hidden: off.has(l.zone) });
  }
  return out;
}

/** What the page shows: named, not crossed out, at most five. */
export const pageSwatches = (choices = []) => choices.filter((c) => !c.unnamed && !c.hidden).slice(0, 5).map(({ hex, name, material }) => ({ hex, name, material }));
