import { useState } from 'react';
import useTableStore from '../../../store/useTableStore';
import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../../hooks/useCatalogSelection';
import { rowNames } from '../../../lib/tableHealth';
import { productPageParts, setPart } from '../../../lib/pageParts';
import { ChapterPicker } from '../ToolbarContent';
import { cellParts } from './WhatShowsRow';
import { categoryFromElementId } from './helpers';
import { useT } from '../../../i18n/useI18n';

/* VAD VISAS som knappar (kort `insp-what-then-how`, förslag A, Calle ja 2026-12-13).
   Calle 2026-12-11: "VAD är ju som ett Filter, och layout är design/Smink".
   Fliken med tratten: varje uppgift och varje grupp produkter är en knapp man
   trycker in eller ur, inte en lista att läsa. Det man klickat i katalogen får
   en ring här (uppgiften, gruppen, produkten), så vyn står kvar och svarar på
   "var är jag".

   Skyddsräcke 1: inget nytt sparas. Kolumnerna, produkterna och grupperna
   skrivs genom `visibility` (samma vägar som Filter-menyn och Dölj-knapparna:
   kolumnurvalet, productFilter.categories/excluded), delarna på sidan genom
   pageParts-registret. Ovanligare val (kollektioner, andra kolumner, bildroller,
   rubrikrader) nås med "Fler val", som öppnar Filter-menyn. */

const MAX_PRODUCT_CHIPS = 40;

export function FilterIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" /></svg>
  );
}
export function PaletteIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg>
  );
}

const CHECK = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="5 12 10 17 19 7" /></svg>;
const PLUS = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>;

/** Två flikar: Vad visas (tratt) och Utseende (palett). */
export function ModeTabs({ mode, onMode, hidden = 0 }) {
  const t = useT();
  const tab = (key, icon, label, extra) => {
    const on = mode === key;
    return (
      <button type="button" data-insp-tab={key} aria-pressed={on} onClick={() => onMode(key)}
        style={{
          flex: '1 1 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
          padding: '8px 6px', fontSize: 12.5, whiteSpace: 'nowrap', fontWeight: on ? 600 : 500, cursor: 'pointer',
          border: 0, borderBottom: on ? '2px solid var(--fg)' : '2px solid transparent',
          background: 'transparent', color: on ? 'var(--fg)' : 'var(--fg-3)',
        }}>
        {icon}<span>{label}</span>{extra}
      </button>
    );
  };
  return (
    <div data-insp-tabs role="group" style={{ display: 'flex', borderBottom: '1px solid var(--rule)', padding: '4px 12px 0', flexShrink: 0 }}>
      {tab('what', <FilterIcon />, t('inspTabWhat'), hidden > 0 ? <span data-insp-tab-hidden title={t('wsHiddenN', hidden)} aria-label={t('wsHiddenN', hidden)} style={{ minWidth: 16, height: 16, padding: '0 5px', borderRadius: 8, background: 'var(--bg-3)', color: 'var(--fg-2)', fontSize: 10.5, fontWeight: 600, lineHeight: '16px', textAlign: 'center' }}>{hidden}</span> : null)}
      {tab('look', <PaletteIcon />, t('inspTabLook'))}
    </div>
  );
}

function Chip({ on, ring, onClick, children, dashed, title, ...rest }) {
  return (
    <button type="button" onClick={onClick} title={title} aria-pressed={!!on} data-ring={ring ? '' : undefined} {...rest}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', minWidth: 0,
        padding: '5px 9px', fontSize: 12, borderRadius: 999, cursor: 'pointer',
        border: `1px ${dashed ? 'dashed' : 'solid'} ${on ? 'var(--fg)' : 'var(--rule-2)'}`,
        background: on ? 'var(--fg)' : 'transparent',
        color: on ? 'var(--bg)' : 'var(--fg-3)',
        boxShadow: ring ? '0 0 0 2px var(--bg-2), 0 0 0 4px var(--accent)' : 'none',
      }}>
      {on ? CHECK : PLUS}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{children}</span>
    </button>
  );
}

function Fold({ id, label, count, open, onToggle, children }) {
  return (
    <div data-what-group={id} style={{ marginTop: 6 }}>
      <button type="button" data-what-fold={id} aria-expanded={open} onClick={onToggle}
        style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', width: '100%', padding: '6px 0', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--fg)', fontSize: 12.5, fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ display: 'inline-block', fontSize: 10, transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform 120ms' }}>▾</span>
          {label}
        </span>
        {count != null && <span className="pl-mono" style={{ fontSize: 11, fontWeight: 400, color: 'var(--fg-3)' }}>{count}</span>}
      </button>
      {open && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingBottom: 4 }}>{children}</div>}
    </div>
  );
}

export default function WhatShowsPanel({ visibility }) {
  const t = useT();
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles) || {};
  const selected = useCatalogSelectionStore((s) => s.selected);
  const [open, setOpen] = useState({ info: true, prod: true, chapters: false, parts: false });
  const toggleFold = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  // Sök och "visa alla" för produkter utan grupper (Calle 2026-12-14: en katalog
  // utan kategorier men med många produkter ska också gå att filtrera här).
  const [prodQuery, setProdQuery] = useState('');
  const [showAllProducts, setShowAllProducts] = useState(false);
  if (!visibility) return null;
  const {
    selectedColumns, hideColumn, showColumn, excludedProductIds, hideProduct, showProduct,
    categoryFilters = {}, setCategory, groupBy, onGroupByChange, categoryColumns = [],
  } = visibility;

  // Det som är klickat i katalogen: uppgiften (kolumnen), produkten, gruppen.
  const only = selected.length === 1 ? selected[0] : null;
  const { rowSlug, headerId } = cellParts(only?.id);
  const selRow = rowSlug ? rows.find((r) => String(r.id) === String(rowSlug)) : null;
  const selCat = categoryFromElementId(only?.id);

  // ── Uppgifter: en knapp per kolumn. Ordningen är tabellens.
  const shownCount = selectedColumns.filter((i) => i < headers.length).length;
  const info = headers.map((h, i) => ({ h, i })).filter(({ h }) => h && h.name);

  // ── Produkter: grupperna i den kolumn kapitlen bygger på (annars den första
  // kategorikolumnen). Antalet är buntens storlek i datat, som i Filter-menyn.
  const groupCol = (groupBy?.enabled && groupBy.columnIndex != null
    ? categoryColumns.find((c) => c.index === groupBy.columnIndex)
    : null) || categoryColumns[0] || null;
  const groups = [];
  if (groupCol) {
    const counts = new Map();
    for (const r of rows) {
      const v = r.cells?.[groupCol.index];
      if (v) counts.set(v, (counts.get(v) || 0) + 1);
    }
    const all = [...counts.keys()].sort();
    const chosen = categoryFilters[groupCol.header.id] ?? all;
    const chosenSet = new Set(chosen);
    for (const v of all) groups.push({ value: v, count: counts.get(v), on: chosenSet.has(v) });
    groups.toggle = (v) => {
      const next = chosenSet.has(v) ? chosen.filter((x) => x !== v) : [...chosen, v];
      setCategory?.(groupCol.header.id, next);
    };
  }
  // En kategorikolumn utan värden ger inga grupper: då listas produkterna som utan kapitel.
  const hasGroups = groups.length > 0;
  const selGroup = hasGroups
    ? (selRow ? selRow.cells?.[groupCol.index] : (selCat ? selCat.name : null))
    : null;
  const included = rows.filter((r) => !excludedProductIds.has(r.id)).length;

  // Produkterna i den markerade gruppen fälls ut under gruppen (eller alla, när
  // det inte finns grupper och de är få nog att trycka på).
  const groupRows = hasGroups
    ? (selGroup ? rows.filter((r) => r.cells?.[groupCol.index] === selGroup) : [])
    : rows;
  const allNames = hasGroups ? null : rowNames(headers, rows, rows.map((r) => r.id));
  // Utan grupper: alla produkter går att trycka på, med sök när de är många.
  const needSearch = !hasGroups && rows.length > MAX_PRODUCT_CHIPS;
  const q = prodQuery.trim().toLowerCase();
  const matchIdx = hasGroups ? [] : rows.map((_, k) => k).filter((k) => !q || String(allNames[k] || '').toLowerCase().includes(q));
  const cappedIdx = !hasGroups && !showAllProducts && !q ? matchIdx.slice(0, MAX_PRODUCT_CHIPS) : matchIdx;
  const listRows = hasGroups ? groupRows : cappedIdx.map((k) => rows[k]);
  const groupNames = hasGroups ? rowNames(headers, rows, groupRows.map((r) => r.id)) : cappedIdx.map((k) => allNames[k]);
  const moreProducts = hasGroups ? 0 : matchIdx.length - cappedIdx.length;
  const hiddenIds = rows.filter((r) => excludedProductIds.has(r.id) && !listRows.includes(r)).map((r) => r.id);
  const hiddenNames = rowNames(headers, rows, hiddenIds);

  // ── På sidan: delarna produktsidorna kan visa (samma register som smulornas meny).
  const parts = productPageParts(documentStyles);

  const more = (which) => window.dispatchEvent(new CustomEvent('produlog:content-popover', { detail: which }));
  const moreBtn = (which) => (
    <button type="button" data-what-more={which} onClick={() => more(which)}
      style={{ border: 0, background: 'transparent', padding: '5px 2px', fontSize: 12, color: 'var(--fg-3)', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}>
      {t('wpMore')}
    </button>
  );

  return (
    <div data-what-panel style={{ padding: '8px 16px 16px' }}>
      <Fold id="info" label={t('wpInfo')} count={t('wpNofM', shownCount, info.length)} open={open.info} onToggle={() => toggleFold('info')}>
        {info.map(({ h, i }) => {
          const on = selectedColumns.includes(i);
          return (
            <Chip key={h.id ?? i} on={on} ring={headerId != null && String(h.id) === String(headerId)}
              data-what-column={h.name}
              title={on ? t('wpHideNamed', h.name) : t('wpShowNamed', h.name)}
              onClick={() => (on ? hideColumn(i) : showColumn(i))}>
              {h.name}
            </Chip>
          );
        })}
        {moreBtn('info')}
      </Fold>

      <Fold id="prod" label={t('wpProducts')} count={t('wpNofM', included, rows.length)} open={open.prod} onToggle={() => toggleFold('prod')}>
        {groups.map((g) => (
          <Chip key={g.value} on={g.on} ring={selGroup === g.value} data-what-group-value={g.value}
            title={g.on ? t('wpHideNamed', g.value) : t('wpShowNamed', g.value)}
            onClick={() => groups.toggle(g.value)}>
            {g.value} <span className="pl-mono" style={{ opacity: 0.7, fontSize: 10.5 }}>{g.count}</span>
          </Chip>
        ))}
        {needSearch && (
          <input type="search" data-what-product-search value={prodQuery}
            onChange={(e) => setProdQuery(e.target.value)}
            placeholder={t('wpSearchProducts', rows.length)} aria-label={t('wpSearchProducts', rows.length)}
            style={{ width: '100%', height: 30, boxSizing: 'border-box', padding: '0 10px', border: '1px solid var(--rule)', borderRadius: 4, background: 'transparent', color: 'var(--fg)', fontSize: 12.5 }} />
        )}
        {listRows.length > 0 && (
          <div data-what-group-products style={hasGroups
            ? { display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%', padding: '6px 0 2px 10px', borderLeft: '2px solid var(--fg)' }
            : { display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
            {listRows.map((r, k) => {
              const on = !excludedProductIds.has(r.id);
              return (
                <Chip key={r.id} on={on} ring={selRow?.id === r.id} data-what-product={groupNames[k]}
                  title={on ? t('wpHideNamed', groupNames[k]) : t('wpShowNamed', groupNames[k])}
                  onClick={() => (on ? hideProduct(r.id) : showProduct(r.id))}>
                  {groupNames[k]}
                </Chip>
              );
            })}
          </div>
        )}
        {!hasGroups && q && matchIdx.length === 0 && (
          <div data-what-product-none style={{ width: '100%', fontSize: 11.5, color: 'var(--fg-4)' }}>{t('wpNoProductMatch', prodQuery.trim())}</div>
        )}
        {moreProducts > 0 && (
          <button type="button" data-what-show-all-products onClick={() => setShowAllProducts(true)}
            style={{ border: 0, background: 'transparent', padding: '5px 2px', fontSize: 12, color: 'var(--fg-2)', cursor: 'pointer' }}>
            {t('wpShowAllProducts', matchIdx.length)}
          </button>
        )}
        {hiddenIds.map((id, k) => (
          <Chip key={`h${id}`} dashed data-what-hidden-product={hiddenNames[k]} title={t('wpShowNamed', hiddenNames[k])} onClick={() => showProduct(id)}>
            {hiddenNames[k]}
          </Chip>
        ))}
        {hasGroups && !selGroup && (
          <div style={{ width: '100%', fontSize: 11.5, color: 'var(--fg-4)' }}>{t('wpClickProductHint')}</div>
        )}
        {moreBtn('products')}
      </Fold>

      {categoryColumns.length > 0 && (
        <Fold id="chapters" label={t('tbChapters')} open={open.chapters} onToggle={() => toggleFold('chapters')}>
          <div style={{ width: '100%' }}>
            <ChapterPicker groupBy={groupBy} onGroupByChange={onGroupByChange} categoryColumns={categoryColumns} />
          </div>
        </Fold>
      )}

      {parts.length > 0 && (
        <Fold id="parts" label={t('wpOnPage')} count={t('wpNofM', parts.filter((p) => p.isOn(documentStyles)).length, parts.length)} open={open.parts} onToggle={() => toggleFold('parts')}>
          {parts.map((p) => {
            const on = p.isOn(documentStyles);
            return (
              <Chip key={p.id} on={on} data-what-part={p.id}
                title={on ? t('wpHideNamed', t(p.label)) : t('wpShowNamed', t(p.label))}
                onClick={() => setPart(p.id, !on, { t })}>
                {t(p.label)}
              </Chip>
            );
          })}
        </Fold>
      )}
    </div>
  );
}
