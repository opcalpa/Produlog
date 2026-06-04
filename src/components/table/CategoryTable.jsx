import { useMemo, useRef, useState, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import ImageLibraryCell from './ImageLibraryCell';
import ImagePreviewModal from '../images/ImagePreviewModal';
import StockImagePicker from '../catalog/StockImagePicker';
import { useT } from '../../i18n/useI18n';
import { deriveCategories } from '../../utils/deriveCategories';
import { categoryRoleLabel } from '../../lib/categoryLevels';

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

export default function CategoryTable({
  hideTitle = false,
  compact = false,
  selectedCatKey = null,
  onSelectCat,
  extraColumns = [],
  extraData = {},
  updateExtraData,
  addTextColumn,
  addImageLibraryColumn,
  removeExtraColumn,
}) {
  const t = useT();
  const { headers, rows, categoryImages, updateCategoryImage, categoryDescriptions, updateCategoryDescription, renameCategoryValue } =
    useTableStore();
  // Density mirrors the products grid (TableRow.jsx) so Compact affects both.
  const headCls = compact ? 'px-2 py-1' : 'px-3 py-2';
  const folders = useImageStore((s) => s.folders);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const addMenuRef = useRef(null);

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

  const categories = useMemo(() => deriveCategories(headers, rows), [headers, rows]);

  if (categories.length === 0) return null;

  return (
    <div id="category-images" className="pl-data-grid scroll-mt-4">
      {!hideTitle && (
        // Module header band — mirrors the Products SecondaryBar so the two
        // tables read as stacked modules in one app instead of a loose heading
        // floating in whitespace.
        <div className="flex items-center gap-2" style={{ background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', borderBottom: collapsed ? 0 : '1px solid var(--rule)', padding: '0 14px', minHeight: 42 }}>
          {/* Click the title to collapse the table below, keeping this band so
              it can be expanded again. */}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex items-center gap-2 cursor-pointer select-none"
            style={{ background: 'transparent', border: 0, padding: 0, color: 'inherit' }}
            title={collapsed ? t('expandTable') : t('collapseTable')}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 120ms' }}><polyline points="6 9 12 15 18 9" /></svg>
            <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>categories / {categories.length}</span>
          </button>
          <span className="relative group/info" style={{ display: 'inline-flex' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2" className="cursor-help" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 text-[11px] rounded-lg opacity-0 pointer-events-none group-hover/info:opacity-100 transition-opacity z-50 max-w-[240px] whitespace-normal leading-relaxed" style={{ background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
              {t('categoryTableInfo')}
            </span>
          </span>
        </div>
      )}
      <div style={{ display: collapsed ? 'none' : undefined }}>
        <table className={`app-themed border-collapse border w-full ${compact ? 'text-xs' : 'text-sm'}`}>
          <thead>
            <tr>
              <th className={`border text-center w-16 sticky top-0 z-20 ${compact ? 'px-2 py-1' : 'px-2 py-2'}`}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mx-auto text-gray-400"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>
                Category Name
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>
                Category Type
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>
                Products
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>
                Description
              </th>
              <th className={`border ${headCls} text-left sticky top-0 z-20`}>
                Image
              </th>
              {extraColumns.map((col) => (
                <th key={col.id} className={`border ${headCls} text-left sticky top-0 z-20`}>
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
              <th className="border px-1 py-2 relative sticky top-0 z-20" ref={addMenuRef}>
                <button
                  onClick={() => setShowAddMenu(!showAddMenu)}
                  className="w-8 h-8 flex items-center justify-center text-lg font-bold transition-colors"
                  style={{ background: 'var(--bg-3)', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}
                  title="Add column"
                >
                  +
                </button>
                {showAddMenu && (
                  <div className="pl-grid-menu absolute right-0 top-full mt-1 border rounded-lg py-1 min-w-[200px] z-50">
                    <button
                      onClick={() => { addTextColumn(); setShowAddMenu(false); }}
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
                            <button key={f.id} onClick={() => { addImageLibraryColumn(f); setShowAddMenu(false); }} className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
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
                                <button key={f.id} onClick={() => { addImageLibraryColumn(f); setShowAddMenu(false); }} className="w-full text-left px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 flex items-center gap-2">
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
                compact={compact}
                selected={selectedCatKey === cat.key}
                onSelect={() => onSelectCat?.(cat.key)}
                image={categoryImages[cat.key] || ''}
                onImageChange={(val) => updateCategoryImage(cat.key, val)}
                description={categoryDescriptions[cat.key] || ''}
                onDescriptionChange={(val) => updateCategoryDescription(cat.key, val)}
                onRename={(val) => renameCategoryValue(cat.type, cat.name, val)}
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

function CategoryRow({ cat, compact = false, selected, onSelect, image, onImageChange, description, onDescriptionChange, onRename, extraColumns, extraData, onExtraDataChange, onPreviewImage }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  // Local draft for inline rename. Committing cascades the new name across
  // every product row in the source column (renameCategoryValue in the store).
  const [nameDraft, setNameDraft] = useState(cat.name);
  useEffect(() => { setNameDraft(cat.name); }, [cat.name]);
  function commitName() {
    const v = (nameDraft ?? '').trim();
    if (!v || v === cat.name) { setNameDraft(cat.name); return; }
    onRename?.(v);
  }
  // Type column shows the level label (Main / Sub / Level N) when the source
  // column is role-tagged; falls back to the column name for legacy catalogs.
  const typeLabel = categoryRoleLabel(t, cat.role) || cat.type;
  const cellCls = compact ? 'border px-2 py-0.5' : 'border px-3 py-2';

  return (
    <tr
      onClick={onSelect}
      className="cursor-pointer transition-colors"
      style={selected ? { background: 'rgba(212,237,31,0.06)', boxShadow: 'inset 2px 0 0 var(--accent)' } : undefined}
    >
      {/* Actions column */}
      <td className={`border text-center w-16 ${compact ? 'px-2 py-0.5' : 'px-2 py-1'}`}>
        <div className="flex items-center justify-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); setEditing(!editing); }}
            className="p-1 rounded transition-colors"
            style={{ color: editing ? 'var(--accent)' : 'var(--fg-3)' }}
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
      <td className={`${cellCls} font-medium`} style={{ color: 'var(--fg)' }}>
        {editing ? (
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { commitName(); e.currentTarget.blur(); }
              if (e.key === 'Escape') { setNameDraft(cat.name); e.currentTarget.blur(); }
            }}
            onClick={(e) => e.stopPropagation()}
            title={t('renameCategoryHint')}
            className="pl-mono px-1.5 py-0.5 text-xs w-full focus:outline-none"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
            autoFocus
          />
        ) : (
          cat.name
        )}
      </td>
      <td className={cellCls} style={{ color: 'var(--fg-2)' }}>
        {typeLabel}
      </td>
      <td className={`${cellCls} pl-mono text-center`} style={{ color: 'var(--accent)' }}>
        {cat.count}
      </td>
      <td className={cellCls}>
        {editing ? (
          <input
            type="text"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder="Category description"
            className="pl-mono px-1.5 py-0.5 text-xs w-full focus:outline-none"
          />
        ) : (
          <span className="text-xs" style={{ color: 'var(--fg-2)' }}>{description || <span className="italic" style={{ color: 'var(--fg-4)' }}>No description</span>}</span>
        )}
      </td>
      <td className={cellCls}>
        <CategoryImageCell
          image={image}
          onImageChange={onImageChange}
          catName={cat.name}
          editing={editing}
        />
      </td>
      {extraColumns.map((col) => (
        <td key={col.id} className={cellCls}>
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
              className="pl-mono px-1.5 py-0.5 text-xs w-full"
            />
          )}
        </td>
      ))}
      <td className="border" />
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
          className="h-10 w-10 object-cover rounded cursor-pointer transition-all"
          style={{ border: '1px solid var(--rule-2)' }}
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
          className="flex items-center justify-center w-10 h-10 rounded cursor-pointer transition-colors group"
          style={{ background: 'var(--bg-3)', border: '1px dashed var(--rule-2)' }}
          onClick={() => setShowInput(true)}
          title="Click to add image"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="1.5">
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        <div className="pl-grid-menu absolute z-20 top-0 left-0 border rounded-lg p-2 w-48 space-y-1.5">
          <div className="flex gap-1">
            <input
              type="text"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
              placeholder="Paste image URL"
              className="pl-mono flex-1 px-1.5 py-1 text-xs outline-none"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
              autoFocus
            />
            {urlValue && (
              <button onClick={handleUrlSubmit} className="text-xs px-1" style={{ color: 'var(--accent)' }}>
                Add
              </button>
            )}
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full text-xs py-1 rounded transition-colors"
            style={{ color: 'var(--fg-2)' }}
          >
            Upload file
          </button>
          <button
            onClick={() => { setStockOpen(true); setShowInput(false); }}
            className="w-full text-xs py-1 rounded transition-colors"
            style={{ color: 'var(--accent)' }}
          >
            Stock photos
          </button>
          <button
            onClick={() => { setShowInput(false); setUrlValue(''); }}
            className="w-full text-xs py-0.5"
            style={{ color: 'var(--fg-3)' }}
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
