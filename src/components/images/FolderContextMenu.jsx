import { useState, useRef, useEffect } from 'react';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';
import { useT } from '../../i18n/useI18n';

export default function FolderContextMenu({ folderId, position, onClose, onNavigate }) {
  const t = useT();
  const [subMenu, setSubMenu] = useState(null); // 'type' | 'rename' | null
  const [renameValue, setRenameValue] = useState('');
  const ref = useRef(null);

  const folders = useImageStore((s) => s.folders);
  const renameFolder = useImageStore((s) => s.renameFolder);
  const removeFolder = useImageStore((s) => s.removeFolder);
  const updateFolderTypes = useImageStore((s) => s.updateFolderTypes);
  const addFolder = useImageStore((s) => s.addFolder);

  // Find folder to get current types
  const folder = findFolder(folders, folderId);
  const currentTypes = folder?.types || [];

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

  function handleRename() {
    if (renameValue.trim() && folder) {
      renameFolder(folderId, renameValue.trim());
      onClose();
    }
  }

  function handleDelete() {
    if (confirm(t('deleteFolderConfirm', folder?.name))) {
      removeFolder(folderId);
      onClose();
    }
  }

  function handleToggleType(type) {
    const next = currentTypes.includes(type)
      ? currentTypes.filter((t) => t !== type)
      : [...currentTypes, type];
    updateFolderTypes(folderId, next.length > 0 ? next : ['product']);
  }

  function handleNewSubfolder() {
    const name = prompt(t('subfolderNamePrompt'));
    if (name?.trim()) {
      addFolder(folderId, name.trim());
      onClose();
    }
  }

  if (!folder) return null;

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 py-1 w-56 text-[13px]"
      style={{ top: position.y, left: position.x }}
    >
      {subMenu === 'type' ? (
        <>
          <button
            onClick={() => setSubMenu(null)}
            className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 flex items-center gap-2"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
            {t('back')}
          </button>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1.5 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('imageTypes')}</div>
          {Object.entries(FOLDER_TYPES).map(([key, { label, color }]) => (
            <button
              key={key}
              onClick={() => handleToggleType(key)}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${color}`}>{label}</span>
              </div>
              {currentTypes.includes(key) && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-indigo-500">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </>
      ) : subMenu === 'rename' ? (
        <div className="px-3 py-2 space-y-2">
          <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('renameFolder')}</div>
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-100"
            autoFocus
            placeholder={folder.name}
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
        <>
          <button
            onClick={() => onNavigate?.(folderId)}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
            {t('open')}
          </button>
          <button
            onClick={() => { setRenameValue(folder.name); setSubMenu('rename'); }}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
            {t('rename')}
          </button>
          <button
            onClick={() => setSubMenu('type')}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between text-gray-700"
          >
            <div className="flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
              {t('changeType')}
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <button
            onClick={handleNewSubfolder}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2.5 text-gray-700"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /><line x1="12" y1="11" x2="12" y2="17" /><line x1="9" y1="14" x2="15" y2="14" /></svg>
            {t('newSubfolder')}
          </button>
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={handleDelete}
            className="w-full text-left px-3 py-2 hover:bg-red-50 flex items-center gap-2.5 text-red-500"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>
            {t('delete')}
          </button>
        </>
      )}

      {/* Current types display */}
      {subMenu !== 'type' && subMenu !== 'rename' && currentTypes.length > 0 && (
        <>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1.5 flex flex-wrap gap-1">
            {currentTypes.map((t) => {
              const ft = FOLDER_TYPES[t];
              return ft ? (
                <span key={t} className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${ft.color}`}>{ft.label}</span>
              ) : null;
            })}
          </div>
        </>
      )}
    </div>
  );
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
