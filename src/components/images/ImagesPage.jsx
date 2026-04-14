import { useState } from 'react';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import FolderView from './FolderView';
import TableView from './TableView';
import ImagePreviewModal from './ImagePreviewModal';
import ImageLibraryGuide from './ImageLibraryGuide';
import RoleManagerModal from './RoleManagerModal';
import { useT } from '../../i18n/useI18n';
import RoleSelect from './RoleSelect';

export default function ImagesPage() {
  const t = useT();
  const viewMode = useUiPrefsStore((s) => s.imageViewMode);
  const imageFilter = useUiPrefsStore((s) => s.imageFilter);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const setViewMode = (v) => setPref('imageViewMode', v);
  const setImageFilter = (updater) => {
    const next = typeof updater === 'function' ? updater(imageFilter) : updater;
    setPref('imageFilter', next);
  };
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [showRoleManager, setShowRoleManager] = useState(false);
  const folders = useImageStore((s) => s.folders);
  const addFolder = useImageStore((s) => s.addFolder);

  function handleAddFolder() {
    const name = prompt(t('newRootFolderPrompt'));
    if (name?.trim()) addFolder(currentFolderId || null, name.trim());
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-gray-900">{t('images')}</h1>
          <ImageLibraryGuide />
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowRoleManager(true)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5"
            title={t('manageRoles')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            {t('rolesButton')}
          </button>
          <button
            onClick={handleAddFolder}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
            {t('newFolder')}
          </button>

          {/* View toggle */}
          <div className="flex border border-gray-300 rounded-md overflow-hidden">
            <button
              onClick={() => setViewMode('folders')}
              className={`px-3 py-1.5 text-sm ${viewMode === 'folders' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              title={t('folderView')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-sm ${viewMode === 'table' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              title={t('tableView')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Filter bar — folder view only */}
      {viewMode === 'folders' && (
        <div className="bg-white border-b border-gray-100 px-6 py-2 flex items-center gap-3 flex-shrink-0">
          <input
            type="text"
            placeholder={t('searchImages')}
            value={imageFilter.search}
            onChange={(e) => setImageFilter((f) => ({ ...f, search: e.target.value }))}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gray-300 w-56"
          />
          <RoleSelect
            value={imageFilter.role}
            onChange={(val) => setImageFilter((f) => ({ ...f, role: val }))}
            includeEmpty={true}
            emptyLabel={t('allRoles')}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-gray-300"
          />
          {(imageFilter.search || imageFilter.role) && (
            <button
              onClick={() => setImageFilter({ search: '', role: '' })}
              className="text-xs text-gray-400 hover:text-gray-600"
            >
              {t('clearFilter')}
            </button>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {viewMode === 'folders' ? (
          <FolderView
            currentFolderId={currentFolderId}
            onNavigate={setCurrentFolderId}
            onPreview={setPreviewImage}
            imageFilter={imageFilter}
          />
        ) : (
          <TableView onPreview={setPreviewImage} />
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
