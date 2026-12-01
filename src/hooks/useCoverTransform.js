import { useRef, useEffect, useCallback } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Resize + rotate a STRUCTURED cover object directly on the canvas, writing the
// result into the same non-destructive override map useCoverDrag writes dx/dy to
// — so undo/redo, persist, cloud-sync and the inspector's "reset overrides" cover
// it for free, and the template stays the zero state.
//
// Same perf model as useElementTransform/useCoverDrag: mutate the live DOM node
// (and the selection frame) during the gesture, commit to the store ONCE on
// pointerup. `syncFrame` (from CoverTransformFrame) re-measures + repositions the
// frame after each size change so it keeps hugging the object.
//
//   mode 'logo' — corners scale uniformly (logoScale, cap removed, driven off the
//     true maxHeight-height after uncapping width); e/w set a px width box (logoW,
//     objectFit stays 'contain' → no distortion). n/s omitted for images.
//   mode 'text' — corners scale the font (fontSize px); no e/w (wrap-width lives
//     in a later slice). Height ratio → font ratio.
//   rotate (both) — the knob writes rotation (deg); Shift snaps to 15°.
export default function useCoverTransform({ eid, role, mode = 'logo', node, frameRef, measureBox, zoom = 1, enabled = true }) {
  const op = useRef(null);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const curOverride = useCallback(() => useCatalogPageStore.getState().overrides[eid]?.overrides || {}, [eid]);

  const syncFrame = useCallback(() => {
    if (!frameRef?.current || !measureBox) return;
    const b = measureBox();
    if (!b) return;
    const f = frameRef.current.style;
    f.left = `${b.left}px`; f.top = `${b.top}px`; f.width = `${b.width}px`; f.height = `${b.height}px`;
  }, [frameRef, measureBox]);

  const startResize = useCallback((dir) => (e) => {
    if (!enabled || e.button !== 0 || !node) return;
    e.stopPropagation(); e.preventDefault();
    const o = curOverride();
    op.current = {
      kind: 'resize', dir,
      startX: e.clientX, startY: e.clientY,
      scale0: o.logoScale ?? 1, logoW0: o.logoW ?? null,
      fontSize0: mode === 'text' ? parseFloat(getComputedStyle(node).fontSize) || 16 : 0,
      // h0/w0 measured on the FIRST move (logo: after uncapping width, so the
      // start height is the true maxHeight-driven height even when width-capped).
      h0: 0, w0: 0, measured: false,
      scale: null, logoW: null, fontSize: null, moved: false,
    };
  }, [enabled, node, curOverride, mode]);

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
          // Mallens bashöjd läses INNAN taket lyfts: orörd logga = maxHeight
          // (mallens px), förstorad = höjden delat med skalan. Skalan räknas
          // mot basen, så att det man ser när man släpper är det som sparas,
          // också när loggfilen är mindre än mallens tak.
          if (mode === 'logo') {
            const mh = parseFloat(getComputedStyle(node).maxHeight);
            o.base = o.scale0 === 1 && Number.isFinite(mh) ? mh : null;
            node.style.maxWidth = 'none'; // uncap → height is the true constraint
          }
          o.h0 = (mode === 'text' ? (frameRef?.current?.offsetHeight || node.offsetHeight) : node.offsetHeight) || 1;
          if (mode === 'logo' && !o.base) o.base = o.h0 / (o.scale0 || 1);
          o.w0 = node.offsetWidth || 1;
          o.measured = true;
        }
        const affectsW = d.includes('e') || d.includes('w');
        const affectsH = d.includes('n') || d.includes('s');
        if (mode === 'text') {
          // Corners scale the font off the vertical drag (any corner).
          const dys = (e.clientY - o.startY) / z;
          const newH = Math.max(6, o.h0 + (d.includes('s') ? dys : -dys));
          o.fontSize = Math.max(6, Math.round(o.fontSize0 * (newH / o.h0)));
          node.style.fontSize = `${o.fontSize}px`;
        } else if (affectsW && affectsH) {
          // Logo corner → uniform scale. Följer den riktning musen gått LÄNGST
          // (Calle 2026-12-01: "jag brukar snabbt dra upp den från hörnet"):
          // förut räknades bara den lodräta delen, så ett drag mest åt sidan
          // gav nästan ingenting.
          const dys = (e.clientY - o.startY) / z;
          const dxs = (e.clientX - o.startX) / z;
          const byH = (o.h0 + (d.includes('s') ? dys : -dys)) / o.h0;
          const byW = (o.w0 + (d.includes('e') ? dxs : -dxs)) / o.w0;
          const ratio = Math.abs(byW - 1) > Math.abs(byH - 1) ? byW : byH;
          const newH = Math.max(8, o.h0 * ratio);
          o.scale = Math.max(0.2, newH / o.base);
          node.style.maxHeight = 'none';
          node.style.height = `${newH}px`;
        } else if (affectsW) {
          // Logo edge → width box (narrower/wider), aspect preserved by contain.
          const dxs = (e.clientX - o.startX) / z;
          o.logoW = Math.max(8, Math.round(o.w0 + (d.includes('e') ? dxs : -dxs)));
          node.style.maxWidth = `${o.logoW}px`;
        }
        syncFrame();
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
      // Klicket som följer på en dragning får inte nå kanvasens klick, som
      // annars avmarkerar objektet och tar bort handtagen (samma grepp som
      // lassot i useMarqueeSelect).
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); document.removeEventListener('click', swallow, true); };
      document.addEventListener('click', swallow, true);
      setTimeout(() => document.removeEventListener('click', swallow, true), 0);
      if (o.kind === 'resize') {
        const patch = {};
        if (o.fontSize != null) patch.fontSize = o.fontSize;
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
  }, [enabled, eid, role, mode, zoom, node, frameRef, setOverride, syncFrame]);

  return { startResize, startRotate };
}
