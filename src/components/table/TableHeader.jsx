import { useEffect, useRef, useState } from 'react';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import ColumnHeaderMenu from './ColumnHeaderMenu';
import ConfirmDialog from './ConfirmDialog';
import useImageStore from '../../store/useImageStore';
import { SKU_PATTERNS } from '../../utils/cardColumns';
import { isCategoryRole, categoryColumnName, levelOfRole } from '../../lib/categoryLevels';
import { notice } from '../../lib/notice';
import { effectiveColumnColor } from '../../utils/langVariants';

export function ColTypeGlyph({ type, role }) {
  // A category role wins the glyph — category is a tag on a (text) column now,
  // not a data type, so a role-tagged column reads as ◇ regardless of its type.
  if (isCategoryRole(role)) return <span className="pl-coltype">◇</span>;
  const map = {
    image: { g: '▦', img: true },
    'image-library': { g: '▦', img: true },
    number: { g: '#' },
    price: { g: '#' },
    category: { g: '◇' },
    date: { g: '◔' },
    enum: { g: '○' },
  };
  const m = map[type] || { g: 'T' };
  return <span className={`pl-coltype${m.img ? ' img' : ''}`}>{m.g}</span>;
}

export default function TableHeader({
  header,
  colIndex,
  editingTitle,
  compact,
  width,
  sortDirection,
  onSort,
  onSortDir,
  onResizeStart,
  isPinned,
  onTogglePin,
  filterValue,
  onFilterChange,
  selected = false,
  onHide,
  hideCount = 1,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  pinStyle,
  onDoubleClick,
  onEditDone,
  onAutoFit,
  onFileDrop,
  // column-groups skiva 4
  canGroupSelection = 0,
  onGroupSelected,
  hasGroupChildren = false,
}) {
  const t = useT();
  const { updateHeader, updateHeaderType, removeColumn, setHeaderRole, toggleColumnHidden, setHeaderColor, setHeaderTextDisplay, ungroupColumn, dissolveGroup } = useTableStore();
  const rows = useTableStore((s) => s.rows);
  const headers = useTableStore((s) => s.headers);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Bulk-migrate an existing column of image URLs into the library as linked
  // citizens (new URLs are auto-imported on edit; this covers pre-existing data).
  // Uses the canonical SKU_PATTERNS (cardColumns) to tag each import with its row's SKU.
  function handleImportUrls(ci) {
    const skuIdx = headers.findIndex((h) => h?.name && SKU_PATTERNS.test(h.name));
    const entries = rows
      .map((r) => ({ url: r.cells?.[ci], sku: skuIdx >= 0 ? r.cells?.[skuIdx] : '' }))
      .filter((e) => typeof e.url === 'string' && /^https?:\/\//i.test(e.url.trim()));
    if (entries.length === 0) { notice(t('importUrlsNone')); return; }
    const created = useImageStore.getState().importUrlsToLibrary(entries);
    notice(created > 0 ? t('importUrlsDone', created) : t('importUrlsAlready'));
  }

  // Image columns are library-backed: deleting one only drops the column view,
  // not the images or their SKU/role/category links (so we frame their delete
  // gently and offer Hide instead). Data columns carry the actual values in
  // the cell — deleting wipes them irreversibly. `isImageCol` already exists
  // above for the file-drop affordance; reuse it.
  const filledCount = rows.reduce((n, r) => {
    const v = r.cells?.[colIndex];
    return n + (v != null && String(v).trim() !== '' ? 1 : 0);
  }, 0);
  const [name, setName] = useState(header.name);
  const [menuPosition, setMenuPosition] = useState(null);
  const [fileDropHover, setFileDropHover] = useState(false);
  const isImageCol = header.type === 'image' || header.type === 'image-library';
  // Kategorikolumner hette förut ALLTID sitt kanoniska nivånamn ("Category
  // Main") — både i visningen här och i lagringen — och dubbelklick var
  // avstängt. Det var ett plåster: metadata-nycklarna bar kolumnnamnet, så en
  // omdöpning orphanade kategoribilder/-beskrivningar. Sedan lager 2 nycklas de
  // på ROLLEN och överlever varje omdöpning, så namnet är fritt (lager 3) —
  // visa det användaren faktiskt valt. ◇-ikonen bredvid markerar fortfarande
  // att kolumnen är en kategorikolumn, så nivån syns utan att kapa namnet.
  const isCatCol = isCategoryRole(header.role);
  const displayName = header.name || (isCatCol ? categoryColumnName(levelOfRole(header.role)) : '');

  // Namnbyte på plats (kort tbl-header-rename-in-place, ux-rond 2026-11-23):
  // EN kolumn i taget, markören i fältet, Enter sparar, Esc ångrar, klick
  // utanför sparar. Förr växlade dubbelklick ALLA rubriker till ett läge med
  // typlista och en röd "-" bredvid kanten, utan utgång, och "Byt namn" i
  // menyn satte aldrig markören i fältet: texten hamnade i aktiv cell.
  const cancelRef = useRef(false);
  const clickTimer = useRef(null);
  useEffect(() => () => clearTimeout(clickTimer.current), []);
  useEffect(() => {
    if (editingTitle) { setName(header.name); cancelRef.current = false; }
  }, [editingTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  function handleBlur() {
    if (!cancelRef.current && name.trim() && name.trim() !== header.name) {
      updateHeader(colIndex, name.trim());
    } else {
      setName(header.name);
    }
    onEditDone?.();
  }

  const arrow =
    sortDirection === 'asc' ? ' \u2191' : sortDirection === 'desc' ? ' \u2193' : '';

  const hasFilter = filterValue && filterValue.trim();

  // Rubriken tonas som sina celler: egen färg, annars gruppens (Calle 2026-11-26).
  // Via data-tint + CSS, eftersom `thead th { background: … !important }`
  // målar över en inline-bakgrund.
  const tint = effectiveColumnColor(headers, header);

  return (
    <th
      data-tint={tint && !selected && !fileDropHover ? '' : undefined}
      draggable={!editingTitle}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        // File drop on image-library column: visual cue + bypass column-reorder
        if (isImageCol && onFileDrop && e.dataTransfer?.types?.includes('Files')) {
          if (!fileDropHover) setFileDropHover(true);
          return;
        }
        onDragOver?.();
      }}
      onDragLeave={() => setFileDropHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        if (isImageCol && onFileDrop && e.dataTransfer?.types?.includes('Files')) {
          setFileDropHover(false);
          const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
          if (files.length > 0) onFileDrop(colIndex, files);
          return;
        }
        onDrop?.();
      }}
      onDragEnd={onDragEnd}
      onDoubleClick={(e) => {
        // Dubbelklick på KANTEN passar bredden till innehållet (Sheets);
        // på namnet byter det namn. Menyknappen och fältet själv gör inget.
        if (e.target.closest('.pl-resize-handle')) { onAutoFit?.(); return; }
        if (editingTitle || e.target.closest('[data-col-menu-btn]')) return;
        clearTimeout(clickTimer.current);
        onDoubleClick?.();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuPosition({ x: e.clientX, y: e.clientY });
      }}
      className={`group border ${compact ? 'px-2 py-1 text-xs' : 'px-2 py-1.5 text-sm'} text-left whitespace-nowrap sticky top-0 z-20 relative ${
        isPinned ? 'z-30' : ''
      } ${!editingTitle ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{
        ...(width ? { width, minWidth: width, maxWidth: width } : {}),
        ...(pinStyle || {}),
        // Kolumnfärg (column-groups skiva 3): en tydlig ton i huvudet +
        // en färgad underkant. Selection/drop-states vinner över färgen.
        ...(tint ? { '--col-tint': tint } : {}),
        ...(isDragOver ? { boxShadow: 'inset 2px 0 0 0 var(--accent)' } : {}),
        ...(selected ? { background: 'color-mix(in srgb, var(--accent) 45%, var(--bg))', boxShadow: 'inset 0 -2px 0 0 var(--accent), inset 0 0 0 1px var(--accent)' } : {}),
        ...(fileDropHover ? { boxShadow: 'inset 0 0 0 2px var(--accent)', background: 'var(--accent-tint)' } : {}),
      }}
    >
      <div className="flex items-center gap-1.5">
        {!editingTitle && <ColTypeGlyph type={header.type} role={header.role} />}
        {editingTitle ? (
          <input
            type="text"
            autoFocus
            data-col-name-input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={handleBlur}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              // Tangenterna stannar i fältet: tabellens Delete/pilar/skriv-i-cell
              // får aldrig se dem medan namnet skrivs.
              e.stopPropagation();
              if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
              if (e.key === 'Escape') { e.preventDefault(); cancelRef.current = true; e.target.blur(); }
            }}
            className="pl-mono px-1 py-0.5 text-sm w-full min-w-[60px]"
            style={{ background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--accent)', textTransform: 'none' }}
          />
        ) : (
          <button
            onClick={(e) => {
              // 🔑 Markeringen väntar 250 ms så att ett dubbelklick (namnbyte)
              // hinner före: markeringsraden ovanför tabellen knuffar annars ner
              // rubriken mellan klicken och andra klicket missar (mätt i e2e).
              // Tas bort när `tbl-select-no-layout-shift` gjort raden svävande.
              clearTimeout(clickTimer.current);
              if (e.detail > 1) return;
              const ev = { shiftKey: e.shiftKey, metaKey: e.metaKey, ctrlKey: e.ctrlKey, preventDefault() {}, stopPropagation() {} };
              clickTimer.current = setTimeout(() => onSort?.(ev), 250);
            }}
            className="pl-mono cursor-pointer select-none truncate flex-1 text-left"
            title={t('clickToSelectCol')}
            style={{ color: 'inherit' }}
          >
            {displayName}
            {arrow && (
              <span className="ml-0.5" style={{ color: 'var(--accent)' }}>{arrow}</span>
            )}
          </button>
        )}
        {/* Typ och Ta bort bor i kolumnmenyn (högerklick eller ⋯). */}
        {editingTitle ? null : (
          <div className="flex items-center gap-1 flex-shrink-0">
            {/* State indicators — show active filter / lock without opening the
                menu. Non-interactive; the ⋯ button below owns the actions. */}
            {hasFilter && (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" title={t('filter')}>
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
            )}
            {isPinned && (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="var(--accent)" title={t('unpinColumn')}>
                <path d="M12 2C9.24 2 7 4.24 7 7v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7c0-2.76-2.24-5-5-5zm0 2c1.65 0 3 1.35 3 3v3H9V7c0-1.65 1.35-3 3-3z" />
              </svg>
            )}
            {/* Parent function button — sort / filter / lock all live here, so
                a plain header click stays free for selection. */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                setMenuPosition({ x: Math.min(r.left, window.innerWidth - 280), y: r.bottom + 4 });
              }}
              className={`p-0.5 rounded transition-opacity ${menuPosition ? '' : 'opacity-0 group-hover:opacity-100'}`}
              style={{ color: 'var(--fg-3)' }}
              title={t('columnOptions')}
              data-col-menu-btn
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
              </svg>
            </button>
          </div>
        )}
      </div>
      {/* Resize handle */}
      <div
        onMouseDown={onResizeStart}
        className="pl-resize-handle absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-10"
      />

      {menuPosition && (
        <ColumnHeaderMenu
          header={header}
          colIndex={colIndex}
          position={menuPosition}
          onUpdateType={(ci, type, meta) => updateHeaderType(ci, type, meta)}
          onSetRole={(role) => setHeaderRole(colIndex, role)}
          onRename={() => onDoubleClick?.()}
          onHide={(ci) => (onHide ? onHide(ci) : toggleColumnHidden(ci))}
          hideCount={hideCount}
          onRemove={() => setConfirmDelete(true)}
          onImportUrls={handleImportUrls}
          sortDirection={sortDirection}
          onSortDir={onSortDir}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          filterValue={filterValue}
          onFilterChange={onFilterChange}
          onSetColor={(ci, color) => setHeaderColor(ci, color)}
          onSetTextDisplay={(ci, mode) => setHeaderTextDisplay(ci, mode)}
          canGroupSelection={canGroupSelection}
          onGroupSelected={onGroupSelected}
          isGroupedMember={!!header.groupOf}
          onUngroup={() => ungroupColumn(colIndex)}
          hasGroupChildren={hasGroupChildren}
          onDissolveGroup={() => dissolveGroup(colIndex)}
          onClose={() => setMenuPosition(null)}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title={isImageCol ? t('deleteColImageTitle', header.name) : t('deleteColDataTitle', header.name)}
          message={isImageCol ? t('deleteColImageBody') : t('deleteColDataBody', filledCount)}
          danger={!isImageCol}
          confirmLabel={isImageCol ? t('removeAction') : t('deleteAction')}
          secondaryLabel={t('hideInstead')}
          onConfirm={() => { removeColumn(colIndex); setConfirmDelete(false); }}
          onSecondary={() => { toggleColumnHidden(colIndex); setConfirmDelete(false); }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </th>
  );
}
