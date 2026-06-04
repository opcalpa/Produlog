import { useRef, useCallback, useEffect } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Drag a structured-cover object (eyebrow/title/logo/divider/contact) by writing
// a non-destructive {dx, dy} offset into its override. The template layout is the
// zero-offset default; dragging only nudges the object off that anchor.
//
// Performance: during the drag we mutate the element's `transform` DIRECTLY on the
// DOM node (captured at pointerdown) and DO NOT touch the store — so the whole
// document (DocumentPreview renders every page) is not re-rendered on every mouse
// move. We commit the final offset to the store ONCE on pointerup, which triggers
// a single re-render whose computed transform already matches the DOM (no flicker)
// and gives undo/redo + persist for free.
//
// Snapping: while dragging we measure the object + its cover root (data-cover-root)
// and snap the object's centre to the page centre axes, drawing guide lines — all
// imperative (no React state) to stay in the no-re-render fast path.
//
// Returns an onPointerDown to attach + a `wasDragged` ref so the component can
// suppress the click-to-select/edit that would otherwise fire right after a drag.
//
//   eid, role — the object's data-element-id + data-role (override key)
//   zoom      — canvas scale, so a screen-pixel delta maps to layout pixels
//   enabled   — only true in the editing canvas (never preview / bareMode)
const SNAP_PX = 6; // screen-pixel threshold for centre snapping

// Lazily create / toggle a snap guide line inside the cover root. axis 'v' is a
// vertical line at the page's horizontal centre; 'h' is horizontal at the centre.
function setGuide(d, axis, on) {
  const key = axis === 'v' ? 'guideV' : 'guideH';
  if (on) {
    if (!d[key]) {
      const g = document.createElement('div');
      g.dataset.coverGuide = axis;
      g.style.position = 'absolute';
      g.style.pointerEvents = 'none';
      g.style.zIndex = '60';
      if (axis === 'v') { g.style.left = '50%'; g.style.top = '0'; g.style.height = '100%'; g.style.borderLeft = '1px dashed #f43f5e'; }
      else { g.style.top = '50%'; g.style.left = '0'; g.style.width = '100%'; g.style.borderTop = '1px dashed #f43f5e'; }
      d.root.appendChild(g);
      d[key] = g;
    }
  } else if (d[key]) {
    d[key].remove();
    d[key] = null;
  }
}

export default function useCoverDrag({ eid, role, zoom = 1, enabled = true }) {
  const drag = useRef(null);
  const wasDragged = useRef(false);
  const setOverride = useCatalogPageStore((s) => s.setOverride);

  const onPointerDown = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    const el = e.currentTarget; // capture synchronously — the node we'll mutate live
    const cur = useCatalogPageStore.getState().overrides[eid]?.overrides || {};
    drag.current = {
      el,
      root: el.closest('[data-cover-root]'),
      startX: e.clientX,
      startY: e.clientY,
      baseDx: cur.dx || 0,
      baseDy: cur.dy || 0,
      dx: cur.dx || 0,
      dy: cur.dy || 0,
      moved: false,
      guideV: null,
      guideH: null,
    };
    wasDragged.current = false;
  }, [enabled, eid]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const d = drag.current;
      if (!d) return;
      const sdx = e.clientX - d.startX;
      const sdy = e.clientY - d.startY;
      // Movement threshold so a plain click still selects (no micro-offset).
      if (!d.moved && Math.hypot(sdx, sdy) < 3) return;
      if (!d.moved) {
        d.moved = true;
        wasDragged.current = true;
        useCatalogPageStore.getState().snapshot();
        document.body.style.userSelect = 'none';
      }
      const z = zoom || 1;
      let dx = Math.round(d.baseDx + sdx / z);
      let dy = Math.round(d.baseDy + sdy / z);
      // Apply the raw offset, then measure to test centre snapping.
      d.el.style.transform = `translate(${dx}px, ${dy}px)`;
      let snapV = false, snapH = false;
      if (d.root) {
        const er = d.el.getBoundingClientRect();
        const rr = d.root.getBoundingClientRect();
        const objCx = er.left + er.width / 2, pageCx = rr.left + rr.width / 2;
        const objCy = er.top + er.height / 2, pageCy = rr.top + rr.height / 2;
        if (Math.abs(objCx - pageCx) < SNAP_PX) { dx += Math.round((pageCx - objCx) / z); snapV = true; }
        if (Math.abs(objCy - pageCy) < SNAP_PX) { dy += Math.round((pageCy - objCy) / z); snapH = true; }
        if (snapV || snapH) d.el.style.transform = `translate(${dx}px, ${dy}px)`;
        setGuide(d, 'v', snapV);
        setGuide(d, 'h', snapH);
      }
      d.dx = dx;
      d.dy = dy;
    }
    function onUp() {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      setGuide(d, 'v', false);
      setGuide(d, 'h', false);
      if (d.moved) {
        document.body.style.userSelect = '';
        // Commit once. The re-render's computed transform matches the live DOM.
        setOverride(eid, role, { dx: d.dx, dy: d.dy });
      }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, [enabled, eid, role, zoom, setOverride]);

  return { onPointerDown, wasDragged };
}
