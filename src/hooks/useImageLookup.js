import { useMemo } from 'react';
import useImageStore from '../store/useImageStore';

/**
 * Builds lookup maps from the image library for fast SKU→image and category→image access.
 * productImageType and categoryImageType are FOLDER IDs.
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

export default function useImageLookup(productImageType, categoryImageType) {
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

  // Build SKU → image map (multi-SKU aware, prefer 'main' role).
  const productImageMap = useMemo(() => {
    const map = {};
    // First pass: only 'main' role images
    for (const img of productImages) {
      const skus = img.tags?.skus || [];
      if (!(img.tags?.roles || []).includes('main')) continue;
      for (const sku of skus) {
        if (!map[sku]) map[sku] = img.src;
      }
    }
    // Second pass: any role
    for (const img of productImages) {
      const skus = img.tags?.skus || [];
      for (const sku of skus) {
        if (!map[sku]) map[sku] = img.src;
      }
    }
    return map;
  }, [productImages]);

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
