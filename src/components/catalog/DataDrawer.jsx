import { useEffect, useMemo, useState } from 'react';
import useTableStore from '../../store/useTableStore';

// Variant C — in-editor Data drawer (target: surfaces/data-drawer-variant-c.html).
// Slide-up panel showing the catalog's FOCUSED column set (only the columns the
// catalog binds, via selectedColumns) with inline edit that syncs to the canvas
// live (both read the same useTableStore). The standalone /tables route stays
// the home for heavy data work — reached via "Open in Tables ↗".
//
// Polish (this pass): bidirectional row<->card highlight via shared activeRowId,
// and page-scoping (This page / All) computed from the rendered [data-page] DOM.

const IMAGE_TYPES = new Set(['image', 'image-library']);

export default function DataDrawer({
  drawer, setDrawer, selectedColumns, onOpenTables, onClose,
  activeRowId, setActiveRowId, currentPageIndex,
}) {
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const updateCell = useTableStore((s) => s.updateCell);
  const [editing, setEditing] = useState(null); // { rowId, colIndex }
  const [scope, setScope] = useState('all'); // 'all' | 'page'

  const cols = (selectedColumns && selectedColumns.length ? selectedColumns : headers.map((_, i) => i))
    .filter((i) => i < headers.length);

  // Which products render on the currently-viewed page — read from the canvas
  // DOM ([data-page="<idx>"]). Sidesteps the pagination engine; re-reads when
  // the current page, the rows, or the drawer height changes.
  const [onPageIds, setOnPageIds] = useState(null);
  useEffect(() => {
    const pageEl = document.querySelector(`[data-page="${currentPageIndex}"]`);
    if (!pageEl) { setOnPageIds(null); return; }
    const ids = new Set();
    pageEl.querySelectorAll('[data-element-id^="row-"]').forEach((n) => {
      const m = /^row-(.+?)::/.exec(n.getAttribute('data-element-id') || '');
      if (m) ids.add(m[1]);
    });
    setOnPageIds(ids);
  }, [currentPageIndex, rows, drawer]);

  const onPageRows = useMemo(
    () => (onPageIds ? rows.filter((r) => onPageIds.has(String(r.id))) : []),
    [onPageIds, rows],
  );
  const list = scope === 'page' && onPageIds ? onPageRows : rows;

  const h = drawer === 'full' ? '64vh' : '38vh';
  const gridTemplateColumns = `48px ${cols.map(() => 'minmax(90px, 1fr)').join(' ')}`;

  const thead = { padding: '7px 10px', fontFamily: 'var(--mono)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const cell = { padding: '7px 10px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-2)', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'text' };

  return (
    <div
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, height: h, zIndex: 40,
        background: 'var(--bg)', borderTop: '1px solid var(--accent)',
        boxShadow: '0 -24px 48px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column',
        transition: 'height 0.25s cubic-bezier(0.16,1,0.3,1)',
      }}
      className="pl-root"
    >
      {/* header */}
      <div style={{ height: 42, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 12, flexShrink: 0 }}>
        <button
          onClick={() => setDrawer(drawer === 'peek' ? 'full' : 'peek')}
          title="Toggle Peek / Full"
          style={{ width: 36, height: 4, background: 'var(--rule-3)', borderRadius: 2, cursor: 'ns-resize', flexShrink: 0, border: 0, padding: 0 }}
        />
        <span className="pl-mono pl-caps pl-acid" style={{ fontSize: 10 }}>● Catalog data</span>

        {/* scope: focused (this page) vs all */}
        <div className="pl-segmented" style={{ marginLeft: 2 }}>
          <button onClick={() => setScope('page')} className={scope === 'page' ? 'active' : ''}>
            This page · {onPageIds ? onPageRows.length : 0}
          </button>
          <button onClick={() => setScope('all')} className={scope === 'all' ? 'active' : ''}>
            All {rows.length}
          </button>
        </div>

        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>· {cols.length} columns · click a cell to edit</span>
        <span style={{ flex: 1 }} />
        <button
          onClick={onOpenTables}
          className="pl-btn pl-btn-line pl-btn-caps"
          title="Heavy data work (CSV, all columns, integrations) → standalone Tables"
          style={{ fontSize: 10, color: 'var(--accent)', borderColor: 'var(--accent)' }}
        >
          Open in Tables ↗
        </button>
        <button onClick={() => setDrawer(drawer === 'peek' ? 'full' : 'peek')} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
          {drawer === 'peek' ? 'Expand ↑' : 'Collapse ↓'}
        </button>
        <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Close ✕</button>
      </div>

      {/* focused grid */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {scope === 'page' && onPageIds && onPageRows.length === 0 ? (
          <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)', padding: 20 }}>
            No products on the current page. Scroll the canvas to a product page, or switch to “All”.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns, minWidth: 'fit-content' }}>
            <div style={thead} />
            {cols.map((ci) => (
              <div key={ci} style={thead}>{headers[ci]?.name ?? `Col ${ci + 1}`}</div>
            ))}
            {list.map((row, ri) => (
              <Row
                key={row.id}
                row={row} ri={ri} cols={cols} headers={headers}
                editing={editing} setEditing={setEditing} updateCell={updateCell}
                cellStyle={cell}
                active={String(activeRowId) === String(row.id)}
                onHover={() => setActiveRowId?.(row.id)}
                onLeave={() => setActiveRowId?.(null)}
              />
            ))}
          </div>
        )}
      </div>

      {/* footer */}
      <div style={{ height: 30, borderTop: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, flexShrink: 0 }}>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{list.length} rows · {scope === 'page' ? 'this page' : 'workspace'}</span>
        <span style={{ flex: 1 }} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>Edits sync to the canvas live · ⌘Z to undo</span>
      </div>
    </div>
  );
}

function Row({ row, ri, cols, headers, editing, setEditing, updateCell, cellStyle, active, onHover, onLeave }) {
  const tint = active ? 'rgba(212,237,31,0.08)' : undefined;
  return (
    <>
      <div onMouseEnter={onHover} onMouseLeave={onLeave}
        style={{ ...cellStyle, background: active ? 'rgba(212,237,31,0.12)' : 'var(--bg-2)', color: active ? 'var(--accent)' : 'var(--fg-4)', textAlign: 'center', cursor: 'default' }}>{ri + 1}</div>
      {cols.map((ci) => {
        const header = headers[ci];
        const isImage = IMAGE_TYPES.has(header?.type);
        const isEditing = editing && editing.rowId === row.id && editing.colIndex === ci;
        const value = row.cells[ci] ?? '';
        if (isImage) {
          return (
            <div key={ci} onMouseEnter={onHover} onMouseLeave={onLeave}
              style={{ ...cellStyle, cursor: 'default', color: 'var(--fg-4)', background: tint }} title="Edit images in Tables / image library">
              {value ? '🖼' : '—'}
            </div>
          );
        }
        return (
          <div
            key={ci}
            onMouseEnter={onHover} onMouseLeave={onLeave}
            style={{ ...cellStyle, ...(isEditing ? { background: 'rgba(212,237,31,0.08)', boxShadow: 'inset 0 0 0 1.5px var(--accent)', color: 'var(--fg)' } : { background: tint, color: active ? 'var(--fg)' : 'var(--fg-2)' }) }}
            onClick={() => setEditing({ rowId: row.id, colIndex: ci })}
          >
            {isEditing ? (
              <input
                autoFocus
                value={value}
                onChange={(e) => updateCell(row.id, ci, e.target.value)}
                onBlur={() => setEditing(null)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEditing(null); }}
                style={{ width: '100%', background: 'transparent', border: 0, outline: 'none', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11 }}
              />
            ) : (value || <span style={{ color: 'var(--fg-4)' }}>—</span>)}
          </div>
        );
      })}
    </>
  );
}
