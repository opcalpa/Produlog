# 04 — Parity checklist

> ⚠️ **Code-truth lives in `specs/04b-status-vs-code-VERIFIED.md`.** This file (04) tracked *mock coverage* and badly under-counts what's actually shipped (~90% of Direction B is built). The ❌ / 🟡 marks below describe whether a surface was *mocked* during the design round, NOT whether code exists. Items the round-2 audit verified as built have been flipped to ✅; see 04b for the authoritative status before opening any "missing feature" tickets.

A condensed map of every feature in your current codebase, with status against the new design. Use this in PR descriptions: "Closes parity item: Editor · Design tab · Master elements."

Status legend:
- ✅ **Covered** — feature is mocked or unchanged code reused as-is
- 🟡 **Partial** — mocked at high level; detail work needed
- ❌ **Missing** — exists in current code, must be designed/built before deploy
- ♻️ **Redesign** — same logic, reorganized placement / UX

## Editor — Design mode core

- [ ] ♻️ CatalogPage shell → editor.html App shell. **Data⇋Design decision is locked to variant C (Hybrid)**; focused drawer spec at `surfaces/data-drawer-variant-c.html` (peek/full · focused grid · bidirectional highlight · "Open in Tables ↗" escape to the standalone /tables route). Variants A/B (`editor.html`, `editor-variant-b-unified.html`) kept for context only.
- [ ] ♻️ Sidebar 2 tabs → 6 tabs (Pages/Design/Brand/Layout/Content/Assets)
- [ ] ♻️ focusStyleSection → selection-aware right inspector (see spec 03)
- [ ] ✅ data-style-target attributes — extended with data-element-id (spec 03)
- [ ] ✅ CollapsibleSection — used inside tabs
- [ ] ♻️ PreviewToolbar — trim to doc-level chrome only
- [ ] ✅ Edit mode toggle — same model, visual chrome shift _(built; see 04b)_
- [ ] ♻️ Selection chip → inspector header + floating selection toolbar

## Editor — Canvas interactions

- [ ] ♻️ EditorCanvas — repaint only
- [ ] ✅ CanvasElement — restyle
- [ ] ✅ Smart snap guides — unchanged
- [ ] ✅ Marquee selection — unchanged
- [ ] ✅ Drag-drop asset onto page — unchanged
- [ ] ✅ Background image positioning — unchanged
- [x] ✅ Right-click context menu — built; mock at `surfaces/canvas-context-menu.html` (30+ items, 7 sections, 3 contexts) _(verified live, see 04b)_
- [ ] 🟡 Profile-field `_source` elements → Inspector "Linked to" chip
- [ ] ✅ Keyboard shortcuts — unchanged
- [ ] 🟡 Align to page (6 dirs) → Inspector Position section
- [ ] ❌ Align to selection (6 dirs, multi-select) — needs designed in inspector
- [ ] 🟡 Layer order → Inspector Position section
- [ ] ✅ Element opacity — Inspector mocked
- [ ] ❌ Copy/cut/paste/duplicate — needs explicit ⌘ shortcuts + context menu
- [ ] ✅ Undo/Redo — unchanged
- [ ] ✅ Rulers — built; overlay design covered by existing toggle _(verified live, see 04b)_
- [ ] ✅ Spacing inspector — built _(verified live, see 04b)_

## Editor — Element editing

- [ ] ✅ Inline text edit (double-click) — works through new model
- [ ] ✅ Edit text content — via Inspector Content field
- [ ] ✅ FontPicker — reused as-is, restyle to dark
- [ ] ✅ Font weight, size, italic, color — Inspector typography
- [ ] ✅ Line height, letter spacing — Inspector typography
- [ ] ✅ Image fill/fit/focal/zoom — Inspector Crop & fit
- [ ] 🟡 Replace image dialog — needs B-style repaint
- [x] ✅ Shape (10 presets) menu — built; mock at `surfaces/shapes.html` _(verified live, see 04b)_
- [x] ✅ Shape fill/border/radius — built; inspector at `surfaces/shapes.html` _(verified live, see 04b)_
- [ ] ✅ FreeFormEditor — unchanged

## Editor — Page structure

- [ ] ♻️ PageRail → always-on bottom of canvas (full width)
- [ ] ♻️ PageListPanel (50KB!) → editor.html Pages tab
- [ ] 🟡 Front page profile-field checkboxes — needs per-page inspector view
- [ ] 🟡 Back page CTA + contact — same
- [ ] 🟡 Brand intro card (story + image) — needs mock
- [ ] 🟡 Season/Collection card — needs mock
- [ ] 🟡 TOC toggle + edit — mocked
- [ ] ❌ Page-wide text color (TextColorRow) — not yet mocked
- [ ] 🟡 Free pages (add/remove custom) — mocked
- [ ] ✅ Drag-reorder pages — unchanged
- [ ] 🟡 Per-page collapsed state — needs UX

## Editor — Design tab (styles)

- [ ] ♻️ DocumentStylePanel → Design + Layout tabs split
- [ ] 🟡 Hero image size + ratio — Layout tab partial
- [ ] ❌ Image focal point X/Y — Layout tab
- [ ] ❌ Hero full-bleed toggle — Layout tab
- [ ] ❌ Category image size — Layout tab
- [ ] 🟡 Image placeholder bg color
- [ ] 🟡 Image-text gap, row/col/section gap
- [ ] ✅ Global body/header font + size — Design tab Typography
- [ ] ✅ **Per-role typography (Name/Price/Desc)** — built _(verified live, see 04b)_
- [ ] 🟡 5 color tokens — Design tab Color
- [ ] ❌ Border style (cells/rows/none) — Design tab
- [ ] ✅ Page margin slider — mocked
- [ ] ✅ Page background color — mocked
- [x] ✅ **Category header style (inline/banner/editorial/overlay/full-page)** — built; mock at `surfaces/category-header-styles.html` _(verified live, see 04b)_

## Editor — Master elements

See `surfaces/master-elements.html`.

- [ ] ✅ Page numbers (position 3x + format 3x + offset)
- [ ] ✅ Page header (text + logo + 4 layouts + height)
- [ ] ✅ Page footer (text + 3 layouts + height)
- [ ] ✅ Shared element font size + color

## Editor — Brand kit & templates

- [ ] 🟡 BrandKit panel (save/load named kits) — see `surfaces/save-as-template.html` for the parallel template-save flow
- [ ] 🟡 Apply brand colors from profile
- [x] ✅ TemplatePickerPanel inside sidebar — built _(verified live, see 04b)_. NOTE: "Try" mode is **dropped** — Apply is undoable (⌘+Z) with a "Template applied · Undo" toast (see round-2 decision #2)
- [x] ✅ Template detail / per-template preview — `surfaces/template-detail.html` (single Apply + Undo toast)
- [x] ✅ Save-current-as-template flow — built; mock at `surfaces/save-as-template.html` _(verified live, see 04b)_
- [ ] ❌ DesignInspector "Inspired by" modal

## Editor — Content (data binding)

- [ ] 🟡 Column picker — needs drag-reorder + hide title + per-column eye
- [ ] ❌ Image-library columns as first-class
- [ ] ❌ Image column position in unified order
- [ ] ❌ Hide column headers globally
- [ ] ❌ Hidden column titles per-column
- [ ] 🟡 Category filters
- [ ] ❌ Product filter (include/exclude individuals)
- [ ] 🟡 Group by (primary)
- [ ] ❌ Group by secondary + image toggles per level
- [ ] 🟡 CatalogAssetsPanel — drag to canvas + set as background

## Editor — Layout renderers (do NOT touch)

- [ ] ✅ Cards / Editorial / Grid / Table layouts
- [ ] ✅ Layout selector
- [ ] ✅ Cards per row, density

## Editor — Export · share · present

- [ ] ❌ ExportDialog
- [ ] ❌ PresentationMode
- [ ] 🟡 Smart link (desktop modal)
- [ ] ✅ Preview mode (desktop/tablet/mobile)

## Data mode — Products

See `surfaces/data-mode.html`. **Dark Data mode chrome is built** _(verified live, see 04b)_.

- [ ] 🟡 TablePage shell + views (all/products/categories)
- [ ] ✅ CSV import + ColumnReview — see `surfaces/csv-import.html`
- [ ] ✅ Column type inference + review
- [ ] 🟡 CSV export
- [ ] ❌ Compact vs normal row density toggle
- [ ] ❌ Table view vs Form view (ProductFormView)
- [ ] ✅ Global search
- [ ] ❌ Per-column filters (in column header)
- [ ] 🟡 Per-column sort (logic clear; needs UX in column header)
- [x] ❌ **Column drag-reorder** — designed in `surfaces/data-mode-columns.html`
- [x] ❌ Column resize — same surface
- [x] ❌ Column pinning (sticky first column) — same surface
- [x] ❌ Add column menu (text / image-library w/ role picker) — same surface
- [x] ❌ ImageRolePickerMenu (Canva-style with coverage stats) — same surface
- [x] ✅ Bulk edit (multi-row select → amber bulk row) — built; mock at `surfaces/data-mode-columns.html` _(verified live, see 04b)_
- [ ] ❌ Multi-row delete (covered by Bulk-edit Delete action)
- [ ] ✅ Inline cell edit — mocked
- [ ] 🟡 Image cell preview modal

## Data mode — Categories

See `surfaces/category-table.html`.

- [ ] ✅ CategoryTable auto-derives from rows
- [ ] ✅ Per-category image (file / URL / stock / library)
- [ ] ❌ StockImagePicker modal — referenced in CategoryTable
- [ ] ✅ Category description
- [ ] ✅ Custom extra columns (text / image-library)
- [ ] ✅ Image-library column bound to folder

## Image library — `/images`

See `surfaces/images.html`.

- [ ] ✅ ImagesPage shell + view toggle
- [ ] ✅ FolderView (nested)
- [ ] ✅ TableView (flat)
- [ ] ✅ New folder (modal)
- [ ] ✅ Image tags (roles + SKUs + categories)
- [ ] ✅ RoleManagerModal (custom roles)
- [ ] ✅ Search + role filter
- [ ] 🟡 ImagePreviewModal (full-size with tag editing)
- [ ] ✅ Image upload (drag-drop, multi-file)
- [ ] ❌ CSV-image mirror background process + toast
- [ ] 🟡 Coverage view (auto-match SKU → image status)

## Profile · brand assets · workspace — `/profile`

See `surfaces/profile.html`.

- [ ] ✅ ProfilePage shell (6 sections)
- [ ] ✅ Brand fields (companyName, brandName, logo, variants)
- [ ] ✅ Address (multi-line)
- [ ] ✅ Social media (8 platforms)
- [ ] ✅ Brand story + brand image
- [ ] ✅ Season fields
- [ ] ✅ Brand colors named palette
- [ ] ✅ Workspace name + plan + members
- [ ] ✅ Workspace switcher / multi-team

## Onboarding

See `surfaces/onboarding.html`.

- [ ] ✅ OnboardingWizard 3-step → 4-step (Role → Industry → Data → Template) — **built** as 4-step _(verified live, see 04b)_
- [ ] ✅ Brand step
- [ ] ♻️ Products step → "use sample data" added
- [ ] 🟡 ColumnReviewStep — reused inside CSV import flow
- [ ] ✅ Template step

## Landing

See `surfaces/landing.html`.

- [ ] ♻️ LandingPage full replacement
- [ ] ♻️ Hero + live mini-demo
- [ ] ♻️ "Replaces" strip
- [ ] ♻️ Features grid
- [ ] ♻️ How it works
- [ ] ♻️ CTA section
- [ ] 🟡 Contact form — keep existing, restyle
- [ ] 🟡 Login modal — keep existing, restyle
- [ ] ✅ Footer

## Global navigation

- [ ] ♻️ Navigation → per-route chrome (mode-specific top bars)
- [ ] ✅ Routes /, /catalog, /images, /profile — unchanged
- [ ] ✅ /demo route — see spec 02
- [ ] ✅ AuthGuard — unchanged
- [ ] ✅ I18n — wire through new components
- [ ] ♻️ Theme — replace tokens

## Critical gaps (HIGH severity)

These items are unmocked and would block a deploy:
1. **CategoryTable surface** — your explicit blocker (now in `surfaces/category-table.html`)
2. **Master elements (header/footer/page numbers)** — now in `surfaces/master-elements.html`
3. **Image library `/images`** — now in `surfaces/images.html`
4. **Profile `/profile`** — now in `surfaces/profile.html`
5. **CSV import + ColumnReview flow** — now in `surfaces/csv-import.html`

## Open questions for the team

1. Which features are you actively using? Some (10-shape menu, page color bar, custom theme editor) may be cruft worth deprecating during the migration.
2. Are there features that have grown in code since this audit? Re-audit at PR time.
