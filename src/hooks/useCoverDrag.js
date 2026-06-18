import { useRef, useCallback, useEffect } from 'react';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useCatalogSelectionStore from './useCatalogSelection';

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
// Snapping: while dragging we measure the object, its cover root (data-cover-root)
// and the sibling cover objects, then snap the dragged object to the page centre
// AND to other objects' centres/edges — drawing guide lines — all imperative (no
// React state) to stay in the no-re-render fast path. (Equal-spacing distribution
// guides are a separate, larger feature and not yet implemented here.)
//
// Returns an onPointerDown to attach + a `wasDragged` ref so the component can
// suppress the click-to-select/edit that would otherwise fire right after a drag.
//
//   eid, role — the object's data-element-id + data-role (override key)
//   zoom      — canvas scale, so a screen-pixel delta maps to layout pixels
//   enabled   — only true in the editing canvas (never preview / bareMode)
const SNAP_PX = 6; // screen-pixel threshold for snapping

// Draw / move / hide a snap guide inside the cover root. `localPx` is the line's
// position in the root's own (unscaled) CSS px; null hides the guide. axis 'v' is
// a vertical line (snaps the X axis); 'h' is horizontal (snaps Y).
function setGuideAt(d, axis, localPx) {
  const key = axis === 'v' ? 'guideV' : 'guideH';
  if (localPx == null) {
    if (d[key]) { d[key].remove(); d[key] = null; }
    return;
  }
  if (!d[key]) {
    const g = document.createElement('div');
    g.dataset.coverGuide = axis;
    g.style.position = 'absolute';
    g.style.pointerEvents = 'none';
    g.style.zIndex = '60';
    if (axis === 'v') { g.style.top = '0'; g.style.height = '100%'; g.style.borderLeft = '1px dashed #f43f5e'; }
    else { g.style.left = '0'; g.style.width = '100%'; g.style.borderTop = '1px dashed #f43f5e'; }
    d.root.appendChild(g);
    d[key] = g;
  }
  if (axis === 'v') d[key].style.left = `${localPx}px`;
  else d[key].style.top = `${localPx}px`;
}

export default function useCoverDrag({ eid, role, zoom = 1, enabled = true }) {
  const drag = useRef(null);
  const wasDragged = useRef(false);
  const setOverride = useCatalogPageStore((s) => s.setOverride);

  const onPointerDown = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    // Slides-style: select on PRESS (not click) so a single click is rock-solid
    // and the same gesture can drag. A click that wobbles a pixel used to be read
    // as a drag and never selected; selecting here fixes that. Shift/Cmd adds to
    // the selection; pressing an already-selected object keeps it (drag the set).
    const sel = useCatalogSelectionStore.getState();
    if (e.shiftKey || e.metaKey || e.ctrlKey) sel.toggle(eid, role);
    else if (!sel.selected.some((s) => s.id === eid)) sel.select(eid, role);
    const el = e.currentTarget; // capture synchronously — the node we'll mutate live
    // Cover logos are <img>, which the browser tries to native-drag (ghost image)
    // and that hijacks pointermove → the object only appears to move on release.
    // Disabling draggable on the dragged node makes the drag feel live & direct.
    el.draggable = false;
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
  }, [enabled, eid, role]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const d = drag.current;
      if (!d) return;
      const sdx = e.clientX - d.startX;
      const sdy = e.clientY - d.startY;
      // Movement threshold so a plain click still selects (no micro-offset).
      if (!d.moved && Math.hypot(sdx, sdy) < 4) return;
      if (!d.moved) {
        d.moved = true;
        wasDragged.current = true;
        useCatalogPageStore.getState().snapshot();
        document.body.style.userSelect = 'none';
      }
      const z = zoom || 1;
      let dx = Math.round(d.baseDx + sdx / z);
      let dy = Math.round(d.baseDy + sdy / z);
      // Apply the raw offset first, then measure to test snapping.
      d.el.style.transform = `translate(${dx}px, ${dy}px)`;

      let guideVLocal = null;
      let guideHLocal = null;
      if (d.root) {
        const rr = d.root.getBoundingClientRect();
        const er = d.el.getBoundingClientRect();
        const objCx = er.left + er.width / 2;
        const objCy = er.top + er.height / 2;

        // Candidate snap lines in SCREEN px. Each entry pairs an object coordinate
        // (the obj edge/centre we test) with a target line to align it to.
        const vCands = []; // { obj, target }  → controls dx (vertical guide)
        const hCands = [];
        // Page centre (both axes).
        vCands.push({ obj: objCx, target: rr.left + rr.width / 2 });
        hCands.push({ obj: objCy, target: rr.top + rr.height / 2 });

        // Sibling cover objects: centre-to-centre + edge-to-edge alignment.
        const sibs = d.root.querySelectorAll('[data-element-id]');
        for (const s of sibs) {
          if (s === d.el || d.el.contains(s) || s.contains(d.el)) continue;
          const sr = s.getBoundingClientRect();
          if (sr.width === 0 || sr.height === 0) continue;
          const sCx = sr.left + sr.width / 2;
          const sCy = sr.top + sr.height / 2;
          // Vertical (X) alignment: centres, left edges, right edges.
          vCands.push({ obj: objCx, target: sCx });
          vCands.push({ obj: er.left, target: sr.left });
          vCands.push({ obj: er.right, target: sr.right });
          // Horizontal (Y) alignment: centres, top edges, bottom edges.
          hCands.push({ obj: objCy, target: sCy });
          hCands.push({ obj: er.top, target: sr.top });
          hCands.push({ obj: er.bottom, target: sr.bottom });
        }

        // Pick the nearest candidate within threshold per axis.
        const pick = (cands) => {
          let best = null;
          let bestDist = SNAP_PX;
          for (const c of cands) {
            const dist = Math.abs(c.obj - c.target);
            if (dist < bestDist) { bestDist = dist; best = c; }
          }
          return best;
        };
        const bv = pick(vCands);
        const bh = pick(hCands);
        if (bv) { dx += Math.round((bv.target - bv.obj) / z); guideVLocal = (bv.target - rr.left) / z; }
        if (bh) { dy += Math.round((bh.target - bh.obj) / z); guideHLocal = (bh.target - rr.top) / z; }
        if (bv || bh) d.el.style.transform = `translate(${dx}px, ${dy}px)`;
      }
      setGuideAt(d, 'v', guideVLocal);
      setGuideAt(d, 'h', guideHLocal);
      d.dx = dx;
      d.dy = dy;
    }
    function onUp() {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      setGuideAt(d, 'v', null);
      setGuideAt(d, 'h', null);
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
