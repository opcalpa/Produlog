import { useState, useRef, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import ColumnHeaderMenu from './ColumnHeaderMenu';

export default function TableHeader({
  header,
  colIndex,
  editingTitle,
  compact,
  width,
  sortDirection,
  onSort,
  onResizeStart,
  isPinned,
  onTogglePin,
  filterValue,
  onFilterChange,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  pinStyle,
  onDoubleClick,
}) {
  const t = useT();
  const { updateHeader, updateHeaderType, removeColumn } = useTableStore();
  const [name, setName] = useState(header.name);
  const [showFilter, setShowFilter] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const filterRef = useRef(null);

  function handleBlur() {
    if (name.trim() && name !== header.name) {
      updateHeader(colIndex, name.trim());
    } else {
      setName(header.name);
    }
  }

  // Close filter on outside click
  useEffect(() => {
    if (!showFilter) return;
    function handleClick(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setShowFilter(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showFilter]);

  const arrow =
    sortDirection === 'asc' ? ' \u2191' : sortDirection === 'desc' ? ' \u2193' : '';

  const hasFilter = filterValue && filterValue.trim();

  return (
    <th
      draggable={!editingTitle}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver?.();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop?.();
      }}
      onDragEnd={onDragEnd}
      onDoubleClick={onDoubleClick}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuPosition({ x: e.clientX, y: e.clientY });
      }}
      className={`group border border-gray-300 bg-gray-100 ${compact ? 'px-2 py-1 text-xs' : 'px-2 py-1.5 text-sm'} text-left font-semibold text-gray-700 whitespace-nowrap sticky top-0 z-20 relative ${
        isPinned ? 'z-30' : ''
      } ${!editingTitle ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragOver ? 'border-l-2 border-l-gray-900' : ''}`}
      style={{
        ...(width ? { width, minWidth: width, maxWidth: width } : {}),
        ...(pinStyle || {}),
      }}
    >
      <div className="flex items-center gap-1">
        {editingTitle ? (
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
            className="border rounded px-1 py-0.5 text-sm w-full min-w-[60px]"
          />
        ) : (
          <button
            onClick={onSort}
            className="hover:text-gray-900 cursor-pointer select-none truncate flex-1 text-left"
            title={t('clickToSort')}
          >
            {header.name}
            {arrow && (
              <span className="text-gray-700 ml-0.5">{arrow}</span>
            )}
          </button>
        )}
        {editingTitle ? (
          <>
            <select
              value={header.type}
              onChange={(e) => updateHeaderType(colIndex, e.target.value)}
              className="border rounded text-xs px-1 py-0.5"
            >
              <option value="text">Text</option>
              <option value="image">Image</option>
            </select>
            <button
              onClick={() => removeColumn(colIndex)}
              className="text-red-500 hover:text-red-700 text-xs font-bold ml-1"
              title={t('removeColumn')}
            >
              -
            </button>
          </>
        ) : (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            {/* Filter button */}
            {header.type !== 'image' && header.type !== 'image-library' && (
              <div className="relative" ref={filterRef}>
                <button
                  onClick={(e) => { e.stopPropagation(); setShowFilter(!showFilter); }}
                  className={`p-0.5 rounded transition-colors ${hasFilter ? 'text-gray-900' : 'text-gray-400 opacity-0 group-hover:opacity-100 hover:text-gray-600'}`}
                  title={t('filter')}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                  </svg>
                </button>
                {showFilter && (
                  <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-2 min-w-[180px]">
                    <input
                      type="text"
                      value={filterValue ?? ''}
                      onChange={(e) => onFilterChange(e.target.value)}
                      placeholder={`${t('filter')}...`}
                      className="border border-gray-200 rounded px-2 py-1 text-xs w-full text-gray-900 placeholder-gray-400 bg-white focus:outline-none focus:ring-1 focus:ring-gray-300"
                      autoFocus
                      onKeyDown={(e) => { if (e.key === 'Escape') setShowFilter(false); }}
                    />
                    {hasFilter && (
                      <button
                        onClick={() => { onFilterChange(''); setShowFilter(false); }}
                        className="text-xs text-gray-400 hover:text-gray-600 mt-1"
                      >
                        {t('clear')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* Pin button */}
            <button
              onClick={(e) => { e.stopPropagation(); onTogglePin?.(); }}
              className={`p-0.5 rounded transition-colors ${isPinned ? 'text-gray-500' : 'text-gray-400 opacity-0 group-hover:opacity-100 hover:text-gray-600'}`}
              title={isPinned ? t('unpinColumn') : t('pinColumn')}
            >
              {isPinned ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1">
                  <path d="M12 2C9.24 2 7 4.24 7 7v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7c0-2.76-2.24-5-5-5zm0 2c1.65 0 3 1.35 3 3v3H9V7c0-1.65 1.35-3 3-3z" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                </svg>
              )}
            </button>
          </div>
        )}
      </div>
      {/* Resize handle */}
      <div
        onMouseDown={onResizeStart}
        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-gray-400/40 active:bg-gray-900/50 z-10"
      />

      {menuPosition && (
        <ColumnHeaderMenu
          header={header}
          colIndex={colIndex}
          position={menuPosition}
          onUpdateType={(ci, type, meta) => updateHeaderType(ci, type, meta)}
          onRename={() => onDoubleClick?.()}
          onRemove={(ci) => removeColumn(ci)}
          onClose={() => setMenuPosition(null)}
        />
      )}
    </th>
  );
}
