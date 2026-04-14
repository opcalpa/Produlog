import { IMAGE_TYPES, resolveRole } from '../../utils/imageAnalyzer';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';

export default function TagBadge({ type, size = 'sm' }) {
  const config = IMAGE_TYPES[type] || IMAGE_TYPES.uncategorized || { label: type, color: 'bg-gray-100 text-gray-600' };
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
    <span className={`inline-flex items-center rounded-md font-mono bg-gray-50 text-gray-900 ${sizeClass}`}>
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

export function TagChip({ tag, size = 'sm' }) {
  if (!tag) return null;
  const sizeClass = size === 'xs'
    ? 'text-2xs px-1.5 py-0.5'
    : 'text-xs px-2 py-0.5';

  return (
    <span className={`inline-flex items-center rounded-md bg-slate-50 text-slate-600 ${sizeClass}`}>
      #{tag}
    </span>
  );
}

export function RoleBadge({ role, size = 'sm' }) {
  const t = useT();
  const customRoles = useImageStore((s) => s.customRoles);
  if (!role || role === 'other') return null;
  const config = resolveRole(role, customRoles, t);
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
