# Produlog — Design handoff

This folder is a self-contained design system + spec bundle + working HTML mocks. Drop it into your repo (anywhere — e.g. `/design-handoff/` or `/docs/design/`), then point Claude Code at it.

## What's here

```
handoff/
├── README.md                          ← you are here
├── CLAUDE.md                          ← orientation for Claude Code
├── OPEN-DECISIONS.md                  ← consolidated open questions — read FIRST
├── produlog-system.css                ← CSS variables + primitives — drop into your build
├── specs/
│   ├── 01-direction-and-tokens.md     ← Direction B aesthetic + token map
│   ├── 02-demo-as-real-product.md     ← single-codebase demo + permission matrix
│   ├── 03-design-mode-interactivity.md ← click → inspector + global/override toggle
│   ├── 04-parity-checklist.md         ← every feature in your repo + status + blockers
│   └── 05-ship-order.md               ← prioritized backlog with time estimates
├── components/
│   ├── Button.jsx                     ← .pl-btn variants
│   ├── Toggle.jsx                     ← .pl-toggle
│   ├── Segmented.jsx                  ← segmented control
│   ├── Chip.jsx                       ← status chips
│   ├── Avatar.jsx                     ← avatar
│   ├── Inspector.jsx                  ← right-side inspector + Row/Group primitives
│   ├── usePersist.js                  ← demo-mode persistence gate (the key hook)
│   └── useGuestModal.js               ← zustand store for the contextual signup modal
├── data/
│   └── demoSeed.example.json          ← sample-brand seed for guest mode
├── explorations/                      ← THE CONCEPT ROUND — 42 artboards, read its README
│   ├── README.md                      ← section-by-section index + triage table
│   ├── index.html                     ← open this: pannable canvas, 10 sections
│   ├── app-bundle.js                  ← pre-compiled; regenerate via _build.html
│   ├── variants/                      ← concept sources (composition, binding, AI, image lib…)
│   └── demos/                         ← atelier · instrument · studio direction studies
└── surfaces/                          ← THE LIVE MOCKS — canonical visual targets
    ├── landing.html                   ← landing page
    ├── editor.html                    ← Design mode editor (variant A · current)
    ├── editor-variant-b-unified.html  ← Variant B · unified mode, adaptive inspector
    ├── editor-variant-c-hybrid.html   ← Variant C · design-first, data slides up
    ├── design-mode-interactive.html   ← Design mode (FULLY WORKING click→inspector)
    ├── data-mode.html                 ← Data mode (products table)
    ├── data-mode-columns.html         ← Column drag/pin/resize/add + ImageRolePicker + bulk-edit
    ├── category-table.html            ← Category table (shared images per cat)
    ├── category-header-styles.html    ← 5 variants of category header (inline/banner/editorial/overlay/full)
    ├── csv-import.html                ← CSV import + column-review modal
    ├── canvas-context-menu.html       ← Right-click menu (30+ items, 7 sections)
    ├── shapes.html                    ← Shape primitives (10 presets) + shape inspector
    ├── images.html                    ← /images route
    ├── profile.html                   ← /profile route
    ├── onboarding.html                ← First-run wizard
    ├── templates.html                 ← Templates gallery (pre-editor picker)
    ├── template-detail.html           ← Per-template preview · all pages · system inspection · single Apply + Undo toast
    ├── data-drawer-variant-c.html     ← In-editor Data drawer (peek/full + focused grid + Open in Tables ↗)
    ├── save-as-template.html          ← Save current look as a template (modal)
    ├── master-elements.html           ← Page header/footer/page-numbers
    ├── review-mode.html               ← Read-only + pinned comments
    ├── mobile.html                    ← Phone + tablet variants
    ├── parity-audit.html              ← Designed version of specs/04
    ├── demo-spec.html                 ← Designed version of specs/02
    └── _shared/                       ← helpers used by some surfaces
        └── shared-data.js
```

Open any `surfaces/*.html` with a static server: `python3 -m http.server` from inside `handoff/`, then visit http://localhost:8000/surfaces/landing.html. The exploration archive lives at http://localhost:8000/explorations/index.html.

## Order to read

1. **`CLAUDE.md`** — orientation for any AI coding assistant
2. **`OPEN-DECISIONS.md`** — the open questions the team owes answers to. Read before committing to an implementation path.
3. **`specs/01-direction-and-tokens.md`** — what the design feels like + token map
4. **`specs/02-demo-as-real-product.md`** — the architectural decision that drives a lot
5. **`specs/03-design-mode-interactivity.md`** — the editor's central interaction model
6. **`specs/04-parity-checklist.md`** — what features exist in current code + status
7. **`specs/05-ship-order.md`** — what to build in what order
8. **`explorations/README.md`** — *optional but recommended.* The concept round: 42 artboards of design thinking, including several ideas (composition model, smart binding, AI thread, image-library AI) that exist **nowhere else in this handoff**. Old visual language — read for structure, not for pixels.

## How to use it with Claude Code

Drop this folder anywhere in your repo, then in your first chat:

> Read everything in `/design-handoff/`. We're migrating the catalog editor to a new design system documented there. Start with CLAUDE.md.

Claude Code will read CLAUDE.md, which points it at the specs in the right order. From there it can implement against the targets in `surfaces/*.html`.

## What's NOT in here (deliberate)

- **No npm package.** The CSS is plain `:root` variables — paste-in. The components are JSX snippets, not a published library.
- **No icons.** Use your existing icon system. Specs say "icon" generically.
- **No backend.** The `usePersist.js` hook documents the gate pattern; you wire it to your existing Supabase calls.
- **Templates: only the experience is redesigned, not the definitions.** Your 7 catalog templates in `src/data/catalogTemplates.js` keep their structure. What's in scope: the template *picker* (repaint), the *detail view* (`surfaces/template-detail.html` — single Apply + Undo toast), and the *save-current-as-template* flow (`surfaces/save-as-template.html`). The 7 shipped templates are part of a larger 19-archetype plan; the rest land later.

## Open questions for the team

Each spec ends with `## Open questions` — short list of decisions Claude Code should ask you about before implementing. Quick read; they're explicit.
