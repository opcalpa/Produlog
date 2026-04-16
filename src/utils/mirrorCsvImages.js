// After a CSV import, walk the imported rows and mirror any image URL
// cells into the Image Library as URL-reference entries (no file copy,
// no storage cost). This lets the user organize and reuse CSV-sourced
// images in the folder system alongside uploaded assets.
//
// Entries are tagged with the matching row's SKU (if any) + the column's
// imageRole, so the catalog renderer can reuse them via the existing
// tag-based lookup.

import useImageStore from '../store/useImageStore';

const URL_RE = /^https?:\/\/\S+$/i;

function findSkuColIndex(headers) {
  for (let i = 0; i < headers.length; i++) {
    if (/\bsku|artnr|art\.?\s*nr|article/i.test(headers[i].name || '')) return i;
  }
  return -1;
}

function findCategoryColIndex(headers) {
  // First category-typed column; fall back to name regex.
  for (let i = 0; i < headers.length; i++) {
    if (headers[i].type === 'category') return i;
  }
  for (let i = 0; i < headers.length; i++) {
    if (/\bkategori|category\b/i.test(headers[i].name || '')) return i;
  }
  return -1;
}

function fileNameFromUrl(url) {
  try {
    const last = url.split('?')[0].split('#')[0].split('/').pop();
    return last || 'image';
  } catch {
    return 'image';
  }
}

// Find or create a top-level folder with the given name, returning its id.
function ensureFolder(name) {
  const store = useImageStore.getState();
  const existing = store.folders.find((f) => f.name === name);
  if (existing) return existing.id;
  // addFolder(parentId=null, name) creates at root.
  const beforeIds = new Set(store.folders.map((f) => f.id));
  store.addFolder(null, name);
  const after = useImageStore.getState().folders;
  const created = after.find((f) => !beforeIds.has(f.id));
  return created?.id || after[after.length - 1]?.id || null;
}

function ensureSubfolder(parentId, name) {
  const store = useImageStore.getState();
  function findIn(list) {
    for (const f of list) {
      if (f.id === parentId) return f;
      if (f.children?.length) {
        const x = findIn(f.children);
        if (x) return x;
      }
    }
    return null;
  }
  const parent = findIn(store.folders);
  const existing = parent?.children?.find((c) => c.name === name);
  if (existing) return existing.id;
  const beforeIds = new Set((parent?.children || []).map((c) => c.id));
  store.addFolder(parentId, name);
  const after = useImageStore.getState().folders;
  const refreshedParent = (function walk(list) {
    for (const f of list) {
      if (f.id === parentId) return f;
      if (f.children?.length) {
        const x = walk(f.children);
        if (x) return x;
      }
    }
    return null;
  })(after);
  const created = refreshedParent?.children?.find((c) => !beforeIds.has(c.id));
  return created?.id || null;
}

/**
 * Mirror all image URL cells from a CSV import into the Image Library.
 * Returns the number of entries created.
 */
export function mirrorCsvImagesToLibrary(headers, rows, options = {}) {
  const rootName = options.rootFolderName || 'CSV Import';

  const imageCols = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) => header.type === 'image-library');

  if (imageCols.length === 0) return 0;

  const skuIdx = findSkuColIndex(headers);
  const catIdx = findCategoryColIndex(headers);

  const rootId = ensureFolder(rootName);
  if (!rootId) return 0;

  let created = 0;
  const store = useImageStore.getState();

  for (const { header, index } of imageCols) {
    const folderId = ensureSubfolder(rootId, header.name || `Column ${index + 1}`);
    if (!folderId) continue;

    const role = header.imageRole || 'main';

    for (const row of rows) {
      const cell = (row.cells?.[index] ?? '').toString().trim();
      if (!cell || !URL_RE.test(cell)) continue;

      const sku = skuIdx >= 0 ? (row.cells?.[skuIdx] ?? '').toString().trim() : '';
      const category = catIdx >= 0 ? (row.cells?.[catIdx] ?? '').toString().trim() : '';

      store.addImage(folderId, {
        name: fileNameFromUrl(cell),
        src: cell,
        source: 'url',
        tags: {
          roles: [role],
          skus: sku ? [sku] : [],
          categories: category ? [category] : [],
          tags: [],
          autoTagged: true,
        },
      });
      created++;
    }
  }

  return created;
}
