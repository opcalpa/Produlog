import { useRef, useCallback, useEffect } from 'react';

export default function useDragResize({ onUpdate, onDragStart, onDragEnd, scale = 1 }) {
  const active = useRef(null);

  const onPointerDown = useCallback(
    (e, mode, rect) => {
      e.preventDefault();
      e.stopPropagation();
      active.current = {
        mode,
        startX: e.clientX,
        startY: e.clientY,
        startRect: { ...rect },
      };
      document.body.style.userSelect = 'none';
      onDragStart?.();
    },
    [onDragStart]
  );

  useEffect(() => {
    function onPointerMove(e) {
      const a = active.current;
      if (!a) return;
      const s = scale || 1;
      const dx = (e.clientX - a.startX) / s;
      const dy = (e.clientY - a.startY) / s;
      const { startRect, mode } = a;
      const MIN = 20;

      let { x, y, width, height } = startRect;

      if (mode === 'move') {
        x = startRect.x + dx;
        y = startRect.y + dy;
      } else {
        // mode is "resize-nw", "resize-n", etc. — extract direction
        const dir = mode.replace('resize-', '');

        if (dir.includes('w')) {
          const newW = startRect.width - dx;
          if (newW >= MIN) {
            width = newW;
            x = startRect.x + dx;
          }
        }
        if (dir.includes('e')) {
          width = Math.max(MIN, startRect.width + dx);
        }
        if (dir.includes('n')) {
          const newH = startRect.height - dy;
          if (newH >= MIN) {
            height = newH;
            y = startRect.y + dy;
          }
        }
        if (dir.includes('s')) {
          height = Math.max(MIN, startRect.height + dy);
        }
      }

      onUpdate({ x, y, width, height });
    }

    function onPointerUp() {
      if (!active.current) return;
      active.current = null;
      document.body.style.userSelect = '';
      onDragEnd?.();
    }

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [onUpdate, onDragEnd, scale]);

  return { onPointerDown };
}
