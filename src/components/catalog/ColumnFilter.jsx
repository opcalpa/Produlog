import { useRef, useState } from 'react';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES } from '../../utils/imageAnalyzer';

// Roles surfaced in the catalog role-picker. Kept to the four most common
// product/marketing roles so the dropdown stays scannable. Custom roles
// (useImageStore.customRoles) are NOT included yet — add when there's a user
// who actually tagged a custom role on catalog-bound images.
const CATALOG_ROLE_OPTIONS = ['main', 'packshot', 'lifestyle', 'detail'];

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

function normalizeToArray(val) {
  if (Array.isArray(val)) return val;
  if (val) return [val];
  return [];
}

export default function ColumnFilter({
  headers, allHeaders, selectedColumns, onToggle,
  hideColumnHeaders, onHideColumnHeadersChange,
  hiddenColumnTitles = [], onHiddenColumnTitlesChange,
  // Catalog-only override: shown in the published catalog instead of header.name
  // when set. Keyed by real column index. Empty string / equal to header.name
  // = no override (cleaned out so the underlying data column name still flows
  // through unchanged for editor-side display).
  columnTitleOverrides = {}, onColumnTitleOverridesChange,
  productImageType, onProductImageTypeChange,
  categoryImageType, onCategoryImageTypeChange,
  imageColumnPosition, onImageColumnPositionChange,
  // catalogImageRole: which tagged role useImageLookup prefers for the SKU
  // → image mapping ('main' | 'packshot' | 'lifestyle' | ...). Default 'main'.
  // Lets the user publish a packshot-only or lifestyle-only catalog without
  // re-tagging the library. Falls back to any-role if no SKU matches.
  catalogImageRole = 'main', onCatalogImageRoleChange,
}) {
  const t = useT();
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

  // Drag state
  const dragFrom = useRef(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  // Inline-edit state for the catalog-only title override.
  // Tracks which column's name is currently being edited (real index) + the
  // working draft. We don't push every keystroke through to documentStyles —
  // only on blur/Enter — to avoid spamming autosave.
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingDraft, setEditingDraft] = useState('');

  function commitOverride(realIdx, header, raw) {
    if (!onColumnTitleOverridesChange) return;
    const next = { ...columnTitleOverrides };
    const cleaned = (raw ?? '').trim();
    // Empty or matches header.name → drop the override so we fall back cleanly
    if (!cleaned || cleaned === header.name) delete next[realIdx];
    else next[realIdx] = cleaned;
    onColumnTitleOverridesChange(next);
  }

  function startEdit(realIdx) {
    setEditingIdx(realIdx);
    setEditingDraft(columnTitleOverrides[realIdx] ?? '');
  }

  function clearOverride(realIdx) {
    if (!onColumnTitleOverridesChange) return;
    if (!(realIdx in columnTitleOverrides)) return;
    const next = { ...columnTitleOverrides };
    delete next[realIdx];
    onColumnTitleOverridesChange(next);
  }

  // Image folders
  const productFolders = collectFoldersByType(folders, 'product');
  const categoryFolders = collectFoldersByType(folders, 'category');
  const productArr = normalizeToArray(productImageType);
  const categoryArr = normalizeToArray(categoryImageType);
  const hasActiveImages = productArr.length > 0 || categoryArr.length > 0;

  function toggleProductFolder(folderId) {
    const next = productArr.includes(folderId)
      ? productArr.filter((id) => id !== folderId)
      : [...productArr, folderId];
    onProductImageTypeChange(next);
  }

  function toggleCategoryFolder(folderId) {
    const next = categoryArr.includes(folderId)
      ? categoryArr.filter((id) => id !== folderId)
      : [...categoryArr, folderId];
    onCategoryImageTypeChange(next);
  }

  // Build unified selected items list: data columns + image pseudo-column
  const selectedDataItems = selectedColumns
    .map((idx) => displayItems.find((d) => d.index === idx))
    .filter(Boolean)
    .map((d) => ({ ...d, _type: 'data' }));

  const imgPos = hasActiveImages ? Math.min(typeof imageColumnPosition === 'number' ? imageColumnPosition : 0, selectedDataItems.length) : -1;

  let unifiedSelected = [...selectedDataItems];
  if (hasActiveImages) {
    unifiedSelected.splice(imgPos, 0, { _type: 'image', _key: '_img' });
  }

  const unselectedItems = displayItems.filter(({ index }) => !selectedColumns.includes(index));

  // Handle unified drag-and-drop
  function handleDrop(toIdx) {
    const fromIdx = dragFrom.current;
    if (fromIdx === null || fromIdx === toIdx) return;

    const items = [...unifiedSelected];
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved);

    // Extract new data column order and image position
    const newDataOrder = [];
    let newImgPos = 0;
    items.forEach((item, i) => {
      if (item._type === 'image') {
        newImgPos = newDataOrder.length; // position among data items
      } else {
        newDataOrder.push(item.index);
      }
    });

    onToggle(newDataOrder);
    if (hasActiveImages) onImageColumnPositionChange?.(newImgPos);
    dragFrom.current = null;
    setDragOverIdx(null);
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-xs text-gray-600 mb-1">
        <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded" />
        Select All
      </label>

      {/* Unified selected list (data + images, draggable) */}
      {unifiedSelected.map((item, listIdx) => {
        const isDragOver = dragOverIdx === listIdx;

        if (item._type === 'image') {
          return (
            <div
              key="_img_col"
              className={`flex items-center gap-1.5 text-xs text-indigo-600 font-medium mb-1 py-0.5 rounded transition-all ${isDragOver ? 'border-l-2 border-indigo-400 pl-0.5' : 'border-l-2 border-transparent pl-0.5'}`}
              draggable
              onDragStart={() => { dragFrom.current = listIdx; }}
              onDragOver={(e) => { e.preventDefault(); setDragOverIdx(listIdx); }}
              onDrop={() => handleDrop(listIdx)}
              onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
            >
              <span className="cursor-grab text-indigo-300 hover:text-indigo-500 select-none text-[10px] leading-none">⠿</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="flex-shrink-0">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>Images</span>
            </div>
          );
        }

        const { header, index } = item;
        const isSelected = true; // all items here are selected
        const titleHidden = hiddenColumnTitles.includes(index);

        return (
          <div
            key={header.id}
            className={`flex items-center gap-1 text-xs text-gray-600 mb-1 rounded transition-all ${isDragOver ? 'border-l-2 border-indigo-400 pl-0.5' : 'border-l-2 border-transparent pl-0.5'}`}
            draggable
            onDragStart={() => { dragFrom.current = listIdx; }}
            onDragOver={(e) => { e.preventDefault(); setDragOverIdx(listIdx); }}
            onDrop={() => handleDrop(listIdx)}
            onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
          >
            <span className="cursor-grab text-gray-300 hover:text-gray-500 select-none text-[10px] leading-none" title="Drag to reorder">⠿</span>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggle(selectedColumns.filter((c) => c !== index))}
              className="rounded"
            />
            {header.type === 'image-library' && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-indigo-50 text-indigo-500 shrink-0" title="Image column">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </span>
            )}
            {editingIdx === index ? (
              <input
                type="text"
                value={editingDraft}
                placeholder={header.name}
                onChange={(e) => setEditingDraft(e.target.value)}
                onBlur={() => { commitOverride(index, header, editingDraft); setEditingIdx(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { commitOverride(index, header, editingDraft); setEditingIdx(null); }
                  if (e.key === 'Escape') { setEditingIdx(null); }
                }}
                autoFocus
                className="flex-1 min-w-0 text-xs px-1 py-0 border border-indigo-300 rounded bg-white text-gray-700 focus:outline-none focus:border-indigo-500"
              />
            ) : (
              <span
                className={`flex-1 truncate cursor-text ${columnTitleOverrides[index] ? 'text-indigo-700 font-medium' : ''}`}
                title={columnTitleOverrides[index]
                  ? `Catalog override: "${columnTitleOverrides[index]}" (raw: "${header.name}"). Click to edit, double-click to clear.`
                  : `Click to set a catalog-only title (raw: "${header.name}")`}
                onClick={() => startEdit(index)}
                onDoubleClick={() => clearOverride(index)}
              >
                {columnTitleOverrides[index] || header.name}
              </span>
            )}
            <button
              onClick={() => {
                const next = titleHidden
                  ? hiddenColumnTitles.filter((i) => i !== index)
                  : [...hiddenColumnTitles, index];
                onHiddenColumnTitlesChange?.(next);
              }}
              className={`p-0.5 rounded transition-colors ${titleHidden ? 'text-indigo-500' : 'text-gray-300 hover:text-gray-500'}`}
              title={titleHidden ? 'Show title' : 'Hide title'}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {titleHidden ? (
                  <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></>
                ) : (
                  <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>
                )}
              </svg>
            </button>
          </div>
        );
      })}

      {/* Unselected data columns */}
      {unselectedItems.map(({ header, index }) => (
        <div key={header.id} className="flex items-center gap-1 text-xs text-gray-600 mb-1 border-l-2 border-transparent pl-0.5">
          <div className="w-[10px]" /> {/* spacer matching drag handle */}
          <input
            type="checkbox"
            checked={false}
            onChange={() => onToggle([...selectedColumns, index])}
            className="rounded"
          />
          <span className="flex-1">{header.name}</span>
        </div>
      ))}

      {/* Image folder selection + role picker. The outer condition widens to
          include hasActiveImages so users whose selected folders aren't
          tagged with type:'product'|'category' still see the Images sub-section
          (= they can still find the role-picker + the controls to toggle the
          library off — otherwise it's invisible while the lookup is silently
          active, which was the bug Carl flagged). */}
      {(hasActiveImages || productFolders.length > 0 || categoryFolders.length > 0) && (
        <>
          <div className="mt-3 mb-2 pt-2 border-t border-gray-100">
            <span className="text-2xs uppercase tracking-wider text-gray-400 font-semibold">Images</span>
          </div>

          {/* Role selector — meaningful whenever the library is active, even
              if folder pickers below aren't (because folders weren't tagged
              with the expected type). Drives useImageLookup's SKU → image
              preference: tries the selected role first, falls back to any
              role so SKUs without a matching tag still render something. */}
          {hasActiveImages && onCatalogImageRoleChange && (
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs text-gray-600 flex-shrink-0">Show role:</span>
              <select
                value={catalogImageRole}
                onChange={(e) => onCatalogImageRoleChange(e.target.value)}
                className="flex-1 text-xs border border-gray-300 rounded px-1.5 py-0.5 bg-white text-gray-700"
                title="Preferred image role per SKU. Falls back to any role if no SKU has this role tagged."
              >
                {CATALOG_ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {IMAGE_ROLES[r] ? t(IMAGE_ROLES[r].labelKey) : r}
                  </option>
                ))}
                <option value="">Any (first match)</option>
              </select>
            </div>
          )}

          {productFolders.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xs px-1.5 py-0.5 rounded-md font-medium bg-blue-100 text-blue-700">📷</span>
                <span className="text-xs text-gray-600 flex-1">Product Images</span>
              </div>
              {productFolders.map((f) => (
                <label key={f.id} className="flex items-center gap-2 text-xs text-gray-600 mb-0.5 ml-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productArr.includes(f.id)}
                    onChange={() => toggleProductFolder(f.id)}
                    className="rounded"
                  />
                  {f.name}
                </label>
              ))}
            </div>
          )}

          {categoryFolders.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xs px-1.5 py-0.5 rounded-md font-medium bg-amber-100 text-amber-700">📷</span>
                <span className="text-xs text-gray-600 flex-1">Category Images</span>
              </div>
              {categoryFolders.map((f) => (
                <label key={f.id} className="flex items-center gap-2 text-xs text-gray-600 mb-0.5 ml-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryArr.includes(f.id)}
                    onChange={() => toggleCategoryFolder(f.id)}
                    className="rounded"
                  />
                  {f.name}
                </label>
              ))}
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
