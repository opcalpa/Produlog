import { useEffect, useRef } from 'react';
import useAutoCutoutStore from '../store/useAutoCutoutStore';

// Thin progress/control facade over the render-time cutout cache. The actual
// work is request-driven from the preview cards (each hero requests its own
// cutout); this surfaces aggregate progress + the Premium-preview state for
// the editor banner, and resets counters when the toggle is turned off.
export default function useAutoCutout(enabled) {
  const total = useAutoCutoutStore((s) => s.total);
  const done = useAutoCutoutStore((s) => s.done);
  const failed = useAutoCutoutStore((s) => s.failed);
  const gated = useAutoCutoutStore((s) => s.gated);
  const isPremium = useAutoCutoutStore((s) => s.isPremium);
  const previewLimit = useAutoCutoutStore((s) => s.previewLimit);
  const cancelAll = useAutoCutoutStore((s) => s.cancelAll);
  const resetProgress = useAutoCutoutStore((s) => s.resetProgress);
  const clearTimer = useRef(null);

  useEffect(() => {
    if (!enabled) {
      resetProgress();
      return;
    }
  }, [enabled, resetProgress]);

  const finished = total > 0 && done >= total;
  useEffect(() => {
    // Premium users get auto-dismiss on completion. Non-Premium users keep
    // the upgrade CTA visible so the gating is visible, not hidden.
    if (finished && isPremium && gated === 0) {
      clearTimer.current = setTimeout(() => resetProgress(), 2600);
      return () => clearTimeout(clearTimer.current);
    }
  }, [finished, isPremium, gated, resetProgress]);

  const visible = total > 0 || gated > 0;
  const progress = visible
    ? { total, done, failed, finished, gated, isPremium, previewLimit }
    : null;
  return { progress, cancel: cancelAll };
}
