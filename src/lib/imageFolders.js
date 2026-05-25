// Shared helper: find a top-level folder by exact name (case-insensitive)
// or create it. Used by both Library and Design entry points so a Pixabay
// pick from either surface lands in the same canonical folder, and a raw
// upload at root lands in a canonical "Uploads" folder.
//
// Optional `opts.types` is the folder.types array (e.g. ['catalog']) that
// CatalogAssetsPanel and ColumnFilter use to surface a folder in their
// respective panels. If the folder is freshly created, we pass types
// straight into addFolder. If the folder already exists but doesn't have
// the expected types yet, we backfill via setFolderTypes — that way a
// long-time user whose "Catalog Assets" folder predates the Pixabay/Asset
// rewrite still gets it surfaced in the panel after first reuse.
export function ensureFolder(folders, addFolder, name, opts = {}) {
  const wanted = (name || '').trim().toLowerCase();
  if (!wanted) throw new Error('ensureFolder: name is required');
  const existing = (folders || []).find((f) => (f.name || '').trim().toLowerCase() === wanted);
  const wantedTypes = opts.types || null;
  if (existing) {
    if (wantedTypes && wantedTypes.length && opts.setFolderTypes) {
      const have = Array.isArray(existing.types) ? existing.types : [];
      const missing = wantedTypes.filter((t) => !have.includes(t));
      if (missing.length) {
        opts.setFolderTypes(existing.id, [...have, ...missing]);
      }
    }
    return existing.id;
  }
  return addFolder(null, name, wantedTypes ? { types: wantedTypes } : undefined);
}
