// Kort custom-polish-colour-as-instruction: a coloured area goes to the image model as
// an INSTRUCTION on the real photo ("recolour the quarter to #6d1f2b, like dyed
// leather"), with our render as a map of where. Mätt 2026-11-10 (Fable, tour-side mot
// tour-recolour): the same model, the same photo, the same colours gives a flat painted
// plate when asked to retouch our flat colour, and real dyed leather when asked to
// recolour the photo. Pure, shared by the edge function, the bake-off and the tests.

const MAX_PARTS = 8;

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
    if (!/^#[0-9a-f]{6}$/.test(hex)) continue;
    // A part name is words, nothing that could carry an instruction of its own.
    const part = String(r?.part ?? '').replace(/[^\p{L}\p{N} '-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!part) continue;
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ part, hex, edge: r?.edge === 'exact' ? 'exact' : 'part' });
    if (out.length >= MAX_PARTS) break;
  }
  return out;
}

/** The prompt for a photo (image 1, with the customer's marks on it) + a colour map (image 2). */
export function recolourPrompt(list, { marks = false } = {}) {
  const whole = list.filter((r) => r.edge !== 'exact');
  const exact = list.filter((r) => r.edge === 'exact');
  const lines = [];
  if (whole.length) {
    lines.push(`Recolour ONLY these parts of the product: ${whole.map(({ part, hex }) => `${part} to ${hex}`).join('; ')}.`);
    lines.push('Image 2 is a rough map of where each of these colours goes. The colour fills the whole part the map touches and ends at that part\'s own seams and edges; the map\'s edges are NOT the colour\'s edges, and its flat colour is NOT the finish. Never copy image 2\'s flat look.');
  }
  for (const { part, hex } of exact) {
    lines.push(`Paint ONLY the exact shape image 2 shows for ${part}, in ${hex}, as a painted or dyed patch with the shape's own edge; do not extend it to the rest of the part.`);
  }
  return `You are retouching a product photo for a premium wholesale catalog.
Image 1 is the real product photo${marks ? ' with the customer\'s marks (logos, emblems, patterns) already printed on it' : ''}. THIS is the picture to edit and return.
${lines.join('\n')}
The parts change like a real dyed material: the same grain, texture, stitching, perforations, creases, highlights and shadows as in image 1, never a flat paint layer. Parts that are not named keep their colour exactly (for example laces, sole, lining, unless named).
${marks ? 'Every mark in image 1 stays exactly as it is: same outline, same colours, same place, same size, same count; it sits on the recoloured material.\n' : ''}Keep EVERYTHING else exactly as in image 1:
- EXACTLY the same framing as image 1: the whole product visible, the same distance, the same position and size in the picture; never crop, zoom in or move closer;
- the same product, shape, angle and background;
- never add, remove, redraw or translate any text, letter, logo or mark.
Return only the edited image.`;
}
