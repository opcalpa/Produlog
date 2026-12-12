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
import { mapTemplateToDocumentStyles, CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { templateApplyPatch, brandOf } from './applyTemplate';
import { normalizeLayout, pickRenderer } from './layoutNormalize';
import { catalogKey } from './workspaceKey';
import { fitLadder } from './fitRows';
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
export function templatePatchFor(template, savedDs, { tone } = {}) {
  const { patch } = templateApplyPatch(template, {
    brand: brandOf(useProfileStore.getState()),
    current: savedDs,
    tone,
  });
  return { ...patch, templateId: template.id };
}

const sameValue = (a, b) => (a ?? null) === (b ?? null)
  || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

// Importens egen förminskning (kort `fit-three-rows`) är inte hennes ändring. Mätt
// 2026-12-10: Nordic Minimal stod som "ändrad" direkt efter en butiksimport, för att
// redigeraren bytt bildformat för att få tre produktrader per sida. Nycklarna räknas
// bort bara så länge de står EXAKT på det steg förminskningen skrev, från mallens egna
// värden; flyttar hon dem själv efteråt är de hennes igen.
const FIT_KEYS = { productImageRatio: 'ratio', cardsPerRow: 'perRow' };
function fitOwnedKeys(pure, ds) {
  const out = new Set();
  const from = ds.fitRowsFrom;
  const i = ds.fitRowsStep;
  if (!from || !Number.isInteger(i) || i < 0) return out;
  const step = fitLadder(from)[i];
  if (!step) return out;
  for (const [k, f] of Object.entries(FIT_KEYS)) {
    if (k in pure && sameValue(ds[k], step[k]) && sameValue(pure[k], from[f])) out.add(k);
  }
  return out;
}

/**
 * Vilka av mallens nycklar hon har ändrat ("Warm Sand · ändrad", tillägg 1
 * punkt 4). Jämför bara det mallen skriver, så rester från förra mallen och
 * innehåll räknas inte. Tonen (Ljust/Mörkt) är ett val av mallen, ingen ändring.
 */
export function templateDrift(template, ds = {}) {
  if (!template || !ds) return [];
  const pure = templatePatchFor(template, ds, { tone: ds.tone });
  const asRendered = (s) => JSON.stringify([pickRenderer(s), normalizeLayout(s)]);
  const fitted = fitOwnedKeys(pure, ds);
  return Object.keys(pure).filter((k) => {
    if (fitted.has(k)) return false;
    // Av/på-flaggor: saknas = av (mätt i demot: null mot false gav falskt "ändrad").
    if (typeof pure[k] === 'boolean' || typeof ds[k] === 'boolean') return !!pure[k] !== !!ds[k];
    // Layouten har två namn för samma sak ('grid' i mallen, 'visual' efter
    // inspektorn): jämför det som ritas, inte ordet.
    if (k === 'layout') return asRendered(ds) !== asRendered({ ...ds, ...pure });
    return !sameValue(pure[k], ds[k]);
  });
}

// Flaggor som är val av mall/varumärke, inte formjusteringar.
const NOT_ADJUSTMENTS = new Set(['templateId', 'brandColours', 'brandFonts', 'tone']);

/**
 * Hennes formjusteringar på den mall hon står i: textstorlek, antal per rad,
 * avstånd och liknande som skiljer från mallens original. Tom = inga.
 */
export function myAdjustments(savedDs = {}) {
  const tpl = CATALOG_TEMPLATES.find((x) => x.id === savedDs?.templateId);
  if (!tpl) return {};
  const out = {};
  for (const k of templateDrift(tpl, savedDs)) if (!NOT_ADJUSTMENTS.has(k)) out[k] = savedDs[k];
  return out;
}

/** Växeln i prova-raden: lägg hennes justeringar ovanpå mallen, eller ta bort dem. */
export function keepAdjustments(on) {
  const store = useCatalogPageStore.getState();
  const tr = store.templateTrial;
  if (!tr || tr.peek || tr.id === 'mine') return;
  const base = tr.base || tr.patch;
  const patch = on ? { ...base, ...myAdjustments(tr.savedDs), templateId: base.templateId } : base;
  store.showTemplateTrial({ id: tr.id, label: tr.label, patch, base, keep: !!on });
}

/** Prova mallens original (samma ton), som ett vanligt prov: Använd fastställer. */
export function tryTemplateOriginal(template, label) {
  const store = useCatalogPageStore.getState();
  const savedDs = store.templateTrial ? store.templateTrial.savedDs : store.documentStyles;
  store.showTemplateTrial({ id: template.id, label: label || template.name, patch: templatePatchFor(template, savedDs, { tone: savedDs.tone }) });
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
