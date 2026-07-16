import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useImageStore from '../store/useImageStore';
import { studioBackdrop } from '../lib/enhanceImage';
import { hasStudioRunsLeft, recordStudioRuns, studioRunsLeft } from '../lib/studioQuota';

// Shared studio-enhance behaviour for EVERY door (library right-click menu,
// catalog Assets panel, catalog image inspector). One implementation — refine
// it here (better backdrops, relight, upscale…) and every door improves at
// once. This is the "one module, many doors" guarantee from the AI Image
// Studio note; no door should ever copy this logic.
//
// Returns:
//   pct       — null (idle) | 0..100 (running), for a progress affordance
//   runsLeft  — free studio runs remaining (Infinity for premium)
//   enhance(image, opts) — Promise<'ok'|'quota'|'error'>. Enhances from the true
//                          original so we never stack backdrops. When the free
//                          taste is spent it routes to /pricing and returns
//                          'quota' (no run consumed). Errors are logged.
//   revert(image)        — restore the pre-enhance original.
export function useStudioEnhance() {
  const [pct, setPct] = useState(null);
  const navigate = useNavigate();
  const applyEnhancement = useImageStore((s) => s.applyEnhancement);
  const revertEnhancement = useImageStore((s) => s.revertEnhancement);

  async function enhance(image, opts = {}) {
    if (!image?.id || pct !== null) return 'error';
    // Free-taste gate: first few runs free, then the upgrade nudge (captures
    // willingness-to-pay on /pricing during beta rather than a hard paywall).
    if (!hasStudioRunsLeft()) {
      navigate('/pricing');
      return 'quota';
    }
    setPct(0);
    try {
      const source = image.originalSrc || image.src;
      const dataUrl = await studioBackdrop(
        source,
        { backdrop: 'white', aspect: 'square', ...opts },
        (p) => setPct(Math.round(p * 100)),
      );
      applyEnhancement(image.id, dataUrl, { type: 'studio-backdrop', backdrop: opts.backdrop || 'white' });
      recordStudioRuns(1);
      setPct(null);
      return 'ok';
    } catch (err) {
      console.error('[studio] backdrop failed:', err?.message || err, err);
      setPct(null);
      return 'error';
    }
  }

  function revert(image) {
    if (image?.id) revertEnhancement(image.id);
  }

  return { pct, runsLeft: studioRunsLeft(), enhance, revert };
}
