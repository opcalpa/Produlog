import { useState, useEffect, useCallback, useRef } from 'react';

const MM_TO_PX = 3.78;

/**
 * Full-screen presentation mode for catalog preview.
 * Dark background, centered pages, keyboard/touch navigation.
 */
export default function PresentationMode({ pages, size, onClose, renderPage, startPage = 0 }) {
  const [current, setCurrent] = useState(startPage);
  const [transitioning, setTransitioning] = useState(false);
  const containerRef = useRef(null);
  const touchStartX = useRef(0);
  const total = pages.length;

  const goTo = useCallback((idx) => {
    if (idx < 0 || idx >= total || transitioning) return;
    setTransitioning(true);
    setCurrent(idx);
    setTimeout(() => setTransitioning(false), 200);
  }, [total, transitioning]);

  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1), [current, goTo]);

  // Keyboard navigation
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); prev(); }
      if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      if (e.key === 'End') { e.preventDefault(); goTo(total - 1); }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [next, prev, goTo, total, onClose]);

  // Touch swipe
  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
  }
  function handleTouchEnd(e) {
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 60) {
      if (dx < 0) next(); else prev();
    }
  }

  // Calculate scale to fit page in viewport
  const pageW = size.width * MM_TO_PX;
  const pageH = size.height * MM_TO_PX;

  if (total === 0) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[9998] flex flex-col items-center justify-center select-none"
      style={{ background: 'var(--bg)' }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => {
        // Click left half = prev, right half = next
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (x < rect.width / 3) prev();
        else if (x > rect.width * 2 / 3) next();
      }}
    >
      {/* Close button */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors"
        title="Close (ESC)"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>

      {/* Page container — scales to fit viewport */}
      <div
        className="relative transition-opacity duration-200"
        style={{
          width: pageW,
          height: pageH,
          transform: `scale(${Math.min(
            (window.innerWidth - 80) / pageW,
            (window.innerHeight - 120) / pageH
          )})`,
          transformOrigin: 'center center',
          opacity: transitioning ? 0.7 : 1,
        }}
      >
        <div
          className="bg-white shadow-2xl overflow-hidden"
          style={{ width: pageW, height: pageH }}
        >
          {renderPage(current)}
        </div>
      </div>

      {/* Navigation arrows — desktop only */}
      {current > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); prev(); }}
          className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 items-center justify-center text-white/60 hover:text-white transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {current < total - 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); next(); }}
          className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 items-center justify-center text-white/60 hover:text-white transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      )}

      {/* Page counter */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3">
        <span className="pl-mono tabular-nums" style={{ fontSize: 12, color: 'var(--fg-3)' }}>
          {current + 1} / {total}
        </span>
        {/* Dot indicators for small catalogs */}
        {total <= 20 && (
          <div className="flex gap-1.5">
            {pages.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); goTo(i); }}
                className="w-2 h-2 rounded-full transition-all"
                style={i === current
                  ? { background: 'var(--accent)', transform: 'scale(1.25)' }
                  : { background: 'rgba(255,255,255,0.3)' }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
