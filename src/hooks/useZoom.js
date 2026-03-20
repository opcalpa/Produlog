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
  const bindPinchZoom = useCallback((el) => {
    containerRef.current = el;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function handleWheel(e) {
      // Only intercept pinch (ctrlKey) — let normal scroll pass through
      if (!e.ctrlKey) return;

      e.preventDefault();

      // deltaY is negative when zooming in, positive when zooming out
      const sensitivity = 0.005;
      setZoom((z) => {
        const delta = -e.deltaY * sensitivity;
        return clamp(z + delta, MIN_ZOOM, MAX_ZOOM);
      });
    }

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  return { zoom, zoomIn, zoomOut, resetZoom, setZoom, bindPinchZoom };
}
