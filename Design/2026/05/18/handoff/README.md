# Produlog — Design handoff

This folder is a self-contained design system + spec bundle + working HTML mocks. Drop it into your repo (anywhere — e.g. `/design-handoff/` or `/docs/design/`), then point Claude Code at it.

## What's here

```
handoff/
├── README.md                          ← you are here
├── CLAUDE.md                          ← orientation for Claude Code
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
└── surfaces/                          ← THE LIVE MOCKS — canonical visual targets
    ├── landing.html                   ← landing page
    ├── editor.html                    ← Design mode editor (static)
    ├── design-mode-interactive.html   ← Design mode (FULLY WORKING click→inspector)
    ├── data-mode.html                 ← Data mode (products table)
    ├── category-table.html            ← Category table (shared images per cat)
    ├── csv-import.html                ← CSV import + column-review modal
    ├── images.html                    ← /images route
    ├── profile.html                   ← /profile route
    ├── onboarding.html                ← First-run wizard
    ├── templates.html                 ← Templates gallery
    ├── master-elements.html           ← Page header/footer/page-numbers
    ├── review-mode.html               ← Read-only + pinned comments
    ├── mobile.html                    ← Phone + tablet variants
    ├── parity-audit.html              ← Designed version of specs/04
    ├── demo-spec.html                 ← Designed version of specs/02
    └── _shared/                       ← helpers used by some surfaces
        └── shared-data.js
```

Open any `surfaces/*.html` with a static server: `python3 -m http.server` from inside `handoff/`, then visit http://localhost:8000/surfaces/landing.html.

## Order to read

1. **`CLAUDE.md`** — orientation for any AI coding assistant
2. **`specs/01-direction-and-tokens.md`** — what the design feels like + token map
3. **`specs/02-demo-as-real-product.md`** — the architectural decision that drives a lot
4. **`specs/03-design-mode-interactivity.md`** — the editor's central interaction model
5. **`specs/04-parity-checklist.md`** — what features exist in current code + status
6. **`specs/05-ship-order.md`** — what to build in what order

## How to use it with Claude Code

Drop this folder anywhere in your repo, then in your first chat:

> Read everything in `/design-handoff/`. We're migrating the catalog editor to a new design system documented there. Start with CLAUDE.md.

Claude Code will read CLAUDE.md, which points it at the specs in the right order. From there it can implement against the targets in `surfaces/*.html`.

## What's NOT in here (deliberate)

- **No npm package.** The CSS is plain `:root` variables — paste-in. The components are JSX snippets, not a published library.
- **No icons.** Use your existing icon system. Specs say "icon" generically.
- **No backend.** The `usePersist.js` hook documents the gate pattern; you wire it to your existing Supabase calls.
- **Templates are not in here.** Your 19 catalog templates are already in `src/data/catalogTemplates.js` — keep them, they don't need redesign.

## Open questions for the team

Each spec ends with `## Open questions` — short list of decisions Claude Code should ask you about before implementing. Quick read; they're explicit.
