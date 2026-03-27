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

  // Build SKU → image map
  const productImageMap = useMemo(() => {
    const map = {};
    for (const img of productImages) {
      const sku = img.tags?.productSku;
      if (sku && !map[sku]) {
        map[sku] = img.src;
      }
    }
    // Fallback: match by filename containing SKU
    if (Object.keys(map).length === 0) {
      for (const img of productImages) {
        const nameLower = img.name.toLowerCase().replace(/\.[^.]+$/, '');
        // Try to extract SKU-like patterns from filename
        for (const img2 of productImages) {
          if (img2.tags?.productSku) continue; // already handled
        }
      }
    }
    return map;
  }, [productImages]);

  // Build category → image map
  const categoryImageMap = useMemo(() => {
    const map = {};
    for (const img of categoryImages) {
      const cat = img.tags?.productCategory;
      if (cat && !map[cat]) {
        map[cat] = img.src;
      }
    }
    return map;
  }, [categoryImages]);

  return {
    getProductImage(sku) {
      if (!sku) return null;
      return productImageMap[sku] || null;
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
