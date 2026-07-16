import { useState, useRef, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import useTableStore from '../../store/useTableStore';
import { resolveRole } from '../../utils/imageAnalyzer';
import { RoleMenuList } from './RoleSelect';
import { useT } from '../../i18n/useI18n';
import { cutoutImage } from '../../lib/removeBackground';
import { studioBackdrop } from '../../lib/enhanceImage';

export default function ImageContextMenu({ image, folderId, position, onClose, onPreview }) {
  const t = useT();
  const [subMenu, setSubMenu] = useState(null); // 'rename' | 'role' | 'sku' | null
  const [renameValue, setRenameValue] = useState('');
  const [skuSearch, setSkuSearch] = useState('');
  const ref = useRef(null);
  const [cutoutPct, setCutoutPct] = useState(null); // null = idle, 0..100 = running
  const [studioPct, setStudioPct] = useState(null); // null = idle, 0..100 = running
  const renameImage = useImageStore((s) => s.renameImage);
  const softDeleteImage = useImageStore((s) => s.softDeleteImage);
  const updateImageTags = useImageStore((s) => s.updateImageTags);
  const applyCutout = useImageStore((s) => s.applyCutout);
  const revertCutout = useImageStore((s) => s.revertCutout);
  const applyEnhancement = useImageStore((s) => s.applyEnhancement);
  const revertEnhancement = useImageStore((s) => s.revertEnhancement);
  const customRoles = useImageStore((s) => s.customRoles);
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function handleEsc(e) {
      if (e.key === 'Escape') {
        if (subMenu) setSubMenu(null);
        else onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose, subMenu]);

  // Get products for SKU picker
  const skuIndex = headers.findIndex((h) => /^(sku|artikelnr)$/i.test(h.name));
  const nameIndex = headers.findIndex((h) => /^(name|namn|produktnamn)$/i.test(h.name));
  const products = skuIndex >= 0 ? rows.map((r) => ({
    sku: r.cells[skuIndex] || '',
    name: nameIndex >= 0 ? r.cells[nameIndex] || '' : '',
  })).filter((p) => p.sku) : [];

  const filteredProducts = skuSearch
    ? products.filter((p) => p.sku.toLowerCase().includes(skuSearch.toLowerCase()) || p.name.toLowerCase().includes(skuSearch.toLowerCase()))
    : products;

  function handleRename() {
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== image.name) {
      renameImage(folderId, image.id, trimmed);
    }
    onClose();
  }

  function handleSetRole(role) {
    updateImageTags(image.id, { roles: role ? [role] : [] });
    onClose();
  }

  function handleSetSku(sku) {
    updateImageTags(image.id, { skus: sku ? [sku] : [] });
    onClose();
  }

  async function handleRemoveBackground() {
    setCutoutPct(0);
    try {
      const dataUrl = await cutoutImage(image.src, (p) => setCutoutPct(Math.round(p * 100)));
      applyCutout(image.id, dataUrl);
      setCutoutPct(null);
      onClose();
    } catch {
      setCutoutPct(null);
      alert(t('removeBackgroundError'));
    }
  }

  function handleRestoreBackground() {
    revertCutout(image.id);
    onClose();
  }

  async function handleStudioBackdrop() {
    setStudioPct(0);
    try {
      // Enhance from the true original if a cutout was applied, so we don't
      // stack a backdrop onto an already-transparent cutout.
      const source = image.originalSrc || image.src;
      const dataUrl = await studioBackdrop(source, { backdrop: 'white', aspect: 'square' }, (p) => setStudioPct(Math.round(p * 100)));
      applyEnhancement(image.id, dataUrl, { type: 'studio-backdrop', backdrop: 'white' });
      setStudioPct(null);
      onClose();
    } catch (err) {
      console.error('[studio] backdrop failed:', err?.message || err, err);
      setStudioPct(null);
      alert(t('enhanceError'));
    }
  }

  function handleRevertEnhancement() {
    revertEnhancement(image.id);
    onClose();
  }

  function handleDelete() {
    // Recoverable — moves to Trash rather than hard-deleting.
    softDeleteImage(image.id);
    onClose();
  }

  const style = {
    top: Math.min(position.y, window.innerHeight - 300),
    left: Math.min(position.x, window.innerWidth - 240),
  };

  const currentRole = image.tags?.roles?.[0] || null;
  const currentSku = image.tags?.skus?.[0] || null;

  const backBtn = (
    <button
      onClick={() => setSubMenu(null)}
      className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1.5"
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
      {t('back')}
    </button>
  );

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 py-1 w-56 text-[13px] max-h-[70vh] overflow-y-auto"
      style={style}
    >
      {/* Role submenu */}
      {subMenu === 'role' ? (
        <>
          {backBtn}
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={() => handleSetRole(null)}
            className={`w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between ${!currentRole ? 'text-gray-900 font-medium' : 'text-gray-600'}`}
          >
            {t('noRole')}
            {!currentRole && <CheckIcon />}
          </button>
          <RoleMenuList value={currentRole} onSelect={handleSetRole} />
        </>
      ) : subMenu === 'sku' ? (
        /* SKU submenu */
        <>
          {backBtn}
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('productSku')}</div>
          <div className="px-2 py-1">
            <input
              type="text"
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
              placeholder={t('search') + '...'}
              className="w-full border border-gray-200 rounded px-2 py-1 text-xs outline-none focus:border-gray-300"
              autoFocus
            />
          </div>
          <button
            onClick={() => handleSetSku(null)}
            className={`w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between ${!currentSku ? 'text-gray-900 font-medium' : 'text-gray-600'}`}
          >
            {t('noLink')}
            {!currentSku && <CheckIcon />}
          </button>
          {filteredProducts.slice(0, 15).map((p) => (
            <button
              key={p.sku}
              onClick={() => handleSetSku(p.sku)}
              className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="text-xs font-mono text-gray-900">{p.sku}</span>
                {p.name && <span className="text-xs text-gray-500 ml-1.5 truncate">{p.name}</span>}
              </div>
              {currentSku === p.sku && <CheckIcon />}
            </button>
          ))}
          {filteredProducts.length > 15 && (
            <div className="px-3 py-1 text-2xs text-gray-400">{filteredProducts.length - 15} more...</div>
          )}
        </>
      ) : subMenu === 'rename' ? (
        /* Rename submenu */
        <div className="px-3 py-2 space-y-2">
          <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('rename')}</div>
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-gray-300 focus:ring-1 focus:ring-gray-200"
            autoFocus
            placeholder={image.name}
          />
          <div className="flex gap-1.5">
            <button onClick={handleRename} className="flex-1 bg-gray-900 text-white text-xs py-1.5 rounded-lg hover:bg-gray-800 font-medium">
              {t('save')}
            </button>
            <button onClick={() => setSubMenu(null)} className="flex-1 border border-gray-200 text-xs py-1.5 rounded-lg hover:bg-gray-50">
              {t('cancel')}
            </button>
          </div>
        </div>
      ) : (
        /* Main menu */
        <>
          <button
            onClick={() => onPreview?.(image)}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            {t('preview')}
          </button>
          <button
            onClick={() => { setRenameValue(image.name); setSubMenu('rename'); }}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
            {t('rename')}
          </button>
          <div className="border-t border-gray-100 my-1" />
          {/* Role */}
          <button
            onClick={() => setSubMenu('role')}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between text-gray-700"
          >
            <div className="flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <line x1="7" y1="7" x2="7.01" y2="7" />
              </svg>
              {t('role')}
            </div>
            <div className="flex items-center gap-1.5">
              {currentRole && (() => {
                const info = resolveRole(currentRole, customRoles, t);
                return info ? (
                  <span className={`text-2xs px-1 py-px rounded font-medium ${info.color}`}>{info.label}</span>
                ) : null;
              })()}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
            </div>
          </button>
          {/* SKU */}
          <button
            onClick={() => { setSkuSearch(''); setSubMenu('sku'); }}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between text-gray-700"
          >
            <div className="flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 7V5a4 4 0 0 0-8 0v2" />
              </svg>
              {t('productSku')}
            </div>
            <div className="flex items-center gap-1.5">
              {currentSku && (
                <span className="text-2xs font-mono text-gray-900">{currentSku}</span>
              )}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
            </div>
          </button>
          <div className="border-t border-gray-100 my-1" />
          {/* Background removal */}
          {cutoutPct !== null ? (
            <div className="px-3 py-2 text-xs text-gray-500 flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="animate-spin">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              {t('removingBackground', cutoutPct)}
            </div>
          ) : image.cutout ? (
            <button
              onClick={handleRestoreBackground}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 7v6h6" />
                <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
              </svg>
              {t('restoreBackground')}
            </button>
          ) : (
            <button
              onClick={handleRemoveBackground}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 15l5-5 4 4 3-3 6 6" />
              </svg>
              {t('removeBackground')}
            </button>
          )}
          {/* Studio backdrop — AI Image Studio, Tier 1 (0 credits) */}
          {studioPct !== null ? (
            <div className="px-3 py-2 text-xs text-gray-500 flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="animate-spin">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              {t('enhancing', studioPct)}
            </div>
          ) : image.enhanced ? (
            <button
              onClick={handleRevertEnhancement}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 7v6h6" />
                <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
              </svg>
              {t('revertEnhancement')}
            </button>
          ) : (
            <button
              onClick={handleStudioBackdrop}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 3l1.9 4.3L18 9l-4.1 1.7L12 15l-1.9-4.3L6 9l4.1-1.7L12 3z" />
              </svg>
              {t('studioBackdrop')}
            </button>
          )}
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={handleDelete}
            className="w-full text-left px-3 py-2 hover:bg-red-50 flex items-center gap-2.5 text-red-500"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" /><path d="M14 11v6" />
            </svg>
            {t('moveToTrash')}
          </button>
        </>
      )}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700 flex-shrink-0">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
