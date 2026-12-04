// Kort custom-polish-colour-as-instruction: a coloured area goes to the image model as
// an INSTRUCTION on the real photo ("recolour the quarter to #6d1f2b, like dyed
// leather"), with our render as a map of where. Mätt 2026-11-10 (Fable, tour-side mot
// tour-recolour): the same model, the same photo, the same colours gives a flat painted
// plate when asked to retouch our flat colour, and real dyed leather when asked to
// recolour the photo. Pure, shared by the edge function, the bake-off and the tests.

const MAX_PARTS = 8;

/**
 * Kort custom-area-material (mätt 2026-11-12, tour-material: lack 3/3, mocka 3/3 with the
 * photo as image 1 and one line naming the part and the material): the finishes an area can
 * change to, grouped by surface. The key travels; only this text reaches the model.
 */
export const MATERIALS = Object.freeze({
  smooth: 'smooth leather: a fine even surface with a soft satin sheen and almost no grain',
  patent: 'glossy patent leather: high gloss, sharp crisp reflections of the studio light, a perfectly smooth surface with no grain',
  grained: 'grained tumbled leather: a visible pebbled grain and a soft matte sheen',
  canvas: 'cotton canvas: a visible woven texture, matte',
  mesh: 'technical mesh: an open breathable knit with small holes, matte',
  suede: 'suede: a soft matte napped surface with fine fibres and no shine',
  nubuck: 'nubuck: a very fine velvety nap, matte, smoother than suede',
});

/**
 * Kort custom-pattern-as-instruction (mätt 2026-12-04, sko/mugg/förkläde): a generic pattern on an
 * area whose Kant is Söm goes as an instruction on the clean photo, never as pixels in image 1. The
 * key travels; only this text reaches the model.
 */
export const PATTERN_TILES = Object.freeze({ stripes: 'stripes', waves: 'wavy stripes', checks: 'checks', dots: 'dots', diamonds: 'diamonds' });

const hexOf = (v) => { const h = String(v ?? '').trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(h) ? h : ''; };
/** { tile, a, b? } with a known tile and at least one colour, else null. */
function cleanPattern(raw) {
  if (!raw || !Object.hasOwn(PATTERN_TILES, String(raw.tile ?? ''))) return null;
  const a = hexOf(raw.a); const b = hexOf(raw.b);
  if (!a) return null;
  return { tile: String(raw.tile), a, ...(b && b !== a ? { b } : {}) };
}

/**
 * The client's list → at most 8 { part, hex, edge } with a short name and a #rrggbb colour; [] when
 * nothing usable. Kort custom-recolour-edge-to-prompt: edge 'exact' = paint only the shape on the
 * map (the area's Kant = Tryckt); anything else = 'part', the whole part to its seams.
 */
export function cleanRecolour(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const r of raw) {
    const hex = String(r?.hex ?? '').trim().toLowerCase();
    const material = Object.hasOwn(MATERIALS, String(r?.material ?? '')) ? String(r.material) : '';
    // A colour, a new material, or both; neither = nothing to ask for.
    const okHex = /^#[0-9a-f]{6}$/.test(hex);
    const pattern = cleanPattern(r?.pattern);
    if (!okHex && !material && !pattern) continue;
    // A part name is words, nothing that could carry an instruction of its own.
    const part = String(r?.part ?? '').replace(/[^\p{L}\p{N} '-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!part) continue;
    const key = part.toLowerCase();
    if (seen.has(key)) {
      // The same part with a colour and a pattern: the pattern joins the colour's entry.
      const prev = out.find((o) => o.part.toLowerCase() === key);
      if (pattern && prev && !prev.pattern) prev.pattern = pattern;
      continue;
    }
    seen.add(key);
    out.push({ part, ...(okHex ? { hex } : {}), edge: r?.edge === 'exact' && !pattern ? 'exact' : 'part', ...(material ? { material } : {}), ...(pattern ? { pattern } : {}) });
    if (out.length >= MAX_PARTS) break;
  }
  return out;
}

/** The prompt for a photo (image 1, with the customer's marks on it) + a colour map (image 2). */
/** Kort custom-ai-colours-only-what-was-drawn: the guard against invented panels (exported for the test). */
export const SEAM_RULE = 'A seam only counts if image 1 shows it. Where image 1 shows no seam or edge near a part\'s shape on the map, the shape on the map IS the edge. Never add a seam, panel, stitch line, stripe or trim that image 1 does not have.';

export function recolourPrompt(list, { marks = false } = {}) {
  const coloured = list.filter((r) => r.hex);
  const whole = coloured.filter((r) => r.edge !== 'exact');
  const exact = coloured.filter((r) => r.edge === 'exact');
  const lines = [];
  if (whole.length) {
    lines.push(`Recolour ONLY these parts of the product: ${whole.map(({ part, hex }) => `${part} to ${hex}`).join('; ')}.`);
    lines.push('Image 2 is a rough map of where each of these colours goes. The colour fills the whole part the map touches and ends at that part\'s own seams and edges; the map\'s edges are NOT the colour\'s edges, and its flat colour is NOT the finish. Never copy image 2\'s flat look.');
  }
  // Kort custom-ai-colours-only-what-was-drawn (ux-rond 2026-11-12b): with no seam in the photo the
  // model invented a whole panel to fit the part's name. A seam only counts where image 1 shows it.
  if (whole.length || list.some((r) => r.material || r.pattern)) lines.push(SEAM_RULE);
  for (const { part, hex } of exact) {
    lines.push(`Paint ONLY the exact shape image 2 shows for ${part}, in ${hex}, as a painted or dyed patch with the shape's own edge; do not extend it to the rest of the part.`);
  }
  // Kort custom-area-material: one line per part that changes material, after its colour.
  const changed = list.filter((r) => r.material && MATERIALS[r.material]);
  for (const { part, hex, material } of changed) {
    lines.push(`Change the material of ${part} to ${MATERIALS[material]}. ${hex ? `Its colour is ${hex}.` : 'Keep its colour.'} It ends at the part's own seams; the parts around it keep their own material.`);
  }
  // Kort custom-pattern-as-instruction: the pattern printed into the part, after its colour and material.
  for (const { part, pattern } of list.filter((r) => r.pattern)) {
    const { tile, a, b } = pattern;
    lines.push(`Also print a pattern on ${part}: the ${PATTERN_TILES[tile]} image 2 shows there, in ${b ? `${a} and ${b}` : a}, with the same shape, size and direction as on the map. It is printed into the material: it follows the part's surface and curve, takes the same texture, folds, highlights and shadows as image 1, and ends at the part's own edges; it never covers other parts. The map's shape is NOT the print's edge and its flat colour is NOT the finish.`);
  }
  const sameMaterial = changed.length ? 'Recoloured parts without a new material change like a real dyed material, and every other part keeps its own material' : 'The parts change like a real dyed material';
  return `You are retouching a product photo for a premium wholesale catalog.
Image 1 is the real product photo${marks ? ' with the customer\'s marks (logos, emblems, patterns) already printed on it' : ''}. THIS is the picture to edit and return.
${lines.join('\n')}
${sameMaterial}: the same grain, texture, stitching, perforations, creases, highlights and shadows as in image 1, never a flat paint layer. Parts that are not named keep their colour exactly (for example laces, sole, lining, unless named).
${marks ? 'Every mark in image 1 stays exactly as it is: same outline, same colours, same place, same size, same count; it sits on the recoloured material.\n' : ''}Keep EVERYTHING else exactly as in image 1:
- EXACTLY the same framing as image 1: the whole product visible, the same distance, the same position and size in the picture; never crop, zoom in or move closer;
- the same product, shape, angle and background;
- never add, remove, redraw or translate any text, letter, logo or mark.
Return only the edited image.`;
}
