import { useEffect } from 'react';
import useCatalogSelectionStore from './useCatalogSelection';
import useCatalogPageStore from '../store/useCatalogPageStore';

// Arrow-key nudge for a selected structured special-page object. Writes a dx/dy
// offset into the object's override (1px, 10px with Shift) — same store path as
// drag, so undo/redo + persist come for free. Only acts when a structured object
// (front/back covers + TOC/Brand/Season auto-pages) is selected and the user
// isn't typing in a field.
const COVER_EID = /^(front|back|toc|brand|season)-/;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export default function useCoverNudge(active) {
  useEffect(() => {
    if (!active) return undefined;
    function onKey(e) {
      const step = ARROWS[e.key];
      if (!step) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      const cur = useCatalogSelectionStore.getState().selected[0];
      if (!cur || !COVER_EID.test(cur.id)) return;
      e.preventDefault();
      const store = useCatalogPageStore.getState();
      const o = store.overrides[cur.id]?.overrides || {};
      const m = e.shiftKey ? 10 : 1;
      store.snapshot();
      store.setOverride(cur.id, cur.role, { dx: (o.dx || 0) + step[0] * m, dy: (o.dy || 0) + step[1] * m });
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}
