import { useMemo, useState } from 'react';
import { useT } from '../../i18n/useI18n';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { DISPOSITIONS, closestDispositionId } from '../../data/dispositions';
import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { formPatchOf } from '../../lib/chapterFlips';
import { uniqueCollections, parseCollections } from '../../lib/collectionColumns';
import { trackActivation, ACTIVATION } from '../../lib/activation';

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

const secStyle = { fontSize: 11, color: 'var(--fg-3)', paddingTop: 14, borderTop: '1px solid var(--rule)' };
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

  const fieldIdx = headers.map((_, i) => i).filter((i) => i !== nameColumnIndex);
  function toggleField(i) {
    const cur = Array.isArray(selectedColumns) ? selectedColumns : [];
    onColumnsChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]);
    changed('field');
  }

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50 }} data-mobile-adjust>
      <button
        aria-label={t('mcClose')}
        onClick={onClose}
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
            onClick={onClose}
            data-sheet-close
            className="pl-mono pl-caps"
            style={{ height: 44, padding: '0 18px', border: 0, background: 'var(--accent)', color: 'var(--bg)', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
          >{t('mcAdjustDone')}</button>
        </div>

        {/* Grid med raderna i full höjd (max-content): annars krymper de vågräta
            raderna (overflow-x) till nära noll höjd när arket är lågt. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 16px 28px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridAutoRows: 'max-content', alignContent: 'start', gap: 12, borderTop: '1px solid var(--rule)' }}>
          {/* 1 · Utseende */}
          <div className="pl-mono pl-caps" style={{ ...secStyle, borderTop: 0, paddingTop: 10 }}>1 · {t('mcAdjustLook')}</div>
          <div style={labelStyle}>{t('mcStyle')}</div>
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4, margin: '0 -16px', padding: '0 16px 4px' }} data-adjust-templates>
            {CATALOG_TEMPLATES.map((tpl) => {
              const s = mapTemplateToDocumentStyles(tpl);
              const on = ds.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => { onDocumentStyleChange(s); changed('template'); }}
                  aria-pressed={on}
                  style={{ flex: '0 0 auto', width: 96, padding: 0, border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left' }}
                >
                  <span style={{
                    width: 96, height: 112, boxSizing: 'border-box', padding: 10, display: 'flex', flexDirection: 'column', gap: 6,
                    background: s.catalogBgColor || s.bgColor || '#ffffff',
                    boxShadow: on ? 'inset 0 0 0 3px var(--accent)' : 'inset 0 0 0 1px var(--rule-2)',
                  }}>
                    <span style={{ fontFamily: s.nameFontFamily || s.fontFamily || 'serif', fontSize: 22, lineHeight: 1, color: s.nameColor || s.cellColor || '#111' }}>Aa</span>
                    <span style={{ height: 34, background: s.cellColor ? 'rgba(127,127,127,0.18)' : '#ddd' }} />
                    <span style={{ height: 4, width: '60%', background: s.accentColor || '#000' }} />
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--fg)', lineHeight: 1.25 }}>{tpl.name}</span>
                </button>
              );
            })}
          </div>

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

          {/* 2 · Produkter */}
          <div className="pl-mono pl-caps" style={secStyle}>2 · {t('mcAdjustProducts')}</div>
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
                  <button key={r.id} style={rowBtn} onClick={() => { changed('find'); onJump(name); }}>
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

          {/* 3 · Uppgifter */}
          <div className="pl-mono pl-caps" style={secStyle}>3 · {t('mcAdjustFields')}</div>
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

          <div style={{ fontSize: 13, color: 'var(--fg-3)', lineHeight: 1.45, padding: '10px 12px', background: 'var(--bg-2)' }}>
            {t('mcAdjustDesktop')}
          </div>
        </div>
      </div>
    </div>
  );
}
