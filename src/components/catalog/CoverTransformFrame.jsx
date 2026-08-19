import { useRef, useState, useLayoutEffect, useEffect, useCallback } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCoverTransform from '../../hooks/useCoverTransform';
import TransformFrame from './TransformFrame';

// Selection role → transform mode. Logos scale/rotate; the shared text roles
// (title / eyebrow / description / contact, used on every cover) scale their
// font + rotate. Adding by ROLE means every page (front/back/season/brand) is
// covered at once.
const SUPPORTED = {
  pageLogo: 'logo',
  pageTitle: 'text',
  pageEyebrow: 'text',
  pageDescription: 'text',
  pageContact: 'text',
};
// Logo: corners (uniform scale) + e/w (width); no n/s (redundant for a
// contain-fit image). Text: corners only (font scale). Both get the rotate knob.
// (Divider length is template-variant-dependent — not a clean handle-resize —
// so it stays inspector-controlled.)
const DIRS = { logo: ['nw', 'ne', 'se', 'sw', 'e', 'w'], text: ['nw', 'ne', 'se', 'sw'] };

// Sum offsetLeft/offsetTop up the offsetParent chain until `ancestor`, giving
// the node's pre-transform top-left in the ancestor's space — immune to zoom AND
// to the object's own translate/rotate (used for the logo <img> box).
function offsetWithin(node, ancestor) {
  let x = 0;
  let y = 0;
  let n = node;
  while (n && n !== ancestor && ancestor.contains(n)) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { x, y };
}

// Draws the resize/rotate frame around the selected structured cover object, as
// an overlay sibling of the page composition. Additive: the object is untouched;
// the frame measures it and writes transform overrides on gesture.
export default function CoverTransformFrame({ containerRef, zoom = 1, enabled = true }) {
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const frameRef = useRef(null);
  const [node, setNode] = useState(null);
  const [box, setBox] = useState(null);

  const sel = selected.length === 1 ? selected[0] : null;
  const mode = sel ? SUPPORTED[sel.role] : null;
  const eid = mode ? sel.id : null;
  const role = mode ? sel.role : null;

  // Resolve the object's DOM node inside the page container. Re-runs when the
  // selection or overrides change (the node may have re-rendered).
  useLayoutEffect(() => {
    const root = containerRef?.current;
    if (!enabled || !eid || !root) { setNode(null); return; }
    setNode(root.querySelector(`[data-element-id="${eid}"]`) || null);
  }, [enabled, eid, overrides, containerRef]);

  // Measure the object's tight box in the container's local (unzoomed) space.
  // Logo: offset box (an <img> hugs its own pixels). Text: the glyph run via a
  // Range — measured with the object's transform temporarily removed so a rotated
  // text still yields its upright box (the frame re-applies the rotation).
  const measureBox = useCallback(() => {
    const root = containerRef?.current;
    if (!node || !root) return null;
    const o = useCatalogPageStore.getState().overrides[eid]?.overrides || {};
    const dx = o.dx || 0;
    const dy = o.dy || 0;
    const rot = o.rotation || 0;
    if (mode === 'text') {
      const prev = node.style.transform;
      node.style.transform = 'none';
      const cr = root.getBoundingClientRect();
      let tr;
      try {
        const range = document.createRange();
        range.selectNodeContents(node);
        tr = range.getBoundingClientRect();
      } finally {
        node.style.transform = prev;
      }
      const z = zoom || 1;
      if (!tr || (!tr.width && !tr.height)) return null;
      return { left: (tr.left - cr.left) / z + dx, top: (tr.top - cr.top) / z + dy, width: tr.width / z, height: tr.height / z, rot };
    }
    const { x, y } = offsetWithin(node, root);
    return { left: x + dx, top: y + dy, width: node.offsetWidth, height: node.offsetHeight, rot };
  }, [node, mode, eid, containerRef, zoom]);

  useLayoutEffect(() => { setBox(measureBox()); }, [measureBox, overrides]);
  useEffect(() => {
    if (!node) return undefined;
    const ro = new ResizeObserver(() => setBox(measureBox()));
    ro.observe(node);
    return () => ro.disconnect();
  }, [node, measureBox]);

  const { startResize, startRotate } = useCoverTransform({ eid, role, mode, node, frameRef, measureBox, zoom, enabled });

  if (!box) return null;
  return (
    <div
      ref={frameRef}
      style={{
        position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height,
        transform: box.rot ? `rotate(${box.rot}deg)` : undefined, transformOrigin: 'center center',
        pointerEvents: 'none', outline: '1px solid var(--accent, #6366f1)', zIndex: 55,
      }}
    >
      <TransformFrame onResizeStart={startResize} onRotateStart={startRotate} dirs={DIRS[mode] || DIRS.logo} />
    </div>
  );
}
