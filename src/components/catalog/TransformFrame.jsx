// Shared resize/rotate handle visual — 8 edge/corner handles + a rotate knob on
// a stalk. Extracted from PageElementsOverlay so BOTH free overlay objects AND
// structured cover objects (via CoverTransformFrame) draw the exact same frame.
// Pure presentation: the caller owns the geometry and the gesture handlers.

import { useT } from '../../i18n/useI18n';

// 8 resize handles (corners + edges) + the directions they drive.
export const HANDLES = [
  { dir: 'nw', pos: { left: -5, top: -5 }, cursor: 'nwse-resize' },
  { dir: 'n', pos: { left: 'calc(50% - 5px)', top: -5 }, cursor: 'ns-resize' },
  { dir: 'ne', pos: { right: -5, top: -5 }, cursor: 'nesw-resize' },
  { dir: 'e', pos: { right: -5, top: 'calc(50% - 5px)' }, cursor: 'ew-resize' },
  { dir: 'se', pos: { right: -5, bottom: -5 }, cursor: 'nwse-resize' },
  { dir: 's', pos: { left: 'calc(50% - 5px)', bottom: -5 }, cursor: 'ns-resize' },
  { dir: 'sw', pos: { left: -5, bottom: -5 }, cursor: 'nesw-resize' },
  { dir: 'w', pos: { left: -5, top: 'calc(50% - 5px)' }, cursor: 'ew-resize' },
];
export const HANDLE_BASE = { position: 'absolute', width: 10, height: 10, background: '#fff', border: '1.5px solid var(--accent, #6366f1)', borderRadius: 2, zIndex: 3, pointerEvents: 'auto' };

// onResizeStart(dir) → a pointerdown handler for that handle.
// onRotateStart      → a pointerdown handler for the rotate knob.
// dirs               → which handles to show (default: all 8).
// showRotate         → include the rotate knob (default true).
export default function TransformFrame({ onResizeStart, onRotateStart, dirs, showRotate = true }) {
  const t = useT();
  const handles = dirs ? HANDLES.filter((h) => dirs.includes(h.dir)) : HANDLES;
  return (
    <>
      {showRotate && onRotateStart && (
        <>
          {/* Rotate handle — a knob on a short stalk above the object */}
          <div style={{ position: 'absolute', left: 'calc(50% - 0.5px)', top: -24, width: 1, height: 18, background: 'var(--accent, #6366f1)', zIndex: 3, pointerEvents: 'none' }} />
          <div
            data-transform-handle="rotate"
            onPointerDown={onRotateStart}
            title={t('rotateHandleTitle')}
            style={{ position: 'absolute', left: 'calc(50% - 7px)', top: -38, width: 14, height: 14, borderRadius: '50%', background: '#fff', border: '1.5px solid var(--accent, #6366f1)', cursor: 'grab', zIndex: 4, pointerEvents: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="var(--accent, #6366f1)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7" /><polyline points="21 3 21 9 15 9" /></svg>
          </div>
        </>
      )}
      {handles.map((h) => (
        <div key={h.dir} data-transform-handle={h.dir} onPointerDown={onResizeStart(h.dir)} style={{ ...HANDLE_BASE, ...h.pos, cursor: h.cursor }} />
      ))}
    </>
  );
}
