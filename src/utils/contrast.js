// Pick a readable text color for the given background hex.
// Used so the initial-letter placeholder in catalog previews stays legible
// across template palettes — Luxury Noir (#1a1a1a) vs Nordic Minimal (#fff)
// vs warm-grey accents — without hand-tuning each template.

function hexToRgb(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length !== 6) return null;
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

// Relative luminance per WCAG, returns 0..1.
export function luminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1; // assume light if we can't parse
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

// '#ffffff' on dark backgrounds, '#1a1a1a' on light ones.
export function pickTextColor(bgHex, { lightColor = '#ffffff', darkColor = '#1a1a1a' } = {}) {
  return luminance(bgHex) < 0.45 ? lightColor : darkColor;
}

// Contrast guard: keep an EXPLICIT text color only if it's actually readable
// against its background — otherwise fall back to pickTextColor. Protects
// against mismatched stored styles (e.g. a light template's dark cell text
// surviving onto a dark cell bg left behind by an earlier theme). Non-hex
// backgrounds (transparent, gradients) skip the guard — we can't judge them.
export function ensureReadable(textHex, bgHex, opts) {
  if (!hexToRgb(bgHex)) return textHex || undefined;
  if (!textHex || !hexToRgb(textHex)) return pickTextColor(bgHex, opts);
  const lt = luminance(textHex);
  const lb = luminance(bgHex);
  const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
  return ratio < 2.5 ? pickTextColor(bgHex, opts) : textHex;
}

// Pick a placeholder accent that contrasts with the page bg while staying
// muted — used so the initial-letter circle is visible on both light and
// dark catalogs without needing a per-template override.
export function pickPlaceholderAccent(pageBgHex, fallbackAccent) {
  const lum = luminance(pageBgHex);
  if (lum < 0.25) return '#4b5563'; // dark page: mid-grey circle, contrasts with #1a1a1a
  if (lum > 0.85) return fallbackAccent || '#cbd5e1'; // light page: soft slate
  return fallbackAccent || '#9ca3af'; // mid-toned page
}
