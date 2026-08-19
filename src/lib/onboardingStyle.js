import useCatalogPageStore from '../store/useCatalogPageStore';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../data/catalogTemplates';
import { CURATED_PALETTES } from '../data/palettes';
import { mapPaletteToTemplate } from './paletteMapping';

// onboarding-visual-style-presets (Fas 4b): a graphical alternative to typing
// the vibe in words. Each preset sets a template + a curated palette in one
// click via the SAME public engine the manual Design panel uses
// (mapTemplateToDocumentStyles + mapPaletteToTemplate) — the manual path is
// untouched. Built on the 7 archetypes; every choice stays skippable (free-text
// vibe remains primary). Kept out of the component file so Fast Refresh + the
// component/logic split stay clean.
export const STYLE_PRESETS = [
  { id: 'scandi',     labelKey: 'obPresetScandi',     vibeKey: 'obPresetVibeScandi',     vibe: 'clean scandinavian minimal, calm and airy',   templateId: 'nordic-minimal',  paletteId: 'sage-studio' },
  { id: 'editorial',  labelKey: 'obPresetEditorial',  vibeKey: 'obPresetVibeEditorial',  vibe: 'bold editorial magazine, high contrast',       templateId: 'editorial-red',   paletteId: 'editorial-red' },
  { id: 'noir',       labelKey: 'obPresetNoir',       vibeKey: 'obPresetVibeNoir',       vibe: 'dark luxurious premium, elegant noir',         templateId: 'luxury-noir',     paletteId: 'ink-ochre' },
  { id: 'warm',       labelKey: 'obPresetWarm',       vibeKey: 'obPresetVibeWarm',       vibe: 'warm artisan handmade, earthy and natural',    templateId: 'warm-sand',       paletteId: 'warm-mono' },
  { id: 'apothecary', labelKey: 'obPresetApothecary', vibeKey: 'obPresetVibeApothecary', vibe: 'calm apothecary botanical, refined and clean', templateId: 'aesop-clean',     paletteId: 'coastal' },
  { id: 'tokyo',      labelKey: 'obPresetTokyo',      vibeKey: 'obPresetVibeTokyo',      vibe: 'precise modern minimal, technical japanese',   templateId: 'tokyo-precision', paletteId: 'nordic-ink' },
];

// Apply a preset's template + palette via the public document-style engine.
// No-op-safe if the template id is unknown.
export function applyStylePreset(presetId) {
  const preset = STYLE_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  const tmpl = CATALOG_TEMPLATES.find((t) => t.id === preset.templateId);
  if (!tmpl) return;
  const base = mapTemplateToDocumentStyles(tmpl);
  const palette = CURATED_PALETTES.find((p) => p.id === preset.paletteId);
  const { patch } = palette ? mapPaletteToTemplate(palette.colors, tmpl.styles || base) : { patch: {} };
  useCatalogPageStore.getState().setDocumentStyle({ ...base, templateId: tmpl.id, ...patch });
}
