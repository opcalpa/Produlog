import { useState, useRef, useEffect } from 'react';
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
import { useT } from '../../i18n/useI18n';

let mergeNextId = Date.now();
function mergeGenId() { return `merge_${mergeNextId++}`; }

function ImportDialog({ csvText, onClose }) {
  const t = useT();
  const { headers: currentHeaders, rows: currentRows, importData, setHeaders, setRows } = useTableStore();
  const [hasHeaders, setHasHeaders] = useState(true);
  const [mode, setMode] = useState('replace'); // 'replace' | 'merge'
  const [parsed, setParsed] = useState(null);

  useEffect(() => {
    const raw = parseCSV(csvText);
    setParsed(raw);
  }, [csvText]);

  // Re-parse when toggling header row
  useEffect(() => {
    if (!csvText) return;
    if (hasHeaders) {
      setParsed(parseCSV(csvText));
    } else {
      // Treat first row as data, generate column names
      const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length === 0) return;
      const firstRowCells = lines[0].split(',').length;
      const headers = Array.from({ length: firstRowCells }, (_, i) => ({
        id: String(i + 1),
        name: `Kolumn ${i + 1}`,
        type: 'text',
      }));
      const parsed = parseCSV(csvText);
      // Move the "header" row back into data
      const allRows = [
        { id: 'header_as_row', cells: parsed.headers.map((h) => h.name) },
        ...parsed.rows,
      ];
      setParsed({ headers, rows: allRows });
    }
  }, [hasHeaders, csvText]);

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

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-800">{t('importTitle')}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Options */}
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasHeaders}
                onChange={(e) => setHasHeaders(e.target.checked)}
                className="rounded border-gray-300 text-gray-900 focus:ring-gray-400"
              />
              {t('firstRowHeaders')}
            </label>
          </div>

          {/* Mode selection */}
          {currentHeaders.length > 0 && currentRows.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">{t('importMode')}</p>
              <div className="flex gap-3">
                <label className={`flex-1 flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${mode === 'replace' ? 'border-gray-300 bg-gray-50/50' : 'border-gray-200 hover:border-gray-300'}`}>
                  <input type="radio" name="importMode" value="replace" checked={mode === 'replace'} onChange={() => setMode('replace')} className="mt-0.5 text-gray-900" />
                  <div>
                    <div className="text-sm font-medium text-gray-800">{t('replaceAll')}</div>
                    <div className="text-xs text-gray-500">{t('replaceAllDesc')}</div>
                  </div>
                </label>
                <label className={`flex-1 flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${mode === 'merge' ? 'border-gray-300 bg-gray-50/50' : 'border-gray-200 hover:border-gray-300'}`}>
                  <input type="radio" name="importMode" value="merge" checked={mode === 'merge'} onChange={() => setMode('merge')} className="mt-0.5 text-gray-900" />
                  <div>
                    <div className="text-sm font-medium text-gray-800">{t('addRows')}</div>
                    <div className="text-xs text-gray-500">{t('addRowsDesc')}</div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Column matching info for merge mode */}
          {mode === 'merge' && currentHeaders.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-3 text-xs space-y-1">
              {matchingCols.length > 0 && (
                <p className="text-gray-600">
                  <span className="text-green-600 font-medium">{t('columnsMatch', matchingCols.length)}</span>{' '}
                  {matchingCols.join(', ')}
                </p>
              )}
              {newCols.length > 0 && (
                <p className="text-gray-600">
                  <span className="text-amber-600 font-medium">{t('newColumnsCreated', newCols.length)}</span>{' '}
                  {newCols.join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Preview table */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">
              {t('previewLabel', parsed.rows.length, parsed.headers.length)}
            </p>
            <div className="overflow-x-auto border border-gray-200 rounded-lg">
              <table className="text-xs w-full">
                <thead>
                  <tr>
                    {parsed.headers.map((h, i) => (
                      <th key={i} className="bg-gray-100 border-b border-gray-200 px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">
                        {h.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-gray-50">
                      {row.cells.map((cell, ci) => (
                        <td key={ci} className="border-b border-gray-100 px-3 py-1.5 text-gray-600 whitespace-nowrap max-w-[200px] truncate">
                          {cell || <span className="text-gray-300 italic">tom</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.rows.length > 5 && (
                <div className="px-3 py-1.5 text-xs text-gray-400 bg-gray-50 border-t border-gray-100">
                  {t('andMore', parsed.rows.length - 5)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-200 flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">
            {t('cancel')}
          </button>
          <button
            onClick={handleImport}
            className="px-4 py-2 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-700 font-medium"
          >
            {mode === 'replace' ? t('replaceAndImport') : t('importNRows', parsed.rows.length)}
          </button>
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
function DataInspector({ rows, headers, selectedRows, activeCell, onClearSelection }) {
  const t = useT();
  const { duplicateRow, removeRow } = useTableStore();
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

  return (
    <aside style={{ width: 280, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      <div style={sectionPad}>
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

      {activeHeader && activeRow && (
        <div style={sectionPad}>
          <div className="pl-mono pl-caps" style={{ ...L, marginBottom: 10 }}>Cell · {activeHeader.name}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 8, columnGap: 12, fontSize: 11 }}>
            <span className="pl-mono" style={{ color: 'var(--fg-3)' }}>type</span>
            <span className="pl-mono" style={{ color: 'var(--accent)' }}>{activeHeader.type || 'text'}</span>
            <span className="pl-mono" style={{ color: 'var(--fg-3)' }}>value</span>
            <span className="pl-mono" style={{ color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{String(activeRow.cells[activeCell.colIndex] ?? '') || '—'}</span>
          </div>
        </div>
      )}

      <div style={{ flex: 1 }} />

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

export default function TablePage() {
  const t = useT();
  const { headers, rows, importData } = useTableStore();
  const [searchQuery, setSearchQuery] = useState('');
  const compact = useUiPrefsStore((s) => s.tableCompact);
  const viewMode = useUiPrefsStore((s) => s.tableViewMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const [importDialogCsv, setImportDialogCsv] = useState(null);
  const [analyzing, setAnalyzing] = useState(null); // { suggestions } or null
  const fileInputRef = useRef(null);
  const [searchParams] = useSearchParams();

  // Selection lifted out of DataTable (chunk 5.3) so the right Inspector
  // and the StatusFooter aggregates can read it.
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [activeCell, setActiveCell] = useState(null);
  const [visibleRows, setVisibleRows] = useState(rows);

  // View mode: 'all' | 'products' | 'categories'
  const view = searchParams.get('view') || 'all';
  const showProducts = view === 'all' || view === 'products';
  const showCategories = view === 'all' || view === 'categories';
  const showInspector = showProducts && viewMode === 'table';

  // Drop stale selection/active cell when the surface changes.
  useEffect(() => {
    setSelectedRows(new Set());
    setActiveCell(null);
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
      setImportDialogCsv(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const TB_BTN = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, padding: '5px 9px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.06em' };

  return (
    <div className="flex flex-col min-w-0 overflow-hidden" style={{ height: 'calc(100dvh - 57px)' }}>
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
        <div className="flex-1 overflow-auto min-w-0 px-6 pb-4">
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
          {showCategories && <CategoryTable hideTitle={view === 'categories'} />}
        </div>
        {showInspector && (
          <DataInspector
            rows={rows}
            headers={headers}
            selectedRows={selectedRows}
            activeCell={activeCell}
            onClearSelection={() => { setSelectedRows(new Set()); setActiveCell(null); }}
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
          onClose={() => setImportDialogCsv(null)}
        />
      )}

      {/* Analyze columns modal — re-runs inference on the current table */}
      {analyzing && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 flex items-start justify-center p-4 overflow-y-auto"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setAnalyzing(null); }}
        >
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl my-8 p-6">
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
