import { useState } from 'react';
import useImageStore from '../store/useImageStore';
import { studioBackdrop } from '../lib/enhanceImage';

// Shared studio-enhance behaviour for EVERY door (library right-click menu,
// catalog Assets panel, catalog image inspector). One implementation — refine
// it here (better backdrops, relight, upscale…) and every door improves at
// once. This is the "one module, many doors" guarantee from the AI Image
// Studio note; no door should ever copy this logic.
//
// Returns:
//   pct     — null (idle) | 0..100 (running), for a progress affordance
//   enhance(image, opts) — Promise<boolean> (true on success). Enhances from the
//                          true original so we never stack backdrops. Errors are
//                          logged + surfaced via the boolean (door decides UX).
//   revert(image)        — restore the pre-enhance original.
export function useStudioEnhance() {
  const [pct, setPct] = useState(null);
  const applyEnhancement = useImageStore((s) => s.applyEnhancement);
  const revertEnhancement = useImageStore((s) => s.revertEnhancement);

  async function enhance(image, opts = {}) {
    if (!image?.id || pct !== null) return false;
    setPct(0);
    try {
      const source = image.originalSrc || image.src;
      const dataUrl = await studioBackdrop(
        source,
        { backdrop: 'white', aspect: 'square', ...opts },
        (p) => setPct(Math.round(p * 100)),
      );
      applyEnhancement(image.id, dataUrl, { type: 'studio-backdrop', backdrop: opts.backdrop || 'white' });
      setPct(null);
      return true;
    } catch (err) {
      console.error('[studio] backdrop failed:', err?.message || err, err);
      setPct(null);
      return false;
    }
  }

  function revert(image) {
    if (image?.id) revertEnhancement(image.id);
  }

  return { pct, enhance, revert };
}
