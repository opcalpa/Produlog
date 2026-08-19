import { useRef, useEffect, useCallback } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Resize + rotate a STRUCTURED cover object (logo in slice 1) directly on the
// canvas, writing the result into the same non-destructive override map that
// useCoverDrag writes dx/dy to — so undo/redo, persist, cloud-sync and the
// inspector's "reset overrides" cover it for free, and the template stays the
// zero state.
//
// Same perf model as useElementTransform/useCoverDrag: mutate the live DOM node
// (and the selection frame) during the gesture, commit to the store ONCE on
// pointerup (single re-render whose computed style already matches the DOM).
//
//   eid, role — the object's data-element-id + override key (e.g. 'pageLogo')
//   mode      — 'logo' (slice 1). Text roles arrive in slice 2.
//   node      — the object's DOM node (the <img> for a logo)
//   frameRef  — the selection-frame node, mutated live so it tracks the object
//   zoom      — canvas scale, so a screen delta maps to layout px
//
// Logo geometry: corners scale uniformly (logoScale, driven off the base height
// of 70px in the renderer, cap removed); the e/w edges set a px width box
// (logoW) so a logo can be made narrower without distortion (objectFit stays
// 'contain'); the knob writes rotation. Height-only edges (n/s) are omitted for
// images — they duplicate the corners for a contain-fit logo.

export default function useCoverTransform({ eid, role, mode = 'logo', node, frameRef, zoom = 1, enabled = true }) {
  const op = useRef(null);
  const setOverride = useCatalogPageStore((s) => s.setOverride);

  const curOverride = useCallback(() => useCatalogPageStore.getState().overrides[eid]?.overrides || {}, [eid]);

  const startResize = useCallback((dir) => (e) => {
    if (!enabled || e.button !== 0 || !node) return;
    e.stopPropagation(); e.preventDefault();
    const o = curOverride();
    op.current = {
      kind: 'resize', dir,
      startX: e.clientX, startY: e.clientY,
      scale0: o.logoScale ?? 1, logoW0: o.logoW ?? null,
      // h0/w0 are measured on the FIRST move, AFTER uncapping maxWidth, so the
      // start height equals the true maxHeight-driven height (base*scale0) even
      // when the logo was width-capped — otherwise live≠committed and it jumps.
      h0: 0, w0: 0, measured: false,
      scale: null, logoW: null, moved: false,
    };
  }, [enabled, node, curOverride]);

  const startRotate = useCallback((e) => {
    if (!enabled || e.button !== 0 || !node) return;
    e.stopPropagation(); e.preventDefault();
    const r = node.getBoundingClientRect();
    const o = curOverride();
    op.current = { kind: 'rotate', cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: o.dx || 0, dy: o.dy || 0, rot: o.rotation || 0, moved: false };
  }, [enabled, node, curOverride]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const o = op.current;
      if (!o || !node) return;
      if (!o.moved) { o.moved = true; useCatalogPageStore.getState().snapshot(); document.body.style.userSelect = 'none'; }
      const z = zoom || 1;
      if (o.kind === 'resize') {
        const d = o.dir;
        if (!o.measured) {
          // Uncap width so height becomes the true constraint, then measure.
          node.style.maxWidth = 'none';
          o.h0 = node.offsetHeight || 1;
          o.w0 = node.offsetWidth || 1;
          o.measured = true;
        }
        const affectsW = d.includes('e') || d.includes('w');
        const affectsH = d.includes('n') || d.includes('s');
        if (affectsW && affectsH) {
          // Corner → uniform scale, driven off the vertical drag. Height is now
          // the constraint (width uncapped), so newH maps straight to the scale.
          const dys = (e.clientY - o.startY) / z;
          const newH = Math.max(8, o.h0 + (d.includes('s') ? dys : -dys));
          o.scale = Math.max(0.2, o.scale0 * (newH / o.h0));
          node.style.maxHeight = `${newH}px`;
        } else if (affectsW) {
          // Edge → width box (narrower/wider), aspect preserved by contain.
          const dxs = (e.clientX - o.startX) / z;
          o.logoW = Math.max(8, Math.round(o.w0 + (d.includes('e') ? dxs : -dxs)));
          node.style.maxWidth = `${o.logoW}px`;
        }
        if (frameRef?.current) {
          frameRef.current.style.width = `${node.offsetWidth}px`;
          frameRef.current.style.height = `${node.offsetHeight}px`;
        }
      } else {
        const ang = Math.atan2(e.clientY - o.cy, e.clientX - o.cx) * 180 / Math.PI + 90;
        o.rot = e.shiftKey ? Math.round(ang / 15) * 15 : Math.round(ang);
        node.style.transform = `translate(${o.dx}px, ${o.dy}px) rotate(${o.rot}deg)`;
        if (frameRef?.current) frameRef.current.style.transform = `rotate(${o.rot}deg)`;
      }
    }
    function onUp() {
      const o = op.current;
      op.current = null;
      if (!o || !o.moved) return;
      document.body.style.userSelect = '';
      if (o.kind === 'resize') {
        const patch = {};
        if (o.scale != null) patch.logoScale = Number(o.scale.toFixed(3));
        if (o.logoW != null) patch.logoW = o.logoW;
        if (Object.keys(patch).length) setOverride(eid, role, patch);
      } else {
        setOverride(eid, role, { rotation: o.rot });
      }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, [enabled, eid, role, mode, zoom, node, frameRef, setOverride]);

  return { startResize, startRotate };
}
