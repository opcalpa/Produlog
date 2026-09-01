// Per-template image TREATMENT — the lever that makes any photo look
// intentional on a catalog page. A clashing or mediocre user photo is unified
// into the template palette so a cover / special page never depends on the
// photo being good. Shared by the Front, Back, Brand and Season pages so every
// surface of one template treats imagery the same way.
//
// Each entry is a CSS filter string. 'none' (an unknown / unset treatment)
// leaves the user's colours untouched.
export const COVER_TREATMENTS = {
  'warm-duotone': { filter: 'grayscale(1) sepia(0.55) saturate(1.3) brightness(1.04) contrast(1.02)' },
  'mono': { filter: 'grayscale(1) contrast(1.05)' },
  'noir-duotone': { filter: 'grayscale(1) brightness(0.82) contrast(1.12)' },
};

// The CSS filter for a documentStyles' coverImageTreatment, or undefined when
// none is set (keep the photo's real colours).
export function coverImageFilter(ds = {}) {
  return COVER_TREATMENTS[ds.coverImageTreatment]?.filter;
}

// Per-IMAGE colour presets (the "filter gallery" embryo). Each is a base CSS
// filter; 'true' keeps the photo's real colours. Order = how they show in the UI.
export const COVER_COLOR_PRESETS = [
  { key: 'true', label: 'True', filter: '' },
  { key: 'bw', label: 'B&W', filter: 'grayscale(1) contrast(1.05)' },
  { key: 'sepia', label: 'Sepia', filter: 'sepia(0.6) saturate(1.2) brightness(1.03)' },
  { key: 'warm', label: 'Warm', filter: COVER_TREATMENTS['warm-duotone'].filter },
  { key: 'cool', label: 'Cool', filter: 'saturate(1.1) brightness(1.02) contrast(1.02) hue-rotate(-12deg)' },
  { key: 'noir', label: 'Noir', filter: COVER_TREATMENTS['noir-duotone'].filter },
];
const PRESET_MAP = Object.fromEntries(COVER_COLOR_PRESETS.map((p) => [p.key, p.filter]));

// Vilka presets som HAR ett katalogbrett motsvarande värde (`coverImageTreatment`).
// Sepia och Cool saknar ett — de finns bara per bild. De döljs därför i
// "Alla sidor"-läget i stället för att uppfinna två nya mallvärden som ingen
// mall sätter och som `tpl-one-vocabulary` sedan skulle behöva städa bort
// (`tpl-treatment-all-pages`, spec §9 S6).
// 'none' och inte '' för "obehandlad": det är ordet mallarna redan skriver
// (catalogTemplates.js), och två stavningar av samma tillstånd är precis den
// dubblering paritetsgrinden ska förhindra. coverImageFilter behandlar båda
// likadant — okänd nyckel ger inget filter.
export const PRESET_TO_TREATMENT = {
  true: 'none',
  bw: 'mono',
  warm: 'warm-duotone',
  noir: 'noir-duotone',
};
export const CATALOG_PRESET_KEYS = Object.keys(PRESET_TO_TREATMENT);

// Which preset the template's catalog-wide treatment corresponds to, so the
// Color popup can show the ACTIVE look (e.g. "Warm") instead of "True" when a
// page has no per-image override yet.
export function templatePresetKey(ds = {}) {
  switch (ds.coverImageTreatment) {
    case 'warm-duotone': return 'warm';
    case 'mono': return 'bw';
    case 'noir-duotone': return 'noir';
    default: return 'true';
  }
}

// Build the per-image CSS filter from a colour override `c`:
//   { preset, sat, warm, bright, contrast }  — all optional.
// A per-image setting OVERRIDES the template-wide treatment. When `c` is unset
// the photo inherits the template treatment (coverImageFilter).
export function coverImageFilterFor(ds = {}, c) {
  const hasCustom = c && (c.preset
    || (c.sat != null && c.sat !== 100)
    || (c.warm != null && c.warm !== 0)
    || (c.bright != null && c.bright !== 100)
    || (c.contrast != null && c.contrast !== 100));
  if (!hasCustom) return coverImageFilter(ds);

  const parts = [];
  // Base look: an explicit preset wins; 'true' clears it; otherwise inherit the
  // template treatment as the starting point for the fine sliders.
  if (c.preset === 'true') { /* no base */ }
  else if (c.preset && PRESET_MAP[c.preset]) { if (PRESET_MAP[c.preset]) parts.push(PRESET_MAP[c.preset]); }
  else { const base = coverImageFilter(ds); if (base) parts.push(base); }

  if (c.sat != null && c.sat !== 100) parts.push(`saturate(${c.sat}%)`);
  if (c.bright != null && c.bright !== 100) parts.push(`brightness(${c.bright}%)`);
  if (c.contrast != null && c.contrast !== 100) parts.push(`contrast(${c.contrast}%)`);
  if (c.warm != null && c.warm !== 0) {
    if (c.warm > 0) parts.push(`sepia(${(c.warm / 100 * 0.6).toFixed(3)})`);
    else parts.push(`hue-rotate(${Math.round(c.warm * 0.5)}deg)`);
  }
  return parts.length ? parts.join(' ') : undefined;
}

// True when a per-image colour override `c` actually carries a setting (any
// preset or a moved slider) — i.e. the user has chosen to override.
export function hasImageColor(c) {
  return !!(c && (c.preset
    || (c.sat != null && c.sat !== 100)
    || (c.warm != null && c.warm !== 0)
    || (c.bright != null && c.bright !== 100)
    || (c.contrast != null && c.contrast !== 100)));
}

// Tone-only CSS filter for a STANDALONE image (a product photo) — no cover
// template base. Reuses the same preset+slider engine as covers. Returns '' for
// an explicit "True"/neutral override (caller treats '' as "no tone, override
// the catalog-wide look"), or undefined when `c` carries nothing.
export function imageColorFilter(c) {
  if (!hasImageColor(c)) return undefined;
  return coverImageFilterFor({}, c) || '';
}
