import { useState, useRef, useEffect, useMemo } from 'react';
import useImageStore from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';
import { ASSET_CATEGORIES } from '../../lib/assetCategories';
import { ensureFolder } from '../../lib/imageFolders';
import PixabaySearchModal from '../images/PixabaySearchModal';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import { useStudioEnhance } from '../../hooks/useStudioEnhance';

function collectFoldersByType(folders, type) {
  let result = [];
  for (const f of folders) {
    if (f.types?.includes(type)) result.push({ folder: f, parents: [] });
    if (f.children.length > 0) result = result.concat(collectFoldersByType(f.children, type));
  }
  return result;
}

function collectImages(folder) {
  let imgs = folder.images.map((img) => ({ ...img, _folderId: folder.id }));
  for (const c of folder.children) imgs = imgs.concat(collectImages(c));
  return imgs;
}

function ImageActionMenu({ image, position, onClose, onPlaceOnPage, onSetAsBackground }) {
  const t = useT();
  const ref = useRef(null);
  const { pct: studioPct, enhance: studioEnhance, revert: studioRevert } = useStudioEnhance();

  async function handleStudio() {
    const status = await studioEnhance(image);
    if (status !== 'error') onClose(); // 'ok' applied · 'quota' routed to /pricing
  }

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
      className="fixed z-50 py-1 w-48 text-[13px]"
      style={{ ...style, background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 12px 36px rgba(0,0,0,0.45)' }}
    >
      <button
        onClick={() => { onPlaceOnPage?.(image); onClose(); }}
        className="w-full text-left px-3 py-2 flex items-center gap-2.5"
        style={{ color: 'var(--fg)' }}
        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M12 8v8M8 12h8" />
        </svg>
        {t('placeOnPage')}
      </button>
      <button
        onClick={() => { onSetAsBackground?.(image); onClose(); }}
        className="w-full text-left px-3 py-2 flex items-center gap-2.5"
        style={{ color: 'var(--fg)' }}
        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        {t('setAsBackground')}
      </button>
      {studioPct !== null ? (
        <div className="w-full text-left px-3 py-2 flex items-center gap-2.5" style={{ color: 'var(--fg-2)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
          {t('enhancing', studioPct)}
        </div>
      ) : image.enhanced ? (
        <button
          onClick={() => { studioRevert(image); onClose(); }}
          className="w-full text-left px-3 py-2 flex items-center gap-2.5"
          style={{ color: 'var(--fg)' }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></svg>
          {t('revertEnhancement')}
        </button>
      ) : (
        <button
          onClick={handleStudio}
          title={t('studioBackdropHint')}
          className="w-full text-left px-3 py-2 flex items-center gap-2.5"
          style={{ color: 'var(--fg)' }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 3l1.9 4.3L18 9l-4.1 1.7L12 15l-1.9-4.3L6 9l4.1-1.7L12 3z" /></svg>
          {t('studioBackdrop')}
        </button>
      )}
    </div>
  );
}

function AssetGrid({ images, onPick, draggableData }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {images.map((img) => (
        <div
          key={`${img._folderId || ''}-${img.id}`}
          className="aspect-square overflow-hidden cursor-pointer transition-all"
          style={{ background: 'var(--bg-3)', border: '1px solid var(--rule)' }}
          title={img.name}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-catalog-asset', JSON.stringify(draggableData(img)));
            e.dataTransfer.effectAllowed = 'copy';
          }}
          onClick={(e) => onPick(img, { x: e.clientX, y: e.clientY })}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--accent)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--rule)'; }}
        >
          <img src={img.src} alt={img.name} className="w-full h-full object-cover" />
        </div>
      ))}
    </div>
  );
}

export default function CatalogAssetsPanel({ onPlaceOnPage, onSetAsBackground }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);
  const addImage = useImageStore((s) => s.addImage);
  const setFolderTypes = useImageStore((s) => s.setFolderTypes);
  const recentAssetIds = useImageStore((s) => s.recentAssetIds);
  const touchRecentAsset = useImageStore((s) => s.touchRecentAsset);

  const [activeCategory, setActiveCategory] = useState('all'); // 'recent' | 'all' | category key
  const [actionMenu, setActionMenu] = useState(null);
  const [showPixabay, setShowPixabay] = useState(false);
  const fileInputRef = useRef(null);

  // Sajtens skördade kandidater, om URL-importen lämnade några obesvarade
  // (kortet `mood-image-chooser`). Raden nedan finns bara medan frågan är
  // obesvarad — svarar hon (lägg till eller hoppa över) nollas preferensen och
  // raden försvinner för gott. Tips-kortet (capability `site-images`) är den
  // andra ingången; båda dispatchar samma event mot EN ruta i CatalogPage.
  const siteCandidates = useUiPrefsStore((s) => s.siteImageCandidates);
  const siteImageCount = siteCandidates?.images?.length || 0;

  // All images surfaced from any folder typed 'catalog'.
  const allAssets = useMemo(() => {
    const matched = collectFoldersByType(folders, 'catalog');
    return matched.flatMap((m) => collectImages(m.folder));
  }, [folders]);

  // Recent = recentAssetIds resolved against allAssets, in LRU order. Skip
  // entries that no longer exist (folder deleted etc.).
  const recentAssets = useMemo(() => {
    const byId = new Map(allAssets.map((a) => [a.id, a]));
    return recentAssetIds.map((id) => byId.get(id)).filter(Boolean);
  }, [allAssets, recentAssetIds]);

  // Filtered grid contents based on the active chip.
  const visibleAssets = useMemo(() => {
    if (activeCategory === 'recent') return recentAssets;
    if (activeCategory === 'all') return allAssets;
    return allAssets.filter((img) => (img.tags?.tags || []).includes(activeCategory));
  }, [allAssets, recentAssets, activeCategory]);

  function handleAction(image, source) {
    touchRecentAsset(image.id);
    if (source === 'place') onPlaceOnPage?.(image);
    else if (source === 'background') onSetAsBackground?.(image);
  }

  function handleFileUpload(e) {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const target = ensureFolder(folders, addFolder, 'Catalog Assets', { types: ['catalog'], setFolderTypes });
    // Default category for uploads = current chip if it's a real category,
    // else 'mood'. So if user filters to "Logos" and uploads, the file is
    // pre-tagged as 'logo' — matches their evident intent.
    const isRealCat = ASSET_CATEGORIES.some((c) => c.key === activeCategory);
    const cat = isRealCat ? activeCategory : 'mood';
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        addImage(target, {
          name: file.name,
          src: ev.target.result,
          tags: { roles: [], skus: [], categories: [], tags: [cat], autoTagged: false },
        });
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  }

  const draggableData = (img) => ({
    src: img.src,
    name: img.name,
    imageId: img.id,
    role: img.tags?.roles?.[0] || null,
    folderId: img._folderId || null,
  });

  // ── Chips ─────────────────────────────────────────────────────────
  const chips = [
    { key: 'recent', label: 'Recent',  count: recentAssets.length },
    { key: 'all',    label: 'All',     count: allAssets.length },
    ...ASSET_CATEGORIES.map((c) => ({
      key: c.key,
      label: c.label,
      count: allAssets.filter((img) => (img.tags?.tags || []).includes(c.key)).length,
    })),
  ];

  const emptyStateHint = (() => {
    if (activeCategory === 'recent') {
      return 'No recent assets yet — place or set as background from any category to populate.';
    }
    if (activeCategory === 'all') {
      return 'No assets yet. Use Upload or Pixabay above to add mood, logos, banners, textures, or frames.';
    }
    const meta = ASSET_CATEGORIES.find((c) => c.key === activeCategory);
    return meta
      ? `No ${meta.label.toLowerCase()} yet. ${meta.hint}. Use Upload or Pixabay above.`
      : 'No assets yet. Use Upload or Pixabay above.';
  })();

  return (
    <div data-assets-panel>
      {/* Header — Upload + Pixabay always available, even when panel empty */}
      <div className="flex items-center gap-1.5 mb-2.5">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="pl-mono pl-caps flex-1"
          style={{
            padding: '6px 8px',
            fontSize: 9,
            letterSpacing: '0.18em',
            background: 'var(--bg-3)',
            color: 'var(--fg-2)',
            border: '1px solid var(--rule-2)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
          title="Upload images to Catalog Assets"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          Upload
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={handleFileUpload}
        />
        <button
          onClick={() => setShowPixabay(true)}
          className="pl-mono pl-caps flex-1"
          style={{
            padding: '6px 8px',
            fontSize: 9,
            letterSpacing: '0.18em',
            background: 'var(--bg-3)',
            color: 'var(--fg-2)',
            border: '1px solid var(--rule-2)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
          title="Search Pixabay for mood, backgrounds, frames, textures"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          Pixabay
        </button>
      </div>

      {/* Sajtens egna bilder — EN tyst rad, aldrig en tredje knapp bredvid
          Upload/Pixabay. Den ligger där bilderna sedan hamnar, viskar (fg-3,
          samma storlek som chip-raden) och försvinner så fort hon svarat. */}
      {siteImageCount > 0 && (
        <button
          onClick={() => {
            // Samma event som tips-kortets `act` — rutan monteras i CatalogPage
            // så båda ingångarna öppnar EN ruta, inte var sin kopia.
            window.dispatchEvent(new CustomEvent('produlog:open-site-images'));
            setActiveCategory('mood');
          }}
          data-site-images-entry
          className="pl-mono pl-caps"
          style={{
            display: 'block', width: '100%', textAlign: 'left',
            fontSize: 9, letterSpacing: '0.16em', color: 'var(--fg-3)',
            padding: '5px 0', marginBottom: 8, cursor: 'pointer',
            borderBottom: '1px solid var(--rule)',
          }}
        >
          {t('siteImagesEntry')
            .replace('{n}', String(siteImageCount))
            .replace('{host}', siteCandidates?.host || t('siteImagesYourSite'))} →
        </button>
      )}

      {/* Category chips — wrap onto multiple rows in narrow panels so no
          chip gets clipped off the right edge. flex-wrap is simpler than a
          horizontal scroller and keeps every category one click away. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
        {chips.map((chip) => {
          const active = activeCategory === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => setActiveCategory(chip.key)}
              className="pl-mono pl-caps"
              style={{
                padding: '4px 8px',
                fontSize: 9,
                letterSpacing: '0.16em',
                background: active ? 'var(--accent-tint)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--fg-3)',
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {chip.label}
              {chip.count > 0 && (
                <span style={{ marginLeft: 4, opacity: 0.6 }}>{chip.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Grid or empty-state */}
      {visibleAssets.length === 0 ? (
        <div className="text-xs space-y-1.5" style={{ color: 'var(--fg-3)' }}>
          <p>{emptyStateHint}</p>
        </div>
      ) : (
        <>
          {/* When viewing All and we have recent items, show a small recent strip first. */}
          {activeCategory === 'all' && recentAssets.length > 0 && (
            <div className="mb-3">
              <p className="pl-mono pl-caps" style={{ fontSize: 9, letterSpacing: '0.22em', color: 'var(--fg-3)', marginBottom: 6 }}>
                Recent
              </p>
              <AssetGrid
                images={recentAssets.slice(0, 8)}
                onPick={(img, position) => setActionMenu({ image: img, position })}
                draggableData={draggableData}
              />
              <div style={{ height: 1, background: 'var(--rule)', margin: '12px 0' }} />
            </div>
          )}
          <AssetGrid
            images={visibleAssets.slice(0, 40)}
            onPick={(img, position) => setActionMenu({ image: img, position })}
            draggableData={draggableData}
          />
          {visibleAssets.length > 40 && (
            <p className="text-2xs mt-2 text-center" style={{ color: 'var(--fg-3)' }}>
              {t('moreInLibrary')?.replace('{0}', visibleAssets.length - 40) ?? `${visibleAssets.length - 40} more in library`}
            </p>
          )}
        </>
      )}

      {actionMenu && (
        <ImageActionMenu
          image={actionMenu.image}
          position={actionMenu.position}
          onClose={() => setActionMenu(null)}
          onPlaceOnPage={(img) => handleAction(img, 'place')}
          onSetAsBackground={(img) => handleAction(img, 'background')}
        />
      )}

      {showPixabay && (
        <PixabaySearchModal
          mode="library"
          onClose={() => setShowPixabay(false)}
          onPick={(payload) => {
            const target = ensureFolder(folders, addFolder, 'Catalog Assets', { types: ['catalog'], setFolderTypes });
            const cat = payload.category || 'mood';
            addImage(target, {
              name: payload.name,
              src: payload.src,
              source: payload.source,
              sourceId: payload.sourceId,
              fetchedAt: payload.fetchedAt,
              naturalWidth: payload.width,
              naturalHeight: payload.height,
              tags: { roles: [], skus: [], categories: [], tags: [cat], autoTagged: false },
            });
            // Switch chip to the category we just added to so the user
            // sees their new asset immediately.
            setActiveCategory(cat);
          }}
        />
      )}

    </div>
  );
}
