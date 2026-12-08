import { useEffect, useMemo, useRef, useState } from 'react';
import { readOneImage } from '../../lib/imageUpload';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import LibraryPickerModal from '../images/LibraryPickerModal';
import { resolveHeroImage } from '../../lib/imageResolve';
import { ensureFolder } from '../../lib/imageFolders';

function findImageById(folders, id) {
  for (const f of folders || []) {
    const hit = (f.images || []).find((i) => i.id === id);
    if (hit) return hit;
    const sub = findImageById(f.children, id);
    if (sub) return sub;
  }
  return null;
}

// Any http(s) URL. The column is already typed as image-library, so we
// trust the intent and let the <img> element deal with a broken src via
// onError. Unsplash-style URLs (no file extension, big query strings)
// would otherwise fail a strict regex.
const URL_RE = /^https?:\/\/\S+$/i;

export default function ImageLibraryCell({ matchValue, folderId, matchField = 'sku', roleFilter, onPreview, block = false, extraCount = 0 }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const addImage = useImageStore((s) => s.addImage);
  const tagImageWithSku = useImageStore((s) => s.tagImageWithSku);
  const tagImageWithCategory = useImageStore((s) => s.tagImageWithCategory);
  const imageSelections = useImageStore((s) => s.imageSelections);
  const setImageSelection = useImageStore((s) => s.setImageSelection);
  const [showInput, setShowInput] = useState(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [showHeroPicker, setShowHeroPicker] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [dropHover, setDropHover] = useState(false);
  const fileRef = useRef(null);
  const heroPickerRef = useRef(null);

  // Close the hero picker on outside click.
  useEffect(() => {
    if (!showHeroPicker) return;
    function onDown(e) {
      if (heroPickerRef.current && !heroPickerRef.current.contains(e.target)) setShowHeroPicker(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showHeroPicker]);

  // Menyn vid cellen stängs med Esc och med ett klick utanför (UX-rond 2026-12-07).
  useEffect(() => {
    if (!showInput) return;
    function onKey(e) { if (e.key === 'Escape') { setShowInput(false); setUrlValue(''); } }
    function onDown(e) { if (heroPickerRef.current && !heroPickerRef.current.contains(e.target)) setShowInput(false); }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [showInput]);

  // Drag-drop a single image file onto this cell. Only fires for file drops
  // (not for the column-reorder drag from TableHeader, which carries no
  // files in its dataTransfer).
  function handleCellDragOver(e) {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!dropHover) setDropHover(true);
  }
  function handleCellDragLeave(e) {
    e.stopPropagation();
    setDropHover(false);
  }
  function handleCellDrop(e) {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    setDropHover(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    readOneImage(file).then((src) => { if (src) addToLibrary(src, file.name); });
  }

  // En vald eller ny bild ERSÄTTER cellens bild i den här rollen (kort tbl-image-swap-from-the-cell):
  // den får rollen och blir vald, så huvudbildskolumnen visar den, inte en fjärde "Detalj".
  function makeChosen(id) {
    if (!id) return;
    if (roleFilter) {
      const img = findImageById(useImageStore.getState().folders, id);
      const roles = img?.tags?.roles || [];
      if (!roles.includes(roleFilter)) useImageStore.getState().updateImageTags(id, { roles: [...roles, roleFilter] });
    }
    setImageSelection(matchField, matchValue, roleFilter || '', id);
  }

  function handleLibraryPick(img) {
    if (!matchValue) return;
    if (matchField === 'category') tagImageWithCategory(img.id, matchValue);
    else tagImageWithSku(img.id, matchValue);
    makeChosen(img.id);
    setShowInput(false);
  }

  // If the cell value IS a direct image URL (from CSV columns marked as
  // image-library), render it straight away without a library lookup.
  const isDirectUrl = typeof matchValue === 'string' && URL_RE.test(matchValue.trim());

  // Resolve the hero image AND the full candidate list for this SKU/category +
  // role. Candidates (role-filtered exact matches) drive the "+N" badge and the
  // hero picker; the hero is the selection-or-most-recent winner. When nothing
  // matches the role, we keep the legacy any-role + fuzzy-filename fallback so
  // existing behaviour for loosely-tagged libraries is preserved.
  const { image: matchedImage, candidates } = useMemo(() => {
    if (!matchValue || isDirectUrl) return { image: null, candidates: [] };
    return resolveHeroImage(folders, { matchValue, folderId, matchField, roleFilter, selections: imageSelections });
  }, [folders, matchValue, folderId, matchField, roleFilter, imageSelections, isDirectUrl]);

  const altCount = candidates.length > 1 ? candidates.length - 1 : 0;

  function addToLibrary(src, name) {
    if (!matchValue) return;
    // En kolumn som läser "alla mappar" (__all__, så skapas den från +-menyn) har ingen egen
    // mapp: bilden hamnade ingenstans. Lägg den i Uploads, som en uppladdning på Bilder-sidan.
    const st = useImageStore.getState();
    const target = folderId && folderId !== '__all__' ? folderId : ensureFolder(st.folders, st.addFolder, 'Uploads');
    const tags = matchField === 'category'
      ? { categories: [matchValue], autoTagged: false }
      : { skus: [matchValue], autoTagged: false };
    if (roleFilter) tags.roles = [roleFilter];
    const id = addImage(target, { name, src, tags });
    if (matchedImage) makeChosen(id); // byte: den nya bilden ersätter den som syntes
    setShowInput(false);
    setUrlValue('');
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    readOneImage(file).then((src) => { if (src) addToLibrary(src, file.name); });
    e.target.value = '';
  }

  function handleUrlSubmit() {
    if (!urlValue.trim()) return;
    const name = urlValue.split('/').pop()?.split('?')[0] || 'image';
    addToLibrary(urlValue.trim(), name);
  }

  // Valen vid cellen: samma för en tom cell och för ett byte (då även Visa stor).
  const renderPanel = (swap) => (
        <div className="absolute z-20 top-0 left-0 bg-white border border-gray-200 rounded-lg shadow-lg p-2 w-52 space-y-1.5" data-cell-image-menu={swap ? 'swap' : 'add'}>
          <button
            onClick={() => setShowLibraryPicker(true)}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-gray-900 font-medium py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            {t('pickFromLibrary')}
          </button>
          <div className="flex gap-1">
            <input
              type="text"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
              placeholder={t('pasteImageUrl')}
              className="flex-1 border border-gray-200 rounded px-1.5 py-1 text-xs outline-none focus:border-gray-300"
              autoFocus
            />
            {urlValue && (
              <button onClick={handleUrlSubmit} className="text-xs text-gray-700 hover:text-gray-700 px-1">
                {t('add')}
              </button>
            )}
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full text-xs text-gray-700 hover:text-gray-700 py-1 hover:bg-gray-50 rounded transition-colors"
          >
            {t('uploadFile')}
          </button>
          {swap && (
            <button
              onClick={() => { setShowInput(false); onPreview?.(matchedImage); }}
              data-cell-image-view
              className="w-full text-xs text-gray-700 hover:text-gray-700 py-1 hover:bg-gray-50 rounded transition-colors"
            >
              {t('cellImageViewLarge')}
            </button>
          )}
          <button
            onClick={() => { setShowInput(false); setUrlValue(''); }}
            className="w-full text-xs text-gray-400 hover:text-gray-600 py-0.5"
          >
            {t('cancel')}
          </button>
        </div>
  );

  if (!matchValue) {
    return <span className="text-gray-300 text-xs">—</span>;
  }

  // Block mode (row inspector): the thumbnail fills the field width with a
  // natural height instead of the fixed 40px grid swatch.
  const frameCls = block
    ? 'block w-full rounded border overflow-hidden hover:ring-2 hover:ring-gray-300 transition-all cursor-pointer'
    : 'flex-shrink-0 w-10 h-10 rounded border overflow-hidden hover:ring-2 hover:ring-gray-300 transition-all cursor-pointer';
  const imgCls = block ? 'w-full object-cover' : 'w-full h-full object-cover';
  const imgStyle = block ? { height: 'auto', maxHeight: 360, display: 'block' } : undefined;

  if (isDirectUrl) {
    const trimmed = matchValue.trim();
    return (
      <div className={block ? 'relative block w-full' : 'relative inline-block'}>
        <button
          onClick={() => onPreview?.({ src: trimmed, name: trimmed.split('/').pop()?.split('?')[0] || 'image' })}
          onDragOver={handleCellDragOver}
          onDragLeave={handleCellDragLeave}
          onDrop={handleCellDrop}
          className={`${frameCls} bg-gray-50`}
          style={dropHover ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent-tint)' } : { borderColor: '#e5e7eb' }}
          title={trimmed}
        >
          <img
            src={trimmed}
            alt=""
            className={imgCls}
            style={imgStyle}
            loading="lazy"
            onError={(e) => { e.currentTarget.style.opacity = '0.2'; }}
          />
        </button>
        {/* Fler adresser i samma cell: räknas, inte väljbara här (de är inte
            biblioteksbilder förrän de speglats). */}
        {extraCount > 0 && (
          <span
            className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center border border-white shadow-sm"
            style={{ background: 'var(--accent)', color: '#0a0a0a' }}
            title={t('cellMoreImages', extraCount)}
          >
            +{extraCount}
          </span>
        )}
      </div>
    );
  }

  if (matchedImage) {
    return (
      <div className={block ? 'relative block w-full' : 'relative inline-block'} ref={heroPickerRef}>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
        <button
          onClick={() => setShowInput(true)}
          data-cell-image
          onDragOver={handleCellDragOver}
          onDragLeave={handleCellDragLeave}
          onDrop={handleCellDrop}
          className={frameCls}
          style={dropHover ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent-tint)' } : { borderColor: '#e5e7eb' }}
          title={matchedImage.name}
        >
          <img
            src={matchedImage.src}
            alt={matchedImage.name}
            className={imgCls}
            style={imgStyle}
          />
        </button>
        {/* +N badge: this SKU+role has alternate images. Click to choose the hero. */}
        {altCount > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); setShowHeroPicker((v) => !v); }}
            className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center border border-white shadow-sm cursor-pointer"
            style={{ background: 'var(--accent)', color: '#0a0a0a' }}
            title={t('chooseHeroImage')}
          >
            +{altCount}
          </button>
        )}
        {showInput && renderPanel(true)}
        {showLibraryPicker && (
          <LibraryPickerModal
            onSelect={handleLibraryPick}
            onClose={() => setShowLibraryPicker(false)}
            initialRole={roleFilter}
            subtitle={matchField === 'category' ? t('libraryPickerTagWithCategory', matchValue) : t('libraryPickerTagWithSku', matchValue)}
          />
        )}
        {showHeroPicker && (
          <div className="absolute z-30 top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-2 w-56">
            <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5 px-0.5">{t('chooseHeroImage')}</div>
            <div className="grid grid-cols-4 gap-1.5">
              {candidates.map((c) => {
                const isHero = c.id === matchedImage.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => { setImageSelection(matchField, matchValue, roleFilter || '', c.id); setShowHeroPicker(false); }}
                    className="relative w-full aspect-square rounded overflow-hidden border"
                    style={isHero ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 1px var(--accent)' } : { borderColor: '#e5e7eb' }}
                    title={c.name}
                  >
                    <img src={c.src} alt={c.name} className="w-full h-full object-cover" />
                    {isHero && (
                      <span className="absolute bottom-0 right-0 text-[8px] leading-none px-0.5 py-px text-black" style={{ background: 'var(--accent)' }}>✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // No matched image — show upload/link options
  return (
    <div className="relative" onDragOver={handleCellDragOver} onDragLeave={handleCellDragLeave} onDrop={handleCellDrop}>
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />

      {!showInput ? (
        <div
          className={`flex items-center justify-center rounded border border-dashed cursor-pointer transition-colors group ${block ? 'w-full' : 'w-10 h-10'}`}
          style={dropHover
            ? { background: 'var(--accent-tint)', borderColor: 'var(--accent)', ...(block ? { height: 72 } : {}) }
            : { background: '#f9fafb', borderColor: '#e5e7eb', ...(block ? { height: 72 } : {}) }}
          onClick={() => setShowInput(true)}
          title={t('addImage')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={dropHover ? '' : 'text-gray-300 group-hover:text-gray-400'} style={dropHover ? { color: 'var(--accent)' } : undefined}>
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        renderPanel(false)
      )}

      {showLibraryPicker && (
        <LibraryPickerModal
          onSelect={handleLibraryPick}
          onClose={() => setShowLibraryPicker(false)}
          initialRole={roleFilter}
          subtitle={
            matchField === 'category'
              ? t('libraryPickerTagWithCategory', matchValue)
              : t('libraryPickerTagWithSku', matchValue)
          }
        />
      )}
    </div>
  );
}
