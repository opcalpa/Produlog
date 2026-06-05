// Per-template image TREATMENT — the lever that makes any photo look
// intentional on a catalog page. A clashing or mediocre user photo is unified
// into the template palette so a cover / special page never depends on the
// photo being good. Shared by the Front, Back, Brand and Season pages so every
// surface of one template treats imagery the same way.
//
// Each entry is a CSS filter string. 'none' (an unknown / unset treatment)
// leaves the user's colours untouched.
export const COVER_TREATMENTS = {
  'warm-duotone': { filter: 'grayscale(1) sepia(0.55) saturate(1.3) brightness(1.04) contrast(1.02)' },
  'mono': { filter: 'grayscale(1) contrast(1.05)' },
  'noir-duotone': { filter: 'grayscale(1) brightness(0.82) contrast(1.12)' },
};

// The CSS filter for a documentStyles' coverImageTreatment, or undefined when
// none is set (keep the photo's real colours).
export function coverImageFilter(ds = {}) {
  return COVER_TREATMENTS[ds.coverImageTreatment]?.filter;
}
