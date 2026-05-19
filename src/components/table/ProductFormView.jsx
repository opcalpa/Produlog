import { useState, useRef } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import LibraryPickerModal from '../images/LibraryPickerModal';

function collectFromFolder(folder) {
  let result = [...folder.images];
  for (const child of folder.children) {
    result = result.concat(collectFromFolder(child));
  }
  return result;
}

function findFolder(folders, id) {
  for (const f of folders) {
    if (f.id === id) return f;
    if (f.children.length > 0) {
      const found = findFolder(f.children, id);
      if (found) return found;
    }
  }
  return null;
}

function ImageField({ header, value, onChange }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const addImage = useImageStore((s) => s.addImage);
  const fileRef = useRef(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  // Find matched image from linked folder
  const folderId = header.imageType;
  let thumbnail = value;

  if (folderId && value) {
    const folder = findFolder(folders, folderId);
    if (folder) {
      const allImages = collectFromFolder(folder);
      const match = allImages.find(
        (img) =>
          img.tags?.sku?.toLowerCase() === value.toLowerCase() ||
          img.name?.toLowerCase().includes(value.toLowerCase())
      );
      if (match) thumbnail = match.dataUrl || match.url || value;
    }
  }

  const isUrl =
    typeof thumbnail === 'string' &&
    (thumbnail.startsWith('data:') || thumbnail.startsWith('http') || thumbnail.startsWith('blob:'));

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-2">
      {isUrl && (
        <div className="w-24 h-24 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
          <img src={thumbnail} alt="" className="w-full h-full object-cover" />
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('pasteImageUrl')}
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300 focus:border-gray-400"
        />
        <button
          type="button"
          onClick={() => setShowLibraryPicker(true)}
          title={t('pickFromLibrary')}
          className="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg transition-colors flex items-center gap-1.5"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title={t('uploadFile')}
          className="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg transition-colors flex items-center gap-1.5"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </button>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
      </div>
      {showLibraryPicker && (
        <LibraryPickerModal
          onSelect={(img) => onChange(img.src)}
          onClose={() => setShowLibraryPicker(false)}
          initialRole={header?.imageRole || null}
        />
      )}
    </div>
  );
}

export default function ProductFormView({ searchQuery }) {
  const t = useT();
  const { headers, rows, updateCell, addRow, removeRow } = useTableStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Filter rows by search query (same logic as DataTable)
  const filteredRows = searchQuery
    ? rows.filter((row) =>
        row.cells.some((cell) =>
          String(cell || '').toLowerCase().includes(searchQuery.toLowerCase())
        )
      )
    : rows;

  const total = filteredRows.length;
  const safeIndex = Math.min(currentIndex, Math.max(0, total - 1));
  const row = filteredRows[safeIndex];

  function handlePrev() {
    setCurrentIndex((i) => Math.max(0, i - 1));
    setDeleteConfirm(false);
  }

  function handleNext() {
    setCurrentIndex((i) => Math.min(total - 1, i + 1));
    setDeleteConfirm(false);
  }

  function handleNew() {
    addRow();
    // Navigate to the new row (last in unfiltered list)
    // If not filtering, it's the last row
    if (!searchQuery) {
      setCurrentIndex(rows.length); // will be length after addRow
    }
    setDeleteConfirm(false);
  }

  function handleDelete() {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      return;
    }
    if (row) {
      removeRow(row.id);
      setCurrentIndex((i) => Math.min(i, Math.max(0, total - 2)));
    }
    setDeleteConfirm(false);
  }

  function handleCellChange(colIndex, value) {
    if (row) {
      updateCell(row.id, colIndex, value);
    }
  }

  if (total === 0) {
    return (
      <div className="pl-panel-dark max-w-lg mx-auto py-12 text-center">
        <div className="text-gray-400 mb-4">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </div>
        <p className="text-gray-500 mb-4">{searchQuery ? t('noRowsMatch') : t('noData')}</p>
        {!searchQuery && (
          <button
            onClick={handleNew}
            className="pl-mono pl-caps px-4 py-2 text-xs font-medium transition-colors"
            style={{ background: 'var(--accent)', color: 'var(--bg)', border: 0 }}
          >
            {t('newProduct')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="pl-panel-dark max-w-lg mx-auto py-6">
      {/* Navigation header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-800">
          {t('productXofY', safeIndex + 1, total)}
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrev}
            disabled={safeIndex === 0}
            className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            &larr; {t('previousProduct')}
          </button>
          <button
            onClick={handleNext}
            disabled={safeIndex >= total - 1}
            className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {t('nextProduct')} &rarr;
          </button>
        </div>
      </div>

      {/* Form fields */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
        {headers.map((header, colIndex) => {
          const isImage = header.type === 'image' || header.type === 'image-library';
          const cellValue = row.cells[colIndex] ?? '';

          return (
            <div key={header.id}>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {header.name}
              </label>
              {isImage ? (
                <ImageField
                  header={header}
                  value={cellValue}
                  onChange={(val) => handleCellChange(colIndex, val)}
                />
              ) : (
                <input
                  type="text"
                  value={cellValue}
                  onChange={(e) => handleCellChange(colIndex, e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300 focus:border-gray-400 transition-colors"
                  placeholder={header.name}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Action buttons */}
      <div className="flex items-center justify-between mt-6">
        <button
          onClick={handleNew}
          className="pl-mono pl-caps px-4 py-2 text-xs font-medium transition-colors flex items-center gap-1.5"
          style={{ background: 'var(--accent)', color: 'var(--bg)', border: 0 }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          {t('newProduct')}
        </button>

        {deleteConfirm ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-red-600">{t('deleteProductConfirm')}</span>
            <button
              onClick={handleDelete}
              className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium transition-colors"
            >
              {t('yes')}
            </button>
            <button
              onClick={() => setDeleteConfirm(false)}
              className="px-3 py-1.5 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-100 text-sm transition-colors"
            >
              {t('no')}
            </button>
          </div>
        ) : (
          <button
            onClick={handleDelete}
            className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            {t('deleteProduct')}
          </button>
        )}
      </div>
    </div>
  );
}
