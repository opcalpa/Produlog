import { useState, useRef, useEffect, useMemo } from 'react';

/**
 * Compact dropdown filter row — shows label + count, expands to checkbox list on click.
 */
export function FilterDropdown({ label, items, selected, onToggle, showSearch = false }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const visible = useMemo(() => {
    if (!showSearch || !search.trim()) return items;
    const q = search.trim().toLowerCase();
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, search, showSearch]);

  const totalCount = items.length;
  const selectedCount = items.filter((item) => selected.has(item.id)).length;
  const allVisibleSelected = visible.length > 0 && visible.every((item) => selected.has(item.id));

  function handleSelectAll() {
    const ids = visible.map((item) => item.id);
    if (allVisibleSelected) {
      onToggle(ids, false);
    } else {
      onToggle(ids, true);
    }
  }

  function handleToggleOne(id) {
    onToggle([id], !selected.has(id));
  }

  // Summary text
  const summary = selectedCount === totalCount
    ? 'All'
    : selectedCount === 0
      ? 'None'
      : `${selectedCount} of ${totalCount}`;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50/80 transition-colors text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg
            className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
            fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
          <span className="text-[13px] font-medium text-gray-700 truncate">{label}</span>
        </div>
        <span className={`text-2xs px-2 py-0.5 rounded-md shrink-0 font-medium ${
          selectedCount === totalCount
            ? 'bg-gray-100 text-gray-500'
            : 'bg-indigo-50 text-indigo-600'
        }`}>
          {summary}
        </span>
      </button>

      {open && (
        <div className="mt-1 ml-5 bg-white border border-gray-200 rounded-xl shadow-xl ring-1 ring-black/5 overflow-hidden">
          {showSearch && (
            <div className="p-1.5 border-b border-gray-100">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full border border-gray-200 rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-blue-300"
                autoFocus
              />
            </div>
          )}
          <div className="p-1.5">
            <label className="flex items-center gap-2 text-xs text-gray-500 px-1 py-0.5 rounded hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleSelectAll}
                className="rounded"
              />
              <span className="font-medium">Select All{showSearch && search.trim() ? ' (visible)' : ''}</span>
            </label>
          </div>
          <div className="max-h-48 overflow-y-auto px-1.5 pb-1.5">
            {visible.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-2 text-xs text-gray-600 px-1 py-0.5 rounded hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.has(item.id)}
                  onChange={() => handleToggleOne(item.id)}
                  className="rounded"
                />
                <span className="truncate">{item.label}</span>
              </label>
            ))}
            {visible.length === 0 && (
              <p className="text-xs text-gray-400 py-2 text-center">No matches</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
