// Bildbibliotekets mappar och bilder, platta (utbrutet ur DataTable 2026-11-16
// så att Kaisa kan räkna samma luckor som tabellen, kort `tbl-one-help-slot-kaisa`).

export function collectAllFolders(folders) {
  let result = [];
  for (const f of folders) {
    result.push(f);
    if (f.children.length > 0) result = result.concat(collectAllFolders(f.children));
  }
  return result;
}

// Images backing an image-library column: the whole library for '__all__',
// otherwise the column's folder plus its descendants. Used by the
// "only rows missing image" filter to test per-row coverage.
export function imagesForColumn(folders, header) {
  if (!header || !header.imageType || header.imageType === '__all__') return collectAllImagesFlat(folders);
  const folder = collectAllFolders(folders).find((f) => f.id === header.imageType);
  if (!folder) return [];
  const subs = [folder, ...collectAllFolders(folder.children || [])];
  return subs.flatMap((f) => (f.images || []).filter((img) => !img.deletedAt));
}

export function collectAllImagesFlat(folders) {
  const out = [];
  function walk(list) {
    for (const f of list) {
      for (const img of f.images) if (!img.deletedAt) out.push(img);
      if (f.children?.length) walk(f.children);
    }
  }
  walk(folders);
  return out;
}

