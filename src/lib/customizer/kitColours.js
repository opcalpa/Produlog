// Kort custom-kit-site-colours (Calle 2026-11-11, dgk.nu): the customer's colours come
// from the logo AND from the site, and black, white and grey take no place: they are
// always offered anyway (the bar by the picture adds white and black). The person
// picks which are the club's; a coat of arms' red may be the town's, not the club's.

import { hexToRgb } from './paint.js';
import { srgbToLab } from './mask.js';

/** Grey, near-black and near-white: the channels are almost equal. A tinted beige is not. */
export function isNeutral(hex) {
  const [r, g, b] = hexToRgb(hex);
  return Math.max(r, g, b) - Math.min(r, g, b) < 12;
}

const lab = (hex) => srgbToLab(...hexToRgb(hex));
/** Distance in Lab (ΔE76). Under ≈10 a person calls two colours the same. */
export function colourDistance(a, b) {
  const [l1, a1, b1] = lab(a); const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Colours in order, neutrals out, near-duplicates (of each other and of `taken`) out. */
export function distinctColours(list = [], { taken = [], max = 3, minDistance = 10 } = {}) {
  const out = [];
  for (const raw of list) {
    const hex = String(raw || '').toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex) || isNeutral(hex)) continue;
    if ([...taken, ...out].some((t) => colourDistance(t, hex) < minDistance)) continue;
    out.push(hex);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * The two groups the studio shows: the logo's colours, then the site's (minus what the
 * logo already has). When a logo is nothing but black/white/grey, its colours stay, so
 * the row is never empty for a monochrome crest.
 */
export function kitGroups({ logoColours = [], siteColours = [] } = {}) {
  let logo = distinctColours(logoColours);
  if (!logo.length) logo = [...new Set(logoColours.map((c) => String(c).toLowerCase()))].slice(0, 2);
  const site = distinctColours(siteColours, { taken: logo });
  return { logo, site };
}
