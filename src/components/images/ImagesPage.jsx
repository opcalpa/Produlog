import { useState } from 'react';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import FolderView from './FolderView';
import TableView from './TableView';
import CoverageView from './CoverageView';
import ProductImagesView from './ProductImagesView';
import ImagePreviewModal from './ImagePreviewModal';
import ImageLibraryGuide from './ImageLibraryGuide';
import RoleManagerModal from './RoleManagerModal';
import { useT } from '../../i18n/useI18n';
import RoleSelect from './RoleSelect';
import { askText } from '../../lib/ask';

export default function ImagesPage() {
  const t = useT();
  const viewMode = useUiPrefsStore((s) => s.imageViewMode);
  // Sidans läge: Produkter (standard) | Mappar | täckning per roll (nås från Produkter).
  const imageFilter = useUiPrefsStore((s) => s.imageFilter);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const setViewMode = (v) => setPref('imageViewMode', v);
  const pageView = useUiPrefsStore((s) => s.imagesView);
  const setPageView = (v) => setPref('imagesView', v);
  const inFolders = pageView === 'folders';
  const setImageFilter = (updater) => {
    const next = typeof updater === 'function' ? updater(imageFilter) : updater;
    setPref('imageFilter', next);
  };
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [showRoleManager, setShowRoleManager] = useState(false);
  const addFolder = useImageStore((s) => s.addFolder);
  const trashCount = useImageStore((s) => s.getTrashedImages().length);
  const isTrashView = imageFilter.view === 'trash';

  async function handleAddFolder() {
    const name = await askText({ title: t('newRootFolderPrompt'), confirmLabel: t('askCreateFolder') });
    if (name) addFolder(currentFolderId || null, name);
  }

  return (
    <div className="pl-panel-dark h-full flex flex-col overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <div
        className="px-6 flex items-center justify-between flex-shrink-0"
        style={{ height: 56, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)' }}
      >
        <div className="flex items-center gap-4">
          <h1 className="pl-display" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.025em', margin: 0 }}>
            {t('images')}
          </h1>
          <ImageLibraryGuide />
        </div>
        <div className="flex items-center gap-2">
          {inFolders && (<>
          <button
            onClick={() => setShowRoleManager(true)}
            className="pl-btn pl-btn-line pl-btn-caps"
            style={{ fontSize: 10 }}
            title={t('manageRoles')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            {t('rolesButton')}
          </button>
          <button
            onClick={handleAddFolder}
            className="pl-btn pl-btn-line pl-btn-caps"
            style={{ fontSize: 10 }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
            {t('newFolder')}
          </button>

          {/* View toggle */}
          <div className="pl-segmented">
            <button
              onClick={() => setViewMode('folders')}
              className={viewMode === 'folders' ? 'active' : ''}
              title={t('libFolderGrid')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={viewMode === 'table' ? 'active' : ''}
              title={t('libFolderList')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
          </div>
          </>)}

          {/* Produkter först; mappar, roller och lista är Avancerat (specen §3). */}
          <div className="pl-segmented" data-images-view data-tour="images-view">
            <button onClick={() => setPageView('products')} className={pageView !== 'folders' ? 'active' : ''}>
              {t('libViewProducts')}
            </button>
            <button onClick={() => setPageView('folders')} className={inFolders ? 'active' : ''}>
              {t('libViewFolders')}
            </button>
          </div>
        </div>
      </div>

      {/* Filter bar — folder view only */}
      {inFolders && viewMode !== 'table' && (
        <div
          className="px-6 py-2 flex items-center gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)' }}
        >
          <input
            type="text"
            placeholder={t('searchImages')}
            value={imageFilter.search}
            onChange={(e) => setImageFilter((f) => ({ ...f, search: e.target.value }))}
            className="pl-mono"
            style={{
              fontSize: 11,
              color: 'var(--fg)',
              background: 'var(--bg-3)',
              border: '1px solid var(--rule-2)',
              padding: '7px 12px',
              outline: 'none',
              width: 224,
            }}
          />
          <RoleSelect
            value={imageFilter.role}
            onChange={(val) => setImageFilter((f) => ({ ...f, role: val }))}
            includeEmpty={true}
            emptyLabel={t('allRoles')}
            className="pl-mono border px-3 py-1.5 text-xs"
          />
          {(imageFilter.search || imageFilter.role) && (
            <button
              onClick={() => setImageFilter((f) => ({ ...f, search: '', role: '' }))}
              className="pl-mono pl-caps"
              style={{ fontSize: 9, color: 'var(--fg-3)' }}
            >
              {t('clearFilter')}
            </button>
          )}
          {/* Trash toggle — global, folder-agnostic. */}
          <button
            onClick={() => {
              if (!isTrashView) setCurrentFolderId(null); // Trash is global — leave the folder context
              setImageFilter((f) => ({ ...f, view: isTrashView ? 'active' : 'trash' }));
            }}
            className="pl-mono pl-caps"
            style={{
              marginLeft: 'auto',
              fontSize: 10,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 11px',
              border: '1px solid ' + (isTrashView ? 'var(--accent)' : 'var(--rule-2)'),
              color: isTrashView ? 'var(--accent)' : 'var(--fg-2)',
              background: isTrashView ? 'var(--accent-tint)' : 'transparent',
            }}
            title={t('trash')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" /><path d="M14 11v6" />
            </svg>
            {isTrashView ? t('exitTrash') : t('trash')}
            {trashCount > 0 && (
              <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: isTrashView ? 'var(--accent)' : 'var(--rule-2)', color: isTrashView ? 'var(--bg)' : 'var(--fg)' }}>
                {trashCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-6" style={{ background: 'var(--bg)' }}>
        {pageView === 'coverage' ? (
          <>
            <button
              type="button"
              onClick={() => setPageView('products')}
              style={{ padding: 0, border: 0, background: 'none', color: 'var(--fg-3)', fontSize: 12, cursor: 'pointer', marginBottom: 16 }}
            >
              {t('libBackToProducts')}
            </button>
            <CoverageView onPreview={setPreviewImage} />
          </>
        ) : !inFolders ? (
          <ProductImagesView onPreview={setPreviewImage} onShowCoverage={() => setPageView('coverage')} />
        ) : viewMode === 'table' ? (
          <TableView onPreview={setPreviewImage} />
        ) : (
          <FolderView
            currentFolderId={currentFolderId}
            onNavigate={setCurrentFolderId}
            onPreview={setPreviewImage}
            imageFilter={imageFilter}
          />
        )}
      </div>

      {/* Image preview modal */}
      {previewImage && (
        <ImagePreviewModal
          image={previewImage}
          onClose={() => setPreviewImage(null)}
        />
      )}

      {showRoleManager && (
        <RoleManagerModal onClose={() => setShowRoleManager(false)} />
      )}
    </div>
  );
}
