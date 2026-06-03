import { useMemo } from 'react';
import useImageStore from '../store/useImageStore';
import { pickHero } from '../lib/imageResolve';

/**
 * Builds role-aware lookup maps from the image library for fast SKU→image and
 * category→image access. productImageType and categoryImageType are FOLDER IDs.
 *
 * Returned API:
 *   - availableRoles: string[]      // unique roles present across selected product folders
 *   - getProductImage(sku, role?)   // role-aware SKU→src lookup; falls back to any-role
 *   - getCategoryImage(cat, role?)  // role-aware category→src lookup
 *   - isCutout(src)                 // true if src belongs to a cutout (alpha-PNG) image
 *   - hasProductImages, hasCategoryImages
 *
 * Backwards-compat: arity-1 getProductImage(sku) / getCategoryImage(cat) default
 * to role 'main' to preserve prior behaviour.
 *
 * `defaultRole` (optional) controls the implicit role used when callers ask
 * via the arity-1 form. Default 'main'.
 */

function collectFromFolder(folder) {
  let result = [...folder.images.map((img) => ({ ...img, _folderId: folder.id }))];
  for (const child of folder.children) {
    result = result.concat(collectFromFolder(child));
  }
  return result;
}

function findFolder(folders, id) {
  for (const f of folders) {
    if (f.id === id) return f;
    if (f.children.length > 0) {
      const found = findFolder(f.children, id);
      if (found) return found;
    }
  }
  return null;
}

function normalizeToArray(val) {
  if (Array.isArray(val)) return val;
  if (val) return [val];
  return [];
}

// Sentinel key for the "any-role" fallback bucket. Picked to avoid collision
// with any plausible user-supplied role string. Lookup tries the specific
// role first, then this bucket.
const ANY_ROLE = '__any__';

/**
 * Bucket images into a Map<role, Map<key, src>>:
 *   - per real role tag present on the image
 *   - additionally into ANY_ROLE so role-less lookups still resolve
 * `keyOf` extracts the array of keys (skus or categories) the image is linked to.
 *
 * When several images share a (role, key) the winner is resolved through the
 * shared pickHero(): an explicit per-(kind,value,role) selection wins, else the
 * most-recently-added image. This is the SAME resolution the table cell uses,
 * so what the user pins in the data table is exactly what the catalog renders.
 */
function buildRoleMaps(images, keyOf, kind, selections) {
  // First gather candidate image lists per (role, key)…
  const candByRole = new Map();
  candByRole.set(ANY_ROLE, new Map());
  const add = (role, key, img) => {
    if (!candByRole.has(role)) candByRole.set(role, new Map());
    const m = candByRole.get(role);
    if (!m.has(key)) m.set(key, []);
    m.get(key).push(img);
  };
  for (const img of images) {
    const keys = keyOf(img) || [];
    if (keys.length === 0) continue;
    const roles = img.tags?.roles || [];
    const buckets = roles.length > 0 ? roles : [ANY_ROLE];
    for (const role of buckets) for (const key of keys) add(role, key, img);
    for (const key of keys) add(ANY_ROLE, key, img);
  }
  // …then resolve each to a single src via the shared hero picker.
  const byRole = new Map();
  for (const [role, m] of candByRole) {
    const out = new Map();
    const roleArg = role === ANY_ROLE ? '' : role;
    for (const [key, cands] of m) {
      const hero = pickHero(cands, selections, kind, key, roleArg);
      if (hero) out.set(key, hero.src);
    }
    byRole.set(role, out);
  }
  return byRole;
}

export default function useImageLookup(
  productImageType,
  categoryImageType,
  defaultRole = 'main',
) {
  const folders = useImageStore((s) => s.folders);
  const imageSelections = useImageStore((s) => s.imageSelections);

  // Collect images from ALL selected product folders (and their children)
  const productImages = useMemo(() => {
    const ids = normalizeToArray(productImageType);
    if (ids.length === 0) return [];
    const images = [];
    for (const id of ids) {
      const folder = findFolder(folders, id);
      if (folder) images.push(...collectFromFolder(folder));
    }
    return images;
  }, [folders, productImageType]);

  const categoryImages = useMemo(() => {
    const ids = normalizeToArray(categoryImageType);
    if (ids.length === 0) return [];
    const images = [];
    for (const id of ids) {
      const folder = findFolder(folders, id);
      if (folder) images.push(...collectFromFolder(folder));
    }
    return images;
  }, [folders, categoryImageType]);

  // Role-bucketed maps. The ANY_ROLE bucket is the universal fallback for the
  // legacy "first match wins" behaviour and for SKUs whose only matching image
  // has no role tag.
  const productByRole = useMemo(
    () => buildRoleMaps(productImages, (img) => img.tags?.skus, 'sku', imageSelections),
    [productImages, imageSelections],
  );

  const categoryByRole = useMemo(
    () => buildRoleMaps(categoryImages, (img) => img.tags?.categories, 'category', imageSelections),
    [categoryImages, imageSelections],
  );

  // Distinct real roles present across the selected product folders. Drives
  // ColumnFilter's per-role checkbox list (P1a pipeline change). Sorted so
  // 'main' floats to the front when present, otherwise alphabetical for
  // stable UI ordering.
  const availableRoles = useMemo(() => {
    const set = new Set();
    for (const img of productImages) {
      for (const role of img.tags?.roles || []) {
        if (role) set.add(role);
      }
    }
    const arr = [...set];
    arr.sort((a, b) => {
      if (a === 'main') return -1;
      if (b === 'main') return 1;
      return a.localeCompare(b);
    });
    return arr;
  }, [productImages]);

  // Set of srcs belonging to cutout (alpha-PNG) images, across product AND
  // category folders. Lets the render layer engage transparent treatment
  // only for real cutouts without changing the src-string map contract.
  const cutoutSrcs = useMemo(() => {
    const set = new Set();
    for (const img of [...productImages, ...categoryImages]) {
      if (img.cutout && img.src) set.add(img.src);
    }
    return set;
  }, [productImages, categoryImages]);

  // Generic role-aware lookup with fallback. Tries the requested role first,
  // then ANY_ROLE. Passing '' / null skips the role-specific pass entirely
  // (= "any role wins"), preserving the legacy "first match" contract.
  function lookup(map, key, role) {
    if (!key) return null;
    if (role) {
      const m = map.get(role);
      const hit = m?.get(key);
      if (hit) return hit;
    }
    const anyHit = map.get(ANY_ROLE)?.get(key);
    return anyHit || null;
  }

  const hasProductImages = productByRole.get(ANY_ROLE)?.size > 0;
  const hasCategoryImages = categoryByRole.get(ANY_ROLE)?.size > 0;

  return {
    /**
     * @param {string} sku
     * @param {string} [role] — role tag to prefer (e.g. 'main', 'packshot'). Defaults to defaultRole.
     */
    getProductImage(sku, role = defaultRole) {
      return lookup(productByRole, sku, role);
    },
    /**
     * @param {string} categoryName
     * @param {string} [role] — role tag to prefer. Defaults to defaultRole.
     */
    getCategoryImage(categoryName, role = defaultRole) {
      return lookup(categoryByRole, categoryName, role);
    },
    isCutout(src) {
      return !!src && cutoutSrcs.has(src);
    },
    availableRoles,
    hasProductImages,
    hasCategoryImages,
    // Legacy aliases (deprecated) — kept until callers migrate to availableRoles
    // and role-aware get*Image. productImageMap mirrors the ANY_ROLE bucket
    // for diagnostic UIs that read map sizes.
    productImageMap: Object.fromEntries(productByRole.get(ANY_ROLE) || []),
    categoryImageMap: Object.fromEntries(categoryByRole.get(ANY_ROLE) || []),
  };
}
