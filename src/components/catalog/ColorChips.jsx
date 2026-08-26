// Color swatches ("färgprickar") — the colourways a product is available in.
// The colours are product-unique data: they live in a `colors` column in the
// product table, resolved here into drawable swatches via the colour lexicon
// (`src/lib/colorNames.js`).
//
// 🔑 ÄRLIG RESERV (kort `color-variants-display`): tidigare skickades cellens
// råa värde rakt in i `backgroundColor`. Mätt i Chrome: "sand", "ecru",
// "charcoal", "terracotta" m.fl. är INTE giltiga CSS-färger → tom cirkel med
// kant. Nu gäller: kan namnet inte lösas visas NAMNET som text. En tom cirkel
// påstår "här finns en färg och den är osynlig"; texten påstår bara det vi vet.
//
// Samma ärlighet gäller överspillningen: kapas listan visas "+N", aldrig en
// tyst avhuggning.

import { resolveSwatch, splitColorTokens, swatchPlan } from '../../lib/colorNames';

/**
 * Parse a cell value ("#1b2a44, sand, Ecru") into raw colour tokens.
 * Kept as the public name three preview renderers already import.
 */
export function parseColors(val) {
  return splitColorTokens(val);
}

/** Cell value → resolved swatches, for callers that need the labels too. */
export function parseSwatches(val) {
  return splitColorTokens(val).map(resolveSwatch);
}

/**
 * A row of swatches. Each token renders as a dot/square when the lexicon (or a
 * written hex) can resolve it, and as its plain NAME when it cannot.
 *
 * `showLabels` puts the name next to every swatch (the `named` display mode).
 * `limit` caps how many render, appending an honest "+N".
 */
export default function ColorChips({
  colors,
  shape = 'dot',
  size = 12,
  gap = 4,
  limit,
  borderColor = 'rgba(0,0,0,0.18)',
  justify,
  showLabels = false,
  labelPosition = 'below',
  labelStyle,
  style,
}) {
  if (!colors || colors.length === 0) return null;
  // Besluten "prick eller text?" och "vad göms?" fattas av swatchPlan — en ren
  // funktion som testsviten kan pröva utan att montera React.
  const plan = swatchPlan(colors, { limit });
  if (!plan.length) return null;

  return (
    <div
      data-color-chips="true"
      style={{
        display: 'flex',
        gap: showLabels ? Math.max(gap, 8) : gap,
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: justify,
        ...style,
      }}
    >
      {plan.map((sw, i) => {
        // Överspillning — säger vad som göms i stället för att hugga av tyst.
        if (sw.kind === 'more') {
          return (
            <span
              key="more"
              data-color-more="true"
              style={{ whiteSpace: 'nowrap', lineHeight: 1.2, opacity: 0.7, ...labelStyle }}
            >
              +{sw.count}
            </span>
          );
        }
        // Unresolvable name → show the word. Never an empty circle.
        if (sw.kind === 'label') {
          return (
            <span
              key={`${sw.label}-${i}`}
              data-color-unresolved="true"
              style={{ whiteSpace: 'nowrap', lineHeight: 1.2, ...labelStyle }}
            >
              {sw.label}
            </span>
          );
        }
        const dot = (
          <span
            title={sw.label}
            style={{
              width: size,
              height: size,
              borderRadius: shape === 'square' ? Math.max(1, Math.round(size * 0.12)) : '50%',
              backgroundColor: sw.hex,
              border: `1px solid ${borderColor}`,
              display: 'inline-block',
              flexShrink: 0,
              boxSizing: 'border-box',
            }}
          />
        );
        // En skriven färgkod har inget NAMN att visa. "#c4814f" bredvid pricken
        // är sämre än ingen etikett alls, så 'named' faller tillbaka på bara
        // pricken för hex-värden (mätt på Nordbrenn, som är handsatt med hex).
        if (!showLabels || sw.source === 'hex') {
          return <span key={`${sw.label}-${i}`} style={{ display: 'inline-flex' }}>{dot}</span>;
        }
        // Namnet står UNDER (eller över) pricken och är centrerat mot den —
        // aldrig till höger (Calle 2026-08-26). En etikett till höger drar
        // isär raden och läser som brödtext; centrerad under läser som en
        // bildtext, vilket är vad den är.
        const name = <span style={{ lineHeight: 1.2, textAlign: 'center', ...labelStyle }}>{sw.label}</span>;
        return (
          <span
            key={`${sw.label}-${i}`}
            style={{
              display: 'inline-flex',
              flexDirection: labelPosition === 'above' ? 'column-reverse' : 'column',
              alignItems: 'center',
              gap: Math.max(2, Math.round(size * 0.28)),
              whiteSpace: 'nowrap',
            }}
          >
            {dot}
            {name}
          </span>
        );
      })}
    </div>
  );
}
