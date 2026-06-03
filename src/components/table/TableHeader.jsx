import { useState, useRef, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import ColumnHeaderMenu from './ColumnHeaderMenu';
import { isCategoryRole, categoryColumnName, levelOfRole } from '../../lib/categoryLevels';

function ColTypeGlyph({ type, role }) {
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
  onFileDrop,
}) {
  const t = useT();
  const { updateHeader, updateHeaderType, removeColumn, setHeaderRole } = useTableStore();
  const [name, setName] = useState(header.name);
  const [showFilter, setShowFilter] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const [fileDropHover, setFileDropHover] = useState(false);
  const filterRef = useRef(null);
  const isImageCol = header.type === 'image' || header.type === 'image-library';
  // Category columns are self-naming (locked to the canonical "Category Main"
  // etc.) so they read clearly when browsing headers and can't be free-text
  // renamed.
  const isCatCol = isCategoryRole(header.role);
  const displayName = isCatCol ? categoryColumnName(levelOfRole(header.role)) : header.name;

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
      onDoubleClick={isCatCol ? undefined : onDoubleClick}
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
        ...(isDragOver ? { boxShadow: 'inset 2px 0 0 0 var(--accent)' } : {}),
        ...(fileDropHover ? { boxShadow: 'inset 0 0 0 2px var(--accent)', background: 'var(--accent-tint)' } : {}),
      }}
    >
      <div className="flex items-center gap-1.5">
        {!editingTitle && <ColTypeGlyph type={header.type} role={header.role} />}
        {editingTitle ? (
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
            className="pl-mono px-1 py-0.5 text-sm w-full min-w-[60px]"
          />
        ) : (
          <button
            onClick={onSort}
            className="pl-mono cursor-pointer select-none truncate flex-1 text-left"
            title={t('clickToSort')}
            style={{ color: 'inherit' }}
          >
            {displayName}
            {arrow && (
              <span className="ml-0.5" style={{ color: 'var(--accent)' }}>{arrow}</span>
            )}
          </button>
        )}
        {editingTitle ? (
          <>
            <select
              value={header.type}
              onChange={(e) => updateHeaderType(colIndex, e.target.value)}
              className="text-xs px-1 py-0.5"
              style={{ background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}
            >
              <option value="text">Text</option>
              <option value="image">Image</option>
            </select>
            <button
              onClick={() => removeColumn(colIndex)}
              className="text-xs font-bold ml-1"
              style={{ color: 'var(--warn)' }}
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
                  className={`p-0.5 rounded transition-opacity ${hasFilter ? '' : 'opacity-0 group-hover:opacity-100'}`}
                  style={{ color: hasFilter ? 'var(--accent)' : 'var(--fg-3)' }}
                  title={t('filter')}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                  </svg>
                </button>
                {showFilter && (
                  <div className="pl-grid-menu absolute top-full left-0 mt-1 z-50 border rounded-lg p-2 min-w-[180px]">
                    <input
                      type="text"
                      value={filterValue ?? ''}
                      onChange={(e) => onFilterChange(e.target.value)}
                      placeholder={`${t('filter')}...`}
                      className="pl-mono px-2 py-1 text-xs w-full focus:outline-none"
                      style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)' }}
                      autoFocus
                      onKeyDown={(e) => { if (e.key === 'Escape') setShowFilter(false); }}
                    />
                    {hasFilter && (
                      <button
                        onClick={() => { onFilterChange(''); setShowFilter(false); }}
                        className="text-xs mt-1"
                        style={{ color: 'var(--fg-3)' }}
                      >
                        {t('clear')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* Image-library column: QA filter to surface rows whose SKU has no
                image tagged for this role. */}
            {header.type === 'image-library' && (
              <div className="relative" ref={filterRef}>
                <button
                  onClick={(e) => { e.stopPropagation(); setShowFilter(!showFilter); }}
                  className={`p-0.5 rounded transition-opacity ${hasFilter ? '' : 'opacity-0 group-hover:opacity-100'}`}
                  style={{ color: hasFilter ? 'var(--accent)' : 'var(--fg-3)' }}
                  title={t('filter')}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                  </svg>
                </button>
                {showFilter && (
                  <div className="pl-grid-menu absolute top-full left-0 mt-1 z-50 border rounded-lg p-2 min-w-[190px]">
                    <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--fg)' }}>
                      <input
                        type="checkbox"
                        checked={filterValue === '__missing__'}
                        onChange={(e) => onFilterChange(e.target.checked ? '__missing__' : '')}
                      />
                      {t('onlyMissingImage')}
                    </label>
                  </div>
                )}
              </div>
            )}
            {/* Pin button */}
            <button
              onClick={(e) => { e.stopPropagation(); onTogglePin?.(); }}
              className={`p-0.5 rounded transition-opacity ${isPinned ? '' : 'opacity-0 group-hover:opacity-100'}`}
              style={{ color: isPinned ? 'var(--accent)' : 'var(--fg-3)' }}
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
          onRemove={(ci) => removeColumn(ci)}
          onClose={() => setMenuPosition(null)}
        />
      )}
    </th>
  );
}
