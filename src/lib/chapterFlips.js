// chapterFlips.js — "Gör kapitlet mer →" (kort `template-building-blocks-flip`).
//
// En FLIP byter ett kapitels FORM till en annan malls form, och lämnar
// identiteten (papper, typsnitt, accent) orörd. Motorn under finns redan:
// `documentStyles.chapterStyles[nyckel]` + `chapter-scoped-layout`.
//
// 🔑 KANDIDATERNA ÄR DE MEST OLIKA, INTE DE NÄRMASTE. Första versionen av
// kortet sa "de tre närmaste formerna" — men närmast i DNA-avstånd betyder mest
// LIKT, alltså en skillnad man knappt ser. Det är precis det Calle inte vill ha
// ("inte ha snarlika templates man knappt känner skillnad på"). En flip ska
// synas: minst tre formaxlar måste skilja, annars visas den inte alls.
import { CATALOG_TEMPLATES } from '../data/catalogTemplates';
import { CHAPTER_STYLE_KEYS } from './chapters';

// Formaxlarna — samma familj som template-DNA:t mäter, men bara de som ett
// KAPITEL får äga. Papper, typsnitt och accent står utanför med flit: de är
// identitet och byts aldrig av en flip.
export function formAxesOf(styles = {}) {
  const row = Number(styles.rowGap) || 0;
  const col = Number(styles.columnGap) || 0;
  const sec = Number(styles.sectionSpacing) || 0;
  const airiness = (row + col) / 2 + sec / 2;
  return {
    layout: styles.layout || 'cards',
    perRow: styles.layout === 'table' || styles.layout === 'editorial' ? '-' : String(styles.cardsPerRow ?? 3),
    density: airiness < 20 ? 'tight' : airiness < 34 ? 'normal' : airiness < 44 ? 'airy' : 'expansive',
    ratio: styles.productImageRatio || '3:4',
    cardDensity: styles.cardDensity || 'normal',
    categoryHeader: styles.categoryHeaderStyle || 'inline',
  };
}

const AXIS_ORDER = ['layout', 'perRow', 'density', 'ratio', 'cardDensity', 'categoryHeader'];

/** Vilka axlar skiljer sig? Returnerar namnen, inte bara ett tal — chippet ska
 *  kunna säga VAD som ändras, inte bara att något gör det. */
export function differingAxes(a, b) {
  const x = formAxesOf(a);
  const y = formAxesOf(b);
  return AXIS_ORDER.filter((k) => x[k] !== y[k]);
}

/** Kapitlets form som en patch — bara de nycklar ett kapitel får äga. */
export function formPatchOf(styles = {}) {
  const patch = {};
  for (const k of CHAPTER_STYLE_KEYS) {
    // Sid-möbler (papper, marginal, miljöbild) ingår i kapitelmodellen men ÄR
    // inte form: en flip ska byta disposition, inte flytta papperet.
    if (k === 'catalogBgColor' || k.startsWith('lifestyle') || k === 'pageMargin') continue;
    if (styles[k] !== undefined) patch[k] = styles[k];
  }
  return patch;
}

/**
 * Kandidater för "Gör kapitlet mer →".
 *
 * @param currentStyles kapitlets EFFEKTIVA stil just nu
 * @param opts.limit    hur många chips (default 3)
 * @param opts.minAxes  hur olik en flip måste vara (default 3)
 * @returns [{ id, name, axes, patch }] — mest olik först
 */
export function flipCandidates(currentStyles = {}, { limit = 3, minAxes = 3 } = {}) {
  const scored = CATALOG_TEMPLATES
    .map((t) => ({
      id: t.id,
      name: t.name,
      // Tabell och editorial står utanför v1 (beslut (c) 2026-08-26): de har
      // egna pagineringsantaganden som kapitel-motorn inte kör än.
      axes: differingAxes(currentStyles, t.styles),
      layout: t.styles.layout,
      patch: formPatchOf(t.styles),
    }))
    .filter((c) => c.layout !== 'table' && c.layout !== 'editorial')
    .filter((c) => c.axes.length >= minAxes);

  scored.sort((a, b) => b.axes.length - a.axes.length || a.id.localeCompare(b.id));
  return scored.slice(0, limit);
}

/**
 * En läsbar rad om vad flippen gör — i kapitlets språk, inte axelnamn.
 * Returnerar i18n-NYCKLAR + värden så anroparen kan översätta; den här modulen
 * ska inte känna till språk.
 */
export function flipSummary(currentStyles, candidateStyles) {
  const from = formAxesOf(currentStyles);
  const to = formAxesOf(candidateStyles);
  const parts = [];
  if (from.perRow !== to.perRow) parts.push({ key: 'flipPerRow', value: to.perRow });
  if (from.ratio !== to.ratio) parts.push({ key: 'flipRatio', value: to.ratio });
  if (from.density !== to.density) parts.push({ key: `flipDensity_${to.density}` });
  if (from.layout !== to.layout) parts.push({ key: `flipLayout_${to.layout}` });
  return parts;
}
