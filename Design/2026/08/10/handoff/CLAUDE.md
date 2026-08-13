# CLAUDE.md — Produlog design handoff

You are helping migrate the Produlog catalog editor to a new design system. This handoff folder is the source of truth for that migration.

> ⚡ **Read [`OPEN-DECISIONS.md`](./OPEN-DECISIONS.md) first.** Every architectural and UX decision the team owes you is consolidated there, with answers checked in. The locked one to internalize before writing code is **A.1 — Hybrid (variant C)**, sketched in [`surfaces/editor-variant-c-hybrid.html`](./surfaces/editor-variant-c-hybrid.html) (compare against [`surfaces/editor.html`](./surfaces/editor.html) variant A and [`surfaces/editor-variant-b-unified.html`](./surfaces/editor-variant-b-unified.html) variant B for context).
>
> 📐 **Build against [`surfaces/`](./surfaces/), never [`explorations/`](./explorations/).** The explorations folder is the archived concept round in the *old* visual language (paper/purple). It holds product thinking that exists nowhere else — the composition model, smart binding, the AI thread, image-library AI — but nothing in it is a visual target. Read [`explorations/README.md`](./explorations/README.md) for structure and rationale; build in Direction B.

## Project context

Produlog is a product database + catalog designer SaaS for fashion / home / lifestyle brands. The pitch is "spreadsheet in, catalog out — in minutes." Built with React + Vite + Tailwind + Zustand + Supabase + Cloudflare Pages.

The existing codebase is in `src/`. Catalog editor lives in `src/components/catalog/` (~80 files). Tables in `src/components/table/`. Image library in `src/components/images/`. Profile in `src/components/profile/`. Landing in `src/components/auth/LandingPage.jsx`. App shell + routing in `src/App.jsx`.

## What we're changing

A new visual language called **Direction B (Instrument)**: dark workshop chrome (#0a0a0c bg), monospace UI (JetBrains Mono), single acid accent (#d4ed1f), warm paper for catalog content. The aesthetic positioning is "premium tool that's also fast" — for fashion brands tired of rebuilding the same deck every season.

**This is a visual + UX redesign, not a rewrite.** The existing zustand stores, hooks, utils, and rendering logic stay. Components get repainted and selectively reorganized.

## Read order

1. **[`OPEN-DECISIONS.md`](./OPEN-DECISIONS.md)** — consolidated open questions, all answered. Treat the `[X]` and inline answers as locked. The biggest one is **A.1 — Data ⇄ Design integration model**: **variant C (Hybrid)** is chosen. The three variants are sketched as [`surfaces/editor.html`](./surfaces/editor.html) (A · current), [`surfaces/editor-variant-b-unified.html`](./surfaces/editor-variant-b-unified.html) (B), [`surfaces/editor-variant-c-hybrid.html`](./surfaces/editor-variant-c-hybrid.html) (**C — the chosen one**).
2. **`specs/01-direction-and-tokens.md`** — colors, type, spacing
3. **`specs/02-demo-as-real-product.md`** — `/demo` runs same code as the real app; permissions gate persistence. Architectural decision that affects lots of files.
4. **`specs/03-design-mode-interactivity.md`** — the editor's click-to-edit model with global vs override scope
5. **`specs/04-parity-checklist.md`** — full feature inventory from current code, with status (covered / partial / missing / redesign)
6. **`specs/05-ship-order.md`** — what to build in what order

## New surfaces (added in handoff revision)

These cover items previously marked ❌ in the parity checklist:

- `surfaces/editor-variant-b-unified.html` · `editor-variant-c-hybrid.html` — Data⇄Design integration sketches (decision A.1)
- `surfaces/data-mode-columns.html` — column drag/pin/resize/add + ImageRolePicker (coverage) + bulk-edit bar
- `surfaces/category-header-styles.html` — 5 category-header variants
- `surfaces/canvas-context-menu.html` — right-click menu (30+ items)
- `surfaces/shapes.html` — shape primitives + shape inspector
- `surfaces/template-detail.html` — per-template preview before applying
- `surfaces/save-as-template.html` — save current look as a reusable template

## Build order (recommended)

### Phase 1 — Foundation (day 1)
1. Drop `produlog-system.css` into the app's CSS entry (or convert to Tailwind layer; see spec 01).
2. Implement components from `components/` — Button, Toggle, Segmented, Chip, Avatar, Inspector primitives.
3. Wire `usePersist.js` and add the `isGuest` flag to `useWorkspaceStore`.

### Phase 2 — Landing + onboarding (day 2)
4. Replace `src/components/auth/LandingPage.jsx` with the new B-style layout (target: `surfaces/landing.html` in this design repo).
5. Redesign `OnboardingWizard.jsx` to the 4-step model (target: `surfaces/onboarding.html`).

### Phase 3 — Editor chrome (days 3–5)
6. Reorganize `src/components/catalog/CatalogPage.jsx` into the new App Bar + Sidebar tabs + canvas + Page Rail + Inspector pattern (target: `editor.html`).
7. Implement the Mode toggle (Design / Data / Review) at the top bar.
8. Build the Pages tab (Pages panel from `PageListPanel.jsx` redesigned).
9. Build the Design / Layout / Brand / Content / Assets tabs.
10. Move `PageRail.jsx` from sidebar bottom to canvas bottom (always-on).

### Phase 4 — Interactive Design mode (days 6–8) ← THE BIG ONE
11. Implement the click → inspector adapt model per `specs/03`.
12. Add the **scope toggle** (global vs override) to text/image/card inspectors.
13. Wire `data-element-id` alongside existing `data-style-target` (see spec 03).
14. Per-element overrides stored on element data, hydrated into rendering.
15. Multi-select with intersection inspector.

### Phase 5 — Surfaces (days 9–14)
16. CSV import flow (`surfaces/csv-import.html`)
17. Image library `/images` (`surfaces/images.html`)
18. Profile `/profile` (`surfaces/profile.html`)
19. Data mode + CategoryTable (`surfaces/data-mode.html` + `surfaces/category-table.html`)
20. Review mode (`surfaces/review-mode.html`)
21. Master elements panel inside editor (`surfaces/master-elements.html`)
22. Templates gallery before-editor (`surfaces/templates.html`)

### Phase 6 — Mobile (days 15+)
23. Phone + tablet variants (`surfaces/mobile.html`)

## Implementation rules

- **One PR per surface or per phase chunk.** Don't ship the whole thing in one branch.
- **Don't touch rendering logic** in `PreviewCards.jsx`, `PreviewEditorial.jsx`, etc. — only the catalog page itself (sidebar/toolbar/canvas chrome).
- **Keep the existing stores.** New components consume the same zustand stores.
- **Preserve `data-style-target`** — see spec 03 for how it extends.
- **Tailwind classes can stay.** New CSS variables work alongside. Migrate at your pace.
- **Test on `/demo`** as you go — guest-mode is your QA sandbox.

## What to ask the human about before starting

These are open questions in the specs. Get answers before you commit to a path.

- Where to host the new CSS — Tailwind theme extension, separate file, or PostCSS layer?
- The "scope toggle" UX — should the default be "global" or "remember last choice per role"?
- Per-element overrides storage — extend the existing element object, or a sidecar `overrides` map?
- Demo seed data — what 3 brands? (Suggested: Maja Linen, Nordbrenn, Argile per the demos.)
- Should `/demo` always be the editor entry, or do guests choose a brand first?

## Style of work

- This is a **redesign**, not a green-field. Honor the architecture choices already in the code (Zustand stores, IndexedDB for images, Supabase cloud sync, multi-team workspace).
- Direction B is **opinionated**. Don't soften it to look like every other SaaS. Acid yellow, monospace, dark chrome, warm paper — these are deliberate signals.
- When in doubt, the live HTML at `surfaces/*.html` is canonical. The CSS variables in `produlog-system.css` are canonical. Markdown specs explain reasoning.
- Surface the parity checklist (`specs/04`) in PR descriptions: "Closes parity item Editor · Design tab · Master elements." That keeps everyone honest.

## Files in the existing codebase to be aware of

- `src/App.jsx` — routing, guest-mode flag should be set here based on URL
- `src/components/layout/Navigation.jsx` — global top nav, may be removed in favor of per-route chrome
- `src/components/catalog/CatalogPage.jsx` — the editor entry; large refactor target
- `src/components/catalog/CatalogSidebar.jsx` — 2-tab sidebar → becomes 6 tabs
- `src/components/catalog/PageListPanel.jsx` — 50KB beast; Front/Back/TOC/Brand/Season pages
- `src/components/catalog/DocumentStylePanel.jsx` — typography & colors; per-role styles
- `src/components/catalog/MasterElementsPanel.jsx` — page header/footer/numbers
- `src/components/catalog/Preview*.jsx` — layout renderers; do NOT touch
- `src/components/table/DataTable.jsx` — products table; lots of features (drag-reorder, pin, resize, bulk-edit)
- `src/components/table/CategoryTable.jsx` — separate category table; redesign target
- `src/store/useTableStore.js`, `useCatalogPageStore.js`, `useProfileStore.js`, `useImageStore.js`, `useWorkspaceStore.js` — keep as-is
- `src/hooks/usePageEditor.js`, `useImageLookup.js`, `useUndoRedo.js` — keep as-is
- `src/lib/cloudStorage.js` — Supabase sync; `usePersist.js` wraps this for guest gating
