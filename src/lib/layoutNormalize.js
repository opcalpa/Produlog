// Layout taxonomy normalisation.
//
// User-facing model (post-rewrite): two top-level choices —
//   • 'table'  — data-first, tabular rows
//   • 'visual' — image-first, controlled by itemsPerRow + labelStyle
//
// Underlying renderers (kept as-is for stability):
//   PreviewTable / PreviewCards / PreviewGrid / PreviewEditorial
//
// Translation rules:
//   visual + itemsPerRow=1                  → editorial renderer
//   visual + itemsPerRow≥2 + label=inline   → cards renderer (Name: X)
//   visual + itemsPerRow≥2 + label=caps     → grid renderer  (NAME X)
//
// Legacy layout values ('cards' / 'grid' / 'editorial') keep working —
// they're mapped on read. Existing documents render identically without
// any migration step; the LayoutPanel just shows them as 'visual' with
// the corresponding sub-controls so the new UI feels consistent.

export function normalizeLayout(ds) {
  const raw = ds?.layout || 'visual';
  // cardsPerRow is the legacy field name we keep using as the canonical
  // source so existing saved documents render unchanged. The new UI just
  // exposes it as "Items per row" and extends its range to 1-6.
  const itemsPerRow = typeof ds?.cardsPerRow === 'number'
    ? ds.cardsPerRow
    : (raw === 'editorial' ? 1 : 4);
  const labelStyle = ds?.labelStyle
    || (raw === 'cards' ? 'inline' : 'caps');

  if (raw === 'table') return { layout: 'table', itemsPerRow, labelStyle };
  // Anything image-first becomes 'visual' in the new model.
  return { layout: 'visual', itemsPerRow, labelStyle };
}

// Resolve which underlying preview renderer the current documentStyles
// should drive. Returns one of: 'table' | 'cards' | 'grid' | 'editorial'.
// DocumentPreview reads this and routes accordingly.
export function pickRenderer(ds) {
  const raw = ds?.layout || 'visual';
  if (raw === 'table') return 'table';
  const n = normalizeLayout(ds);
  if (n.itemsPerRow === 1) return 'editorial';
  if (n.labelStyle === 'inline') return 'cards';
  return 'grid';
}

// Apply a new user-facing layout choice while preserving sub-controls.
// Returns a patch suitable for onDocumentStyleChange.
export function applyLayoutChoice(currentDs, choice) {
  if (choice === 'table') {
    return { layout: 'table' };
  }
  // 'visual' — preserve existing itemsPerRow and labelStyle if present,
  // else seed sensible defaults so the user sees a real grid immediately.
  const n = normalizeLayout(currentDs);
  return {
    layout: 'visual',
    cardsPerRow: n.itemsPerRow,
    labelStyle: n.labelStyle,
  };
}
