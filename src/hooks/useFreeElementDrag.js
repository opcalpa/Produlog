import { useRef, useCallback, useEffect } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';
import { computeGuides, SNAP_THRESHOLD } from '../lib/snapGuides';

// Drag a FREE page object (a user-added text / shape / image, stored in the
// page's `elements` array with absolute x/y). Mirrors useCoverDrag's perf model
// — mutate the node's left/top live during the drag, commit x/y to the store
// ONCE on pointerup (single re-render + undo/redo + persist). Unlike cover
// objects (which store a dx/dy offset off a layout anchor) free objects own an
// absolute x/y, so we write straight to element.x / element.y.
//
// While dragging, the object SNAPS to the page centre and to the other objects
// on the page (their centres and their edges) and reports the matching guide
// lines through `onGuides` so the overlay can draw them. The snapping rules
// themselves live in lib/snapGuides — shared with the older page-edit mode, so
// an object aligns identically whichever path is moving it.
//
//   pageId, elementId — which element to move
//   zoom              — canvas scale, so a screen-pixel delta maps to layout px
//   enabled           — only interactive on the editor canvas (never bareMode)
//   overlayRef        — the page-sized overlay node; measured for page centre
//   onGuides          — called with the active guides (layout px) during a drag
//                       and with [] when they clear. Must be reference-stable.
export default function useFreeElementDrag({ pageId, elementId, zoom = 1, enabled = true, overlayRef, onGuides }) {
  const drag = useRef(null);
  const wasDragged = useRef(false);
  const updateElement = useCatalogPageStore((s) => s.updateElement);

  const onPointerDown = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    const el = e.currentTarget;
    const page = useCatalogPageStore.getState().specialPages[pageId];
    const obj = page?.elements?.find((x) => x.id === elementId);
    if (!obj) return;
    // Snap targets are frozen at grab time: nothing else moves during a drag,
    // and re-reading the store on every pointermove would be pure waste.
    // Hidden objects aren't on the page, so they must not attract the drag.
    const targets = (page.elements || []).filter((x) => (
      x.id !== elementId && !x.hidden
      && Number.isFinite(x.x) && Number.isFinite(x.y)
      && Number.isFinite(x.width) && Number.isFinite(x.height)
    ));
    // The overlay is inset:0 on a full-bleed page, so its offset size IS the
    // page in layout px. offsetWidth (not getBoundingClientRect) because the
    // zoom transform sits on an ancestor and would scale a client rect.
    const node = overlayRef?.current;
    const pageW = node?.offsetWidth || 0;
    const pageH = node?.offsetHeight || 0;
    drag.current = {
      el,
      startX: e.clientX,
      startY: e.clientY,
      baseX: obj.x || 0,
      baseY: obj.y || 0,
      x: obj.x || 0,
      y: obj.y || 0,
      width: Number.isFinite(obj.width) ? obj.width : null,
      height: Number.isFinite(obj.height) ? obj.height : null,
      targets,
      // An unmeasurable page must not fake a centre at 0 — NaN comparisons are
      // false, so page-centre snapping simply drops out while object snapping
      // keeps working.
      pageW: pageW > 0 ? pageW : NaN,
      pageH: pageH > 0 ? pageH : NaN,
      guideKey: '',
      moved: false,
    };
    wasDragged.current = false;
  }, [enabled, pageId, elementId, overlayRef]);

  useEffect(() => {
    if (!enabled) return undefined;
    function emitGuides(d, guides) {
      const key = guides.map((g) => `${g.axis}${Math.round(g.pos)}`).join('|');
      if (key === d.guideKey) return;
      d.guideKey = key;
      onGuides?.(guides);
    }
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
        // Taken once, before anything shifts. Snapping rides inside this same
        // undo step — it must never push one of its own.
        useCatalogPageStore.getState().snapshot();
        document.body.style.userSelect = 'none';
      }
      const z = zoom || 1;
      let x = Math.round(d.baseX + sdx / z);
      let y = Math.round(d.baseY + sdy / z);
      if (d.width !== null && d.height !== null) {
        // Threshold in LAYOUT px, but the user aims in SCREEN px — dividing by
        // zoom keeps the pull equally strong at every zoom level.
        const { guides, snapped } = computeGuides(
          elementId,
          { x, y, width: d.width, height: d.height },
          d.targets,
          d.pageW,
          d.pageH,
          SNAP_THRESHOLD / z,
        );
        // Always recomputed from the raw pointer position, never from the last
        // snapped one, so a snap can't drag the object along with it.
        x = Math.round(snapped.x);
        y = Math.round(snapped.y);
        emitGuides(d, guides);
      }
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
        if (d.guideKey) onGuides?.([]);
        updateElement(pageId, elementId, { x: d.x, y: d.y });
      }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      // Unmounting mid-drag (page switch, undo) must not leave a guide painted.
      if (drag.current?.guideKey) onGuides?.([]);
      drag.current = null;
    };
  }, [enabled, pageId, elementId, zoom, updateElement, onGuides]);

  return { onPointerDown, wasDragged };
}
