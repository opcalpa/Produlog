import { useState, useRef, useEffect, useMemo } from 'react';
import { FIELD } from './panelControls';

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

  const allSelected = selectedCount === totalCount;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-left"
        style={{ background: 'transparent' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg
            className={`w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
            fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
            style={{ color: 'var(--fg-3)' }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
          <span className="text-[13px] font-medium truncate" style={{ color: 'var(--fg-2)' }}>{label}</span>
        </div>
        <span className="pl-mono shrink-0" style={{
          fontSize: 9, padding: '2px 6px', borderRadius: 4,
          background: allSelected ? 'var(--bg-3)' : 'var(--accent-tint)',
          color: allSelected ? 'var(--fg-3)' : 'var(--accent)',
        }}>
          {summary}
        </span>
      </button>

      {open && (
        <div className="pl-grid-menu mt-1 ml-5 rounded-xl overflow-hidden"
          style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 12px 36px rgba(0,0,0,0.45)' }}>
          {showSearch && (
            <div className="p-1.5" style={{ borderBottom: '1px solid var(--rule)' }}>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="pl-mono w-full"
                style={{ ...FIELD, padding: '5px 8px' }}
                autoFocus
              />
            </div>
          )}
          <div className="p-1.5">
            <label className="flex items-center gap-2 px-1 py-0.5 rounded cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleSelectAll}
                style={{ accentColor: 'var(--accent)' }}
              />
              <span className="font-medium">Select All{showSearch && search.trim() ? ' (visible)' : ''}</span>
            </label>
          </div>
          <div className="max-h-48 overflow-y-auto px-1.5 pb-1.5">
            {visible.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-2 px-1 py-0.5 rounded cursor-pointer"
                style={{ fontSize: 11, color: 'var(--fg-2)' }}
              >
                <input
                  type="checkbox"
                  checked={selected.has(item.id)}
                  onChange={() => handleToggleOne(item.id)}
                  style={{ accentColor: 'var(--accent)' }}
                />
                {/* Antalet produkter bakom värdet. Diskret — samma typsnitt och
                    storlek som etiketten, bara dämpad färg, så raden fortsätter
                    läsas som EN sak och siffran aldrig konkurrerar med namnet. */}
                <span className="flex-1 min-w-0 flex items-baseline gap-1">
                  <span className="truncate">{item.label}</span>
                  {item.count != null && (
                    <span className="shrink-0" style={{ color: 'var(--fg-4)' }}>({item.count})</span>
                  )}
                </span>
              </label>
            ))}
            {visible.length === 0 && (
              <p className="pl-mono py-2 text-center" style={{ fontSize: 10, color: 'var(--fg-4)' }}>No matches</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
