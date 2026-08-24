// Snap guides for freely positioned objects — the "Figma feeling" when you drag
// something on a page: it grabs the page centre, or lines up with an object that
// is already there, and a dashed line shows you WHY it stopped where it did.
//
// This lives in lib/ because there are two independent drag paths that both need
// the exact same vocabulary of alignment:
//   1. usePageEditor.js      — the older page-edit mode (CanvasElement)
//   2. useFreeElementDrag.js — the modeless free objects (PageElementsOverlay)
// Keeping one implementation is the whole point: an object must snap the same
// way no matter which path happens to be moving it.
//
// Everything is in LAYOUT pixels (the unscaled page coordinate space that
// element.x / element.y live in) — never screen pixels. The caller converts.
//
// Priority is deliberate: page centre wins over object centres, which win over
// object edges. Only the FIRST match per axis is taken, so at most one vertical
// and one horizontal guide is ever returned — a thicket of lines is noise, not
// help.

export const SNAP_THRESHOLD = 5;

//   elId        — id of the element being dragged (skipped as its own target)
//   rect        — { x, y, width, height } of the dragged element, layout px
//   allElements — the other objects on the page (each with x/y/width/height)
//   pageW/pageH — page size in layout px
//   threshold   — how close (layout px) counts as a hit. Screen-constant snap
//                 means passing SNAP_THRESHOLD / zoom.
// Returns { guides: [{ axis: 'v'|'h', pos }], snapped: { ...rect } }.
export function computeGuides(elId, rect, allElements, pageW, pageH, threshold = SNAP_THRESHOLD) {
  const guides = [];
  const snapped = { ...rect };
  const elCenterX = rect.x + rect.width / 2;
  const elCenterY = rect.y + rect.height / 2;
  const pageCenterX = pageW / 2;
  const pageCenterY = pageH / 2;
  let snappedX = false;
  let snappedY = false;

  if (Math.abs(elCenterX - pageCenterX) < threshold) {
    snapped.x = pageCenterX - rect.width / 2;
    guides.push({ axis: 'v', pos: pageCenterX });
    snappedX = true;
  }
  if (Math.abs(elCenterY - pageCenterY) < threshold) {
    snapped.y = pageCenterY - rect.height / 2;
    guides.push({ axis: 'h', pos: pageCenterY });
    snappedY = true;
  }

  for (const other of allElements) {
    if (other.id === elId) continue;
    const ocx = other.x + other.width / 2;
    const ocy = other.y + other.height / 2;
    if (!snappedX && Math.abs(elCenterX - ocx) < threshold) {
      snapped.x = ocx - rect.width / 2;
      guides.push({ axis: 'v', pos: ocx });
      snappedX = true;
    }
    if (!snappedY && Math.abs(elCenterY - ocy) < threshold) {
      snapped.y = ocy - rect.height / 2;
      guides.push({ axis: 'h', pos: ocy });
      snappedY = true;
    }
  }

  for (const other of allElements) {
    if (other.id === elId) continue;
    if (!snappedX && Math.abs(rect.x - other.x) < threshold) {
      snapped.x = other.x; guides.push({ axis: 'v', pos: other.x }); snappedX = true;
    }
    if (!snappedX && Math.abs((rect.x + rect.width) - (other.x + other.width)) < threshold) {
      snapped.x = other.x + other.width - rect.width; guides.push({ axis: 'v', pos: other.x + other.width }); snappedX = true;
    }
    if (!snappedY && Math.abs(rect.y - other.y) < threshold) {
      snapped.y = other.y; guides.push({ axis: 'h', pos: other.y }); snappedY = true;
    }
    if (!snappedY && Math.abs((rect.y + rect.height) - (other.y + other.height)) < threshold) {
      snapped.y = other.y + other.height - rect.height; guides.push({ axis: 'h', pos: other.y + other.height }); snappedY = true;
    }
  }

  return { guides, snapped };
}

export default computeGuides;
