import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { generateSkus, buildSkuForRow } from '../../lib/skuBuilder';

// Opt-in SKU generator. A guided segment builder (Text / Column / Counter) with
// a live preview — modelled on how the popular Shopify SKU apps present it,
// minus the raw token string. See lib/skuBuilder.js for the generation logic.

const TAKE_OPTIONS = [
  { value: 0, labelKey: 'skuTakeWhole' },
  { value: 1, n: 1 },
  { value: 2, n: 2 },
  { value: 3, n: 3 },
  { value: 4, n: 4 },
];

export default function SkuBuilderModal({
  headers = [],
  rows = [],
  skuColIndex = -1,
  nameColIndex = 0,
  initialTemplate,
  onClose,
  onApply,
  onCreateSkuColumn,
}) {
  const t = useT();
  const [segments, setSegments] = useState(
    initialTemplate?.segments?.length
      ? initialTemplate.segments
      : [{ type: 'counter', start: 1, pad: 4, step: 1 }],
  );
  const [separator, setSeparator] = useState(initialTemplate?.separator ?? '-');
  const [uppercase, setUppercase] = useState(initialTemplate?.uppercase !== false);
  const [mode, setMode] = useState('empty'); // 'empty' | 'all'

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const opts = useMemo(() => ({ separator, uppercase }), [separator, uppercase]);

  // The columns a segment can pull from (exclude the SKU column itself).
  const columnOptions = headers
    .map((h, i) => ({ index: i, name: h.name }))
    .filter((c) => c.index !== skuColIndex);

  function patchSeg(i, patch) {
    setSegments((segs) => segs.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function removeSeg(i) {
    setSegments((segs) => segs.filter((_, idx) => idx !== i));
  }
  function moveSeg(i, dir) {
    setSegments((segs) => {
      const j = i + dir;
      if (j < 0 || j >= segs.length) return segs;
      const next = [...segs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }
  function addSeg(type) {
    const base = type === 'text'
      ? { type: 'text', value: '' }
      : type === 'counter'
        ? { type: 'counter', start: 1, pad: 4, step: 1 }
        : { type: 'column', colIndex: columnOptions[0]?.index ?? 0, take: 2 };
    setSegments((segs) => [...segs, base]);
  }

  // Preview the first handful of data rows, respecting the chosen mode.
  const previewRows = useMemo(() => rows.filter((r) => !r._groupHeader).slice(0, 8), [rows]);
  const preview = useMemo(() => {
    if (skuColIndex < 0) return [];
    // Generate over the preview slice only so the counter starts clean.
    const updates = generateSkus(segments, previewRows, opts, skuColIndex, mode);
    const byId = new Map(updates.map((u) => [u.rowId, u]));
    return previewRows.map((r) => {
      const u = byId.get(r.id);
      const existing = String(r.cells?.[skuColIndex] ?? '').trim();
      return {
        id: r.id,
        label: String(r.cells?.[nameColIndex] ?? r.id),
        skipped: mode === 'empty' && existing,
        sku: u ? u.sku : (mode === 'empty' && existing ? existing : buildSkuForRow(segments, r, opts, 1)),
        collision: u?.collision,
      };
    });
  }, [segments, opts, mode, previewRows, skuColIndex, nameColIndex]);

  const hasCounter = segments.some((s) => s.type === 'counter');
  const previewHasCollision = preview.some((p) => p.collision);

  function handleGenerate() {
    const updates = generateSkus(segments, rows, opts, skuColIndex, mode);
    onApply(updates, { segments, separator, uppercase });
  }

  const fieldCls = 'text-xs border border-gray-200 rounded px-1.5 py-1 bg-white text-gray-900 focus:outline-none focus:border-gray-900';

  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-6" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{t('skuBuilderTitle')}</h2>
          <p className="text-xs text-gray-500 mt-0.5">{t('skuBuilderSubtitle')}</p>
        </div>

        {skuColIndex < 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-gray-600 mb-3">{t('skuNoColumn')}</p>
            <button
              onClick={onCreateSkuColumn}
              className="text-xs font-medium px-3 py-2 rounded bg-gray-900 text-white hover:bg-gray-800"
            >
              {t('skuCreateColumn')}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Segments */}
              <div>
                <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">{t('skuSegments')}</div>
                <div className="space-y-1.5">
                  {segments.map((seg, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-2 py-1.5">
                      <span className="text-[10px] text-gray-400 w-4 text-center">{i + 1}</span>
                      <select value={seg.type} onChange={(e) => patchSeg(i, { type: e.target.value, ...(e.target.value === 'column' ? { colIndex: columnOptions[0]?.index ?? 0, take: 2 } : e.target.value === 'counter' ? { start: 1, pad: 4, step: 1 } : { value: '' }) })} className={fieldCls}>
                        <option value="text">{t('skuSegText')}</option>
                        <option value="column">{t('skuSegColumn')}</option>
                        <option value="counter">{t('skuSegCounter')}</option>
                      </select>

                      {seg.type === 'text' && (
                        <input type="text" value={seg.value ?? ''} onChange={(e) => patchSeg(i, { value: e.target.value })} placeholder={t('skuSegTextPh')} className={`${fieldCls} flex-1`} />
                      )}
                      {seg.type === 'column' && (
                        <>
                          <select value={seg.colIndex} onChange={(e) => patchSeg(i, { colIndex: Number(e.target.value) })} className={`${fieldCls} flex-1`}>
                            {columnOptions.map((c) => (<option key={c.index} value={c.index}>{c.name}</option>))}
                          </select>
                          <select value={seg.take ?? 0} onChange={(e) => patchSeg(i, { take: Number(e.target.value) })} className={fieldCls} title={t('skuTakeLabel')}>
                            {TAKE_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.value === 0 ? t('skuTakeWhole') : t('skuTakeFirstN', o.n)}</option>))}
                          </select>
                        </>
                      )}
                      {seg.type === 'counter' && (
                        <>
                          <label className="text-[10px] text-gray-400">{t('skuStart')}</label>
                          <input type="number" value={seg.start ?? 1} onChange={(e) => patchSeg(i, { start: Number(e.target.value) })} className={`${fieldCls} w-14`} />
                          <label className="text-[10px] text-gray-400">{t('skuDigits')}</label>
                          <select value={seg.pad ?? 4} onChange={(e) => patchSeg(i, { pad: Number(e.target.value) })} className={fieldCls}>
                            {[1, 2, 3, 4, 5].map((p) => (<option key={p} value={p}>{p}</option>))}
                          </select>
                        </>
                      )}

                      <span className="flex-1" />
                      <button onClick={() => moveSeg(i, -1)} disabled={i === 0} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 px-0.5" title="↑">▲</button>
                      <button onClick={() => moveSeg(i, 1)} disabled={i === segments.length - 1} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 px-0.5" title="↓">▼</button>
                      <button onClick={() => removeSeg(i)} className="text-gray-300 hover:text-red-500 px-0.5" title={t('delete')}>✕</button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5 mt-2">
                  <button onClick={() => addSeg('column')} className="text-xs px-2 py-1 rounded border border-gray-200 text-gray-700 hover:bg-gray-50">+ {t('skuSegColumn')}</button>
                  <button onClick={() => addSeg('text')} className="text-xs px-2 py-1 rounded border border-gray-200 text-gray-700 hover:bg-gray-50">+ {t('skuSegText')}</button>
                  {!hasCounter && (
                    <button onClick={() => addSeg('counter')} className="text-xs px-2 py-1 rounded border border-gray-200 text-gray-700 hover:bg-gray-50">+ {t('skuSegCounter')}</button>
                  )}
                </div>
              </div>

              {/* Options */}
              <div className="flex items-center gap-4 flex-wrap">
                <label className="flex items-center gap-1.5 text-xs text-gray-700">
                  {t('skuSeparator')}
                  <input type="text" value={separator} maxLength={2} onChange={(e) => setSeparator(e.target.value)} className={`${fieldCls} w-10 text-center`} />
                </label>
                <label className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} />
                  {t('skuUppercase')}
                </label>
              </div>

              {/* Apply scope */}
              <div>
                <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">{t('skuApplyScope')}</div>
                <div className="flex flex-col gap-1">
                  <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                    <input type="radio" name="skumode" checked={mode === 'empty'} onChange={() => setMode('empty')} />
                    {t('skuModeEmpty')}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                    <input type="radio" name="skumode" checked={mode === 'all'} onChange={() => setMode('all')} />
                    {t('skuModeAll')}
                  </label>
                </div>
              </div>

              {/* Preview */}
              <div>
                <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">{t('skuPreview')}</div>
                <div className="border border-gray-100 rounded-lg divide-y divide-gray-50 overflow-hidden">
                  {preview.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-1.5 text-xs">
                      <span className="text-gray-500 truncate mr-3">{p.label}</span>
                      <span className={`pl-mono font-medium ${p.skipped ? 'text-gray-300 line-through' : p.collision ? 'text-red-600' : 'text-gray-900'}`}>{p.sku}</span>
                    </div>
                  ))}
                </div>
                {previewHasCollision && (
                  <p className="text-[11px] text-red-600 mt-1.5">{t('skuCollisionWarn')}</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
              <button onClick={onClose} className="text-xs text-gray-500 hover:text-gray-700 px-3 py-2">{t('cancel')}</button>
              <button onClick={handleGenerate} className="text-xs font-medium px-4 py-2 rounded bg-gray-900 text-white hover:bg-gray-800">{t('skuGenerate')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
