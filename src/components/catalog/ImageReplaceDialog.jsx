import { useState, useMemo, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { resolveRole } from '../../utils/imageAnalyzer';
import { RoleBadge } from '../images/TagBadge';
import { useT } from '../../i18n/useI18n';

function collectAll(folders, parentPath = '') {
  let result = [];
  for (const f of folders) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    for (const img of f.images) result.push({ ...img, _folderId: f.id, _folderPath: path });
    if (f.children.length > 0) result = result.concat(collectAll(f.children, path));
  }
  return result;
}

export default function ImageReplaceDialog({ element, onReplace, onClose }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const customRoles = useImageStore((s) => s.customRoles);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState(() => element?.libraryRef?.role || null);
  const [showAllRoles, setShowAllRoles] = useState(!element?.libraryRef?.role);

  const currentRoleInfo = filterRole ? resolveRole(filterRole, customRoles, t) : null;

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const allImages = useMemo(() => collectAll(folders), [folders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = allImages;

    if (!showAllRoles && filterRole) {
      list = list.filter((img) => (img.tags?.roles || []).includes(filterRole));
    }
    if (q) {
      list = list.filter((img) => {
        if (img.name?.toLowerCase().includes(q)) return true;
        if ((img.tags?.skus || []).some((s) => String(s).toLowerCase().includes(q))) return true;
        if (img._folderPath?.toLowerCase().includes(q)) return true;
        return false;
      });
    }
    // Stable sort: current role first, then others
    if (showAllRoles && filterRole) {
      list = [...list].sort((a, b) => {
        const aHas = (a.tags?.roles || []).includes(filterRole) ? 0 : 1;
        const bHas = (b.tags?.roles || []).includes(filterRole) ? 0 : 1;
        return aHas - bHas;
      });
    }
    return list;
  }, [allImages, search, filterRole, showAllRoles]);

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center p-8"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="pl-panel-dark w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
        style={{ background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between flex-shrink-0" style={{ borderBottom: '1px solid var(--rule)' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: 18, fontWeight: 700 }}>{t('replaceImageTitle')}</h2>
            {element?.name && (
              <p className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 2 }}>{t('currentlyShowing', element.name)}</p>
            )}
          </div>
          <button onClick={onClose} className="pl-iconbtn" style={{ color: 'var(--fg-3)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-6 py-3 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('replaceImageSearch')}
            className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-gray-300"
            autoFocus
          />
          {filterRole && currentRoleInfo && (
            <div className="flex items-center gap-2">
              <RoleBadge role={filterRole} size="xs" />
              <button
                onClick={() => setShowAllRoles(!showAllRoles)}
                className="text-xs text-gray-500 hover:text-gray-800 underline"
              >
                {showAllRoles ? t('sameRoleFirst') : t('showAllRoles')}
              </button>
            </div>
          )}
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <p className="text-sm text-gray-400 italic text-center py-12">{t('noLibraryImages')}</p>
          ) : (
            <div className="grid grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {filtered.map((img) => {
                const roleKey = img.tags?.roles?.[0];
                const isCurrent = element?.libraryRef?.imageId === img.id;
                return (
                  <button
                    key={img.id}
                    onClick={() => { onReplace(img); onClose(); }}
                    disabled={isCurrent}
                    className={`group relative rounded-lg border overflow-hidden transition-all text-left ${isCurrent ? 'border-gray-300 opacity-50 cursor-default' : 'border-gray-200 hover:border-gray-400 hover:shadow-md'}`}
                    title={img.name}
                  >
                    <div className="aspect-square bg-gray-100">
                      <img src={img.src} alt={img.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-1.5 space-y-1">
                      <div className="text-[11px] text-gray-600 truncate">{img.name}</div>
                      {roleKey && <RoleBadge role={roleKey} size="xs" />}
                    </div>
                    {isCurrent && (
                      <div className="absolute top-1 right-1 bg-gray-900 text-white text-[9px] px-1.5 py-0.5 rounded-full font-medium">
                        ✓
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
