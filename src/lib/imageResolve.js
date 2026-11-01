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

// All images backing an image-library column: the whole library when folderId
// Every image a consumer may show, pick or count: trashed ones (deletedAt) are
// left out, so a binned image can never become a hero, appear in a picker or
// count as coverage. Only the Trash view reads the raw tree. Decorates each
// image with _folderId and _folderPath ("Parent / Child") for the pickers.
export function liveImagesOf(folders, parentPath = '') {
  const out = [];
  for (const f of folders || []) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    for (const img of f.images || []) {
      if (!img.deletedAt) out.push({ ...img, _folderId: f.id, _folderPath: path });
    }
    if (f.children?.length) out.push(...liveImagesOf(f.children, path));
  }
  return out;
}

// is empty or the '__all__' sentinel, otherwise the named folder plus its
// descendants. Mirrors the per-column scoping used by the data table.
export function collectFolderImages(folders, folderId) {
  const out = [];
  function walk(list) {
    for (const f of list || []) {
      for (const img of f.images || []) if (!img.deletedAt) out.push(img);
      if (f.children?.length) walk(f.children);
    }
  }
  if (!folderId || folderId === '__all__') {
    walk(folders);
    return out;
  }
  function find(list) {
    for (const f of list || []) {
      if (f.id === folderId) return f;
      const hit = find(f.children);
      if (hit) return hit;
    }
    return null;
  }
  const folder = find(folders);
  if (!folder) return [];
  walk([folder]);
  return out;
}

// Resolve the displayed hero image AND the role-exact candidate list for a
// (kind, value, role) lookup against the library, with the same fallback
// cascade the data-table cell uses: exact role match (→ candidates drive the
// hero picker), then any-role exact tag match, then fuzzy filename match.
// `candidates` is only populated on the primary role-exact path, since that is
// what the "+N" hero picker operates on. Returns { image, candidates }.
export function resolveHeroImage(folders, { matchValue, folderId, matchField = 'sku', roleFilter, selections }) {
  if (!matchValue) return { image: null, candidates: [] };
  const allImages = collectFolderImages(folders, folderId);

  // Primary: exact tag matches for this value + role.
  const cands = candidatesFor(allImages, matchField, matchValue, roleFilter);
  if (cands.length) {
    return { image: pickHero(cands, selections, matchField, matchValue, roleFilter), candidates: cands };
  }

  // Fallback: exact tag match ignoring role.
  const field = matchField === 'category' ? 'categories' : 'skus';
  for (const img of allImages) {
    if ((img.tags?.[field] || []).includes(matchValue)) return { image: img, candidates: [] };
  }

  // Last resort: fuzzy filename match.
  const valueLower = String(matchValue).toLowerCase();
  for (const img of allImages) {
    const nameLower = (img.name || '').toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]/g, ' ');
    if (nameLower.includes(valueLower) || valueLower.includes(nameLower)) return { image: img, candidates: [] };
  }

  return { image: null, candidates: [] };
}
