// chapterFlips.js — "Gör kapitlet mer →" (kort `template-building-blocks-flip`).
//
// En FLIP byter ett kapitels DISPOSITION och lämnar identiteten (papper,
// typsnitt, accent) orörd. Motorn under finns redan:
// `documentStyles.chapterStyles[nyckel]` + `chapter-scoped-layout`.
//
// 🔑 KÄLLAN ÄR DISPOSITIONSBIBLIOTEKET, INTE MALLARNA. Första versionen tog
// kandidater ur mallarnas form — och mallarna skiljer sig nästan bara på
// identitet plus tre tal, så när identiteten skalades bort återstod "per rad ·
// bildformat". Calle såg det direkt ("i princip bara antal bilder per rad").
// Dispositionerna (src/data/dispositions.js) är namngivna, verklighetsbaserade
// upplägg — det är dem man vill flippa mellan.
//
// Kandidaterna är de mest OLIKA, inte de närmaste: närmast i formavstånd
// betyder en skillnad man knappt ser, precis det Calle inte vill ha.
import { ENGINE_DISPOSITIONS } from '../data/dispositions';
import { CHAPTER_STYLE_KEYS } from './chapters';

// Formaxlarna ett KAPITEL får äga. Papper, typsnitt och accent står utanför
// med flit: de är identitet och byts aldrig av en flip.
export function formAxesOf(styles = {}) {
  const row = Number(styles.rowGap) || 0;
  const col = Number(styles.columnGap) || 0;
  const sec = Number(styles.sectionSpacing) || 0;
  const airiness = (row + col) / 2 + sec / 2;
  const layout = styles.layout || 'cards';
  return {
    layout,
    perRow: layout === 'table' || layout === 'editorial' ? '-' : String(styles.cardsPerRow ?? 3),
    density: airiness < 20 ? 'tight' : airiness < 34 ? 'normal' : airiness < 44 ? 'airy' : 'expansive',
    ratio: styles.productImageRatio || '3:4',
    cardDensity: styles.cardDensity || 'normal',
    categoryHeader: styles.categoryHeaderStyle || 'inline',
    featured: styles.featuredMode || 'none',
    lifestyle: styles.lifestyleEnabled ? `${styles.lifestyleEdge || 'right'}` : 'off',
  };
}

// `categoryHeader` står UTANFÖR med flit (Calle 2026-11-03, se formPatchOf):
// en flip byter inte bandet, så en axel den inte ändrar får inte räknas som
// skillnad eller stå i chippets titel.
const AXIS_ORDER = ['layout', 'perRow', 'density', 'ratio', 'cardDensity', 'featured', 'lifestyle'];

/** Vilka axlar skiljer sig? Namnen, inte bara ett tal — chippet ska kunna
 *  säga VAD som ändras. */
export function differingAxes(a, b) {
  const x = formAxesOf(a);
  const y = formAxesOf(b);
  return AXIS_ORDER.filter((k) => x[k] !== y[k]);
}

/** En dispositions form som kapitel-patch — bara nycklar ett kapitel får äga,
 *  och aldrig papper/marginal (en flip byter upplägg, inte papperet). */
export function formPatchOf(form = {}) {
  const patch = {};
  for (const k of CHAPTER_STYLE_KEYS) {
    // Papper och marginal är sid-möbler, miljöbilden är ett TILLÄGG — ingen av
    // dem är upplägget. En flip byter disposition och lämnar allt annat i fred,
    // så en miljöbild man lagt in i kapitlet överlever att kapitlet blir lookbook.
    if (k === 'catalogBgColor' || k === 'pageMargin' || k.startsWith('lifestyle')) continue;
    // 🔑 BANDET ÄR ETT EGET OBJEKT MED EN EGEN ÄGARE (Calle 2026-11-03,
    // vanbruun + Aesop Clean): "layout till vänster krockar med de högra
    // inställningarna". Mätt: Klassiskt rutnät skrev `categoryHeaderStyle:
    // 'inline'` och bytte tyst hennes Regel mot ett målat band i mallens
    // mörka färg. Hur kapitelrubriken presenteras väljs på rubriken
    // (inspektorns Presentation); ett upplägg byter produkternas disposition
    // och lämnar bandet i fred. Allow-listan i chapters.js behåller nyckeln,
    // så kapitelstilar som redan bär den renderar som förut.
    if (k === 'categoryHeaderStyle') continue;
    if (form[k] !== undefined) patch[k] = form[k];
  }
  return patch;
}

/**
 * Kandidater för "Gör kapitlet mer →".
 *
 * @param currentStyles kapitlets EFFEKTIVA stil just nu
 * @param opts.limit    hur många chips (default 3)
 * @param opts.minAxes  hur olik en flip måste vara (default 3)
 * @returns [{ id, labelKey, descKey, axes, patch }] — mest olik först
 */
export function flipCandidates(currentStyles = {}, { limit = 3, minAxes = 3 } = {}) {
  const scored = ENGINE_DISPOSITIONS
    .map((d) => ({
      id: d.id,
      labelKey: d.labelKey,
      descKey: d.descKey,
      axes: differingAxes(currentStyles, d.form),
      patch: formPatchOf(d.form),
    }))
    .filter((c) => c.axes.length >= minAxes);

  scored.sort((a, b) => b.axes.length - a.axes.length || a.id.localeCompare(b.id));
  return scored.slice(0, limit);
}
