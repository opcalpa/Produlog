import { useState, useEffect, useCallback, useRef } from 'react';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3.0;
const ZOOM_LEVELS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export default function useZoom(initial = 1.0) {
  const [zoom, setZoom] = useState(initial);
  const containerRef = useRef(null);
  const zoomRef = useRef(initial);

  // Keep ref in sync for use in event handlers
  const updateZoom = useCallback((newZoom) => {
    setZoom(newZoom);
    zoomRef.current = newZoom;
  }, []);

  const zoomIn = useCallback(() => {
    setZoom((z) => {
      const next = ZOOM_LEVELS.find((l) => l > z);
      const v = next ?? z;
      zoomRef.current = v;
      return v;
    });
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => {
      const prev = [...ZOOM_LEVELS].reverse().find((l) => l < z);
      const v = prev ?? z;
      zoomRef.current = v;
      return v;
    });
  }, []);

  const resetZoom = useCallback(() => { updateZoom(1.0); }, [updateZoom]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKey(e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomIn(); }
      else if (e.key === '-') { e.preventDefault(); zoomOut(); }
      else if (e.key === '0') { e.preventDefault(); resetZoom(); }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [zoomIn, zoomOut, resetZoom]);

  const [boundEl, setBoundEl] = useState(null);

  const bindPinchZoom = useCallback((el) => {
    containerRef.current = el;
    setBoundEl(el);
  }, []);

  /**
   * Zoom toward a point: adjusts scroll so the point under the cursor stays fixed.
   */
  function zoomToPoint(el, clientX, clientY, oldZoom, newZoom) {
    // Point relative to the container viewport
    const rect = el.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;

    // Where in the content this point maps to (before zoom)
    const contentX = (el.scrollLeft + pointerX) / oldZoom;
    const contentY = (el.scrollTop + pointerY) / oldZoom;

    // After zoom, adjust scroll so the same content point stays under the pointer
    requestAnimationFrame(() => {
      el.scrollLeft = contentX * newZoom - pointerX;
      el.scrollTop = contentY * newZoom - pointerY;
    });
  }

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Trackpad pinch / Ctrl+scroll — zoom toward cursor
    function handleWheel(e) {
      if (!e.ctrlKey) return;
      e.preventDefault();

      const oldZoom = zoomRef.current;
      const sensitivity = 0.005;
      const newZoom = clamp(oldZoom + -e.deltaY * sensitivity, MIN_ZOOM, MAX_ZOOM);
      if (newZoom === oldZoom) return;

      zoomRef.current = newZoom;
      setZoom(newZoom);
      zoomToPoint(el, e.clientX, e.clientY, oldZoom, newZoom);
    }

    // Touch pinch-to-zoom — zoom toward midpoint of fingers
    let lastDist = 0;
    let midX = 0;
    let midY = 0;

    function getTouchDist(e) {
      const [a, b] = e.touches;
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }

    function getTouchMid(e) {
      const [a, b] = e.touches;
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    }

    function handleTouchStart(e) {
      if (e.touches.length === 2) {
        lastDist = getTouchDist(e);
        const m = getTouchMid(e);
        midX = m.x;
        midY = m.y;
      }
    }

    function handleTouchMove(e) {
      if (e.touches.length !== 2) return;
      e.preventDefault();

      const dist = getTouchDist(e);
      const m = getTouchMid(e);
      midX = m.x;
      midY = m.y;

      if (lastDist > 0) {
        const scale = dist / lastDist;
        const oldZoom = zoomRef.current;
        const newZoom = clamp(oldZoom * scale, MIN_ZOOM, MAX_ZOOM);
        if (newZoom !== oldZoom) {
          zoomRef.current = newZoom;
          setZoom(newZoom);
          zoomToPoint(el, midX, midY, oldZoom, newZoom);
        }
      }
      lastDist = dist;
    }

    function handleTouchEnd() {
      lastDist = 0;
    }

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
    };
  }, [boundEl]);

  return { zoom, zoomIn, zoomOut, resetZoom, setZoom: updateZoom, bindPinchZoom };
}
