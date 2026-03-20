import { useMemo } from 'react';
import useImageStore from '../store/useImageStore';

/**
 * Builds lookup maps from the image library for fast SKU→image and category→image access.
 * Returns functions to get the best matching image for a product or category.
 */
export default function useImageLookup(productImageType, categoryImageType) {
  const folders = useImageStore((s) => s.folders);

  // Collect all images with their tags
  const allImages = useMemo(() => {
    const result = [];
    function collect(flds) {
      for (const f of flds) {
        for (const img of f.images) {
          result.push(img);
        }
        if (f.children.length > 0) collect(f.children);
      }
    }
    collect(folders);
    return result;
  }, [folders]);

  // Build SKU → image map for the selected product image type
  const productImageMap = useMemo(() => {
    if (!productImageType) return {};
    const map = {};
    for (const img of allImages) {
      const tags = img.tags;
      if (!tags?.productSku) continue;
      if (tags.type === productImageType) {
        // First match wins (could improve with priority/recency)
        if (!map[tags.productSku]) {
          map[tags.productSku] = img.src;
        }
      }
    }
    return map;
  }, [allImages, productImageType]);

  // Build category → image map for the selected category image type
  const categoryImageMap = useMemo(() => {
    if (!categoryImageType) return {};
    const map = {};
    for (const img of allImages) {
      const tags = img.tags;
      if (!tags?.productCategory) continue;
      if (tags.type === categoryImageType) {
        if (!map[tags.productCategory]) {
          map[tags.productCategory] = img.src;
        }
      }
    }
    return map;
  }, [allImages, categoryImageType]);

  return {
    // Get product image by SKU
    getProductImage(sku) {
      if (!sku || !productImageType) return null;
      return productImageMap[sku] || null;
    },
    // Get category image by category name
    getCategoryImage(categoryName) {
      if (!categoryName || !categoryImageType) return null;
      return categoryImageMap[categoryName] || null;
    },
    productImageMap,
    categoryImageMap,
    hasProductImages: Object.keys(productImageMap).length > 0,
    hasCategoryImages: Object.keys(categoryImageMap).length > 0,
  };
}
