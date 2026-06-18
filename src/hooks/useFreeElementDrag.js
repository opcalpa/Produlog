import { useRef, useCallback, useEffect } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Drag a FREE page object (a user-added text / shape / image, stored in the
// page's `elements` array with absolute x/y). Mirrors useCoverDrag's perf model
// — mutate the node's left/top live during the drag, commit x/y to the store
// ONCE on pointerup (single re-render + undo/redo + persist). Unlike cover
// objects (which store a dx/dy offset off a layout anchor) free objects own an
// absolute x/y, so we write straight to element.x / element.y.
//
//   pageId, elementId — which element to move
//   zoom              — canvas scale, so a screen-pixel delta maps to layout px
//   enabled           — only interactive on the editor canvas (never bareMode)
export default function useFreeElementDrag({ pageId, elementId, zoom = 1, enabled = true }) {
  const drag = useRef(null);
  const wasDragged = useRef(false);
  const updateElement = useCatalogPageStore((s) => s.updateElement);

  const onPointerDown = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    const el = e.currentTarget;
    const page = useCatalogPageStore.getState().specialPages[pageId];
    const obj = page?.elements?.find((x) => x.id === elementId);
    if (!obj) return;
    drag.current = {
      el,
      startX: e.clientX,
      startY: e.clientY,
      baseX: obj.x || 0,
      baseY: obj.y || 0,
      x: obj.x || 0,
      y: obj.y || 0,
      moved: false,
    };
    wasDragged.current = false;
  }, [enabled, pageId, elementId]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const d = drag.current;
      if (!d) return;
      const sdx = e.clientX - d.startX;
      const sdy = e.clientY - d.startY;
      // Small dead-zone so a click that wobbles a pixel selects (handled on
      // pointer-down) without nudging the object — only a real drag moves it.
      if (!d.moved && Math.hypot(sdx, sdy) < 4) return;
      if (!d.moved) {
        d.moved = true;
        wasDragged.current = true;
        useCatalogPageStore.getState().snapshot();
        document.body.style.userSelect = 'none';
      }
      const z = zoom || 1;
      const x = Math.round(d.baseX + sdx / z);
      const y = Math.round(d.baseY + sdy / z);
      d.el.style.left = `${x}px`;
      d.el.style.top = `${y}px`;
      d.x = x;
      d.y = y;
    }
    function onUp() {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.moved) {
        document.body.style.userSelect = '';
        updateElement(pageId, elementId, { x: d.x, y: d.y });
      }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, [enabled, pageId, elementId, zoom, updateElement]);

  return { onPointerDown, wasDragged };
}
