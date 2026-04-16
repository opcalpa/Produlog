import { useMemo, useRef, useState, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import ImageLibraryCell from './ImageLibraryCell';
import ImagePreviewModal from '../images/ImagePreviewModal';
import StockImagePicker from '../catalog/StockImagePicker';
import { useT } from '../../i18n/useI18n';
import { wsKey, BASE_KEYS } from '../../lib/workspaceKey';

function collectAllFolders(folders) {
  let result = [];
  for (const f of folders) {
    result.push(f);
    if (f.children.length > 0) result = result.concat(collectAllFolders(f.children));
  }
  return result;
}

function folderHasCategoryImages(folder) {
  for (const img of folder.images || []) {
    if ((img.tags?.categories?.length || 0) > 0) return true;
  }
  for (const child of folder.children || []) {
    if (folderHasCategoryImages(child)) return true;
  }
  return false;
}

export default function CategoryTable({ hideTitle = false }) {
  const t = useT();
  const { headers, rows, categoryImages, updateCategoryImage, categoryDescriptions, updateCategoryDescription } =
    useTableStore();
  const folders = useImageStore((s) => s.folders);
  const [extraColumns, setExtraColumns] = useState(() => {
    try {
      const raw = localStorage.getItem(wsKey(BASE_KEYS.categoryExtraColumns));
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const addMenuRef = useRef(null);

  // Persist extra columns
  useEffect(() => {
    localStorage.setItem(wsKey(BASE_KEYS.categoryExtraColumns), JSON.stringify(extraColumns));
  }, [extraColumns]);

  // Close add menu on outside click
  useEffect(() => {
    if (!showAddMenu) return;
    function handleClick(e) {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setShowAddMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showAddMenu]);

  // Extra column data stored per category key
  const [extraData, setExtraData] = useState(() => {
    try {
      const raw = localStorage.getItem(wsKey(BASE_KEYS.categoryExtraData));
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });

  useEffect(() => {
    localStorage.setItem(wsKey(BASE_KEYS.categoryExtraData), JSON.stringify(extraData));
  }, [extraData]);

  function updateExtraData(catKey, colId, value) {
    setExtraData((prev) => ({
      ...prev,
      [catKey]: { ...(prev[catKey] || {}), [colId]: value },
    }));
  }

  function addTextColumn() {
    const id = `cat_col_${Date.now()}`;
    setExtraColumns((prev) => [...prev, { id, name: `Kolumn ${prev.length + 1}`, type: 'text' }]);
    setShowAddMenu(false);
  }

  function addImageLibraryColumn(folder) {
    const id = `cat_col_${Date.now()}`;
    setExtraColumns((prev) => [...prev, { id, name: folder.name, type: 'image-library', folderId: folder.id }]);
    setShowAddMenu(false);
  }

  function removeExtraColumn(colId) {
    setExtraColumns((prev) => prev.filter((c) => c.id !== colId));
  }

  const categories = useMemo(() => {
    // Prefer explicit type === 'category' from header metadata (set by
    // CSV import review or the column context menu). Fall back to name
    // regex for headers that pre-date the type system.
    const hasTypedCategory = headers.some((h) => h.type === 'category');
    const catColumns = headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ header }) =>
        hasTypedCategory
          ? header.type === 'category'
          : /category|kategori/i.test(header.name)
      );

    const result = [];
    for (const { header, index } of catColumns) {
      const counts = {};
      for (const row of rows) {
        const val = (row.cells[index] ?? '').trim();
        if (!val) continue;
        counts[val] = (counts[val] || 0) + 1;
      }
      for (const [name, count] of Object.entries(counts)) {
        result.push({
          key: `${header.name}::${name}`,
          name,
          type: header.name,
          count,
        });
      }
    }
    return result;
  }, [headers, rows]);

  if (categories.length === 0) return null;

  return (
    <div id="category-images" className="mt-8 scroll-mt-4">
      {!hideTitle && (
        <h2 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2">
          {t('categoryTable')}
          <span className="relative group/info">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 cursor-help" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 bg-gray-900 text-white text-[11px] rounded-lg opacity-0 pointer-events-none group-hover/info:opacity-100 transition-opacity z-50 max-w-[240px] whitespace-normal leading-relaxed">
              {t('categoryTableInfo')}
            </span>
          </span>
        </h2>
      )}
      <div>
        <table className="app-themed border-collapse border border-gray-300 w-full text-sm">
          <thead>
            <tr>
              <th className="border border-gray-300 bg-gray-100 px-2 py-2 text-center font-semibold text-gray-700 w-16 sticky top-0 z-20">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mx-auto text-gray-400"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                Category Name
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                Category Type
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                Products
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                Description
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                Image
              </th>
              {extraColumns.map((col) => (
                <th key={col.id} className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700 sticky top-0 z-20">
                  <div className="flex items-center gap-1">
                    <span className="truncate">{col.name}</span>
                    <button
                      onClick={() => removeExtraColumn(col.id)}
                      className="text-gray-400 hover:text-red-500 ml-auto flex-shrink-0"
                      title="Ta bort kolumn"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                </th>
              ))}
              <th className="border border-gray-300 bg-gray-50 px-1 py-2 relative sticky top-0 z-20" ref={addMenuRef}>
                <button
                  onClick={() => setShowAddMenu(!showAddMenu)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-50 hover:bg-gray-100 text-gray-900 text-lg font-bold transition-colors"
                  title="Add column"
                >
                  +
                </button>
                {showAddMenu && (
                  <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[200px] z-50">
                    <button
                      onClick={addTextColumn}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                      Textkolumn
                    </button>
                    {folders.length > 0 && (() => {
                      const allFolders = collectAllFolders(folders);
                      const catFolders = allFolders.filter(folderHasCategoryImages);
                      const otherFolders = allFolders.filter((f) => !catFolders.some((c) => c.id === f.id));
                      return (
                        <>
                          <div className="border-t border-gray-100 my-1" />
                          <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Bildbibliotek</div>
                          {catFolders.length > 0 && (
                            <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">Kategoribilder</div>
                          )}
                          {catFolders.map((f) => (
                            <button key={f.id} onClick={() => addImageLibraryColumn(f)} className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-gray-400 flex-shrink-0">
                                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.5" />
                              </svg>
                              {f.name}
                            </button>
                          ))}
                          {otherFolders.length > 0 && (
                            <>
                              <div className="border-t border-gray-100 my-1" />
                              <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">Alla mappar</div>
                              {otherFolders.map((f) => (
                                <button key={f.id} onClick={() => addImageLibraryColumn(f)} className="w-full text-left px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 flex items-center gap-2">
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-gray-300 flex-shrink-0">
                                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
                                  </svg>
                                  {f.name}
                                </button>
                              ))}
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <CategoryRow
                key={cat.key}
                cat={cat}
                image={categoryImages[cat.key] || ''}
                onImageChange={(val) => updateCategoryImage(cat.key, val)}
                description={categoryDescriptions[cat.key] || ''}
                onDescriptionChange={(val) => updateCategoryDescription(cat.key, val)}
                extraColumns={extraColumns}
                extraData={extraData[cat.key] || {}}
                onExtraDataChange={(colId, val) => updateExtraData(cat.key, colId, val)}
                onPreviewImage={setPreviewImage}
              />
            ))}
          </tbody>
        </table>
      </div>
      {previewImage && (
        <ImagePreviewModal
          image={previewImage}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}

function CategoryRow({ cat, image, onImageChange, description, onDescriptionChange, extraColumns, extraData, onExtraDataChange, onPreviewImage }) {
  const [editing, setEditing] = useState(false);

  return (
    <tr>
      {/* Actions column */}
      <td className="border border-gray-300 px-2 py-1 text-center w-16">
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={() => setEditing(!editing)}
            className={`p-1 rounded transition-colors ${editing ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-50'}`}
            title={editing ? 'Done editing' : 'Edit category'}
          >
            {editing ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M12.146.854a.5.5 0 0 1 .708 0l2.292 2.292a.5.5 0 0 1 0 .708l-9.5 9.5a.5.5 0 0 1-.168.11l-3.5 1.5a.5.5 0 0 1-.65-.65l1.5-3.5a.5.5 0 0 1 .11-.168l9.5-9.5zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 3 10.707V11h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l7.5-7.5z"/></svg>
            )}
          </button>
        </div>
      </td>
      <td className="border border-gray-300 px-3 py-2 font-medium">
        {cat.name}
      </td>
      <td className="border border-gray-300 px-3 py-2 text-gray-600">
        {cat.type}
      </td>
      <td className="border border-gray-300 px-3 py-2 text-gray-500 text-center">
        {cat.count}
      </td>
      <td className="border border-gray-300 px-3 py-2">
        {editing ? (
          <input
            type="text"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Category description"
            className="border rounded px-1.5 py-0.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-300"
            autoFocus
          />
        ) : (
          <span className="text-xs text-gray-600">{description || <span className="text-gray-300 italic">No description</span>}</span>
        )}
      </td>
      <td className="border border-gray-300 px-3 py-2">
        <CategoryImageCell
          image={image}
          onImageChange={onImageChange}
          catName={cat.name}
          editing={editing}
        />
      </td>
      {extraColumns.map((col) => (
        <td key={col.id} className="border border-gray-300 px-3 py-2">
          {col.type === 'image-library' ? (
            <ImageLibraryCell
              matchValue={cat.name}
              folderId={col.folderId}
              matchField="category"
              onPreview={onPreviewImage}
            />
          ) : (
            <input
              type="text"
              value={extraData[col.id] || ''}
              onChange={(e) => onExtraDataChange(col.id, e.target.value)}
              placeholder="..."
              className="border rounded px-1.5 py-0.5 text-xs w-full"
            />
          )}
        </td>
      ))}
      <td className="border border-gray-300" />
    </tr>
  );
}

function CategoryImageCell({ image, onImageChange, catName, editing }) {
  const [showInput, setShowInput] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [stockOpen, setStockOpen] = useState(false);
  const fileRef = useRef(null);

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImageChange(reader.result);
      setShowInput(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleUrlSubmit() {
    if (!urlValue.trim()) return;
    onImageChange(urlValue.trim());
    setShowInput(false);
    setUrlValue('');
  }

  if (image) {
    return (
      <div className="relative group/img">
        <img
          src={image}
          alt={catName}
          className="h-10 w-10 object-cover rounded border border-gray-200 cursor-pointer hover:ring-2 hover:ring-gray-300 transition-all"
        />
        {editing && (
          <button
            onClick={() => onImageChange('')}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity shadow-sm"
            title="Remove image"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />

      {!showInput ? (
        <div
          className="flex items-center justify-center w-10 h-10 bg-gray-50 rounded border border-dashed border-gray-200 cursor-pointer hover:border-gray-300 hover:bg-gray-50/50 transition-colors group"
          onClick={() => setShowInput(true)}
          title="Click to add image"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-300 group-hover:text-gray-400">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        <div className="absolute z-20 top-0 left-0 bg-white border border-gray-200 rounded-lg shadow-lg p-2 w-48 space-y-1.5">
          <div className="flex gap-1">
            <input
              type="text"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
              placeholder="Paste image URL"
              className="flex-1 border border-gray-200 rounded px-1.5 py-1 text-xs outline-none focus:border-gray-300"
              autoFocus
            />
            {urlValue && (
              <button onClick={handleUrlSubmit} className="text-xs text-gray-700 hover:text-gray-700 px-1">
                Add
              </button>
            )}
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full text-xs text-gray-700 hover:text-gray-700 py-1 hover:bg-gray-50 rounded transition-colors"
          >
            Upload file
          </button>
          <button
            onClick={() => { setStockOpen(true); setShowInput(false); }}
            className="w-full text-xs text-emerald-600 hover:text-emerald-700 py-1 hover:bg-emerald-50 rounded transition-colors"
          >
            Stock photos
          </button>
          <button
            onClick={() => { setShowInput(false); setUrlValue(''); }}
            className="w-full text-xs text-gray-400 hover:text-gray-600 py-0.5"
          >
            Cancel
          </button>
        </div>
      )}
      <StockImagePicker
        open={stockOpen}
        onClose={() => setStockOpen(false)}
        onSelect={({ url }) => { onImageChange(url); setStockOpen(false); }}
        defaultQuery={catName}
        preferOrientation="landscape"
      />
    </div>
  );
}
