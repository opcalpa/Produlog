# Brief for Claude Design — round 2 (targeted, NOT a regenerate)

Paste this into the Claude Design chat that produced this handoff.

---

## Context (read first)

The 2026-05-26 handoff has now been checked against the actual codebase. **~90%
of Direction B is already implemented and live** — the parity checklist
(`specs/04`) tracked *mock coverage*, not what's built, so it badly
under-counts. The verified, code-truth status is in
`specs/04b-status-vs-code-VERIFIED.md`. **Treat 04b as the source of truth for
what exists; do not trust 04's ❌/🟡 marks as "missing from code."**

**Do NOT regenerate the handoff.** Because the code is mostly migrated, a
from-scratch handoff would propose rebuilding working code. This is a *small,
targeted* round-2: a few decisions to bake in, two new surface mocks, and some
internal-inconsistency fixes.

## Decisions now locked (bake these into the mocks/specs)

1. **Data model = standalone Tables + in-editor Data drawer (both).** One
   product DB per workspace is the spine; it's presented two ways:
   - **Standalone Tables route** (already built, full-screen) — the home for
     "data-keeper" users; this is where CSV export + future Shopify/API
     integrations live. Keep it first-class.
   - **In-editor Data drawer (variant C)** — slide-up over the canvas for the
     catalog-first / novice flow. A *focused* view (the catalog's columns,
     inline edit), NOT the whole table, with an "Open in Tables ↗" escape hatch.
   These are not competing; same data, two presentations. Integrations are a
   data-layer concern, presentation-agnostic.

2. **Templates: no "Try" mode.** Applying a template is a normal, **undoable**
   action (Cmd+Z reverts — already wired). Use a transient **"Template applied ·
   Undo"** toast as the discoverable "back out any time," instead of a separate
   Try mode. "Save current as template" is available anytime (already built).

3. **Template detail view = preview + inspect + single "Apply".** Drop the
   three-mode Try/Replace/Duplicate. "Duplicate as new catalog" is **deferred**
   until multi-catalog exists (the app is single-catalog per workspace today).

## What to design (2 new surface mocks)

### A. `surfaces/data-drawer-variant-c.html`
Slide-up Data drawer inside the editor (decision 1 + handoff decision A.1):
- Two heights: **peek** (a few rows, quick glance) and **full** (most of the
  canvas height). Drag handle / toggle between them. Canvas stays visible above.
- A **focused** data grid: only the columns the current catalog uses; inline
  cell edit; reuse the existing `.pl-data-grid` skin.
- **Bidirectional highlight**: hovering/selecting a row highlights its card on
  the canvas and vice-versa.
- An **"Open in Tables ↗"** button that goes to the standalone Tables route for
  heavy data work.
- Dark Direction B chrome; the grid matches the already-shipped Data mode.

### B. `surfaces/template-detail.html` (REPLACE the existing one)
Simplify the existing template-detail mock:
- Large preview + "system inspection" (fonts / 5 colour tokens / layout per
  page type) — keep this, it's good.
- **Footer actions: a single primary "Apply" + "Cancel".** Remove "Try with my
  data" and "Duplicate as new catalog".
- Add the **"Template applied · Undo"** toast pattern (show it as a small
  ghosted state in the mock so engineering knows the target).

## Handoff fixes (internal inconsistencies to correct)

- **README contradiction**: README says "Templates… don't need redesign," but
  `OPEN-DECISIONS` §C + 3 template surfaces add significant template UX. Make the
  README say: template *definitions* stay; template *experience* (picker repaint,
  save-as-template, detail view) is in scope.
- **Template count**: README says "19 templates"; code has **7**
  (`src/data/catalogTemplates.js`). Fix to 7 (or note 7 shipped of a 19-archetype plan).
- **`specs/04`**: stop marking already-built features as ❌. Cross-reference
  `04b` and flip these to ✅: shapes picker, bulk-edit bar, per-role typography,
  category-header styles, context menu, rulers/spacing, 4-step onboarding,
  templates gallery, mode toggle, dark Data mode.

## Do NOT

- Do not regenerate the whole handoff or re-mock already-built surfaces (see 04b
  for the built list: editor chrome, Data mode, shapes, bulk-edit, onboarding,
  templates gallery, profile, images, etc.).
- Do not propose rebuilds of working code. New mocks only for: the Data drawer
  (A) and the simplified template-detail (B).
