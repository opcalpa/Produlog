import { useState, useRef, useEffect, Fragment } from 'react';
import { useSearchParams } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import DataTable from './DataTable';
import ProductFormView from './ProductFormView';
import CategoryTable from './CategoryTable';
import { parseCSV, generateCSV } from '../../utils/csv';
import { inferColumnTypes } from '../../utils/inferColumnTypes';
import { mirrorCsvImagesToLibrary } from '../../utils/mirrorCsvImages';
import ColumnReviewStep from '../onboarding/ColumnReviewStep';
import StockImagePicker from '../catalog/StockImagePicker';
import { useT } from '../../i18n/useI18n';
import useIsMobile from '../../hooks/useIsMobile';
import { deriveCategories, productsInCategory } from '../../utils/deriveCategories';
import { wsKey, BASE_KEYS } from '../../lib/workspaceKey';

let mergeNextId = Date.now();
function mergeGenId() { return `merge_${mergeNextId++}`; }

const IMPORT_STEPS = [
  { id: 'file', label: 'File' },
  { id: 'preview', label: 'Preview' },
  { id: 'mode', label: 'Replace or merge' },
];

function ImportDialog({ csvText, fileName, onClose }) {
  const t = useT();
  const { headers: currentHeaders, rows: currentRows, importData, setHeaders, setRows } = useTableStore();
  const [hasHeaders, setHasHeaders] = useState(true);
  const [mode, setMode] = useState('replace'); // 'replace' | 'merge'
  const [parsed, setParsed] = useState(null);
  const [step, setStep] = useState(0);
  const [text, setText] = useState(csvText);
  const [name, setName] = useState(fileName || 'pasted.csv');
  const [dragOver, setDragOver] = useState(false);
  const redropRef = useRef(null);

  useEffect(() => {
    const raw = parseCSV(text);
    setParsed(raw);
  }, [text]);

  // Re-parse when toggling header row
  useEffect(() => {
    if (!text) return;
    if (hasHeaders) {
      setParsed(parseCSV(text));
    } else {
      // Treat first row as data, generate column names
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length === 0) return;
      const firstRowCells = lines[0].split(',').length;
      const headers = Array.from({ length: firstRowCells }, (_, i) => ({
        id: String(i + 1),
        name: `Kolumn ${i + 1}`,
        type: 'text',
      }));
      const parsed = parseCSV(text);
      // Move the "header" row back into data
      const allRows = [
        { id: 'header_as_row', cells: parsed.headers.map((h) => h.name) },
        ...parsed.rows,
      ];
      setParsed({ headers, rows: allRows });
    }
  }, [hasHeaders, text]);

  function readFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setText(reader.result); setName(file.name); };
    reader.readAsText(file);
  }

  if (!parsed) return null;

  const previewRows = parsed.rows.slice(0, 5);

  // Check column matching for merge mode
  const currentColNames = currentHeaders.map((h) => h.name.toLowerCase().trim());
  const importColNames = parsed.headers.map((h) => h.name.toLowerCase().trim());
  const matchingCols = importColNames.filter((n) => currentColNames.includes(n));
  const newCols = importColNames.filter((n) => !currentColNames.includes(n));

  function handleImport() {
    if (mode === 'replace') {
      const h = parsed.headers.map((ph) => ({ id: mergeGenId(), name: ph.name, type: 'text' }));
      const r = parsed.rows.map((pr) => ({ id: mergeGenId(), cells: pr.cells.slice(0, h.length) }));
      setHeaders(h);
      setRows(r);
    } else {
      // Merge: map imported columns onto existing, add any new columns
      const existingColNames = currentHeaders.map((h) => h.name.toLowerCase().trim());
      const mergedHeaders = [...currentHeaders];
      const colMapping = []; // importIdx -> mergedColIdx

      for (let i = 0; i < parsed.headers.length; i++) {
        const name = parsed.headers[i].name.toLowerCase().trim();
        const existingIdx = existingColNames.indexOf(name);
        if (existingIdx >= 0) {
          colMapping.push(existingIdx);
        } else {
          // Add new column
          colMapping.push(mergedHeaders.length);
          mergedHeaders.push({ id: mergeGenId(), name: parsed.headers[i].name, type: 'text' });
        }
      }

      // Extend existing rows with empty cells for new columns
      const totalCols = mergedHeaders.length;
      const extendedRows = currentRows.map((r) => ({
        ...r,
        cells: [...r.cells, ...Array(totalCols - r.cells.length).fill('')],
      }));

      // Add imported rows with cells mapped to correct columns
      const newRows = parsed.rows.map((pr) => {
        const cells = Array(totalCols).fill('');
        for (let i = 0; i < pr.cells.length; i++) {
          if (colMapping[i] !== undefined) {
            cells[colMapping[i]] = pr.cells[i] ?? '';
          }
        }
        return { id: mergeGenId(), cells };
      });

      setHeaders(mergedHeaders);
      setRows([...extendedRows, ...newRows]);
    }
    onClose();
  }

  const isLast = step === IMPORT_STEPS.length - 1;
  const hasExisting = currentHeaders.length > 0 && currentRows.length > 0;
  const cardBtn = (on) => ({ padding: 22, textAlign: 'left', cursor: 'pointer', border: '2px solid ' + (on ? 'var(--accent)' : 'var(--rule)'), background: on ? 'rgba(212,237,31,0.04)' : 'var(--bg-2)' });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-auto"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ position: 'relative', maxWidth: 1000, width: '100%', margin: '40px auto', background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 80px)' }}>
        {/* Header */}
        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 28, height: 28, background: 'var(--accent)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontWeight: 700 }}>↑</span>
            <div>
              <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>{t('importTitle')}</div>
              <div className="pl-mono" style={{ fontSize: 10, marginTop: 2, color: 'var(--fg-3)' }}>{name} · {parsed.rows.length} rows · {parsed.headers.length} columns</div>
            </div>
          </div>
          <button onClick={onClose} className="pl-mono" style={{ width: 28, height: 28, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        {/* Step chips */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '14px 24px', borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)', flexShrink: 0 }}>
          {IMPORT_STEPS.map((s, i) => (
            <Fragment key={s.id}>
              <span className="pl-mono pl-caps" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 10, border: '1px solid ' + (i === step ? 'var(--accent)' : 'var(--rule-2)'), background: i === step ? 'var(--accent)' : 'transparent', color: i === step ? 'var(--bg)' : 'var(--fg-3)', fontWeight: i === step ? 600 : 400 }}>
                {i < step ? '✓ ' : ''}{String(i + 1).padStart(2, '0')} · {s.label}
              </span>
              {i < IMPORT_STEPS.length - 1 && <span style={{ color: 'var(--fg-4)' }}>—</span>}
            </Fragment>
          ))}
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: 'auto', padding: '28px 32px', color: 'var(--fg)' }}>
          {step === 0 && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 01 · File</div>
              <h2 className="pl-display" style={{ fontSize: 26, margin: '0 0 10px', color: 'var(--fg)', wordBreak: 'break-all' }}>{name}</h2>
              <p className="pl-fg-2" style={{ fontSize: 13, marginBottom: 20 }}>{parsed.rows.length} rows · {parsed.headers.length} columns parsed. Drop a different file to replace, or continue.</p>
              <div
                onClick={() => redropRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); readFile(e.dataTransfer.files?.[0]); }}
                style={{ border: '2px dashed ' + (dragOver ? 'var(--accent)' : 'var(--rule-2)'), padding: '48px 40px', textAlign: 'center', cursor: 'pointer', background: dragOver ? 'rgba(212,237,31,0.04)' : 'transparent' }}
              >
                <div style={{ fontSize: 40, color: 'var(--fg-3)', marginBottom: 10 }}>↑</div>
                <div className="pl-display" style={{ fontSize: 20, fontWeight: 600, color: 'var(--fg)', marginBottom: 6 }}>Drop CSV to replace</div>
                <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)' }}>or click to browse</div>
              </div>
              <input ref={redropRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 02 · Preview</div>
              <h2 className="pl-display" style={{ fontSize: 24, margin: '0 0 10px', color: 'var(--fg)' }}>This is what we found.</h2>
              <p className="pl-fg-2" style={{ fontSize: 13, marginBottom: 18 }}>{t('previewLabel', parsed.rows.length, parsed.headers.length)}</p>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, cursor: 'pointer' }}>
                <span className={'pl-toggle' + (hasHeaders ? ' on' : '')} onClick={() => setHasHeaders(!hasHeaders)} />
                <span style={{ fontSize: 13, color: 'var(--fg)' }}>{t('firstRowHeaders')}</span>
              </label>
              <div style={{ border: '1px solid var(--rule)', maxHeight: 340, overflow: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${parsed.headers.length}, minmax(120px, 1fr))`, minWidth: 'fit-content' }}>
                  {parsed.headers.map((h, ci) => (
                    <div key={'h' + ci} className="pl-mono" style={{ padding: '10px 10px 6px', background: 'var(--bg-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 12, borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule-2)', position: 'sticky', top: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.name}</div>
                  ))}
                  {previewRows.map((row, ri) => row.cells.map((cell, ci) => (
                    <div key={ri + '-' + ci} style={{ padding: '6px 10px', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)', fontSize: 12, color: 'var(--fg-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{cell || <span style={{ color: 'var(--fg-4)', fontStyle: 'italic' }}>empty</span>}</div>
                  )))}
                </div>
              </div>
              {parsed.rows.length > 5 && (
                <div className="pl-mono" style={{ fontSize: 10, marginTop: 10, textAlign: 'center', color: 'var(--fg-3)' }}>{t('andMore', parsed.rows.length - 5)}</div>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 03 · Replace or merge</div>
              <h2 className="pl-display" style={{ fontSize: 24, margin: '0 0 10px', color: 'var(--fg)' }}>
                {hasExisting ? <>You already have <span className="pl-acid">{currentRows.length} products</span>. What now?</> : 'Ready to import.'}
              </h2>
              <p className="pl-fg-2" style={{ fontSize: 13, marginBottom: 22 }}>
                {hasExisting ? 'Replace everything or just add the new rows. Merge matches on column name.' : `${parsed.rows.length} rows will be imported.`}
              </p>
              {hasExisting && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <button onClick={() => setMode('replace')} style={cardBtn(mode === 'replace')}>
                    <div className="pl-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: mode === 'replace' ? 'var(--accent)' : 'var(--fg)' }}>{t('replaceAll')}</div>
                    <div className="pl-fg-2" style={{ fontSize: 12, lineHeight: 1.55, marginBottom: 10 }}>{t('replaceAllDesc')}</div>
                    <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)' }}>⚠ destructive</div>
                  </button>
                  <button onClick={() => setMode('merge')} style={cardBtn(mode === 'merge')}>
                    <div className="pl-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: mode === 'merge' ? 'var(--accent)' : 'var(--fg)' }}>{t('addRows')}</div>
                    <div className="pl-fg-2" style={{ fontSize: 12, lineHeight: 1.55, marginBottom: 10 }}>{t('addRowsDesc')}</div>
                    <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--good)' }}>✓ {currentRows.length + parsed.rows.length} products</div>
                  </button>
                </div>
              )}
              {mode === 'merge' && hasExisting && (
                <div style={{ marginTop: 18, padding: 18, background: 'var(--bg-2)', border: '1px solid var(--rule)' }}>
                  <div className="pl-mono pl-caps" style={{ fontSize: 10, marginBottom: 12, color: 'var(--fg-3)' }}>Column matching</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--good)', marginBottom: 8 }}>✓ {matchingCols.length} matching</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{matchingCols.map((c) => (<span key={c} className="pl-mono" style={{ fontSize: 10, padding: '3px 7px', color: 'var(--good)', border: '1px solid var(--good)' }}>{c}</span>))}</div>
                    </div>
                    <div>
                      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 8 }}>+ {newCols.length} new</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{newCols.map((c) => (<span key={c} className="pl-mono" style={{ fontSize: 10, padding: '3px 7px', color: 'var(--accent)', border: '1px solid var(--accent)' }}>{c}</span>))}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '14px 24px', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-2)', flexShrink: 0 }}>
          <button onClick={() => (step === 0 ? onClose() : setStep(step - 1))} className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg-2)', background: 'transparent', border: 0, cursor: 'pointer' }}>
            {step === 0 ? t('cancel') : '← Back'}
          </button>
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>Step {step + 1} of {IMPORT_STEPS.length}</div>
          {!isLast ? (
            <button onClick={() => setStep(step + 1)} className="pl-mono pl-caps" style={{ fontSize: 11, padding: '10px 18px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer' }}>Continue →</button>
          ) : (
            <button onClick={handleImport} className="pl-mono pl-caps" style={{ fontSize: 11, padding: '10px 18px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer' }}>
              {mode === 'replace' ? t('replaceAndImport') : t('importNRows', parsed.rows.length)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Pull a number out of a cell like "8 995 kr" / "€129" / "12".
function cellNum(v) {
  if (v == null) return NaN;
  const s = String(v).replace(/[^0-9.,-]/g, '').replace(/\s/g, '').replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : NaN;
}

// Right rail — selection-aware, dark Direction-B (chunk 5.3).
// Target: surfaces/data-mode.html Inspector. Real data + real actions
// only — no fabricated history/activity (per prior inspector feedback).
function DataInspector({ rows, headers, selectedRows, activeCell, onClearSelection, collapsed, onToggleCollapsed }) {
  const t = useT();
  const { duplicateRow, removeRow, updateCell } = useTableStore();
  const selCount = selectedRows.size;

  const activeRow = activeCell ? rows.find((r) => r.id === activeCell.rowId) : null;
  const activeHeader = activeCell ? headers[activeCell.colIndex] : null;
  const firstSelected = selCount > 0 ? rows.find((r) => selectedRows.has(r.id)) : null;
  const cardRow = activeRow || firstSelected;
  const nameIdx = Math.max(0, headers.findIndex((h) => h.type !== 'image' && h.type !== 'image-library'));
  const cardTitle = cardRow ? (cardRow.cells[nameIdx] || '—') : null;

  const L = { fontSize: 9, color: 'var(--fg-3)' };
  const sectionPad = { padding: '14px 18px', borderBottom: '1px solid var(--rule)' };
  const actBtn = { fontSize: 10, padding: '8px 10px', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', cursor: 'pointer' };
  const fieldStyle = { fontSize: 11, padding: '6px 8px', background: 'var(--bg-1)', border: '1px solid var(--rule-2)', color: 'var(--fg)', borderRadius: 3, outline: 'none', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' };

  if (collapsed) {
    return (
      <aside style={{ width: 32, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 14 }}>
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

  return (
    <aside style={{ width: 280, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ ...sectionPad, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 8 }}>
            {selCount > 1 ? `${selCount} rows selected` : (cardRow ? 'Active row' : 'Nothing selected')}
          </div>
          {cardRow ? (
            <div className="pl-display" style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {cardTitle}
            </div>
          ) : (
            <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)' }}>
              Click a row or cell to inspect it.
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

      {cardRow && selCount <= 1 && (
        <div style={{ flex: 1, overflow: 'auto', padding: '14px 18px' }}>
          <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>All fields</div>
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
                    <span className="pl-mono" style={{ fontSize: 8, color: 'var(--fg-4)' }}>{h.type || 'text'}</span>
                  </div>
                  {isImage ? (
                    <div style={{ fontSize: 11, color: 'var(--fg-4)', fontStyle: 'italic' }}>
                      {value ? 'Image set · edit in grid' : '—'}
                    </div>
                  ) : (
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
      )}

      {!cardRow && <div style={{ flex: 1 }} />}
      {selCount > 1 && <div style={{ flex: 1 }} />}

      {cardRow && (
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button className="pl-mono pl-caps" style={actBtn} onClick={() => duplicateRow(cardRow.id)}>
            Duplicate row
          </button>
          {selCount > 0 && (
            <button className="pl-mono pl-caps" style={actBtn} onClick={onClearSelection}>
              Clear selection
            </button>
          )}
          <button
            className="pl-mono pl-caps"
            style={{ fontSize: 10, padding: '8px 10px', border: 0, color: 'var(--warn)', background: 'transparent', cursor: 'pointer' }}
            onClick={() => {
              if (confirm(t('deleteRow'))) {
                if (selCount > 0) { for (const id of selectedRows) removeRow(id); onClearSelection(); }
                else removeRow(cardRow.id);
              }
            }}
          >
            {selCount > 1 ? 'Delete selected' : 'Delete row'}
          </button>
        </div>
      )}
    </aside>
  );
}

// Bottom aggregate strip — dark Direction-B (chunk 5.3).
function DataStatusFooter({ visibleRows, total, headers, selectedRows }) {
  const priceIdx = headers.findIndex((h) => h.type === 'price' || /pris|price/i.test(h.name));
  const stockIdx = headers.findIndex((h) => /lager|stock|antal|qty/i.test(h.name));
  const priceHeader = priceIdx >= 0 ? headers[priceIdx] : null;
  const stockHeader = stockIdx >= 0 ? headers[stockIdx] : null;

  let priceSum = 0;
  if (priceIdx >= 0) for (const r of visibleRows) { const n = cellNum(r.cells[priceIdx]); if (!Number.isNaN(n)) priceSum += n; }
  let stockSum = 0, stockN = 0;
  if (stockIdx >= 0) for (const r of visibleRows) { const n = cellNum(r.cells[stockIdx]); if (!Number.isNaN(n)) { stockSum += n; stockN += 1; } }
  const fmt = (n) => n.toLocaleString('sv-SE', { maximumFractionDigits: 0 });
  const cur = priceHeader?.currency ? ` ${priceHeader.currency}` : '';

  return (
    <div style={{ height: 30, flexShrink: 0, background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 14px', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-3)', gap: 12 }}>
      <span className="pl-dot" />
      <span>{selectedRows.size} of {total} selected</span>
      {priceIdx >= 0 && (
        <>
          <span style={{ color: 'var(--fg-4)' }}>·</span>
          <span>{priceHeader.name}: <span style={{ color: 'var(--accent)' }}>{fmt(priceSum)}{cur}</span></span>
        </>
      )}
      {stockIdx >= 0 && stockN > 0 && (
        <>
          <span style={{ color: 'var(--fg-4)' }}>·</span>
          <span>Avg {stockHeader.name}: {(stockSum / stockN).toLocaleString('sv-SE', { maximumFractionDigits: 1 })}</span>
        </>
      )}
      <span style={{ flex: 1 }} />
      <span>Auto-saved</span>
    </div>
  );
}

// Right rail for the Categories surface — selection-aware, dark
// Direction-B (B1). Target: surfaces/category-table.html RightInspector.
// Real data only (products derived from the table; no fabricated
// "used in catalogs" — same no-fake-data rule as DataInspector). Width
// matches DataInspector (280) for cohesion across Data mode rather than
// the mock's 360.
function CategoryInspector({
  cat, rows, headers, image, onImageChange, description, onDescriptionChange,
  extraColumns, extraData, updateExtraData, addTextColumn, onClearSelection,
}) {
  const [urlValue, setUrlValue] = useState('');
  const [stockOpen, setStockOpen] = useState(false);
  const fileRef = useRef(null);

  const L = { fontSize: 9, color: 'var(--fg-3)' };
  const sectionPad = { padding: '14px 18px', borderBottom: '1px solid var(--rule)' };
  const lineBtn = { fontSize: 9, flex: 1, justifyContent: 'center', padding: '7px 4px', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--mono)', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', cursor: 'pointer' };

  const nameIdx = Math.max(0, headers.findIndex((h) => h.type !== 'image' && h.type !== 'image-library' && h.type !== 'category'));
  const imgIdx = headers.findIndex((h) => h.type === 'image' || h.type === 'image-library');
  const products = productsInCategory(rows, cat);
  const textCols = extraColumns.filter((c) => c.type === 'text');

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImageChange(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  }
  function submitUrl() {
    if (!urlValue.trim()) return;
    onImageChange(urlValue.trim());
    setUrlValue('');
  }

  return (
    <aside style={{ width: 280, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      {/* Header */}
      <div style={{ ...sectionPad, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 44, height: 56, flexShrink: 0, border: '1px solid var(--rule-2)', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {image
            ? <img src={image} alt={cat.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontStyle: 'italic', color: 'var(--fg-4)' }}>{cat.name.charAt(0)}</span>}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="pl-mono pl-caps" style={{ ...L }}>Editing category</div>
          <div className="pl-display" style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--fg)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.name}</div>
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 3 }}>{cat.count} products · {cat.type}</div>
        </div>
      </div>

      {/* Category image */}
      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Category image</div>
        <div style={{ marginBottom: 8, aspectRatio: '3 / 2', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
          {image
            ? <img src={image} alt={cat.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span style={{ fontFamily: 'Fraunces, serif', fontSize: 52, fontStyle: 'italic', color: 'var(--fg-4)', opacity: 0.6 }}>{cat.name.charAt(0)}</span>}
          {image && (
            <button onClick={() => onImageChange('')} className="pl-mono pl-caps" style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 9, padding: '3px 7px', border: 0, cursor: 'pointer' }}>Remove</button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button style={lineBtn} onClick={() => fileRef.current?.click()}>↑ Upload</button>
          <button style={{ ...lineBtn, color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => setStockOpen(true)}>✦ Stock</button>
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
          <input
            type="text"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitUrl()}
            placeholder="Paste image URL"
            className="pl-mono"
            style={{ flex: 1, minWidth: 0, padding: '6px 8px', fontSize: 10, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none' }}
          />
          {urlValue && (
            <button onClick={submitUrl} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '0 8px', background: 'var(--accent)', color: 'var(--bg)', border: 0, cursor: 'pointer' }}>Set</button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
        <div className="pl-mono" style={{ fontSize: 10, marginTop: 10, padding: 10, background: 'rgba(212,237,31,0.04)', border: '1px solid rgba(212,237,31,0.3)', lineHeight: 1.5, color: 'var(--fg-3)' }}>
          ↳ This image is used on every <strong style={{ color: 'var(--accent)' }}>{cat.name}</strong> divider page and category header. Set once, used everywhere.
        </div>
      </div>

      {/* Description */}
      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Description</div>
        <textarea
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Shown under the category name on divider pages"
          style={{ width: '100%', minHeight: 76, resize: 'vertical', padding: 10, fontSize: 12, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none', fontFamily: 'Inter Tight, sans-serif' }}
        />
      </div>

      {/* Custom fields */}
      <div style={sectionPad}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Custom fields</div>
        {textCols.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 8, columnGap: 10, alignItems: 'center' }}>
            {textCols.map((col) => (
              <Fragment key={col.id}>
                <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{col.name}</span>
                <input
                  value={extraData[col.id] || ''}
                  onChange={(e) => updateExtraData(cat.key, col.id, e.target.value)}
                  className="pl-mono"
                  style={{ padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', color: 'var(--fg)', outline: 'none', minWidth: 0 }}
                />
              </Fragment>
            ))}
          </div>
        ) : (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>No custom fields yet.</div>
        )}
        <button onClick={addTextColumn} className="pl-mono pl-caps" style={{ fontSize: 10, marginTop: 10, color: 'var(--accent)', background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}>+ Add custom field</button>
      </div>

      {/* Products in this category */}
      <div style={{ padding: '14px 18px' }}>
        <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Products · {products.length}</div>
        {products.length === 0 ? (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>No products in this category.</div>
        ) : (
          products.slice(0, 40).map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule)', marginBottom: 4 }}>
              {imgIdx >= 0 && (p.cells[imgIdx] || '').trim()
                ? <img src={p.cells[imgIdx]} alt="" style={{ width: 26, height: 32, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--rule-2)' }} />
                : <span style={{ width: 26, height: 32, flexShrink: 0, background: 'var(--bg-2)', border: '1px solid var(--rule-2)' }} />}
              <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {(p.cells[nameIdx] || '—')}
              </div>
            </div>
          ))
        )}
        {products.length > 40 && (
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)', marginTop: 4 }}>+ {products.length - 40} more</div>
        )}
      </div>

      <div style={{ flex: 1 }} />
      <div style={{ padding: '12px 18px', borderTop: '1px solid var(--rule)' }}>
        <button className="pl-mono pl-caps" style={{ fontSize: 10, padding: '8px 10px', width: '100%', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', cursor: 'pointer' }} onClick={onClearSelection}>
          Clear selection
        </button>
      </div>

      <StockImagePicker
        open={stockOpen}
        onClose={() => setStockOpen(false)}
        onSelect={({ url }) => { onImageChange(url); setStockOpen(false); }}
        defaultQuery={cat.name}
        preferOrientation="landscape"
      />
    </aside>
  );
}

export default function TablePage() {
  const t = useT();
  const {
    headers, rows, importData,
    categoryImages, updateCategoryImage,
    categoryDescriptions, updateCategoryDescription,
  } = useTableStore();
  const [searchQuery, setSearchQuery] = useState('');
  const compact = useUiPrefsStore((s) => s.tableCompact);
  const viewMode = useUiPrefsStore((s) => s.tableViewMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const [importDialogCsv, setImportDialogCsv] = useState(null);
  const [importFileName, setImportFileName] = useState('');
  const [analyzing, setAnalyzing] = useState(null); // { suggestions } or null
  const fileInputRef = useRef(null);
  const [searchParams] = useSearchParams();

  // Selection lifted out of DataTable (chunk 5.3) so the right Inspector
  // and the StatusFooter aggregates can read it.
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [activeCell, setActiveCell] = useState(null);
  const [visibleRows, setVisibleRows] = useState(rows);

  // Category selection + custom-column state (B1) — lifted out of
  // CategoryTable so the right CategoryInspector can read/edit it.
  const [selectedCatKey, setSelectedCatKey] = useState(null);
  const [catExtraColumns, setCatExtraColumns] = useState(() => {
    try {
      const raw = localStorage.getItem(wsKey(BASE_KEYS.categoryExtraColumns));
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const [catExtraData, setCatExtraData] = useState(() => {
    try {
      const raw = localStorage.getItem(wsKey(BASE_KEYS.categoryExtraData));
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });
  useEffect(() => {
    localStorage.setItem(wsKey(BASE_KEYS.categoryExtraColumns), JSON.stringify(catExtraColumns));
  }, [catExtraColumns]);
  useEffect(() => {
    localStorage.setItem(wsKey(BASE_KEYS.categoryExtraData), JSON.stringify(catExtraData));
  }, [catExtraData]);

  function updateCatExtraData(catKey, colId, value) {
    setCatExtraData((prev) => ({ ...prev, [catKey]: { ...(prev[catKey] || {}), [colId]: value } }));
  }
  function addCatTextColumn() {
    setCatExtraColumns((prev) => [...prev, { id: `cat_col_${Date.now()}`, name: `Kolumn ${prev.length + 1}`, type: 'text' }]);
  }
  function addCatImageLibraryColumn(folder) {
    setCatExtraColumns((prev) => [...prev, { id: `cat_col_${Date.now()}`, name: folder.name, type: 'image-library', folderId: folder.id }]);
  }
  function removeCatExtraColumn(colId) {
    setCatExtraColumns((prev) => prev.filter((c) => c.id !== colId));
  }

  // View mode: 'all' | 'products' | 'categories'
  const view = searchParams.get('view') || 'all';
  const showProducts = view === 'all' || view === 'products';
  const showCategories = view === 'all' || view === 'categories';
  const isMobile = useIsMobile();
  // Phone is for browsing (per mobile design philosophy) — the 280px inspector
  // rail would crush the grid below ~640px, so suppress it there.
  const showInspector = showProducts && viewMode === 'table' && !isMobile;
  // Inspector collapse: user can shrink to a 32px strip to reclaim grid width.
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);

  // Categories-only surface gets its own right inspector (B1). Kept off
  // the combined 'all' view to avoid two asides; mobile-hidden like the
  // product inspector.
  const categories = deriveCategories(headers, rows);
  const selectedCat = selectedCatKey ? categories.find((c) => c.key === selectedCatKey) : null;
  const showCatInspector = view === 'categories' && !isMobile && !!selectedCat;

  // Drop stale selection/active cell when the surface changes.
  useEffect(() => {
    setSelectedRows(new Set());
    setActiveCell(null);
    setSelectedCatKey(null);
  }, [view, viewMode]);

  function handleExport() {
    const csv = generateCSV(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'produlog-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportFileName(file.name);
      setImportDialogCsv(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const TB_BTN = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, padding: '5px 9px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.06em' };

  return (
    <div className="flex flex-col min-w-0 overflow-hidden" style={{ height: 'calc(100dvh - 57px)', background: 'var(--bg)' }}>
      {/* Direction B — Data mode SecondaryBar (chunk 5.1; grid below stays
          light until 5.2). Every handler preserved 1:1. */}
      {showProducts && (
        <div style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '0 14px', minHeight: 42, position: 'sticky', top: 0, zIndex: 30 }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>products / {rows.length} rows</span>
          <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />

          {/* Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-3)', padding: '4px 10px', border: '1px solid var(--rule-2)', flex: '0 0 240px' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-3)" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchAllColumns')}
              className="pl-mono"
              style={{ background: 'transparent', border: 0, outline: 'none', fontSize: 11, color: 'var(--fg)', flex: 1, width: '100%' }}
            />
          </div>

          <span style={{ flex: 1 }} />

          <button onClick={() => fileInputRef.current?.click()} style={TB_BTN} title={t('importCsv')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            Import CSV
          </button>
          <button onClick={() => setAnalyzing({ suggestions: inferColumnTypes(headers, rows) })} style={TB_BTN} title={t('analyzeColumns')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
            Analyze
          </button>
          <button onClick={handleExport} style={TB_BTN} title={t('exportCsv')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            Export
          </button>
          <button
            onClick={() => setPref('tableCompact', !compact)}
            style={{ ...TB_BTN, borderColor: compact ? 'var(--accent)' : 'var(--rule-2)', color: compact ? 'var(--accent)' : 'var(--fg-2)', background: compact ? 'rgba(212,237,31,0.07)' : 'transparent' }}
            title={compact ? t('normalView') : t('compactView')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {compact ? (<><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="3" y1="14" x2="21" y2="14" /><line x1="3" y1="18" x2="21" y2="18" /></>) : (<><line x1="3" y1="5" x2="21" y2="5" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="19" x2="21" y2="19" /></>)}
            </svg>
            {compact ? 'Compact' : 'Normal'}
          </button>

          {/* View mode toggle: table / form */}
          <div style={{ display: 'flex', border: '1px solid var(--rule-2)' }}>
            <button onClick={() => setPref('tableViewMode', 'table')} title={t('tableViewMode')}
              style={{ padding: '5px 8px', cursor: 'pointer', background: viewMode === 'table' ? 'var(--accent)' : 'transparent', color: viewMode === 'table' ? 'var(--bg)' : 'var(--fg-3)', border: 0 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /></svg>
            </button>
            <button onClick={() => setPref('tableViewMode', 'form')} title={t('formView')}
              style={{ padding: '5px 8px', cursor: 'pointer', background: viewMode === 'form' ? 'var(--accent)' : 'transparent', color: viewMode === 'form' ? 'var(--bg)' : 'var(--fg-3)', border: 0, borderLeft: '1px solid var(--rule-2)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="7" y1="8" x2="17" y2="8" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="7" y1="16" x2="13" y2="16" /></svg>
            </button>
          </div>

          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleFileSelect} className="hidden" />
        </div>
      )}

      {/* Categories-only header */}
      {!showProducts && showCategories && (
        <div style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', minHeight: 42, position: 'sticky', top: 0, zIndex: 30 }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('categoryTable')}</span>
          <span className="relative group/info" style={{ display: 'inline-flex' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2" className="cursor-help" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 text-[11px] rounded-lg opacity-0 pointer-events-none group-hover/info:opacity-100 transition-opacity z-50 max-w-[240px] whitespace-normal leading-relaxed" style={{ background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
              {t('categoryTableInfo')}
            </span>
          </span>
        </div>
      )}

      {/* Content row: scrollable surface + (table view) dark right Inspector */}
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 overflow-auto min-w-0 px-3 md:px-6 pb-4">
          {showProducts && viewMode === 'table' && (
            <DataTable
              searchQuery={searchQuery}
              compact={compact}
              onImportCsv={() => fileInputRef.current?.click()}
              selectedRows={selectedRows}
              setSelectedRows={setSelectedRows}
              activeCell={activeCell}
              setActiveCell={setActiveCell}
              onVisibleRowsChange={setVisibleRows}
            />
          )}
          {showProducts && viewMode === 'form' && <ProductFormView searchQuery={searchQuery} />}
          {showCategories && (
            <CategoryTable
              hideTitle={view === 'categories'}
              selectedCatKey={selectedCatKey}
              onSelectCat={setSelectedCatKey}
              extraColumns={catExtraColumns}
              extraData={catExtraData}
              updateExtraData={updateCatExtraData}
              addTextColumn={addCatTextColumn}
              addImageLibraryColumn={addCatImageLibraryColumn}
              removeExtraColumn={removeCatExtraColumn}
            />
          )}
        </div>
        {showInspector && (
          <DataInspector
            rows={rows}
            headers={headers}
            selectedRows={selectedRows}
            activeCell={activeCell}
            onClearSelection={() => { setSelectedRows(new Set()); setActiveCell(null); }}
            collapsed={inspectorCollapsed}
            onToggleCollapsed={() => setInspectorCollapsed((c) => !c)}
          />
        )}
        {showCatInspector && (
          <CategoryInspector
            cat={selectedCat}
            rows={rows}
            headers={headers}
            image={categoryImages[selectedCat.key] || ''}
            onImageChange={(val) => updateCategoryImage(selectedCat.key, val)}
            description={categoryDescriptions[selectedCat.key] || ''}
            onDescriptionChange={(val) => updateCategoryDescription(selectedCat.key, val)}
            extraColumns={catExtraColumns}
            extraData={catExtraData[selectedCat.key] || {}}
            updateExtraData={updateCatExtraData}
            addTextColumn={addCatTextColumn}
            onClearSelection={() => setSelectedCatKey(null)}
          />
        )}
      </div>
      {showInspector && (
        <DataStatusFooter
          visibleRows={visibleRows}
          total={rows.length}
          headers={headers}
          selectedRows={selectedRows}
        />
      )}

      {/* Import dialog */}
      {importDialogCsv && (
        <ImportDialog
          csvText={importDialogCsv}
          fileName={importFileName}
          onClose={() => { setImportDialogCsv(null); setImportFileName(''); }}
        />
      )}

      {/* Analyze columns modal — re-runs inference on the current table */}
      {analyzing && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center p-4 overflow-y-auto"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) setAnalyzing(null); }}
        >
          <div className="w-full max-w-4xl my-8 p-6" style={{ background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)' }}>
            <ColumnReviewStep
              headers={headers}
              rows={rows}
              suggestions={analyzing.suggestions}
              onConfirm={(finalHeaders) => {
                importData(finalHeaders, rows);
                try { mirrorCsvImagesToLibrary(finalHeaders, rows); } catch { /* ignore */ }
                setAnalyzing(null);
              }}
              onCancel={() => setAnalyzing(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
