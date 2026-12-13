import { useState, useEffect, useMemo, useRef } from 'react';
import ColumnFilter from './ColumnFilter';
import { FilterDropdown } from './FilterDropdown';
import { FIELD } from './panelControls';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';
import { isCollectionRole, parseCollections } from '../../lib/collectionColumns';
import { isCustomRole } from '../../lib/customColumn';
import { categoryColumnsOf } from '../../lib/categoryColumns';
import { TOOLBAR_CONTROL_H } from '../../lib/chromeMetrics';
import { ToneSwitch } from './TemplateLookToggle';
import { FUNNEL, trackActivation } from '../../lib/activation';
import {
  hasActiveImageLibrary,
  resolveImageRoleColumns,
  resolveImageRoleColumnPositions,
} from '../../lib/imageRoleColumns';

// Katalogens URVAL och DESIGN i verktygsraden: Filter ▾ och Design ▾.
// (Historik nedan: 30 nov eftermiddag var det två knappar, Products och
// Product info; samma kväll samlade Calle dem under Filter.)
//
// Kort insp-root-content, dom 2026-11-30 (omdömesmodellen): vilka produkter och
// vilka fält som är med är inte en inställning på något man markerar, det är
// katalogens urval, och det ska gå att nå utan markering. Därför varken
// inspektorn (den visar det markerade) eller + Add (att bocka ur ett fält är
// inte att lägga till). Förlagan är tabellverktygens vyrad (Airtable: Hide
// fields · Filter · Group). Knappen bär läget i etiketten, så ett beskuret
// urval syns även med rutan stängd.
//
// Innehållet är detsamma som i vänstermenyns Innehåll fram till i dag: flyttat,
// inte kopierat. Markering i katalogen ÖPPNAR inget längre (svar (a) på frågan
// 7 nov): inspektorn visar det markerade, och öppnar man Product info är
// markeringens fält utpekat (`reveal.target.columnIndex`).
//
// Event `produlog:content-popover` (detail 'products' | 'info') öppnar en ruta
// utifrån — rundturen och Kaisa.

const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 320;

const PANEL = {
  background: 'var(--bg-2)', border: '1px solid var(--rule)',
  boxShadow: '0 12px 28px rgba(0,0,0,0.28)', color: 'var(--fg)',
};

const chevron = <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}><path d="M4 6l4 4 4-4" /></svg>;

// En meny som öppnas vid hover (som SectionRail: kort fördröjning in, längre
// ut så man hinner föra musen snett till utfällningen) och vid klick (pekskärm).
// Klick på knappen låser den öppen tills man klickar utanför eller trycker Esc.
function useHoverMenu() {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const ref = useRef(null);
  const timers = useRef({});
  const clear = () => { clearTimeout(timers.current.open); clearTimeout(timers.current.close); };
  useEffect(() => () => clear(), []);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setPinned(false); } };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); setPinned(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return {
    ref, open, setOpen, pinned, setPinned,
    hover: {
      onMouseEnter: () => { clear(); timers.current.open = setTimeout(() => setOpen(true), HOVER_OPEN_MS); },
      onMouseLeave: () => { clear(); if (!pinned) timers.current.close = setTimeout(() => setOpen(false), HOVER_CLOSE_MS); },
    },
    toggle: () => { clear(); setOpen((o) => { const next = !(o && pinned); setPinned(next); return next; }); },
  };
}

function TriggerButton({ open, onClick, children, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      data-open={open ? 'true' : 'false'}
      className="pl-iconbtn"
      style={{
        display: 'flex', alignItems: 'center', gap: 6, width: 'auto', height: TOOLBAR_CONTROL_H,
        padding: '0 10px', background: open ? 'var(--bg-3)' : 'transparent', border: 0, borderRadius: 0,
        color: 'var(--fg)', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap',
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

function MenuRow({ active, onPick, label, value, valueAccent, ...rest }) {
  return (
    <button
      type="button"
      onMouseEnter={onPick}
      onClick={onPick}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%',
        textAlign: 'left', padding: '8px 10px', fontSize: 12, border: 0, cursor: 'pointer',
        background: active ? 'var(--bg-3)' : 'transparent', color: active ? 'var(--fg)' : 'var(--fg-2)',
      }}
      {...rest}
    >
      <span>{label}</span>
      <span style={{ color: valueAccent ? 'var(--accent)' : 'var(--fg-3)', fontWeight: valueAccent ? 600 : 400, whiteSpace: 'nowrap' }}>{value} ›</span>
    </button>
  );
}

// Kapitel: vilken kolumn katalogen delas efter. Klippt ur Produktinfo
// (ColumnFilter) 2026-11-30, samma state och samma skrivning som förut.
// "Main" ensamt säger inte att det är en kategori (Calle 2026-12-01): varje
// ställe i Filter som nämner en nivå säger "Kategori › Main".
function catLabel(t, header) {
  const level = categoryRoleLabel(t, header.role);
  return level ? `${t('inspCategory')} › ${level}` : header.name;
}

export function ChapterPicker({ groupBy, onGroupByChange, categoryColumns }) {
  const t = useT();
  const labelOf = (c) => categoryRoleLabel(t, c.header.role) || c.header.name;
  const pre = `${t('inspCategory')} › `;
  const on = groupBy?.enabled && groupBy.columnIndex !== null && groupBy.columnIndex !== undefined;
  const sec = on ? groupBy.secondaryColumnIndex : null;
  const value = !on ? '' : (sec !== null && sec !== undefined ? `${groupBy.columnIndex}>${sec}` : String(groupBy.columnIndex));
  const opts = categoryColumns.map((c) => ({ value: String(c.index), label: pre + labelOf(c) }));
  if (categoryColumns.length >= 2) {
    const [a, b] = categoryColumns;
    opts.push({ value: `${a.index}>${b.index}`, label: `${pre}${labelOf(a)} › ${labelOf(b)}` });
  }
  if (value && !opts.some((o) => o.value === value)) {
    const find = (i) => categoryColumns.find((c) => c.index === Number(i));
    const [p1, p2] = value.split('>');
    opts.push({ value, label: [find(p1), find(p2)].filter(Boolean).map(labelOf).join(' › ') || value });
  }
  if (categoryColumns.length === 0) {
    // Finns det inget att dela efter: säg var det skapas, en rad (dom 30 nov).
    return <div style={{ fontSize: 12, color: 'var(--fg-3)', lineHeight: 1.5 }}>{t('tbChaptersNone')}</div>;
  }
  return (
    <label className="flex flex-col gap-1" style={{ fontSize: 11, color: 'var(--fg-3)' }} title={t('colGroupByTitle')}>
      <span>{t('tbChaptersBy')}</span>
      <select
        data-group-by-select
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (!v) {
            onGroupByChange({ ...groupBy, enabled: false, columnIndex: null, secondaryColumnIndex: null });
            trackActivation(FUNNEL.GROUP_BY_CHANGED, { via: 'toolbar', levels: 0 });
            return;
          }
          const [p1, p2] = v.split('>').map(Number);
          const secondaryColumnIndex = Number.isFinite(p2) ? p2 : null;
          onGroupByChange({ ...groupBy, enabled: true, columnIndex: p1, secondaryColumnIndex });
          trackActivation(FUNNEL.GROUP_BY_CHANGED, { via: 'toolbar', levels: secondaryColumnIndex === null ? 1 : 2 });
        }}
        style={{ ...FIELD, width: '100%', fontSize: 12 }}
      >
        <option value="">{t('colGroupByNone')}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function chapterLabel(t, groupBy, categoryColumns) {
  const on = groupBy?.enabled && groupBy.columnIndex !== null && groupBy.columnIndex !== undefined;
  if (!on) return t('colGroupByNone');
  const find = (i) => categoryColumns.find((c) => c.index === Number(i));
  const parts = [find(groupBy.columnIndex), groupBy.secondaryColumnIndex != null ? find(groupBy.secondaryColumnIndex) : null]
    .filter(Boolean).map((c) => categoryRoleLabel(t, c.header.role) || c.header.name);
  return parts.join(' › ') || t('colGroupByNone');
}

export default function ToolbarContent(props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }} data-toolbar-content>
      <FilterMenu {...props} />
      <DesignMenu documentStyles={props.documentStyles} />
    </div>
  );
}

// FILTER ▾ — vad som är med (Calle 2026-11-30: "dölj både Products och info
// under Filter … låt Group by Kapitel också ha sitt alternativ"). Tre rader,
// var och en fäller ut sina val till höger. Läget bärs av knappen: "Filter ·
// 6 av 8" i accent när produkter är bortvalda, så ett beskuret urval syns med
// menyn stängd. Event `produlog:content-popover` (detail 'products' | 'info' |
// 'chapters') öppnar en rad utifrån — rundturen och Kaisa.
function FilterMenu({
  headers, rows, includedCount, selectedColumns, onColumnsChange,
  categoryFilters, onCategoryToggle, collectionValues, collectionFilter, onCollectionToggle,
  reveal, groupBy = null, onGroupByChange, categoryColumns = [],
  documentStyles, onDocumentStyleChange, filteredByCategory, excludedProductIds, onExcludedProductsChange,
  presentFilter = [], onPresentFilterRemove, nameColumnIndex,
  productImageType, categoryImageType, onProductImageTypeChange, onCategoryImageTypeChange, availableRoles = [],
}) {
  const t = useT();
  const menu = useHoverMenu();
  const [sub, setSub] = useState('products');

  useEffect(() => {
    function onOpen(e) {
      const which = ['info', 'chapters'].includes(e.detail) ? e.detail : 'products';
      setSub(which);
      menu.setOpen(true);
      menu.setPinned(true);
    }
    window.addEventListener('produlog:content-popover', onOpen);
    return () => window.removeEventListener('produlog:content-popover', onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setters are stable
  }, []);

  useEffect(() => { if (menu.open) trackActivation('content_popover_opened', { which: sub }); }, [menu.open, sub]);

  const hasActiveImages = hasActiveImageLibrary(productImageType, categoryImageType);
  const imageRoleColumns = resolveImageRoleColumns(documentStyles, hasActiveImages);
  const imageRoleColumnPositions = resolveImageRoleColumnPositions(documentStyles, imageRoleColumns);

  const total = rows.length;
  const filtered = includedCount < total;

  return (
    <div ref={menu.ref} style={{ position: 'relative' }} {...menu.hover}>
      <TriggerButton open={menu.open} onClick={menu.toggle} title={t('tbFilterTitle')} data-content-popover-trigger="filter" data-tour="catalog-products">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--fg-3)' }}><path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" /></svg>
        <span>{t('tbFilter')}</span>
        {filtered && <span data-filter-count style={{ color: 'var(--accent)', fontWeight: 600 }}>· {t('tbProductsCount', includedCount, total)}</span>}
        {chevron}
      </TriggerButton>
      {menu.open && (
        <div className="pl-panel-dark" style={{ position: 'absolute', top: '100%', left: 0, zIndex: 60, paddingTop: 6, display: 'flex', alignItems: 'flex-start', gap: 4 }}>
          <div style={{ ...PANEL, width: 230, padding: 4 }} data-filter-menu>
            <MenuRow data-filter-row="products" active={sub === 'products'} onPick={() => setSub('products')}
              label={t('editorSecProducts')} value={filtered ? t('tbProductsCount', includedCount, total) : t('tbAllN', total)} valueAccent={filtered} />
            <MenuRow data-filter-row="info" data-tour="group-by" active={sub === 'info'} onPick={() => setSub('info')}
              label={t('editorSecInfo')} value={t('tbNFields', selectedColumns.length)} />
            <MenuRow data-filter-row="chapters" active={sub === 'chapters'} onPick={() => setSub('chapters')}
              label={t('tbChapters')} value={chapterLabel(t, groupBy, categoryColumns)} />
          </div>
          <div data-content-popover={sub} style={{ ...PANEL, width: 360, maxHeight: 'calc(100vh - 160px)', overflowY: 'auto', padding: 12 }}>
            {sub === 'products' && (
              <ProductsFilters
                headers={headers}
                rows={rows}
                categoryFilters={categoryFilters}
                onCategoryToggle={onCategoryToggle}
                collectionValues={collectionValues}
                collectionFilter={collectionFilter}
                onCollectionToggle={onCollectionToggle}
                filteredByCategory={filteredByCategory}
                nameColumnIndex={nameColumnIndex}
                excludedProductIds={excludedProductIds}
                onExcludedProductsChange={onExcludedProductsChange}
                presentFilter={presentFilter}
                onPresentFilterRemove={onPresentFilterRemove}
              />
            )}
            {sub === 'info' && (
              <ColumnFilter
                highlightIndex={reveal?.target?.columnIndex ?? null}
                headers={headers}
                allHeaders={headers}
                selectedColumns={selectedColumns}
                onToggle={onColumnsChange}
                hideColumnHeaders={documentStyles?.hideColumnHeaders || false}
                onHideColumnHeadersChange={(v) => onDocumentStyleChange({ hideColumnHeaders: v })}
                tableHeaderHidden={documentStyles?.tableHeaderHidden || false}
                onTableHeaderHiddenChange={(v) => onDocumentStyleChange({ tableHeaderHidden: v })}
                showOrderColumn={!!documentStyles?.showOrderColumn}
                onShowOrderColumnChange={(v) => onDocumentStyleChange(v ? { showOrderColumn: true, orderColumnLabel: documentStyles?.orderColumnLabel || t('orderColumnWord') } : { showOrderColumn: false })}
                hiddenColumnTitles={documentStyles?.hiddenColumnTitles || []}
                onHiddenColumnTitlesChange={(v) => onDocumentStyleChange({ hiddenColumnTitles: v })}
                columnTitleOverrides={documentStyles?.columnTitleOverrides || {}}
                onColumnTitleOverridesChange={(v) => onDocumentStyleChange({ columnTitleOverrides: v })}
                productImageType={productImageType}
                onProductImageTypeChange={onProductImageTypeChange}
                categoryImageType={categoryImageType}
                onCategoryImageTypeChange={onCategoryImageTypeChange}
                imageRoleColumns={imageRoleColumns}
                onImageRoleColumnsChange={(v) => onDocumentStyleChange({ imageRoleColumns: v })}
                imageRoleColumnPositions={imageRoleColumnPositions}
                onImageRoleColumnPositionsChange={(v) => onDocumentStyleChange({ imageRoleColumnPositions: v })}
                availableRoles={availableRoles}
                showImageColumnTitles={!!documentStyles?.showImageColumnTitles}
                onShowImageColumnTitlesChange={(v) => onDocumentStyleChange({ showImageColumnTitles: v })}
                fieldLabelDs={documentStyles || null}
                onFieldLabelStyleChange={onDocumentStyleChange}
              />
            )}
            {sub === 'chapters' && (
              <ChapterPicker groupBy={groupBy} onGroupByChange={onGroupByChange} categoryColumns={categoryColumns} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// DESIGN ▾ — hur hela katalogen ser ut (dom 2026-11-30): en DÖRR, inte ett
// andra hem. Raderna öppnar samma sektion i inspektorns rot (avmarkera + fäll
// upp), via eventet `produlog:inspector-root` med sektionen som detail.
function DesignMenu() {
  const t = useT();
  const menu = useHoverMenu();
  const go = (section) => {
    menu.setOpen(false);
    menu.setPinned(false);
    window.dispatchEvent(new CustomEvent('produlog:inspector-root', { detail: section }));
    trackActivation('design_menu_pick', { section });
  };
  return (
    <div ref={menu.ref} style={{ position: 'relative' }} {...menu.hover}>
      <TriggerButton open={menu.open} onClick={menu.toggle} title={t('tbDesignTitle')} data-design-menu-trigger>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--fg-3)' }}><path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg>
        <span>{t('tbDesign')}</span>
        {chevron}
      </TriggerButton>
      {menu.open && (
        <div className="pl-panel-dark" style={{ position: 'absolute', top: '100%', left: 0, zIndex: 60, paddingTop: 6 }}>
          <div style={{ ...PANEL, width: 220, padding: 4 }} data-design-menu>
            {[['template', 'designSecTemplate'], ['brand', 'designSecBrand'], ['layout', 'designSecLayout']].map(([id, key]) => (
              <button key={id} type="button" data-design-row={id} onClick={() => go(id)}
                style={{ display: 'flex', justifyContent: 'space-between', width: '100%', textAlign: 'left', padding: '8px 10px', fontSize: 12, border: 0, cursor: 'pointer', background: 'transparent', color: 'var(--fg-2)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
                <span>{t(key)}</span><span style={{ color: 'var(--fg-3)' }}>›</span>
              </button>
            ))}
            <ToneSwitch labelWidth={44} compact inMenu />
          </div>
        </div>
      )}
    </div>
  );
}

// Produkturvalet: en rad per kategorikolumn, kollektioner, övriga kolumner och
// alla produkter. Bodde i vänstermenyns Innehåll till 2026-11-30; nu i rutan
// under knappen Products i toppraden (kort insp-root-content).
// Varje filterdimension på samma nivå, så listan läser som en platt rad val.
export function ProductsFilters({
  headers, rows, categoryFilters, onCategoryToggle,
  collectionValues = [], collectionFilter = [], onCollectionToggle,
  filteredByCategory, nameColumnIndex, excludedProductIds, onExcludedProductsChange,
  presentFilter = [], onPresentFilterRemove,
}) {
  const t = useT();
  const [colsOpen, setColsOpen] = useState(false);
  const [colSearch, setColSearch] = useState('');
  const catColumns = categoryColumnsOf(headers);

  const productItems = useMemo(() => {
    return filteredByCategory.map((row) => ({
      id: row.id,
      label: row.cells[nameColumnIndex] ?? `Row ${row.id}`,
    }));
  }, [filteredByCategory, nameColumnIndex]);

  const includedProductIds = useMemo(() => {
    const set = new Set();
    filteredByCategory.forEach((row) => {
      if (!excludedProductIds.has(row.id)) set.add(row.id);
    });
    return set;
  }, [filteredByCategory, excludedProductIds]);

  // Värdena OCH deras antal härleds i samma pass ur samma rader, så listan och
  // siffran omöjligt kan säga olika saker. Siffran beskriver hur stor bunten är
  // i datat — den ändras alltså inte av vad som just nu är ikryssat, vilket är
  // poängen: den svarar på "hur mycket får jag om jag väljer den här?".
  // Övriga kolumner — "alla produkter med storlek 250 ml" är lika mycket en
  // katalog som "alla i kategorin Bedroom". Kategori var bara det första som
  // fick en roll, inte det enda som är värt att skära sortimentet på.
  //
  // Tröskeln finns för att ett filter över 200 unika fritextvärden är brus,
  // inte ett val. Kolumner över taket VISAS ändå, dämpade och med förklaring —
  // att tyst utelämna dem hade sett ut som att appen saknade dem.
  const MAX_FILTER_VALUES = 30;
  const catColumnIds = new Set(catColumns.map(({ header }) => header.id));
  const extraColumns = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header, index }) => (
      !catColumnIds.has(header.id)
      && index !== nameColumnIndex
      && !isCollectionRole(header.role)
      && header.type !== 'image'
      && header.type !== 'image-library'
    ))
    .map(({ header, index }) => {
      const counts = new Map();
      for (const r of rows) {
        const v = String(r.cells[index] ?? '').trim();
        if (v) counts.set(v, (counts.get(v) || 0) + 1);
      }
      return { header, index, counts, tooMany: counts.size > MAX_FILTER_VALUES };
    })
    // En kolumn där alla rader har samma värde (eller inget) går inte att
    // filtrera på — den skulle bara vara en rad som inte gör något.
    .filter(({ counts }) => counts.size >= 2)
    // …och en kolumn där VARJE värde är unikt (SKU, artikelnummer) är en
    // identitet, inte en dimension: den skulle lista lika många rader som det
    // finns produkter, alla med (1). Exakt Calles skäl att hoppa över All
    // Products. Kräver några rader innan slutsatsen dras — med tre produkter
    // i tre färger är unikhet en tillfällighet, inte ett mönster.
    .filter(({ counts }) => !(rows.length >= 5 && counts.size === rows.length));

  const visibleExtra = colSearch.trim()
    ? extraColumns.filter(({ header }) => header.name.toLowerCase().includes(colSearch.trim().toLowerCase()))
    : extraColumns;
  const activeExtraCount = extraColumns
    .filter(({ header, counts }) => {
      const sel = categoryFilters[header.id];
      return Array.isArray(sel) && sel.length < counts.size;
    }).length;

  const catData = catColumns.map(({ header, index }) => {
    const counts = new Map();
    for (const r of rows) {
      const v = r.cells[index];
      if (v) counts.set(v, (counts.get(v) || 0) + 1);
    }
    const uniqueValues = [...counts.keys()].sort();
    const selected = categoryFilters[header.id] ?? uniqueValues;
    return { header, index, uniqueValues, selected, counts };
  });

  // Dropdown label derives from the category level (Main / Sub / Level N — the
  // one unified vocabulary), falling back to the column name for untagged /
  // legacy catalogs.

  // Collection filter (Multi-Collection Fas 1). Mirrors the category dropdown:
  // `collectionFilter ?? all` so an untouched filter shows every collection
  // checked. Only rendered when a Collection column has been tagged.
  const collectionColIndex = headers.findIndex((h) => isCollectionRole(h.role));
  const collectionCounts = useMemo(() => {
    const m = new Map();
    if (collectionColIndex < 0) return m;
    for (const r of rows) {
      for (const name of parseCollections(r.cells[collectionColIndex])) {
        m.set(name, (m.get(name) || 0) + 1);
      }
    }
    return m;
  }, [rows, collectionColIndex]);

  const hasCollections = collectionValues.length > 0;
  const collectionSelected = collectionFilter ?? collectionValues;
  const collectionSelectedSet = new Set(collectionSelected);
  // Samlingar är komma-separerade i EN cell (en produkt kan höra till flera),
  // så antalet räknas per parsat namn — inte per rad. Utan detta hade
  // samlingsraderna varit de enda utan siffra, och en lista där bara vissa
  // rader har siffror läser som att de andra saknar innehåll.
  const collectionItems = collectionValues.map((v) => ({
    id: v, label: v, count: collectionCounts.get(v) ?? 0,
  }));

  if (catColumns.length === 0 && productItems.length === 0 && !hasCollections) {
    return null;
  }

  // One "Products" section wraps all three filter paths (sub-category,
  // main-category, individual products). Was three separate top-level
  // collapsibles before — but each section only contained a single
  // dropdown, so opening it required two clicks for the same choice.
  return (
    <div className="flex flex-col gap-1">
      {/* Kort custom-save-points-to-catalog: ett filter "kolumnen har ett värde" (Custom-linjen)
          syns här, med vad det gör och hur många det släpper igenom, och tas bort med ett klick. */}
      {presentFilter.map((id) => {
        const header = headers.find((h) => h.id === id);
        if (!header) return null;
        const index = headers.indexOf(header);
        const n = rows.filter((r) => String(r.cells[index] ?? '').trim() !== '').length;
        const label = isCustomRole(header.role) ? t('filterPresentCustom', n) : t('filterPresent', header.name, n);
        return (
          <div key={id} className="flex flex-col items-start gap-1 mb-2 px-2 py-1.5 rounded border border-[var(--line)] text-[12px]" data-present-filter={id}>
            <span>{label}</span>
            <button type="button" className="underline shrink-0" onClick={() => onPresentFilterRemove?.(id)} data-present-filter-remove>{t('filterPresentRemove')}</button>
          </div>
        );
      })}
      {hasCollections && (
        <FilterDropdown
          label={t('filterCollections')}
          items={collectionItems}
          selected={collectionSelectedSet}
          onToggle={(ids, add) => {
            if (add) {
              onCollectionToggle([...new Set([...collectionSelected, ...ids])]);
            } else {
              onCollectionToggle(collectionSelected.filter((v) => !ids.includes(v)));
            }
          }}
        />
      )}

      {catData.map(({ header, uniqueValues, selected, counts }) => {
        const selectedSet = new Set(selected);
        const items = uniqueValues.map((v) => ({ id: v, label: v, count: counts.get(v) }));
        return (
          <FilterDropdown
            key={header.id}
            label={catLabel(t, header)}
            items={items}
            selected={selectedSet}
            onToggle={(ids, add) => {
              if (add) {
                onCategoryToggle(header.id, [...new Set([...selected, ...ids])]);
              } else {
                onCategoryToggle(header.id, selected.filter((v) => !ids.includes(v)));
              }
            }}
          />
        );
      })}

      {/* Kolumner — samma radspråk som Main/Sub, men en nivå ner: en förälder
          som söker fram VILKEN kolumn man vill filtrera på, så de vanliga två
          inte drunknar i allt annat. Antalet aktiva filter står på raden även
          när den är stängd: ett filter man inte ser är en tyst fälla där
          katalogen är beskuren utan synlig orsak. */}
      {extraColumns.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setColsOpen(!colsOpen)}
            aria-expanded={colsOpen}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = colsOpen ? 'var(--bg-3)' : 'transparent'; }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%',
              textAlign: 'left', padding: '8px 10px', fontSize: 12, border: 0, cursor: 'pointer',
              background: colsOpen ? 'var(--bg-3)' : 'transparent', color: colsOpen ? 'var(--fg)' : 'var(--fg-2)',
            }}
          >
            <span className="truncate">{t('filterColumns')}</span>
            <span style={{ color: activeExtraCount > 0 ? 'var(--accent)' : 'var(--fg-3)', fontWeight: activeExtraCount > 0 ? 600 : 400, whiteSpace: 'nowrap' }}>
              {activeExtraCount > 0 ? t('tbFiltersActive', String(activeExtraCount)) : t('tbAllN', String(extraColumns.length))} {colsOpen ? '⌄' : '›'}
            </span>
          </button>

          {colsOpen && (
            <div className="mx-1 mb-1">
              <input
                type="text"
                value={colSearch}
                onChange={(e) => setColSearch(e.target.value)}
                placeholder={t('filterColumnsSearch')}
                className="pl-mono w-full"
                style={{ ...FIELD, padding: '5px 8px', marginBottom: 4 }}
              />
              {visibleExtra.map(({ header, counts, tooMany }) => {
                if (tooMany) {
                  return (
                    <div key={header.id} className="px-3 py-2" style={{ opacity: 0.5 }}>
                      <div className="text-[13px] truncate" style={{ color: 'var(--fg-3)' }}>{header.name}</div>
                      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>
                        {t('filterTooManyValues', counts.size)}
                      </div>
                    </div>
                  );
                }
                const values = [...counts.keys()].sort();
                const selected = categoryFilters[header.id] ?? values;
                return (
                  <FilterDropdown
                    key={header.id}
                    label={header.name}
                    items={values.map((v) => ({ id: v, label: v, count: counts.get(v) }))}
                    selected={new Set(selected)}
                    onToggle={(ids, add) => {
                      if (add) {
                        onCategoryToggle(header.id, [...new Set([...selected, ...ids])]);
                      } else {
                        onCategoryToggle(header.id, selected.filter((v) => !ids.includes(v)));
                      }
                    }}
                  />
                );
              })}
              {visibleExtra.length === 0 && (
                <p className="pl-mono py-2 text-center" style={{ fontSize: 10, color: 'var(--fg-4)' }}>
                  {t('filterNoColumnMatches')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <FilterDropdown
        label={t('tbPickProducts')}
        items={productItems}
        selected={includedProductIds}
        showSearch
        onToggle={(ids, add) => {
          const next = new Set(excludedProductIds);
          ids.forEach((id) => {
            if (add) {
              next.delete(id);
            } else {
              next.add(id);
            }
          });
          onExcludedProductsChange(next);
        }}
      />
    </div>
  );
}
