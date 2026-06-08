import { useRef, useEffect, useCallback } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Resize (8 handles) + rotate a free overlay object directly on the canvas.
// Same perf model as the drag hooks: mutate the node's geometry live during the
// gesture, commit to the store ONCE on pointerup (single re-render + undo/redo +
// persist). Resize is axis-aligned (best when rotation = 0); rotate writes a
// `rotation` (degrees) the renderer applies as a CSS transform.
//
//   nodeRef — ref to the element wrapper we mutate live
//   zoom    — canvas scale, so a screen delta maps to layout px
export default function useElementTransform({ pageId, elementId, nodeRef, zoom = 1, enabled = true }) {
  const op = useRef(null);
  const updateElement = useCatalogPageStore((s) => s.updateElement);

  const getEl = useCallback(() => {
    const page = useCatalogPageStore.getState().specialPages[pageId];
    return page?.elements?.find((x) => x.id === elementId) || null;
  }, [pageId, elementId]);

  const startResize = useCallback((dir) => (e) => {
    if (!enabled || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const el = getEl();
    if (!el || !nodeRef.current) return;
    op.current = {
      kind: 'resize', dir, node: nodeRef.current,
      startX: e.clientX, startY: e.clientY,
      baseX: el.x || 0, baseY: el.y || 0, baseW: el.width || 0, baseH: el.height || 0,
      x: el.x || 0, y: el.y || 0, w: el.width || 0, h: el.height || 0, moved: false,
    };
  }, [enabled, getEl, nodeRef]);

  const startRotate = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const el = getEl();
    if (!el || !nodeRef.current) return;
    const r = nodeRef.current.getBoundingClientRect();
    op.current = {
      kind: 'rotate', node: nodeRef.current,
      cx: r.left + r.width / 2, cy: r.top + r.height / 2,
      rot: el.rotation || 0, moved: false,
    };
  }, [enabled, getEl, nodeRef]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const o = op.current;
      if (!o) return;
      if (!o.moved) { o.moved = true; useCatalogPageStore.getState().snapshot(); document.body.style.userSelect = 'none'; }
      const z = zoom || 1;
      if (o.kind === 'resize') {
        const dx = (e.clientX - o.startX) / z;
        const dy = (e.clientY - o.startY) / z;
        const d = o.dir;
        // Compute the new size first (anchor-independent)…
        let w = o.baseW, h = o.baseH;
        if (d.includes('e')) w = Math.max(12, o.baseW + dx);
        if (d.includes('w')) w = Math.max(12, o.baseW - dx);
        if (d.includes('s')) h = Math.max(12, o.baseH + dy);
        if (d.includes('n')) h = Math.max(12, o.baseH - dy);
        // …then lock the aspect ratio while Shift is held, so the object keeps
        // its proportions (no accidental distortion). Corners drive from the
        // axis that moved most; an edge handle scales the other axis to match.
        if (e.shiftKey && o.baseW && o.baseH) {
          const aspect = o.baseW / o.baseH;
          const affectsW = d.includes('e') || d.includes('w');
          const affectsH = d.includes('n') || d.includes('s');
          if (affectsW && affectsH) {
            if (Math.abs(w - o.baseW) / o.baseW >= Math.abs(h - o.baseH) / o.baseH) h = w / aspect;
            else w = h * aspect;
          } else if (affectsW) { h = w / aspect; } else if (affectsH) { w = h * aspect; }
          w = Math.max(12, w); h = Math.max(12, h);
        }
        // …finally derive x/y from the final size so the opposite edge/corner
        // stays anchored.
        let x = o.baseX, y = o.baseY;
        if (d.includes('w')) x = o.baseX + (o.baseW - w);
        if (d.includes('n')) y = o.baseY + (o.baseH - h);
        o.x = Math.round(x); o.y = Math.round(y); o.w = Math.round(w); o.h = Math.round(h);
        const n = o.node;
        n.style.left = `${o.x}px`; n.style.top = `${o.y}px`; n.style.width = `${o.w}px`; n.style.height = `${o.h}px`;
      } else {
        const ang = Math.atan2(e.clientY - o.cy, e.clientX - o.cx) * 180 / Math.PI + 90;
        // Snap to 15° increments while holding Shift.
        o.rot = e.shiftKey ? Math.round(ang / 15) * 15 : Math.round(ang);
        o.node.style.transform = `rotate(${o.rot}deg)`;
      }
    }
    function onUp() {
      const o = op.current;
      op.current = null;
      if (!o || !o.moved) return;
      document.body.style.userSelect = '';
      if (o.kind === 'resize') updateElement(pageId, elementId, { x: o.x, y: o.y, width: o.w, height: o.h });
      else updateElement(pageId, elementId, { rotation: o.rot });
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, [enabled, pageId, elementId, zoom, updateElement]);

  return { startResize, startRotate };
}
