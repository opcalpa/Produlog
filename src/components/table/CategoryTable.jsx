import { useMemo, useRef, useState, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';
import ImageLibraryCell from './ImageLibraryCell';
import ImagePreviewModal from '../images/ImagePreviewModal';

function collectFoldersByType(folders, filterType) {
  let result = [];
  for (const f of folders) {
    const types = f.types || [];
    if (!filterType || types.includes(filterType)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, filterType));
  }
  return result;
}

export default function CategoryTable({ hideTitle = false }) {
  const { headers, rows, categoryImages, updateCategoryImage, categoryDescriptions, updateCategoryDescription } =
    useTableStore();
  const folders = useImageStore((s) => s.folders);
  const [extraColumns, setExtraColumns] = useState(() => {
    try {
      const raw = localStorage.getItem('produlog-category-extra-columns');
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const addMenuRef = useRef(null);

  // Persist extra columns
  useEffect(() => {
    localStorage.setItem('produlog-category-extra-columns', JSON.stringify(extraColumns));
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
      const raw = localStorage.getItem('produlog-category-extra-data');
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });

  useEffect(() => {
    localStorage.setItem('produlog-category-extra-data', JSON.stringify(extraData));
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
    const catColumns = headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ header }) => /category/i.test(header.name));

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
      {!hideTitle && <h2 className="text-lg font-bold text-gray-800 mb-3">Category Table</h2>}
      <div className="overflow-x-auto">
        <table className="border-collapse border border-gray-300 w-full text-sm">
          <thead>
            <tr>
              <th className="border border-gray-300 bg-gray-100 px-2 py-2 text-center font-semibold text-gray-700 w-16">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mx-auto text-gray-400"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
                Category Name
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
                Category Type
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
                Products
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
                Description
              </th>
              <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
                Image
              </th>
              {extraColumns.map((col) => (
                <th key={col.id} className="border border-gray-300 bg-gray-100 px-3 py-2 text-left font-semibold text-gray-700">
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
              <th className="border border-gray-300 bg-gray-50 px-1 py-2 relative" ref={addMenuRef}>
                <button
                  onClick={() => setShowAddMenu(!showAddMenu)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-lg font-bold transition-colors"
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
                      const catFolders = collectFoldersByType(folders, 'category');
                      const allFolders = collectFoldersByType(folders, null);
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
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-indigo-400 flex-shrink-0">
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
  const fileRef = useRef(null);
  const [editing, setEditing] = useState(false);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImageChange(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <tr>
      {/* Actions column */}
      <td className="border border-gray-300 px-2 py-1 text-center w-16">
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={() => setEditing(!editing)}
            className={`p-1 rounded transition-colors ${editing ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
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
        <div className="flex items-center gap-2">
          {image ? (
            <img
              src={image}
              alt={cat.name}
              className="h-10 w-10 object-cover rounded shrink-0"
            />
          ) : (
            <div className="h-10 w-10 rounded bg-gray-100 border border-dashed border-gray-300 flex items-center justify-center shrink-0">
              <span className="text-gray-400 text-xs">No img</span>
            </div>
          )}
          <div className="flex flex-col gap-1 min-w-0">
            <input
              type="text"
              value={image}
              onChange={(e) => onImageChange(e.target.value)}
              placeholder="Paste image URL"
              className="border rounded px-1.5 py-0.5 text-xs w-full"
            />
            <div className="flex gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="text-xs text-indigo-500 hover:text-indigo-700"
              >
                Upload file
              </button>
              {image && (
                <button
                  onClick={() => onImageChange('')}
                  className="text-xs text-red-400 hover:text-red-600"
                >
                  Remove
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="hidden"
            />
          </div>
        </div>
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
