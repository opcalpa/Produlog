import { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { firstChangedCell } from '../../lib/firstChangedCell';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useImageStore, { IMAGE_ROLES } from '../../store/useImageStore';
import { IMAGE_ROLE_GROUPS, resolveRole } from '../../utils/imageAnalyzer';
import TableHeader from './TableHeader';
import TableRow from './TableRow';
import ConfirmDialog from './ConfirmDialog';
import ImagePreviewModal from '../images/ImagePreviewModal';
import UploadAndCreateColumnModal from './UploadAndCreateColumnModal';
import { useT } from '../../i18n/useI18n';
import { parseNumeric, parseDate, isNumericType } from '../../utils/formatCell';
import { buildColumnGroups } from '../../utils/langVariants';
import ColumnGroupTab from './ColumnGroupTab';
import { defaultColumnWidth } from './columnWidth';
import { tableHealth, rowMissingImage, mainImageColumnIndex, FILTER_EMPTY, FILTER_LONG, FILTER_MISSING_IMAGE, LONG_DESCRIPTION_CHARS } from '../../lib/tableHealth';
import TableHealthStrip from './TableHealthStrip';
import { collectAllFolders, collectAllImagesFlat, imagesForColumn } from '../../lib/libraryImages';
import { takeTableHealthFilter, TABLE_HEALTH_FILTER_EVENT } from '../../lib/tableFocus';
import { trackActivation, FUNNEL } from '../../lib/activation';
import { CATEGORY_ROLES, categoryLevelLabel, levelOfRole } from '../../lib/categoryLevels';
import { findDuplicateSkus } from '../../lib/skuBuilder';
import { skuColumnIndex as findSkuColumnIndex } from '../../utils/cardColumns';

// Heuristic: does this folder (or its subtree) contain images linked to SKUs?
function folderHasProductLinks(folder) {
  for (const img of folder.images || []) {
    if (!img.deletedAt && (img.tags?.skus?.length || 0) > 0) return true;
  }
  for (const child of folder.children || []) {
    if (folderHasProductLinks(child)) return true;
  }
  return false;
}

function FolderMenuGrouped({ folders, filterType, activeFolderIds, onToggle, onAdd }) {
  const t = useT();
  const [rolePickFolder, setRolePickFolder] = useState(null);
  const allFlat = collectAllFolders(folders);
  const matching = filterType === 'product' ? allFlat.filter(folderHasProductLinks) : allFlat;
  const nonMatching = allFlat.filter((f) => !matching.some((m) => m.id === f.id));
  const typeLabel = filterType === 'product' ? t('productImages') || 'Product Images' : null;

  // Show role picker sub-menu when adding a folder
  if (rolePickFolder) {
    return (
      <div className="py-1">
        <button
          onClick={() => setRolePickFolder(null)}
          className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1.5"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
          {t('back')}
        </button>
        <div className="px-3 py-1 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">
          {rolePickFolder.name} — {t('chooseRole')}
        </div>
        <button
          onClick={() => { onAdd(rolePickFolder, null); setRolePickFolder(null); }}
          className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          {t('allRoles')}
        </button>
        {Object.entries(IMAGE_ROLES).filter(([k]) => k !== 'other').map(([key, { label, color }]) => (
          <button
            key={key}
            onClick={() => { onAdd(rolePickFolder, key); setRolePickFolder(null); }}
            className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 flex items-center gap-2"
          >
            <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium ${color}`}>{label}</span>
          </button>
        ))}
      </div>
    );
  }

  function FolderToggleItem({ folder, muted }) {
    const isActive = activeFolderIds.has(folder.id);
    return (
      <button
        onClick={() => isActive ? onToggle(folder) : setRolePickFolder(folder)}
        className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 flex items-center justify-between gap-2 ${muted ? 'text-gray-600' : 'text-gray-700'}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={`flex-shrink-0 ${isActive ? 'text-gray-700' : muted ? 'text-gray-300' : 'text-gray-400'}`}>
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity={isActive ? '0.3' : '0.15'} stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <span className="truncate">{folder.name}</span>
        </div>
        {isActive && (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700 flex-shrink-0">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <>
      {matching.length > 0 && typeLabel && (
        <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">{typeLabel}</div>
      )}
      {matching.map((f) => (
        <FolderToggleItem key={f.id} folder={f} />
      ))}
      {nonMatching.length > 0 && (
        <>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">{t('allFolders')}</div>
          {nonMatching.map((f) => (
            <FolderToggleItem key={f.id} folder={f} muted />
          ))}
        </>
      )}
      {matching.length === 0 && nonMatching.length === 0 && (
        <div className="px-3 py-2 text-xs text-gray-400 italic">{t('noData')}</div>
      )}
    </>
  );
}


// Flat collect all images from folder tree
// Role-based image column picker (Canva-style)
function ImageRolePickerMenu({ folders, customRoles, rows, skuColIndex, onPickRole, onOpenFolderPicker }) {
  const t = useT();

  const stats = useMemo(() => {
    const allImages = collectAllImagesFlat(folders);
    const totalSkus = skuColIndex >= 0
      ? new Set(rows.map((r) => String(r.cells[skuColIndex] || '').trim()).filter(Boolean)).size
      : 0;

    // Built-in roles in display order, plus custom roles at end
    const orderedBuiltIn = IMAGE_ROLE_GROUPS
      .filter((g) => g.key !== 'other')
      .flatMap((g) => g.roles);
    const customRoleIds = (customRoles || []).map((r) => r.id);
    const allRoleKeys = [...orderedBuiltIn, ...customRoleIds];

    return allRoleKeys.map((roleKey) => {
      const imagesWithRole = allImages.filter((img) => (img.tags?.roles || []).includes(roleKey));
      const thumb = imagesWithRole[0]?.src || null;
      const skuSet = new Set();
      for (const img of imagesWithRole) for (const s of img.tags?.skus || []) skuSet.add(s);
      // Count rows whose SKU is covered
      let covered = 0;
      if (skuColIndex >= 0) {
        for (const row of rows) {
          const sku = String(row.cells[skuColIndex] || '').trim();
          if (sku && skuSet.has(sku)) covered += 1;
        }
      }
      const info = resolveRole(roleKey, customRoles, t);
      return {
        roleKey,
        label: info?.label || roleKey,
        color: info?.color || 'bg-gray-100 text-gray-700',
        thumb,
        available: imagesWithRole.length,
        covered,
        totalSkus,
      };
    })
    // Hide roles with zero images to avoid clutter
    .filter((s) => s.available > 0);
  }, [folders, customRoles, rows, skuColIndex, t]);

  return (
    <div className="py-1">
      <div className="px-3 pt-2 pb-1 flex flex-col">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{t('imageColumns')}</span>
        <span className="text-[10px] text-gray-400">{t('autoMatchBySku')}</span>
      </div>

      {stats.length === 0 ? (
        <div className="px-3 py-3 text-xs text-gray-400 italic">
          {t('noImagesYetHint')}
        </div>
      ) : (
        stats.map((s) => (
          <button
            key={s.roleKey}
            onClick={() => onPickRole(s.roleKey, s.label)}
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 transition-colors text-left group"
          >
            <div className="w-10 h-10 rounded-md overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0">
              {s.thumb ? (
                <img src={s.thumb} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-300">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-medium text-gray-800 truncate">{s.label}</span>
              </div>
              <div className="text-[10px] text-gray-400">
                {s.totalSkus > 0
                  ? t('coverageCount', s.covered, s.totalSkus)
                  : t('availableCount', s.available)}
              </div>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-300 group-hover:text-gray-500 flex-shrink-0">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        ))
      )}

      <div className="border-t border-gray-100 my-1" />
      <button
        onClick={onOpenFolderPicker}
        className="w-full text-left px-3 py-2 text-xs text-gray-500 hover:bg-gray-50 flex items-center justify-between"
      >
        <span className="flex items-center gap-2">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          {t('fromSpecificFolder')}
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
      </button>
    </div>
  );
}

// Small glyph chip mirroring the column-type glyph language in the header
// (T / # / ◇ / ▦ / ◔) so the add-column menu reads as a type picker.
function TypeGlyph({ g }) {
  return (
    <span
      className="inline-flex items-center justify-center w-5 h-5 rounded text-[11px] shrink-0"
      style={{ background: 'var(--bg-3, #f0efe9)', color: 'var(--fg-3, #8a8678)', fontFamily: 'var(--mono, monospace)' }}
    >
      {g}
    </span>
  );
}

// A top-level row in the add-column menu that reveals a side flyout on hover.
// The flyout opens to the LEFT (right-full) because the "+" lives at the table's
// right edge next to the inspector.
function MenuParentRow({ glyph, label, isOpen, onHover, children }) {
  return (
    <div className="relative" onMouseEnter={onHover}>
      <button className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5">
        <TypeGlyph g={glyph} />
        <span className="flex-1">{label}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-300">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
      {isOpen && (
        <div className="pl-grid-menu absolute right-full top-0 mr-1 border rounded-xl py-1 min-w-[240px] z-50 max-h-[70vh] overflow-y-auto">
          {children}
        </div>
      )}
    </div>
  );
}

// A top-level row that creates a column immediately (no flyout).
function MenuLeafRow({ glyph, label, onClick, onHover }) {
  return (
    <button
      onClick={onClick}
      onMouseEnter={onHover}
      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
    >
      <TypeGlyph g={glyph} />
      <span className="flex-1">{label}</span>
    </button>
  );
}

// ── Cell copy/paste/fill helpers (pure; operate on a selection context) ──────
// A selection key is "rowId:ci"; rowIds never contain ':' so split on the last.
function splitCellKey(key) {
  const i = key.lastIndexOf(':');
  return [key.slice(0, i), Number(key.slice(i + 1))];
}

// Build a 2D grid (string[][]) from the selection's bounding box. Unselected
// cells inside the box become ''.
function selectionToGrid(ctx) {
  const { selectedCells, rowOrderIds, selectableColIndexes, rows } = ctx;
  const rowById = new Map(rows.map((r) => [r.id, r]));
  let rMin = Infinity, rMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  for (const key of selectedCells) {
    const [rowId, ci] = splitCellKey(key);
    const ri = rowOrderIds.indexOf(rowId);
    if (ri < 0) continue;
    rMin = Math.min(rMin, ri); rMax = Math.max(rMax, ri);
    cMin = Math.min(cMin, ci); cMax = Math.max(cMax, ci);
  }
  if (rMin > rMax) return [];
  const cols = selectableColIndexes.filter((ci) => ci >= cMin && ci <= cMax);
  const grid = [];
  for (let ri = rMin; ri <= rMax; ri++) {
    const row = rowById.get(rowOrderIds[ri]);
    grid.push(cols.map((ci) =>
      selectedCells.has(`${rowOrderIds[ri]}:${ci}`) ? String(row?.cells?.[ci] ?? '') : ''
    ));
  }
  return grid;
}

// Parse clipboard text into a grid. A plain value (no tab/newline) → [[value]].
function parseClipboardGrid(text) {
  if (text == null || text === '') return null;
  const t = String(text).replace(/\r\n?/g, '\n').replace(/\n$/, '');
  if (!t.includes('\t') && !t.includes('\n')) return [[t]];
  return t.split('\n').map((line) => line.split('\t'));
}

// Paste a grid into the selection. Single value → broadcast to every selected
// cell (the core quick-populate flow). Multi-cell grid → tile from the
// selection's top-left across visible columns. Skips image columns.
function pasteGridIntoSelection(ctx, grid, coerce, pasteable) {
  const { selectedCells, rowOrderIds, selectableColIndexes, headers } = ctx;
  const updates = [];
  if (grid.length === 1 && grid[0].length === 1) {
    const val = grid[0][0];
    for (const key of selectedCells) {
      const [rowId, ci] = splitCellKey(key);
      const h = headers[ci];
      if (!pasteable(h)) continue;
      updates.push({ rowId, colIndex: ci, value: coerce(h, val) });
    }
    return updates;
  }
  let rMin = Infinity, cMin = Infinity;
  for (const key of selectedCells) {
    const [rowId, ci] = splitCellKey(key);
    const ri = rowOrderIds.indexOf(rowId);
    if (ri < 0) continue;
    rMin = Math.min(rMin, ri); cMin = Math.min(cMin, ci);
  }
  if (rMin === Infinity) return updates;
  const colsFrom = selectableColIndexes.filter((ci) => ci >= cMin);
  for (let gr = 0; gr < grid.length; gr++) {
    const ri = rMin + gr;
    if (ri >= rowOrderIds.length) break;
    const rowId = rowOrderIds[ri];
    for (let gc = 0; gc < grid[gr].length; gc++) {
      const ci = colsFrom[gc];
      if (ci == null) break;
      const h = headers[ci];
      if (!pasteable(h)) continue;
      updates.push({ rowId, colIndex: ci, value: coerce(h, grid[gr][gc]) });
    }
  }
  return updates;
}

// Snapshot the CURRENT value of every cell an op is about to overwrite, as a
// reverse update list — the payload for a one-step undo.
function captureUndo(ctx, updates) {
  const rowById = new Map(ctx.rows.map((r) => [r.id, r]));
  return updates.map((u) => ({
    rowId: u.rowId,
    colIndex: u.colIndex,
    value: String(rowById.get(u.rowId)?.cells?.[u.colIndex] ?? ''),
  }));
}

// Fill-down: each selected column's TOP selected value flows into the rest.
function fillDownSelection(ctx, coerce, pasteable) {
  const { selectedCells, rowOrderIds, headers, rows } = ctx;
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const byCol = new Map();
  for (const key of selectedCells) {
    const [rowId, ci] = splitCellKey(key);
    const ri = rowOrderIds.indexOf(rowId);
    if (ri < 0) continue;
    if (!byCol.has(ci)) byCol.set(ci, []);
    byCol.get(ci).push(ri);
  }
  const updates = [];
  for (const [ci, ris] of byCol) {
    const h = headers[ci];
    if (!pasteable(h)) continue;
    ris.sort((a, b) => a - b);
    const val = String(rowById.get(rowOrderIds[ris[0]])?.cells?.[ci] ?? '');
    for (let k = 1; k < ris.length; k++) {
      updates.push({ rowId: rowOrderIds[ris[k]], colIndex: ci, value: coerce(h, val) });
    }
  }
  return updates;
}

// Rectangle of cell keys between two corners, given the visible row order and
// selectable column indices. Module-pure so the document keydown closure can
// use it with live ctx values (no stale component scope).
function rectSet(ord, cols, a, f) {
  const ai = ord.indexOf(a.rowId);
  const fi = ord.indexOf(f.rowId);
  if (ai < 0 || fi < 0) return new Set([`${f.rowId}:${f.ci}`]);
  const [r0, r1] = ai <= fi ? [ai, fi] : [fi, ai];
  const [c0, c1] = a.ci <= f.ci ? [a.ci, f.ci] : [f.ci, a.ci];
  const cc = cols.filter((ci) => ci >= c0 && ci <= c1);
  const s = new Set();
  for (let i = r0; i <= r1; i++) for (const ci of cc) s.add(`${ord[i]}:${ci}`);
  return s;
}

// Knapparna i markeringsraden: text, ingen ram, samma höjd som verktygsraden.
const SEL_BTN = { background: 'transparent', border: 0, borderRadius: 4, height: 28, padding: '0 10px', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: 'var(--fg)', whiteSpace: 'nowrap' };

// "Sätt värde ▾": välj kolumn, skriv värdet, Enter sätter det på alla
// markerade produkter i ETT ångra-steg. Ersätter FYLL-raden i tabellhuvudet.
function SetValuePopover({ headers, count, t, onApply, onClose }) {
  const editable = headers
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => !h.hidden && !['image', 'image-library'].includes(h.type));
  const [ci, setCi] = useState(editable[0]?.i ?? 0);
  const [value, setValue] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);
  const apply = () => { if (value !== '') onApply(ci, value); };
  return (
    <div
      ref={ref}
      data-tbl-set-value
      style={{ position: 'absolute', top: 34, left: 0, zIndex: 60, width: 280, background: 'var(--bg)', border: '1px solid var(--rule-2)', borderRadius: 6, boxShadow: '0 8px 24px rgba(0,0,0,0.18)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    >
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--fg-3)' }}>
        {t('selSetColumn')}
        <select value={ci} onChange={(e) => setCi(Number(e.target.value))} style={{ height: 30, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 3, padding: '0 6px', font: 'inherit' }}>
          {editable.map(({ h, i }) => <option key={h.id} value={i}>{h.name}</option>)}
        </select>
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--fg-3)' }}>
        {t('selSetValueLabel')}
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') apply(); }}
          style={{ height: 30, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 3, padding: '0 8px', font: 'inherit' }}
        />
      </label>
      <button
        type="button"
        onClick={apply}
        disabled={value === ''}
        style={{ height: 32, border: 0, borderRadius: 4, background: 'var(--accent)', color: 'var(--bg)', fontWeight: 600, cursor: value === '' ? 'default' : 'pointer', opacity: value === '' ? 0.5 : 1 }}
      >
        {count === 1 ? t('selSetApplyOne') : t('selSetApply', count)}
      </button>
    </div>
  );
}

export default function DataTable({
  searchQuery = '',
  onShownCount,
  compact,
  onImportCsv,
  selectedRows: selectedRowsProp,
  setSelectedRows: setSelectedRowsProp,
  activeCell = null,
  setActiveCell,
  onVisibleRowsChange,
}) {
  const t = useT();
  const { headers, rows, addColumn, addCategoryColumn, addCollectionColumn, addAccessoryColumn, addColumnOfType, addRow, addTypedColumn, removeColumn, reorderColumn, setColumnsHidden, removeColumns, moveColumns, setRowsHidden, moveRows, setCells, groupColumns, setGroupName, setGroupColor, dissolveGroup } = useTableStore();
  const folders = useImageStore((s) => s.folders);

  // Track which folder IDs are already added as image-library columns
  const activeFolderIds = useMemo(() => {
    return new Set(headers.filter((h) => h.type === 'image-library').map((h) => h.imageType));
  }, [headers]);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [uploadModalFiles, setUploadModalFiles] = useState(null); // null = closed; FileList/array = open
  const [addMenuMode, setAddMenuMode] = useState('main'); // 'main' | 'folder'
  const [openFlyout, setOpenFlyout] = useState(null); // 'number' | 'category' | 'image' | null
  const customRoles = useImageStore((s) => s.customRoles);
  const skuColIndex = useMemo(() => findSkuColumnIndex(headers), [headers]);
  // Kolumnen vars namn skrivs om just nu (en i taget), eller null.
  const [editingCol, setEditingCol] = useState(null);
  const addMenuRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);
  // Selection is lifted to TablePage (chunk 5.3) so the right Inspector +
  // StatusFooter can read it; fall back to local state if rendered standalone.
  const [selectedRowsLocal, setSelectedRowsLocal] = useState(new Set());
  const selectedRows = selectedRowsProp ?? selectedRowsLocal;
  const setSelectedRows = setSelectedRowsProp ?? setSelectedRowsLocal;
  const [setValueOpen, setSetValueOpen] = useState(false);
  // Platserna i TablePage där markeringens handlingar och kolumnfakta ritas.
  const [selSlot, setSelSlot] = useState(null);
  const [footerSlot, setFooterSlot] = useState(null);
  useEffect(() => {
    setSelSlot(document.querySelector('[data-tbl-sel-slot]'));
    setFooterSlot(document.querySelector('[data-tbl-footer-sel]'));
  }, []);
  // Fasta kolumnbredder (kort tbl-select-no-layout-shift, steg a): varje
  // kolumn har en bredd i px, sparad per kolumn-ID. Tabellen räknar aldrig om
  // bredderna när panelen öppnas, någon skriver eller en granne blir bredare;
  // den rullar i sidled i stället. En ny kolumn mäts EN gång och sparas.
  const savedWidths = useUiPrefsStore((s) => s.tableColumnWidths);
  const [dragWidth, setDragWidth] = useState(null); // { id, w } medan kanten dras
  const measuredRef = useRef(new Map());
  const columnWidths = useMemo(() => {
    const out = {};
    headers.forEach((h, i) => {
      if (dragWidth && dragWidth.id === h.id) { out[i] = dragWidth.w; return; }
      let w = savedWidths?.[h.id];
      if (!w) {
        w = measuredRef.current.get(h.id);
        if (!w) { w = defaultColumnWidth(h, rows, i); measuredRef.current.set(h.id, w); }
      }
      out[i] = w;
    });
    return out;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rows läses bara för NYA kolumner (mäts en gång)
  }, [headers, savedWidths, dragWidth]);
  // Nyuppmätta bredder sparas, så de står still även efter omladdning.
  useEffect(() => {
    const fresh = {};
    for (const h of headers) {
      if (!savedWidths?.[h.id] && measuredRef.current.has(h.id)) fresh[h.id] = measuredRef.current.get(h.id);
    }
    if (Object.keys(fresh).length) useUiPrefsStore.getState().setPref('tableColumnWidths', { ...(savedWidths || {}), ...fresh });
  }, [headers, savedWidths]);
  const setColumnWidth = (ci, w) => {
    const id = headers[ci]?.id;
    if (!id) return;
    const cur = useUiPrefsStore.getState().tableColumnWidths || {};
    useUiPrefsStore.getState().setPref('tableColumnWidths', { ...cur, [id]: Math.round(w) });
  };
  const [pinnedColumn, setPinnedColumn] = useState(0); // default: first data column (Name)
  const resizingRef = useRef(null);

  // Column resize handlers
  function handleResizeStart(e, colIndex) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const th = e.target.parentElement;
    const startWidth = th.getBoundingClientRect().width;
    const id = headers[colIndex]?.id;
    resizingRef.current = { colIndex, startX, startWidth, w: startWidth };

    function onMouseMove(ev) {
      if (!resizingRef.current) return;
      const diff = ev.clientX - resizingRef.current.startX;
      const newWidth = Math.max(50, resizingRef.current.startWidth + diff);
      resizingRef.current.w = newWidth;
      setDragWidth({ id, w: newWidth });
    }
    function onMouseUp() {
      // Sparas EN gång när kanten släpps, inte för varje musrörelse.
      if (resizingRef.current) setColumnWidth(colIndex, resizingRef.current.w);
      resizingRef.current = null;
      setDragWidth(null);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  // Dubbelklick på kolumnkanten: bredden passas till det bredaste innehållet,
  // som i Sheets. Mäts med cellernas och rubrikens egna typsnitt.
  function autoFitColumn(ci) {
    const table = document.querySelector('.pl-data-grid table');
    const td = table?.querySelector('tbody td:not([colspan])');
    const th = table?.querySelector('tr[data-tour="column-header"] th:nth-child(2)'); // bara för typsnittet
    if (!td || !th) return;
    const ctx = document.createElement('canvas').getContext('2d');
    const width = (font, text) => { ctx.font = font; return ctx.measureText(text).width; };
    const tdStyle = getComputedStyle(td);
    const thStyle = getComputedStyle(th);
    const cellFont = `${tdStyle.fontWeight} ${tdStyle.fontSize} ${tdStyle.fontFamily}`;
    const headFont = `${thStyle.fontWeight} ${thStyle.fontSize} ${thStyle.fontFamily}`;
    let w = width(headFont, String(headers[ci]?.name || '').toUpperCase()) * 1.1 + 56; // glyf + ⋯ + luft
    for (const r of rows) {
      const v = r.cells?.[ci];
      if (v != null && v !== '') w = Math.max(w, width(cellFont, String(v)) + 28);
    }
    setColumnWidth(ci, Math.min(Math.max(w, 60), 480));
  }

  // Close add menu on outside click
  useEffect(() => {
    if (!showAddMenu) return;
    function handleClick(e) {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setShowAddMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showAddMenu]);

  // Reset the menu to its top level whenever it closes, so reopening always
  // starts fresh (no stale flyout or lingering folder sub-mode).
  useEffect(() => {
    if (!showAddMenu) { setOpenFlyout(null); setAddMenuMode('main'); }
  }, [showAddMenu]);

  // Find SKU column index for image-library lookups
  // Samma svar som katalogen: delade SKU_PATTERNS (kort `datatable-sku-canonical`).
  const skuColumnIndex = useMemo(() => findSkuColumnIndex(headers), [headers]);

  // SKU values that appear on more than one row — flagged in the table because
  // a duplicate SKU silently breaks the image-library join.
  const duplicateSkus = useMemo(() => findDuplicateSkus(rows, skuColumnIndex), [rows, skuColumnIndex]);

  const [columnFilters, setColumnFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ colIndex: null, direction: null });
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const dragFromIndex = useRef(null);
  // Column multi-selection (Shift = range, Cmd/Ctrl = toggle). Set of colIndex.
  const [selectedColumns, setSelectedColumns] = useState(new Set());
  // Cell-level selection ("rowId:ci" keys) — declared here, next to the column
  // selection, because the two are mutually exclusive and clear each other.
  // The selection machinery itself lives further down with the other cell ops.
  const [selectedCells, setSelectedCells] = useState(() => new Set());
  const lastSelectedColRef = useRef(null);
  const [confirmDeleteCols, setConfirmDeleteCols] = useState(false);

  function handleHeaderClick(e, i) {
    // Column and cell selection are mutually exclusive — the keyboard ops act
    // on cells first, so a stale cell selection would silently win over the
    // column the user just highlighted ("Copied 1 cell" on a full column).
    setSelectedCells(new Set());
    if (e.shiftKey) {
      e.preventDefault();
      const anchor = lastSelectedColRef.current ?? i;
      const [lo, hi] = anchor <= i ? [anchor, i] : [i, anchor];
      const next = new Set();
      for (let k = lo; k <= hi; k++) next.add(k);
      setSelectedColumns(next);
      lastSelectedColRef.current = i;
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      setSelectedColumns((prev) => {
        const n = new Set(prev);
        if (n.has(i)) n.delete(i); else n.add(i);
        return n;
      });
      lastSelectedColRef.current = i;
      return;
    }
    // Plain click → single-select this column. Sort / filter / lock now live
    // in the header's ⋯ menu, so a stray click can no longer reorder the data.
    setSelectedColumns(new Set([i]));
    lastSelectedColRef.current = i;
  }

  // Row multi-selection via modifier click + drag-reorder state. (The
  // handlers that read filteredAndSortedRows live below its definition.)
  const lastSelectedRowRef = useRef(null);
  const dragFromRowRef = useRef(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);

  const clearColSelection = () => setSelectedColumns(new Set());
  const hideSelectedColumns = () => { setColumnsHidden([...selectedColumns], true); clearColSelection(); };
  // Hide from a column's right-click menu — if the clicked column is part of a
  // multi-selection, hide the WHOLE selection (Sheets behaviour); else just it.
  const hideColumnSmart = (ci) => {
    if (selectedColumns.has(ci) && selectedColumns.size > 1) { setColumnsHidden([...selectedColumns], true); clearColSelection(); }
    else setColumnsHidden([ci], true);
  };
  const selColArr = [...selectedColumns];
  const allSelColsImage = selColArr.length > 0 && selColArr.every((i) => {
    const h = headers[i];
    return h && (h.type === 'image' || h.type === 'image-library');
  });
  const doDeleteSelectedColumns = () => { removeColumns([...selectedColumns]); clearColSelection(); setConfirmDeleteCols(false); };

  function handleColumnFilter(colIndex, value) {
    setColumnFilters((prev) => ({ ...prev, [colIndex]: value }));
  }

  // Explicit sort setter for the header ⋯ menu (asc / desc / null = clear).
  function setSortColumn(colIndex, direction) {
    setSortConfig(direction ? { colIndex, direction } : { colIndex: null, direction: null });
  }
  // Samma sortering från verktygsradens Ordna (kort tbl-sort-and-group-where-the-hand-looks):
  // två ingångar, en mekanism. Ordna säger vad som är sorterat via produlog:table-sorted.
  useEffect(() => {
    const on = (e) => { const { colIndex = null, direction = null } = e.detail || {}; setSortConfig(direction ? { colIndex, direction } : { colIndex: null, direction: null }); };
    window.addEventListener('produlog:table-sort', on);
    return () => window.removeEventListener('produlog:table-sort', on);
  }, []);
  useEffect(() => {
    try { window.__produlogTableSort = sortConfig; } catch { /* ingen DOM */ }
    window.dispatchEvent(new CustomEvent('produlog:table-sorted', { detail: sortConfig }));
  }, [sortConfig]);

  const filteredAndSortedRows = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    let result = rows;

    // Global search
    if (query) {
      result = result.filter((row) =>
        row.cells.some((cell) =>
          (cell ?? '').toLowerCase().includes(query)
        )
      );
    }

    // Per-column filters
    const activeFilters = Object.entries(columnFilters).filter(
      ([, v]) => v && v.trim()
    );
    if (activeFilters.length > 0) {
      // Precompute the backing image list for any active "missing image" filter
      // so we don't re-collect the library per row.
      const missingImgs = {};
      for (const [ci, fv] of activeFilters) {
        const h = headers[Number(ci)];
        if (fv === '__missing__' && h?.type === 'image-library') {
          missingImgs[ci] = imagesForColumn(folders, h);
        }
      }
      result = result.filter((row) =>
        activeFilters.every(([ci, filterVal]) => {
          const idx = Number(ci);
          const header = headers[idx];
          // "Only rows missing an image for this role" QA filter.
          if (filterVal === FILTER_MISSING_IMAGE) {
            if (!header || header.type !== 'image-library') return true;
            return rowMissingImage(row, idx, header, missingImgs[ci], skuColumnIndex);
          }
          // Hälsoradens filter: tomma celler, och texter längre än kortet visar.
          if (filterVal === FILTER_EMPTY) return !String(row.cells[idx] ?? '').trim();
          if (filterVal === FILTER_LONG) return String(row.cells[idx] ?? '').trim().length > LONG_DESCRIPTION_CHARS;
          const cell = (row.cells[idx] ?? '').toLowerCase();
          return cell.includes(filterVal.toLowerCase().trim());
        })
      );
    }

    // Sort — type-aware. Number/price compare numerically, date temporally,
    // everything else falls back to locale string compare. Blanks always sort
    // to the bottom regardless of direction so empty cells don't jump around.
    if (sortConfig.colIndex !== null && sortConfig.direction) {
      const ci = sortConfig.colIndex;
      const dir = sortConfig.direction === 'asc' ? 1 : -1;
      const colType = headers[ci]?.type;
      result = [...result].sort((a, b) => {
        const aVal = a.cells[ci] ?? '';
        const bVal = b.cells[ci] ?? '';
        const aEmpty = aVal === '' || aVal == null;
        const bEmpty = bVal === '' || bVal == null;
        if (aEmpty && bEmpty) return 0;
        if (aEmpty) return 1;
        if (bEmpty) return -1;
        if (isNumericType(colType)) {
          const an = parseNumeric(aVal); const bn = parseNumeric(bVal);
          if (!Number.isNaN(an) && !Number.isNaN(bn)) return (an - bn) * dir;
        } else if (colType === 'date') {
          const ad = parseDate(aVal); const bd = parseDate(bVal);
          if (ad && bd) return (ad.getTime() - bd.getTime()) * dir;
        } else {
          // Untyped column: still try numeric (legacy behaviour) before locale.
          const an = Number(aVal); const bn = Number(bVal);
          if (!Number.isNaN(an) && !Number.isNaN(bn)) return (an - bn) * dir;
        }
        return String(aVal).localeCompare(String(bVal)) * dir;
      });
    }

    return result;
  }, [rows, headers, searchQuery, columnFilters, sortConfig, folders, skuColumnIndex]);

  // Surface the visible (filtered + sorted) rows up so TablePage's
  // StatusFooter can aggregate over exactly what the user sees.
  useEffect(() => {
    onVisibleRowsChange?.(filteredAndSortedRows);
  }, [filteredAndSortedRows, onVisibleRowsChange]);

  // Excel/Sheets-style run merging: a block of CONSECUTIVE hidden rows/columns
  // collapses to a SINGLE marker that restores the whole run on click. Without
  // this, hiding N adjacent rows/cols shows N separate slivers.
  const rowSegments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < filteredAndSortedRows.length; i++) {
      const row = filteredAndSortedRows[i];
      if (!row.hidden) { segs.push({ kind: 'row', row }); continue; }
      const ids = [row.id];
      let j = i + 1;
      while (j < filteredAndSortedRows.length && filteredAndSortedRows[j].hidden) { ids.push(filteredAndSortedRows[j].id); j++; }
      segs.push({ kind: 'hidden', ids, firstRow: row });
      i = j - 1;
    }
    return segs;
  }, [filteredAndSortedRows]);

  // column-groups: a base column + its variant columns (today: language
  // variants, inserted right after their base so the group is contiguous).
  // groupByIndex lets the header tab layer span a group in one cell.
  const { columnGroups, groupByIndex } = useMemo(() => {
    const groups = buildColumnGroups(headers);
    const byIndex = new Map();
    for (const g of groups) for (const i of g.memberIndexes) byIndex.set(i, g);
    return { columnGroups: groups, groupByIndex: byIndex };
  }, [headers]);

  // For columns: the run's marker lives at its first index; every later index
  // in the run is "absorbed" (rendered as nothing by EVERY row type so column
  // alignment never drifts). colRunOf maps a run-start index → its full run.
  const { colAbsorbed, colRunOf } = useMemo(() => {
    const absorbed = new Set();
    const runOf = new Map();
    for (let i = 0; i < headers.length; i++) {
      if (!headers[i].hidden) continue;
      const run = [i];
      let j = i + 1;
      // En dold körning bryts vid en gruppgräns, så en ihopfälld grupp blir
      // EN egen markör under sin egen grupprubrik och aldrig smälter ihop med
      // en dold kolumn bredvid (då tappade rubriken sin plats, colSpan 0).
      const g = groupByIndex.get(i);
      while (j < headers.length && headers[j].hidden && groupByIndex.get(j) === g) { run.push(j); absorbed.add(j); j++; }
      runOf.set(i, run);
      i = j - 1;
    }
    return { colAbsorbed: absorbed, colRunOf: runOf };
  }, [headers, groupByIndex]);

  // En <col> per ritad kolumn, i samma ordning som rubrikraden: en dold
  // körning är EN smal markör (18 px), absorberade index ritas inte.
  const colSlots = useMemo(() => {
    const out = [];
    headers.forEach((h, i) => {
      if (colAbsorbed.has(i)) return;
      out.push({ key: h.id, w: h.hidden ? 18 : columnWidths[i] });
    });
    return out;
  }, [headers, colAbsorbed, columnWidths]);
  const tableMinWidth = 36 + colSlots.reduce((a, s) => a + s.w, 0) + 44;

  function handleDragStart(colIndex) {
    dragFromIndex.current = colIndex;
  }

  function handleDragOver(colIndex) {
    if (dragFromIndex.current === null) return;
    if (colIndex !== dragOverIndex) setDragOverIndex(colIndex);
  }

  function handleDrop(colIndex) {
    const from = dragFromIndex.current;
    if (from !== null && from !== colIndex) {
      // Dragging a column that's part of a multi-selection moves the whole
      // group; otherwise it's a plain single-column reorder.
      if (selectedColumns.has(from) && selectedColumns.size > 1) {
        moveColumns([...selectedColumns], colIndex);
        clearColSelection(); // indices shift after the move — drop stale selection
      } else {
        // Släpps kolumnen PÅ en kolumn i en grupp går den med i gruppen, även
        // när den hamnar i gruppens kant (Calle 2026-11-26). Mitt i en grupp
        // sköter storen det själv (normalizeColumnGroups).
        const target = groupByIndex.get(colIndex);
        const baseId = target ? headers[target.baseIndex]?.id : null;
        const movedId = headers[from]?.id;
        reorderColumn(from, colIndex);
        if (baseId && movedId && movedId !== baseId) {
          const now = useTableStore.getState().headers;
          const inGroup = buildColumnGroups(now).some((g) => now[g.baseIndex]?.id === baseId
            && g.memberIndexes.some((i) => now[i]?.id === movedId));
          if (!inGroup && !now.find((h) => h.id === movedId)?.variantOf) {
            groupColumns(now.findIndex((h) => h.id === baseId), [now.findIndex((h) => h.id === movedId)]);
          }
        }
      }
    }
    dragFromIndex.current = null;
    setDragOverIndex(null);
  }

  function handleDragEnd() {
    dragFromIndex.current = null;
    setDragOverIndex(null);
  }

  // Hälsoraden (kort `tbl-health-strip`): räknas över HELA tabellen, inte
  // det filtrerade urvalet, så siffrorna står still medan hon filtrerar.
  const [healthActiveId, setHealthActiveId] = useState(null);
  const healthItems = useMemo(() => {
    const imgIdx = mainImageColumnIndex(headers);
    return tableHealth(headers, rows, {
      imagesForImageColumn: imgIdx >= 0 ? imagesForColumn(folders, headers[imgIdx]) : [],
      skuColumnIndex,
    });
  }, [headers, rows, folders, skuColumnIndex]);
  // "Visa i tabellen" i Kaisas lista (kort `tbl-one-help-slot-kaisa`):
  // filtrera till luckans rader. Begäran kan ha kommit innan tabellen monterades.
  useEffect(() => {
    const apply = (id) => {
      const x = id && healthItems.find((h) => h.id === id);
      if (!x) return;
      trackActivation(FUNNEL.TABLE_HEALTH, { action: 'filter', id: x.id, count: x.count, via: 'kaisa' });
      setColumnFilters({ [x.colIndex]: x.filter });
      setHealthActiveId(x.id);
    };
    apply(takeTableHealthFilter());
    const onReq = () => apply(takeTableHealthFilter());
    window.addEventListener(TABLE_HEALTH_FILTER_EVENT, onReq);
    return () => window.removeEventListener(TABLE_HEALTH_FILTER_EVENT, onReq);
  }, [healthItems]);
  // Ett filter hon själv ändrat i kolumnmenyn är inte längre hälsoradens.
  useEffect(() => {
    if (!healthActiveId) return;
    const x = healthItems.find((h) => h.id === healthActiveId);
    // Allt lagat medan filtret stod på: släpp filtret, annars står tabellen tom.
    if (!x) { setColumnFilters({}); setHealthActiveId(null); return; }
    const own = x && columnFilters[x.colIndex] === x.filter && Object.values(columnFilters).filter((v) => v && v.trim()).length === 1;
    if (!own) setHealthActiveId(null);
  }, [columnFilters, healthItems, healthActiveId]);

  const hasActiveFilters =
    searchQuery.trim() ||
    Object.values(columnFilters).some((v) => v && v.trim());

  const allVisibleIds = useMemo(() => new Set(filteredAndSortedRows.map((r) => r.id)), [filteredAndSortedRows]);
  // Rubrikens antal följer filtret (småskav 4, UX-rond 2026-12-07: "8 RADER" när 2 syntes).
  const shownCount = hasActiveFilters ? filteredAndSortedRows.length : null;
  useEffect(() => { onShownCount?.(shownCount); }, [shownCount, onShownCount]);

  // ── Sheets-style multi-cell selection + copy/paste/fill ──────────────────
  // selectedCells holds "rowId:ci" keys (state declared up by the column
  // selection). Selection is cell-level (cells own their click/drag/
  // modifiers); whole-row selection stays on the checkbox.
  // Direct cell editing (edit lock OFF): the one cell currently open as a
  // draft editor. seed = the typed character that opened it (replaces the
  // value), null = opened via Enter/double-click (keeps the value selected).
  const editLock = useUiPrefsStore((s) => s.tableEditLock);
  const [editingCell, setEditingCell] = useState(null); // { rowId, ci, seed }
  const cellAnchorRef = useRef(null);   // { rowId, ci } — rectangle anchor (fixed corner)
  const cellFocusRef = useRef(null);    // { rowId, ci } — moving corner (Shift+arrow / drag)
  const cellDraggingRef = useRef(false);
  const copyBufferRef = useRef(null);   // string[][] last internal copy
  const lastCellOpRef = useRef(null);   // prev-value updates for one-step undo
  const [cellFlash, setCellFlash] = useState('');
  const [cellFlashUndo, setCellFlashUndo] = useState(false);
  const cellFlashTimer = useRef(null);
  function flashCells(msg, showUndo = false) {
    setCellFlash(msg);
    setCellFlashUndo(showUndo);
    clearTimeout(cellFlashTimer.current);
    cellFlashTimer.current = setTimeout(() => { setCellFlash(''); setCellFlashUndo(false); }, showUndo ? 4000 : 1800);
  }
  // Ångra går genom tabellstorens historik (kort `tbl-undo-via-undobus`):
  // varje ändring, inte bara klistra/fyll/klipp. Knappen i flash-raden och
  // Cmd+Z gör samma sak.
  function undoLastCellOp() {
    lastCellOpRef.current = null;
    const before = useTableStore.getState().rows;
    if (useTableStore.getState().undo()) { flashCells(t('tableUndone')); selectChangedCell(before); }
    else flashCells(t('tableNothingToUndo'));
  }
  function redoLastCellOp() {
    const before = useTableStore.getState().rows;
    if (useTableStore.getState().redo()) { flashCells(t('tableRedone')); selectChangedCell(before); }
  }
  // Markeringen hoppar till cellen som kom tillbaka, som i Sheets (B16).
  function selectChangedCell(beforeRows) {
    const st = useTableStore.getState();
    const hit = firstChangedCell(beforeRows, st.rows, (i) => !!st.headers[i]?.hidden);
    if (!hit) return;
    cellAnchorRef.current = hit;
    cellFocusRef.current = hit;
    setSelectedCells(new Set([`${hit.rowId}:${hit.ci}`]));
    setActiveCell?.({ rowId: hit.rowId, colIndex: hit.ci });
  }

  // Visible (non-hidden) data column indices, in order — the columns a
  // rectangle can span and that paste/fill walk across.
  const selectableColIndexes = useMemo(
    () => headers.map((h, i) => (h.hidden ? -1 : i)).filter((i) => i >= 0),
    [headers]
  );
  const rowOrderIds = useMemo(
    () => filteredAndSortedRows.filter((r) => !r.hidden).map((r) => r.id),
    [filteredAndSortedRows]
  );
  const cellKey = (rowId, ci) => `${rowId}:${ci}`;
  // Grannraderna i synlig ordning, så en cell vet om området fortsätter över/under den.
  const rowNeighbors = useMemo(() => new Map(rowOrderIds.map((id, i) => [id, [rowOrderIds[i - 1] ?? null, rowOrderIds[i + 1] ?? null]])), [rowOrderIds]);

  function rectBetween(a, f) {
    return rectSet(rowOrderIds, selectableColIndexes, a, f);
  }

  function handleCellMouseDown(rowId, ci, e) {
    // Stop the browser from range-selecting text across cells on shift/drag —
    // that native highlight is what made multi-cell selection feel janky.
    if (e.cancelable) e.preventDefault();
    try { window.getSelection?.()?.removeAllRanges(); } catch { /* noop */ }
    // preventDefault above also blocks the browser's focus move, so a focused
    // search/filter input would keep eating every keystroke (arrows, Shift+
    // arrows, typing) while the cell LOOKS selected. Hand focus to the grid.
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) ae.blur();
    // Mirror of handleHeaderClick: starting a cell selection drops any column
    // selection, so what's highlighted is always what the keyboard ops act on.
    setSelectedColumns((prev) => (prev.size ? new Set() : prev));
    if (e.shiftKey && cellAnchorRef.current) {
      cellFocusRef.current = { rowId, ci };
      setSelectedCells(rectBetween(cellAnchorRef.current, { rowId, ci }));
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      setSelectedCells((prev) => {
        const n = new Set(prev);
        const k = cellKey(rowId, ci);
        if (n.has(k)) n.delete(k); else n.add(k);
        return n;
      });
      cellAnchorRef.current = { rowId, ci };
      cellFocusRef.current = { rowId, ci };
      return;
    }
    cellAnchorRef.current = { rowId, ci };
    cellFocusRef.current = { rowId, ci };
    cellDraggingRef.current = true;
    setSelectedCells(new Set([cellKey(rowId, ci)]));
  }
  function handleCellMouseEnter(rowId, ci) {
    if (!cellDraggingRef.current || !cellAnchorRef.current) return;
    cellFocusRef.current = { rowId, ci };
    setSelectedCells(rectBetween(cellAnchorRef.current, { rowId, ci }));
  }

  // End drag globally (mouseup anywhere).
  useEffect(() => {
    const up = () => { cellDraggingRef.current = false; };
    document.addEventListener('mouseup', up);
    return () => document.removeEventListener('mouseup', up);
  }, []);

  // Keep a live ref for the document keyboard handler (avoids stale closures).
  const cellCtxRef = useRef(null);
  cellCtxRef.current = { selectedCells, selectedColumns, rowOrderIds, selectableColIndexes, headers, rows, anchor: cellAnchorRef.current, editLock, setActiveCell };

  // One step (or edge-jump) from a cell, clamped to the visible grid. Pure
  // given ctx, so it's safe inside the document keydown closure.
  function stepCell(ctx, from, dRow, dCol, toEdge = false) {
    const { rowOrderIds: ord, selectableColIndexes: cols } = ctx;
    const ri = ord.indexOf(from.rowId);
    const cii = cols.indexOf(from.ci);
    if (ri < 0 || cii < 0) return null;
    const nri = toEdge && dRow !== 0 ? (dRow < 0 ? 0 : ord.length - 1) : Math.min(Math.max(ri + dRow, 0), ord.length - 1);
    const ncii = toEdge && dCol !== 0 ? (dCol < 0 ? 0 : cols.length - 1) : Math.min(Math.max(cii + dCol, 0), cols.length - 1);
    return { rowId: ord[nri], ci: cols[ncii] };
  }

  // Collapse the selection to a single cell (plain arrows, Enter↓ / Tab→
  // after a commit) — anchor, focus and active ring all land on it.
  function moveAnchorBy(ctx, dRow, dCol, toEdge = false) {
    if (!ctx.anchor) return;
    const next = stepCell(ctx, ctx.anchor, dRow, dCol, toEdge);
    if (!next) return;
    cellAnchorRef.current = next;
    cellFocusRef.current = next;
    setSelectedCells(new Set([`${next.rowId}:${next.ci}`]));
    ctx.setActiveCell?.({ rowId: next.rowId, colIndex: next.ci });
  }

  // Close the draft editor; on Enter/Tab the selection steps to the next cell
  // so rapid data entry flows like Sheets.
  function closeCellEditor(move) {
    const ec = editingCell;
    setEditingCell(null);
    if (move && ec) {
      moveAnchorBy({ rowOrderIds, selectableColIndexes, anchor: { rowId: ec.rowId, ci: ec.ci }, setActiveCell }, move.dRow, move.dCol);
    }
  }

  // Coerce a pasted string to what the target column accepts.
  const coerceForColumn = (header, raw) => {
    const v = String(raw ?? '');
    if (!header) return v;
    if (isNumericType(header.type)) return v.replace(/[^0-9.,\- ]/g, '').trim();
    return v;
  };
  const isPasteableCol = (header) =>
    header && header.type !== 'image' && header.type !== 'image-library';

  // Which surface owns the keyboard right now. The grid listens on `document`,
  // so it hears every keystroke on the page — including ones meant for Kaisa.
  // Focus alone could not tell them apart: clicking inside Kaisa's panel but
  // missing her textarea (a message, a chip, the padding) leaves focus on a
  // plain div or on <body>, exactly like clicking a grid cell does. The old
  // tagName guard therefore let those keystrokes through and they overwrote the
  // anchor cell — Enter even appended a phantom row — silently. Tracking the
  // last POINTERDOWN models the user's actual intent: "I clicked into Kaisa,
  // so what I type next belongs to Kaisa." Any surface that owns the keyboard
  // marks itself with data-keyboard-scope.
  const keyboardOwnedElsewhereRef = useRef(false);

  useEffect(() => {
    function onPointerDown(e) {
      const t = e.target;
      keyboardOwnedElsewhereRef.current =
        typeof t?.closest === 'function' && !!t.closest('[data-keyboard-scope]');
    }
    function onKey(e) {
      if (keyboardOwnedElsewhereRef.current) {
        // Still on screen → the grid stays silent. Gone (closed via Escape,
        // say) → release the grid without waiting for another click.
        if (document.querySelector('[data-keyboard-scope]')) return;
        keyboardOwnedElsewhereRef.current = false;
      }
      // Never hijack the browser's copy/paste while typing in a field.
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      const ctx = cellCtxRef.current;
      if (!ctx) return;
      const meta = e.metaKey || e.ctrlKey;
      const sel = ctx.selectedCells;

      // Selected COLUMNS (header click) act as a cell selection for the data
      // ops below (copy/paste/cut/fill/clear) — so "copy a column, paste into
      // another column" just works. Cell selection wins when both exist.
      let opSel = sel;
      if (!opSel.size && ctx.selectedColumns?.size) {
        opSel = new Set();
        const cols = ctx.selectableColIndexes.filter((ci) => ctx.selectedColumns.has(ci));
        for (const rowId of ctx.rowOrderIds) for (const ci of cols) opSel.add(`${rowId}:${ci}`);
      }
      const opCtx = opSel === sel ? ctx : { ...ctx, selectedCells: opSel };

      if (e.key === 'Escape' && (sel.size || ctx.selectedColumns?.size)) {
        setSelectedCells(new Set());
        setSelectedColumns(new Set());
        return;
      }

      // Delete/Backspace clears the selected cells (Sheets behaviour).
      if ((e.key === 'Delete' || e.key === 'Backspace') && opSel.size) {
        e.preventDefault();
        if (ctx.editLock) { flashCells(t('tblTypingIsOff')); return; }
        const updates = [];
        for (const key of opSel) {
          const [rowId, ci] = splitCellKey(key);
          if (!isPasteableCol(ctx.headers[ci])) continue;
          updates.push({ rowId, colIndex: ci, value: '' });
        }
        if (updates.length) {
          lastCellOpRef.current = captureUndo(opCtx, updates);
          setCells(updates);
          flashCells(t('tblCleared', updates.length), true);
        }
        return;
      }

      // Arrows: plain = move active cell; Shift = grow/shrink the rectangle
      // from the anchor (the moving corner follows, backing shrinks); Cmd =
      // jump to the grid edge; Cmd+Shift = select to the edge. All Sheets.
      const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (ARROWS[e.key] && !e.altKey && ctx.anchor && sel.size) {
        e.preventDefault();
        const [dr, dc] = ARROWS[e.key];
        if (e.shiftKey) {
          const from = cellFocusRef.current || ctx.anchor;
          const next = stepCell(ctx, from, dr, dc, meta);
          if (!next) return;
          cellFocusRef.current = next;
          setSelectedCells(rectSet(ctx.rowOrderIds, ctx.selectableColIndexes, ctx.anchor, next));
        } else {
          moveAnchorBy(ctx, dr, dc, meta);
        }
        return;
      }

      // Tab / Shift+Tab walk right/left (when no editor is open).
      if (e.key === 'Tab' && !meta && ctx.anchor && sel.size) {
        e.preventDefault();
        moveAnchorBy(ctx, 0, e.shiftKey ? -1 : 1);
        return;
      }

      // Cmd/Ctrl+A: select every visible cell (only once the grid is engaged —
      // a selection or anchor exists — so global select-all stays untouched).
      if (meta && (e.key === 'a' || e.key === 'A') && (sel.size || ctx.anchor)) {
        e.preventDefault();
        const all = new Set();
        for (const rowId of ctx.rowOrderIds) for (const ci of ctx.selectableColIndexes) all.add(`${rowId}:${ci}`);
        setSelectedCells(all);
        return;
      }

      if (meta && (e.key === 'c' || e.key === 'C') && opSel.size) {
        // Build a TSV rectangle from the selection's bounding box.
        const grid = selectionToGrid(opCtx);
        copyBufferRef.current = grid;
        const tsv = grid.map((r) => r.join('\t')).join('\n');
        try { navigator.clipboard?.writeText(tsv); } catch { /* internal buffer still works */ }
        flashCells(t('tblCopied', opSel.size));
        e.preventDefault();
        return;
      }

      if (meta && (e.key === 'v' || e.key === 'V') && opSel.size) {
        e.preventDefault();
        if (ctx.editLock) { flashCells(t('tblTypingIsOff')); return; }
        const applyGrid = (grid) => {
          if (!grid || !grid.length) return;
          const updates = pasteGridIntoSelection(opCtx, grid, coerceForColumn, isPasteableCol);
          if (updates.length) {
            lastCellOpRef.current = captureUndo(opCtx, updates);
            setCells(updates);
            flashCells(t('tblPasted', updates.length), true);
          }
        };
        // Internal buffer (a prior in-app Cmd+C) is the reliable, synchronous
        // path for the core "copy one cell → fill many" flow. With no internal
        // copy, fall back to the system clipboard (external paste, e.g. Sheets).
        if (copyBufferRef.current) {
          applyGrid(copyBufferRef.current);
        } else if (navigator.clipboard?.readText) {
          navigator.clipboard.readText().then((t) => applyGrid(parseClipboardGrid(t))).catch(() => {});
        }
        return;
      }

      // Fill-down (Cmd/Ctrl+D): each column's top selected value flows down.
      if (meta && (e.key === 'd' || e.key === 'D') && opSel.size) {
        e.preventDefault();
        if (ctx.editLock) { flashCells(t('tblTypingIsOff')); return; }
        const updates = fillDownSelection(opCtx, coerceForColumn, isPasteableCol);
        if (updates.length) {
          lastCellOpRef.current = captureUndo(opCtx, updates);
          setCells(updates);
          flashCells(t('tblFilled', updates.length), true);
        }
        return;
      }

      // Cut (Cmd/Ctrl+X): copy the selection, then clear it (undoable).
      if (meta && (e.key === 'x' || e.key === 'X') && opSel.size) {
        e.preventDefault();
        if (ctx.editLock) { flashCells(t('tblTypingIsOff')); return; }
        const grid = selectionToGrid(opCtx);
        copyBufferRef.current = grid;
        try { navigator.clipboard?.writeText(grid.map((r) => r.join('\t')).join('\n')); } catch { /* noop */ }
        const updates = [];
        for (const key of opSel) {
          const [rowId, ci] = splitCellKey(key);
          if (!isPasteableCol(ctx.headers[ci])) continue;
          updates.push({ rowId, colIndex: ci, value: '' });
        }
        if (updates.length) {
          lastCellOpRef.current = captureUndo(opCtx, updates);
          setCells(updates);
          flashCells(t('tblCutCells', updates.length), true);
        }
        return;
      }

      // Ångra (Cmd/Ctrl+Z) och gör om (Cmd/Ctrl+Shift+Z, Ctrl+Y): tabellens
      // hela historik. Inmatningsfält har redan släppts av vakten ovan, så en
      // öppen cell behåller webbläsarens egen ångra för texten.
      if (meta && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redoLastCellOp(); else undoLastCellOp();
        return;
      }
      if (e.ctrlKey && !e.metaKey && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        redoLastCellOp();
        return;
      }

      // Direct editing (edit lock OFF): Enter opens the anchor cell's editor
      // keeping its value; typing a character opens it with that character
      // replacing the value — exactly like Sheets.
      if (!ctx.editLock && !meta && !e.altKey && ctx.anchor && sel.size) {
        const h = ctx.headers[ctx.anchor.ci];
        if (!isPasteableCol(h)) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          setEditingCell({ rowId: ctx.anchor.rowId, ci: ctx.anchor.ci, seed: null });
          return;
        }
        if (e.key.length === 1) {
          e.preventDefault();
          setEditingCell({ rowId: ctx.anchor.rowId, ci: ctx.anchor.ci, seed: h.type === 'date' ? null : e.key });
          return;
        }
      }
    }
    // Capture phase: the flag must be set before any stopPropagation upstream.
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleRowSelect(e, rowId) {
    if (e.shiftKey) {
      const ordered = filteredAndSortedRows.map((r) => r.id);
      const anchor = lastSelectedRowRef.current ?? rowId;
      const a = ordered.indexOf(anchor);
      const b = ordered.indexOf(rowId);
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        setSelectedRows(new Set(ordered.slice(lo, hi + 1)));
      }
    } else {
      setSelectedRows((prev) => {
        const n = new Set(prev);
        if (n.has(rowId)) n.delete(rowId); else n.add(rowId);
        return n;
      });
    }
    lastSelectedRowRef.current = rowId;
  }

  function handleRowDrop(targetRowId) {
    const from = dragFromRowRef.current;
    if (from != null && from !== targetRowId) {
      const ids = (selectedRows.has(from) && selectedRows.size > 1) ? [...selectedRows] : [from];
      moveRows(ids, targetRowId);
    }
    dragFromRowRef.current = null;
    setDragOverRowId(null);
  }

  const hideSelectedRows = () => { setRowsHidden([...selectedRows], true); setSelectedRows(new Set()); };
  // Hide from a row's right-click menu — same selection-aware behaviour.
  const hideRowSmart = (rowId) => {
    if (selectedRows.has(rowId) && selectedRows.size > 1) { setRowsHidden([...selectedRows], true); setSelectedRows(new Set()); }
    else setRowsHidden([rowId], true);
  };
  const allSelected = selectedRows.size > 0 && selectedRows.size === allVisibleIds.size;
  const someSelected = selectedRows.size > 0;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(allVisibleIds));
    }
  }

  function toggleSelectRow(rowId) {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId); else next.add(rowId);
      return next;
    });
  }

  function clearSelection() {
    setSelectedRows(new Set());
    setSetValueOpen(false);
  }

  // En markerad kolumn: fakta längst ned i stället för en rad ovanför tabellen.
  const colStatsLine = (() => {
    if (selectedColumns.size !== 1) return '';
    const ci = [...selectedColumns][0];
    const filled = rows.filter((r) => String(r.cells?.[ci] ?? '').trim() !== '').length;
    return t('selColStats', headers[ci]?.name || '', filled, rows.length - filled);
  })();

  return (
    <div className="pl-data-grid" style={{ overscrollBehaviorX: 'contain' }}>
      {/* Cell copy/paste/fill flash — transient confirmation toast, with an
          inline Undo for destructive ops (paste/fill/cut). Cmd/Ctrl+Z also works. */}
      {cellFlash && (
        <div
          className="pl-mono pl-caps"
          style={{
            // Ovanför samtyckesraden när den visas: annars täckte den Ångra
            // för varje förstagångsbesökare (mätt i e2e 2026-11-01).
            position: 'fixed', bottom: 18 + (document.querySelector('[aria-label="Cookie consent"]')?.offsetHeight || 0), left: '50%', transform: 'translateX(-50%)',
            background: 'var(--accent)', color: 'var(--bg)', fontSize: 10, letterSpacing: '0.08em',
            padding: '7px 14px', borderRadius: 6, zIndex: 200, boxShadow: '0 6px 20px rgba(0,0,0,0.25)',
            pointerEvents: cellFlashUndo ? 'auto' : 'none', display: 'flex', alignItems: 'center', gap: 10,
          }}
        >
          {cellFlash}
          {cellFlashUndo && (
            <button
              onClick={undoLastCellOp}
              className="pl-mono pl-caps"
              style={{
                background: 'var(--bg)', color: 'var(--accent)', border: 0, cursor: 'pointer',
                fontSize: 9, letterSpacing: '0.08em', padding: '3px 8px', borderRadius: 4, fontWeight: 600,
              }}
            >
              {t('tableUndoButton')}
            </button>
          )}
        </div>
      )}
      <TableHealthStrip
        items={healthItems}
        activeId={healthActiveId}
        onShown={(items) => trackActivation(FUNNEL.TABLE_HEALTH, { action: 'shown', ids: items.map((x) => x.id) })}
        onFilter={(x) => {
          trackActivation(FUNNEL.TABLE_HEALTH, { action: 'filter', id: x.id, count: x.count });
          setColumnFilters({ [x.colIndex]: x.filter });
          setHealthActiveId(x.id);
        }}
        onClear={() => { setColumnFilters({}); setHealthActiveId(null); }}
        onKaisa={(x) => {
          trackActivation(FUNNEL.TABLE_HEALTH, { action: 'kaisa', id: x.id, count: x.count });
          window.dispatchEvent(new CustomEvent('produlog:kaisa-ask', { detail: { text: t('assistantPresetShortenCmd') } }));
        }}
      />
      {/* Markeringens handlingar läggs OVANPÅ verktygsradens vänstra del
          (TablePage, data-tbl-sel-slot) i stället för som egna rader ovanför
          tabellen: inget byter höjd, inget knuffas (kort
          tbl-select-no-layout-shift, Calle 2026-11-23 och 26). Inga
          hjälpmeningar; förklaringen bor i hovringen. En ENDA markerad kolumn
          ger ingen rad alls (allt finns i kolumnens meny), bara fakta längst ned. */}
      {selSlot && (someSelected || selectedColumns.size > 1) && createPortal(
        <div
          data-tbl-sel-bar
          style={{ position: 'absolute', inset: 0, zIndex: 3, display: 'flex', alignItems: 'center', gap: 2, background: 'var(--bg-2)' }}
        >
          <button
            type="button"
            onClick={() => { if (someSelected) clearSelection(); else clearColSelection(); setSetValueOpen(false); }}
            aria-label={t('selClear')}
            title={t('selClear')}
            style={SEL_BTN}
          >
            ✕
          </button>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', padding: '0 10px 0 2px', whiteSpace: 'nowrap' }}>
            {someSelected
              ? (selectedRows.size === 1 ? t('tblSelProduct') : t('tblSelProducts', selectedRows.size))
              : t('selColumns', selectedColumns.size)}
          </span>
          {someSelected ? (
            <>
              <span style={{ position: 'relative' }}>
                <button type="button" onClick={() => setSetValueOpen((o) => !o)} title={t('selSetValueTitle')} aria-expanded={setValueOpen} style={SEL_BTN}>
                  {t('selSetValue')} ▾
                </button>
                {setValueOpen && (
                  <SetValuePopover
                    headers={headers}
                    count={selectedRows.size}
                    t={t}
                    onApply={(ci, value) => {
                      setCells([...selectedRows].map((rowId) => ({ rowId, colIndex: ci, value })));
                      flashCells(t('selSetDone', selectedRows.size), true);
                      setSetValueOpen(false);
                    }}
                    onClose={() => setSetValueOpen(false)}
                  />
                )}
              </span>
              <button type="button" onClick={hideSelectedRows} title={t('selHideRowsTitle')} style={SEL_BTN}>{t('selHide')}</button>
              <button
                type="button"
                title={t('selDeleteRowsTitle')}
                onClick={() => {
                  // EN handling = ETT ångra-steg (inte en per rad), och ingen grå
                  // systemruta: raderingen går att ångra direkt i flash-raden.
                  const n = selectedRows.size;
                  const { rows: all, setRows } = useTableStore.getState();
                  setRows(all.filter((r) => !selectedRows.has(r.id)));
                  clearSelection();
                  flashCells(t('tableRowsDeleted', n), true);
                }}
                style={{ ...SEL_BTN, color: 'var(--warn)' }}
              >
                {t('selDelete')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                title={t('selGroupTitle')}
                onClick={() => { const [first, ...rest] = [...selectedColumns].sort((a, b) => a - b); groupColumns(first, rest); clearColSelection(); }}
                style={SEL_BTN}
              >
                {t('selGroup')}
              </button>
              <button type="button" onClick={hideSelectedColumns} title={t('selHideColsTitle')} style={SEL_BTN}>{t('selHide')}</button>
              <button type="button" onClick={() => setConfirmDeleteCols(true)} title={t('selDeleteColsTitle')} style={{ ...SEL_BTN, color: 'var(--warn)' }}>{t('selDelete')}</button>
            </>
          )}
        </div>,
        selSlot,
      )}
      {footerSlot && selectedColumns.size === 1 && !someSelected && createPortal(
        <>
          <span style={{ color: 'var(--fg-4)' }}>·</span>
          <span data-tbl-col-stats>{colStatsLine}</span>
        </>,
        footerSlot,
      )}

      {confirmDeleteCols && (
        <ConfirmDialog
          title={allSelColsImage ? t('deleteColImageTitle', `${selectedColumns.size}`) : t('deleteColsTitle', selectedColumns.size)}
          message={allSelColsImage ? t('deleteColImageBody') : t('deleteColsBody', selectedColumns.size)}
          danger={!allSelColsImage}
          confirmLabel={allSelColsImage ? t('removeAction') : t('deleteAction')}
          onConfirm={doDeleteSelectedColumns}
          onCancel={() => setConfirmDeleteCols(false)}
        />
      )}

      {/* Fasta bredder via <colgroup>: varje kolumn har sin px-bredd, den sista
          (+) tar resten. Tabellen fyller ytan men en kolumn ändrar aldrig bredd
          av att panelen öppnas eller någon skriver; blir ytan för smal rullar
          tabellen i sidled (minWidth). */}
      <table className="app-themed border-collapse border" style={{ tableLayout: 'fixed', width: '100%', minWidth: tableMinWidth }}>
        <colgroup>
          <col style={{ width: 36 }} />
          {colSlots.map((s) => <col key={s.key} style={{ width: s.w }} />)}
          <col />
        </colgroup>
        <thead>
          {/* column-groups tab layer — a thin row above the headers that spans a
              base column and its variants (e.g. Beskrivning + its translations),
              with one click to collapse/expand the whole group. Only rendered
              when a group actually exists, so single-language tables are
              untouched. Column slots mirror the header row exactly (absorbed
              hidden-run indexes are skipped) so alignment never drifts. */}
          {columnGroups.length > 0 && (
            <tr>
              <th className="border-0 sticky top-0 z-20" style={{ width: 36, padding: 0, background: 'var(--bg-2)' }} />
              {(() => {
                const cells = [];
                let i = 0;
                while (i < headers.length) {
                  if (colAbsorbed.has(i)) { i += 1; continue; }
                  const g = groupByIndex.get(i);
                  if (!g) {
                    cells.push(<th key={`gt-${i}`} className="border-0 sticky top-0 z-20" style={{ padding: 0, background: 'var(--bg-2)' }} />);
                    i += 1;
                    continue;
                  }
                  let slots = 0;
                  let k = i;
                  while (k < headers.length && groupByIndex.get(k) === g) {
                    if (!colAbsorbed.has(k)) slots += 1;
                    k += 1;
                  }
                  // Ihopfälld = HELA gruppen dold, även första kolumnen (kort
                  // column-group-collapse-hides-all). Den dolda körningen ritas
                  // som en smal ‹›-markör under rubriken.
                  const collapsed = g.memberIndexes.every((mi) => headers[mi]?.hidden);
                  cells.push(
                    <ColumnGroupTab
                      key={`gt-${g.baseIndex}`}
                      group={g}
                      slots={slots}
                      collapsed={collapsed}
                      onToggle={() => setColumnsHidden(g.memberIndexes, !collapsed)}
                      onRename={(name) => setGroupName(g.baseIndex, name)}
                      onSetColor={(c) => setGroupColor(g.baseIndex, c)}
                      onDissolve={() => dissolveGroup(g.baseIndex)}
                    />
                  );
                  i = k;
                }
                return cells;
              })()}
              <th className="border-0 sticky top-0 z-20" style={{ padding: 0, background: 'var(--bg-2)' }} />
            </tr>
          )}
          {/* Header row */}
          <tr data-tour="column-header">
            {/* Select all checkbox */}
            <th className={`border ${compact ? 'px-1 py-1' : 'px-2 py-1.5'} sticky top-0 z-20 text-center`} style={{ width: 36 }}>
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                onChange={toggleSelectAll}
              />
            </th>
            {headers.map((header, i) => {
              // Absorbed into an earlier hidden-column run → render nothing so the
              // whole run reads as ONE marker (alignment matches every row type).
              if (colAbsorbed.has(i)) return null;
              // Hidden column (run start) → thin clickable marker that reveals the
              // whole run. Rendered in BOTH thead and every row (see TableRow) at
              // the same slot so the table's column alignment never drifts.
              if (header.hidden) {
                const run = colRunOf.get(i) || [i];
                return (
                  <th
                    key={header.id}
                    onClick={() => setColumnsHidden(run, false)}
                    title={run.length > 1 ? t('showHiddenColsN', run.length) : `${t('showColumn')}: ${header.name}`}
                    className="border sticky top-0 z-20 cursor-pointer select-none"
                    style={{ width: 18, minWidth: 18, padding: 0, color: 'var(--fg-4)', background: 'var(--bg-2)' }}
                  >
                    ‹›
                  </th>
                );
              }
              const isPinned = pinnedColumn === i;
              return (
                <TableHeader
                  key={header.id}
                  header={header}
                  colIndex={i}
                  editingTitle={editingCol === i}
                  compact={compact}
                  width={columnWidths[i]}
                  sortDirection={sortConfig.colIndex === i ? sortConfig.direction : null}
                  onSort={(e) => handleHeaderClick(e, i)}
                  onSortDir={(dir) => setSortColumn(i, dir)}
                  selected={selectedColumns.has(i)}
                  onHide={hideColumnSmart}
                  hideCount={selectedColumns.has(i) && selectedColumns.size > 1 ? selectedColumns.size : 1}
                  onResizeStart={(e) => handleResizeStart(e, i)}
                  isPinned={isPinned}
                  onTogglePin={() => setPinnedColumn(isPinned ? null : i)}
                  filterValue={columnFilters[i]}
                  onFilterChange={(v) => handleColumnFilter(i, v)}
                  isDragOver={dragOverIndex === i}
                  onDragStart={() => handleDragStart(i)}
                  onDragOver={() => handleDragOver(i)}
                  onDrop={() => handleDrop(i)}
                  onDragEnd={handleDragEnd}
                  // Skuggan säger att kolumnerna glider in under den låsta, i stället för att
                  // halva ord ("U", "01") ser ut att stå i den (småskav 3, 2026-12-07).
                  pinStyle={isPinned ? { position: 'sticky', left: 0, zIndex: 30, backgroundColor: 'var(--app-header-bg, var(--bg-2))', boxShadow: 'var(--pin-shadow, 6px 0 8px -6px rgba(0,0,0,0.55))' } : undefined}
                  onDoubleClick={() => setEditingCol(i)}
                  onEditDone={() => setEditingCol((c) => (c === i ? null : c))}
                  onAutoFit={() => autoFitColumn(i)}
                  onFileDrop={(ci, files) => setUploadModalFiles(files)}
                  canGroupSelection={selectedColumns.has(i) && selectedColumns.size >= 2 ? selectedColumns.size - 1 : 0}
                  onGroupSelected={() => { groupColumns(i, [...selectedColumns].filter((c) => c !== i)); clearColSelection(); }}
                  hasGroupChildren={headers.some((h) => h.groupOf === header.id)}
                />
              );
            })}
            <th
              className={`border px-1 py-1.5 sticky top-0 relative ${showAddMenu ? 'z-50' : 'z-20'}`}
              ref={addMenuRef}
            >
              <button
                onClick={() => setShowAddMenu(!showAddMenu)}
                className="w-8 h-8 flex items-center justify-center text-lg font-bold transition-colors"
                style={{ background: 'var(--bg-3)', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}
                title={t('addColumn')}
              >
                +
              </button>
              {showAddMenu && (
                <div className="pl-grid-menu absolute right-0 top-full mt-1 border rounded-xl py-1 min-w-[280px] z-50">
                  {addMenuMode === 'folder' ? (
                    <>
                      <button
                        onClick={() => setAddMenuMode('main')}
                        className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1.5"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
                        {t('back')}
                      </button>
                      <div className="border-t border-gray-100 my-0.5" />
                      <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{t('fromSpecificFolder')}</div>
                      {folders.length > 0 ? (
                        <FolderMenuGrouped
                          folders={folders}
                          filterType="product"
                          activeFolderIds={activeFolderIds}
                          onToggle={(f) => {
                            const colIndex = headers.findIndex((h) => h.type === 'image-library' && h.imageType === f.id);
                            if (colIndex !== -1) removeColumn(colIndex);
                          }}
                          onAdd={(f, role) => {
                            const colName = role ? `${f.name} (${IMAGE_ROLES[role]?.label || role})` : f.name;
                            addTypedColumn(colName, 'image-library', f.id, role);
                            setShowAddMenu(false);
                            setAddMenuMode('main');
                          }}
                        />
                      ) : (
                        <div className="px-3 py-2 text-xs text-gray-400 italic">{t('noData')}</div>
                      )}
                    </>
                  ) : (
                    <div className="py-1" onMouseLeave={() => setOpenFlyout(null)}>
                      {/* Text — direct */}
                      <MenuLeafRow
                        glyph="T"
                        label={t('columnTypeText')}
                        onHover={() => setOpenFlyout(null)}
                        onClick={() => { const n = headers.length; addColumn(); setShowAddMenu(false); setEditingCol(n); }}
                      />

                      {/* Number ▸ Siffra / Belopp */}
                      <MenuParentRow
                        glyph="#"
                        label={t('columnTypeNumber')}
                        isOpen={openFlyout === 'number'}
                        onHover={() => setOpenFlyout('number')}
                      >
                        <button
                          onClick={() => { const n = headers.length; addColumnOfType('number'); setShowAddMenu(false); setEditingCol(n); }}
                          className="w-full text-left px-3 py-2 hover:bg-gray-50"
                        >
                          <div className="text-sm text-gray-700">{t('numberPlain')}</div>
                          <div className="text-[10px] text-gray-400">{t('numberPlainHint')}</div>
                        </button>
                        <button
                          onClick={() => { const n = headers.length; addColumnOfType('price', { currency: 'kr' }); setShowAddMenu(false); setEditingCol(n); }}
                          className="w-full text-left px-3 py-2 hover:bg-gray-50"
                        >
                          <div className="text-sm text-gray-700">{t('numberAmount')}</div>
                          <div className="text-[10px] text-gray-400">{t('numberAmountHint')}</div>
                        </button>
                      </MenuParentRow>

                      {/* Category ▸ Main / Sub. We badge the row when the role is
                          already in use so users see the dedup hand-off before
                          it happens (the store still does the actual reassign). */}
                      <MenuParentRow
                        glyph="◇"
                        label={t('columnTypeCategory')}
                        isOpen={openFlyout === 'category'}
                        onHover={() => setOpenFlyout('category')}
                      >
                        {CATEGORY_ROLES.map((role) => {
                          const existing = headers.find((h) => h.role === role);
                          const label = categoryLevelLabel(t, levelOfRole(role));
                          return (
                            <button
                              key={role}
                              onClick={() => { addCategoryColumn(role); setShowAddMenu(false); }}
                              className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-amber-50 text-amber-600 shrink-0">
                                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                  <line x1="7" y1="7" x2="7.01" y2="7" />
                                </svg>
                              </span>
                              <span className="flex-1">{label}</span>
                              {existing && (
                                <span className="text-[9px] text-amber-600 italic ml-auto" title={`Currently on column "${existing.name}" — adding here will reassign the tag.`}>
                                  {t('reassign')}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </MenuParentRow>

                      {/* Collection — direct (single role). Sibling of Category:
                          a higher-level grouping that slices the catalog into
                          sections. Cells take comma-separated names so a product
                          can belong to several collections. */}
                      <MenuLeafRow
                        glyph="◈"
                        label={t('columnTypeCollection')}
                        onHover={() => setOpenFlyout(null)}
                        onClick={() => { addCollectionColumn(); setShowAddMenu(false); }}
                      />

                      {/* Accessory of — direct (single role). Links a product row
                          to its parent product(s); cells take comma-separated
                          parent SKUs/names so one add-on can serve several
                          products. Picked via the cell's product picker. */}
                      <MenuLeafRow
                        glyph="⊕"
                        label={t('columnTypeAccessory')}
                        onHover={() => setOpenFlyout(null)}
                        onClick={() => { addAccessoryColumn(); setShowAddMenu(false); }}
                      />

                      {/* Image ▸ create new / use role / from folder */}
                      <MenuParentRow
                        glyph="▦"
                        label={t('columnTypeImage')}
                        isOpen={openFlyout === 'image'}
                        onHover={() => setOpenFlyout('image')}
                      >
                        <button
                          onClick={() => { setUploadModalFiles([]); setShowAddMenu(false); }}
                          className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" y1="3" x2="12" y2="15" />
                          </svg>
                          {t('createImageColumn')}
                        </button>
                        {folders.length > 0 && (
                          <>
                            <div className="border-t border-gray-100 my-1" />
                            <ImageRolePickerMenu
                              folders={folders}
                              customRoles={customRoles}
                              rows={rows}
                              skuColIndex={skuColIndex}
                              onPickRole={(roleKey, label) => {
                                addTypedColumn(label, 'image-library', '__all__', roleKey);
                                setShowAddMenu(false);
                              }}
                              onOpenFolderPicker={() => setAddMenuMode('folder')}
                            />
                          </>
                        )}
                      </MenuParentRow>

                      {/* Date — direct */}
                      <MenuLeafRow
                        glyph="◔"
                        label={t('columnTypeDate')}
                        onHover={() => setOpenFlyout(null)}
                        onClick={() => { const n = headers.length; addColumnOfType('date'); setShowAddMenu(false); setEditingCol(n); }}
                      />

                      {/* Färger — direkt (kort tbl-column-types-one-list: fanns bara i kolumnmenyn) */}
                      <MenuLeafRow
                        glyph="●"
                        label={t('columnTypeColors')}
                        onHover={() => setOpenFlyout(null)}
                        onClick={() => { const n = headers.length; addColumnOfType('colors'); setShowAddMenu(false); setEditingCol(n); }}
                      />
                    </div>
                  )}
                </div>
              )}
            </th>
          </tr>
        </thead>
        <tbody>
          {rowSegments.map((seg) => (
            seg.kind === 'hidden' ? (
              // Run of CONSECUTIVE hidden rows → one very thin Excel-style sliver
              // that nearly vanishes (a clickable double-line marker). Click
              // restores the whole run. Non-destructive (rows still export/lay
              // out — this just pulls them from the working view).
              <tr
                key={`hidden-${seg.firstRow.id}`}
                className="group/hidden cursor-pointer"
                style={{ height: 9 }}
                onClick={() => setRowsHidden(seg.ids, false)}
                title={seg.ids.length > 1
                  ? t('showHiddenRowsN', seg.ids.length)
                  : `${t('showRow')}: ${String(seg.firstRow.cells?.[0] ?? '').trim() || `#${seg.firstRow.id}`}`}
              >
                <td className="border p-0 text-center" style={{ width: 36, background: 'var(--bg-2)' }}>
                  {/* Tiny reveal marker; turns accent on hover. */}
                  <span
                    className="inline-flex items-center justify-center select-none transition-colors group-hover/hidden:text-[var(--accent)]"
                    style={{ height: 9, fontSize: 9, lineHeight: 1, color: 'var(--fg-4)' }}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="6 9 12 15 18 9" /></svg>
                  </span>
                </td>
                {/* Collapsed double-line strip — reads as a hidden gap. A run of
                    several shows a small count so it's clear more than one hides. */}
                <td
                  colSpan={headers.length + 1}
                  className="p-0 pl-hidden-strip transition-colors text-left"
                  style={{ background: 'var(--bg-2)', height: 9, boxShadow: 'inset 0 1px 0 0 var(--rule-2), inset 0 -1px 0 0 var(--rule-2)' }}
                >
                  {seg.ids.length > 1 && (
                    <span className="pl-mono pl-caps opacity-0 group-hover/hidden:opacity-100 transition-opacity" style={{ fontSize: 8, color: 'var(--accent)', paddingLeft: 6 }}>
                      {t('showHiddenRowsN', seg.ids.length)}
                    </span>
                  )}
                </td>
              </tr>
            ) : (
              <TableRow key={seg.row.id} row={seg.row} headers={headers} skuColumnIndex={skuColumnIndex} duplicateSkus={duplicateSkus} compact={compact} columnWidths={columnWidths} pinnedColumn={pinnedColumn} selectedColumns={selectedColumns} colAbsorbed={colAbsorbed} onPreviewImage={setPreviewImage} selected={selectedRows.has(seg.row.id)} onToggleSelect={() => toggleSelectRow(seg.row.id)} activeCell={activeCell} onCellActivate={setActiveCell ? (ci) => setActiveCell({ rowId: seg.row.id, colIndex: ci }) : undefined}
                onModifierSelect={(e) => handleRowSelect(e, seg.row.id)}
                selectedCells={selectedCells}
                prevRowId={rowNeighbors.get(seg.row.id)?.[0] ?? null}
                nextRowId={rowNeighbors.get(seg.row.id)?.[1] ?? null}
                onCellMouseDown={handleCellMouseDown}
                onCellMouseEnter={handleCellMouseEnter}
                editLock={editLock}
                cellEdit={editingCell && editingCell.rowId === seg.row.id ? editingCell : null}
                onCellEditStart={(ci, seed) => setEditingCell({ rowId: seg.row.id, ci, seed: seed ?? null })}
                onCellEditClose={closeCellEditor}
                onHide={hideRowSmart}
                hideCount={selectedRows.has(seg.row.id) && selectedRows.size > 1 ? selectedRows.size : 1}
                onDragStartRow={() => { dragFromRowRef.current = seg.row.id; }}
                onDragOverRow={() => { if (dragOverRowId !== seg.row.id) setDragOverRowId(seg.row.id); }}
                onDropRow={() => handleRowDrop(seg.row.id)}
                onDragEndRow={() => { dragFromRowRef.current = null; setDragOverRowId(null); }}
                isDragOverRow={dragOverRowId === seg.row.id}
              />
            )
          ))}
          {filteredAndSortedRows.length === 0 && (
            <tr>
              <td
                colSpan={headers.length + 2}
                className="border px-3 py-4 text-center"
              >
                {hasActiveFilters ? (
                  <span className="pl-mono text-sm" style={{ color: 'var(--fg-3)' }}>{t('noRowsMatch')}</span>
                ) : (
                  <div className="flex flex-col items-center py-8">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="mb-3" style={{ color: 'var(--fg-4)' }} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v6m0 0H3m6 0h12M3 9v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9m0 0H3" />
                    </svg>
                    <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--fg)' }}>{t('noProductsYet')}</h3>
                    <p className="text-sm mb-4 max-w-xs" style={{ color: 'var(--fg-3)' }}>{t('noProductsDesc')}</p>
                    <div className="flex items-center gap-2">
                      {onImportCsv && (
                        <button
                          onClick={onImportCsv}
                          className="pl-mono pl-caps px-4 py-2 text-xs font-medium flex items-center gap-1.5"
                          style={{ background: 'var(--accent)', color: 'var(--bg)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" y1="3" x2="12" y2="15" />
                          </svg>
                          {t('importCsv')}
                        </button>
                      )}
                      <button
                        onClick={addRow}
                        className="pl-mono pl-caps px-4 py-2 text-xs font-medium flex items-center gap-1.5"
                        style={{ border: '1px solid var(--rule-2)', color: 'var(--fg-2)' }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                        {t('addFirstRow')}
                      </button>
                    </div>
                  </div>
                )}
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          {/* Add-row looks like a real empty row: same thin cell/column
              dividers as data rows, + in the checkbox column, whole row
              clickable. */}
          <tr
            onClick={addRow}
            data-tour="add-row"
            className="group/addrow cursor-pointer"
            style={{ height: 32 }}
            title={t('addRow')}
          >
            <td className="border text-center align-middle" style={{ width: 36 }}>
              <span
                className="inline-flex items-center justify-center select-none transition-colors group-hover/addrow:text-[var(--accent)]"
                style={{ fontSize: 16, lineHeight: 1, color: 'var(--fg-4)' }}
              >
                +
              </span>
            </td>
            {headers.map((header, ci) => (
              // Match the collapsed run structure so the add-row stays aligned.
              colAbsorbed.has(ci) ? null :
              header.hidden ? (
                <td key={header.id} className="border" style={{ width: 18, minWidth: 18, padding: 0, background: 'var(--bg-2)' }} />
              ) : (
                <td key={header.id} className="border" />
              )
            ))}
            <td className="border" />
          </tr>
        </tfoot>
      </table>
      {hasActiveFilters && (
        <div className="mt-1 text-xs text-gray-400" style={{ position: 'sticky', left: 0, width: 'max-content' }}>
          {t('showingXofY', filteredAndSortedRows.length, rows.length)}
        </div>
      )}
      {previewImage && (
        <ImagePreviewModal
          image={previewImage}
          onClose={() => setPreviewImage(null)}
        />
      )}
      {uploadModalFiles !== null && (
        <UploadAndCreateColumnModal
          initialFiles={uploadModalFiles}
          onClose={() => setUploadModalFiles(null)}
        />
      )}
    </div>
  );
}
