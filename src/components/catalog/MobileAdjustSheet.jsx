import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';
import { DISPOSITIONS, closestDispositionId } from '../../data/dispositions';
import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { formPatchOf } from '../../lib/chapterFlips';
import { uniqueCollections, parseCollections } from '../../lib/collectionColumns';
import { trackActivation, ACTIVATION } from '../../lib/activation';
import { MiniCatalogPreview, templatePreviewStyles, dsToPreviewStyles, sampleProductsFromTable } from './templatePreview';
import { preloadTemplateFonts } from './TemplatePickerPanel';
import { builtInFormLine, templateFormLine, tryTemplate, commitTrial, cancelTrial, readMyVersion, templateDrift, tryTemplateOriginal } from '../../lib/templateTrial';
import { KeepAdjustmentsToggle } from './TemplateTrialBar';
import { resolveTemplateCardFields } from '../../lib/templateCardFields';
import useCatalogPageStore from '../../store/useCatalogPageStore';

// Arket "Anpassa" i mobilkatalogen (kort mobile-quality-2026-12, dom 2 dec,
// ritat på förslags-canvasen). Regeln för telefonen: man granskar, delar och
// VÄLJER bland färdiga alternativ för hela katalogen. Allt här skriver samma
// nycklar som datorns meny, via samma vägar (skyddsräcke 1): mallen och
// layouten i documentStyles, urvalet i documentStyles.productFilter,
// uppgifterna i catalogSelectedColumns. Inga nya fält, så valet syns på datorn,
// i delningslänken och i PDF:en. Det som kräver precision (typsnitt, färger,
// fältordning, enskilda produkter) lämnas åt datorn och sägs i sista raden.

const chipStyle = (on) => ({
  height: 40, padding: '0 14px', borderRadius: 20, whiteSpace: 'nowrap', cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14,
  border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
  background: on ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'transparent',
  color: on ? 'var(--fg)' : 'var(--fg-3)',
});

const labelStyle = { fontSize: 13, color: 'var(--fg-2)' };
const rowBtn = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%',
  minHeight: 48, padding: '0 2px', border: 0, borderBottom: '1px solid var(--rule)',
  background: 'transparent', textAlign: 'left', cursor: 'pointer', fontSize: 15, color: 'var(--fg)',
};

function Tick({ on }) {
  return (
    <span aria-hidden="true" style={{
      width: 24, height: 24, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      border: '1.5px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'), background: on ? 'var(--accent)' : 'transparent',
      color: 'var(--bg)', fontSize: 14,
    }}>{on ? '✓' : ''}</span>
  );
}

export default function MobileAdjustSheet({
  onClose, headers, rows, includedRows, nameColumnIndex, skuColumnIndex,
  categoryColumns, categoryFilters, onCategoryToggle,
  collectionColIdx, collectionFilter, onCollectionToggle, onShowAll,
  selectedColumns, onColumnsChange, documentStyles, onDocumentStyleChange, onJump,
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  // Startvyn (kort mobile-adjust-start-view, Calle 2026-12-03): tre rader som
  // säger läget, en del öppen åt gången. Förut en lång lista där produkterna
  // låg under elva mallar.
  const [part, setPart] = useState('start');
  const [q, setQ] = useState('');

  const changed = (what) => trackActivation(ACTIVATION.MOBILE_ADJUST_CHANGE, { what });

  const ds = documentStyles || {};
  const layout = normalizeLayout(ds).layout === 'table' ? 'table' : 'visual';
  const activeDisp = ds.dispositionId || closestDispositionId(ds);
  const dispositions = DISPOSITIONS.filter((d) => d.engine);

  // Kategorier: varje kategorikolumn blir en rad chips, med antal över HELA
  // sortimentet (inte det filtrerade), så en avbockad kategori visar vad den
  // skulle ge tillbaka. Ingen nyckel / null = allt visas; samma form som datorn.
  const catGroups = useMemo(() => categoryColumns.map(({ header, index }) => {
    const counts = new Map();
    for (const r of rows) {
      const v = r.cells[index];
      if (v == null || v === '') continue;
      counts.set(v, (counts.get(v) || 0) + 1);
    }
    return { header, index, values: [...counts.entries()] };
  }).filter((g) => g.values.length > 1), [categoryColumns, rows]);

  const collections = useMemo(() => {
    if (collectionColIdx == null || collectionColIdx < 0) return [];
    return uniqueCollections(rows, collectionColIdx).map((v) => [v, rows.filter((r) => parseCollections(r.cells[collectionColIdx]).includes(v)).length]);
  }, [rows, collectionColIdx]);

  function toggleCategory(group, value) {
    const all = group.values.map(([v]) => v);
    const cur = Array.isArray(categoryFilters?.[group.header.id]) ? categoryFilters[group.header.id] : all;
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    onCategoryToggle(group.header.id, next.length === all.length ? null : next);
    changed('category');
  }
  function toggleCollection(value) {
    const all = collections.map(([v]) => v);
    const cur = Array.isArray(collectionFilter) ? collectionFilter : all;
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    onCollectionToggle(next.length === all.length ? null : next);
    changed('collection');
  }
  const narrowed = Object.values(categoryFilters || {}).some(Array.isArray) || Array.isArray(collectionFilter);

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return includedRows.filter((r) => {
      const name = String(r.cells[nameColumnIndex] ?? '');
      const sku = skuColumnIndex >= 0 ? String(r.cells[skuColumnIndex] ?? '') : '';
      return (name + ' ' + sku).toLowerCase().includes(s);
    }).slice(0, 5);
  }, [q, includedRows, nameColumnIndex, skuColumnIndex]);

  // ── Mallarna: tryck = prova (kort template-journey-preview-revert) ──────
  // Samma bild som datorns bibliotek (formen), samma uträknade rad, och samma
  // prova-läge: arket krymper så katalogen syns, Använd · Tillbaka ovanför.
  // Förut skrev trycket direkt, utan väg tillbaka.
  const trial = useCatalogPageStore((s) => s.templateTrial);
  const trying = !!trial && !trial.peek;
  const activeId = (trial ? trial.savedDs?.templateId : ds.templateId) || null;
  const mine = useMemo(() => readMyVersion(), [trial, ds.templateId]); // eslint-disable-line react-hooks/exhaustive-deps
  const products = useMemo(() => sampleProductsFromTable(headers, rows, 3), [headers, rows]);
  useEffect(() => { preloadTemplateFonts(); }, []);
  const close = () => { cancelTrial(); onClose(); };
  function applyTrial() {
    commitTrial((patch, tr) => {
      onDocumentStyleChange(patch);
      if (tr.id !== 'mine') {
        const tpl = CATALOG_TEMPLATES.find((x) => x.id === tr.id);
        const cols = resolveTemplateCardFields(tpl, headers, selectedColumns);
        if (cols) onColumnsChange(cols);
      }
    }, (id) => CATALOG_TEMPLATES.find((x) => x.id === id)?.name || '');
    changed('template');
  }
  const tplCards = [
    ...(mine ? [{ id: 'mine', name: t('tplMine'), styles: dsToPreviewStyles(mine.ds), line: mine.baseName ? t('tplMineBase', mine.baseName) : templateFormLine(mine.ds, t), pick: () => tryTemplate('mine', t('tplMine')) }] : []),
    ...CATALOG_TEMPLATES.map((tpl) => {
      // Den aktiva mallen med egna justeringar: "· ändrad", och trycket provar originalet.
      const edited = tpl.id === activeId && templateDrift(tpl, trial ? trial.savedDs : ds).length > 0;
      return edited
        ? { id: tpl.id, edited, name: `${tpl.name} · ${t('tplEdited')}`, styles: templatePreviewStyles(tpl), line: t('tplBackToOriginal'), pick: () => tryTemplateOriginal(tpl, `${tpl.name} · ${t('tplOriginal')}`) }
        : { id: tpl.id, name: tpl.name, styles: templatePreviewStyles(tpl), line: builtInFormLine(tpl, t), pick: () => tryTemplate(tpl, tpl.name) };
    }),
  ];
  const templateRow = (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', margin: '0 -16px', padding: '0 16px 4px' }} data-adjust-templates>
      {tplCards.map((c) => {
        const isTry = trying && trial.id === c.id;
        const on = !trying && activeId === c.id;
        return (
          <button
            key={c.id}
            data-adjust-template={c.id}
            data-template-edited={c.edited ? '' : undefined}
            onClick={() => { if (isTry) return; if (on && c.id !== 'mine' && !c.edited) return; c.pick(); }}
            aria-pressed={on || isTry}
            style={{ flex: '0 0 auto', width: 112, padding: 0, border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 5, textAlign: 'left' }}
          >
            <span style={{ display: 'block', width: 112, boxShadow: isTry ? '0 0 0 3px var(--fg)' : on ? '0 0 0 3px var(--accent)' : '0 0 0 1px var(--rule-2)' }}>
              <MiniCatalogPreview styles={c.styles} products={products} />
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', lineHeight: 1.25 }}>{c.name}</span>
            <span data-adjust-template-line style={{ fontSize: 11, color: 'var(--fg-2)', lineHeight: 1.3 }}>{c.line}</span>
          </button>
        );
      })}
    </div>
  );

  const fieldIdx = headers.map((_, i) => i).filter((i) => i !== nameColumnIndex);
  function toggleField(i) {
    const cur = Array.isArray(selectedColumns) ? selectedColumns : [];
    onColumnsChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]);
    changed('field');
  }

  const activeTpl = CATALOG_TEMPLATES.find((x) => x.id === activeId);
  const lookSummary = [
    activeId === 'mine' ? t('tplMine') : (activeTpl?.name || t('tplMine')),
    layout === 'table' ? t('mcAdjustTable') : t('mcAdjustVisual'),
  ].join(' · ');
  const fieldsSummary = [headers[nameColumnIndex]?.name || t('mcAdjustName'),
    ...fieldIdx.filter((i) => Array.isArray(selectedColumns) && selectedColumns.includes(i)).map((i) => headers[i].name)].join(', ');

  if (trying) {
    return (
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 50 }} data-mobile-adjust data-mobile-trial={trial.id}>
        <div style={{ background: 'var(--fg)', color: 'var(--bg)', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 14, lineHeight: 1.35 }}>{t('tplTrying', trial.label || '')}</span>
          <KeepAdjustmentsToggle trial={trial} t={t} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" data-trial-apply onClick={applyTrial} style={{ flex: 1, height: 44, border: 0, borderRadius: 4, background: 'var(--accent)', color: '#0a0a0a', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>{t('tplTryApply')}</button>
            <button type="button" data-trial-back onClick={() => cancelTrial()} style={{ flex: 1, height: 44, borderRadius: 4, border: '1px solid color-mix(in srgb, var(--bg) 40%, transparent)', background: 'transparent', color: 'var(--bg)', fontSize: 14, cursor: 'pointer' }}>{t('tplTryBack')}</button>
          </div>
        </div>
        <div style={{ background: 'var(--bg)', borderTop: '1px solid var(--rule-2)', padding: '12px 16px 18px', boxShadow: '0 -10px 30px rgba(0,0,0,0.18)' }}>
          {templateRow}
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50 }} data-mobile-adjust>
      <button
        aria-label={t('mcClose')}
        onClick={close}
        style={{ position: 'absolute', inset: 0, width: '100%', border: 0, background: 'rgba(0,0,0,0.18)', cursor: 'pointer' }}
      />
      <div
        role="dialog"
        aria-label={t('mcAdjustTitle')}
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0,
          height: expanded ? 'calc(100% - 24px)' : '56%', transition: 'height .25s ease',
          background: 'var(--bg)', borderTop: '1px solid var(--rule-2)', boxShadow: '0 -10px 30px rgba(0,0,0,0.18)',
          display: 'flex', flexDirection: 'column',
        }}
      >
        <button
          onClick={() => setExpanded((e) => !e)}
          aria-label={expanded ? t('mcAdjustShrink') : t('mcAdjustGrow')}
          style={{ height: 24, flexShrink: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
          <span style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--rule-2)' }} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 16px 10px', flexShrink: 0 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--fg)' }}>{t('mcAdjustTitle')}</div>
            <div style={{ fontSize: 12, color: 'var(--fg-3)' }}>{t('mcAdjustSub')}</div>
          </div>
          <button
            onClick={close}
            data-sheet-close
            className="pl-mono pl-caps"
            style={{ height: 44, padding: '0 18px', border: 0, background: 'var(--accent)', color: 'var(--bg)', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
          >{t('mcAdjustDone')}</button>
        </div>

        {/* Grid med raderna i full höjd (max-content): annars krymper de vågräta
            raderna (overflow-x) till nära noll höjd när arket är lågt. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 16px 28px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridAutoRows: 'max-content', alignContent: 'start', gap: 12, borderTop: '1px solid var(--rule)' }}>
          {part === 'start' && (<>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 46, padding: '0 12px', border: '1px solid var(--rule-2)', background: 'var(--bg-2)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" style={{ color: 'var(--fg-3)' }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('mcAdjustFind')}
              aria-label={t('mcAdjustFind')}
              style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', fontSize: 16, color: 'var(--fg)' }}
            />
          </label>
          {q.trim() && (
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: -6 }}>
              {hits.map((r) => {
                const name = String(r.cells[nameColumnIndex] ?? '');
                return (
                  <button key={r.id} data-adjust-hit style={rowBtn} onClick={() => { changed('find'); onJump(name); }}>
                    <span>{name}</span>
                    <span className="pl-mono" style={{ fontSize: 11, color: 'var(--accent)' }}>{t('mcAdjustShowIt')} ›</span>
                  </button>
                );
              })}
              {hits.length === 0 && (
                <div style={{ fontSize: 13, color: 'var(--fg-3)', padding: '10px 2px' }}>{t('mcAdjustNoHit')}</div>
              )}
            </div>
          )}

          {[
            ['look', t('mcAdjustLook'), lookSummary],
            ['products', t('mcAdjustProducts'), t('mcAdjustCount', includedRows.length, rows.length)],
            ['fields', t('mcAdjustFields'), fieldsSummary],
          ].map(([id, label, summary]) => (
            <button key={id} data-adjust-part={id} onClick={() => setPart(id)} style={{ ...rowBtn, minHeight: 64, alignItems: 'center' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{label}</span>
                <span data-adjust-part-summary style={{ display: 'block', fontSize: 13, color: 'var(--fg-3)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary}</span>
              </span>
              <span aria-hidden="true" style={{ fontSize: 20, color: 'var(--fg-3)' }}>›</span>
            </button>
          ))}
          <div style={{ fontSize: 13, color: 'var(--fg-3)', lineHeight: 1.45, padding: '10px 12px', background: 'var(--bg-2)' }}>
            {t('mcAdjustDesktop')}
          </div>
          </>)}
          {part !== 'start' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
            <button data-adjust-back onClick={() => setPart('start')} style={{ height: 44, padding: '0 12px 0 2px', border: 0, background: 'transparent', color: 'var(--accent)', fontSize: 15, cursor: 'pointer' }}>‹ {t('mcAdjustBack')}</button>
            <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{{ look: t('mcAdjustLook'), products: t('mcAdjustProducts'), fields: t('mcAdjustFields') }[part]}</span>
          </div>
          )}
          {part === 'look' && (<>
          {/* 1 · Utseende */}
          <div style={labelStyle}>{t('tplTryHintTouch')}</div>
          {templateRow}

          <div style={labelStyle}>{t('mcAdjustShowAs')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {[
              ['visual', t('mcAdjustVisual'), t('mcAdjustVisualSub')],
              ['table', t('mcAdjustTable'), t('mcAdjustTableSub')],
            ].map(([key, label, sub]) => {
              const on = layout === key;
              return (
                <button
                  key={key}
                  data-adjust-layout={key}
                  aria-pressed={on}
                  onClick={() => { if (!on) { onDocumentStyleChange(applyLayoutChoice(ds, key)); changed('layout'); } }}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: 12, minHeight: 76, textAlign: 'left', cursor: 'pointer',
                    border: on ? '2px solid var(--accent)' : '1px solid var(--rule-2)', background: on ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'transparent', color: 'var(--fg)',
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{label}</span>
                  <span style={{ fontSize: 12, color: 'var(--fg-3)' }}>{sub}</span>
                </button>
              );
            })}
          </div>
          {layout === 'visual' && dispositions.length > 0 && (
            <>
              <div style={labelStyle}>{t('mcAdjustDisposition')}</div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '0 -16px', padding: '0 16px 4px' }}>
                {dispositions.map((d) => (
                  <button
                    key={d.id}
                    aria-pressed={activeDisp === d.id}
                    onClick={() => { onDocumentStyleChange({ ...formPatchOf(d.form), dispositionId: d.id }); changed('disposition'); }}
                    style={chipStyle(activeDisp === d.id)}
                  >{t(d.labelKey)}</button>
                ))}
              </div>
            </>
          )}

          </>)}
          {part === 'products' && (<>
          {/* 2 · Produkter */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 40 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)' }} data-adjust-count>
              {t('mcAdjustCount', includedRows.length, rows.length)}
            </span>
            {narrowed && (
              <button onClick={() => { onShowAll(); changed('show-all'); }} style={{ height: 36, padding: '0 12px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', fontSize: 13, cursor: 'pointer' }}>
                {t('mcAdjustShowAll')}
              </button>
            )}
          </div>
          {catGroups.map((g) => {
            const allowed = Array.isArray(categoryFilters?.[g.header.id]) ? new Set(categoryFilters[g.header.id]) : null;
            return (
              <div key={g.header.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={labelStyle}>{g.header.name}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {g.values.map(([v, n]) => {
                    const on = !allowed || allowed.has(v);
                    return (
                      <button key={v} aria-pressed={on} data-adjust-chip={v} onClick={() => toggleCategory(g, v)} style={chipStyle(on)}>
                        {on ? '✓' : '+'} {v} <span style={{ color: 'var(--fg-3)' }}>{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {collections.length > 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={labelStyle}>{headers[collectionColIdx]?.name || t('mcAdjustCollections')}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {collections.map(([v, n]) => {
                  const on = !Array.isArray(collectionFilter) || collectionFilter.includes(v);
                  return (
                    <button key={v} aria-pressed={on} onClick={() => toggleCollection(v)} style={chipStyle(on)}>
                      {on ? '✓' : '+'} {v} <span style={{ color: 'var(--fg-3)' }}>{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          </>)}
          {part === 'fields' && (<>
          {/* 3 · Uppgifter */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ ...rowBtn, cursor: 'default', color: 'var(--fg-3)' }}>
              <span>{headers[nameColumnIndex]?.name || t('mcAdjustName')}</span>
              <span style={{ fontSize: 12 }}>{t('mcAdjustAlways')}</span>
            </div>
            {fieldIdx.map((i) => {
              const on = Array.isArray(selectedColumns) && selectedColumns.includes(i);
              return (
                <button key={headers[i].id || i} style={rowBtn} aria-pressed={on} data-adjust-field={headers[i].name} onClick={() => toggleField(i)}>
                  <span>{headers[i].name}</span>
                  <Tick on={on} />
                </button>
              );
            })}
          </div>

          </>)}
        </div>
      </div>
    </div>
  );
}
