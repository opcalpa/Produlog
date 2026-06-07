// Cover/special-page divider as a SHARED object type (like Title / Eyebrow):
// one catalog-wide style with a per-instance "Just this" override, rather than
// a per-page setting. Resolution precedence, highest first:
//   1. per-instance override   (overrides[eid].overrides.{ruleColor,…}) — "Just this"
//   2. catalog-wide global      (documentStyles.divider{Color,Thickness,Length}) — "All dividers"
//   3. legacy per-page value    (page.ruleColor/ruleThickness/ruleWidth) — preserved, non-destructive
//   4. template fallback        (passed by the caller, which knows its on-dark / accent context)
//
// Caller supplies the fallback because each archetype derives the default
// colour from its own contrast context (white over a photo, accent over a
// solid panel, etc.).
export function resolveDividerStyle({ ds = {}, override = {}, page = {}, fallbackColor, fallbackThickness = 2, fallbackLength = 54 }) {
  const o = override || {};
  return {
    color: o.ruleColor ?? ds.dividerColor ?? page.ruleColor ?? fallbackColor,
    thickness: o.ruleThickness ?? ds.dividerThickness ?? page.ruleThickness ?? fallbackThickness,
    length: o.ruleWidth ?? ds.dividerLength ?? page.ruleWidth ?? fallbackLength,
  };
}
