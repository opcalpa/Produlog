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

/** Är blocket påslaget för dokumentet? Delad regel för renderare och paginering. */
export function colorVariantsEnabled(ds = {}) {
  return ds.colorDotsEnabled !== false;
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
  const mode = ds.colorVariantsDisplay || 'dots';
  const shape = ds.colorDotsShape === 'square' ? 'square' : 'dot';
  const size = ds.colorDotsSize ?? 11;
  const border = ds.borderColor || 'rgba(0,0,0,0.18)';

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
  if (mode === 'text') {
    const names = swatches.map((s) => s.label).join(', ');
    return (
      <div {...wrapperProps} style={{ marginTop: 4 }}>
        {headingEl}
        <div style={{ ...metaStyle(ds), lineHeight: 1.35, opacity: 0.85, textAlign: justify === 'center' ? 'center' : undefined }}>
          {heading ? names : `${t('colorVariantsAvailableIn')} ${names}`}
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
        borderColor={border}
        justify={justify}
        showLabels={named}
        // labelStyle gäller BÅDA lägena: i 'dots' är den den ärliga reservens
        // typografi (ett oupplöst "Sand" ska läsa som meta, inte som brödtext).
        labelStyle={{ ...metaStyle(ds), opacity: 0.85 }}
        style={named ? undefined : { rowGap: 3 }}
      />
    </div>
  );
}
