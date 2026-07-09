import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useTableStore from '../../store/useTableStore';
import { parseParentRefs } from '../../lib/accessoryColumns';
import { useT } from '../../i18n/useI18n';

// Product picker for an "Accessory of" cell. Shows every OTHER product row
// (title + dimmed SKU) with checkboxes; toggling writes the cell immediately
// as comma-separated parent refs. We store the parent's SKU when it has one
// (stable across renames) and fall back to its name — the same precedence
// buildAccessoryMap resolves by.
//
// Portalled to <body> at a fixed position (mirrors ColumnHeaderMenu) so it
// escapes the table's overflow/stacking context.

const NAME_PATTERNS = /^(name|namn|product|produkt|title|titel|item)$/i;
const norm = (v) => String(v ?? '').trim().toLowerCase();

export default function AccessoryPicker({ row, colIndex, anchorRect, onClose }) {
  const t = useT();
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const updateCell = useTableStore((s) => s.updateCell);
  const [query, setQuery] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    }
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  const skuIdx = useMemo(
    () => headers.findIndex((h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr'),
    [headers]
  );
  const nameIdx = useMemo(() => {
    const byName = headers.findIndex((h) => NAME_PATTERNS.test(h.name.trim()));
    if (byName >= 0) return byName;
    // Fallback: first plain-text column that isn't the accessory column itself.
    return headers.findIndex((h, i) => i !== colIndex && (!h.type || h.type === 'text') && !h.role);
  }, [headers, colIndex]);

  const refs = parseParentRefs(row.cells[colIndex]);
  const refSet = new Set(refs.map((r) => r.toLowerCase()));

  const candidates = useMemo(() => {
    const q = norm(query);
    return rows
      .filter((r) => r.id !== row.id)
      .map((r) => ({
        id: r.id,
        sku: skuIdx >= 0 ? String(r.cells[skuIdx] ?? '').trim() : '',
        name: nameIdx >= 0 ? String(r.cells[nameIdx] ?? '').trim() : '',
      }))
      .filter((c) => c.sku || c.name)
      .filter((c) => !q || norm(c.name).includes(q) || norm(c.sku).includes(q));
  }, [rows, row.id, skuIdx, nameIdx, query]);

  const isSelected = (c) =>
    (c.sku && refSet.has(norm(c.sku))) || (c.name && refSet.has(norm(c.name)));

  function toggle(c) {
    let next;
    if (isSelected(c)) {
      // Remove whichever ref form (sku or name) points at this product.
      const drop = new Set([norm(c.sku), norm(c.name)].filter(Boolean));
      next = refs.filter((r) => !drop.has(norm(r)));
    } else {
      next = [...refs, c.sku || c.name];
    }
    updateCell(row.id, colIndex, next.join(', '));
  }

  const top = Math.min(anchorRect.bottom + 2, window.innerHeight - 340);
  const left = Math.min(anchorRect.left, window.innerWidth - 300);

  return createPortal(
    <div
      ref={ref}
      className="pl-grid-menu fixed z-[200] border rounded-lg text-[13px] w-72 py-1"
      style={{ left, top, maxHeight: 330, display: 'flex', flexDirection: 'column' }}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 pt-1.5 pb-1 text-[10px] text-gray-400">{t('accessoryPickerHint')}</div>
      <div className="px-2 pb-1.5">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('accessoryPickerSearch')}
          className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900"
        />
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {candidates.length === 0 && (
          <div className="px-3 py-2 text-xs text-gray-400 italic">{t('accessoryPickerEmpty')}</div>
        )}
        {candidates.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle(c)}
            className="w-full text-left px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2"
          >
            <input type="checkbox" readOnly checked={isSelected(c)} className="pointer-events-none shrink-0" />
            <span className="flex-1 truncate text-gray-800">{c.name || c.sku}</span>
            {c.sku && c.name && (
              <span className="text-[10px] text-gray-400 shrink-0">{c.sku}</span>
            )}
          </button>
        ))}
      </div>
    </div>,
    document.body
  );
}
