// Autopopulation engine (Pillar C). The "Slides-easy, but smarter" goal:
// the user shouldn't hand-wire which image-library folders feed product
// and category images. Given the product table + the library, pick the
// folder set that maximises real coverage (tagged SKUs / categories),
// via greedy set-cover. Pure + deterministic — no aesthetic judgement
// (premium template visuals are explicitly NOT decided here; that needs
// the user's reference images per the design feedback).

function collect(folder, acc) {
  acc.push(folder);
  for (const c of folder.children || []) collect(c, acc);
  return acc;
}

function flattenFolders(folders) {
  const acc = [];
  for (const f of folders || []) collect(f, acc);
  return acc;
}

function folderSkuSet(folder) {
  const s = new Set();
  for (const img of folder.images || []) {
    if (img.deletedAt) continue;
    for (const sku of img.tags?.skus || []) s.add(String(sku).trim());
  }
  return s;
}

function folderCategorySet(folder) {
  const s = new Set();
  for (const img of folder.images || []) {
    if (img.deletedAt) continue;
    for (const cat of img.tags?.categories || []) s.add(String(cat).trim());
  }
  return s;
}

// Greedy set-cover: repeatedly take the folder that newly covers the most
// still-uncovered targets. Stops when no folder adds ≥1. Returns the
// chosen folder ids and the fraction of targets covered.
function pick(flatFolders, targets, setOf) {
  const want = new Set([...targets].map((t) => String(t).trim()).filter(Boolean));
  if (want.size === 0) return { ids: [], coverage: 0 };
  const remaining = new Set(want);
  const sets = flatFolders.map((f) => ({ id: f.id, set: setOf(f) }));
  const chosen = [];
  while (remaining.size > 0) {
    let best = null, bestGain = 0;
    for (const cand of sets) {
      if (chosen.includes(cand.id)) continue;
      let gain = 0;
      for (const v of cand.set) if (remaining.has(v)) gain++;
      if (gain > bestGain) { bestGain = gain; best = cand; }
    }
    if (!best || bestGain === 0) break;
    chosen.push(best.id);
    for (const v of best.set) remaining.delete(v);
  }
  return { ids: chosen, coverage: (want.size - remaining.size) / want.size };
}

// skus / categories: arrays of the values present in the product table.
// Returns folder-id arrays to assign to catalogProductImageType /
// catalogCategoryImageType, plus coverage for messaging.
export function autoPickImageFolders(folders, skus, categories) {
  const flat = flattenFolders(folders);
  const product = pick(flat, skus || [], folderSkuSet);
  const category = pick(flat, categories || [], folderCategorySet);
  return {
    productFolderIds: product.ids,
    categoryFolderIds: category.ids,
    productCoverage: product.coverage,
    categoryCoverage: category.coverage,
  };
}
