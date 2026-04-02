import { useState, useRef, useEffect } from 'react';
import useTableStore from '../../store/useTableStore';
import ImageCell from './ImageCell';
import ImageLibraryCell from './ImageLibraryCell';
import { useT } from '../../i18n/useI18n';

export default function TableRow({ row, headers, skuColumnIndex, compact, columnWidths, pinnedColumn, onPreviewImage }) {
  const t = useT();
  const { updateCell, removeRow, duplicateRow } = useTableStore();
  const [editing, setEditing] = useState(false);
  const [contextMenu, setContextMenu] = useState(null); // { x, y }
  const menuRef = useRef(null);
  const rowRef = useRef(null);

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
      <div className="border-t border-gray-100 my-1" />
      <button
        onClick={() => { if (confirm(t('deleteRow'))) { removeRow(row.id); setContextMenu(null); } }}
        className="w-full text-left px-3 py-1.5 hover:bg-red-50 flex items-center gap-2 text-red-500"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>
        {t('delete')}
      </button>
    </>
  );

  return (
    <tr
      ref={rowRef}
      className="hover:bg-gray-50 group/row"
      onContextMenu={handleContextMenu}
    >
      {/* Row action column — kebab menu */}
      <td className={`border border-gray-300 ${compact ? 'px-1 py-0.5' : 'px-1 py-1'} text-center whitespace-nowrap bg-white`}>
        <div className="relative flex items-center justify-center">
          <button
            onClick={() => setContextMenu(contextMenu ? null : (() => {
              const rect = rowRef.current?.getBoundingClientRect();
              return rect ? { x: rect.left + 40, y: rect.top + rect.height / 2 } : { x: 100, y: 100 };
            })())}
            className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            title={t('edit')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>
        </div>
      </td>

      {/* Data cells */}
      {headers.map((header, ci) => {
        const hasWidth = columnWidths?.[ci];
        const isPinned = pinnedColumn === ci;
        return (
          <td
            key={header.id}
            className={`border border-gray-300 ${compact ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'} ${isPinned ? 'z-10' : ''} relative group/cell`}
            style={{
              ...(hasWidth ? { maxWidth: hasWidth, width: hasWidth } : {}),
              ...(isPinned ? { position: 'sticky', left: 40, backgroundColor: 'white' } : {}),
            }}
            onDoubleClick={() => { if (!editing) setEditing(true); }}
          >
            {header.type === 'image-library' ? (
              <ImageLibraryCell
                matchValue={sku}
                folderId={header.imageType}
                matchField="sku"
                roleFilter={header.imageRole || undefined}
                onPreview={onPreviewImage}
              />
            ) : header.type === 'image' ? (
              <ImageCell
                value={row.cells[ci] ?? ''}
                editing={editing}
                onChange={(val) => updateCell(row.id, ci, val)}
              />
            ) : editing ? (
              <input
                type="text"
                value={row.cells[ci] ?? ''}
                onChange={(e) => updateCell(row.id, ci, e.target.value)}
                className={`border rounded px-1 py-0.5 ${compact ? 'text-xs' : 'text-sm'} w-full`}
              />
            ) : (
              <>
                <span className={`block ${hasWidth ? 'truncate' : ''}`}>{row.cells[ci] ?? ''}</span>
                {/* Hover edit icon */}
                <span className="absolute top-1 right-1 opacity-0 group-hover/cell:opacity-40 hover:!opacity-100 cursor-pointer transition-opacity" onClick={() => setEditing(true)} title={t('editRow')}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
                </span>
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
            className="fixed bg-white border border-gray-200 rounded-lg shadow-lg py-1 w-44 z-[100] text-[13px]"
            style={{ left: contextMenu.x, top: contextMenu.y, transform: 'translateY(-50%)' }}
          >
            {menuItems}
          </div>
        </td>
      )}
    </tr>
  );
}
