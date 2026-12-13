import { useState, useRef, useEffect, Fragment } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { openProductImages } from '../../lib/openImages';
import useTableStore from '../../store/useTableStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import DataTable from './DataTable';
import ProductFormView from './ProductFormView';
import CategoryTable from './CategoryTable';
import CollectionsTable from './CollectionsTable';
import { parseCSV, generateCSV } from '../../utils/csv';
import { inferColumnTypes } from '../../utils/inferColumnTypes';
import { mergeHeaderTypes } from '../../agent/buildCatalogPlan';
import { NAME_PATTERNS, SKU_PATTERNS } from '../../utils/cardColumns';
import { mirrorCsvImagesToLibrary } from '../../utils/mirrorCsvImages';
import ColumnReviewStep from '../onboarding/ColumnReviewStep';
import SampleStarterCard from '../onboarding/SampleStarterCard';
import EmptyTableOnramp, { useEmptyOnrampVisible } from '../onboarding/EmptyTableOnramp';
import TryThisCard from '../onboarding/TryThisCard';
import ReimportReview, { reimportButtonLabel } from '../ingest/ReimportReview';
import { diffImport, defaultSelection, selectionCount } from '../../lib/reimportDiff';
import ImportFromUrlDialog from './ImportFromUrlDialog';
import SkuBuilderModal from './SkuBuilderModal';
import DataRowInspector from './inspectors/DataRowInspector';
import CategoryRowInspector from './inspectors/CategoryRowInspector';
import { useT } from '../../i18n/useI18n';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import useGuestModal from '../../store/useGuestModal';
import useIsMobile from '../../hooks/useIsMobile';
import { deriveCategories } from '../../utils/deriveCategories';
import { deriveCollections } from '../../utils/deriveCollections';
import { wsKey, BASE_KEYS } from '../../lib/workspaceKey';
import { applyStartTemplate } from '../../lib/startTemplate';

let mergeNextId = Date.now();
function mergeGenId() { return `merge_${mergeNextId++}`; }

// Stegens namn är nycklar, inte text: dialogen var halvt engelsk i svenskt
// läge (mätt 2026-12-02, kort fresh-start-images-reflektion).
const IMPORT_STEPS = [
  { id: 'file', labelKey: 'impStepFile' },
  { id: 'preview', labelKey: 'impStepPreview' },
  { id: 'mode', labelKey: 'impStepMode' },
];

function ImportDialog({ csvText, fileName, onClose }) {
  const t = useT();
  const { headers: currentHeaders, rows: currentRows, setHeaders, setRows, mergeImport } = useTableStore();
  const [hasHeaders, setHasHeaders] = useState(true);
  // 'replace' | 'merge' | 'update'. 'update' = samma sortiment igen, granskat
  // i ReimportReview (kort `tbl-reimport-shows-the-difference`).
  const [mode, setMode] = useState(null);
  const [reSel, setReSel] = useState(null);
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

  // Icke-blockerande strukturvarningar (cowork R4 fynd 3): importen förblir
  // förlåtande, men dubblett-artikelnummer, namnlösa rader och rubriklösa
  // kolumner ska synas i förhandsgranskningen — inte upptäckas i katalogen.
  const importWarnings = (() => {
    const w = [];
    const emptyHeaders = parsed.headers.filter((h) => !(h.name || '').trim()).length;
    if (emptyHeaders) w.push(t(emptyHeaders === 1 ? 'importWarnEmptyHeadersOne' : 'importWarnEmptyHeaders', emptyHeaders));
    const skuIdx = parsed.headers.findIndex((h) => SKU_PATTERNS.test((h.name || '').trim()));
    if (skuIdx >= 0) {
      const seen = new Map();
      for (const r of parsed.rows) {
        const v = String(r.cells[skuIdx] ?? '').trim().toLowerCase();
        if (v) seen.set(v, (seen.get(v) || 0) + 1);
      }
      const dupes = [...seen.values()].filter((n) => n > 1).reduce((a, n) => a + n, 0);
      if (dupes) w.push(t('importWarnDupes', dupes, parsed.headers[skuIdx].name));
    }
    let nameIdx = parsed.headers.findIndex((h) => NAME_PATTERNS.test((h.name || '').trim()));
    if (nameIdx < 0) nameIdx = parsed.headers.findIndex((h) => !SKU_PATTERNS.test((h.name || '').trim()));
    if (nameIdx >= 0) {
      const noName = parsed.rows.filter((r) => !String(r.cells[nameIdx] ?? '').trim()).length;
      if (noName) w.push(t(noName === 1 ? 'importWarnNoNameOne' : 'importWarnNoName', noName));
    }
    return w;
  })();

  // Samma sortiment igen? Känner tabellen igen produkterna visas skillnaden
  // i stället för valet ersätt/lägg till.
  const typedHeaders = mergeHeaderTypes(parsed.headers, inferColumnTypes(parsed.headers, parsed.rows));
  const reDiff = currentRows.length
    ? diffImport({ headers: currentHeaders, rows: currentRows }, { headers: typedHeaders, rows: parsed.rows })
    : null;
  // Kolumner med bildadresser (samma gissning som inläsningen gör).
  const imageCols = typedHeaders.filter((h) => h.type === 'image' || h.type === 'image-library');
  const canReview = !!(reDiff?.key && reDiff.matched > 0);
  // Finns det redan produkter är förvalet att LÄGGA TILL: ett klick på den
  // promotade knappen ska aldrig radera hennes tabell (Cowork-fynd 25 aug).
  // Ersätt allt är ett aktivt val. En tom tabell har inget att förlora.
  const effMode = mode || (canReview ? 'update' : (currentHeaders.length > 0 && currentRows.length > 0 ? 'merge' : 'replace'));
  const effSel = reSel || (reDiff ? defaultSelection(reDiff) : null);

  // Check column matching for merge mode
  const currentColNames = currentHeaders.map((h) => h.name.toLowerCase().trim());
  const importColNames = parsed.headers.map((h) => h.name.toLowerCase().trim());
  const matchingCols = importColNames.filter((n) => currentColNames.includes(n));
  const newCols = importColNames.filter((n) => !currentColNames.includes(n));

  function handleImport() {
    // Same type inference as the Kaisa chat import (fileImport.js) — without
    // it every column lands as plain text, "Utpris" never becomes a price and
    // the first column (often a SKU like "Artikel") ends up as card title.
    const suggestions = inferColumnTypes(parsed.headers, parsed.rows);
    if (effMode === 'update' || effMode === 'merge') {
      // EN sammanslagning för båda: kända produkter uppdateras, nya läggs till,
      // hennes egna kolumner rörs aldrig. 'merge' utan granskning = förvalet.
      mergeImport(typedHeaders, parsed.rows, effMode === 'update' ? effSel : null);
      onClose();
      return;
    }
    if (effMode === 'replace') {
      const h = mergeHeaderTypes(parsed.headers, suggestions).map((mh) => ({ ...mh, id: mergeGenId() }));
      const r = parsed.rows.map((pr) => ({ id: mergeGenId(), cells: pr.cells.slice(0, h.length) }));
      setHeaders(h);
      setRows(r);
      // Tom tabell före = färsk katalog: samma första mall som startsidans dörr.
      if (!(currentHeaders.length > 0 && currentRows.length > 0)) applyStartTemplate();
    }
    onClose();
  }

  const isLast = step === IMPORT_STEPS.length - 1;
  const hasExisting = currentHeaders.length > 0 && currentRows.length > 0;
  const cardBtn = (on) => ({ padding: 22, textAlign: 'left', cursor: 'pointer', border: '2px solid ' + (on ? 'var(--accent)' : 'var(--rule)'), background: on ? 'rgba(212,237,31,0.04)' : 'var(--bg-2)' });

  return (
    <div
      data-import-dialog
      className="fixed inset-0 z-[70] flex items-start justify-center p-4 overflow-auto"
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
              <div className="pl-mono" style={{ fontSize: 10, marginTop: 2, color: 'var(--fg-3)' }}>{name} · {t('impRowsCols', String(parsed.rows.length), String(parsed.headers.length))}</div>
            </div>
          </div>
          <button onClick={onClose} className="pl-mono" style={{ width: 28, height: 28, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        {/* Step chips */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '14px 24px', borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)', flexShrink: 0 }}>
          {IMPORT_STEPS.map((s, i) => (
            <Fragment key={s.id}>
              <span className="pl-mono pl-caps" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 10, border: '1px solid ' + (i === step ? 'var(--accent)' : 'var(--rule-2)'), background: i === step ? 'var(--accent)' : 'transparent', color: i === step ? 'var(--bg)' : 'var(--fg-3)', fontWeight: i === step ? 600 : 400 }}>
                {i < step ? '✓ ' : ''}{String(i + 1).padStart(2, '0')} · {s.id === 'mode' && effMode === 'update' ? t('reimportStep') : t(s.labelKey)}
              </span>
              {i < IMPORT_STEPS.length - 1 && <span style={{ color: 'var(--fg-4)' }}>—</span>}
            </Fragment>
          ))}
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: 'auto', padding: '28px 32px', color: 'var(--fg)' }}>
          {step === 0 && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 01 · {t('impStepFile')}</div>
              <h2 className="pl-display" style={{ fontSize: 26, margin: '0 0 10px', color: 'var(--fg)', wordBreak: 'break-all' }}>{name}</h2>
              <p className="pl-fg-2" style={{ fontSize: 13, marginBottom: 20 }}>{t('impFileLead', String(parsed.rows.length), String(parsed.headers.length))}</p>
              <div
                onClick={() => redropRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); readFile(e.dataTransfer.files?.[0]); }}
                style={{ border: '2px dashed ' + (dragOver ? 'var(--accent)' : 'var(--rule-2)'), padding: '48px 40px', textAlign: 'center', cursor: 'pointer', background: dragOver ? 'rgba(212,237,31,0.04)' : 'transparent' }}
              >
                <div style={{ fontSize: 40, color: 'var(--fg-3)', marginBottom: 10 }}>↑</div>
                <div className="pl-display" style={{ fontSize: 20, fontWeight: 600, color: 'var(--fg)', marginBottom: 6 }}>{t('impDropOther')}</div>
                <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)' }}>{t('impOrBrowse')}</div>
              </div>
              <input ref={redropRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 02 · {t('impStepPreview')}</div>
              <h2 className="pl-display" style={{ fontSize: 24, margin: '0 0 10px', color: 'var(--fg)' }}>{t('impFoundTitle')}</h2>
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
                    <div key={ri + '-' + ci} style={{ padding: '6px 10px', borderRight: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)', fontSize: 12, color: 'var(--fg-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{cell || <span style={{ color: 'var(--fg-4)', fontStyle: 'italic' }}>{t('impEmptyCell')}</span>}</div>
                  )))}
                </div>
              </div>
              {parsed.rows.length > 5 && (
                <div className="pl-mono" style={{ fontSize: 10, marginTop: 10, textAlign: 'center', color: 'var(--fg-3)' }}>{t('andMore', parsed.rows.length - 5)}</div>
              )}
              {/* Bilderna i filen, en rad (dom fresh-start-images-reflektion fråga 4):
                  ingen fråga här, handlingen bor i katalogens tipsrad. */}
              <div data-import-images={imageCols.length ? 'found' : 'none'} style={{ fontSize: 13, marginTop: 14, color: 'var(--fg-2)' }}>
                {imageCols.length
                  ? t('impImagesFound', imageCols.map((h) => h.name).join(', '))
                  : t('impImagesNone', String(parsed.rows.length))}
              </div>
              {importWarnings.length > 0 && (
                <div className="pl-mono" style={{ fontSize: 11, marginTop: 12, padding: '8px 10px', border: '1px solid var(--warn, #ff8a5c)', color: 'var(--warn, #ff8a5c)', background: 'rgba(255,138,92,0.06)' }}>
                  ⚠ {importWarnings.join(' · ')} — {t('importWarnStillOk')}
                </div>
              )}
            </div>
          )}

          {step === 2 && effMode === 'update' && (
            <div>
              <h2 className="pl-display" style={{ fontSize: 24, margin: '0 0 14px', color: 'var(--fg)' }}>{t('reimportTitle')}</h2>
              <ReimportReview diff={reDiff} selection={effSel} onChange={setReSel} />
              <button
                data-reimport-other
                onClick={() => setMode('replace')}
                style={{ marginTop: 14, background: 'transparent', border: 0, color: 'var(--fg-3)', fontSize: 13, cursor: 'pointer', padding: 0 }}
              >
                {t('reimportOther')} ▾
              </button>
            </div>
          )}

          {step === 2 && effMode !== 'update' && (
            <div>
              <div className="pl-section-header" style={{ marginBottom: 16 }}>§ 03 · {t('impStepMode')}</div>
              <h2 className="pl-display" style={{ fontSize: 24, margin: '0 0 10px', color: 'var(--fg)' }}>
                {hasExisting ? t('impHaveTitle', String(currentRows.length)) : t('impReadyTitle')}
              </h2>
              <p className="pl-fg-2" style={{ fontSize: 13, marginBottom: 22 }}>
                {hasExisting ? t('impHaveLead') : t('impReadyLead', String(parsed.rows.length))}
              </p>
              {hasExisting && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <button onClick={() => setMode('replace')} style={cardBtn(effMode === 'replace')}>
                    <div className="pl-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: effMode === 'replace' ? 'var(--accent)' : 'var(--fg)' }}>{t('replaceAll')}</div>
                    <div className="pl-fg-2" style={{ fontSize: 12, lineHeight: 1.55, marginBottom: 10 }}>{t('replaceAllDesc')}</div>
                    <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)' }}>⚠ {t('impDestructive')}</div>
                  </button>
                  <button onClick={() => setMode('merge')} style={cardBtn(effMode === 'merge')}>
                    <div className="pl-display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: effMode === 'merge' ? 'var(--accent)' : 'var(--fg)' }}>{t('addRows')}</div>
                    <div className="pl-fg-2" style={{ fontSize: 12, lineHeight: 1.55, marginBottom: 10 }}>{t('addRowsDesc')}</div>
                    <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--good)' }}>✓ {t('impNProducts', String(currentRows.length + parsed.rows.length))}</div>
                  </button>
                </div>
              )}
              {effMode === 'merge' && hasExisting && (
                <div style={{ marginTop: 18, padding: 18, background: 'var(--bg-2)', border: '1px solid var(--rule)' }}>
                  <div className="pl-mono pl-caps" style={{ fontSize: 10, marginBottom: 12, color: 'var(--fg-3)' }}>{t('impColMatching')}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--good)', marginBottom: 8 }}>✓ {t('impMatching', String(matchingCols.length))}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{matchingCols.map((c) => (<span key={c} className="pl-mono" style={{ fontSize: 10, padding: '3px 7px', color: 'var(--good)', border: '1px solid var(--good)' }}>{c}</span>))}</div>
                    </div>
                    <div>
                      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 8 }}>+ {t('impNewCols', String(newCols.length))}</div>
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
            {step === 0 ? t('cancel') : '← ' + t('impBack')}
          </button>
          <div className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('impStepOf', String(step + 1), String(IMPORT_STEPS.length))}</div>
          {!isLast ? (
            <button onClick={() => setStep(step + 1)} className="pl-mono pl-caps" style={{ fontSize: 11, padding: '10px 18px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer' }}>{t('impContinue')} →</button>
          ) : (
            <button
              data-reimport-apply={effMode === 'update' ? '' : undefined}
              onClick={handleImport}
              disabled={effMode === 'update' && !selectionCount(reDiff, effSel)}
              className="pl-mono pl-caps"
              style={{ fontSize: 11, padding: '10px 18px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer', opacity: effMode === 'update' && !selectionCount(reDiff, effSel) ? 0.5 : 1 }}
            >
              {effMode === 'update' ? reimportButtonLabel(t, reDiff, effSel) : effMode === 'replace' ? t('replaceAndImport') : t('importNRows', parsed.rows.length)}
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

// DataRowInspector + CategoryRowInspector moved to ./inspectors/ so
// Catalog-Inspector can share them via its Style|Data flip toggle.

// Bottom aggregate strip — dark Direction-B (chunk 5.3).
function DataStatusFooter({ visibleRows, total, headers, selectedRows }) {
  const t = useT();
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
      <span>{t('tblStatusSelected', selectedRows.size, total)}</span>
      {/* En markerad kolumn: DataTable skriver "Color · 8 ifyllda · 0 tomma" hit. */}
      <span data-tbl-footer-sel style={{ display: 'contents' }} />
      {priceIdx >= 0 && (
        <>
          <span style={{ color: 'var(--fg-4)' }}>·</span>
          <span>{priceHeader.name}: <span style={{ color: 'var(--accent)' }}>{fmt(priceSum)}{cur}</span></span>
        </>
      )}
      {stockIdx >= 0 && stockN > 0 && (
        <>
          <span style={{ color: 'var(--fg-4)' }}>·</span>
          <span>{t('tblStatusAvg', stockHeader.name)}: {(stockSum / stockN).toLocaleString('sv-SE', { maximumFractionDigits: 1 })}</span>
        </>
      )}
      <span style={{ flex: 1 }} />
      <SaveStatusWord />
    </div>
  );
}

// Vad som sparas, sagt rakt (kort demo-says-what-is-kept): "Auto-saved" stod här
// fast, också i demot där det inte var sant. En gäst får veta att det bara ligger i
// webbläsaren, med vägen till att spara på riktigt bredvid.
function SaveStatusWord() {
  const t = useT();
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  if (!isGuest) return <span>{t('statusSaved')}</span>;
  return (
    <span data-demo-save-status style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
      <span>{t('statusDemoKeptHere')}</span>
      <button
        type="button"
        onClick={() => useGuestModal.getState().show({ reason: 'save' })}
        style={{ background: 'transparent', border: 0, padding: 0, color: 'var(--accent)', font: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}
      >
        {t('statusDemoSaveOwn')}
      </button>
    </span>
  );
}

// Toolbar dropdown — groups related toolbar actions behind one trigger so the
// SecondaryBar stays uncluttered. Styled with the shared .pl-grid-menu popover.
// Sortera efter, överst i Ordna (kort tbl-sort-and-group-where-the-hand-looks): Håkan letade
// efter sortering där och hittade två städverktyg. Samma sortering som kolumnens ⋯-meny.
function SortSection({ headers, onDone }) {
  const t = useT();
  const [sorted, setSorted] = useState(() => (typeof window !== 'undefined' && window.__produlogTableSort) || { colIndex: null, direction: null });
  useEffect(() => {
    const on = (e) => setSorted(e.detail || { colIndex: null, direction: null });
    window.addEventListener('produlog:table-sorted', on);
    return () => window.removeEventListener('produlog:table-sorted', on);
  }, []);
  const cols = headers.map((h, i) => ({ h, i })).filter(({ h }) => !h.hidden && h.type !== 'image' && h.type !== 'image-library');
  const [col, setCol] = useState(sorted.colIndex ?? cols[0]?.i ?? 0);
  useEffect(() => { if (sorted.colIndex != null) setCol(sorted.colIndex); }, [sorted.colIndex]);
  const sortBy = (direction) => { window.dispatchEvent(new CustomEvent('produlog:table-sort', { detail: { colIndex: direction ? Number(col) : null, direction } })); onDone(); };
  const btn = { flex: 1, fontSize: 12, padding: '5px 6px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)' };
  if (!cols.length) return null;
  return (
    <div data-table-sort style={{ padding: '6px 12px 8px' }}>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>{t('tblSortBy')}</div>
      <select value={col} onChange={(e) => setCol(Number(e.target.value))} aria-label={t('tblSortBy')} data-table-sort-col
        className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-900" style={{ marginBottom: 6 }}>
        {cols.map(({ h, i }) => <option key={h.id || i} value={i}>{h.name}</option>)}
      </select>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" style={btn} onClick={() => sortBy('asc')} data-table-sort-dir="asc">{t('tblSortAZ')}</button>
        <button type="button" style={btn} onClick={() => sortBy('desc')} data-table-sort-dir="desc">{t('tblSortZA')}</button>
      </div>
      {sorted.direction && (
        <button type="button" onClick={() => sortBy(null)} data-table-sort-clear
          style={{ marginTop: 6, fontSize: 11, color: 'var(--fg-3)', background: 'transparent', border: 0, padding: 0, cursor: 'pointer', textDecoration: 'underline' }}>
          {t('tblSortClear', headers[sorted.colIndex]?.name || '')}
        </button>
      )}
      <div style={{ height: 1, background: 'var(--rule)', margin: '8px -12px 0' }} />
    </div>
  );
}

function ToolbarMenu({ label, icon, items, triggerStyle, tour, top }) {
  const [open, setOpen] = useState(false);
  // Menyn hänger från knappens högerkant, och knappen till vänster på en
  // telefon gav en meny utanför skärmen ("…KU:er av …er", Calle 2026-11-07).
  // Räcker inte platsen åt vänster hänger den från vänsterkanten i stället.
  const [alignLeft, setAlignLeft] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const r = ref.current?.getBoundingClientRect();
    if (r) setAlignLeft(r.right < 280);
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    // Esc stänger menyn (UX-rond 2026-12-07: ORDNA stod kvar).
    function onKey(e) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="relative" ref={ref} data-tour={tour}>
      <button onClick={() => setOpen((o) => !o)} style={triggerStyle}>
        {icon}
        {label}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className={`pl-grid-menu absolute ${alignLeft ? 'left-0' : 'right-0'} top-full mt-1 border rounded-lg py-1 min-w-[180px] z-50`} style={{ maxWidth: 'calc(100vw - 16px)' }}>
          {top?.(() => setOpen(false))}
          {items.map((it) => (
            <button
              key={it.label}
              onClick={() => { it.onClick(); setOpen(false); }}
              title={it.title}
              className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


export default function TablePage() {
  const t = useT();
  const {
    headers, rows, importData, bulkSetCells, addTypedColumn, addRow,
    categoryImages, updateCategoryImage,
    categoryDescriptions, updateCategoryDescription,
  } = useTableStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [productsCollapsed, setProductsCollapsed] = useState(false);
  const [shownCount, setShownCount] = useState(null); // antal som syns när ett filter står på
  const navigate = useNavigate();
  // Tips-kortet `drop-images-on-products` (TryThisCard i after-import-sloten)
  // skickar hit; navigeringen ägs av sidan, inte av registret.
  useEffect(() => {
    const go = (e) => openProductImages(navigate, { onlyMissing: !!e.detail?.onlyMissing });
    window.addEventListener('produlog:open-images', go);
    return () => window.removeEventListener('produlog:open-images', go);
  }, [navigate]);
  const compact = useUiPrefsStore((s) => s.tableCompact);
  const viewMode = useUiPrefsStore((s) => s.tableViewMode);
  const editLock = useUiPrefsStore((s) => s.tableEditLock);
  const skuTemplate = useUiPrefsStore((s) => s.skuTemplate);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const [showSkuBuilder, setShowSkuBuilder] = useState(false);

  // SKU column (the image-matching join key) + a name column for previews.
  const skuColIndex = headers.findIndex((h) => /^(sku|artikelnr|art\.?\s*nr|artnr)$/i.test(h.name));
  const nameColIndex = Math.max(0, headers.findIndex((h) => /name|namn|title|produkt/i.test(h.name)));
  const [importDialogCsv, setImportDialogCsv] = useState(null);
  const [importFileName, setImportFileName] = useState('');
  // Ett kalkylark som valdes i KATALOGEN (kalkylarksuppmaningen) kommer hit i
  // routerns state och går in i samma kolumngranskning som menyns CSV-import.
  // Staten töms direkt, så en omladdning eller bakåtknapp inte öppnar den igen.
  const location = useLocation();
  useEffect(() => {
    const csv = location.state?.importCsv;
    if (!csv) return;
    setImportFileName(location.state.importName || 'spreadsheet.csv');
    setImportDialogCsv(csv);
    window.history.replaceState({ ...(window.history.state || {}), usr: null }, '');
  }, [location.state]);
  const [analyzing, setAnalyzing] = useState(null); // { suggestions } or null
  const [importUrlOpen, setImportUrlOpen] = useState(false);
  const [importUrlSeed, setImportUrlSeed] = useState('');
  const fileInputRef = useRef(null);

  // WOW-linsen på tomvyn (wow-empty-state-single-door): när onrampen äger
  // skärmen ställer den EN fråga, och allt annat på ytan tystnar. Regeln bor i
  // useEmptyOnrampVisible; `dismissed` bor här för att den styr syskonen med.
  const [onrampDismissed, setOnrampDismissed] = useState(false);
  const onrampVisible = useEmptyOnrampVisible(onrampDismissed);
  // "börja från ett exempel" fäller upp SampleStarterCard i stället för att
  // låta det ligga framme som ett fjärde konkurrerande kort.
  const [sampleOpen, setSampleOpen] = useState(false);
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

  // View mode: 'all' | 'products' | 'categories' | 'collections'
  const view = searchParams.get('view') || 'all';
  const showProducts = view === 'all' || view === 'products';
  const showCategories = view === 'all' || view === 'categories';
  // Collections stack under Categories (sibling module) AND have their own
  // dedicated view, reachable from the app-bar table switcher.
  const showCollections = view === 'all' || view === 'categories' || view === 'collections';
  const isMobile = useIsMobile();
  // Phone is for browsing (per mobile design philosophy) — the 280px inspector
  // rail would crush the grid below ~640px, so suppress it there.
  // Panelen visas bara när något är markerat (Calle 2026-11-16: "tar mycket
  // plats på små laptops, den borde bara visas när man selekterar en cell, och
  // direkt gömmas när man klickar någon annanstans"). Samma regel som
  // kategoripanelen nedan (`!!selectedCat`).
  const hasRowSelection = !!activeCell || selectedRows.size > 0;
  const productTableShown = showProducts && !productsCollapsed && viewMode === 'table' && !isMobile;
  const showInspector = productTableShown && hasRowSelection;
  // Inspector collapse: user can shrink to a 32px strip to reclaim grid width.
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);

  // Categories-only surface gets its own right inspector (B1). Kept off
  // the combined 'all' view to avoid two asides; mobile-hidden like the
  // product inspector.
  const categories = deriveCategories(headers, rows);
  const selectedCat = selectedCatKey ? categories.find((c) => c.key === selectedCatKey) : null;
  const showCatInspector = view === 'categories' && !isMobile && !!selectedCat;

  // Klick utanför tabellen och panelen släpper markeringen, så panelen gömmer
  // sig. Rader, rubriker, celler, verktygsraden och allt som flyter ovanpå
  // (menyer, dialoger, popovers) behåller den: där arbetar man MED markeringen.
  const gridAreaRef = useRef(null);
  useEffect(() => {
    if (!hasRowSelection) return undefined;
    const onDown = (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.closest('[data-row-inspector], [data-tbl-toolbar], [role="dialog"], [role="menu"], [role="listbox"], .pl-grid-menu, [data-floating]')) return;
      // Ett element som flyter (position fixed) är en meny eller ett popover från en cell.
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).position === 'fixed') return;
      }
      const grid = gridAreaRef.current;
      if (grid && grid.contains(el) && el.closest('table tr, input, textarea, select, button')) return;
      setSelectedRows(new Set());
      setActiveCell(null);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [hasRowSelection]);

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

  const csvItems = [
              // Butiks-adressen ligger FÖRST: den är den lättare vägen in för
              // alla som inte lever i Excel, och den enda som tar med bilderna.
              // Menyetiketten förblir "CSV" — rundturen hänger på tour-id:t.
              {
                label: t('importUrlMenu'),
                title: t('importUrlTitle'),
                onClick: () => setImportUrlOpen(true),
                icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>,
              },
              {
                label: t('tblImportCsv'),
                title: t('tblImportCsvTitle'),
                onClick: () => fileInputRef.current?.click(),
                icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>,
              },
              {
                label: t('tblExportCsv'),
                title: t('tblExportCsvTitle'),
                onClick: handleExport,
                icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>,
              },
            ];
  const toolItems = [
              {
                label: t('tblGuessTypes'),
                title: t('tblGuessTypesTitle'),
                onClick: () => setAnalyzing({ suggestions: inferColumnTypes(headers, rows) }),
                icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>,
              },
              {
                label: t('tblSkuBuilder'),
                title: t('skuBuilderTitle'),
                onClick: () => setShowSkuBuilder(true),
                icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h2M7 12h2M7 16h2M13 8h4M13 12h4M13 16h4" /></svg>,
              },
            ];

  const TB_BTN = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, padding: '5px 9px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-2)', border: '1px solid var(--rule-2)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.06em' };

  // Höjden är förälderns (main), inte "skärmen minus 57 px": den gissningen
  // missade demoraden och telefonens bottenmeny, och i iOS räknas skärmen
  // utan verktygsfälten, så det blev en tom remsa ovanför menyn (Calle 2026-11-07).
  return (
    <div className="flex flex-col min-w-0 overflow-hidden" style={{ height: '100%', background: 'var(--bg)' }}>
      {/* Direction B — Data mode SecondaryBar (chunk 5.1; grid below stays
          light until 5.2). Every handler preserved 1:1. */}
      {showProducts && (
        <div data-tbl-toolbar style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '0 14px', minHeight: 42, position: 'sticky', top: 0, zIndex: 40 }}>
          {/* Vänstra delen är platsen där markeringens handlingar läggs OVANPÅ
              (DataTable portalar dit), så raden aldrig byter höjd och tabellen
              aldrig knuffas (kort tbl-select-no-layout-shift). */}
          {/* flex-basis 340 px: på en telefon får slotten en egen rad i stället för
              att krympa till 28 px under ett 240 px sökfält som då låg ovanpå
              Skriv och Läs in (mätt 390 px, 2026-12-02). */}
          <div data-tbl-sel-slot style={{ flex: isMobile ? '1 1 0' : '1 1 340px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, position: 'relative', alignSelf: 'stretch' }}>
          {/* Click the title to collapse the grid below, keeping this bar. */}
          <button
            onClick={() => setProductsCollapsed((c) => !c)}
            className="flex items-center gap-2 cursor-pointer select-none"
            style={{ background: 'transparent', border: 0, padding: 0, color: 'inherit' }}
            title={productsCollapsed ? t('expandTable') : t('collapseTable')}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: productsCollapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 120ms' }}><polyline points="6 9 12 15 18 9" /></svg>
            <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>{shownCount == null ? t('tblRowsCount', rows.length) : t('showingXofY', shownCount, rows.length)}</span>
          </button>
          <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />

          {/* Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-3)', padding: '4px 10px', border: '1px solid var(--rule-2)', flex: '1 1 160px', maxWidth: isMobile ? 'none' : 240, minWidth: 0 }}>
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
          </div>

          {/* Telefonen (kort mobile-quality-2026-12, C): sök och antal syns, allt
              annat ligger bakom ⋯ så första produkten syns utan scroll i 390×627.
              Samma handlingar som på datorn, bara samlade i en meny. */}
          {isMobile ? (
            <ToolbarMenu
              label=""
              tour="csv-menu"
              triggerStyle={{ ...TB_BTN, padding: '6px 10px' }}
              icon={<span aria-label={t('tblMoreMenu')} data-tbl-more style={{ fontSize: 14, lineHeight: 1, letterSpacing: 1 }}>⋯</span>}
              items={[
                ...csvItems,
                ...toolItems,
                { label: editLock ? t('tblTypingOff') : t('tblTypingOn'), title: editLock ? t('tblTypingOffTitle') : t('tblTypingOnTitle'), onClick: () => setPref('tableEditLock', !editLock) },
                { label: compact ? t('tblDenseRows') : t('tblRoomyRows'), title: compact ? t('normalView') : t('compactView'), onClick: () => setPref('tableCompact', !compact) },
                { label: viewMode === 'form' ? t('tableViewMode') : t('formView'), onClick: () => setPref('tableViewMode', viewMode === 'form' ? 'table' : 'form') },
              ]}
            />
          ) : (<>
          {/* Edit lock: ON = cells read-only until opened via pencil/Edit row;
              OFF (default) = type straight into cells, Sheets-style. */}
          <button
            onClick={() => setPref('tableEditLock', !editLock)}
            style={{ ...TB_BTN, borderColor: editLock ? 'var(--accent)' : 'var(--rule-2)', color: editLock ? 'var(--accent)' : 'var(--fg-2)', background: editLock ? 'rgba(212,237,31,0.07)' : 'transparent' }}
            title={editLock ? t('tblTypingOffTitle') : t('tblTypingOnTitle')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              {editLock ? <path d="M8 11V7a4 4 0 0 1 8 0v4" /> : <path d="M8 11V7a4 4 0 0 1 7.83-1.2" />}
            </svg>
            {editLock ? t('tblTypingOff') : t('tblTypingOn')}
          </button>

          <ToolbarMenu
            label={t('tblImportExport')}
            tour="csv-menu"
            triggerStyle={TB_BTN}
            icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>}
            items={csvItems}
          />
          <ToolbarMenu
            label={t('tblTools')}
            tour="tools-menu"
            triggerStyle={TB_BTN}
            icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>}
            items={toolItems}
            top={(close) => <SortSection headers={headers} onDone={close} />}
          />
          <button
            onClick={() => setPref('tableCompact', !compact)}
            style={{ ...TB_BTN, borderColor: compact ? 'var(--accent)' : 'var(--rule-2)', color: compact ? 'var(--accent)' : 'var(--fg-2)', background: compact ? 'rgba(212,237,31,0.07)' : 'transparent' }}
            title={compact ? t('normalView') : t('compactView')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {compact ? (<><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="3" y1="14" x2="21" y2="14" /><line x1="3" y1="18" x2="21" y2="18" /></>) : (<><line x1="3" y1="5" x2="21" y2="5" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="19" x2="21" y2="19" /></>)}
            </svg>
            {compact ? t('tblDenseRows') : t('tblRoomyRows')}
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
          </>)}

          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleFileSelect} className="hidden" />
        </div>
      )}

      {/* Collections-only header — mirrors the categories-only one */}
      {view === 'collections' && (
        <div style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', minHeight: 42, position: 'sticky', top: 0, zIndex: 30 }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{t('filterCollections')}</span>
          <span className="relative group/info" style={{ display: 'inline-flex' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-4)" strokeWidth="2" className="cursor-help" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
            <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 text-[11px] rounded-lg opacity-0 pointer-events-none group-hover/info:opacity-100 transition-opacity z-50 max-w-[240px] whitespace-normal leading-relaxed" style={{ background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
              {t('collectionTableInfo')}
            </span>
          </span>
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
        <div ref={gridAreaRef} className="flex-1 overflow-auto min-w-0 pb-4">
          <EmptyTableOnramp
            visible={onrampVisible}
            onDismiss={() => setOnrampDismissed(true)}
            onImportCsv={() => fileInputRef.current?.click()}
            onImportUrl={(url) => { setImportUrlSeed(url); setImportUrlOpen(true); }}
            onStartSample={() => setSampleOpen(true)}
            onAddByHand={() => addRow()}
          />
          <SampleStarterCard suppressed={onrampVisible && !sampleOpen} />
          {/* Feature discovery for the data surface (plg-feature-discovery).
              'after-import' is the slot that names the next step once products
              exist — deliberately a SUGGESTION, never an auto-run: agents
              propose, they never apply on their own (CLAUDE.md). */}
          <TryThisCard slot="after-import" style={{ margin: '12px 0 0 12px' }} />
          {/* 🔑 TVÅ TOMLÄGEN PÅ SAMMA SKÄRM SÄGER ÖVERLAPPANDE SAKER.
              Medan onrampen äger vyn ritas tabellen inte alls: dess eget
              tomläge ("No products yet" + IMPORT CSV + ADD FIRST PRODUCT) var
              tre av de tolv mätta handlingarna, och kolumnskelettet ovanför
              ("Scent", "SKU", tio tomma rubriker) säger DATAINMATNING när
              löftet är en färdig katalog. Tabellen förtjänar sin komplexitet
              när det finns data — en rad räcker, och "lägg till för hand"
              skapar den. Avfärdas onrampen kommer tabellen tillbaka som förr. */}
          {showProducts && !productsCollapsed && viewMode === 'table' && !onrampVisible && (
            <DataTable
              searchQuery={searchQuery}
              onShownCount={setShownCount}
              compact={compact}
              onImportCsv={() => fileInputRef.current?.click()}
              selectedRows={selectedRows}
              setSelectedRows={setSelectedRows}
              activeCell={activeCell}
              setActiveCell={setActiveCell}
              onVisibleRowsChange={setVisibleRows}
            />
          )}
          {showProducts && !productsCollapsed && viewMode === 'form' && !onrampVisible && <ProductFormView searchQuery={searchQuery} />}
          {showCategories && (
            <CategoryTable
              hideTitle={view === 'categories'}
              compact={compact}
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
          {/* Multi-Collection Fas 1 — stacked under Categories, same module
              styling. Self-hides when no Collection column is tagged. In the
              dedicated collections view the page header replaces the band. */}
          {showCollections && (
            <CollectionsTable compact={compact} hideTitle={view === 'collections'} />
          )}
          {view === 'collections' && deriveCollections(headers, rows).length === 0 && (
            <div className="pl-mono" style={{ padding: '24px 16px', fontSize: 11, color: 'var(--fg-3)', maxWidth: 520, lineHeight: 1.6 }}>
              {t('collectionTableInfo')}
            </div>
          )}
        </div>
        {showInspector && (
          <DataRowInspector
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
          <CategoryRowInspector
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
      {productTableShown && (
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

      {/* Butiks-/feed-adress → kolumndoktorn → tabellen */}
      {importUrlOpen && (
        <ImportFromUrlDialog
          initialUrl={importUrlSeed}
          onClose={() => { setImportUrlOpen(false); setImportUrlSeed(''); }}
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

      {/* SKU generator (opt-in) */}
      {showSkuBuilder && (
        <SkuBuilderModal
          headers={headers}
          rows={rows}
          skuColIndex={skuColIndex}
          nameColIndex={nameColIndex}
          initialTemplate={skuTemplate}
          onClose={() => setShowSkuBuilder(false)}
          onCreateSkuColumn={() => addTypedColumn('SKU', 'text')}
          onApply={(updates, template) => {
            const map = {};
            for (const u of updates) map[u.rowId] = u.sku;
            bulkSetCells(skuColIndex, map);
            setPref('skuTemplate', template);
            setShowSkuBuilder(false);
          }}
        />
      )}
    </div>
  );
}
