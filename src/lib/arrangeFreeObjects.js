// Pure geometry helpers for arranging a multi-selection of FREE overlay objects
// (text / shape / image). Shared by the Inspector's ArrangePanel and the
// right-click menu so both behave identically. Callers pass the store's
// updateElement so every edit rides undo/redo + persist.

// The page + element objects for the selected ids. A selection lives on one
// page, so we return the first page that holds 2+ of them.
export function resolveFreeEls(specialPages, ids) {
  const idSet = new Set(ids);
  for (const [pageId, page] of Object.entries(specialPages || {})) {
    const els = (page?.elements || []).filter((el) => idSet.has(el.id));
    if (els.length >= 2) return { pageId, els };
  }
  return { pageId: null, els: [] };
}

// Dominant spread axis ('h' wider, 'v' taller) — the natural distribute axis.
export function autoAxis(els) {
  if (els.length < 2) return 'h';
  const xs = els.map((e) => e.x + e.width / 2);
  const ys = els.map((e) => e.y + e.height / 2);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  return spanY > spanX ? 'v' : 'h';
}

// Equal gap implied by the current bounding span (keeps first + last in place).
export function currentGap(sorted, axis) {
  if (sorted.length < 2) return 0;
  const sizeKey = axis === 'h' ? 'width' : 'height';
  const posKey = axis === 'h' ? 'x' : 'y';
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const span = (last[posKey] + last[sizeKey]) - first[posKey];
  const sumSize = sorted.reduce((s, e) => s + e[sizeKey], 0);
  return Math.max(0, Math.round((span - sumSize) / (sorted.length - 1)));
}

// Lay the objects out sequentially from the first with `g` px gaps (sorted by axis).
export function layoutWithGap(updateElement, pageId, els, axis, g) {
  const sizeKey = axis === 'h' ? 'width' : 'height';
  const posKey = axis === 'h' ? 'x' : 'y';
  const sorted = [...els].sort((a, b) => a[posKey] - b[posKey]);
  let cursor = sorted[0][posKey];
  for (const el of sorted) {
    updateElement(pageId, el.id, { [posKey]: Math.round(cursor) });
    cursor += el[sizeKey] + g;
  }
}

// Distribute with EQUAL gaps derived from the current span (first/last fixed).
export function distribute(updateElement, pageId, els, axis) {
  const posKey = axis === 'h' ? 'x' : 'y';
  const sorted = [...els].sort((a, b) => a[posKey] - b[posKey]);
  layoutWithGap(updateElement, pageId, els, axis, currentGap(sorted, axis));
}

// Align the selection to each other along one edge/centre.
export function align(updateElement, pageId, els, dir) {
  const minX = Math.min(...els.map((e) => e.x));
  const maxX = Math.max(...els.map((e) => e.x + e.width));
  const minY = Math.min(...els.map((e) => e.y));
  const maxY = Math.max(...els.map((e) => e.y + e.height));
  for (const el of els) {
    let u = {};
    switch (dir) {
      case 'left': u = { x: Math.round(minX) }; break;
      case 'centerH': u = { x: Math.round((minX + maxX) / 2 - el.width / 2) }; break;
      case 'right': u = { x: Math.round(maxX - el.width) }; break;
      case 'top': u = { y: Math.round(minY) }; break;
      case 'centerV': u = { y: Math.round((minY + maxY) / 2 - el.height / 2) }; break;
      case 'bottom': u = { y: Math.round(maxY - el.height) }; break;
    }
    updateElement(pageId, el.id, u);
  }
}
