// Colour variants block ("färgvarianter") — the colourways a product comes in,
// rendered under the product in the card layouts. Syskon till `AccessoryStrip`:
// samma modell, samma panel-mönster, samma allow-lista i `chapters.js`.
//
// MODELLEN (kort `color-variants-display`, `project_dispositions_model`):
// färgvarianter är ett TILLÄGG på produktobjektet — inte ett upplägg. Det
// komponeras ovanpå vilken disposition som helst och en flip rör det aldrig,
// precis som tillbehören och miljöbilden.
//
// Tre visningslägen (`documentStyles.colorVariantsDisplay`):
//   'dots'  — prickar/kvadrater (dagens läge, default)
//   'named' — prick + namn ("● Sand  ● Ecru"), HAY/Tekla-mönstret
//   'text'  — ren text ("Finns i: Sand, Ecru") för den kalla mallfamiljen,
//             där prickar bryter tystnaden
//
// 🔑 'thumbs' (miniatyr per färg) STRÖKS ur v1 efter mätning 2026-08-26:
// `useImageLookup` är `Map(roll → Map(sku → ETT src))`. Det finns alltså EN
// variantbild per produkt, inte en per färg — läget hade visat samma bild
// bredvid varje färgnamn. Det kräver en färg→bild-koppling (filnamnskonvention
// "SKU-sand.jpg" eller en egen kolumn) och får ett eget kort.

import { metaStyle } from './roleTypography';
import { resolveSwatch, splitColorTokens } from '../../lib/colorNames';
import ColorChips from './ColorChips';
import { useT } from '../../i18n/useI18n';

export function colorVariantsElementId(parentRowId) {
  return `colors-${parentRowId}`;
}

/**
 * Standardläget (Calles beslut 2026-08-26): PRICK + NAMN. Skälet är att namnet
 * ofta är halva varumärket — "Ember", "Pebble", "Stonewashed sand" säger något
 * som en anonym prick inte gör. En enda konstant, läst av både renderaren och
 * de två panelerna, så defaulten inte kan glida isär mellan dem.
 */
export const DEFAULT_COLOR_VARIANTS_DISPLAY = 'named';

/** Är blocket påslaget för dokumentet? Delad regel för renderare och paginering. */
export function colorVariantsEnabled(ds = {}) {
  return ds.colorDotsEnabled !== false;
}

/**
 * Ringen runt en färgprick följer TEXTEN, inte linjefärgen (kort
 * `cowork-swatch-ring-invisible-on-dark`): en svart ring på svart papper
 * gjorde Nordbrenns svarta kulör osynlig. Textfärgen är redan vald för att
 * synas mot papperet, så 35 % av den ger mörk ring på ljust och ljus på mörkt.
 */
export function swatchRingColor(ds = {}) {
  const text = metaStyle(ds).color;
  if (!text) return 'rgba(0,0,0,0.18)';
  return `color-mix(in srgb, ${text} 35%, transparent)`;
}

/** Aktivt läge, med standarden på ETT ställe. */
// Ordet före färgnamnen när rubriken är av ("Färger: Sand, Ecru"). Ett eget
// värde vinner; ett tömt fält betyder inget ord alls, bara "Sand, Ecru".
// Inget satt värde = förvalet på katalogens språk.
export function colorVariantsPrefix(ds, t) {
  const own = ds?.colorVariantsPrefix;
  if (typeof own === 'string') return own.trim();
  return t('colorVariantsAvailableIn');
}

export function colorVariantsMode(ds = {}) {
  return ds.colorVariantsDisplay || DEFAULT_COLOR_VARIANTS_DISPLAY;
}

export default function ColorVariants({
  value,
  ds = {},
  parentRowId = null,
  justify,
}) {
  const t = useT();
  const tokens = splitColorTokens(value);
  if (!tokens.length) return null;

  const swatches = tokens.map(resolveSwatch);
  const mode = colorVariantsMode(ds);
  const shape = ds.colorDotsShape === 'square' ? 'square' : 'dot';
  const size = ds.colorDotsSize ?? 11;
  const border = swatchRingColor(ds);
  // Djupare axlar — bara nåbara när man markerar blocket (Inspektorn).
  const limit = ds.colorVariantsMax ?? null;
  const align = ds.colorVariantsAlign || 'inherit';
  const effJustify = align === 'center' ? 'center' : (align === 'left' ? 'flex-start' : justify);

  const heading = ds.colorVariantsHeadingEnabled
    ? ((ds.colorVariantsHeadingText || '').trim() || t('colorVariantsHeadingDefault'))
    : null;

  const wrapperProps = {
    'data-color-variants': 'true',
    'data-role': 'colorVariants',
    ...(parentRowId ? { 'data-element-id': colorVariantsElementId(parentRowId) } : {}),
  };

  const headingEl = heading ? (
    <div style={{
      ...metaStyle(ds),
      fontSize: '0.8em',
      textTransform: 'uppercase',
      letterSpacing: '0.14em',
      opacity: 0.6,
      marginBottom: 3,
    }}>
      {heading}
    </div>
  ) : null;

  // Ren text: "Finns i: Sand, Ecru". Prefixet utelämnas när en rubrik redan
  // står ovanför — annars läser blocket "FÄRGER / Finns i: Sand".
  //
  // 🔑 Bara ord som faktiskt ÄR namn får stå här. Ett varumärke som lagrar hex
  // (som Nordbrenn) har inga namn — då kan text-läget inte säga något sant, och
  // faller tillbaka på prickarna i stället för att skriva "Finns i: #c4814f".
  const nameable = swatches.filter((s) => s.source !== 'hex');
  if (mode === 'text' && nameable.length > 0) {
    // Samma ärliga överspillning som prickarna: kapas listan sägs "+N".
    const shown = limit && nameable.length > limit ? nameable.slice(0, limit) : nameable;
    const hidden = nameable.length - shown.length;
    const names = shown.map((s) => s.label).join(', ') + (hidden > 0 ? ` +${hidden}` : '');
    return (
      <div {...wrapperProps} style={{ marginTop: 4 }}>
        {headingEl}
        <div style={{ ...metaStyle(ds), lineHeight: 1.35, opacity: 0.85, textAlign: effJustify === 'center' ? 'center' : undefined }}>
          {heading ? names : [colorVariantsPrefix(ds, t), names].filter(Boolean).join(' ')}
        </div>
      </div>
    );
  }

  const named = mode === 'named';
  return (
    <div {...wrapperProps} style={{ marginTop: 4 }}>
      {headingEl}
      <ColorChips
        colors={swatches}
        shape={shape}
        size={size}
        limit={limit}
        gap={ds.colorVariantsGap ?? 4}
        borderColor={border}
        justify={effJustify}
        showLabels={named}
        labelPosition={ds.colorVariantsLabelPos === 'above' ? 'above' : 'below'}
        // labelStyle gäller BÅDA lägena: i 'dots' är den den ärliga reservens
        // typografi (ett oupplöst "Sand" ska läsa som meta, inte som brödtext).
        labelStyle={{ ...metaStyle(ds), opacity: 0.85 }}
        style={named ? undefined : { rowGap: 3 }}
      />
    </div>
  );
}
