import { IMAGE_TYPES } from '../../utils/imageAnalyzer';

export default function TagBadge({ type, size = 'sm' }) {
  const config = IMAGE_TYPES[type] || IMAGE_TYPES.uncategorized;
  const sizeClass = size === 'xs'
    ? 'text-[10px] px-1.5 py-0'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${config.color} ${sizeClass}`}>
      {config.label}
    </span>
  );
}

export function SkuBadge({ sku, size = 'sm' }) {
  if (!sku) return null;
  const sizeClass = size === 'xs'
    ? 'text-[10px] px-1.5 py-0'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-full font-mono bg-indigo-50 text-indigo-600 ${sizeClass}`}>
      SKU: {sku}
    </span>
  );
}

export function CategoryBadge({ category, size = 'sm' }) {
  if (!category) return null;
  const sizeClass = size === 'xs'
    ? 'text-[10px] px-1.5 py-0'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-full bg-amber-50 text-amber-700 ${sizeClass}`}>
      {category}
    </span>
  );
}
