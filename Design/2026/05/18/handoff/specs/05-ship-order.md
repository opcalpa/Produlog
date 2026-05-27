# 05 — Ship order

Suggested implementation order. Times are optimistic engineering estimates assuming one full-time engineer + access to Claude Code.

## Phase 1 — Foundation (1 day)

Goal: every subsequent PR can use the new design language without rebuilding it from scratch.

- [ ] Drop `produlog-system.css` into the build
- [ ] Add CSS variables to Tailwind theme (spec 01, option B)
- [ ] Implement `components/` primitives (Button, Toggle, Segmented, Chip, Avatar)
- [ ] Add `isGuest` flag to `useWorkspaceStore`
- [ ] Wire `usePersist.js` (spec 02)
- [ ] Create `demoSeed.json` for the Maja sample brand (steal data from this folder's `data/demoSeed.example.json`)

## Phase 2 — Landing + onboarding (2 days)

Goal: new visitors see the new aesthetic from second one.

- [ ] Replace `LandingPage.jsx` (target: `surfaces/landing.html`)
- [ ] Hook signup modal to `usePersist` reasons
- [ ] Redesign `OnboardingWizard.jsx` to 4-step (target: `surfaces/onboarding.html`)
- [ ] Keep existing CATALOG_TEMPLATES + mapTemplateToDocumentStyles

## Phase 3 — Editor chrome (3 days)

Goal: the editor LOOKS like Direction B, even if internals are unchanged.

- [ ] Reorganize `CatalogPage.jsx` shell (target: `editor.html`)
- [ ] Top app bar with Mode toggle (Design / Data / Review)
- [ ] Tab-based sidebar with 6 tabs
- [ ] Move PageRail from sidebar bottom → canvas bottom (always-on)
- [ ] Repaint preview toolbar with trimmed controls

## Phase 4 — Interactive Design mode (3-5 days) ← THE BIG ONE

Goal: the central UX promise. Click anywhere, inspector adapts.

- [ ] Add `data-element-id` to every Preview*.jsx text/image/card render
- [ ] Add `overrides` map to useCatalogPageStore + setters
- [ ] Build right-side `Inspector` component (target: `surfaces/design-mode-interactive.html`)
- [ ] Wire click-to-select with single + Cmd+click multi
- [ ] Inspector scope toggle (global vs override) per spec 03
- [ ] Per-type inspector bodies (text / image / card / nothing)
- [ ] Visual cues: hover outline, selected outline, override badge, role tag
- [ ] "Clear override · revert to global" button
- [ ] Multi-selection inspector with shared/mixed indicator

## Phase 5 — Data surfaces (3 days)

- [ ] Data mode redesign (`surfaces/data-mode.html`)
- [ ] CSV import flow modal (`surfaces/csv-import.html`)
- [ ] Bulk edit + multi-row select
- [ ] Column drag-reorder + pin + resize
- [ ] CategoryTable redesign (`surfaces/category-table.html`)

## Phase 6 — Standalone surfaces (3 days)

- [ ] Image library `/images` (`surfaces/images.html`)
- [ ] Profile `/profile` (`surfaces/profile.html`)
- [ ] Templates gallery before-editor (`surfaces/templates.html`)
- [ ] Master elements panel inside editor (`surfaces/master-elements.html`)

## Phase 7 — Review + presentation (2 days)

- [ ] Review mode (`surfaces/review-mode.html`) — pinned comments, threaded replies
- [ ] PresentationMode redesign (currently `catalog/PresentationMode.jsx`)
- [ ] ExportDialog modal

## Phase 8 — Mobile (2 days)

- [ ] Phone layout for browse/share/light-edit (`surfaces/mobile.html`)
- [ ] Tablet "lite design" layout

## Phase 9 — Polish (1-2 days)

- [ ] Canvas right-click context menu (the 30+ item beast)
- [ ] Shape elements + shape inspector
- [ ] StockImagePicker modal
- [ ] Replace-image dialog repaint
- [ ] Ruler / spacing inspector overlays

## Total: ~20-24 engineering days

Realistic Calendar time with PR reviews, design feedback iterations, real-world bugs: **6-8 weeks** for a single engineer. Halve if two engineers + parallelization.

## What to ship to production first

If you can only ship ONE thing this week → **Phase 1 + Phase 2**. Foundation + Landing. New visitors get the new aesthetic; existing users see no change yet.

If you can ship ONE more thing next week → **Phase 4** (interactive design mode). The central UX promise. Everything else can lag.

## Dependencies

- Phase 4 depends on Phase 3 (editor shell must exist)
- Phase 5/6/7 don't depend on Phase 4 — they can ship in any order after Phase 3
- Phase 8 depends on Phase 5-7 (existing surfaces must be done before mobile variant)
- Phase 9 is polish and can land throughout

## PR template (suggested)

```
## What
[short description]

## Closes parity item(s)
- [ ] Editor · Design tab · Master elements (spec 04 line N)

## Phase
Phase X — [phase name]

## Target mock
surfaces/[file].html

## Testing
- [ ] Visual diff vs target mock
- [ ] /demo route still works
- [ ] Guest-mode gates fire correctly (if applicable)
```
