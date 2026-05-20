import { useState, useCallback, useRef, useEffect } from 'react';

export default function useResizable({ initial = 256, min = 200, max = 500, invert = false } = {}) {
  const [width, setWidth] = useState(initial);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const onMouseDown = useCallback(
    (e) => {
      e.preventDefault();
      dragging.current = true;
      startX.current = e.clientX;
      startWidth.current = width;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [width]
  );

  useEffect(() => {
    function onMouseMove(e) {
      if (!dragging.current) return;
      // Inverted handles (e.g. left edge of a right-anchored panel) grow
      // wider when the cursor moves LEFT.
      const delta = (e.clientX - startX.current) * (invert ? -1 : 1);
      const next = Math.min(max, Math.max(min, startWidth.current + delta));
      setWidth(next);
    }
    function onMouseUp() {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [min, max, invert]);

  return { width, onMouseDown };
}
