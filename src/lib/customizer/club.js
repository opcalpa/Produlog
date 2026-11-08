// The next club at the fair (korten custom-fair-next-club-swap + custom-fair-colours-from-logo).
// Pure functions on a recipe: the studio wraps each in ONE undo step.

/** Logo ids that visible layers use (a logo layer, or a pattern made of the logo). */
export function logosInUse(recipe) {
  const ids = new Set();
  for (const l of recipe.layers || []) {
    if (l.hidden) continue;
    if (l.kind === 'logo' && l.logo) ids.add(l.logo);
    if (l.kind === 'pattern' && l.tile === 'logo' && l.logo) ids.add(l.logo);
  }
  return ids;
}

/**
 * The new club's logo takes the old one's place everywhere: same position, size and
 * turn, but in its OWN colours (mätt 2026-11-08: the old club's "white" choice turned
 * the new crest's gold white). The old logo leaves `logos` when nothing uses it any
 * more (⌘Z brings the whole recipe back). Returns { recipe, count } (count = layers changed).
 */
export function swapLogo(recipe, oldId, newId) {
  let count = 0;
  const layers = (recipe.layers || []).map((l) => {
    if (l.logo !== oldId || !(l.kind === 'logo' || (l.kind === 'pattern' && l.tile === 'logo'))) return l;
    count++;
    const { tint, tintMode, ...rest } = l; // eslint-disable-line no-unused-vars
    return { ...rest, logo: newId };
  });
  const logos = { ...(recipe.logos || {}) };
  if (!layers.some((l) => l.logo === oldId)) delete logos[oldId];
  return { recipe: { ...recipe, layers, logos }, count };
}

/**
 * The logo's colours on the areas: the largest drawn area gets the logo's main
 * colour, the next area the next one (palette order = colours before neutrals,
 * largest share first). Areas that already have a colour keep their layer and get
 * the new colour; with no colour layers at all, every drawn area gets one.
 * `areaOf(zoneId)` = the area's size in pixels. `makeId()` for new layers.
 * Returns { recipe, count, colours: [{ zone, color }] }.
 */
export function clubColours(recipe, palette, areaOf, makeId) {
  if (!palette?.length) return { recipe, count: 0, colours: [] };
  const zoneIds = (recipe.zones || []).map((z) => z.id);
  const coloured = new Set((recipe.layers || []).filter((l) => l.kind === 'color' && !l.hidden && zoneIds.includes(l.zone)).map((l) => l.zone));
  const targets = (coloured.size ? [...coloured] : zoneIds).sort((a, b) => areaOf(b) - areaOf(a));
  const colourOf = new Map(targets.map((z, i) => [z, palette[i % palette.length]]));
  let count = 0;
  let layers = (recipe.layers || []).map((l) => {
    if (l.kind !== 'color' || l.hidden || !colourOf.has(l.zone)) return l;
    count++;
    return { ...l, color: colourOf.get(l.zone) };
  });
  if (!coloured.size) {
    const fresh = targets.map((z) => ({ id: makeId(), kind: 'color', zone: z, color: colourOf.get(z), opacity: 1, contrast: 1.4 }));
    // Colours go first in their area, under any logo or pattern already there.
    layers = [...fresh, ...layers];
    count = fresh.length;
  }
  return { recipe: { ...recipe, layers }, count, colours: targets.map((z) => ({ zone: z, color: colourOf.get(z) })) };
}
