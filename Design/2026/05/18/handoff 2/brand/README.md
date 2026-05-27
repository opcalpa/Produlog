# Produlog brand — logo package

**Selected direction: Token / Vertical bars.** Acid bars flanking the wordmark in JetBrains Mono. Same visual unit used at every size (no swap to a different mark for the favicon).

## Files

```
brand/
├── README.md
├── logo-dark.svg          ← primary: acid bars on black bg (480×120)
├── logo-light.svg         ← acid bars on white bg (480×120)
├── logo-paper.svg         ← warm terracotta bars on paper bg (catalog content) (480×120)
├── logo-acid.svg          ← black bars on acid bg (480×120)
├── logo-transparent.svg   ← acid bars + currentColor wordmark (use anywhere, inherits color)
├── favicon-64.svg         ← favicon 64×64 (with "p" centered between bars)
├── favicon-32.svg         ← favicon 32×32
└── favicon-16.svg         ← favicon 16×16
```

## Tokens

| Role                | Value      |
|---------------------|------------|
| Wordmark            | "produlog" (always lowercase) |
| Wordmark font       | JetBrains Mono · 600 weight · -0.02em tracking |
| Brackets / bars     | 6px wide on the 480×120 canvas (≈1.25% of width); scales with viewport |
| Acid                | `#d4ed1f` |
| Ink (dark variant)  | `#ededec` (wordmark) / `#0a0a0c` (background) |
| Ink (paper variant) | `#1a1814` (wordmark) / `#f3eee4` (background) / `#c47a4a` (bars — terracotta for paper context) |

## Usage

### In the app (HTML)
```html
<!-- top bar / nav -->
<img src="/brand/logo-dark.svg" alt="Produlog" height="32" />

<!-- favicon -->
<link rel="icon" type="image/svg+xml" href="/brand/favicon-32.svg" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
```

### In React
```jsx
import logoDark from './brand/logo-dark.svg';
import logoPaper from './brand/logo-paper.svg';

<img src={logoDark} alt="Produlog" className="h-8" />
```

### In catalog content (printed PDF, recipient viewer)
Use **logo-paper.svg**. The bars switch to terracotta (`#c47a4a`) so the acid yellow doesn't fight with the warm catalog background.

## Construction rules

The vertical bars are **always parallel** to the wordmark, **never lean inward**, **never become brackets**. The space between bar and wordmark is consistent: ~16px gap at the 480×120 size. Wordmark is always horizontally centered in the bar-to-bar box.

At favicon sizes (≤32px), the wordmark collapses to just "p" — the bars stay full-height to maintain recognition.

## Clear space

Minimum padding around the logo: equal to the bar's width × 2. On the 480×120 logo that's 12px on all sides. The `logo-*.svg` files include this clear space inside the viewBox.

## Don't

- Don't change the bars to brackets `[ ]` — that's a different direction we abandoned
- Don't tint the wordmark acid yellow — wordmark stays ink, bars stay acid
- Don't recolor the bars on a per-context basis other than the paper variant
- Don't add a tagline locked to the logo — taglines go separately

## Source

These SVGs are hand-authored from the `logos.html` exploration. They use system-available fonts (`JetBrains Mono` is on Google Fonts; load it where you use the logo). If you need a flattened/outlined version for printers that can't embed the font, export from Figma/Illustrator with text-to-outlines.
