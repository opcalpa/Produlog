import { useState, useRef } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import useFreeElementDrag from '../../hooks/useFreeElementDrag';
import useElementTransform from '../../hooks/useElementTransform';

// 8 resize handles (corners + edges) + the directions they drive.
const HANDLES = [
  { dir: 'nw', pos: { left: -5, top: -5 }, cursor: 'nwse-resize' },
  { dir: 'n', pos: { left: 'calc(50% - 5px)', top: -5 }, cursor: 'ns-resize' },
  { dir: 'ne', pos: { right: -5, top: -5 }, cursor: 'nesw-resize' },
  { dir: 'e', pos: { right: -5, top: 'calc(50% - 5px)' }, cursor: 'ew-resize' },
  { dir: 'se', pos: { right: -5, bottom: -5 }, cursor: 'nwse-resize' },
  { dir: 's', pos: { left: 'calc(50% - 5px)', bottom: -5 }, cursor: 'ns-resize' },
  { dir: 'sw', pos: { left: -5, bottom: -5 }, cursor: 'nesw-resize' },
  { dir: 'w', pos: { left: -5, top: 'calc(50% - 5px)' }, cursor: 'ew-resize' },
];
const HANDLE_BASE = { position: 'absolute', width: 10, height: 10, background: '#fff', border: '1.5px solid var(--accent, #6366f1)', borderRadius: 2, zIndex: 3, pointerEvents: 'auto' };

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

function FreeElementView({ pageId, el, editable, zoom }) {
  const select = useCatalogSelectionStore((s) => s.select);
  const toggle = useCatalogSelectionStore((s) => s.toggle);
  const selected = useCatalogSelectionStore((s) => s.selected.some((x) => x.id === el.id));
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const wrapperRef = useRef(null);
  const { onPointerDown } = useFreeElementDrag({ pageId, elementId: el.id, zoom, enabled: editable });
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
      inner = <div style={{ ...textStyle, pointerEvents: 'none' }}>{el.content || (editable ? 'Text' : '')}</div>;
    }
  } else if (el.type === 'image') {
    inner = <img src={el.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />;
  } else if (el.type === 'shape') {
    const shapeStyle = {
      width: '100%', height: '100%',
      background: el.fill || '#3B82F6',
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
      {showHandles && (
        <>
          {/* Rotate handle — a knob on a short stalk above the object */}
          <div style={{ position: 'absolute', left: 'calc(50% - 0.5px)', top: -24, width: 1, height: 18, background: 'var(--accent, #6366f1)', zIndex: 3, pointerEvents: 'none' }} />
          <div
            onPointerDown={startRotate}
            title="Rotate (hold Shift to snap 15°)"
            style={{ position: 'absolute', left: 'calc(50% - 7px)', top: -38, width: 14, height: 14, borderRadius: '50%', background: '#fff', border: '1.5px solid var(--accent, #6366f1)', cursor: 'grab', zIndex: 4, pointerEvents: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="var(--accent, #6366f1)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7" /><polyline points="21 3 21 9 15 9" /></svg>
          </div>
          {/* Resize handles */}
          {HANDLES.map((h) => (
            <div key={h.dir} onPointerDown={startResize(h.dir)} style={{ ...HANDLE_BASE, ...h.pos, cursor: h.cursor }} />
          ))}
        </>
      )}
    </div>
  );
}

export default function PageElementsOverlay({ pageId, elements = [], editable = false, zoom = 1 }) {
  const visible = elements.filter((el) => !el.hidden);
  if (visible.length === 0) return null;
  return (
    <div data-elements-overlay style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {visible.map((el) => (
        <FreeElementView key={el.id} pageId={pageId} el={el} editable={editable} zoom={zoom} />
      ))}
    </div>
  );
}
