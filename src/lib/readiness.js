// Catalog Readiness — a deterministic, read-only "is this good enough to send to
// a customer?" gauge. Promotes the same signals proactive.js nudges once to a
// first-class, always-visible publishing-confidence score. 0 credits, no LLM.
//
// The scoring logic is the pure readinessFromState() in readinessCore.js (kept
// store-free so it unit-tests). computeReadiness() below just gathers the
// current store state and scores it.

import useTableStore from '../store/useTableStore';
import useCatalogPageStore from '../store/useCatalogPageStore';
import useProfileStore from '../store/useProfileStore';
import useImageStore from '../store/useImageStore';
import { readinessFromState, countImages } from './readinessCore';

export { readinessFromState, countImages } from './readinessCore';

/** computeReadiness() → { score, gaps, productCount }. Pure read of the stores. */
export function computeReadiness() {
  const { headers, rows } = useTableStore.getState();
  const profile = useProfileStore.getState();
  const { documentStyles } = useCatalogPageStore.getState();
  const { folders } = useImageStore.getState();
  return readinessFromState({
    headers,
    rows,
    brandName: profile.brandName,
    companyName: profile.companyName,
    documentStyles,
    imageCount: countImages(folders),
  });
}
