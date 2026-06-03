// Shared hero-image resolution for SKU/category × role lookups.
//
// One image can be tagged with several SKUs (so it shows on several product
// rows) and several images can match the same SKU + role. When more than one
// matches, *which* one is the hero must be deterministic AND user-overridable —
// folder-walk order is neither. So both the data-table cell and the catalog
// renderer resolve through here: an explicit per-(kind,value,role) selection
// wins; otherwise the most-recently-added candidate does (predictable, and the
// freshest upload usually is the intended one).

// Selection-map key. Mirrors useImageStore.setImageSelection.
export function selKey(kind, value, role) {
  return `${kind}|${value}|${role || ''}`;
}

// Every library image whose tags link it to `value` for the given kind
// ('sku' | 'category'), optionally narrowed to a role.
export function candidatesFor(images, kind, value, role) {
  if (!value) return [];
  const field = kind === 'category' ? 'categories' : 'skus';
  return (images || []).filter((img) => {
    const linked = img.tags?.[field] || [];
    if (!linked.includes(value)) return false;
    if (role && !(img.tags?.roles || []).includes(role)) return false;
    return true;
  });
}

// Pick the hero among candidates: an explicit selection wins (if it still
// matches), else the most-recently-added image. Returns null for none.
export function pickHero(candidates, selections, kind, value, role) {
  if (!candidates || candidates.length === 0) return null;
  const sel = selections?.[selKey(kind, value, role)];
  if (sel) {
    const chosen = candidates.find((c) => c.id === sel);
    if (chosen) return chosen;
  }
  return candidates.reduce(
    (best, c) => ((c.createdAt || 0) > (best.createdAt || 0) ? c : best),
    candidates[0],
  );
}
