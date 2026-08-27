import { useState, useMemo, useEffect } from 'react';
import useImageStore from '../../store/useImageStore';
import { resolveRole } from '../../utils/imageAnalyzer';
import { RoleBadge } from './TagBadge';
import { useT } from '../../i18n/useI18n';

function collectAll(folders, parentPath = '') {
  let result = [];
  for (const f of folders) {
    const path = parentPath ? `${parentPath} / ${f.name}` : f.name;
    for (const img of f.images) result.push({ ...img, _folderPath: path });
    if (f.children?.length) result = result.concat(collectAll(f.children, path));
  }
  return result;
}

/**
 * Generic library picker. Used by the product table image cells and form-view
 * image fields to bridge "Bilder" and "Tabeller" — the DAM premise.
 *
 * Props:
 *   onSelect(img)   — required, called with the picked library image
 *   onClose()       — required
 *   initialRole     — optional, pre-applies a role filter
 *   title           — optional header text
 *   subtitle        — optional sub-header (e.g. "Tagga med SKU SK666")
 *   headerExtra     — optional node under the title, för anropare som ÄR ett av
 *                     flera val (Add → Bild: bibliotek · ladda upp · URL). Utan
 *                     den låg växlaren i den anropande dialogen och renderades
 *                     aldrig, eftersom biblioteket ersätter hela dialogen —
 *                     alltså syntes bara dörr 1 och de andra två gick inte att nå.
 */
export default function LibraryPickerModal({ onSelect, onClose, initialRole = null, title, subtitle, headerExtra = null }) {
  const t = useT();
  const folders = useImageStore((s) => s.folders);
  const customRoles = useImageStore((s) => s.customRoles);
  const [search, setSearch] = useState('');
  // Rollfiltret sätts EN gång av anroparen (`initialRole`) och ändras aldrig
  // härifrån — användaren växlar i stället mellan "bara den här rollen" och
  // "alla, den här först" via showAllRoles. Setter borttagen 2026-08-27; den
  // var död kod som såg ut som en glömd funktion.
  const [filterRole] = useState(initialRole);
  const [showAllRoles, setShowAllRoles] = useState(!initialRole);

  const currentRoleInfo = filterRole ? resolveRole(filterRole, customRoles, t) : null;

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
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
        if ((img.tags?.categories || []).some((c) => String(c).toLowerCase().includes(q))) return true;
        if (img._folderPath?.toLowerCase().includes(q)) return true;
        return false;
      });
    }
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
      data-library-picker
      className="fixed inset-0 z-[55] bg-black/50 flex items-center justify-center p-8"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {title || t('libraryPickerTitle')}
            </h2>
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
            {headerExtra && <div className="mt-2.5">{headerExtra}</div>}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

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

        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <p className="text-sm text-gray-400 italic text-center py-12">{t('noLibraryImages')}</p>
          ) : (
            <div className="grid grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {filtered.map((img) => {
                const roleKey = img.tags?.roles?.[0];
                return (
                  <button
                    key={img.id}
                    onClick={() => { onSelect(img); onClose(); }}
                    className="group relative rounded-lg border border-gray-200 hover:border-gray-400 hover:shadow-md overflow-hidden transition-all text-left"
                    title={img.name}
                  >
                    <div className="aspect-square bg-gray-100">
                      <img src={img.src} alt={img.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-1.5 space-y-1">
                      <div className="text-[11px] text-gray-600 truncate">{img.name}</div>
                      {roleKey && <RoleBadge role={roleKey} size="xs" />}
                    </div>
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
