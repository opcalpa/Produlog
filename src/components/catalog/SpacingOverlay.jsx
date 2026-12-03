import { useState, useCallback, useRef } from 'react';

/**
 * Interactive spacing overlay for the catalog preview.
 * Shows page margins, grid gaps, and image-text gaps as draggable guides.
 */
export default function SpacingOverlay({
  pageWidth,
  pageHeight: _pageHeight,
  pageMargin,
  imageTextGap,
  gridGap,
  cardsPerRow,
  productImageSize,
  zoom,
  onChangeMargin,
  onChangeImageTextGap,
  onChangeProductImageSize,
  onChangeGridGap,
}) {
  const [dragging, setDragging] = useState(null); // 'margin-top' | 'margin-left' | 'gap' | 'imgsize'
  const [hovered, setHovered] = useState(null);
  const startRef = useRef({ y: 0, value: 0 });

  const handlePointerDown = useCallback((type, startValue) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(type);
    startRef.current = { y: e.clientY, x: e.clientX, value: startValue };

    function handleMove(ev) {
      const dy = (ev.clientY - startRef.current.y) / zoom;
      const dx = (ev.clientX - startRef.current.x) / zoom;
      const delta = type.includes('left') || type.includes('right') ? dx : dy;

      if (type.startsWith('margin')) {
        const newVal = Math.max(0, Math.min(80, Math.round(startRef.current.value + delta)));
        onChangeMargin(newVal);
      } else if (type === 'gap') {
        const newVal = Math.max(0, Math.min(60, Math.round(startRef.current.value + dy)));
        onChangeImageTextGap(newVal);
      } else if (type === 'imgsize') {
        const newVal = Math.max(40, Math.min(400, Math.round(startRef.current.value + dy)));
        onChangeProductImageSize(newVal);
      } else if (type === 'gridgap') {
        const newVal = Math.max(0, Math.min(48, Math.round(startRef.current.value + dx)));
        onChangeGridGap?.(newVal);
      }
    }

    function handleUp() {
      setDragging(null);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    }

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }, [zoom, onChangeMargin, onChangeImageTextGap, onChangeProductImageSize, onChangeGridGap]);

  const guideColor = '#6366f1';
  const guideColorFaint = 'rgba(99, 102, 241, 0.15)';
  const labelStyle = {
    position: 'absolute',
    fontSize: 9,
    fontFamily: 'system-ui, sans-serif',
    fontWeight: 600,
    color: '#fff',
    backgroundColor: guideColor,
    padding: '1px 5px',
    borderRadius: 3,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    zIndex: 20,
  };

  const dragHandle = 'cursor-ns-resize';
  const dragHandleH = 'cursor-ew-resize';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      {/* ── PAGE MARGINS ── */}

      {/* Top margin */}
      <div
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: pageMargin,
          background: hovered === 'margin-top' || dragging === 'margin-top' ? guideColorFaint : 'transparent',
          borderBottom: `1px dashed ${guideColor}`,
          pointerEvents: 'auto',
        }}
        className={dragHandle}
        onPointerEnter={() => setHovered('margin-top')}
        onPointerLeave={() => !dragging && setHovered(null)}
        onPointerDown={handlePointerDown('margin-top', pageMargin)}
      >
        {(hovered === 'margin-top' || dragging === 'margin-top') && (
          <div style={{ ...labelStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
            {pageMargin}px
          </div>
        )}
      </div>

      {/* Bottom margin */}
      <div
        style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: pageMargin,
          background: hovered === 'margin-bottom' || dragging === 'margin-bottom' ? guideColorFaint : 'transparent',
          borderTop: `1px dashed ${guideColor}`,
          pointerEvents: 'auto',
        }}
        className={dragHandle}
        onPointerEnter={() => setHovered('margin-bottom')}
        onPointerLeave={() => !dragging && setHovered(null)}
        onPointerDown={handlePointerDown('margin-bottom', pageMargin)}
      >
        {(hovered === 'margin-bottom' || dragging === 'margin-bottom') && (
          <div style={{ ...labelStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
            {pageMargin}px
          </div>
        )}
      </div>

      {/* Left margin */}
      <div
        style={{
          position: 'absolute', top: pageMargin, bottom: pageMargin, left: 0, width: pageMargin,
          background: hovered === 'margin-left' || dragging === 'margin-left' ? guideColorFaint : 'transparent',
          borderRight: `1px dashed ${guideColor}`,
          pointerEvents: 'auto',
        }}
        className={dragHandleH}
        onPointerEnter={() => setHovered('margin-left')}
        onPointerLeave={() => !dragging && setHovered(null)}
        onPointerDown={handlePointerDown('margin-left', pageMargin)}
      >
        {(hovered === 'margin-left' || dragging === 'margin-left') && (
          <div style={{ ...labelStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(-90deg)' }}>
            {pageMargin}px
          </div>
        )}
      </div>

      {/* Right margin */}
      <div
        style={{
          position: 'absolute', top: pageMargin, bottom: pageMargin, right: 0, width: pageMargin,
          background: hovered === 'margin-right' || dragging === 'margin-right' ? guideColorFaint : 'transparent',
          borderLeft: `1px dashed ${guideColor}`,
          pointerEvents: 'auto',
        }}
        className={dragHandleH}
        onPointerEnter={() => setHovered('margin-right')}
        onPointerLeave={() => !dragging && setHovered(null)}
        onPointerDown={handlePointerDown('margin-right', pageMargin)}
      >
        {(hovered === 'margin-right' || dragging === 'margin-right') && (
          <div style={{ ...labelStyle, top: '50%', right: '50%', transform: 'translate(50%, -50%) rotate(90deg)' }}>
            {pageMargin}px
          </div>
        )}
      </div>

      {/* ── CONTENT AREA SPACING ── */}

      {/* Image-text gap indicator — horizontal bar between image and text areas */}
      {imageTextGap > 0 && (
        <div
          style={{
            position: 'absolute',
            top: pageMargin + (productImageSize || 140),
            left: pageMargin,
            right: pageMargin,
            height: Math.max(imageTextGap, 8),
            background: hovered === 'gap' || dragging === 'gap' ? guideColorFaint : 'transparent',
            borderTop: `1px dashed ${hovered === 'gap' || dragging === 'gap' ? guideColor : 'transparent'}`,
            borderBottom: `1px dashed ${hovered === 'gap' || dragging === 'gap' ? guideColor : 'transparent'}`,
            pointerEvents: 'auto',
          }}
          className={dragHandle}
          onPointerEnter={() => setHovered('gap')}
          onPointerLeave={() => !dragging && setHovered(null)}
          onPointerDown={handlePointerDown('gap', imageTextGap)}
        >
          {(hovered === 'gap' || dragging === 'gap') && (
            <div style={{ ...labelStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
              Text gap: {imageTextGap}px
            </div>
          )}
        </div>
      )}

      {/* Grid gap indicator — vertical bar between first two card columns */}
      {gridGap > 0 && cardsPerRow > 1 && (() => {
        const contentW = pageWidth - pageMargin * 2;
        const colW = (contentW - (cardsPerRow - 1) * gridGap) / cardsPerRow;
        const gapX = pageMargin + colW;
        return (
          <div
            style={{
              position: 'absolute',
              top: pageMargin,
              left: gapX,
              width: Math.max(gridGap, 6),
              height: productImageSize || 140,
              background: hovered === 'gridgap' || dragging === 'gridgap' ? guideColorFaint : 'transparent',
              borderLeft: `1px dashed ${hovered === 'gridgap' || dragging === 'gridgap' ? guideColor : 'transparent'}`,
              borderRight: `1px dashed ${hovered === 'gridgap' || dragging === 'gridgap' ? guideColor : 'transparent'}`,
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            className={dragHandleH}
            onPointerEnter={() => setHovered('gridgap')}
            onPointerLeave={() => !dragging && setHovered(null)}
            onPointerDown={handlePointerDown('gridgap', gridGap)}
          >
            {(hovered === 'gridgap' || dragging === 'gridgap') && (
              <div style={{ ...labelStyle, transform: 'rotate(-90deg)', transformOrigin: 'center' }}>
                Gap: {gridGap}px
              </div>
            )}
          </div>
        );
      })()}

      {/* Product image size indicator */}
      {productImageSize && (
        <div
          style={{
            position: 'absolute',
            top: pageMargin,
            right: pageMargin + 4,
            height: productImageSize,
            width: 12,
            background: hovered === 'imgsize' || dragging === 'imgsize' ? guideColorFaint : 'transparent',
            borderLeft: `1px dashed ${hovered === 'imgsize' || dragging === 'imgsize' ? guideColor : 'transparent'}`,
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          className={dragHandle}
          onPointerEnter={() => setHovered('imgsize')}
          onPointerLeave={() => !dragging && setHovered(null)}
          onPointerDown={handlePointerDown('imgsize', productImageSize)}
        >
          {(hovered === 'imgsize' || dragging === 'imgsize') && (
            <div style={{ ...labelStyle, transform: 'rotate(-90deg)', transformOrigin: 'center' }}>
              Image: {productImageSize}px
            </div>
          )}
        </div>
      )}
    </div>
  );
}
