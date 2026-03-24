import { useState, useMemo, useRef, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import useImageStore, { FOLDER_TYPES } from '../../store/useImageStore';
import TableHeader from './TableHeader';
import TableRow from './TableRow';
import ImagePreviewModal from '../images/ImagePreviewModal';

// Collect all folders (flat) that match a given type, or all if no filter
function collectFoldersByType(folders, filterType) {
  let result = [];
  for (const f of folders) {
    const types = f.types || [];
    if (!filterType || types.includes(filterType)) {
      result.push(f);
    }
    if (f.children.length > 0) {
      result = result.concat(collectFoldersByType(f.children, filterType));
    }
  }
  return result;
}

function FolderMenuGrouped({ folders, filterType, onSelect }) {
  // Show folders matching the filter type first, then "Alla mappar" with the rest
  const matching = collectFoldersByType(folders, filterType);
  const allFlat = collectFoldersByType(folders, null);
  const nonMatching = allFlat.filter((f) => !matching.some((m) => m.id === f.id));
  const typeLabel = filterType ? FOLDER_TYPES[filterType]?.label : null;

  return (
    <>
      {matching.length > 0 && typeLabel && (
        <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">{typeLabel}</div>
      )}
      {matching.map((f) => (
        <button
          key={f.id}
          onClick={() => onSelect(f)}
          className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-indigo-400 flex-shrink-0">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          {f.name}
        </button>
      ))}
      {nonMatching.length > 0 && (
        <>
          <div className="border-t border-gray-100 my-1" />
          <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">Alla mappar</div>
          {nonMatching.map((f) => (
            <button
              key={f.id}
              onClick={() => onSelect(f)}
              className="w-full text-left px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 flex items-center gap-2"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-gray-300 flex-shrink-0">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              {f.name}
            </button>
          ))}
        </>
      )}
      {matching.length === 0 && nonMatching.length === 0 && (
        <div className="px-3 py-2 text-xs text-gray-400 italic">Inga mappar i bildbiblioteket</div>
      )}
    </>
  );
}

function FolderMenuItem({ folder, depth, onSelect }) {
  return (
    <>
      <button
        onClick={() => onSelect(folder)}
        className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
        style={{ paddingLeft: `${depth * 12 + 12}px` }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-indigo-400 flex-shrink-0">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        {folder.name}
      </button>
      {folder.children.map((child) => (
        <FolderMenuItem key={child.id} folder={child} depth={depth + 1} onSelect={onSelect} />
      ))}
    </>
  );
}

export default function DataTable({ editingTitle, searchQuery = '' }) {
  const { headers, rows, addColumn, addTypedColumn, reorderColumn } = useTableStore();
  const folders = useImageStore((s) => s.folders);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const addMenuRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);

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

  return (
    <div className="overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
      <table className="border-collapse border border-gray-300 w-full">
        <thead>
          {/* Header row */}
          <tr>
            <th className="border border-gray-300 bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-700 sticky top-0 left-0 z-30">
              Actions
            </th>
            {headers.map((header, i) => (
              <TableHeader
                key={header.id}
                header={header}
                colIndex={i}
                editingTitle={editingTitle}
                sortDirection={sortConfig.colIndex === i ? sortConfig.direction : null}
                onSort={() => handleSort(i)}
                isDragOver={dragOverIndex === i}
                onDragStart={() => handleDragStart(i)}
                onDragOver={() => handleDragOver(i)}
                onDrop={() => handleDrop(i)}
                onDragEnd={handleDragEnd}
              />
            ))}
            <th
              className="border border-gray-300 bg-gray-50 px-1 py-2 sticky top-0 z-20 relative"
              rowSpan={2}
              ref={addMenuRef}
            >
              <button
                onClick={() => setShowAddMenu(!showAddMenu)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-lg font-bold transition-colors"
                title="Add column"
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
                    Textkolumn
                  </button>
                  {folders.length > 0 && (
                    <>
                      <div className="border-t border-gray-100 my-1" />
                      <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Bildbibliotek</div>
                      <FolderMenuGrouped
                        folders={folders}
                        filterType="product"
                        onSelect={(f) => {
                          addTypedColumn(f.name, 'image-library', f.id);
                          setShowAddMenu(false);
                        }}
                      />
                    </>
                  )}
                </div>
              )}
            </th>
          </tr>
          {/* Column filter row */}
          <tr>
            <th className="border border-gray-300 bg-gray-50 px-1 py-1 sticky z-20" style={{ top: 37 }} />
            {headers.map((header, i) => (
              <th key={header.id} className="border border-gray-300 bg-gray-50 px-1 py-1 sticky z-20" style={{ top: 37 }}>
                {header.type !== 'image' && (
                  <input
                    type="text"
                    value={columnFilters[i] ?? ''}
                    onChange={(e) => handleColumnFilter(i, e.target.value)}
                    placeholder="Filter..."
                    className="border border-gray-200 rounded px-1.5 py-0.5 text-xs w-full focus:outline-none focus:ring-1 focus:ring-indigo-300"
                  />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filteredAndSortedRows.map((row) => (
            <TableRow key={row.id} row={row} headers={headers} skuColumnIndex={skuColumnIndex} onPreviewImage={setPreviewImage} />
          ))}
          {filteredAndSortedRows.length === 0 && (
            <tr>
              <td
                colSpan={headers.length + 2}
                className="border border-gray-300 px-3 py-4 text-center text-gray-400 text-sm"
              >
                {hasActiveFilters ? 'No rows match your filters' : 'No data'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {hasActiveFilters && (
        <div className="mt-1 text-xs text-gray-400">
          Showing {filteredAndSortedRows.length} of {rows.length} rows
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
