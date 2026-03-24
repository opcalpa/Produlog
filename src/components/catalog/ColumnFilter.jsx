import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

export default function ColumnFilter({
  headers, allHeaders, selectedColumns, onToggle,
  hideColumnHeaders, onHideColumnHeadersChange,
  productImageType, onProductImageTypeChange,
  categoryImageType, onCategoryImageTypeChange,
}) {
  const folders = useImageStore((s) => s.folders);
  const realHeaders = allHeaders || headers;
  const displayItems = headers.map((h) => {
    const realIndex = realHeaders.findIndex((rh) => rh.id === h.id);
    return { header: h, index: realIndex };
  }).filter((item) => item.index >= 0);

  const allSelected = displayItems.every(({ index }) => selectedColumns.includes(index));

  function toggleAll() {
    if (allSelected) {
      const displayIndices = new Set(displayItems.map((d) => d.index));
      onToggle(selectedColumns.filter((c) => !displayIndices.has(c)));
    } else {
      const allIndices = new Set([...selectedColumns, ...displayItems.map((d) => d.index)]);
      onToggle([...allIndices].sort((a, b) => a - b));
    }
  }

  // Get image folders by type
  const productFolders = collectFoldersByType(folders, 'product');
  const categoryFolders = collectFoldersByType(folders, 'category');

  const NONE = '__none__';

  return (
    <div>
      {/* Data columns */}
      <label className="flex items-center gap-2 text-xs text-gray-600 mb-1">
        <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded" />
        Select All
      </label>
      {displayItems.map(({ header, index }) => (
        <label key={header.id} className="flex items-center gap-2 text-xs text-gray-600 mb-1">
          <input
            type="checkbox"
            checked={selectedColumns.includes(index)}
            onChange={() => {
              onToggle(
                selectedColumns.includes(index)
                  ? selectedColumns.filter((c) => c !== index)
                  : [...selectedColumns, index].sort((a, b) => a - b)
              );
            }}
            className="rounded"
          />
          {header.name}
        </label>
      ))}

      {/* Image columns */}
      {(productFolders.length > 0 || categoryFolders.length > 0) && (
        <>
          <div className="mt-3 mb-2 pt-2 border-t border-gray-100">
            <span className="text-2xs uppercase tracking-wider text-gray-400 font-semibold">Images</span>
          </div>

          {/* Product images */}
          {productFolders.length > 0 && (
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-2xs px-1.5 py-0.5 rounded-md font-medium bg-blue-100 text-blue-700">📷</span>
              <span className="text-xs text-gray-600 flex-1">Product Images</span>
              {productFolders.length === 1 ? (
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={productImageType === productFolders[0].id}
                    onChange={(e) => onProductImageTypeChange(e.target.checked ? productFolders[0].id : null)}
                    className="rounded"
                  />
                </label>
              ) : (
                <select
                  value={productImageType || NONE}
                  onChange={(e) => onProductImageTypeChange(e.target.value === NONE ? null : e.target.value)}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none focus:border-indigo-300"
                >
                  <option value={NONE}>Off</option>
                  {productFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Category images */}
          {categoryFolders.length > 0 && (
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-2xs px-1.5 py-0.5 rounded-md font-medium bg-amber-100 text-amber-700">📷</span>
              <span className="text-xs text-gray-600 flex-1">Category Images</span>
              {categoryFolders.length === 1 ? (
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={categoryImageType === categoryFolders[0].id}
                    onChange={(e) => onCategoryImageTypeChange(e.target.checked ? categoryFolders[0].id : null)}
                    className="rounded"
                  />
                </label>
              ) : (
                <select
                  value={categoryImageType || NONE}
                  onChange={(e) => onCategoryImageTypeChange(e.target.value === NONE ? null : e.target.value)}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none focus:border-indigo-300"
                >
                  <option value={NONE}>Off</option>
                  {categoryFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              )}
            </div>
          )}
        </>
      )}

      <hr className="my-2 border-gray-100" />
      <label className="flex items-center gap-2 text-xs text-gray-500">
        <input
          type="checkbox"
          checked={hideColumnHeaders}
          onChange={(e) => onHideColumnHeadersChange(e.target.checked)}
          className="rounded"
        />
        Hide column titles
      </label>
    </div>
  );
}
