import { useRef, useState, useCallback } from 'react';
import useDragResize from '../../hooks/useDragResize';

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

export default function CanvasElement({ element, selected, onSelect, onUpdate, onMoveStart, onMoveEnd, zoom = 1 }) {
  const [editing, setEditing] = useState(false);
  const contentRef = useRef(null);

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
      setEditing(true);
      onSelect(element.id);
      setTimeout(() => {
        contentRef.current?.focus();
      }, 0);
    }
  }

  function handleBlur() {
    if (editing) {
      const text = contentRef.current?.innerText ?? '';
      onUpdate(element.id, { content: text });
      setEditing(false);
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
          {element.content || (editing ? '' : 'Double-click to edit')}
        </div>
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
    </div>
  );
}
