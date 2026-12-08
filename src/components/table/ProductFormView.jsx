import { columnTypeOf, FORM_NEW_COLUMN_TYPES } from '../../lib/columnTypes';
import { useState, useRef, useMemo, useEffect } from 'react';
import { readOneImage } from '../../lib/imageUpload';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { liveImagesOf } from '../../lib/imageResolve';
import { groupImagesByProduct } from '../../lib/productImages';
import { addFilesToProduct, attachLibraryImageToProduct } from '../../lib/productImageAdd';
import { resolveRole } from '../../utils/imageAnalyzer';
import { ColTypeGlyph } from './TableHeader';
import ImagePreviewModal from '../images/ImagePreviewModal';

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

function ImageField({ header, value, onChange, onPreview }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const fileRef = useRef(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  // Find matched image from linked folder
  const folderId = header.imageType;
  let thumbnail = value;

  if (folderId && value) {
    const folder = findFolder(folders, folderId);
    if (folder) {
      // Taggen heter `skus` (en lista) och bilden bär `src` (buggjakten 2026-12-07: `tags.sku`
      // fanns inte, så matchningen gick på filnamn och kunde visa fel bild). Exakt SKU först,
      // med kolumnens roll, sedan filnamnet som förut.
      const allImages = liveImagesOf([folder]);
      const v = String(value).toLowerCase();
      const hasSku = (img) => (img.tags?.skus || []).some((x) => String(x).toLowerCase() === v);
      const hasRole = (img) => !header.imageRole || (img.tags?.roles || []).includes(header.imageRole);
      const match = allImages.find((img) => hasSku(img) && hasRole(img))
        || allImages.find(hasSku)
        || allImages.find((img) => img.name?.toLowerCase().includes(v));
      if (match) thumbnail = match.src || match.dataUrl || match.url || value;
    }
  }

  const isUrl =
    typeof thumbnail === 'string' &&
    (thumbnail.startsWith('data:') || thumbnail.startsWith('http') || thumbnail.startsWith('blob:'));

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    readOneImage(file).then((src) => { if (src) onChange(src); });
    e.target.value = '';
  }

  return (
    <div className="space-y-2">
      {isUrl && (
        <button type="button" onClick={() => onPreview?.({ id: `cell:${thumbnail}`, src: thumbnail, name: String(thumbnail).split('/').pop()?.split('?')[0] || 'image', tags: {} })}
          title={t('formClickToEnlarge')} className="block w-24 h-24 rounded-lg border border-gray-200 overflow-hidden bg-gray-50 p-0" style={{ cursor: 'zoom-in' }}>
          <img src={thumbnail} alt="" className="w-full h-full object-cover" />
        </button>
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

// Kolumnsortens namn ur den enda listan (kort tbl-column-types-one-list).
const typeLabelKey = (h) => columnTypeOf(h).label;

// Produktens bilder ur biblioteket (kopplade via SKU), samma gruppering som
// Bilder › Produkter, så formuläret och Bilder kan aldrig säga olika saker.
// Kort form-view-images-and-columns (Calle 2026-12-03).
function ProductImages({ product, onPreview }) {
  const t = useT();
  const customRoles = useImageStore((s) => s.customRoles);
  const fileRef = useRef(null);
  const [picking, setPicking] = useState(false);
  const images = product?.images || [];
  const sku = product?.sku || '';
  const roleOf = (img) => {
    if (img === product.hero) return t('libMainImage');
    const r = (img.tags?.roles || [])[0];
    return r ? resolveRole(r, customRoles, t)?.label || '—' : '—';
  };

  return (
    <div data-form-images>
      <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
        <ColTypeGlyph type="image-library" />
        <span>{t('formImages')}</span>
        <span className="font-normal text-gray-500">
          · {sku ? (images.length ? t('formImagesLinked', images.length, sku) : t('formNoImages')) : t('formNoSku')}
        </span>
      </div>
      <div className="flex flex-wrap gap-3 items-start">
        {images.map((img, i) => (
          <div key={img.id} className="flex flex-col items-start gap-1.5" style={{ width: 96 }}>
            <button type="button" onClick={() => onPreview(i)} title={t('formClickToEnlarge')} data-form-image
              className="block p-0 rounded-md border border-gray-200 overflow-hidden bg-gray-50 hover:ring-2 hover:ring-gray-400"
              style={{ width: 96, height: 96, cursor: 'zoom-in' }}>
              <img src={img.src} alt={img.name || ''} loading="lazy" className="w-full h-full object-cover block" />
            </button>
            <span className="pl-mono pl-caps text-[10px] text-gray-600 border border-gray-300 rounded px-1.5 py-0.5 max-w-full truncate">{roleOf(img)}</span>
          </div>
        ))}
        {sku && (
          <div className="flex flex-col gap-1" style={{ width: 96 }}>
            <button type="button" onClick={() => setPicking(true)} title={t('formAddImageHint')}
              className="rounded-md border border-dashed border-gray-300 text-gray-500 text-xs hover:bg-gray-50"
              style={{ width: 96, height: 66 }}>{t('formAddFromLibrary')}</button>
            <button type="button" onClick={() => fileRef.current?.click()}
              className="rounded-md border border-dashed border-gray-300 text-gray-500 text-xs hover:bg-gray-50"
              style={{ width: 96, height: 26 }}>{t('uploadFile')}</button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden
              onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) addFilesToProduct(files, sku); }} />
          </div>
        )}
      </div>
      {picking && (
        <LibraryPickerModal
          onSelect={(img) => { attachLibraryImageToProduct(img, sku); setPicking(false); }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

// "+ Ny kolumn": samma väg som tabellens + (addColumn), sedan namn och sort.
function NewColumn({ total }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('text');
  function add() {
    const st = useTableStore.getState();
    st.addColumn();
    const idx = useTableStore.getState().headers.length - 1;
    const clean = name.trim();
    if (clean) st.updateHeader(idx, clean);
    if (type !== 'text') st.updateHeaderType(idx, type);
    setOpen(false); setName(''); setType('text');
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} data-form-new-column
        className="w-full text-left rounded-lg border border-dashed border-gray-300 px-3.5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50">
        {t('formNewColumn')}
      </button>
    );
  }
  return (
    <div className="rounded-lg border border-gray-300 p-3.5 space-y-2.5 bg-gray-50" data-form-new-column-form>
      <div className="flex gap-2.5">
        <label className="flex-1 flex flex-col gap-1 text-xs text-gray-500">{t('formColName')}
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') add(); if (e.key === 'Escape') setOpen(false); }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-900" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500" style={{ width: 150 }}>{t('formColType')}
          <select value={type} onChange={(e) => setType(e.target.value)} className="border border-gray-300 rounded-lg px-2 py-2 text-sm bg-white text-gray-900">
            {FORM_NEW_COLUMN_TYPES.map((v) => <option key={v} value={v}>{t(columnTypeOf({ type: v }).label)}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={add} className="pl-mono pl-caps px-3.5 py-2 text-xs font-medium"
          style={{ background: 'var(--accent)', color: 'var(--bg)', border: 0 }}>{t('formAddColToAll', total)}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-gray-500">{t('cancel')}</button>
        <span className="text-xs text-gray-500">{t('formColAlsoTable')}</span>
      </div>
    </div>
  );
}

export default function ProductFormView({ searchQuery }) {
  const t = useT();
  const { headers, rows, updateCell, addRow, removeRow } = useTableStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const folders = useImageStore((st) => st.folders);
  const imageSelections = useImageStore((st) => st.imageSelections);
  // Förhandsvisningen: { list, i } — produktens bilder, eller en enskild cellbild.
  const [preview, setPreview] = useState(null);
  const grouped = useMemo(() => groupImagesByProduct(headers, rows, folders, imageSelections), [headers, rows, folders, imageSelections]);

  // En ny produkt skapad under en sökning syns tills sökningen ändras (småskav, UX-rond
  // 2026-12-07: "Ny produkt" landade på en rad som sökningen dolde).
  const [newRowId, setNewRowId] = useState(null);
  useEffect(() => { setNewRowId(null); }, [searchQuery]);

  // Filter rows by search query (same logic as DataTable)
  const filteredRows = searchQuery
    ? rows.filter((row) =>
        row.id === newRowId || row.cells.some((cell) =>
          String(cell || '').toLowerCase().includes(searchQuery.toLowerCase())
        )
      )
    : rows;

  const total = filteredRows.length;
  const safeIndex = Math.min(currentIndex, Math.max(0, total - 1));
  const row = filteredRows[safeIndex];
  const product = row ? grouped.products.find((p) => p.rowId === row.id) : null;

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
    const after = useTableStore.getState().rows;
    const added = after[after.length - 1];
    if (searchQuery && added) {
      // Den nya raden hålls synlig i sökningen och läggs sist i listan.
      setNewRowId(added.id);
      setCurrentIndex(filteredRows.length);
    } else {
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
        <ProductImages product={product} onPreview={(i) => setPreview({ list: product.images, i })} />
        {headers.map((header, colIndex) => {
          const isImage = header.type === 'image' || header.type === 'image-library';
          const cellValue = row.cells[colIndex] ?? '';

          return (
            <div key={header.id}>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <ColTypeGlyph type={header.type} role={header.role} />
                {header.name}
                <span className="font-normal text-xs text-gray-400">{t(typeLabelKey(header))}</span>
              </label>
              {isImage ? (
                <ImageField
                  header={header}
                  value={cellValue}
                  onChange={(val) => handleCellChange(colIndex, val)}
                  onPreview={(img) => setPreview({ list: [img], i: 0 })}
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
        <NewColumn total={rows.length} />
      </div>

      {preview && preview.list[preview.i] && (
        <ImagePreviewModal
          key={preview.list[preview.i].id}
          image={preview.list[preview.i]}
          onClose={() => setPreview(null)}
          onPrev={preview.list.length > 1 ? () => setPreview((p) => ({ ...p, i: (p.i + p.list.length - 1) % p.list.length })) : undefined}
          onNext={preview.list.length > 1 ? () => setPreview((p) => ({ ...p, i: (p.i + 1) % p.list.length })) : undefined}
          position={preview.list.length > 1 ? `${preview.i + 1} / ${preview.list.length}` : undefined}
        />
      )}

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
