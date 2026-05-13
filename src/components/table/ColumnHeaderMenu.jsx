import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';

// Right-click context menu mounted at absolute (x,y) coordinates over
// a table column header. Lets the user reclassify a column as
// Text / Image / Category and pick the appropriate detail (role / level),
// rename it, or delete it.
//
// Props:
//   header      — the header object at this column
//   colIndex    — column index (store expects this, not id)
//   position    — { x, y } in viewport coordinates
//   onUpdateType(colIndex, type, meta)
//   onRename(colIndex)     — triggers the existing title-edit mode
//   onRemove(colIndex)
//   onClose()

export default function ColumnHeaderMenu({
  header,
  colIndex,
  position,
  onUpdateType,
  onRename,
  onRemove,
  onClose,
}) {
  const t = useT();
  const ref = useRef(null);

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  function setType(type) {
    const patch = {};
    if (type === 'image-library') patch.imageRole = header.imageRole || 'main';
    if (type === 'category') patch.categoryLevel = header.categoryLevel || 1;
    if (type === 'price') patch.currency = header.currency || 'kr';
    onUpdateType(colIndex, type, patch);
  }

  function setRole(role) {
    onUpdateType(colIndex, 'image-library', { imageRole: role });
  }

  function setLevel(level) {
    onUpdateType(colIndex, 'category', { categoryLevel: level });
  }

  const typeOptions = [
    { value: 'text',          label: t('columnTypeText') },
    { value: 'image-library', label: t('columnTypeImage') },
    { value: 'category',      label: t('columnTypeCategory') },
    { value: 'price',         label: t('columnTypePrice') },
  ];

  return (
    <div
      ref={ref}
      className="fixed z-[200] bg-white border border-gray-200 rounded-lg shadow-xl text-[13px] w-64 py-1"
      style={{ left: position.x, top: position.y }}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider truncate">
        {header.name}
      </div>

      <div className="px-3 py-1.5">
        <div className="text-[11px] text-gray-500 mb-1">{t('columnTypeLabel')}</div>
        <select
          value={header.type || 'text'}
          onChange={(e) => setType(e.target.value)}
          className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
        >
          {typeOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {header.type === 'image-library' && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnImageRoleLabel')}</div>
          <select
            value={header.imageRole || 'main'}
            onChange={(e) => setRole(e.target.value)}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            {IMAGE_ROLE_GROUPS.map((g) => (
              <optgroup key={g.key} label={t(g.labelKey)}>
                {g.roles.map((role) => (
                  <option key={role} value={role}>
                    {t(IMAGE_ROLES[role].labelKey)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      {header.type === 'category' && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnCategoryLevelLabel')}</div>
          <select
            value={header.categoryLevel || 1}
            onChange={(e) => setLevel(parseInt(e.target.value, 10))}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            {[1, 2, 3, 4, 5].map((lvl) => (
              <option key={lvl} value={lvl}>{t('reviewLevelPrefix')} {lvl}</option>
            ))}
          </select>
        </div>
      )}

      {header.type === 'price' && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnCurrencyLabel')}</div>
          <select
            value={header.currency || 'kr'}
            onChange={(e) => onUpdateType(colIndex, 'price', { currency: e.target.value })}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            <option value="kr">kr (SEK/NOK/DKK)</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="$">$</option>
            <option value="€">€</option>
            <option value="£">£</option>
          </select>
        </div>
      )}

      <div className="border-t border-gray-100 my-1" />

      <button
        onClick={() => { onRename(colIndex); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
        {t('columnRename')}
      </button>

      <button
        onClick={() => { onRemove(colIndex); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6M14 11v6" />
        </svg>
        {t('columnDelete')}
      </button>
    </div>
  );
}
