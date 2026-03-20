import { useEffect, useState } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { IMAGE_TYPES, extractProductData } from '../../utils/imageAnalyzer';
import TagBadge from './TagBadge';

export default function ImagePreviewModal({ image, onClose }) {
  const updateImageTags = useImageStore((s) => s.updateImageTags);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const [editingTags, setEditingTags] = useState(false);
  const [tagForm, setTagForm] = useState({
    type: image.tags?.type || 'uncategorized',
    productSku: image.tags?.productSku || '',
    productCategory: image.tags?.productCategory || '',
  });

  const productData = extractProductData(headers, rows);
  const tags = image.tags || {};

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  function handleSaveTags() {
    updateImageTags(image.id, {
      type: tagForm.type,
      productSku: tagForm.productSku || null,
      productName: tagForm.productSku
        ? productData.products.find((p) => p.sku === tagForm.productSku)?.name || null
        : null,
      productCategory: tagForm.productCategory || null,
    });
    setEditingTags(false);
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <span className="text-sm font-medium text-gray-800 truncate">{image.name}</span>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Image */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-gray-50">
            <img
              src={image.src}
              alt={image.name}
              className="max-w-full max-h-[60vh] object-contain"
            />
          </div>

          {/* Tags sidebar */}
          <div className="w-72 border-l border-gray-200 p-4 overflow-y-auto flex-shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Taggar</h3>
              {tags.autoTagged && (
                <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-full">
                  Auto-taggad
                </span>
              )}
            </div>

            {!editingTags ? (
              <div className="space-y-3">
                {/* Type */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">Bildtyp</label>
                  <div className="mt-1">
                    <TagBadge type={tags.type || 'uncategorized'} />
                  </div>
                </div>

                {/* SKU */}
                {tags.productSku && (
                  <div>
                    <label className="text-xs text-gray-400 uppercase tracking-wider">Produkt SKU</label>
                    <p className="mt-1 text-sm font-mono text-indigo-600">{tags.productSku}</p>
                    {tags.productName && (
                      <p className="text-xs text-gray-500 mt-0.5">{tags.productName}</p>
                    )}
                  </div>
                )}

                {/* Category */}
                {tags.productCategory && (
                  <div>
                    <label className="text-xs text-gray-400 uppercase tracking-wider">Kategori</label>
                    <p className="mt-1 text-sm text-amber-700">{tags.productCategory}</p>
                  </div>
                )}

                <button
                  onClick={() => setEditingTags(true)}
                  className="w-full mt-2 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-600"
                >
                  Redigera taggar
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Type selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">Bildtyp</label>
                  <select
                    value={tagForm.type}
                    onChange={(e) => setTagForm({ ...tagForm, type: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  >
                    {Object.entries(IMAGE_TYPES).map(([key, { label }]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>

                {/* SKU selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">Produkt SKU</label>
                  <select
                    value={tagForm.productSku}
                    onChange={(e) => setTagForm({ ...tagForm, productSku: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  >
                    <option value="">Ingen koppling</option>
                    {productData.products.map((p) => (
                      <option key={p.sku} value={p.sku}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Category selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">Kategori</label>
                  <select
                    value={tagForm.productCategory}
                    onChange={(e) => setTagForm({ ...tagForm, productCategory: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  >
                    <option value="">Ingen kategori</option>
                    {productData.categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 mt-2">
                  <button
                    onClick={handleSaveTags}
                    className="flex-1 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                  >
                    Spara
                  </button>
                  <button
                    onClick={() => setEditingTags(false)}
                    className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Avbryt
                  </button>
                </div>
              </div>
            )}

            {/* File info */}
            <div className="mt-4 pt-4 border-t border-gray-100">
              <label className="text-xs text-gray-400 uppercase tracking-wider">Filnamn</label>
              <p className="text-xs text-gray-600 mt-1 break-all">{image.name}</p>
              {image.folderPath && (
                <>
                  <label className="text-xs text-gray-400 uppercase tracking-wider mt-2 block">Mapp</label>
                  <p className="text-xs text-gray-600 mt-1">{image.folderPath}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
