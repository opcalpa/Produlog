import { useMemo, useRef, useState } from 'react';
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

// Any http(s) URL. The column is already typed as image-library, so we
// trust the intent and let the <img> element deal with a broken src via
// onError. Unsplash-style URLs (no file extension, big query strings)
// would otherwise fail a strict regex.
const URL_RE = /^https?:\/\/\S+$/i;

export default function ImageLibraryCell({ matchValue, folderId, matchField = 'sku', roleFilter, onPreview }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const addImage = useImageStore((s) => s.addImage);
  const tagImageWithSku = useImageStore((s) => s.tagImageWithSku);
  const tagImageWithCategory = useImageStore((s) => s.tagImageWithCategory);
  const [showInput, setShowInput] = useState(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [dropHover, setDropHover] = useState(false);
  const fileRef = useRef(null);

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
    const reader = new FileReader();
    reader.onload = () => addToLibrary(reader.result, file.name);
    reader.readAsDataURL(file);
  }

  function handleLibraryPick(img) {
    if (!matchValue) return;
    if (matchField === 'category') tagImageWithCategory(img.id, matchValue);
    else tagImageWithSku(img.id, matchValue);
    setShowInput(false);
  }

  // If the cell value IS a direct image URL (from CSV columns marked as
  // image-library), render it straight away without a library lookup.
  const isDirectUrl = typeof matchValue === 'string' && URL_RE.test(matchValue.trim());

  const matchedImage = useMemo(() => {
    if (!matchValue || isDirectUrl) return null;

    // Collect images either from a specific folder or across the whole library (sentinel '__all__')
    let allImages;
    if (!folderId || folderId === '__all__') {
      allImages = [];
      function walk(list) {
        for (const f of list) {
          allImages.push(...f.images);
          if (f.children?.length) walk(f.children);
        }
      }
      walk(folders);
    } else {
      const folder = findFolder(folders, folderId);
      if (!folder) return null;
      allImages = collectFromFolder(folder);
    }

    const valueLower = matchValue.toLowerCase();

    // Try exact tag + role match first (if roleFilter is set)
    if (roleFilter) {
      for (const img of allImages) {
        if (!img.tags) continue;
        if (!(img.tags.roles || []).includes(roleFilter)) continue;
        if (matchField === 'sku' && (img.tags.skus || []).includes(matchValue)) return img;
        if (matchField === 'category' && (img.tags.categories || []).includes(matchValue)) return img;
      }
    }

    // Try exact tag match (any role)
    for (const img of allImages) {
      if (!img.tags) continue;
      if (matchField === 'sku' && (img.tags.skus || []).includes(matchValue)) return img;
      if (matchField === 'category' && (img.tags.categories || []).includes(matchValue)) return img;
    }

    // Fallback: fuzzy filename match
    for (const img of allImages) {
      const nameLower = img.name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]/g, ' ');
      if (nameLower.includes(valueLower) || valueLower.includes(nameLower)) return img;
    }

    return null;
  }, [folders, matchValue, folderId, matchField, roleFilter]);

  function addToLibrary(src, name) {
    if (!folderId || !matchValue) return;
    const tags = matchField === 'category'
      ? { categories: [matchValue], autoTagged: false }
      : { skus: [matchValue], autoTagged: false };
    addImage(folderId, { name, src, tags });
    setShowInput(false);
    setUrlValue('');
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => addToLibrary(reader.result, file.name);
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleUrlSubmit() {
    if (!urlValue.trim()) return;
    const name = urlValue.split('/').pop()?.split('?')[0] || 'image';
    addToLibrary(urlValue.trim(), name);
  }

  if (!matchValue) {
    return <span className="text-gray-300 text-xs">—</span>;
  }

  if (isDirectUrl) {
    const trimmed = matchValue.trim();
    return (
      <button
        onClick={() => onPreview?.({ src: trimmed, name: trimmed.split('/').pop()?.split('?')[0] || 'image' })}
        onDragOver={handleCellDragOver}
        onDragLeave={handleCellDragLeave}
        onDrop={handleCellDrop}
        className="flex-shrink-0 w-10 h-10 rounded border overflow-hidden hover:ring-2 hover:ring-gray-300 transition-all cursor-pointer bg-gray-50"
        style={dropHover ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent-tint)' } : { borderColor: '#e5e7eb' }}
        title={trimmed}
      >
        <img
          src={trimmed}
          alt=""
          className="w-full h-full object-cover"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.opacity = '0.2'; }}
        />
      </button>
    );
  }

  if (matchedImage) {
    return (
      <button
        onClick={() => onPreview?.(matchedImage)}
        onDragOver={handleCellDragOver}
        onDragLeave={handleCellDragLeave}
        onDrop={handleCellDrop}
        className="flex-shrink-0 w-10 h-10 rounded border overflow-hidden hover:ring-2 hover:ring-gray-300 transition-all cursor-pointer"
        style={dropHover ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent-tint)' } : { borderColor: '#e5e7eb' }}
        title={matchedImage.name}
      >
        <img
          src={matchedImage.src}
          alt={matchedImage.name}
          className="w-full h-full object-cover"
        />
      </button>
    );
  }

  // No matched image — show upload/link options
  return (
    <div className="relative" onDragOver={handleCellDragOver} onDragLeave={handleCellDragLeave} onDrop={handleCellDrop}>
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />

      {!showInput ? (
        <div
          className="flex items-center justify-center w-10 h-10 rounded border border-dashed cursor-pointer transition-colors group"
          style={dropHover
            ? { background: 'var(--accent-tint)', borderColor: 'var(--accent)' }
            : { background: '#f9fafb', borderColor: '#e5e7eb' }}
          onClick={() => setShowInput(true)}
          title={t('addImage')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={dropHover ? '' : 'text-gray-300 group-hover:text-gray-400'} style={dropHover ? { color: 'var(--accent)' } : undefined}>
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      ) : (
        <div className="absolute z-20 top-0 left-0 bg-white border border-gray-200 rounded-lg shadow-lg p-2 w-52 space-y-1.5">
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
          <button
            onClick={() => { setShowInput(false); setUrlValue(''); }}
            className="w-full text-xs text-gray-400 hover:text-gray-600 py-0.5"
          >
            {t('cancel')}
          </button>
        </div>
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
