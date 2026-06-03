import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useTableStore from '../../store/useTableStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { categoryElementId } from '../../lib/catalogOverrides';
import { useT } from '../../i18n/useI18n';
import { CATEGORY_ROLES, categoryLevelLabel, levelOfRole, catEidType } from '../../lib/categoryLevels';

// Variant C — in-editor Data drawer (target: surfaces/data-drawer-variant-c.html).
// Slide-up panel showing the catalog's FOCUSED column set (only the columns the
// catalog binds, via selectedColumns) with inline edit that syncs to the canvas
// live (both read the same useTableStore). The standalone /tables route stays
// the home for heavy data work — reached via "Open in Tables ↗".
//
// P1d.2 — context-aware mode: when the catalog selection is a category header
// (role=sectionTitle), the drawer swaps its content to a flat category list
// (Level / Name / Description / Image / Count). Inline Description-edit writes
// to useTableStore.updateCategoryDescription (table scope — every catalog that
// reads this table gets the update). Catalog-only overrides created via
// Inspector are shown read-only with an override badge.

const IMAGE_TYPES = new Set(['image', 'image-library']);

export default function DataDrawer({
  drawer, setDrawer, selectedColumns, onOpenTables, onClose,
  activeRowId, setActiveRowId, currentPageIndex,
}) {
  const t = useT();
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const updateCell = useTableStore((s) => s.updateCell);
  const categoryDescriptions = useTableStore((s) => s.categoryDescriptions);
  const categoryImages = useTableStore((s) => s.categoryImages);
  const updateCategoryDescription = useTableStore((s) => s.updateCategoryDescription);
  const renameCategoryValue = useTableStore((s) => s.renameCategoryValue);
  const selected = useCatalogSelectionStore((s) => s.selected);
  // overrides-selector tas bort i P1d.2.1 — catalog-override-UI är inte
  // exponerad i MVP (se discovery_inline_canvas_edit + session_2026-06-01).
  const [editing, setEditing] = useState(null); // { rowId, colIndex } OR { catKey, field } in category mode
  const [scope, setScope] = useState('all'); // 'all' | 'page'

  // P1d.2 — mode switches with selection. A sectionTitle click flips the
  // drawer to category-mode; clicking anything else (or background) reverts.
  const isCategoryMode = selected[0]?.role === 'sectionTitle';
  const activeCatId = isCategoryMode ? selected[0].id : null;

  // Drag-resize. customHeight (px) overrides peek/full presets when set.
  // Persisted to localStorage so the drawer remembers the user's preferred
  // size across sessions. Click on the preset toggle (handle pill / Expand
  // button) still works — it just clears customHeight and applies peek/full.
  const STORAGE_KEY = 'produlog:drawer:customHeightPx';
  const [customHeight, setCustomHeight] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const n = raw == null ? null : parseInt(raw, 10);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch { return null; }
  });
  const resizeStartRef = useRef(null);
  const onResizeStart = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const current = customHeight ?? (drawer === 'full' ? window.innerHeight * 0.64 : window.innerHeight * 0.38);
    resizeStartRef.current = { startY: e.clientY, startH: current };
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';
    const onMove = (ev) => {
      const ref = resizeStartRef.current;
      if (!ref) return;
      const delta = ref.startY - ev.clientY;
      const maxH = window.innerHeight * 0.92;
      const next = Math.max(120, Math.min(maxH, ref.startH + delta));
      setCustomHeight(next);
    };
    const onUp = () => {
      const ref = resizeStartRef.current;
      resizeStartRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      // Persist whatever the user landed on. setCustomHeight uses functional
      // update guarantees inside setCustomHeight isn't needed here — we read
      // the latest via a tick.
      setTimeout(() => {
        try {
          // Read fresh state at next tick to capture the last setCustomHeight.
          const el = document.querySelector('[data-drawer-root]');
          if (el) localStorage.setItem(STORAGE_KEY, String(el.offsetHeight));
        } catch { /* localStorage may be unavailable */ }
      }, 0);
      void ref;
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [customHeight, drawer]);

  // Reset to preset when user clicks the toggle (peek/full); preset becomes
  // authoritative again until next drag.
  const resetToPreset = useCallback((next) => {
    setCustomHeight(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    setDrawer(next);
  }, [setDrawer]);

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

  // P1d.2 — flat category list across both levels (category-1 + category-2).
  // Each row: { level, headerName, name, catKey, eid, description, image, count }.
  // Empty in product mode; recomputed only when relevant slices change.
  const categoryRows = useMemo(() => {
    if (!isCategoryMode) return [];
    const out = [];
    for (const roleTag of CATEGORY_ROLES) {
      const colIdx = (headers || []).findIndex((h) => h.role === roleTag);
      if (colIdx < 0) continue;
      const header = headers[colIdx];
      const lvl = levelOfRole(roleTag);
      const level = categoryLevelLabel(t, lvl);
      const idType = catEidType(lvl);
      const counts = {};
      const seen = [];
      for (const row of rows || []) {
        if (row._groupHeader) continue;
        const v = (row.cells[colIdx] ?? '').toString().trim();
        if (!v) continue;
        if (counts[v] === undefined) seen.push(v);
        counts[v] = (counts[v] || 0) + 1;
      }
      for (const value of seen) {
        const catKey = `${header.name}::${value}`;
        const eid = categoryElementId(idType, value);
        out.push({
          level, headerName: header.name, name: value, catKey, eid,
          description: categoryDescriptions[catKey] || '',
          image: categoryImages[catKey] || '',
          count: counts[value] || 0,
        });
      }
    }
    return out;
  }, [isCategoryMode, headers, rows, categoryDescriptions, categoryImages, t]);

  const h = customHeight != null ? `${customHeight}px` : (drawer === 'full' ? '64vh' : '38vh');
  const gridTemplateColumns = `48px ${cols.map(() => 'minmax(90px, 1fr)').join(' ')}`;

  const thead = { padding: '7px 10px', fontFamily: 'var(--mono)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const cell = { padding: '7px 10px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-2)', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'text' };

  return (
    <div
      data-drawer-root
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, height: h, zIndex: 40,
        background: 'var(--bg)', borderTop: '1px solid var(--accent)',
        boxShadow: '0 -24px 48px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column',
        transition: resizeStartRef.current ? 'none' : 'height 0.25s cubic-bezier(0.16,1,0.3,1)',
      }}
      className="pl-root"
    >
      {/* Drag-resize handle — thin invisible band that straddles the top edge.
          Mousedown starts a drag; click on the pill below still toggles preset. */}
      <div
        onMouseDown={onResizeStart}
        title="Drag to resize"
        style={{ position: 'absolute', top: -4, left: 0, right: 0, height: 8, cursor: 'ns-resize', zIndex: 41 }}
      />
      {/* header */}
      <div style={{ height: 42, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 12, flexShrink: 0 }}>
        <button
          onClick={() => resetToPreset(drawer === 'peek' ? 'full' : 'peek')}
          title="Reset to Peek / Full preset"
          style={{ width: 36, height: 4, background: 'var(--rule-3)', borderRadius: 2, cursor: 'pointer', flexShrink: 0, border: 0, padding: 0 }}
        />
        <span className="pl-mono pl-caps pl-acid" style={{ fontSize: 10 }}>
          ● {isCategoryMode ? 'Categories' : 'Catalog data'}
        </span>

        {/* scope: focused (this page) vs all — product mode only */}
        {!isCategoryMode && (
          <div className="pl-segmented" style={{ marginLeft: 2 }}>
            <button onClick={() => setScope('page')} className={scope === 'page' ? 'active' : ''}>
              This page · {onPageIds ? onPageRows.length : 0}
            </button>
            <button onClick={() => setScope('all')} className={scope === 'all' ? 'active' : ''}>
              All {rows.length}
            </button>
          </div>
        )}

        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
          {isCategoryMode
            ? `· ${categoryRows.length} categories · click a description to edit`
            : `· ${cols.length} columns · click a cell to edit`}
        </span>
        <span style={{ flex: 1 }} />
        <button
          onClick={onOpenTables}
          className="pl-btn pl-btn-line pl-btn-caps"
          title="Heavy data work (CSV, all columns, integrations) → standalone Tables"
          style={{ fontSize: 10, color: 'var(--accent)', borderColor: 'var(--accent)' }}
        >
          Open in Tables ↗
        </button>
        <button onClick={() => resetToPreset(drawer === 'peek' ? 'full' : 'peek')} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }} title="Reset to preset size">
          {drawer === 'peek' ? 'Expand ↑' : 'Collapse ↓'}
        </button>
        <button onClick={onClose} className="pl-btn pl-btn-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Close ✕</button>
      </div>

      {/* focused grid */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {isCategoryMode ? (
          categoryRows.length === 0 ? (
            <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)', padding: 20 }}>
              No category-tagged columns in this table. Tag a column with a category role in Content → Columns to populate this view.
            </div>
          ) : (
            <CategoryGrid
              items={categoryRows}
              activeCatId={activeCatId}
              editing={editing}
              setEditing={setEditing}
              onEditDesc={(catKey, value) => updateCategoryDescription(catKey, value)}
              onRename={(headerName, oldVal, newVal) => renameCategoryValue(headerName, oldVal, newVal)}
              theadStyle={thead}
              cellStyle={cell}
            />
          )
        ) : scope === 'page' && onPageIds && onPageRows.length === 0 ? (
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

      {/* footer — contextual: while editing a cell, becomes a save-hint;
          otherwise reminds the user edits hit the shared table. */}
      <div style={{ height: 30, borderTop: '1px solid var(--rule)', background: editing ? 'rgba(212,237,31,0.06)' : 'var(--bg-2)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, flexShrink: 0, transition: 'background 0.15s' }}>
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
          {isCategoryMode
            ? `${categoryRows.length} categor${categoryRows.length === 1 ? 'y' : 'ies'}`
            : `${list.length} rows · ${scope === 'page' ? 'this page' : 'workspace'}`}
        </span>
        <span style={{ flex: 1 }} />
        {editing ? (
          <span className="pl-mono pl-acid" style={{ fontSize: 10 }}>
            ↵ Enter saves to the shared table · Esc cancels · ⌘Z to undo
          </span>
        ) : (
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
            ● Edits write to the shared table — every catalog reflects them · ⌘Z to undo
          </span>
        )}
      </div>
    </div>
  );
}

function CategoryGrid({ items, activeCatId, editing, setEditing, onEditDesc, onRename, theadStyle, cellStyle }) {
  // # (48) · Level (110) · Name (160) · Description (1fr) · Image (80) · # Products (70)
  const gridTemplateColumns = '48px 110px 160px 1fr 80px 70px';
  return (
    <div style={{ display: 'grid', gridTemplateColumns, minWidth: 'fit-content' }}>
      <div style={theadStyle} />
      <div style={theadStyle}>Level</div>
      <div style={theadStyle}>Name</div>
      <div style={theadStyle}>Description</div>
      <div style={theadStyle}>Image</div>
      <div style={theadStyle}># Products</div>
      {items.map((item, i) => (
        <CategoryRow
          key={item.eid}
          item={item} i={i}
          isActive={String(activeCatId) === String(item.eid)}
          editingField={editing?.catKey === item.catKey ? editing.field : null}
          cellStyle={cellStyle}
          onStartEdit={(field) => setEditing({ catKey: item.catKey, field })}
          onStopEdit={() => setEditing(null)}
          onSaveDesc={(value) => onEditDesc(item.catKey, value)}
          onSaveName={(newVal) => onRename(item.headerName, item.name, newVal)}
        />
      ))}
    </div>
  );
}

function CategoryRow({ item, i, isActive, editingField, cellStyle, onStartEdit, onStopEdit, onSaveDesc, onSaveName }) {
  // Local draft for Name keeps the user's typed value alive across re-renders
  // until they commit (Enter / blur) or cancel (Escape). Description writes
  // through on every keystroke as before — small, low-risk edits.
  const [nameDraft, setNameDraft] = useState(item.name);
  useEffect(() => {
    if (editingField !== 'name') setNameDraft(item.name);
  }, [item.name, editingField]);

  const tint = isActive ? 'rgba(212,237,31,0.12)' : 'var(--bg-2)';
  const rowTint = isActive ? 'rgba(212,237,31,0.08)' : undefined;
  const ro = { ...cellStyle, cursor: 'default', background: rowTint, color: isActive ? 'var(--fg)' : 'var(--fg-2)' };

  const commitName = () => {
    const next = nameDraft.trim();
    if (!next || next === item.name) { onStopEdit(); setNameDraft(item.name); return; }
    const ok = window.confirm(
      `Rename "${item.name}" → "${next}"?\n\nAffects ${item.count} product${item.count === 1 ? '' : 's'} across every catalog that reads this table.`
    );
    if (ok) onSaveName(next); else setNameDraft(item.name);
    onStopEdit();
  };

  const editingName = editingField === 'name';
  const editingDesc = editingField === 'description';
  const nameCellStyle = {
    ...cellStyle,
    cursor: 'text',
    ...(editingName
      ? { background: 'rgba(212,237,31,0.08)', boxShadow: 'inset 0 0 0 1.5px var(--accent)', color: 'var(--fg)' }
      : { background: rowTint, color: isActive ? 'var(--fg)' : 'var(--fg-2)' }),
  };
  const descCellStyle = {
    ...cellStyle,
    cursor: 'text',
    ...(editingDesc
      ? { background: 'rgba(212,237,31,0.08)', boxShadow: 'inset 0 0 0 1.5px var(--accent)', color: 'var(--fg)' }
      : { background: rowTint, color: isActive ? 'var(--fg)' : 'var(--fg-2)' }),
  };

  return (
    <>
      <div style={{ ...cellStyle, background: tint, color: isActive ? 'var(--accent)' : 'var(--fg-4)', textAlign: 'center', cursor: 'default' }}>{i + 1}</div>
      <div style={ro}>
        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{item.level}</span>
      </div>
      <div style={nameCellStyle} onClick={() => !editingName && onStartEdit('name')}>
        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commitName(); }
              else if (e.key === 'Escape') { setNameDraft(item.name); onStopEdit(); }
            }}
            style={{ width: '100%', background: 'transparent', border: 0, outline: 'none', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11 }}
          />
        ) : (
          item.name || <span style={{ color: 'var(--fg-4)' }}>—</span>
        )}
      </div>
      <div style={descCellStyle} onClick={() => !editingDesc && onStartEdit('description')}>
        {editingDesc ? (
          <input
            autoFocus
            value={item.description}
            onChange={(e) => onSaveDesc(e.target.value)}
            onBlur={onStopEdit}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') onStopEdit(); }}
            style={{ width: '100%', background: 'transparent', border: 0, outline: 'none', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11 }}
          />
        ) : (
          item.description || <span style={{ color: 'var(--fg-4)' }}>—</span>
        )}
      </div>
      <div style={{ ...ro, textAlign: 'center' }} title="Image editing comes in a later phase">
        {item.image ? '🖼' : <span style={{ color: 'var(--fg-4)' }}>—</span>}
      </div>
      <div style={{ ...ro, textAlign: 'right', color: 'var(--fg-3)' }}>{item.count}</div>
    </>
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
