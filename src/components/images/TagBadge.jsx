import { IMAGE_TYPES, IMAGE_ROLES, getRoleInfo } from '../../utils/imageAnalyzer';
import { FOLDER_TYPES } from '../../store/useImageStore';

// Merge both type systems for badge rendering
const ALL_TYPES = { ...IMAGE_TYPES, ...Object.fromEntries(
  Object.entries(FOLDER_TYPES).map(([k, v]) => [k, { label: v.label, color: v.color }])
)};

export default function TagBadge({ type, size = 'sm' }) {
  const config = ALL_TYPES[type] || ALL_TYPES.uncategorized || { label: type, color: 'bg-gray-100 text-gray-600' };
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-md font-medium ${config.color} ${sizeClass}`}>
      {config.label}
    </span>
  );
}

export function SkuBadge({ sku, size = 'sm' }) {
  if (!sku) return null;
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-md font-mono bg-indigo-50 text-indigo-600 ${sizeClass}`}>
      SKU: {sku}
    </span>
  );
}

export function CategoryBadge({ category, size = 'sm' }) {
  if (!category) return null;
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-md bg-amber-50 text-amber-700 ${sizeClass}`}>
      {category}
    </span>
  );
}

export function RoleBadge({ role, size = 'sm' }) {
  if (!role || role === 'other') return null;
  const config = getRoleInfo(role);
  if (!config) return null;
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-md font-medium ${config.color} ${sizeClass}`}>
      {config.label}
    </span>
  );
}
