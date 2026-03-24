import { useRef, useState, useCallback, useEffect } from 'react';
import CanvasElement from './CanvasElement';

const PAGE_PADDING = 24;
const SNAP_THRESHOLD = 5;

function computeGuides(elId, rect, allElements, pageW, pageH) {
  const guides = [];
  const snapped = { ...rect };

  const elCenterX = rect.x + rect.width / 2;
  const elCenterY = rect.y + rect.height / 2;
  const pageCenterX = pageW / 2;
  const pageCenterY = pageH / 2;

  let snappedX = false;
  let snappedY = false;

  // Page center — vertical guide (element is horizontally centered)
  if (Math.abs(elCenterX - pageCenterX) < SNAP_THRESHOLD) {
    snapped.x = pageCenterX - rect.width / 2;
    guides.push({ axis: 'v', pos: pageCenterX });
    snappedX = true;
  }

  // Page center — horizontal guide (element is vertically centered)
  if (Math.abs(elCenterY - pageCenterY) < SNAP_THRESHOLD) {
    snapped.y = pageCenterY - rect.height / 2;
    guides.push({ axis: 'h', pos: pageCenterY });
    snappedY = true;
  }

  // Other elements — center-to-center alignment
  for (const other of allElements) {
    if (other.id === elId) continue;
    const otherCenterX = other.x + other.width / 2;
    const otherCenterY = other.y + other.height / 2;

    if (!snappedX && Math.abs(elCenterX - otherCenterX) < SNAP_THRESHOLD) {
      snapped.x = otherCenterX - rect.width / 2;
      guides.push({ axis: 'v', pos: otherCenterX });
      snappedX = true;
    }
    if (!snappedY && Math.abs(elCenterY - otherCenterY) < SNAP_THRESHOLD) {
      snapped.y = otherCenterY - rect.height / 2;
      guides.push({ axis: 'h', pos: otherCenterY });
      snappedY = true;
    }
  }

  // Edge alignment with other elements
  for (const other of allElements) {
    if (other.id === elId) continue;

    if (!snappedX && Math.abs(rect.x - other.x) < SNAP_THRESHOLD) {
      snapped.x = other.x;
      guides.push({ axis: 'v', pos: other.x });
      snappedX = true;
    }
    if (!snappedX && Math.abs((rect.x + rect.width) - (other.x + other.width)) < SNAP_THRESHOLD) {
      snapped.x = other.x + other.width - rect.width;
      guides.push({ axis: 'v', pos: other.x + other.width });
      snappedX = true;
    }
    if (!snappedY && Math.abs(rect.y - other.y) < SNAP_THRESHOLD) {
      snapped.y = other.y;
      guides.push({ axis: 'h', pos: other.y });
      snappedY = true;
    }
    if (!snappedY && Math.abs((rect.y + rect.height) - (other.y + other.height)) < SNAP_THRESHOLD) {
      snapped.y = other.y + other.height - rect.height;
      guides.push({ axis: 'h', pos: other.y + other.height });
      snappedY = true;
    }
  }

  return { guides, snapped };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export default function EditorCanvas({
  page,
  pageWidthPx,
  pageHeightPx,
  selectedElementIds,
  onSelectElement,
  onUpdateElement,
  onMoveStart,
  onMoveEnd,
  onContextMenu,
  bgEditMode,
  onBgEditModeChange,
  onBgPositionChange,
}) {
  const pageRef = useRef(null);
  const [guides, setGuides] = useState([]);

  // Background drag state
  const bgDrag = useRef(null);

  const wrappedUpdateElement = useCallback(
    (elId, partial) => {
      if (partial.x !== undefined && page) {
        const el = page.elements.find((e) => e.id === elId);
        if (el) {
          const newRect = {
            x: partial.x ?? el.x,
            y: partial.y ?? el.y,
            width: partial.width ?? el.width,
            height: partial.height ?? el.height,
          };
          const { guides: newGuides, snapped } = computeGuides(
            elId,
            newRect,
            page.elements,
            pageWidthPx,
            pageHeightPx
          );
          setGuides(newGuides);
          onUpdateElement(elId, { ...partial, x: snapped.x, y: snapped.y });
          return;
        }
      }
      onUpdateElement(elId, partial);
    },
    [page, pageWidthPx, pageHeightPx, onUpdateElement]
  );

  const wrappedMoveEnd = useCallback(() => {
    setGuides([]);
    onMoveEnd?.();
  }, [onMoveEnd]);

  // --- Background drag handlers ---
  useEffect(() => {
    if (!bgEditMode) return;

    function onPointerMove(e) {
      const d = bgDrag.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;

      // Compute overflow for 1:1 drag mapping
      const nw = page?.bgNaturalWidth || pageWidthPx;
      const nh = page?.bgNaturalHeight || pageHeightPx;
      const scale = Math.max(pageWidthPx / nw, pageHeightPx / nh);
      const overflowX = nw * scale - pageWidthPx;
      const overflowY = nh * scale - pageHeightPx;

      let newX = d.startPosX;
      let newY = d.startPosY;
      if (overflowX > 1) newX = clamp(d.startPosX - (dx / overflowX) * 100, 0, 100);
      if (overflowY > 1) newY = clamp(d.startPosY - (dy / overflowY) * 100, 0, 100);

      onBgPositionChange?.(newX, newY);
    }

    function onPointerUp() {
      if (bgDrag.current) {
        bgDrag.current = null;
        document.body.style.userSelect = '';
      }
    }

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [bgEditMode, page, pageWidthPx, pageHeightPx, onBgPositionChange]);

  function handleBgPointerDown(e) {
    if (!bgEditMode) return;
    e.preventDefault();
    e.stopPropagation();
    bgDrag.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: page?.bgPositionX ?? 50,
      startPosY: page?.bgPositionY ?? 50,
    };
    document.body.style.userSelect = 'none';
  }

  function handleBgDoubleClick(e) {
    // Only trigger if clicking on the background area (not on an element)
    if (e.target !== e.currentTarget) return;
    if (!page?.backgroundImage) return;
    e.stopPropagation();
    onBgEditModeChange?.(true);
    onSelectElement(null);
  }

  function handleBackground(e) {
    if (e.target === e.currentTarget) {
      if (bgEditMode) {
        // Click on background while in bg edit exits the mode
        onBgEditModeChange?.(false);
        return;
      }
      onSelectElement(null);
    }
  }

  function handleKeyDown(e) {
    if (bgEditMode && e.key === 'Escape') {
      onBgEditModeChange?.(false);
      return;
    }
    if (!selectedElementIds || selectedElementIds.length === 0) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onSelectElement(null, 'delete');
    }
    if (e.key === 'Escape') {
      onSelectElement(null);
    }
  }

  function handleContextMenu(e) {
    e.preventDefault();
    if (bgEditMode) return;
    const pageRect = pageRef.current?.getBoundingClientRect();
    if (!pageRect) return;
    const canvasX = e.clientX - pageRect.left;
    const canvasY = e.clientY - pageRect.top;
    onContextMenu?.({ clientX: e.clientX, clientY: e.clientY, canvasX, canvasY });
  }

  const bgPosX = page?.bgPositionX ?? 50;
  const bgPosY = page?.bgPositionY ?? 50;
  const bgOpacity = page?.bgOpacity ?? 1;

  return (
    <div
      className="flex-1 preview-canvas overflow-auto flex justify-center p-8 min-h-0"
    >
      <div
        ref={pageRef}
        tabIndex={0}
        className="bg-white shadow-lg outline-none shrink-0"
        style={{
          width: pageWidthPx,
          height: pageHeightPx,
          padding: PAGE_PADDING,
          position: 'relative',
        }}
        onClick={handleBackground}
        onDoubleClick={handleBgDoubleClick}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        {page?.backgroundImage && (
          <img
            src={page.backgroundImage}
            alt=""
            onPointerDown={bgEditMode ? handleBgPointerDown : undefined}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${bgPosX}% ${bgPosY}%`,
              opacity: bgOpacity,
              pointerEvents: bgEditMode ? 'auto' : 'none',
              cursor: bgEditMode ? 'grab' : undefined,
              zIndex: bgEditMode ? 30 : 0,
              outline: bgEditMode ? '2px dashed #6366f1' : 'none',
              outlineOffset: -2,
            }}
          />
        )}

        {/* Bg edit mode overlay hint */}
        {bgEditMode && (
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 40,
              pointerEvents: 'none',
            }}
          >
            <span className="bg-black/70 text-white text-xs px-3 py-1.5 rounded-full">
              Drag to reposition — click outside or press Esc to finish
            </span>
          </div>
        )}

        {!bgEditMode && page?.elements.filter((el) => !el.hidden).map((el) => (
          <CanvasElement
            key={el.id}
            element={el}
            selected={selectedElementIds?.includes(el.id) || false}
            onSelect={onSelectElement}
            onUpdate={wrappedUpdateElement}
            onMoveStart={onMoveStart}
            onMoveEnd={wrappedMoveEnd}
          />
        ))}

        {/* Snap guide lines */}
        {guides.map((g, i) =>
          g.axis === 'v' ? (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: g.pos,
                top: 0,
                width: 0,
                height: '100%',
                borderLeft: '1px dashed #f43f5e',
                pointerEvents: 'none',
                zIndex: 50,
              }}
            />
          ) : (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                top: g.pos,
                width: '100%',
                height: 0,
                borderTop: '1px dashed #f43f5e',
                pointerEvents: 'none',
                zIndex: 50,
              }}
            />
          )
        )}
      </div>
    </div>
  );
}
