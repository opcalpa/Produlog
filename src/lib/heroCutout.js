// Resolves the hero image src + cutout flag for premium (autoCutout)
// templates. Library cutouts win as-is. Otherwise, when the active template
// declares autoCutout, a transparent version is served from the render-time
// cache (useAutoCutoutStore) — requesting it on first sight (idempotent,
// store-guarded). Works for ANY source incl. data-column URLs.
export function resolveHeroCutout(heroSrc, ds, cutouts, request, libIsCutout) {
  if (!heroSrc) return { src: heroSrc, isCutout: !!libIsCutout };
  if (libIsCutout) return { src: heroSrc, isCutout: true };
  if (!ds?.autoCutout) return { src: heroSrc, isCutout: false };
  const cached = cutouts?.[heroSrc];
  if (cached) return { src: cached, isCutout: true };
  request?.(heroSrc);
  return { src: heroSrc, isCutout: false };
}
