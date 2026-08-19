import { useRef, useState, useLayoutEffect, useEffect, useCallback } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useCoverTransform from '../../hooks/useCoverTransform';
import TransformFrame from './TransformFrame';

// Roles that get on-canvas resize/rotate (slice 1 = the cover logo). Maps the
// selection role → the transform mode useCoverTransform understands.
const SUPPORTED = { pageLogo: 'logo' };
// Logo: corners scale uniformly, e/w edges set width; no n/s (redundant for a
// contain-fit image), no rotate-cap. The knob rotates.
const LOGO_DIRS = ['nw', 'ne', 'se', 'sw', 'e', 'w'];

// Sum offsetLeft/offsetTop up the offsetParent chain until `ancestor`, giving
// the node's pre-transform top-left in the ancestor's coordinate space. Uses
// offsets (NOT getBoundingClientRect) so it's immune to canvas zoom AND to the
// object's own translate/rotate — the frame can sit exactly on a rotated logo.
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

// Draws the resize/rotate frame around the selected structured cover object,
// as an overlay sibling of the page composition (same container as
// PageElementsOverlay). Additive: the object itself is untouched; the frame
// just measures it and writes transform overrides on gesture.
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

  const measure = useCallback(() => {
    const root = containerRef?.current;
    if (!node || !root) { setBox(null); return; }
    const o = overrides[eid]?.overrides || {};
    const { x, y } = offsetWithin(node, root);
    setBox({ left: x + (o.dx || 0), top: y + (o.dy || 0), width: node.offsetWidth, height: node.offsetHeight, rot: o.rotation || 0 });
  }, [node, overrides, eid, containerRef]);

  useLayoutEffect(() => { measure(); }, [measure]);
  useEffect(() => {
    if (!node) return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(node);
    return () => ro.disconnect();
  }, [node, measure]);

  const { startResize, startRotate } = useCoverTransform({ eid, role, mode, node, frameRef, zoom, enabled });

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
      <TransformFrame onResizeStart={startResize} onRotateStart={startRotate} dirs={LOGO_DIRS} />
    </div>
  );
}
