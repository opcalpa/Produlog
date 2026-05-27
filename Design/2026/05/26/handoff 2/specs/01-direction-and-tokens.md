# 01 — Direction & tokens

## Direction B · "Instrument"

### What it feels like
A premium tool that takes itself seriously about speed. Dark workshop chrome wrapping the catalog content (which stays warm and editorial). The UI says "I am fast and I am precise." The output says "I am crafted."

The aesthetic is intentionally **not** generic SaaS. It uses:
- Pure black backgrounds (no slate, no near-black)
- Monospace UI (JetBrains Mono) for chrome — labels, timestamps, status indicators
- One acid accent color (#d4ed1f) — used sparingly for active states, primary CTAs, and brand-confirmation moments
- Warm paper (#f3eee4) inside catalog content — never on the UI itself

### When in doubt
- **Cooler** in UI chrome (dark, mono, terminal-ish vibes are good)
- **Warmer** in catalog content (paper, Fraunces, generous serifs)
- **Less** rather than more (the design system uses one accent on purpose)
- **Specificity** over softness ("Replaces: Excel + PowerPoint + Dropbox" > "All your data in one place")

## Tokens

All design tokens are in `produlog-system.css` as CSS variables on `:root`. Drop the file in your CSS entry or convert to a Tailwind theme extension.

### Color tokens

```css
/* Backgrounds (UI chrome) — dark tiers */
--bg:    #0a0a0c;   /* base */
--bg-2:  #131318;   /* panels */
--bg-3:  #1c1c22;   /* cards, popovers */
--bg-4:  #25252d;   /* lifted elements */
--bg-5:  #2d2d36;   /* tooltips */

/* Foregrounds (UI text) — light tiers */
--fg:    #ededec;   /* primary */
--fg-2:  #a8a8ac;   /* secondary */
--fg-3:  #66666c;   /* labels */
--fg-4:  #3a3a40;   /* disabled */

/* Rules (borders) */
--rule:    #26262d;
--rule-2:  #3a3a45;
--rule-3:  #4a4a55;

/* Accent — used SPARINGLY */
--accent:    #d4ed1f;   /* primary accent */
--accent-2:  #b8cf18;   /* hover */
--accent-3:  #98ac14;   /* active */

/* Semantic */
--good:  #4ade80;
--warn:  #ff8a5c;
--bad:   #ef4444;

/* Paper system (CATALOG CONTENT — not UI) */
--paper:       #f3eee4;   /* page background */
--paper-2:     #e8e1d2;
--ink:         #1a1814;
--ink-2:       #5a564e;
--ink-3:       #8e887d;
--rule-paper:  #d8d1bf;
```

### Type tokens

```css
--serif:    'Fraunces', 'Times New Roman', serif;       /* catalog display */
--display:  'Inter Tight', system-ui, sans-serif;       /* UI display + body */
--body:     'Inter Tight', system-ui, sans-serif;       /* same */
--mono:     'JetBrains Mono', ui-monospace, monospace;  /* UI labels, timestamps */
```

**Fraunces** is for catalog text only — never in the UI chrome. **Inter Tight** is the workhorse UI font. **JetBrains Mono** for all status / label / data text in the UI.

### Sizing

```css
--topbar-h:    48px;
--tab-rail-w:  48px;
--sidebar-w:   296px;
--inspector-w: 280px;
--page-rail-h: 92px;
```

## Typography scale

Used in JSX as `className="pl-display"` etc.

| Class           | Family       | Size  | Weight | Use                         |
|-----------------|--------------|-------|--------|-----------------------------|
| `.pl-display`   | Inter Tight  | varies | 700    | Hero headlines, page titles |
| `.pl-mono`      | JetBrains    | varies | 400    | Labels, status, timestamps  |
| `.pl-mono.pl-caps` | JetBrains | 9–10  | 400    | All-caps micro-labels       |
| `.pl-serif`     | Fraunces     | varies | 400    | Catalog content ONLY        |

Display headline sizes are not standardized — they pull from page hierarchy:
- 92–128px — landing hero
- 48–64px — major section titles
- 28–36px — surface titles
- 20–22px — card / inspector titles
- 14–17px — body emphasis

Don't be afraid to go BIG on display. The B aesthetic relies on contrast between huge display and tiny mono.

## Spacing & rhythm

- Most UI padding is 14–24px
- Form rows are 8–10px gap
- Section gaps are 32–56px in landing-style pages
- The pl-section-header pattern (with the 32px accent bar) is the standard section opener

## Component primitives

In `components/`:
- `Button.jsx` — `.pl-btn`, `.pl-btn-line`, `.pl-btn-acid`, `.pl-btn-caps`, `.pl-btn-sm`, `.pl-btn-lg`
- `IconButton.jsx` — `.pl-iconbtn` (28×28), with tooltip support
- `Toggle.jsx` — `.pl-toggle` (28×16 switch)
- `Segmented.jsx` — `.pl-segmented` (segmented control)
- `Chip.jsx` — `.pl-chip` (status pill)
- `Avatar.jsx` — `.pl-avatar` (22px circle)
- `Inspector.jsx` — right-side inspector with `<Group>` and `<Row>` primitives

All inherit from `produlog-system.css` — no further CSS needed.

## Backgrounds & textures

### `.pl-gridbg`
40px grid background. Use on canvas areas, in landing hero, anywhere you want "design tool" signal.

### `.pl-paper`
Subtle grain texture. Use on catalog page renders to give them tactile quality.

## Animation defaults

- Easing: `cubic-bezier(0.16, 1, 0.3, 1)` (gentle ease-out)
- Duration: 0.12s for hover, 0.2s for state changes, 0.5s for entrance
- No animations on entrance for screenshot capture / SSR paths (set `opacity: 1` by default, animate FROM `0` on hover or click states only)

## How to wire into the existing Tailwind setup

Two options.

### Option A — paste-in CSS layer (simplest)
Add to `src/index.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@import './styles/produlog-system.css';
```

The CSS variables on `:root` become available everywhere. Existing Tailwind classes keep working. New components reference `var(--accent)`, `var(--bg)`, etc.

### Option B — Tailwind theme extension
In `tailwind.config.js`:

```js
theme: {
  extend: {
    colors: {
      bg: 'var(--bg)',
      'bg-2': 'var(--bg-2)',
      fg: 'var(--fg)',
      'fg-2': 'var(--fg-2)',
      accent: 'var(--accent)',
      // ... etc
    },
    fontFamily: {
      mono: 'var(--mono)',
      display: 'var(--display)',
      serif: 'var(--serif)',
    },
  },
},
```

Now you can write `bg-bg-2 text-fg-2 font-mono` etc.

Either works. Pick the one your team prefers.

## Open questions for the team

1. **CSS approach** — option A or B above?
2. **Tailwind purge** — the new utility classes (`.pl-btn` etc) need to be added to your safelist if you go option A.
3. **Light mode** — currently no light mode for the UI. The catalog content (paper) is "always light." If you want a light UI variant, it's not designed yet.
4. **Font hosting** — Google Fonts vs self-hosted. JetBrains Mono is open source, Fraunces is on Google Fonts, Inter Tight is on Google Fonts.
