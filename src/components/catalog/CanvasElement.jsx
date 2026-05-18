import { useRef, useEffect, useCallback } from 'react';
import useDragResize from '../../hooks/useDragResize';
import { useT } from '../../i18n/useI18n';

const HANDLE_SIZE = 8;
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const CURSOR_MAP = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
};

function handlePosition(dir) {
  const style = { position: 'absolute', width: HANDLE_SIZE, height: HANDLE_SIZE, background: '#4f46e5', border: '1px solid white' };
  const half = -HANDLE_SIZE / 2;
  if (dir.includes('n')) style.top = half;
  if (dir.includes('s')) style.bottom = half;
  if (dir === 'n' || dir === 's') { style.left = '50%'; style.marginLeft = half; }
  if (dir.includes('w')) style.left = half;
  if (dir.includes('e')) style.right = half;
  if (dir === 'w' || dir === 'e') { style.top = '50%'; style.marginTop = half; }
  if (dir === 'nw' || dir === 'ne' || dir === 'sw' || dir === 'se') {
    // corners already positioned
  }
  return style;
}

export default function CanvasElement({ element, selected, onSelect, onUpdate, onMoveStart, onMoveEnd, zoom = 1, editing = false, onStartEdit, onStopEdit }) {
  const t = useT();
  const contentRef = useRef(null);

  // Editing state is lifted to the page editor so the toolbar's "Edit text"
  // button and double-click both drive the same thing. Focus + caret-to-end
  // when this element enters edit mode.
  useEffect(() => {
    if (editing && contentRef.current) {
      const el = contentRef.current;
      el.focus();
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editing]);

  const rect = { x: element.x, y: element.y, width: element.width, height: element.height };

  const handleDragUpdate = useCallback(
    (newRect) => {
      onUpdate(element.id, { x: newRect.x, y: newRect.y, width: newRect.width, height: newRect.height });
    },
    [element.id, onUpdate]
  );

  const { onPointerDown } = useDragResize({
    onUpdate: handleDragUpdate,
    onDragEnd: () => onMoveEnd?.(),
    scale: zoom,
  });

  function handlePointerDown(e) {
    if (editing) return;

    // Shift+click: toggle multi-select, no drag
    if (e.shiftKey) {
      e.stopPropagation();
      onSelect(element.id, 'toggle');
      return;
    }

    // Select on first click if not already selected
    if (!selected) {
      onSelect(element.id);
    }

    // Start move drag
    onMoveStart?.(element.id);
    onPointerDown(e, 'move', rect);
  }

  function handleClick(e) {
    e.stopPropagation();
    // Selection already handled in handlePointerDown
  }

  function handleContextMenu(e) {
    // Select element on right-click if not selected
    if (!selected) {
      onSelect(element.id);
    }
    // Let event bubble to canvas for context menu display
  }

  function handleDoubleClick(e) {
    e.stopPropagation();
    if (element.type === 'text') {
      onSelect(element.id);
      onStartEdit?.(element.id);
    }
  }

  function handleBlur() {
    if (editing) {
      const text = contentRef.current?.innerText ?? '';
      onUpdate(element.id, { content: text });
      onStopEdit?.();
    }
  }

  function handleKeyDown(e) {
    if (editing) {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleBlur();
      }
      e.stopPropagation();
    }
  }

  const containerStyle = {
    position: 'absolute',
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    border: selected ? '2px solid #4f46e5' : '1px solid transparent',
    cursor: selected ? 'move' : 'default',
    boxSizing: 'border-box',
    zIndex: selected ? 10 : 1,
    opacity: element.opacity ?? 1,
  };

  return (
    <div
      style={containerStyle}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      onPointerDown={handlePointerDown}
    >
      {element.type === 'text' && (
        <div
          ref={contentRef}
          contentEditable={editing}
          suppressContentEditableWarning
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            fontFamily: element.fontFamily || 'Arial',
            fontSize: element.fontSize || 16,
            fontWeight: element.fontWeight || 'normal',
            fontStyle: element.fontStyle || 'normal',
            textAlign: element.textAlign || 'left',
            color: element.color || '#000000',
            lineHeight: element.lineHeight ?? 1.4,
            letterSpacing: element.letterSpacing ? `${element.letterSpacing}px` : undefined,
            outline: 'none',
            cursor: editing ? 'text' : 'inherit',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {element.content || (editing ? '' : <span className="produlog-empty-placeholder">Double-click to edit</span>)}
        </div>
      )}

      {element.type === 'shape' && (
        <ShapeRenderer element={element} />
      )}

      {element.type === 'image' && (
        <img
          src={element.src}
          alt=""
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
        />
      )}

      {/* Resize handles */}
      {selected && !editing &&
        HANDLES.map((dir) => (
          <div
            key={dir}
            style={{ ...handlePosition(dir), cursor: CURSOR_MAP[dir], zIndex: 20 }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onPointerDown(e, `resize-${dir}`, rect);
            }}
          />
        ))}

      {/* Discoverable hint — teaches the double-click-to-edit gesture so the
          "Edit text" toolbar button isn't the only way in. Editor-only;
          CanvasElement never renders in the exported/print path. */}
      {selected && !editing && element.type === 'text' && (
        <div
          style={{
            position: 'absolute', bottom: '100%', left: '50%',
            transform: 'translate(-50%, -6px)',
            background: '#4f46e5', color: '#fff',
            fontSize: 10, lineHeight: 1, whiteSpace: 'nowrap',
            padding: '4px 8px', borderRadius: 9999,
            pointerEvents: 'none', zIndex: 21, fontWeight: 500,
          }}
        >
          {t('dblClickToEditText') || 'Double-click to edit text'}
        </div>
      )}
    </div>
  );
}

const SHAPE_PATHS = {
  rectangle: null,
  circle: null,
  triangle: 'M50,5 L95,95 L5,95 Z',
  diamond: 'M50,2 L98,50 L50,98 L2,50 Z',
  pentagon: 'M50,2 L97,36 L79,95 L21,95 L3,36 Z',
  hexagon: 'M25,2 L75,2 L98,50 L75,98 L25,98 L2,50 Z',
  star: 'M50,2 L61,38 L98,38 L68,60 L79,96 L50,74 L21,96 L32,60 L2,38 L39,38 Z',
  arrow: 'M50,2 L90,40 L65,40 L65,98 L35,98 L35,40 L10,40 Z',
  heart: 'M50,88 C25,70 2,50 2,30 C2,14 14,2 30,2 C38,2 46,6 50,14 C54,6 62,2 70,2 C86,2 98,14 98,30 C98,50 75,70 50,88 Z',
  cross: 'M35,2 L65,2 L65,35 L98,35 L98,65 L65,65 L65,98 L35,98 L35,65 L2,65 L2,35 L35,35 Z',
};

function ShapeRenderer({ element }) {
  const { shape = 'rectangle', fill = '#3B82F6', stroke = '#000000', strokeWidth = 0, borderRadius = 0 } = element;

  if (shape === 'rectangle') {
    return (
      <div style={{
        width: '100%', height: '100%',
        backgroundColor: fill,
        border: strokeWidth > 0 ? `${strokeWidth}px solid ${stroke}` : 'none',
        borderRadius: borderRadius,
        boxSizing: 'border-box',
      }} />
    );
  }

  if (shape === 'circle') {
    return (
      <div style={{
        width: '100%', height: '100%',
        backgroundColor: fill,
        border: strokeWidth > 0 ? `${strokeWidth}px solid ${stroke}` : 'none',
        borderRadius: '50%',
        boxSizing: 'border-box',
      }} />
    );
  }

  const path = SHAPE_PATHS[shape];
  if (!path) return null;

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
      <path
        d={path}
        fill={fill}
        stroke={strokeWidth > 0 ? stroke : 'none'}
        strokeWidth={strokeWidth * (100 / Math.min(element.width || 100, element.height || 100))}
        strokeLinejoin="round"
      />
    </svg>
  );
}
