// Kort custom-pattern-as-instruction (mätt 2026-12-04, Nano Banana Pro, sko/mugg/förkläde):
// a pattern painted into image 1 comes back as a flat sticker, because the model barely
// touches image 1's pixels. Sent as an INSTRUCTION on the clean photo (our render only maps
// where), the print follows the shoe's panel and wraps the mug. Only on an area whose Kant
// is Söm or Mjuk: with Kant = Tryckt the user asked for exactly the drawn shape, and the
// instruction gave the same flat patch as today (2/2 on the shoe), so it stays pixels.
// Logos and logo tiles are the customer's marks and always stay pixels.
import { GENERIC_TILES } from './pattern.js';

const isGeneric = (name) => !name || /^(yta|area|del|part)\s*\d+$/i.test(name);
const TILE_WORDS = { stripes: 'stripes', waves: 'wavy stripes', checks: 'checks', dots: 'dots', diamonds: 'diamonds' };

/** The visible pattern layers that go to the AI as words instead of pixels. */
export function instructedPatterns(recipe) {
  const zones = new Map((recipe?.zones || []).map((z) => [z.id, z]));
  return (recipe?.layers || []).filter((l) => {
    if (l.hidden || l.kind !== 'pattern' || !GENERIC_TILES.includes(l.tile)) return false;
    const z = zones.get(l.zone);
    return !!z && z.edge !== 'print';
  });
}

/** One recolour entry per area (the topmost pattern wins): { part, edge: 'part', pattern: { tile, a, b? } }. */
export function patternEntries(recipe) {
  const byZone = new Map();
  for (const l of instructedPatterns(recipe)) byZone.set(l.zone, l);
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
  const out = [];
  for (const l of byZone.values()) {
    const a = hex(l.colorA);
    if (!a) continue;
    const b = hex(l.colorB);
    const name = String((recipe.zones || []).find((z) => z.id === l.zone)?.name || '').trim();
    out.push({ part: isGeneric(name) ? `the part with the ${TILE_WORDS[l.tile]} in image 2` : name, edge: 'part', pattern: { tile: l.tile, a, ...(b && b !== a ? { b } : {}) } });
  }
  return out;
}
