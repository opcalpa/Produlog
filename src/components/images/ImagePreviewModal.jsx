import { useEffect, useState, useRef } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { IMAGE_ROLES, extractProductData } from '../../utils/imageAnalyzer';
import { RoleBadge } from './TagBadge';
import RoleSelect from './RoleSelect';
import { useT } from '../../i18n/useI18n';

function formatBytes(n) {
  if (!n || n < 1024) return `${n || 0} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function estimateSrcBytes(src) {
  if (!src) return null;
  // Data URL: base64 payload is ~4/3 the size of raw bytes.
  if (src.startsWith('data:')) {
    const comma = src.indexOf(',');
    if (comma < 0) return null;
    const payload = src.length - comma - 1;
    return Math.round(payload * 0.75);
  }
  // Remote URL — we can't compute without fetching.
  return null;
}

function formatDate(ts) {
  if (!ts) return null;
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return null;
  }
}

// onPrev/onNext (valfria): bläddra mellan flera bilder, t.ex. en produkts bilder
// i formulärvyn (kort form-view-images-and-columns). ← → och knappar på sidorna.
export default function ImagePreviewModal({ image, onClose, onPrev, onNext, position }) {
  const t = useT();
  const updateImageTags = useImageStore((s) => s.updateImageTags);
  const renameImage = useImageStore((s) => s.renameImage);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const [editingTags, setEditingTags] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(image.name);
  const [dimensions, setDimensions] = useState(null);
  const nameInputRef = useRef(null);
  const [tagForm, setTagForm] = useState({
    role: image.tags?.roles?.[0] || '',
    sku: image.tags?.skus?.[0] || '',
    category: image.tags?.categories?.[0] || '',
  });

  const sizeBytes = estimateSrcBytes(image.src);
  const isRemote = typeof image.src === 'string' && /^https?:/i.test(image.src);
  const createdAt = image.createdAt ? formatDate(image.createdAt) : null;

  const productData = extractProductData(headers, rows);
  const tags = image.tags || {};
  const currentRole = tags.roles?.[0] || null;
  const currentSku = tags.skus?.[0] || null;
  const currentCategory = tags.categories?.[0] || null;
  const currentProductName = currentSku
    ? productData.products.find((p) => p.sku === currentSku)?.name || null
    : null;

  useEffect(() => {
    function handleKey(e) {
      // Fångstfasen på window, först av alla, och tangenten stannar här: i tabellen
      // reagerade andra lyssnare på samma Esc och rutan stod kvar (UX-rond 2026-12-07).
      if (e.key === 'Escape' && e.target === nameInputRef.current) return; // Esc i namnfältet ångrar bara namnet
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); return; }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
      if (!typing && e.key === 'ArrowLeft' && onPrev) { e.preventDefault(); onPrev(); }
      if (!typing && e.key === 'ArrowRight' && onNext) { e.preventDefault(); onNext(); }
    }
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [onClose, onPrev, onNext]);

  function handleStartRename() {
    setNameValue(image.name);
    setEditingName(true);
    setTimeout(() => {
      if (nameInputRef.current) {
        nameInputRef.current.focus();
        const dotIndex = image.name.lastIndexOf('.');
        nameInputRef.current.setSelectionRange(0, dotIndex > 0 ? dotIndex : image.name.length);
      }
    }, 0);
  }

  function handleSaveName() {
    const trimmed = nameValue.trim();
    if (trimmed && trimmed !== image.name && image.folderId) {
      renameImage(image.folderId, image.id, trimmed);
      image.name = trimmed; // update local reference
    }
    setEditingName(false);
  }

  function handleSaveTags() {
    updateImageTags(image.id, {
      roles: tagForm.role ? [tagForm.role] : [],
      skus: tagForm.sku ? [tagForm.sku] : [],
      categories: tagForm.category ? [tagForm.category] : [],
    });
    setEditingTags(false);
  }

  return (
    <div
      data-image-preview-open
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-[80] p-2 sm:p-8"
      onClick={onClose}
    >
      {onPrev && (
        <button type="button" aria-label={t('previewPrevImage')} data-preview-prev
          onClick={(e) => { e.stopPropagation(); onPrev(); }}
          className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-gray-800 text-lg shadow">←</button>
      )}
      {onNext && (
        <button type="button" aria-label={t('previewNextImage')} data-preview-next
          onClick={(e) => { e.stopPropagation(); onNext(); }}
          className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-gray-800 text-lg shadow">→</button>
      )}
      {position && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 text-white/90 text-sm pl-mono" data-preview-position>{position}</div>
      )}
      <div
        className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          {editingName ? (
            <input
              ref={nameInputRef}
              type="text"
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
                if (e.key === 'Escape') setEditingName(false);
              }}
              onBlur={handleSaveName}
              className="text-sm font-medium text-gray-800 flex-1 mr-3 border border-gray-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-gray-200"
            />
          ) : (
            <button
              onClick={handleStartRename}
              className="text-sm font-medium text-gray-800 truncate hover:text-gray-900 transition-colors flex items-center gap-1.5"
              title={t('clickToRename')}
            >
              {image.name}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 flex-shrink-0">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
              </svg>
            </button>
          )}
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden min-h-0">
          {/* Image */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-gray-50 min-h-0">
            <img
              src={image.src}
              alt={image.name}
              className="max-w-full max-h-[60vh] object-contain"
              onLoad={(e) => setDimensions({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            />
          </div>

          {/* Tags sidebar */}
          <div className="w-full md:w-72 border-t md:border-t-0 md:border-l border-gray-200 p-4 md:overflow-y-auto flex-shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">{t('tags')}</h3>
              {tags.autoTagged && (
                <span className="text-[10px] bg-gray-50 text-gray-900 px-1.5 py-0.5 rounded-full">
                  {t('autoTagged')}
                </span>
              )}
            </div>

            {!editingTags ? (
              <div className="space-y-3">
                {/* Role */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('role')}</label>
                  <div className="mt-1">
                    {currentRole ? (
                      <RoleBadge role={currentRole} />
                    ) : (
                      <span className="text-xs text-gray-400 italic">{t('noRoleSelected')}</span>
                    )}
                  </div>
                </div>

                {/* SKU */}
                {currentSku && (
                  <div>
                    <label className="text-xs text-gray-400 uppercase tracking-wider">{t('productSku')}</label>
                    <p className="mt-1 text-sm font-mono text-gray-900">{currentSku}</p>
                    {currentProductName && (
                      <p className="text-xs text-gray-500 mt-0.5">{currentProductName}</p>
                    )}
                  </div>
                )}

                {/* Category */}
                {currentCategory && (
                  <div>
                    <label className="text-xs text-gray-400 uppercase tracking-wider">{t('category')}</label>
                    <p className="mt-1 text-sm text-amber-700">{currentCategory}</p>
                  </div>
                )}

                <button
                  onClick={() => setEditingTags(true)}
                  className="w-full mt-2 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-600"
                >
                  {t('editTags')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Role selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">{t('role')}</label>
                  <RoleSelect
                    value={tagForm.role}
                    onChange={(v) => setTagForm({ ...tagForm, role: v })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  />
                  {tagForm.role && IMAGE_ROLES[tagForm.role] && (
                    <p className="text-xs text-gray-400 mt-1">{t(IMAGE_ROLES[tagForm.role].descKey)}</p>
                  )}
                </div>

                {/* SKU selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">{t('productSku')}</label>
                  <select
                    value={tagForm.sku}
                    onChange={(e) => setTagForm({ ...tagForm, sku: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  >
                    <option value="">{t('noLink')}</option>
                    {productData.products.map((p) => (
                      <option key={p.sku} value={p.sku}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Category selector */}
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider block mb-1">{t('category')}</label>
                  <select
                    value={tagForm.category}
                    onChange={(e) => setTagForm({ ...tagForm, category: e.target.value })}
                    className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  >
                    <option value="">{t('noCategory')}</option>
                    {productData.categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 mt-2">
                  <button
                    onClick={handleSaveTags}
                    className="flex-1 px-3 py-1.5 text-sm bg-gray-900 text-white rounded-md hover:bg-gray-800"
                  >
                    {t('save')}
                  </button>
                  <button
                    onClick={() => setEditingTags(false)}
                    className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    {t('cancel')}
                  </button>
                </div>
              </div>
            )}

            {/* File info */}
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wider">{t('filename')}</label>
                <button
                  onClick={handleStartRename}
                  className="text-xs text-gray-600 mt-1 break-all hover:text-gray-900 transition-colors flex items-center gap-1 w-full text-left"
                >
                  {image.name}
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 flex-shrink-0">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                  </svg>
                </button>
              </div>
              {image.folderPath && (
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('folder')}</label>
                  <p className="text-xs text-gray-600 mt-1">{image.folderPath}</p>
                </div>
              )}
              {dimensions && (
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('dimensions')}</label>
                  <p className="text-xs text-gray-600 mt-1">{dimensions.w} × {dimensions.h} px</p>
                </div>
              )}
              {sizeBytes != null && (
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('fileSize')}</label>
                  <p className="text-xs text-gray-600 mt-1">{formatBytes(sizeBytes)}</p>
                </div>
              )}
              {isRemote && (
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('source')}</label>
                  <p className="text-xs text-gray-600 mt-1 break-all">{image.src}</p>
                </div>
              )}
              {createdAt && (
                <div>
                  <label className="text-xs text-gray-400 uppercase tracking-wider">{t('uploaded')}</label>
                  <p className="text-xs text-gray-600 mt-1">{createdAt}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
