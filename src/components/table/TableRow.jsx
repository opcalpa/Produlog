import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDemoMode } from '../demo/DemoContext';
import useTableStore from '../../store/useTableStore';
import ImageCell from './ImageCell';
import ImageLibraryCell from './ImageLibraryCell';
import { isClamped, imageUrlsOf } from './cellDisplay';
import ConfirmDialog from './ConfirmDialog';
import AccessoryPicker from './AccessoryPicker';
import { isAccessoryRole } from '../../lib/accessoryColumns';
import { useT } from '../../i18n/useI18n';
import { formatCellValue, isNumericType, parseDate } from '../../utils/formatCell';
import { effectiveColumnColor } from '../../utils/langVariants';
import { isPriceHeader, nameColumnIndex } from '../../utils/cardColumns';

// Keep only what a numeric column accepts while typing (digits, separators,
// sign) so letters never land in a Number/Amount cell.
function sanitizeNumeric(s) {
  return String(s).replace(/[^0-9.,\- ]/g, '');
}

// <input type="date"> needs an ISO yyyy-mm-dd value; coerce whatever's stored.
function toDateInputValue(v) {
  const d = parseDate(v);
  if (!d) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Draft editor for direct cell editing (edit lock OFF). Unlike the row-wide
// edit inputs (which write to the store on every keystroke), this holds a
// local draft: Enter/Tab/blur commits, Escape discards. That makes "did my
// value stick?" unambiguous and lets Esc back out of a mistake.
function CellDraftInput({ header, compact, initial, seed, onCommit, onCancel }) {
  const isDate = header.type === 'date';
  const numeric = isNumericType(header.type);
  const [val, setVal] = useState(() => {
    if (isDate) return toDateInputValue(initial);
    if (seed != null) return numeric ? sanitizeNumeric(seed) : seed;
    return String(initial ?? '');
  });
  const ref = useRef(null);
  const doneRef = useRef(false);
  const finishRef = useRef(null);

  function finish(commit, move) {
    if (doneRef.current) return;
    doneRef.current = true;
    if (commit) onCommit(val, move); else onCancel();
  }
  finishRef.current = finish;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // Öppnad med Enter eller dubbelklick → markören sist i texten, som i
    // Sheets: nästa bokstav läggs TILL, den ersätter inte hela värdet
    // (tabellronden 23 nov, B08). Vill hon ersätta skriver hon direkt på den
    // markerade cellen (seed), som i Sheets. Öppnad genom att skriva → samma.
    if (seed == null && !isDate && typeof el.setSelectionRange === 'function') {
      const n = String(el.value || '').length;
      try { el.setSelectionRange(n, n); } catch { /* input-typ utan markering */ }
    }
    // Cell mousedown handlers preventDefault (to stop native text selection),
    // which suppresses blur — so commit on any outside mousedown explicitly.
    function onDown(e) { if (!el.contains(e.target)) finishRef.current(true, null); }
    document.addEventListener('mousedown', onDown, true);
    return () => document.removeEventListener('mousedown', onDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Enter sparar för alla, gäst eller inte. Gästgrinden här kastade
      // ändringen medan Tab och klick utanför behöll den (mätt 2026-11-04).
      finish(true, { dRow: 1, dCol: 0 });
    } else if (e.key === 'Tab') {
      e.preventDefault();
      finish(true, { dRow: 0, dCol: e.shiftKey ? -1 : 1 });
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      finish(false, null);
    }
  }

  return (
    <input
      ref={ref}
      type={isDate ? 'date' : 'text'}
      inputMode={numeric ? 'decimal' : undefined}
      value={val}
      onChange={(e) => setVal(numeric ? sanitizeNumeric(e.target.value) : e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(true, null)}
      className={`pl-mono px-1 py-0.5 ${compact ? 'text-xs' : 'text-sm'} w-full ${numeric ? 'text-right' : ''}`}
    />
  );
}

export default function TableRow({ row, headers, skuColumnIndex, duplicateSkus, compact, columnWidths, pinnedColumn, selectedColumns, colAbsorbed, onPreviewImage, selected, onToggleSelect, onHide, hideCount = 1, activeCell, onCellActivate, onModifierSelect, selectedCells, onCellMouseDown, onCellMouseEnter, editLock = false, cellEdit = null, onCellEditStart, onCellEditClose, onDragStartRow, onDragOverRow, onDropRow, onDragEndRow, isDragOverRow, prevRowId = null, nextRowId = null }) {
  const t = useT();
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const { updateCell, removeRow, duplicateRow, toggleRowHidden } = useTableStore();
  // Kanterna i ett markerat område: en linje där grannen inte är markerad.
  const visibleCols = headers.map((h, i) => (h.hidden ? -1 : i)).filter((i) => i >= 0);
  function rangeEdges(ci) {
    const has = (rid, c) => rid != null && c != null && selectedCells?.has(`${rid}:${c}`);
    const k = visibleCols.indexOf(ci);
    const left = visibleCols[k - 1];
    const right = visibleCols[k + 1];
    const edges = [];
    if (!has(prevRowId, ci)) edges.push('inset 0 1px 0 0 var(--accent)');
    if (!has(nextRowId, ci)) edges.push('inset 0 -1px 0 0 var(--accent)');
    if (!has(row.id, left)) edges.push('inset 1px 0 0 0 var(--accent)');
    if (!has(row.id, right)) edges.push('inset -1px 0 0 0 var(--accent)');
    return edges.join(', ') || undefined;
  }
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rowRef = useRef(null);

  // Enter avslutar redigeringen för alla. Ändringen är redan skriven (onChange),
  // så gästgrinden här sparade ingenting: den stängde bara inte raden och
  // visade en ruta som lovade fel (mätt 2026-11-04).
  function handleEditKeyDown(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    setEditing(false);
  }
  // Escape stänger radläget, alltid (Calle 2026-11-06). Inget går förlorat:
  // varje tecken är redan skrivet, och Cmd+Z ångrar. Lyssnar på dokumentet
  // (capture) och inte på fälten, för radläget öppnas också på bildkolumner
  // som saknar textfält, och DataTables egen Escape (töm markeringen) ska inte
  // köra på samma tryck.
  useEffect(() => {
    if (!editing) return undefined;
    function onEsc(e) {
      if (e.key !== 'Escape') return;
      // En öppen bildruta tar Esc först (UX-rond 2026-12-07: "Visa stor" gick inte att
      // stänga med Esc, för att radläget fångade tangenten och stoppade den).
      if (document.querySelector('[data-image-preview-open]')) return;
      e.stopPropagation();
      e.preventDefault();
      if (document.activeElement && rowRef.current?.contains(document.activeElement)) document.activeElement.blur();
      setEditing(false);
    }
    document.addEventListener('keydown', onEsc, true);
    return () => document.removeEventListener('keydown', onEsc, true);
  }, [editing]);
  const [contextMenu, setContextMenu] = useState(null); // { x, y }
  // Accessory cell picker — { ci, rect } while open. Opens on double-click
  // instead of the text editor (the raw comma-list stays editable via
  // row-edit mode for power users).
  const [accessoryPicker, setAccessoryPicker] = useState(null);
  const menuRef = useRef(null);

  const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;

  // Close context menu on outside click
  useEffect(() => {
    if (!contextMenu) return;
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setContextMenu(null);
    }
    function handleEsc(e) { if (e.key === 'Escape') setContextMenu(null); }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [contextMenu]);

  function handleContextMenu(e) {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }

  const menuItems = (
    <>
      <button
        onClick={() => { setEditing(!editing); setContextMenu(null); }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
      >
        {editing ? (
          <>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" className="text-green-600"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/></svg>
            {t('doneEditing')}
          </>
        ) : (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
            {t('editRow')}
          </>
        )}
      </button>
      <button
        onClick={() => { duplicateRow(row.id); setContextMenu(null); }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
        {t('duplicateRow')}
      </button>
      <button
        data-row-custom-edition
        onClick={() => { setContextMenu(null); navigate(`${isDemo ? '/demo' : ''}/custom?row=${encodeURIComponent(row.id)}&via=row`); }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z" /></svg>
        {t('rowMakeCustomEdition')}
      </button>
      <button
        onClick={() => { (onHide ? onHide(row.id) : toggleRowHidden(row.id)); setContextMenu(null); }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
        {hideCount > 1 ? t('hideSelectedRowsN', hideCount) : t('rowHide')}
      </button>
      <div className="border-t border-gray-100 my-1" />
      <button
        onClick={() => { setContextMenu(null); setConfirmDelete(true); }}
        className="w-full text-left px-3 py-1.5 hover:bg-red-50 flex items-center gap-2 text-red-500"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>
        {t('delete')}
      </button>
    </>
  );

  const nameIdx = nameColumnIndex(headers);
  const rowHasData = (row.cells || []).some((c) => String(c ?? '').trim());
  return (
    <tr
      ref={rowRef}
      className={`group/row${selected ? ' pl-row-sel' : ''}`}
      onContextMenu={handleContextMenu}
      // Modifier-click (Shift = range, Cmd/Ctrl = toggle) selects the ROW —
      // but only from the checkbox/handle column. Data cells own their own
      // modifier behaviour (cell-range select), so we bail out for those.
      onClickCapture={(e) => {
        if (e.shiftKey || e.metaKey || e.ctrlKey) {
          if (!e.target.closest('[data-row-handle]')) return;
          e.preventDefault();
          e.stopPropagation();
          onModifierSelect?.(e);
        }
      }}
      onDragOver={onDropRow ? (e) => { e.preventDefault(); onDragOverRow?.(); } : undefined}
      onDrop={onDropRow ? (e) => { e.preventDefault(); onDropRow(); } : undefined}
      onDragEnd={onDragEndRow}
      style={isDragOverRow ? { boxShadow: 'inset 0 2px 0 0 var(--accent)' } : undefined}
    >
      {/* Select checkbox + drag handle */}
      <td data-row-handle className={`border ${compact ? 'px-1 py-0.5' : 'px-2 py-1'} text-center`} style={{ width: 44, backgroundColor: 'var(--app-bg, var(--bg-2))' }}>
        <div className="flex items-center justify-center gap-1">
          <span
            draggable
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; onDragStartRow?.(); }}
            className="cursor-grab active:cursor-grabbing opacity-0 group-hover/row:opacity-50 hover:!opacity-100 transition-opacity select-none"
            title={t('tblDragToMove')}
            style={{ color: 'var(--fg-3)', fontSize: 12, lineHeight: 1 }}
          >
            ⠿
          </span>
          <input
            type="checkbox"
            checked={!!selected}
            onChange={onToggleSelect}
          />
        </div>
      </td>

      {/* Data cells */}
      {headers.map((header, ci) => {
        // Absorbed into an earlier hidden-column run → render nothing so the run
        // collapses to a single marker (matches the header/bulk/add-row paths).
        if (colAbsorbed?.has(ci)) return null;
        // Hidden column (run start) → thin marker cell matching the header
        // marker, so the table stays column-aligned. Non-interactive here
        // (reveal lives on the header marker).
        if (header.hidden) {
          return <td key={header.id} className="border" style={{ width: 18, minWidth: 18, padding: 0, background: 'var(--bg-2)' }} />;
        }
        const hasWidth = columnWidths?.[ci];
        const clamped = isClamped(header, hasWidth);
        const isPinned = pinnedColumn === ci;
        const isActiveCell = activeCell && activeCell.rowId === row.id && activeCell.colIndex === ci;
        const isCellSelected = selectedCells?.has(`${row.id}:${ci}`);
        const isDupSku = ci === skuColumnIndex && !!duplicateSkus?.has(String(row.cells[ci] ?? '').trim());
        // Luckan syns där den finns (Calle 2026-11-16: "hjälpindikatorer på
        // ställena", ingen ruta ovanför tabellen). Bara namn och pris, och bara
        // på en rad som har något i sig, så en ny tom rad inte ropar.
        const isMissing = !String(row.cells[ci] ?? '').trim()
          && rowHasData
          && (ci === nameIdx || isPriceHeader(header));
        const isColSelected = selectedColumns?.has(ci);
        return (
          <td
            key={header.id}
            className={`border ${compact ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'} ${isPinned ? 'z-10' : ''}${isColSelected ? ' pl-col-sel' : ''}${isCellSelected && !isActiveCell ? ' pl-cell-sel' : ''}${isActiveCell ? ' pl-cell-active' : ''} relative group/cell`}
            style={{
              ...(hasWidth ? { maxWidth: hasWidth, width: hasWidth } : {}),
              ...(isPinned ? { position: 'sticky', left: 0, backgroundColor: 'var(--app-bg, var(--bg-2))', boxShadow: 'var(--pin-shadow, 6px 0 8px -6px rgba(0,0,0,0.55))' } : {}),
              // Kolumnfärg (column-groups skiva 3): mycket lätt ton så datat
              // läses obehindrat. Språkvarianter ärver basens färg (gruppen
              // tonas som EN enhet). Selection/active-states nedan vinner.
              // 🔑 Bakgrunder sätts via KLASSER (pl-cell-sel/-active, data-tint),
              // aldrig inline: `.pl-data-grid tbody td { background … !important }`
              // målade över all inline-bakgrund, så markeringen och kolumnfärgen
              // syntes aldrig medan Delete tömde det osynliga området (ux-rond
              // 2026-11-23, kort tbl-cell-range-visible).
              ...((() => { const c = effectiveColumnColor(headers, header); return c ? { '--col-tint': c } : {}; })()),
              // Ytterkanten runt ett område med flera celler, som i Sheets.
              ...(isCellSelected && !isActiveCell && selectedCells.size > 1 ? { boxShadow: rangeEdges(ci) } : {}),
              ...(!editing ? { userSelect: 'none' } : {}),
            }}
            data-tint={effectiveColumnColor(headers, header) ? '' : undefined}
            onClick={() => onCellActivate?.(ci)}
            // Skip the selection mousedown when clicking into an open editor —
            // its preventDefault would block caret placement in the input.
            onMouseDown={!editing && onCellMouseDown ? (e) => { if (e.target.closest('input,textarea')) return; onCellMouseDown(row.id, ci, e); } : undefined}
            onMouseEnter={onCellMouseEnter ? () => onCellMouseEnter(row.id, ci) : undefined}
            onDoubleClick={(e) => {
              if (editing || cellEdit?.ci === ci) return;
              // Accessory column → product picker (regardless of edit lock);
              // it's a relationship, not free text.
              if (isAccessoryRole(header.role)) {
                const rect = e.currentTarget.getBoundingClientRect();
                setAccessoryPicker({ ci, rect });
                return;
              }
              // Lock OFF → open just this cell as a draft editor; lock ON (or
              // image columns, which have no text editor) → row-wide edit.
              if (!editLock && header.type !== 'image' && header.type !== 'image-library' && onCellEditStart) onCellEditStart(ci);
              else setEditing(true);
            }}
          >
            {header.type === 'image-library' ? (() => {
              // En cell kan bära flera adresser ("Fler bilder" ur en butik):
              // första visas, resten räknas. Hela listan som EN adress gav ett
              // tomt plus (mätt 2026-11-01).
              const urls = imageUrlsOf(row.cells[ci] ?? '');
              return (
                <ImageLibraryCell
                  matchValue={urls.length ? urls[0] : sku}
                  extraCount={urls.length > 1 ? urls.length - 1 : 0}
                  folderId={header.imageType}
                  matchField="sku"
                  roleFilter={header.imageRole || undefined}
                  onPreview={onPreviewImage}
                />
              );
            })() : header.type === 'image' ? (
              <ImageCell
                value={row.cells[ci] ?? ''}
                editing={editing}
                onChange={(val) => updateCell(row.id, ci, val)}
              />
            ) : editing ? (
              header.type === 'date' ? (
                <input
                  type="date"
                  value={toDateInputValue(row.cells[ci])}
                  onChange={(e) => updateCell(row.id, ci, e.target.value)}
                  onKeyDown={handleEditKeyDown}
                  className={`pl-mono px-1 py-0.5 ${compact ? 'text-xs' : 'text-sm'} w-full`}
                />
              ) : (
                <input
                  type="text"
                  inputMode={isNumericType(header.type) ? 'decimal' : undefined}
                  value={row.cells[ci] ?? ''}
                  onChange={(e) => updateCell(row.id, ci, isNumericType(header.type) ? sanitizeNumeric(e.target.value) : e.target.value)}
                  onKeyDown={handleEditKeyDown}
                  className={`pl-mono px-1 py-0.5 ${compact ? 'text-xs' : 'text-sm'} w-full ${isNumericType(header.type) ? 'text-right' : ''}`}
                />
              )
            ) : cellEdit?.ci === ci ? (
              <CellDraftInput
                header={header}
                compact={compact}
                initial={row.cells[ci] ?? ''}
                seed={cellEdit.seed}
                onCommit={(val, move) => { updateCell(row.id, ci, val); onCellEditClose?.(move); }}
                onCancel={() => onCellEditClose?.(null)}
              />
            ) : (
              <>
                <span
                  className={`${clamped ? 'pl-cell-clamp' : 'block'} ${hasWidth ? 'truncate' : ''} ${isNumericType(header.type) ? 'text-right tabular-nums' : ''}`}
                  style={isDupSku ? { color: '#b45309' } : undefined}
                  title={isDupSku ? t('duplicateSkuWarn') : (clamped && String(row.cells[ci] ?? '').length > 30 ? String(row.cells[ci]) : undefined)}
                >
                  {isDupSku && <span className="mr-1">⚠</span>}
                  {isMissing
                    ? <span data-cell-missing style={{ color: 'var(--warn, #b45309)', opacity: 0.75, fontSize: '0.85em' }}>{isPriceHeader(header) ? t('cellMissingPrice') : t('cellMissingName')}</span>
                    : formatCellValue(row.cells[ci] ?? '', header)}
                </span>
                {/* Hover edit pencil — only in locked mode, where it's the
                    explicit entry to editing. Unlocked types directly into
                    cells, so the pencil would just be noise there. */}
                {editLock && (
                  <span className="absolute top-1 right-1 opacity-0 group-hover/cell:opacity-40 hover:!opacity-100 cursor-pointer transition-opacity" onClick={() => setEditing(true)} title={t('editRow')}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
                  </span>
                )}
              </>
            )}
          </td>
        );
      })}
      <td className="border border-gray-300" />

      {/* Context menu (right-click or kebab click) */}
      {contextMenu && (
        <td className="p-0 border-0" style={{ position: 'relative' }}>
          <div
            ref={menuRef}
            className="pl-grid-menu fixed border rounded-lg py-1 w-44 z-[100] text-[13px]"
            style={{ left: contextMenu.x, top: contextMenu.y, transform: 'translateY(-50%)' }}
          >
            {menuItems}
          </div>
        </td>
      )}

      {accessoryPicker && (
        <td className="p-0 border-0">
          <AccessoryPicker
            row={row}
            colIndex={accessoryPicker.ci}
            anchorRect={accessoryPicker.rect}
            onClose={() => setAccessoryPicker(null)}
          />
        </td>
      )}

      {confirmDelete && (
        <td className="p-0 border-0">
          <ConfirmDialog
            title={t('deleteRowTitle')}
            message={t('deleteRowBody')}
            danger
            confirmLabel={t('delete')}
            onConfirm={() => { removeRow(row.id); setConfirmDelete(false); }}
            onCancel={() => setConfirmDelete(false)}
          />
        </td>
      )}
    </tr>
  );
}
