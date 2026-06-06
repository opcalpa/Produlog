// Lifestyle band (miljöbild-zon) — a per-data-page strip that dedicates one
// edge of the page to an environmental/lifestyle photo while the product
// layout (Cards / Table / Grid) flows in the remaining area.
//
// This is the single most recurring disposition across real printed catalogs:
// a full-bleed lifestyle photo paired with quiet product+spec content. We make
// it an OPT-IN documentStyles option so the default stays "super simple" and
// the band is an advanced alternative the user (or a template) can switch on.
//
// Flat documentStyles fields (match the existing cover* flat-key convention):
//   lifestyleEnabled : bool
//   lifestyleEdge    : 'left' | 'right' | 'top' | 'bottom'   (default 'right')
//   lifestyleSize    : number  fraction of the page reserved (0.18–0.5, def .34)
//   lifestyleSource  : 'auto' | 'custom'                      (default 'auto')
//   lifestyleImage   : url    (used when source === 'custom')
//   lifestyleScrim   : number 0–0.6 darkening (optional, default 0)
//
// Pagination integration is uniform: the band has the SAME size on every data
// page, so a vertical band just narrows the content width and a horizontal
// band reserves top/bottom height. Variable-per-page geometry would break the
// measurement-based paginators, so only the IMAGE varies per page, never the
// band's footprint.

const EDGES = ['left', 'right', 'top', 'bottom'];

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

/**
 * Resolve the active band config from documentStyles, or null when disabled.
 * `vertical` = the band sits on a left/right edge (reduces content width);
 * otherwise it's a top/bottom edge (reduces content height).
 */
export function lifestyleBandConfig(ds) {
  if (!ds || !ds.lifestyleEnabled) return null;
  const edge = EDGES.includes(ds.lifestyleEdge) ? ds.lifestyleEdge : 'right';
  const size = clamp(Number(ds.lifestyleSize ?? 0.34), 0.18, 0.5);
  return {
    edge,
    size,
    vertical: edge === 'left' || edge === 'right',
    source: ds.lifestyleSource === 'custom' ? 'custom' : 'auto',
    image: ds.lifestyleImage || null,
    scrim: clamp(Number(ds.lifestyleScrim ?? 0), 0, 0.6),
  };
}

/** Index of the primary category column (for the auto image source). */
export function categoryColumnIndex(headers) {
  if (!Array.isArray(headers)) return -1;
  return headers.findIndex(
    (h) => h && (h.type === 'category' || /category|kategori/i.test(h.name || '')),
  );
}

/**
 * The most frequent category value among a page's product rows — drives the
 * "auto" image so the band naturally changes as the catalog moves between
 * sections, while its footprint stays constant.
 */
export function dominantCategory(rows, catColIdx) {
  if (catColIdx < 0 || !Array.isArray(rows)) return '';
  const counts = new Map();
  for (const row of rows) {
    if (!row || row._groupHeader) continue;
    const v = (row.cells?.[catColIdx] ?? '').trim();
    if (!v) continue;
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  let best = '';
  let bestN = 0;
  for (const [v, n] of counts) {
    if (n > bestN) { best = v; bestN = n; }
  }
  return best;
}

/**
 * Resolve the lifestyle image src for one data page.
 *   custom  → the pinned URL.
 *   auto    → dominant category's 'lifestyle' role image, then its 'main',
 *             then a brand-level fallback (cover / brand-page background).
 * Returns null when nothing resolves — the caller then paints a tonal panel so
 * the band is never visibly broken (same image-robust principle as the covers).
 */
export function resolveLifestyleImage({ cfg, rows, headers, imageLookup, brandFallback }) {
  if (!cfg) return null;
  if (cfg.source === 'custom') return cfg.image || brandFallback || null;
  const catIdx = categoryColumnIndex(headers);
  const cat = dominantCategory(rows, catIdx);
  if (cat && imageLookup) {
    const byRole =
      imageLookup.getCategoryImage(cat, 'lifestyle') ||
      imageLookup.getCategoryImage(cat, 'main');
    if (byRole) return byRole;
  }
  return brandFallback || null;
}

/** Tonal fill used when no lifestyle image resolves — keeps the band premium. */
export function lifestylePanelBg(ds) {
  return ds?.productImageBg || ds?.borderColor || '#e7e2da';
}
