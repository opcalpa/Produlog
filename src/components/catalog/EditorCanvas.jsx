import { useRef, useState, useCallback, useEffect } from 'react';
import { useT } from '../../i18n/useI18n';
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
  onDropAsset,
}) {
  const t = useT();
  const pageRef = useRef(null);
  const [guides, setGuides] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [marquee, setMarquee] = useState(null); // { startX, startY, currentX, currentY }
  const marqueeRef = useRef(null);

  function handleDragOver(e) {
    if (!e.dataTransfer.types.includes('application/x-catalog-asset')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  }

  function handleDragLeave(e) {
    // Only clear when leaving the page element itself
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragOver(false);
  }

  function handleDrop(e) {
    setDragOver(false);
    const raw = e.dataTransfer.getData('application/x-catalog-asset');
    if (!raw) return;
    e.preventDefault();
    try {
      const { src, name, imageId, role, folderId } = JSON.parse(raw);
      const rect = pageRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      onDropAsset?.({ src, name, x, y, imageId, role, folderId });
    } catch { /* ignore malformed data */ }
  }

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

  // --- Marquee selection ---
  useEffect(() => {
    if (!marquee) return;
    function onPointerMove(e) {
      const pageRect = pageRef.current?.getBoundingClientRect();
      if (!pageRect) return;
      setMarquee((prev) => prev ? {
        ...prev,
        currentX: e.clientX - pageRect.left,
        currentY: e.clientY - pageRect.top,
      } : null);
    }
    function onPointerUp() {
      setMarquee((prev) => {
        if (!prev || !page) return null;
        // Calculate marquee rect
        const x1 = Math.min(prev.startX, prev.currentX);
        const y1 = Math.min(prev.startY, prev.currentY);
        const x2 = Math.max(prev.startX, prev.currentX);
        const y2 = Math.max(prev.startY, prev.currentY);
        // Only select if drag was meaningful (> 5px)
        if (x2 - x1 > 5 || y2 - y1 > 5) {
          const hitIds = page.elements
            .filter((el) => !el.hidden)
            .filter((el) => {
              const ex1 = el.x, ey1 = el.y;
              const ex2 = el.x + el.width, ey2 = el.y + el.height;
              return ex1 < x2 && ex2 > x1 && ey1 < y2 && ey2 > y1;
            })
            .map((el) => el.id);
          if (hitIds.length > 0) {
            onSelectElement(hitIds[0], 'set');
            // Select all hit elements via multi-select
            for (let i = 1; i < hitIds.length; i++) {
              onSelectElement(hitIds[i], 'add');
            }
          }
        }
        return null;
      });
      document.body.style.userSelect = '';
    }
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [marquee, page, onSelectElement]);

  function handlePagePointerDown(e) {
    // Only start marquee when clicking on empty canvas area (not elements)
    if (e.target !== e.currentTarget && !e.target.classList.contains('marquee-area')) return;
    if (bgEditMode) return;
    const pageRect = pageRef.current?.getBoundingClientRect();
    if (!pageRect) return;
    const x = e.clientX - pageRect.left;
    const y = e.clientY - pageRect.top;
    setMarquee({ startX: x, startY: y, currentX: x, currentY: y });
    document.body.style.userSelect = 'none';
  }

  function handleBackground(e) {
    if (e.target === e.currentTarget || e.target.classList?.contains('marquee-area')) {
      if (bgEditMode) {
        onBgEditModeChange?.(false);
        return;
      }
      // Don't deselect if we just finished a marquee
      if (!marquee) onSelectElement(null);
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
          outline: dragOver ? '2px solid #6366f1' : undefined,
          outlineOffset: -2,
        }}
        onClick={handleBackground}
        onPointerDown={handlePagePointerDown}
        onDoubleClick={handleBgDoubleClick}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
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
              {t('bgDragHint')}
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

        {/* Marquee selection rectangle */}
        {marquee && (
          <div
            style={{
              position: 'absolute',
              left: Math.min(marquee.startX, marquee.currentX),
              top: Math.min(marquee.startY, marquee.currentY),
              width: Math.abs(marquee.currentX - marquee.startX),
              height: Math.abs(marquee.currentY - marquee.startY),
              border: '1px solid #6366f1',
              backgroundColor: 'rgba(99, 102, 241, 0.08)',
              pointerEvents: 'none',
              zIndex: 45,
            }}
          />
        )}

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
