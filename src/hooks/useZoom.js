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

  const zoomIn = useCallback(() => {
    setZoom((z) => {
      const next = ZOOM_LEVELS.find((l) => l > z);
      return next ?? z;
    });
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => {
      const prev = [...ZOOM_LEVELS].reverse().find((l) => l < z);
      return prev ?? z;
    });
  }, []);

  const resetZoom = useCallback(() => setZoom(1.0), []);

  // Keyboard shortcuts: Ctrl/Cmd + / - / 0
  useEffect(() => {
    function handleKey(e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        zoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [zoomIn, zoomOut, resetZoom]);

  // Pinch-to-zoom (trackpad) and Ctrl+scroll (mouse wheel)
  // Trackpad pinch fires wheel events with ctrlKey=true and fractional deltaY
  const [boundEl, setBoundEl] = useState(null);

  const bindPinchZoom = useCallback((el) => {
    containerRef.current = el;
    setBoundEl(el);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Trackpad pinch / Ctrl+scroll
    function handleWheel(e) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const sensitivity = 0.005;
      setZoom((z) => clamp(z + -e.deltaY * sensitivity, MIN_ZOOM, MAX_ZOOM));
    }

    // Touch pinch-to-zoom (2 fingers on mobile/tablet)
    let lastDist = 0;
    function getTouchDist(e) {
      const [a, b] = e.touches;
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }

    function handleTouchStart(e) {
      if (e.touches.length === 2) {
        lastDist = getTouchDist(e);
      }
    }

    function handleTouchMove(e) {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const dist = getTouchDist(e);
      if (lastDist > 0) {
        const scale = dist / lastDist;
        setZoom((z) => clamp(z * scale, MIN_ZOOM, MAX_ZOOM));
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

  return { zoom, zoomIn, zoomOut, resetZoom, setZoom, bindPinchZoom };
}
