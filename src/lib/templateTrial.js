// Mallarnas skillnad och prova-läget (kort template-journey-preview-revert,
// dom 2026-12-01 + tillägg 3 2026-12-02).
//
// 1. `templateFormParts` säger vad en mall FAKTISKT ändrar, räknat ur samma
//    nycklar som katalogen ritas av: ton, form och versaler. Raden under
//    namnet byggs av den, aldrig handskriven, så elva mallar går att jämföra
//    och svenska och engelska kan inte glida isär.
// 2. Prova-läget: storen visar mallen (`showTemplateTrial`) men sparar den
//    fastställda stilen tills Använd. "Min version" är den stil hon hade
//    innan hon senast använde en annan mall, sparad per katalog.
import { mapTemplateToDocumentStyles } from '../data/catalogTemplates';
import { templateApplyPatch, brandOf } from './applyTemplate';
import { normalizeLayout, pickRenderer } from './layoutNormalize';
import { catalogKey } from './workspaceKey';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';

function luminance(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return 1;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** { tone: 'dark'|'light'|'white', form: 'table'|'editorial'|'grid', per, upper } */
export function templateFormParts(ds = {}) {
  const lum = luminance(ds.catalogBgColor || '#ffffff');
  const tone = lum < 0.3 ? 'dark' : lum > 0.97 ? 'white' : 'light';
  const renderer = pickRenderer(ds);
  const form = renderer === 'table' ? 'table' : renderer === 'editorial' ? 'editorial' : 'grid';
  const per = normalizeLayout(ds).itemsPerRow;
  const upper = ds.productNameTransform === 'uppercase';
  return { tone, form, per, upper };
}

/** "Mörk · 2 stora bilder per rad · VERSALER" i aktivt språk. */
export function templateFormLine(ds, t) {
  const p = templateFormParts(ds);
  const tone = t(p.tone === 'dark' ? 'tplToneDark' : p.tone === 'white' ? 'tplToneWhite' : 'tplToneLight');
  const form = p.form === 'table' ? t('tplFormTable')
    : p.form === 'editorial' ? t('tplFormEditorial')
      : p.per === 2 ? t('tplFormTwo') : p.per >= 4 ? t('tplFormSmall', String(p.per)) : t('tplFormPer', String(p.per));
  return [tone, form, t(p.upper ? 'tplCaseUpper' : 'tplCaseNormal')].join(' · ');
}

/** Raden för en inbyggd mall (genom samma mappning som katalogen). */
export function builtInFormLine(template, t) {
  return templateFormLine(mapTemplateToDocumentStyles(template), t);
}

/** Det ett byte till `template` skriver, räknat från den FASTSTÄLLDA stilen. */
export function templatePatchFor(template, savedDs) {
  const { patch } = templateApplyPatch(template, {
    brand: brandOf(useProfileStore.getState()),
    current: savedDs,
  });
  return { ...patch, templateId: template.id };
}

// ── Min version: en plats per katalog ───────────────────────────────────────
const MINE_PREFIX = 'produlog-my-version:';
export function readMyVersion() {
  try {
    const raw = localStorage.getItem(MINE_PREFIX + catalogKey());
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function writeMyVersion(ds, baseName) {
  try {
    localStorage.setItem(MINE_PREFIX + catalogKey(), JSON.stringify({ ds, baseName: baseName || '', at: Date.now() }));
  } catch { /* fullt lagringsutrymme: Min version är en bekvämlighet */ }
}

/** Patch som gör katalogen EXAKT till `ds` (rester från mallen nollas). */
export function exactPatch(currentDs = {}, ds = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(currentDs), ...Object.keys(ds)])) out[k] = ds[k];
  return out;
}

/** Prova en inbyggd mall, eller Min version (`mine`). `peek` = bara en titt. */
export function tryTemplate(template, label, { peek = false } = {}) {
  const store = useCatalogPageStore.getState();
  const savedDs = store.templateTrial ? store.templateTrial.savedDs : store.documentStyles;
  if (template === 'mine') {
    const mine = readMyVersion();
    if (!mine) return;
    store.showTemplateTrial({ id: 'mine', label, patch: exactPatch(savedDs, mine.ds), peek });
    return;
  }
  store.showTemplateTrial({ id: template.id, label: label || template.name, patch: templatePatchFor(template, savedDs), peek });
}

export function endPeek() {
  useCatalogPageStore.getState().endTemplatePeek();
}

/**
 * Använd: avsluta provet (stilen tillbaka till den fastställda) och lämna
 * patchen till anroparens vanliga mallbyte, så ångra, fältval och toast går
 * samma väg som förut. Min version skrivs = det hon hade innan.
 */
export function commitTrial(applyPatch, baseNameOf) {
  const store = useCatalogPageStore.getState();
  const trial = store.endTemplateTrial();
  if (!trial) return null;
  if (trial.id !== 'mine') writeMyVersion(trial.savedDs, baseNameOf?.(trial.savedDs.templateId) || '');
  applyPatch(trial.patch, trial);
  return trial;
}

export function cancelTrial() {
  return useCatalogPageStore.getState().endTemplateTrial();
}
