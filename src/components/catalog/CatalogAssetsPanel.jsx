import { useState, useRef, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push(f);
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

function collectImages(folder) {
  let imgs = [...folder.images];
  for (const c of folder.children) imgs = imgs.concat(collectImages(c));
  return imgs;
}

function ImageActionMenu({ image, position, onClose, onPlaceOnPage, onSetAsBackground }) {
  const t = useT();
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const style = {
    top: Math.min(position.y, window.innerHeight - 120),
    left: Math.min(position.x, window.innerWidth - 200),
  };

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 py-1 w-48 text-[13px]"
      style={style}
    >
      <button
        onClick={() => { onPlaceOnPage?.(image); onClose(); }}
        className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M12 8v8M8 12h8" />
        </svg>
        {t('placeOnPage')}
      </button>
      <button
        onClick={() => { onSetAsBackground?.(image); onClose(); }}
        className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        {t('setAsBackground')}
      </button>
    </div>
  );
}

export default function CatalogAssetsPanel({ onPlaceOnPage, onSetAsBackground }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const catalogFolders = collectFoldersByType(folders, 'catalog');
  const [actionMenu, setActionMenu] = useState(null);

  const allImages = catalogFolders.flatMap((f) => collectImages(f));

  if (allImages.length === 0) {
    return (
      <div className="text-xs text-gray-400 space-y-2">
        <p>{t('noAssetsYet')}</p>
        <p className="text-2xs">
          {t('assetsHelp')}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-2xs text-gray-400 mb-2">
        {t('clickAssetHelp')}
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {allImages.slice(0, 20).map((img) => (
          <div
            key={img.id}
            className="aspect-square rounded-lg border border-gray-100 overflow-hidden cursor-pointer hover:ring-2 hover:ring-indigo-300 transition-all"
            title={img.name}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-catalog-asset', JSON.stringify({
                src: img.src,
                name: img.name,
                imageId: img.id,
                role: img.tags?.roles?.[0] || null,
                folderId: img._folderId || null,
              }));
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={(e) => setActionMenu({ image: img, position: { x: e.clientX, y: e.clientY } })}
          >
            <img src={img.src} alt={img.name} className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
      {allImages.length > 20 && (
        <p className="text-2xs text-gray-400 mt-1.5 text-center">
          {t('moreInLibrary').replace('{0}', allImages.length - 20)}
        </p>
      )}

      {actionMenu && (
        <ImageActionMenu
          image={actionMenu.image}
          position={actionMenu.position}
          onClose={() => setActionMenu(null)}
          onPlaceOnPage={onPlaceOnPage}
          onSetAsBackground={onSetAsBackground}
        />
      )}
    </div>
  );
}
