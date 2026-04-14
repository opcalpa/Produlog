import { useState, useMemo, useRef, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore, { IMAGE_ROLES } from '../../store/useImageStore';
import TableHeader from './TableHeader';
import TableRow from './TableRow';
import ImagePreviewModal from '../images/ImagePreviewModal';
import { useT } from '../../i18n/useI18n';

// Collect all folders flat
function collectAllFolders(folders) {
  let result = [];
  for (const f of folders) {
    result.push(f);
    if (f.children.length > 0) result = result.concat(collectAllFolders(f.children));
  }
  return result;
}

// Heuristic: does this folder (or its subtree) contain images linked to SKUs?
function folderHasProductLinks(folder) {
  for (const img of folder.images || []) {
    if ((img.tags?.skus?.length || 0) > 0) return true;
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


export default function DataTable({ searchQuery = '', compact, onImportCsv }) {
  const t = useT();
  const { headers, rows, addColumn, addRow, addTypedColumn, removeColumn, reorderColumn } = useTableStore();
  const folders = useImageStore((s) => s.folders);

  // Track which folder IDs are already added as image-library columns
  const activeFolderIds = useMemo(() => {
    return new Set(headers.filter((h) => h.type === 'image-library').map((h) => h.imageType));
  }, [headers]);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const addMenuRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [bulkValues, setBulkValues] = useState({});
  const [columnWidths, setColumnWidths] = useState({});
  const [pinnedColumn, setPinnedColumn] = useState(0); // default: first data column (Name)
  const resizingRef = useRef(null);
  const tableRef = useRef(null);

  // Column resize handlers
  function handleResizeStart(e, colIndex) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const th = e.target.parentElement;
    const startWidth = th.getBoundingClientRect().width;
    resizingRef.current = { colIndex, startX, startWidth };

    function onMouseMove(ev) {
      if (!resizingRef.current) return;
      const diff = ev.clientX - resizingRef.current.startX;
      const newWidth = Math.max(50, resizingRef.current.startWidth + diff);
      setColumnWidths((prev) => ({ ...prev, [resizingRef.current.colIndex]: newWidth }));
    }
    function onMouseUp() {
      resizingRef.current = null;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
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

  // Find SKU column index for image-library lookups
  const skuColumnIndex = useMemo(() => {
    return headers.findIndex(
      (h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr'
    );
  }, [headers]);

  const [columnFilters, setColumnFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ colIndex: null, direction: null });
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const dragFromIndex = useRef(null);

  function handleColumnFilter(colIndex, value) {
    setColumnFilters((prev) => ({ ...prev, [colIndex]: value }));
  }

  function handleSort(colIndex) {
    setSortConfig((prev) => {
      if (prev.colIndex !== colIndex) return { colIndex, direction: 'asc' };
      if (prev.direction === 'asc') return { colIndex, direction: 'desc' };
      return { colIndex: null, direction: null };
    });
  }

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
      result = result.filter((row) =>
        activeFilters.every(([ci, filterVal]) => {
          const cell = (row.cells[Number(ci)] ?? '').toLowerCase();
          return cell.includes(filterVal.toLowerCase().trim());
        })
      );
    }

    // Sort
    if (sortConfig.colIndex !== null && sortConfig.direction) {
      const ci = sortConfig.colIndex;
      const dir = sortConfig.direction === 'asc' ? 1 : -1;
      result = [...result].sort((a, b) => {
        const aVal = a.cells[ci] ?? '';
        const bVal = b.cells[ci] ?? '';
        // Try numeric comparison
        const aNum = Number(aVal);
        const bNum = Number(bVal);
        if (!isNaN(aNum) && !isNaN(bNum) && aVal !== '' && bVal !== '') {
          return (aNum - bNum) * dir;
        }
        return aVal.localeCompare(bVal) * dir;
      });
    }

    return result;
  }, [rows, searchQuery, columnFilters, sortConfig]);

  function handleDragStart(colIndex) {
    dragFromIndex.current = colIndex;
  }

  function handleDragOver(colIndex) {
    if (dragFromIndex.current === null) return;
    if (colIndex !== dragOverIndex) setDragOverIndex(colIndex);
  }

  function handleDrop(colIndex) {
    if (dragFromIndex.current !== null && dragFromIndex.current !== colIndex) {
      reorderColumn(dragFromIndex.current, colIndex);
    }
    dragFromIndex.current = null;
    setDragOverIndex(null);
  }

  function handleDragEnd() {
    dragFromIndex.current = null;
    setDragOverIndex(null);
  }

  const hasActiveFilters =
    searchQuery.trim() ||
    Object.values(columnFilters).some((v) => v && v.trim());

  const allVisibleIds = useMemo(() => new Set(filteredAndSortedRows.map((r) => r.id)), [filteredAndSortedRows]);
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

  function applyBulkEdit(colIndex) {
    const value = bulkValues[colIndex];
    if (value === undefined || value === '') return;
    const { updateCell } = useTableStore.getState();
    for (const rowId of selectedRows) {
      updateCell(rowId, colIndex, value);
    }
    setBulkValues((prev) => { const next = { ...prev }; delete next[colIndex]; return next; });
  }

  function clearSelection() {
    setSelectedRows(new Set());
    setBulkValues({});
  }

  return (
    <div className="overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
      {/* Bulk edit bar */}
      {someSelected && (
        <div className="flex items-center gap-3 px-4 py-2 mb-2 bg-gray-900 text-white text-xs">
          <span className="font-medium">{selectedRows.size} {selectedRows.size === 1 ? 'row' : 'rows'} selected</span>
          <button onClick={clearSelection} className="text-gray-400 hover:text-white transition-colors">
            Clear
          </button>
          <div className="flex-1" />
          <button
            onClick={() => {
              if (confirm(t('deleteRow'))) {
                const { removeRow } = useTableStore.getState();
                for (const id of selectedRows) removeRow(id);
                clearSelection();
              }
            }}
            className="text-red-400 hover:text-red-300 transition-colors"
          >
            Delete selected
          </button>
        </div>
      )}

      <table className={`border-collapse border border-gray-300 ${compact ? 'table-fixed' : 'w-full'}`} style={compact ? { width: 'max-content', minWidth: '100%' } : undefined}>
        <thead>
          {/* Header row */}
          <tr>
            {/* Select all checkbox */}
            <th className={`border border-gray-300 bg-gray-100 ${compact ? 'px-1 py-1' : 'px-2 py-1.5'} sticky top-0 z-20 text-center`} style={{ width: 36 }}>
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                onChange={toggleSelectAll}
                className="rounded border-gray-300 text-gray-900 focus:ring-gray-400"
              />
            </th>
            {headers.map((header, i) => {
              const isPinned = pinnedColumn === i;
              return (
                <TableHeader
                  key={header.id}
                  header={header}
                  colIndex={i}
                  editingTitle={editingTitle}
                  compact={compact}
                  width={columnWidths[i]}
                  sortDirection={sortConfig.colIndex === i ? sortConfig.direction : null}
                  onSort={() => handleSort(i)}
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
                  pinStyle={isPinned ? { position: 'sticky', left: 0, zIndex: 30, backgroundColor: 'var(--app-header-bg, #f3f4f6)' } : undefined}
                  onDoubleClick={() => setEditingTitle(!editingTitle)}
                />
              );
            })}
            <th
              className="border border-gray-300 bg-gray-50 px-1 py-1.5 sticky top-0 z-20 relative"
              ref={addMenuRef}
            >
              <button
                onClick={() => setShowAddMenu(!showAddMenu)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 text-lg font-bold transition-colors"
                title={t('addColumn')}
              >
                +
              </button>
              {showAddMenu && (
                <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[200px] z-50">
                  <button
                    onClick={() => { addColumn(); setShowAddMenu(false); }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    {t('textColumn')}
                  </button>
                  {folders.length > 0 && (
                    <>
                      <div className="border-t border-gray-100 my-1" />
                      <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{t('imageLibrary')}</div>
                      <FolderMenuGrouped
                        folders={folders}
                        filterType="product"
                        activeFolderIds={activeFolderIds}
                        onToggle={(f) => {
                          // Remove the column for this folder
                          const colIndex = headers.findIndex((h) => h.type === 'image-library' && h.imageType === f.id);
                          if (colIndex !== -1) removeColumn(colIndex);
                        }}
                        onAdd={(f, role) => {
                          const colName = role ? `${f.name} (${IMAGE_ROLES[role]?.label || role})` : f.name;
                          addTypedColumn(colName, 'image-library', f.id, role);
                        }}
                      />
                    </>
                  )}
                </div>
              )}
            </th>
          </tr>
        </thead>
        <tbody>
          {/* Bulk edit row — shown when rows are selected */}
          {someSelected && (
            <tr className="bg-amber-50">
              <td className="border border-gray-300 px-2 py-1 text-center">
                <span className="text-[9px] uppercase tracking-wider text-amber-600 font-semibold">Bulk</span>
              </td>
              {headers.map((header, ci) => (
                <td key={header.id} className="border border-gray-300 px-1 py-1">
                  {header.type === 'text' && (
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={bulkValues[ci] ?? ''}
                        onChange={(e) => setBulkValues((prev) => ({ ...prev, [ci]: e.target.value }))}
                        placeholder={`All ${header.name}...`}
                        className="flex-1 border border-amber-200 rounded px-1.5 py-0.5 text-xs outline-none focus:border-amber-400 min-w-0"
                      />
                      {bulkValues[ci] && (
                        <button
                          onClick={() => applyBulkEdit(ci)}
                          className="text-[9px] uppercase tracking-wider px-2 py-0.5 bg-gray-900 text-white rounded hover:bg-gray-800 font-medium shrink-0"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  )}
                </td>
              ))}
              <td className="border border-gray-300" />
            </tr>
          )}
          {filteredAndSortedRows.map((row) => (
            <TableRow key={row.id} row={row} headers={headers} skuColumnIndex={skuColumnIndex} compact={compact} columnWidths={columnWidths} pinnedColumn={pinnedColumn} onPreviewImage={setPreviewImage} selected={selectedRows.has(row.id)} onToggleSelect={() => toggleSelectRow(row.id)} />
          ))}
          {filteredAndSortedRows.length === 0 && (
            <tr>
              <td
                colSpan={headers.length + 2}
                className="border border-gray-300 px-3 py-4 text-center"
              >
                {hasActiveFilters ? (
                  <span className="text-gray-400 text-sm">{t('noRowsMatch')}</span>
                ) : (
                  <div className="flex flex-col items-center py-8">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="text-gray-300 mb-3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v6m0 0H3m6 0h12M3 9v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9m0 0H3" />
                    </svg>
                    <h3 className="text-base font-semibold text-gray-700 mb-1">{t('noProductsYet')}</h3>
                    <p className="text-sm text-gray-400 mb-4 max-w-xs">{t('noProductsDesc')}</p>
                    <div className="flex items-center gap-2">
                      {onImportCsv && (
                        <button
                          onClick={onImportCsv}
                          className="px-4 py-2 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-700 font-medium flex items-center gap-1.5"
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
                        className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-700 font-medium flex items-center gap-1.5"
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
          <tr>
            <td
              colSpan={headers.length + 2}
              className="border border-gray-300 bg-gray-50 px-1 py-1"
            >
              <button
                onClick={addRow}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 text-lg font-bold transition-colors mx-auto"
                title={t('addRow')}
              >
                +
              </button>
            </td>
          </tr>
        </tfoot>
      </table>
      {hasActiveFilters && (
        <div className="mt-1 text-xs text-gray-400">
          {t('showingXofY', filteredAndSortedRows.length, rows.length)}
        </div>
      )}
      {previewImage && (
        <ImagePreviewModal
          image={previewImage}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}
