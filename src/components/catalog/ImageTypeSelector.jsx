import useImageStore from '../../store/useImageStore';
import { IMAGE_TYPES } from '../../utils/imageAnalyzer';

const NONE_VALUE = '__none__';

export default function ImageTypeSelector({
  productImageType,
  categoryImageType,
  onProductImageTypeChange,
  onCategoryImageTypeChange,
}) {
  const folders = useImageStore((s) => s.folders);

  // Count images per type across the entire library
  const typeCounts = {};
  function countByType(flds) {
    for (const f of flds) {
      for (const img of f.images) {
        const t = img.tags?.type || 'uncategorized';
        typeCounts[t] = (typeCounts[t] || 0) + 1;
      }
      if (f.children.length > 0) countByType(f.children);
    }
  }
  countByType(folders);

  // Count images with product SKU links
  let linkedCount = 0;
  function countLinked(flds) {
    for (const f of flds) {
      for (const img of f.images) {
        if (img.tags?.productSku) linkedCount++;
      }
      if (f.children.length > 0) countLinked(f.children);
    }
  }
  countLinked(folders);

  const totalImages = Object.values(typeCounts).reduce((a, b) => a + b, 0);
  const availableTypes = Object.entries(IMAGE_TYPES).filter(
    ([key]) => typeCounts[key] > 0
  );

  return (
    <div className="space-y-3">
      {totalImages === 0 ? (
        <p className="text-xs text-gray-400 italic">
          Inga bilder i biblioteket. Gå till Images-fliken för att lägga till bilder.
        </p>
      ) : (
        <>
          <div className="text-xs text-gray-500 mb-2">
            {totalImages} bilder totalt · {linkedCount} kopplade till produkter
          </div>

          {/* Primary product image type */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">
              Produktbild
            </label>
            <select
              value={productImageType || NONE_VALUE}
              onChange={(e) => onProductImageTypeChange(
                e.target.value === NONE_VALUE ? null : e.target.value
              )}
              className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
            >
              <option value={NONE_VALUE}>Ingen produktbild</option>
              {availableTypes.map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label} ({typeCounts[key]} bilder)
                </option>
              ))}
            </select>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Visas per produkt baserat på SKU-koppling
            </p>
          </div>

          {/* Category header image type */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">
              Kategoribild
            </label>
            <select
              value={categoryImageType || NONE_VALUE}
              onChange={(e) => onCategoryImageTypeChange(
                e.target.value === NONE_VALUE ? null : e.target.value
              )}
              className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
            >
              <option value={NONE_VALUE}>Ingen kategoribild</option>
              {availableTypes.map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label} ({typeCounts[key]} bilder)
                </option>
              ))}
            </select>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Visas som header per kategorigrupp
            </p>
          </div>

          {/* Summary of available types */}
          <div className="pt-2 border-t border-gray-100">
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1.5">Tillgängliga bildtyper</p>
            <div className="flex flex-wrap gap-1">
              {availableTypes.map(([key, { label, color }]) => (
                <span
                  key={key}
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${color}`}
                >
                  {label}: {typeCounts[key]}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
