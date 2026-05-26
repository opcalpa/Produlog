# 04b — Parity status vs ACTUAL code (verified)

> Companion to `04-parity-checklist.md`. That file tracks **mock coverage**
> (is there a Direction B design for X). This file tracks **what is already
> built in `src/`** — checked against the running app on `/demo`, not guessed.
>
> Generated 2026-05-27 during an autonomous build session on branch
> `feat/direction-b-handoff`. Legend: ✅ built & live · 🟡 partial · ❌ absent.
> "(browser-verified)" = confirmed by driving the app; "(code-read)" = read
> the implementing code; "(grep)" = lighter confidence.

## Headline

**The Direction B migration is much further along than `04` implies — roughly
90%+ shipped and live.** Foundation, editor chrome, mode toggle, dark Data
mode, inspector, onboarding (4-step), templates gallery, shapes, bulk-edit,
context menu, rulers, per-role typography, overrides — all already in the
codebase. The original parity checklist marks many of these ❌/🟡 because they
weren't *mocked*; in code they exist.

A grep-based audit early in this session **wrongly flagged several as
gaps** (shapes picker, bulk-edit bar). Live verification corrected that — noted
inline below so the record is honest.

## Corrections to `04` (things `04`/early-audit called missing that are DONE)

| Item | `04` says | Reality | Evidence |
|---|---|---|---|
| Foundation (CSS tokens, ui primitives, usePersist, isGuest) | Phase 1 to build | ✅ built | src/styles/produlog-system.css imported; src/components/ui/{Button,Toggle,Segmented,Chip,Avatar,Inspector}.jsx; src/hooks/usePersist.js (code-read) |
| Mode toggle (Design/Data/Review) | ♻️ to build | ✅ built & live | EditorAppBar.jsx:55-57; CatalogPage.jsx:156 (browser-verified) |
| Dark Data mode + right inspector | 🟡 | ✅ built & live | /demo Data view (browser-verified) |
| Shapes picker (10 presets) + inspector | ❌ "no picker UI" | ✅ built | PreviewToolbar.jsx:592 `ShapeMenu` (10 presets, DB popover); ShapeInspector.jsx; CanvasElement.jsx SHAPE_PATHS (code-read) |
| Bulk-edit bar (multi-row) | ❌ "no action bar" | ✅ built | DataTable.jsx:454 bulk bar (count+delete), :611 per-column bulk row (code-read) |
| Per-role typography (Name/Price/Desc) | ❌ "critical missing" | ✅ built | DocumentStylePanel.jsx:281; useCatalogPageStore schema (code-read) |
| Category header 5 styles | ❌ | ✅ built | CategoryHeader.jsx renders inline/banner/editorial/overlay/full (code-read) |
| Context menu, align-to-selection, copy/paste, rulers, spacing overlay | ❌/🟡 | ✅ built | CanvasContextMenu.jsx, usePageEditor.js, Rulers.jsx, SpacingOverlay.jsx (code-read) |
| Onboarding 4-step | ♻️ | ✅ built | OnboardingWizard.jsx STEPS=[role,industry,data,template] (code-read) |
| Sidebar tabs | "6 tabs" | ✅ 4 tabs (deliberate) | Pages/Content/Design/Assets — consolidated 6→4 per prior decision (browser-verified) |
| Templates gallery (pre-editor) | ❌ | ✅ built, already Direction B | TemplatesGallery.jsx (code-read) |

## Built THIS session (was genuinely absent)

- ✅ **Save-current-as-template** — `useUserTemplatesStore.js`,
  `SaveAsTemplateModal.jsx`, wired into `TemplatePickerPanel.jsx`. Capture
  current documentStyles (filtered by include toggles) → reusable user
  template. Persists (IDB + best-effort cloud), survives reload.
  (browser-verified end-to-end on /demo: save → "Your templates" → reload → still there.)
  Commit `43cf161`.
- ✅ **TemplatePickerPanel repainted** to Direction B (was light/indigo).
  Same commit.

## Genuinely remaining (verified absent)

| Item | Status | Notes / risk |
|---|---|---|
| **Editor variant C — Data as slide-up drawer** (decision A.1) | ❌ | CatalogPage.jsx:161 currently *navigates* to the table route on mode='data' (variant A). The chosen variant C (Data drawer over canvas + bidirectional highlight) is the **main remaining architectural piece**. HIGH risk to do unattended — touches central CatalogPage. Deferred to a supervised session. Plan below. |
| **Template detail view** (Try / Replace / Duplicate apply modes) | ❌ | Gallery/picker only do single apply. `surfaces/template-detail.html`. Self-contained, medium effort. |
| **Brand-picker at /demo** (decision A.4) | ❌/🟡 | `/demo` lands straight in the editor with furniture sample data — no Maja/Nordbrenn/Argile picker. (browser-verified.) Either not built or the chosen sample is sticky. Worth confirming intent. |
| "Inspired by" / DesignInspector button | 🟡 | Exists & works, but still old violet/light styling in CatalogSidebar.jsx:236 (the "Skapa från inspiration" button) — needs a Direction B repaint. |

## Recommended next order (for a supervised session)

1. **Repaint the few stragglers** still in old styling (DesignInspector entry
   button; audit any other light/indigo panels) — low risk, quick wins.
2. **Template detail view** (Try/Replace/Duplicate) — self-contained.
3. **Editor variant C (Data drawer)** — the big one; do it supervised with a
   feature flag so the current route-nav stays as fallback. Sketch: replace
   `handleSetMode('data')` navigation with a slide-up overlay rendering the
   existing `DataTable` for the catalog's products; add bidirectional
   row↔card highlight; keep design/review in-place as today.
