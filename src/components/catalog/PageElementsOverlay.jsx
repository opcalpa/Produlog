import { useState, useRef } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useFreeElementDrag from '../../hooks/useFreeElementDrag';
import useElementTransform from '../../hooks/useElementTransform';
import TransformFrame from './TransformFrame';
import { useT } from '../../i18n/useI18n';
import { resolveFill } from '../../lib/colorSlots';

// Free user-added objects (text / shape / image) rendered as an interactive
// OVERLAY on top of a page's structured template composition. This is what
// lets a user deviate from the template — drop a note, a badge, a shape — on
// any page without losing the template look. Same modeless interaction as the
// cover objects: single-click selects (→ Inspector), drag moves, double-click
// edits text. Suppressed (positioned but inert) on customer surfaces (bareMode).
//
// Coordinates are layout pixels (same space as the cover objects); the page
// wrapper applies the zoom, so we position with raw left/top.

const ROLE = { text: 'freeText', shape: 'freeShape', image: 'freeImage' };

function FreeElementView({ pageId, el, editable, zoom, overlayRef, onGuides }) {
  const t = useT();
  const select = useCatalogSelectionStore((s) => s.select);
  const toggle = useCatalogSelectionStore((s) => s.toggle);
  const selected = useCatalogSelectionStore((s) => s.selected.some((x) => x.id === el.id));
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const wrapperRef = useRef(null);
  const { onPointerDown } = useFreeElementDrag({ pageId, elementId: el.id, zoom, enabled: editable, overlayRef, onGuides });
  const { startResize, startRotate } = useElementTransform({ pageId, elementId: el.id, nodeRef: wrapperRef, zoom, enabled: editable });
  const [editing, setEditing] = useState(false);
  const role = ROLE[el.type] || 'freeText';
  const showHandles = editable && selected && !editing;

  // Slides-style: select on POINTER-DOWN, not on click. A click that wobbles a
  // pixel used to register as a drag and never selected (and nudged the object);
  // selecting on press makes a single click rock-solid AND lets the very same
  // gesture drag the object — no separate "select first, then grab" dance.
  // Pressing an already-selected object keeps the (possibly multi-) selection so
  // the whole group can be dragged together.
  const handlePointerDown = editable ? (e) => {
    if (editing) return; // while editing text, let the contentEditable own the pointer
    if (e.button === 0) {
      if (e.shiftKey || e.metaKey || e.ctrlKey) toggle(el.id, role);
      else if (!selected) select(el.id, role);
    }
    onPointerDown(e); // begin drag tracking on the same press
  } : undefined;

  // Click only needs to stop the canvas-level handler from also reacting;
  // selection already happened on pointer-down.
  const onClick = editable ? (e) => { e.stopPropagation(); } : undefined;

  const base = {
    position: 'absolute',
    left: el.x || 0,
    top: el.y || 0,
    width: el.width,
    height: el.height,
    opacity: el.opacity ?? 1,
    cursor: editable ? 'move' : 'default',
    // Only the objects themselves capture clicks — the overlay container is
    // click-through (pointerEvents:none) so empty areas still hit the template
    // objects beneath (cover title, divider, …).
    pointerEvents: editable ? 'auto' : 'none',
    outline: editable && selected ? '1.5px solid var(--accent, #6366f1)' : 'none',
    outlineOffset: 2,
    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
  };

  let inner = null;
  if (el.type === 'text') {
    const textStyle = {
      width: '100%', height: '100%', fontFamily: el.fontFamily || 'Arial',
      fontSize: el.fontSize || 16, fontWeight: el.fontWeight || 400,
      fontStyle: el.fontStyle || 'normal', textAlign: el.textAlign || 'left',
      color: el.color || '#000000', lineHeight: el.lineHeight || 1.3,
      letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
      whiteSpace: 'pre-wrap', wordBreak: 'break-word', outline: 'none',
    };
    if (editing && editable) {
      inner = (
        <div
          contentEditable suppressContentEditableWarning
          onBlur={(e) => { setEditing(false); updateElement(pageId, el.id, { content: e.currentTarget.textContent }); }}
          style={textStyle}
          ref={(n) => { if (n && document.activeElement !== n) { n.textContent = el.content || ''; n.focus(); } }}
        />
      );
    } else {
      inner = <div style={{ ...textStyle, pointerEvents: 'none' }}>{el.content || (editable ? t('freeTextPlaceholder') : '')}</div>;
    }
  } else if (el.type === 'image') {
    inner = <img src={el.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />;
  } else if (el.type === 'shape') {
    const shapeStyle = {
      width: '100%', height: '100%',
      // Slot-medveten fyllning: en form som pekar på `accent` följer med när
      // varumärkets palett ändras, i stället för att frysa en hex vid den
      // sekund den skapades. En explicit `fill` vinner alltid, så varje
      // befintlig form ser exakt likadan ut som förut.
      background: resolveFill(documentStyles, el, '#3B82F6'),
      border: el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke || '#000'}` : 'none',
      borderRadius: el.shape === 'circle' ? '50%' : (el.borderRadius || 0),
      pointerEvents: 'none',
    };
    inner = <div style={shapeStyle} />;
  }

  return (
    <div
      ref={wrapperRef}
      data-element-id={el.id} data-role={role}
      onPointerDown={handlePointerDown}
      onClick={onClick}
      onDoubleClick={editable && el.type === 'text' ? (e) => { e.stopPropagation(); setEditing(true); } : undefined}
      style={base}
    >
      {inner}
      {showHandles && <TransformFrame onResizeStart={startResize} onRotateStart={startRotate} />}
    </div>
  );
}

// `layer` delar objekten i två renderingar per sida: 'back' målas före sidans
// innehåll (men efter sidbakgrunden), 'front' efter det. Objekt utan `layer`
// räknas som 'front' — så varje befintligt objekt ligger kvar exakt där det låg.
// Utan layer-prop renderas allt, som förut.
export default function PageElementsOverlay({ pageId, elements = [], editable = false, zoom = 1, layer = null }) {
  const overlayRef = useRef(null);
  const vGuideRef = useRef(null);
  const hGuideRef = useRef(null);

  // The drag mutates left/top on the DOM node instead of going through state,
  // and the guides follow the same rule: written straight to two pre-mounted
  // lines. A setState per pointermove would re-render every object on the page
  // just to move one dashed line.
  const showGuides = useRef((guides) => {
    const v = guides.find((g) => g.axis === 'v');
    const h = guides.find((g) => g.axis === 'h');
    if (vGuideRef.current) {
      vGuideRef.current.style.display = v ? 'block' : 'none';
      if (v) vGuideRef.current.style.left = `${v.pos}px`;
    }
    if (hGuideRef.current) {
      hGuideRef.current.style.display = h ? 'block' : 'none';
      if (h) hGuideRef.current.style.top = `${h.pos}px`;
    }
  }).current;

  const visible = elements.filter((el) => !el.hidden
    && (layer == null || (el.layer || 'front') === layer));
  if (visible.length === 0) return null;
  return (
    <div ref={overlayRef} data-elements-overlay style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {visible.map((el) => (
        <FreeElementView
          key={el.id}
          pageId={pageId}
          el={el}
          editable={editable}
          zoom={zoom}
          overlayRef={overlayRef}
          onGuides={showGuides}
        />
      ))}
      {/* Snap guides — same dashed rose line as the older page-edit mode, so
          the alignment feedback reads identically in both. Mounted hidden and
          revealed by the drag; only ever one per axis. */}
      {editable && (
        <>
          <div
            ref={vGuideRef} data-snap-guide="v" aria-hidden
            style={{ position: 'absolute', top: 0, left: 0, width: 0, height: '100%', borderLeft: '1px dashed #f43f5e', pointerEvents: 'none', zIndex: 60, display: 'none' }}
          />
          <div
            ref={hGuideRef} data-snap-guide="h" aria-hidden
            style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 0, borderTop: '1px dashed #f43f5e', pointerEvents: 'none', zIndex: 60, display: 'none' }}
          />
        </>
      )}
    </div>
  );
}
