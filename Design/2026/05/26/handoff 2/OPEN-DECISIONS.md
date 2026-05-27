# OPEN DECISIONS

This file consolidates every open question across the specs into a single place. Hand it to the team / Claude Code as the "first read me before you start" document. Each section answers (or leaves blank) one question.

Mark `[x]` when answered. Add the answer inline. Don't delete questions — the rationale matters.

---

## A. Architecture

### A.1 Data ⇄ Design integration model
**Sketches**: `surfaces/editor.html` (variant A · current), `surfaces/editor-variant-b-unified.html` (variant B), `surfaces/editor-variant-c-hybrid.html` (variant C).

- [ ] **A** Keep two distinct modes (Design / Data / Review), share primitives (cell editor, column picker)
- [ ] **B** Single mode, three views of the same data (Layout / Split / Table) — adaptive inspector always shows the row behind the selection
- [X] **C** Hybrid — Design is default, Data slides up as a drawer (peek or full), bidirectional highlight

Recommendation: **C** — keeps "catalog-first" feel, lets power-users hit ⌘D for the table without losing the canvas. B is more ambitious; defer to v2 if scope is tight.

### A.2 Where CSS variables live
- [ ] Tailwind theme.extend.colors
- [X] Separate `produlog-system.css` imported in main entry
- [ ] PostCSS @layer

Recommendation: ship `produlog-system.css` as-is at first; merge into Tailwind theme in a later cleanup PR.

### A.3 Per-element overrides storage
- [ ] Extend the existing element object on `useCatalogPageStore` (`element.overrides = { fontSize: 18 }`)
- [X] Sidecar `overrides` map keyed by `data-element-id`

Recommendation: sidecar map — keeps element shape stable, easier to clear/migrate.

### A.4 Demo mode entry
- [ ] `/demo` always lands in editor with default sample brand
- [X] `/demo` shows a brand picker first (Maja / Nordbrenn / Argile)

### A.5 Sample brands shipping in v1
- [X] Maja Linen Studio (fashion / home textiles)
- [X] Nordbrenn Lighting
- [X] Studio Argile (ceramics)
- [ ] Just Maja, add others later

---

## B. Edit mode UX

### B.1 Default scope of edits
When the user clicks a text element and types — does it edit the GLOBAL style (every product name on every page) or this OCCURRENCE only?

- [X] Default = global, override is opt-in (one click in inspector)
- [ ] Default = override, "Apply to all" is the explicit action
- [ ] Remember last choice per role (Name / Price / Description) — sticky per session

Recommendation: default = global, scope toggle visible in inspector header. New users mostly want consistency; experts know how to override.

### B.2 Multi-selection behaviour
- [X] Inspector shows intersection of shared props (mixed states show "—")
- [ ] Inspector shows the first-selected element's props, edits apply to all
- [ ] Inspector shows shared, but edits to non-shared props ask to confirm

### B.3 Inline edit vs inspector
Both work today via double-click vs single-click. Confirm the model.
- [X] Single-click = select + inspector adapts
- [X] Double-click = inline cursor + inspector hides
- [X] Escape = back to select state

---

## C. Templates

### C.1 Templates gallery placement
- [ ] Pre-editor screen (you pick a template before any editing) — `surfaces/templates.html`
- [ ] Inside editor as a "Try" mode that doesn't commit — `templates-dirb.html` (Try mode)
- [X] Both — pre-editor for first-time, in-editor for changing your mind

Recommendation: both. They're cheap and serve different moments.

### C.2 Template detail / preview
**Sketch**: `surfaces/template-detail.html`
- [x] All-pages preview, system inspection, three apply modes (Try / Replace / Duplicate)

### C.3 Save-current-as-template
**Sketch**: `surfaces/save-as-template.html`
- [x] Modal with name, description, category, scope, what-to-include toggles, auto-generated preview strips

Open: do we let users *share* templates between workspaces in v1, or workspace-private only?

**Answer**: [X] Yes, share between workspaces — workspaces are secondary in v1; we're building the grundcase first.

### C.4 "Inspired by" modal (DesignInspector)
- [X] Ship in v1 — small palette/typography reference picker inside Design tab
- [ ] Defer — covered by Template gallery already

---

## D. Data mode

### D.1 Column drag-reorder
**Sketch**: `surfaces/data-mode-columns.html` covers drag, pin, resize.
- [x] Drag handle on column header, blue drop indicator
- [X] Confirm: pinned columns can only be reordered within the pinned region _(Claude Code decides — recommended default)_

### D.2 Add-column menu
**Sketch**: see `data-mode-columns.html` → ADD COLUMN MENU
- [x] Primary types: text, number, price, enum, yes/no, date
- [x] Image-library binding requires picking a role (ImageRolePickerMenu)
- [X] Confirm formula columns ship in v1 or v2 _(Claude Code decides — recommend v2)_

### D.3 ImageRolePicker — coverage display
**Sketch**: see `data-mode-columns.html` → RolePickerMenu
- [x] Show coverage % bar per role (e.g. "Main = 100% · Detail = 62%")
- [x] Allow defining new roles inline
- [X] Confirm: roles are workspace-wide or catalog-scoped? → **Workspace-wide**

### D.4 Bulk edit
**Sketch**: see `data-mode-columns.html` → BulkBar
- [x] Multi-row select → amber bulk action bar fixed at bottom
- [x] Operations: Edit fields · Change category · Duplicate · Delete
- [X] Confirm "Edit fields" UX (single-field modal vs full-row editor) _(Claude Code decides)_

### D.5 Form view vs Table view (ProductFormView)
- [ ] Ship in v1
- [X] Defer (covered by inspector in Layout view)

Recommendation: defer. The Layout view's inspector already shows one row's full fields; ProductFormView feels duplicative.

### D.6 Compact density
- [ ] Two densities only (normal / compact)
- [ ] Three (comfortable / normal / compact)
- [X] Slider 32–64px row height

---

## E. Layout details

### E.1 Per-role typography
Critical missing item per parity checklist. Needs designed.
- [X] Three roles fixed: Name / Price / Description
- [ ] User-extendable roles (Tagline, Material, SKU as types…)

Recommendation: ship three fixed roles in v1. User-extendable in v2 once the system has settled.

### E.2 Category header style
**Sketch**: `surfaces/category-header-styles.html` — 5 variants ready
- [x] inline · banner · editorial · overlay · fullPage
- [X] Per-variant extra knobs (bannerHeight, opacity, showChapterNumber) — confirm range _(Claude Code decides)_

### E.3 Border style (cells / rows / none)
- [X] Per-layout setting (cards layout has "border = none", table layout has "border = cells")
- [ ] Global setting (all layouts use the same border style)

### E.4 Page-wide text color
- [ ] Per-page override
- [X] Per-layout (e.g. dark-bg layouts auto-flip to white text)

---

## F. Canvas interactions

### F.1 Right-click context menu (30+ items)
**Sketch**: `surfaces/canvas-context-menu.html`
- [x] 7 sections, ~30 items, submenus for layer/align/transform/crop/save-as
- [X] Confirm: 3 context variants (element / multi-select / empty canvas) — empty canvas keeps it short _(Claude Code decides)_

### F.2 Shape primitives
**Sketch**: `surfaces/shapes.html`
- [x] 10 presets (rect, rounded, circle, line, divider, triangle, diamond, star, arrow, frame)
- [x] Shape inspector: fill / border / radius / position / effects
- [X] Confirm: shapes inherit paper palette by default, or default to acid accent? _(Claude Code decides)_

### F.3 Copy / cut / paste / duplicate
- [x] Standard ⌘ shortcuts + context menu
- [X] Confirm: paste-in-place behaviour (⇧⌘V) — keeps exact x/y from source → **Yes, exact x/y**

### F.4 Spacing inspector overlay
- [X] Ship in v1 — toggleable overlay showing gaps between elements
- [ ] Defer

---

## G. Demo / persistence

### G.1 localStorage TTL for guest sessions
- [ ] 7 days
- [ ] 14 days
- [X] Until manual clear

### G.2 Watermarked preview PDF
- [ ] Ship — low-res preview download available to guests
- [X] Skip — gate all PDF behind signup

### G.3 Migration preview after signup
- [ ] Auto-migrate, show toast "Saved as: …", undo for 24h
- [ ] Show "Preview your workspace" screen before committing

### G.4 Sample-brand rotation
- [ ] Always Maja
- [ ] Rotate weekly across the three
- [X] User picks at /demo entry

---

## H. Mobile

### H.1 Scope of phone variant
- [X] Browse + share + light-edit only (no full editor)
- [ ] Full editor (ambitious; punt to v2?)

### H.2 Tablet behaviour
- [X] Same as desktop with denser chrome
- [ ] "Lite design" mode (read-mostly with quick edits)

---

## I. Out-of-scope (confirmed deferred)

These were considered and explicitly punted from v1:

- Form view (ProductFormView) — covered by inspector
- User-extendable typography roles beyond Name/Price/Desc
- Sharing templates across workspaces
- Stock-image picker built-in (use Unsplash later)
- AI features (auto-arrange, copy generation)

---

## J. Hand-off checklist

Before zipping `handoff/` for delivery to Claude Code:

- [x] Every surface in `surfaces/` opens via static server
- [x] CSS variables in `produlog-system.css` match every surface
- [x] Parity checklist (`specs/04`) reflects new ❌ items resolved
- [x] OPEN-DECISIONS.md (this file) lists every decision the team owes
- [x] All [ ] items above have an opinion / answer beside them
- [x] CLAUDE.md updated with pointer to OPEN-DECISIONS.md and the variant editor surfaces
