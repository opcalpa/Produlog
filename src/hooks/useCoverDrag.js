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
// Returns an onPointerDown to attach + a `wasDragged` ref so the component can
// suppress the click-to-select/edit that would otherwise fire right after a drag.
//
//   eid, role — the object's data-element-id + data-role (override key)
//   zoom      — canvas scale, so a screen-pixel delta maps to layout pixels
//   enabled   — only true in the editing canvas (never preview / bareMode)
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
      startX: e.clientX,
      startY: e.clientY,
      baseDx: cur.dx || 0,
      baseDy: cur.dy || 0,
      dx: cur.dx || 0,
      dy: cur.dy || 0,
      moved: false,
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
      d.dx = Math.round(d.baseDx + sdx / z);
      d.dy = Math.round(d.baseDy + sdy / z);
      // Mutate the DOM directly — no store write, no document re-render mid-drag.
      if (d.el) d.el.style.transform = `translate(${d.dx}px, ${d.dy}px)`;
    }
    function onUp() {
      const d = drag.current;
      drag.current = null;
      if (d?.moved) {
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
