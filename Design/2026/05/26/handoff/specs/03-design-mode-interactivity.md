# 03 — Design mode interactivity

## The model

In Design mode, **every element in the catalog preview is clickable**. Click any text, image, or product card → the right-side inspector adapts to that element's type. Multi-select via Cmd+click. Marquee-drag selects a region. Double-click text edits inline.

The KEY mechanic is the **scope toggle**: when you change a property, are you changing:
- **Global** — every "product name" on every page? (default for elements that follow a role)
- **Override** — just this one Astrid Tablecloth? (creates an element-level override)

This is the single most important UX decision in the editor.

## How it builds on what's already there

Your codebase already has `data-style-target="header" | "body" | "image" | "group"` attributes on styled text in `PreviewCards.jsx`, `PreviewEditorial.jsx`, etc. These attributes are how `CatalogSidebar.focusStyleSection()` knows where to scroll the user when they click stylized text.

**Keep `data-style-target`.** It already names the role (i.e. "header" = product name, "body" = description, etc).

**Add a second attribute: `data-element-id`.** Each rendered element gets a unique stable ID — `{rowId}::{column}` is fine, e.g. `data-element-id="row-101::product"`.

Together:
```jsx
<div
  data-style-target="header"
  data-element-id={`${row.id}::name`}
  style={applyStyle(documentStyles.productName, overrides[`${row.id}::name`])}
>
  {row.cells[nameColIndex]}
</div>
```

## The data model

### Document-level styles (existing)
Already in `useCatalogPageStore.documentStyles`. Keys like `nameFontFamily`, `priceFontSize`, etc. No change.

### Element-level overrides (new)
Add `overrides` to `useCatalogPageStore`:

```js
overrides: {
  // key: data-element-id
  'row-101::name': {
    role: 'productName',
    overrides: {
      fontSize: 18,        // overrides the global nameFontSize
      italic: true,
    },
  },
  // ... etc
},
```

Helper in the catalog page store:

```js
setOverride: (elementId, role, partial) =>
  set((s) => ({
    overrides: {
      ...s.overrides,
      [elementId]: {
        role,
        overrides: { ...(s.overrides[elementId]?.overrides || {}), ...partial },
      },
    },
  })),

clearOverride: (elementId) =>
  set((s) => {
    const next = { ...s.overrides };
    delete next[elementId];
    return { overrides: next };
  }),
```

### Effective style at render time

```js
function applyStyle(globalStyle, override) {
  return { ...globalStyle, ...(override?.overrides || {}) };
}
```

That's it. Override wins over global, per-property.

## The inspector — scope toggle

Right-side inspector shows the current selection. The HEADER of the inspector has the toggle:

```
┌─────────────────────────────────────┐
│ Selection · Product name            │
│ row-101::name  ● has override       │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ Apply changes to                │ │
│ │ [ All Product names · 6 ]       │ │
│ │ [   Just this · 1   ]            │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Changes here override the global    │
│ style for just this element.        │
└─────────────────────────────────────┘
```

When in `global` scope, control updates `documentStyles[role]`. When in `override` scope, control updates the element's `overrides`. Visual indicators:
- Slider thumb / outline tinted **acid** in global mode
- Slider thumb / outline tinted **warn (orange)** in override mode
- Override badge (●) on element + in inspector header

### Default scope on selection

When the user clicks an element:
- If the element has an existing override → open inspector in `override` scope
- Otherwise → open in `global` scope

Reasoning: respect the user's prior intent. If they overrode it last time, they're probably refining the override.

### "Clear override · revert to global" button

Always present in the inspector when an element has an override. Removes the override entry, re-renders with global style.

## Selection model

### Single selection (default)

Click any element → `setSelection([{ id, role, productId? }])`.

### Multi selection (progressive disclosure)

Cmd+click (or Ctrl+click) — toggle membership.

Inspector header shows `N elements selected`. Body shows:
- **Shared properties** with their values
- **Mixed properties** with `— mixed —` indicator
- **Bulk actions** at the bottom

Changing a shared property applies to all selected. Setting a mixed property writes the value to all.

### Marquee selection

Drag a rectangle on the canvas (mouse-down on background) → on mouse-up, all elements whose bounding box intersects the rectangle become selected.

Existing implementation already exists in `EditorCanvas.jsx`. Keep it.

### Click outside → deselect

Click on canvas whitespace (target === currentTarget) → empty selection. Inspector reverts to its "nothing selected" state — page info, doc stats, etc.

### Escape → deselect

Already in `EditorCanvas.jsx`. Keep it.

## Inspector body — what it shows per element type

### Text (productName, productPrice, productMeta, sectionTitle)
- Content (editable textarea — auto-linked to data source shown below)
- Typography: family, size, weight, color, italic, line height, letter spacing, transform
- "Clear override" button (if override active)
- Position info (auto-managed by layout)

### Image (productImage)
- Source (with thumbnail + "Replace image" button)
- Crop & fit: ratio, focus X/Y, fit (cover/contain), zoom
- Treatment: opacity, B&W toggle, tint

### Product card (productCard)
- Linked product info
- Card display: show price toggle, show meta toggle, "Featured" toggle (spans 2x2)
- Quick layout actions: Hide this product, Move to another page

### Shape (rare; only via Add Shape menu)
- Fill, border, border width, corner radius
- Same position section as text

### Page (canvas clicked, no element selected — page itself)
- Page background color
- Background image (upload, reposition, opacity)
- Page-level text color (recolors all auto-seeded text)
- Page margins

## Inline text editing

Double-click a text element → goes into contenteditable mode, focus inside. Blur or Escape commits. Enter creates a soft line break (catalog-style).

If the element is `_source`-linked to a profile field (e.g. brandName), inline edit is allowed but a banner appears: "This text is linked to your Brand Kit. Editing creates a per-element override." Confirm before committing.

## Drag-to-move

Catalog pages with `type: 'free'` (and the cover/back) support free-form positioning of `_source`-linked elements. Existing implementation is in `EditorCanvas.jsx`. Keep it.

For data-driven catalog pages (cards layout etc.), elements are auto-positioned by the grid; drag is disabled. The inspector says "Position is auto-managed by the layout. Use the page rail to reorder."

## Visual cues

### Hover
2px acid outline at 4px offset (outside the element box). Role label appears above as a small pill.

### Selected
Solid 2px acid outline at 4px offset. Role label persistent.

### Has override
8px orange dot on top-right corner of the element. Inspector header shows ● has override.

### Mixed selection
Solid acid outline on each selected element. Inspector header shows count + "mixed" status.

### Editing inline
Acid caret blink. Outline becomes solid acid at 0 offset.

### Marquee region
Light acid background + acid border on the marquee rect. Label "Marquee · N elements" attached.

## Keyboard

- `Esc` — deselect / exit edit mode
- `⌘C / ⌘V / ⌘D` — copy / paste / duplicate selection
- `Delete / Backspace` — delete selection (with confirm for multi)
- `⌘Z / ⌘⇧Z` — undo / redo
- Arrow keys (when single-selected, free-form page) — nudge 1px / shift+arrow 10px
- `⌘A` — select all on current page (free-form pages only)

## What this replaces in the current code

| Current pattern                                  | New pattern                                  |
|--------------------------------------------------|----------------------------------------------|
| Click styled text → `focusStyleSection()` scrolls sidebar to that style section | Click → inspector adapts; scope toggle replaces "go find the right sidebar section" |
| `PreviewToolbar` horizontal bar with all font controls | Inspector hosts typography controls. Toolbar only has zoom/undo/preview-mode/edit-toggle/grid |
| Per-element override only via inline text edit + style override pickup | Explicit scope toggle in inspector; visible per-element override indicator |
| Element-level deletion via canvas context menu only | Inspector has Delete + canvas context menu both |

## Open questions for the team

1. **Default scope on selection** — proposed: "remember last choice per role". An alternative is "always start global." Confirm.
2. **Override storage** — proposed: separate `overrides` map keyed by element-id (decoupled from element rendering data). Alternative: store overrides inline on the rendered element. Map is cleaner; inline is faster. Confirm.
3. **Element-id format** — proposed: `{rowId}::{column}` for data-driven, `{elementId}` for free-form. Confirm.
4. **Override migration** — if an element ID changes (e.g. row deleted), what happens to its overrides? Proposed: garbage-collect on save.
5. **Should sectionTitle have overrides?** It only appears once per category divider — global edits should suffice. Confirm whether to expose the scope toggle for it.
