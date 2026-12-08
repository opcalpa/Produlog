import { columnTypeOf } from '../../../lib/columnTypes';
import { useState } from 'react';
import useTableStore from '../../../store/useTableStore';
import { useT } from '../../../i18n/useI18n';
import useResizable from '../../../hooks/useResizable';
import ImageLibraryCell from '../ImageLibraryCell';
import ImagePreviewModal from '../../images/ImagePreviewModal';
import { askConfirm } from '../../../lib/ask';

// Right-rail inspector for the Products / Data table. Shows the active
// row's fields as a vertical form. Lifted out of TablePage so Catalog
// Inspector can reuse it via a Style|Data flip toggle.
//
// Props:
//   - rows / headers / selectedRows / activeCell — selection state
//   - onClearSelection — called when user wants to clear (multi-select)
//   - collapsed / onToggleCollapsed — chrome state
//   - hideRowActions — when true, suppress Duplicate / Delete buttons.
//       Catalog context sets this — those actions belong in the table,
//       not behind a flip-toggle.
//   - hideChrome — when true, render the form only (no aside wrapper,
//       no header card, no toggle button). Catalog context sets this:
//       the Catalog Inspector owns its own header / toggle / aside.
export default function DataRowInspector({
  rows, headers, selectedRows, activeCell, onClearSelection,
  collapsed, onToggleCollapsed,
  hideRowActions = false,
  hideChrome = false,
}) {
  const t = useT();
  const { duplicateRow, removeRow, updateCell } = useTableStore();
  const selCount = selectedRows.size;
  const [preview, setPreview] = useState(null);
  // Left-edge drag-resize — mirrors the Catalog inspector (grows when the
  // cursor moves left, since the panel is anchored to the right).
  const { width, onMouseDown: onResizeDrag } = useResizable({ initial: 280, min: 220, max: 560, invert: true });

  const activeRow = activeCell ? rows.find((r) => r.id === activeCell.rowId) : null;
  const firstSelected = selCount > 0 ? rows.find((r) => selectedRows.has(r.id)) : null;
  const cardRow = activeRow || firstSelected;
  const nameIdx = Math.max(0, headers.findIndex((h) => h.type !== 'image' && h.type !== 'image-library'));
  const cardTitle = cardRow ? (cardRow.cells[nameIdx] || '—') : null;

  // SKU column drives image-library resolution — same rule as DataTable.
  const skuColumnIndex = headers.findIndex(
    (h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr',
  );

  const L = { fontSize: 9, color: 'var(--fg-3)' };
  const sectionPad = { padding: '14px 18px', borderBottom: '1px solid var(--rule)' };
  const actBtn = { fontSize: 10, padding: '8px 10px', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', cursor: 'pointer' };
  const fieldStyle = { fontSize: 11, padding: '6px 8px', background: 'var(--bg-1)', border: '1px solid var(--rule-2)', color: 'var(--fg)', borderRadius: 3, outline: 'none', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' };

  if (collapsed && !hideChrome) {
    return (
      <aside data-row-inspector style={{ width: 32, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 14 }}>
        <button
          onClick={onToggleCollapsed}
          className="pl-tt"
          data-tt="Show inspector"
          style={{ background: 'transparent', border: 0, color: 'var(--fg-3)', cursor: 'pointer', padding: 4 }}
          aria-label="Show row inspector"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <div
          className="pl-mono pl-caps"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 9, letterSpacing: '0.2em', color: 'var(--fg-4)', marginTop: 12 }}
        >
          Inspector
        </div>
      </aside>
    );
  }

  // Form body — the field list itself. Pulled out so hideChrome can render
  // just this without the aside wrapper / header / footer actions.
  const formBody = cardRow && selCount <= 1 ? (
    <>
    <div style={{ flex: 1, overflow: 'auto', padding: '14px 18px' }}>
      <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>{t('tblAllFields')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {headers.map((h, ci) => {
          const isImage = h.type === 'image' || h.type === 'image-library';
          const isActive = activeCell && activeCell.colIndex === ci;
          const value = cardRow.cells[ci] ?? '';
          return (
            <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span className="pl-mono pl-caps" style={{ fontSize: 9, color: isActive ? 'var(--accent)' : 'var(--fg-3)', letterSpacing: '0.1em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                  {h.name}
                </span>
                <span className="pl-mono" style={{ fontSize: 8, color: 'var(--fg-4)' }}>{t(columnTypeOf(h).label)}</span>
              </div>
              {isImage ? (() => {
                if (h.type === 'image-library') {
                  // Mirror TableRow: a pasted URL resolves directly, otherwise
                  // resolve the hero by SKU + role through the shared resolver.
                  const looksLikeUrl = typeof value === 'string' && /^https?:\/\//i.test(value.trim());
                  const skuVal = skuColumnIndex >= 0 ? cardRow.cells[skuColumnIndex] : null;
                  return (
                    <ImageLibraryCell
                      matchValue={looksLikeUrl ? value : skuVal}
                      folderId={h.imageType}
                      matchField="sku"
                      roleFilter={h.imageRole || undefined}
                      onPreview={setPreview}
                      block
                    />
                  );
                }
                // Legacy plain-image column: value is the src itself.
                return value ? (
                  <button
                    onClick={() => setPreview({ src: String(value), name: String(value).split('/').pop() || 'image' })}
                    className="block w-full rounded border overflow-hidden cursor-pointer"
                    style={{ borderColor: 'var(--rule-2)', background: 'var(--bg-1)' }}
                    title={String(value)}
                  >
                    <img src={String(value)} alt="" className="w-full object-cover" style={{ height: 'auto', maxHeight: 360, display: 'block' }} loading="lazy" onError={(e) => { e.currentTarget.style.opacity = '0.2'; }} />
                  </button>
                ) : (
                  <div style={{ fontSize: 11, color: 'var(--fg-4)', fontStyle: 'italic' }}>—</div>
                );
              })() : (
                <input
                  type="text"
                  value={String(value)}
                  onChange={(e) => updateCell(cardRow.id, ci, e.target.value)}
                  style={fieldStyle}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
    {preview && <ImagePreviewModal image={preview} onClose={() => setPreview(null)} />}
    </>
  ) : null;

  if (hideChrome) {
    // Catalog Inspector embed — no aside, no header, no row-actions.
    // Just the field list (or empty when nothing's selected).
    return cardRow && selCount <= 1
      ? formBody
      : <div style={{ padding: '14px 18px', fontSize: 11, color: 'var(--fg-4)' }} className="pl-mono">{t('tblClickToInspect')}</div>;
  }

  return (
    <aside data-row-inspector style={{ position: 'relative', width, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Left-edge drag handle — resizes the panel, like the Catalog inspector. */}
      <div
        onMouseDown={onResizeDrag}
        className="hover:bg-indigo-400/40"
        style={{ position: 'absolute', top: 0, left: 0, width: 5, height: '100%', cursor: 'col-resize', zIndex: 5 }}
        title="Drag to resize"
      />
      <div style={{ ...sectionPad, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 8 }}>
            {selCount > 1 ? t('tblRowsSelected', selCount) : (cardRow ? t('tblActiveRow') : t('tblNothingSelected'))}
          </div>
          {cardRow ? (
            <div className="pl-display" style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {cardTitle}
            </div>
          ) : (
            <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)' }}>
              {t('tblClickToInspect')}
            </div>
          )}
        </div>
        <button
          onClick={onToggleCollapsed}
          className="pl-tt"
          data-tt="Hide inspector"
          style={{ background: 'transparent', border: 0, color: 'var(--fg-4)', cursor: 'pointer', padding: 2, marginTop: -2 }}
          aria-label="Hide inspector"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {formBody}

      {!cardRow && <div style={{ flex: 1 }} />}
      {selCount > 1 && <div style={{ flex: 1 }} />}

      {cardRow && !hideRowActions && (
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button className="pl-mono pl-caps" style={actBtn} onClick={() => duplicateRow(cardRow.id)}>
            {t('tblDuplicateRow')}
          </button>
          {selCount > 0 && (
            <button className="pl-mono pl-caps" style={actBtn} onClick={onClearSelection}>
              Clear selection
            </button>
          )}
          <button
            className="pl-mono pl-caps"
            style={{ fontSize: 10, padding: '8px 10px', border: 0, color: 'var(--warn)', background: 'transparent', cursor: 'pointer' }}
            onClick={async () => {
              if (await askConfirm({ title: t('deleteRow'), confirmLabel: t('askDelete'), danger: true })) {
                // En handling = ett ångra-steg i tabellens historik.
                if (selCount > 0) {
                  const { rows, setRows } = useTableStore.getState();
                  setRows(rows.filter((r) => !selectedRows.has(r.id)));
                  onClearSelection();
                }
                else removeRow(cardRow.id);
              }
            }}
          >
            {selCount > 1 ? t('tblDeleteSelected') : t('tblDeleteRowBtn')}
          </button>
        </div>
      )}
    </aside>
  );
}
