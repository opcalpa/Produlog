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

/**
 * How the page follows the brand: its heading font (when it chose one) and its primary colour
 * as the background when that colour is dark enough for white text. Otherwise the dark default.
 */
export function pageLook({ brandColors, headerFontFamily } = {}) {
  const primary = Array.isArray(brandColors) ? brandColors[0]?.hex : '';
  const l = lum(primary);
  const font = String(headerFontFamily || '').trim();
  return {
    bg: l != null && l < 0.05 ? primary.toLowerCase() : '',
    font: SYSTEM_DEFAULTS.has(font.toLowerCase()) ? '' : font,
  };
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
