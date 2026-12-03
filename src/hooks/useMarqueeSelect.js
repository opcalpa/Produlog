import { useState, useEffect, useRef, useCallback } from 'react';
import useCatalogSelectionStore from './useCatalogSelection';

const FREE_ROLES = ['freeText', 'freeShape', 'freeImage'];

// Drag-a-box ("marquee" / rubber-band) selection over the modeless page surface.
//
// It only ENGAGES on a genuine background hit — empty page, a cover/page wrapper,
// or page-margin chrome — never on a free object, cover object or a resize/rotate
// handle, so it never fights normal click-to-select or object drag. On a real
// drag (past a small threshold) it replaces the free-object selection with every
// free object whose box intersects the rubber band, live, and swallows the
// trailing click so the canvas's own onClick can't re-select the cover. A click
// with no movement is left untouched (CatalogPage's handlePreviewClick owns the
// deselect semantics).
//
// Hit-testing is done in viewport coordinates via getBoundingClientRect, so it's
// zoom-agnostic — no need to thread the canvas scale through.
//
//   containerRef — the scroll/canvas container to listen on (.pl-design-canvas)
//   enabled      — off in bareMode / presentation (no editing)
export default function useMarqueeSelect(containerRef, enabled = true) {
  const [rect, setRect] = useState(null); // {x, y, w, h} viewport px while dragging, else null
  const state = useRef(null);

  const onPointerDown = useCallback((e) => {
    if (!enabled || e.button !== 0) return;
    // 🔑 Ett handtag för storlek/vridning äger sin gest (Calle 2026-12-01:
    // "jätte svårt att ändra size och vrida loggan"). Lyssnaren här är nativ
    // och körs FÖRE handtagets React-handler, så stopPropagation där kom för
    // sent: lassot startade, tömde markeringen efter 4 px och handtaget
    // tappade sitt objekt mitt i dragningen.
    if (e.target.closest('[data-transform-handle]')) return;
    // Beskärningsläget (CoverImageCrop): ett grepp i bilden är inget lasso, och
    // markeringen ska stå kvar så panelens zoomreglage syns medan hon beskär.
    if (e.target.closest('[data-cover-crop]')) return;
    // A free object is draggable — let useFreeElementDrag own it.
    if (e.target.closest('[data-elements-overlay] [data-element-id]')) return;
    // A real (non-background) object click should select that object, not lasso.
    const idNode = e.target.closest('[data-element-id]');
    const role = idNode?.dataset.role;
    if (role && role !== 'cover' && role !== 'page') return;
    // Alla sidor, inte bara specialsidor — produktsidor bär fria objekt via
    // sina radankare och ska kunna lassas på samma sätt.
    const page = e.target.closest('[data-page]');
    if (!page) return;
    state.current = { startX: e.clientX, startY: e.clientY, page, moved: false };
  }, [enabled]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled) return undefined;
    el.addEventListener('pointerdown', onPointerDown);
    return () => el.removeEventListener('pointerdown', onPointerDown);
  }, [containerRef, enabled, onPointerDown]);

  useEffect(() => {
    if (!enabled) return undefined;
    function onMove(e) {
      const s = state.current;
      if (!s) return;
      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;
      if (!s.moved && Math.hypot(dx, dy) < 4) return;
      s.moved = true;
      const x = Math.min(e.clientX, s.startX);
      const y = Math.min(e.clientY, s.startY);
      const w = Math.abs(dx);
      const h = Math.abs(dy);
      setRect({ x, y, w, h });
      // Live hit-test every free object on the page the lasso started over.
      const sel = [];
      s.page.querySelectorAll('[data-elements-overlay] [data-element-id][data-role]').forEach((node) => {
        if (!FREE_ROLES.includes(node.dataset.role)) return;
        const r = node.getBoundingClientRect();
        if (r.left < x + w && r.right > x && r.top < y + h && r.bottom > y) {
          sel.push({ id: node.dataset.elementId, role: node.dataset.role });
        }
      });
      useCatalogSelectionStore.getState().setSelected(sel);
    }
    function onUp() {
      const s = state.current;
      state.current = null;
      if (!s || !s.moved) return;
      setRect(null);
      // Swallow the click that follows a drag so the canvas onClick doesn't
      // re-select the cover and clobber the lasso result.
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); document.removeEventListener('click', swallow, true); };
      document.addEventListener('click', swallow, true);
      setTimeout(() => document.removeEventListener('click', swallow, true), 0);
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, [enabled]);

  return rect;
}
