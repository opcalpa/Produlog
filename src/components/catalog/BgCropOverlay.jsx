import { useRef } from 'react';

// Slides-style background crop overlay. This is an EDIT-ONLY layer: it never
// renders in the committed page or the exported PDF. It writes the same
// bgPositionX/Y + bgScale the persisted render reads, so what you crop here is
// exactly what prints — the print-safe Phase-1 render path is untouched.
//
// The "crop frame" is the page itself (fixed — it's the catalog page). So the
// only manipulations are: drag the image to pan, drag a corner to scale
// (anchored at the opposite corner, like Google Slides). The full image is
// shown dimmed; the in-page portion is shown bright.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const CORNERS = ['nw', 'ne', 'sw', 'se'];

export default function BgCropOverlay({
  src,
  pageWidthPx,
  pageHeightPx,
  naturalW,
  naturalH,
  bgFit = 'cover',
  bgScale = 1,
  posX = 50,
  posY = 50,
  opacity = 1,
  zoom = 1,
  onChange,
  // Omslagsbilden fyller alltid sin ruta (cover): zoom under 1 skulle ge tomma
  // kanter, så den beskärs med minScale 1. Sidbakgrunden behåller 0,5.
  minScale = 0.5,
  maxScale = 4,
  // Handtagen inuti ramen när ramen klipper (omslagets bildruta har overflow: hidden).
  insideHandles = false,
}) {
  const drag = useRef(null);

  const nw = naturalW || pageWidthPx;
  const nh = naturalH || pageHeightPx;
  const baseSc = bgFit === 'contain'
    ? Math.min(pageWidthPx / nw, pageHeightPx / nh)
    : Math.max(pageWidthPx / nw, pageHeightPx / nh);

  // Displayed-image rect in page-pixel space — identical geometry to what
  // object-fit + object-position + scale() produces in the persisted render.
  const effSc = baseSc * bgScale;
  const dispW = nw * effSc;
  const dispH = nh * effSc;
  const overflowX = dispW - pageWidthPx;
  const overflowY = dispH - pageHeightPx;
  const offsetX = -overflowX * (posX / 100);
  const offsetY = -overflowY * (posY / 100);

  function cornerPoint(c, ox, oy, w, h) {
    return {
      x: ox + (c.includes('e') ? w : 0),
      y: oy + (c.includes('s') ? h : 0),
    };
  }

  function onBodyPointerDown(e) {
    e.preventDefault();
    e.stopPropagation();
    drag.current = {
      mode: 'pan',
      cx: e.clientX, cy: e.clientY,
      posX0: posX, posY0: posY,
    };
    document.body.style.userSelect = 'none';
  }

  function onHandlePointerDown(e, corner) {
    e.preventDefault();
    e.stopPropagation();
    // Opposite corner stays anchored (its page-space point is held fixed).
    const opposite = {
      nw: 'se', ne: 'sw', sw: 'ne', se: 'nw',
    }[corner];
    const anchor = cornerPoint(opposite, offsetX, offsetY, dispW, dispH);
    drag.current = {
      mode: 'resize',
      corner,
      cx: e.clientX, cy: e.clientY,
      scale0: bgScale,
      anchorX: anchor.x, anchorY: anchor.y,
    };
    document.body.style.userSelect = 'none';
  }

  function onMove(e) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.cx) / zoom;
    const dy = (e.clientY - d.cy) / zoom;

    if (d.mode === 'pan') {
      // Convert a page-pixel drag back into 0–100 position. Axes with no
      // overflow (image fully visible on that axis) don't pan.
      let nX = d.posX0, nY = d.posY0;
      if (Math.abs(overflowX) > 1) nX = clamp(d.posX0 - (dx / overflowX) * 100, 0, 100);
      if (Math.abs(overflowY) > 1) nY = clamp(d.posY0 - (dy / overflowY) * 100, 0, 100);
      onChange({ bgPositionX: nX, bgPositionY: nY });
      return;
    }

    if (d.mode === 'resize') {
      // The dragged corner follows the pointer; the opposite corner is the
      // fixed anchor. New image size = distance from anchor to dragged corner,
      // aspect-locked. Drive scale off whichever axis moved more (less jitter).
      const baseW = nw * baseSc;
      const baseH = nh * baseSc;
      // Signed span from anchor to the new pointer-moved corner.
      const startSpanW = baseW * d.scale0;
      const startSpanH = baseH * d.scale0;
      const dirX = d.corner.includes('e') ? 1 : -1;
      const dirY = d.corner.includes('s') ? 1 : -1;
      const newSpanW = Math.max(20, startSpanW + dirX * dx);
      const newSpanH = Math.max(20, startSpanH + dirY * dy);
      // Aspect-lock: pick the scale implied by the axis that changed more.
      const scaleFromW = newSpanW / baseW;
      const scaleFromH = newSpanH / baseH;
      const newScale = clamp(
        Math.abs(dx) >= Math.abs(dy) ? scaleFromW : scaleFromH,
        minScale, maxScale
      );

      const dW = baseW * newScale;
      const dH = baseH * newScale;
      const ofX = dW - pageWidthPx;
      const ofY = dH - pageHeightPx;

      // Hold the anchor corner fixed: solve the offset that keeps the anchor's
      // page coordinate constant, then convert offset → 0–100 position.
      // anchor corner is the OPPOSITE of the dragged one.
      const anchorIsEast = !d.corner.includes('e'); // opposite side
      const anchorIsSouth = !d.corner.includes('s');
      const newOffsetX = anchorIsEast ? d.anchorX - dW : d.anchorX;
      const newOffsetY = anchorIsSouth ? d.anchorY - dH : d.anchorY;

      let nX = posX, nY = posY;
      if (Math.abs(ofX) > 1) nX = clamp((-newOffsetX / ofX) * 100, 0, 100);
      if (Math.abs(ofY) > 1) nY = clamp((-newOffsetY / ofY) * 100, 0, 100);
      onChange({ bgScale: newScale, bgPositionX: nX, bgPositionY: nY });
    }
  }

  function onUp() {
    if (drag.current) {
      drag.current = null;
      document.body.style.userSelect = '';
    }
  }

  const imgRect = {
    position: 'absolute',
    left: offsetX, top: offsetY,
    width: dispW, height: dispH,
    // Tailwind Preflight sets img { max-width:100%; height:auto } globally —
    // that would cap the displayed image to the page width and break the
    // crop geometry. Force the exact computed rect.
    maxWidth: 'none', maxHeight: 'none',
    pointerEvents: 'none',
    userSelect: 'none',
  };

  return (
    <div
      style={{ position: 'absolute', inset: 0, zIndex: 30 }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
    >
      {/* Dimmed full image — the part outside the page is the crop "ghost". */}
      <img src={src} alt="" draggable={false} style={{ ...imgRect, opacity: 0.32 }} />

      {/* Bright in-page portion — clipped to the page rect. */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <img src={src} alt="" draggable={false} style={{ ...imgRect, opacity }} />
      </div>

      {/* Crop-frame outline = the page bounds. Body is the pan grab target. */}
      <div
        onPointerDown={onBodyPointerDown}
        style={{
          position: 'absolute', inset: 0,
          outline: '2px solid #6366f1', outlineOffset: -1,
          cursor: 'grab',
        }}
      />

      {/* Corner handles on the image bounding box — drag to scale. */}
      {CORNERS.map((c) => {
        const p = cornerPoint(c, offsetX, offsetY, dispW, dispH);
        const cur = (c === 'nw' || c === 'se') ? 'nwse-resize' : 'nesw-resize';
        return (
          <div
            key={c}
            onPointerDown={(e) => onHandlePointerDown(e, c)}
            style={{
              position: 'absolute',
              left: (insideHandles ? clamp(p.x, 9, pageWidthPx - 9) : clamp(p.x, -8, pageWidthPx + 8)) - 7,
              top: (insideHandles ? clamp(p.y, 9, pageHeightPx - 9) : clamp(p.y, -8, pageHeightPx + 8)) - 7,
              width: 14, height: 14,
              background: '#fff',
              border: '2px solid #6366f1',
              borderRadius: 3,
              boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
              cursor: cur,
              zIndex: 32,
            }}
          />
        );
      })}
    </div>
  );
}
