import { useState } from 'react';
import useTableStore from '../../store/useTableStore';

export default function TableHeader({
  header,
  colIndex,
  editingTitle,
  sortDirection,
  onSort,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) {
  const { updateHeader, updateHeaderType, removeColumn } = useTableStore();
  const [name, setName] = useState(header.name);

  function handleBlur() {
    if (name.trim() && name !== header.name) {
      updateHeader(colIndex, name.trim());
    } else {
      setName(header.name);
    }
  }

  const arrow =
    sortDirection === 'asc' ? ' \u2191' : sortDirection === 'desc' ? ' \u2193' : '';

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
      className={`border border-gray-300 bg-gray-100 px-3 py-2 text-left text-sm font-semibold text-gray-700 whitespace-nowrap sticky top-0 z-20 ${
        !editingTitle ? 'cursor-grab active:cursor-grabbing' : ''
      } ${isDragOver ? 'border-l-2 border-l-indigo-500' : ''}`}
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
            className="hover:text-indigo-600 cursor-pointer select-none"
            title="Click to sort"
          >
            {header.name}
            {arrow && (
              <span className="text-indigo-500 ml-0.5">{arrow}</span>
            )}
          </button>
        )}
        {editingTitle && (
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
              title="Remove column"
            >
              -
            </button>
          </>
        )}
      </div>
    </th>
  );
}
