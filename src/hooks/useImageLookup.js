import { useMemo } from 'react';
import useImageStore from '../store/useImageStore';

/**
 * Builds lookup maps from the image library for fast SKU→image and category→image access.
 * productImageType and categoryImageType are FOLDER IDs.
 *
 * selectedRole (optional): when set, the SKU→image map prefers images tagged
 * with that role (e.g. 'packshot', 'lifestyle') and only falls back to "any
 * role" if none match. Default 'main' preserves prior behaviour. Pass '' or
 * null for pure "first match wins" (no role preference).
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

export default function useImageLookup(productImageType, categoryImageType, selectedRole = 'main') {
  const folders = useImageStore((s) => s.folders);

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

  // Collect images from ALL selected category folders (and their children)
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

  // Build SKU → image map (multi-SKU aware). When selectedRole is set, do a
  // first pass picking only images tagged with that role, then a second pass
  // filling any SKU that didn't match with any-role images. Pass '' for
  // "first match wins" (skip the role-pass entirely).
  const productImageMap = useMemo(() => {
    const map = {};
    if (selectedRole) {
      for (const img of productImages) {
        const skus = img.tags?.skus || [];
        if (!(img.tags?.roles || []).includes(selectedRole)) continue;
        for (const sku of skus) {
          if (!map[sku]) map[sku] = img.src;
        }
      }
    }
    // Fallback pass: any role
    for (const img of productImages) {
      const skus = img.tags?.skus || [];
      for (const sku of skus) {
        if (!map[sku]) map[sku] = img.src;
      }
    }
    return map;
  }, [productImages, selectedRole]);

  // Build category → image map (multi-category aware).
  const categoryImageMap = useMemo(() => {
    const map = {};
    for (const img of categoryImages) {
      const cats = img.tags?.categories || [];
      for (const cat of cats) {
        if (!map[cat]) map[cat] = img.src;
      }
    }
    return map;
  }, [categoryImages]);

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

  return {
    getProductImage(sku) {
      if (!sku) return null;
      return productImageMap[sku] || null;
    },
    isCutout(src) {
      return !!src && cutoutSrcs.has(src);
    },
    getCategoryImage(categoryName) {
      if (!categoryName) return null;
      return categoryImageMap[categoryName] || null;
    },
    productImageMap,
    categoryImageMap,
    hasProductImages: Object.keys(productImageMap).length > 0,
    hasCategoryImages: Object.keys(categoryImageMap).length > 0,
  };
}
