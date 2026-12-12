import { COLUMN_TYPES, columnTypeIdOf } from '../../lib/columnTypes';
import { COLLECTION_ROLE } from '../../lib/collectionColumns';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n/useI18n';
import { IMAGE_ROLES, IMAGE_ROLE_GROUPS } from '../../utils/imageAnalyzer';
import { CATEGORY_ROLES, categoryLevelLabel, isCategoryRole, levelOfRole } from '../../lib/categoryLevels';
import { ACCESSORY_ROLE, isAccessoryRole } from '../../lib/accessoryColumns';
import { CLAMPABLE_TYPES } from './cellDisplay';

// Curated column-marker palette — muted tones that tint without shouting
// (the data must stay readable through the tint). Shared with the group tab.
export const COLUMN_COLORS = ['#8fb4d9', '#9ec9a8', '#e3c98f', '#dba3a3', '#b5a8d6', '#a8cfd0'];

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
  onSetRole,
  onRename,
  onHide,
  hideCount = 1,
  onRemove,
  onImportUrls,
  sortDirection,
  onSortDir,
  isPinned,
  onTogglePin,
  filterValue,
  onFilterChange,
  onSetColor,
  onSetTextDisplay,
  // column-groups skiva 4 (alla valfria — grupper tvingas aldrig)
  canGroupSelection = 0,   // >0 = antal markerade att gruppera under denna kolumn
  onGroupSelected,
  isGroupedMember = false, // denna kolumn har groupOf → kan lämna gruppen
  onUngroup,
  hasGroupChildren = false, // denna kolumn är parent för en manuell grupp
  onDissolveGroup,
  onClose,
}) {
  const t = useT();
  const ref = useRef(null);
  const [pos, setPos] = useState(position);

  // Håll menyn inom skärmen, samma räkning som GroupMenu (ColumnGroupTab).
  // Mätt 2026-11-23: 469 px hög, så i ett 520 px högt fönster hamnade Byt
  // namn, Dölj och Ta bort under kanten. Menyn är nu högst skärmhöjden minus
  // 16 px och rullar själv; den här räkningen flyttar upp den när den annars
  // skulle sticka ut. Räknas om när kolumnen ändras, för att menyn växer
  // när sorten byts till Kategori (kort tbl-ux-rond-2026-11-23-smaskav, punkt 1).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(position.x, window.innerWidth - r.width - 8));
    const y = Math.max(8, Math.min(position.y, window.innerHeight - r.height - 8));
    if (x !== pos.x || y !== pos.y) setPos({ x, y });
  }, [position.x, position.y, pos.x, pos.y, header]);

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

  // A column is "Category" when it carries a category level role. Category is
  // backed by a role under the hood (so the auto-derived table + Group by read
  // one signal), but it's presented here as a first-class column TYPE.
  const isCat = isCategoryRole(header.role);
  // Accessory is likewise a role-backed TYPE: the cell data stays text
  // (comma-separated parent refs), the role is the single signal readers use.
  const isAcc = isAccessoryRole(header.role);

  function setType(type) {
    if (type === 'collection') {
      if (header.type !== 'text') onUpdateType(colIndex, 'text', {});
      onSetRole?.(COLLECTION_ROLE);
      return;
    }
    if (type === 'accessory') {
      if (!isAcc && header.type !== 'text') onUpdateType(colIndex, 'text', {});
      onSetRole?.(ACCESSORY_ROLE);
      return;
    }
    if (type === 'category') {
      // Category values are text, so reset a non-text column's data type first,
      // then tag it. Default to Main (level 1); the dependent "Category level"
      // select below changes which level.
      if (!isCat && header.type !== 'text') onUpdateType(colIndex, 'text', {});
      onSetRole?.(isCat ? header.role : 'category-1');
      return;
    }
    // updateHeaderType rebuilds the header from scratch, so any category role
    // is dropped automatically when switching to a non-category type.
    const patch = {};
    if (type === 'image-library') patch.imageRole = header.imageRole || 'main';
    if (type === 'price') patch.currency = header.currency || 'kr';
    if (type === 'date') patch.dateFormat = header.dateFormat || 'YYYY-MM-DD';
    onUpdateType(colIndex, type, patch);
  }

  function setRole(role) {
    onUpdateType(colIndex, 'image-library', { imageRole: role });
  }

  // Sorterna ur den enda listan (kort tbl-column-types-one-list).
  const typeOptions = COLUMN_TYPES.map((c) => ({ value: c.id, label: t(c.label) }));
  const typeValue = columnTypeIdOf(header);

  // Portal to <body> so the menu escapes the table's stacking/overflow context
  // — otherwise the neighbouring category table's sticky header paints over it.
  return createPortal(
    <div
      ref={ref}
      className="pl-grid-menu fixed z-[200] border rounded-lg text-[13px] w-64 py-1"
      style={{ left: pos.x, top: pos.y, maxHeight: 'calc(100vh - 16px)', overflowY: 'auto' }}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider truncate">
        {header.name}
      </div>

      <div className="px-3 py-1.5">
        <div className="text-[11px] text-gray-500 mb-1">{t('columnTypeLabel')}</div>
        <select
          value={typeValue}
          onChange={(e) => setType(e.target.value)}
          className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
        >
          {typeOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Category level — dependent control, shown only when the column type is
          Category. One unified vocabulary (Main / Sub / Level N), up to 4. */}
      {typeValue === 'category' && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnCategoryLevelLabel')}</div>
          <select
            value={isCat ? header.role : 'category-1'}
            onChange={(e) => onSetRole?.(e.target.value)}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            {CATEGORY_ROLES.map((role) => (
              <option key={role} value={role}>{categoryLevelLabel(t, levelOfRole(role))}</option>
            ))}
          </select>
        </div>
      )}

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

      {(header.type === 'number' || header.type === 'price') && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnDecimalsLabel')}</div>
          <select
            value={header.decimals == null ? 'auto' : String(header.decimals)}
            onChange={(e) => onUpdateType(colIndex, header.type, { decimals: e.target.value === 'auto' ? null : parseInt(e.target.value, 10) })}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            <option value="auto">{t('decimalsAuto')}</option>
            {[0, 1, 2, 3].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      )}

      {header.type === 'date' && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnDateFormatLabel')}</div>
          <select
            value={header.dateFormat || 'YYYY-MM-DD'}
            onChange={(e) => onUpdateType(colIndex, 'date', { dateFormat: e.target.value })}
            className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
          >
            <option value="YYYY-MM-DD">2026-06-02</option>
            <option value="DD/MM/YYYY">02/06/2026</option>
            <option value="MM/DD/YYYY">06/02/2026</option>
            <option value="D MMM YYYY">2 Jun 2026</option>
          </select>
        </div>
      )}

      <div className="border-t border-gray-100 my-1" />

      {/* Sort — moved off the header face so a plain click can select instead
          of accidentally re-sorting the column. */}
      <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{t('sort')}</div>
      <button
        onClick={() => { onSortDir?.(sortDirection === 'asc' ? null : 'asc'); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 18V4" /></svg>
        {t('sortAsc')}
        {sortDirection === 'asc' && <span className="ml-auto text-indigo-500">✓</span>}
      </button>
      <button
        onClick={() => { onSortDir?.(sortDirection === 'desc' ? null : 'desc'); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h4M11 9h7M11 13h10M3 7l3-3 3 3M6 6v14" /></svg>
        {t('sortDesc')}
        {sortDirection === 'desc' && <span className="ml-auto text-indigo-500">✓</span>}
      </button>

      {/* Filter */}
      <div className="px-3 py-1.5">
        <div className="text-[11px] text-gray-500 mb-1">{t('filter')}</div>
        {header.type === 'image-library' ? (
          <label className="flex items-center gap-2 text-xs cursor-pointer text-gray-700">
            <input
              type="checkbox"
              checked={filterValue === '__missing__'}
              onChange={(e) => onFilterChange?.(e.target.checked ? '__missing__' : '')}
            />
            {t('onlyMissingImage')}
          </label>
        ) : (
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={filterValue ?? ''}
              onChange={(e) => onFilterChange?.(e.target.value)}
              placeholder={`${t('filter')}...`}
              className="flex-1 text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
            />
            {filterValue && (
              <button onClick={() => onFilterChange?.('')} className="text-[11px] text-gray-400 hover:text-gray-600 px-1">{t('clear')}</button>
            )}
          </div>
        )}
      </div>

      {/* Lock / pin */}
      <button
        onClick={() => { onTogglePin?.(); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 9.9-1" /></svg>
        {isPinned ? t('unpinColumn') : t('pinColumn')}
        {isPinned && <span className="ml-auto text-indigo-500">✓</span>}
      </button>

      {/* Lång text klipps efter två rader som standard (kort
          `tbl-import-first-view`); här väljer hon att se allt, eller tillbaka. */}
      {onSetTextDisplay && CLAMPABLE_TYPES.has(header.type || 'text') && (
        <button
          onClick={() => { onSetTextDisplay(colIndex, header.textDisplay === 'full' ? null : 'full'); onClose(); }}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          {header.textDisplay === 'full' ? t('columnClampText') : t('columnShowFullText')}
        </button>
      )}

      {/* column-groups skiva 3: färgmarkera kolumnen. Kurerade dämpade toner
          (samma familj som tabellens övriga chrome) + "ingen". Färgen tonar
          kolumnhuvud + celler lätt, och grupp-fliken ärver basens färg. */}
      {onSetColor && (
        <div className="px-3 py-1.5">
          <div className="text-[11px] text-gray-500 mb-1">{t('columnColor')}</div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { onSetColor(colIndex, null); onClose(); }}
              title={t('columnColorNone')}
              className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center text-gray-400 hover:border-gray-500"
              style={{ fontSize: 10, background: 'white' }}
            >
              ∅
            </button>
            {COLUMN_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => { onSetColor(colIndex, c); onClose(); }}
                className="w-5 h-5 rounded-full border hover:scale-110 transition-transform"
                style={{ background: c, borderColor: header.color === c ? '#111' : 'rgba(0,0,0,0.15)', borderWidth: header.color === c ? 2 : 1 }}
                title={c}
              />
            ))}
          </div>
        </div>
      )}

      {/* Migrate an existing column of image URLs into the library as linked
          citizens (one-shot; new URLs are auto-imported on edit). */}
      {(header.type === 'image-library' || header.type === 'image') && onImportUrls && (
        <>
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={() => { onImportUrls(colIndex); onClose(); }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Import URLs to library
          </button>
        </>
      )}

      {/* column-groups skiva 4: manuell gruppering — bara på uttrycklig
          handling, aldrig auto. Parent = kolumnen menyn öppnades på. */}
      {(canGroupSelection > 0 || isGroupedMember || hasGroupChildren) && (
        <>
          <div className="border-t border-gray-100 my-1" />
          {canGroupSelection > 0 && (
            <button
              onClick={() => { onGroupSelected?.(); onClose(); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="6" height="12" rx="1" /><rect x="9" y="6" width="6" height="12" rx="1" /><rect x="16" y="6" width="6" height="12" rx="1" /><path d="M2 3h20" /></svg>
              {t('groupSelectedCols', canGroupSelection, header.name)}
            </button>
          )}
          {isGroupedMember && (
            <button
              onClick={() => { onUngroup?.(); onClose(); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="6" width="6" height="12" rx="1" /><path d="M4 9l-2 3 2 3M20 9l2 3-2 3" /></svg>
              {t('ungroupColumn')}
            </button>
          )}
          {hasGroupChildren && (
            <button
              onClick={() => { onDissolveGroup?.(); onClose(); }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="6" height="12" rx="1" /><rect x="16" y="6" width="6" height="12" rx="1" /><line x1="10" y1="12" x2="14" y2="12" /><line x1="12" y1="4" x2="12" y2="20" transform="rotate(45 12 12)" /></svg>
              {t('dissolveGroup', header.name)}
            </button>
          )}
        </>
      )}

      <div className="border-t border-gray-100 my-1" />

      {/* Category columns are self-naming (locked to "Category Main" etc.), so
          free-text rename is hidden — change the level instead. */}
      {!isCategoryRole(header.role) && (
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
      )}

      <button
        onClick={() => { onHide?.(colIndex); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-gray-700 hover:bg-gray-50"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
        {hideCount > 1 ? t('hideSelectedColsN', hideCount) : t('columnHide')}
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
    </div>,
    document.body
  );
}
