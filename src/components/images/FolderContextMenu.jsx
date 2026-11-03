import { useState, useRef, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { IMAGE_ROLES, resolveRole } from '../../utils/imageAnalyzer';
import { useT } from '../../i18n/useI18n';
import { notice } from '../../lib/notice';
import { askConfirm, askText } from '../../lib/ask';

export default function FolderContextMenu({ folderId, position, onClose, onNavigate }) {
  const t = useT();
  const [subMenu, setSubMenu] = useState(null); // 'role' | 'rename' | 'apply' | null
  const [renameValue, setRenameValue] = useState('');
  const ref = useRef(null);

  const folders = useImageStore((s) => s.folders);
  const customRoles = useImageStore((s) => s.customRoles);
  const renameFolder = useImageStore((s) => s.renameFolder);
  const removeFolder = useImageStore((s) => s.removeFolder);
  const updateFolderDefaults = useImageStore((s) => s.updateFolderDefaults);
  const applyFolderDefaults = useImageStore((s) => s.applyFolderDefaults);
  const addFolder = useImageStore((s) => s.addFolder);

  const folder = findFolder(folders, folderId);
  const defaults = folder?.defaults || { roles: [], skus: [], categories: [], tags: [] };
  const currentRoles = defaults.roles || [];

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

  async function handleDelete() {
    if (await askConfirm({ title: t('deleteFolderConfirm', folder?.name), confirmLabel: t('askDelete'), danger: true })) {
      removeFolder(folderId);
      onClose();
    }
  }

  function handleToggleRole(role) {
    const next = currentRoles.includes(role)
      ? currentRoles.filter((r) => r !== role)
      : [...currentRoles, role];
    updateFolderDefaults(folderId, { roles: next });
  }

  function handleApply(mode) {
    const n = applyFolderDefaults(folderId, mode);
    onClose();
    if (n > 0) {
      notice(mode === 'overwrite' ? t('appliedOverwrite', n) : t('appliedFill', n));
    }
  }

  async function handleNewSubfolder() {
    const name = await askText({ title: t('subfolderNamePrompt'), confirmLabel: t('askCreateFolder') });
    if (name) {
      addFolder(folderId, name);
      onClose();
    }
  }

  if (!folder) return null;

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 py-1 w-60 text-[13px]"
      style={{ top: position.y, left: position.x }}
    >
      {subMenu === 'role' ? (
        <>
          <button
            onClick={() => setSubMenu(null)}
            className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 flex items-center gap-2"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
            {t('back')}
          </button>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1.5 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('standardRole')}</div>
          {Object.entries(IMAGE_ROLES).filter(([k]) => k !== 'other').map(([key, { labelKey, color }]) => (
            <button
              key={key}
              onClick={() => handleToggleRole(key)}
              className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center justify-between"
            >
              <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${color}`}>{t(labelKey)}</span>
              {currentRoles.includes(key) && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </>
      ) : subMenu === 'apply' ? (
        <>
          <button
            onClick={() => setSubMenu(null)}
            className="w-full text-left px-3 py-2 text-gray-500 hover:bg-gray-50 flex items-center gap-2"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
            {t('back')}
          </button>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1.5 text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('applyDefaults')}</div>
          <button
            onClick={() => handleApply('fill')}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 text-gray-700"
          >
            <div className="font-medium">{t('fillEmpty')}</div>
            <div className="text-2xs text-gray-400">{t('fillEmptyDesc')}</div>
          </button>
          <button
            onClick={() => handleApply('overwrite')}
            className="w-full text-left px-3 py-2 hover:bg-red-50 text-gray-700"
          >
            <div className="font-medium">{t('overwriteAll')}</div>
            <div className="text-2xs text-gray-400">{t('overwriteAllDesc')}</div>
          </button>
        </>
      ) : subMenu === 'rename' ? (
        <div className="px-3 py-2 space-y-2">
          <div className="text-2xs uppercase tracking-wider text-gray-400 font-semibold">{t('renameFolder')}</div>
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-gray-300 focus:ring-1 focus:ring-gray-200"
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
            onClick={() => setSubMenu('role')}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between text-gray-700"
          >
            <div className="flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
              {t('standardRole')}
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
          </button>
          <button
            onClick={() => setSubMenu('apply')}
            className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between text-gray-700"
          >
            <div className="flex items-center gap-2.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12" /></svg>
              {t('applyToAllImages')}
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

      {/* Current default roles display */}
      {!subMenu && currentRoles.length > 0 && (
        <>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-1.5 flex flex-wrap gap-1">
            {currentRoles.map((r) => {
              const info = resolveRole(r, customRoles, t);
              return info ? (
                <span key={r} className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${info.color}`}>{info.label}</span>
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
