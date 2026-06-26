import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import useSpotlightStore from '../../store/useSpotlightStore';
import { prepForTarget } from './tourTargets';

// Single instance mounted at the app root. Watches the spotlight store and
// draws a non-blocking pulsing ring around the active [data-tour] element.
// pointer-events stay off so the underlying control is still clickable — the
// ring just says "here", it doesn't trap the user.
const HOLD_MS = 4000;   // how long a clicked spotlight stays before auto-clearing
const POLL_MS = 80;     // retry interval while waiting for the element to mount
const POLL_MAX = 50;    // ~4s of polling after a navigation

export default function SpotlightOverlay() {
  const target = useSpotlightStore((s) => s.target);
  const token = useSpotlightStore((s) => s.token);
  const poll = useSpotlightStore((s) => s.poll);
  const label = useSpotlightStore((s) => s.label);
  const clear = useSpotlightStore((s) => s.clear);
  const [rect, setRect] = useState(null);

  useEffect(() => {
    setRect(null);
    if (!target) return undefined;

    let cancelled = false;
    let tries = 0;
    let holdTimer = 0;
    let el = null;
    const prep = prepForTarget(target);

    // Re-measure only on real scroll/resize events (not a 60fps loop) so the
    // page stays idle while the ring is shown.
    const measure = () => {
      if (cancelled || !el) return;
      const r = el.getBoundingClientRect();
      const offscreen = r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth;
      setRect(offscreen ? null : r);
    };

    const place = () => {
      if (cancelled) return;
      // Nudge the UI into the state where the anchor exists (e.g. open the
      // Design sidebar tab). Cheap to re-fire on each poll until found.
      if (prep) window.dispatchEvent(new CustomEvent(prep.event, { detail: prep.detail }));
      el = document.querySelector(`[data-tour="${target}"]`);
      if (el) {
        // Only scroll if the target isn't already visible, and then minimally
        // ('nearest', never 'center'): centering a full-width element forces a
        // big horizontal scroll that can shove the whole page out of view.
        const r0 = el.getBoundingClientRect();
        const inView = r0.top >= 0 && r0.left >= 0 && r0.bottom <= window.innerHeight && r0.right <= window.innerWidth;
        if (!inView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        // scrollIntoView is synchronous, so measure immediately — no
        // requestAnimationFrame (which headless/background tabs throttle).
        measure();
        window.addEventListener('scroll', measure, true);
        window.addEventListener('resize', measure);
        holdTimer = window.setTimeout(() => { if (!cancelled) clear(); }, HOLD_MS);
        return;
      }
      // Not on screen. Poll only when asked (post-navigation); a hover peek
      // that finds nothing simply does nothing.
      if (poll && tries < POLL_MAX) {
        tries += 1;
        window.setTimeout(place, POLL_MS);
      } else if (!poll) {
        clear();
      }
    };

    place();
    return () => {
      cancelled = true;
      window.clearTimeout(holdTimer);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [target, token, poll, clear]);

  if (!rect) return null;

  const pad = 6;
  const capTop = rect.top - 30 > 8;
  // Pulse uses transform+opacity only (compositor-friendly — no per-frame
  // repaint), so the page stays idle and the ring stays cheap.
  return createPortal(
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 1200, pointerEvents: 'none', background: 'transparent' }}>
      <style>{`@keyframes pl-spot-pulse{0%{transform:scale(1);opacity:0.7}100%{transform:scale(1.18);opacity:0}}`}</style>
      <div
        style={{
          position: 'absolute',
          left: rect.left - pad,
          top: rect.top - pad,
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
          transition: 'left 0.18s, top 0.18s, width 0.18s, height 0.18s',
        }}
      >
        {/* steady ring */}
        <div style={{ position: 'absolute', inset: 0, border: '2px solid var(--accent)', borderRadius: 10, boxShadow: '0 0 0 4px rgba(212,237,31,0.22)' }} />
        {/* pulsing ring */}
        <div style={{ position: 'absolute', inset: 0, border: '2px solid var(--accent)', borderRadius: 10, animation: 'pl-spot-pulse 1.3s ease-out infinite' }} />
        {label && (
          <span
            className="pl-mono pl-caps"
            style={{
              position: 'absolute',
              left: '50%',
              [capTop ? 'bottom' : 'top']: '100%',
              transform: 'translateX(-50%)',
              [capTop ? 'marginBottom' : 'marginTop']: 8,
              whiteSpace: 'nowrap',
              fontSize: 10,
              letterSpacing: '0.06em',
              padding: '4px 8px',
              background: 'var(--accent)',
              color: 'var(--bg)',
              borderRadius: 4,
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>,
    document.body,
  );
}
