// Curated palette library. Each palette is 3 colours chosen so the smart mapper
// (classifyPalette) reads a clear spread — one dark anchor (→ readable headings),
// one mid/light, and one vivid (→ accent). They run through the SAME
// mapPaletteToTemplate engine as a user's own brand colours, so "try one" is a
// one-click, contrast-safe preview on the current template. Curated for taste,
// not exhaustiveness — a range of moods (cool / warm / editorial / earthy).

export const CURATED_PALETTES = [
  { id: 'nordic-ink',    name: 'Nordic Ink',    colors: ['#1b2a41', '#c9a26b', '#d1495b'] },
  { id: 'sage-studio',   name: 'Sage Studio',   colors: ['#2f3e2e', '#a3b18a', '#cc7a52'] },
  { id: 'warm-mono',     name: 'Warm Mono',     colors: ['#2b2b2b', '#8a7f72', '#b8860b'] },
  // Vivid mörkad #e63b2e → #c22a1e 2026-08-25, samma beslut som editorial-red-
  // mallen. Nödvändigt HÄR också: onboardingens "editorial"-preset parar mallen
  // MED denna palett (onboardingStyle.js), och mapPaletteToTemplate skriver
  // `accentColor: vivid` RÅTT (bara priceColor kontrast-guardas) — annars hade
  // presetvägen skrivit tillbaka den ljusa röda över mallens fix.
  { id: 'editorial-red', name: 'Editorial Red', colors: ['#1a1a1a', '#f2ede4', '#c22a1e'] },
  { id: 'coastal',       name: 'Coastal',       colors: ['#14303f', '#7fa6a1', '#e0a458'] },
  { id: 'plum-sand',     name: 'Plum & Sand',   colors: ['#3b2a3f', '#d9c5b4', '#9c4a6b'] },
  { id: 'ink-ochre',     name: 'Ink & Ochre',   colors: ['#23231f', '#b7a58a', '#c46a1b'] },
];
