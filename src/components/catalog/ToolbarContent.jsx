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
import { trackActivation } from '../../lib/activation';
import {
  hasActiveImageLibrary,
  resolveImageRoleColumns,
  resolveImageRoleColumnPositions,
} from '../../lib/imageRoleColumns';

// Katalogens URVAL i toppraden — Products · 24 of 60 och Product info · 6.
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

const POPOVER = {
  position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 60,
  width: 380, maxHeight: 'calc(100vh - 140px)', overflowY: 'auto',
  background: 'var(--bg-2)', border: '1px solid var(--rule)',
  boxShadow: '0 12px 28px rgba(0,0,0,0.4)', padding: 12, color: 'var(--fg)',
};

function ToolbarPopoverButton({ id, open, onToggle, label, count, title, tour, icon, children }) {
  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={onToggle}
        title={title}
        data-tour={tour}
        data-content-popover-trigger={id}
        data-open={open ? 'true' : 'false'}
        aria-expanded={open}
        className="pl-iconbtn"
        style={{
          display: 'flex', alignItems: 'center', gap: 6, width: 'auto', height: TOOLBAR_CONTROL_H,
          padding: '0 10px', background: open ? 'var(--bg-3)' : 'transparent', border: 0, borderRadius: 0,
          color: 'var(--fg)', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap',
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--fg-3)', flexShrink: 0 }}>
          <path d={icon} />
        </svg>
        <span>{label}</span>
        {count != null && <span data-content-popover-count={id} style={{ color: 'var(--fg-3)' }}>· {count}</span>}
        <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="pl-panel-dark" data-content-popover={id} style={POPOVER}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function ToolbarContent({
  headers,
  rows,
  includedCount,
  selectedColumns,
  onColumnsChange,
  categoryFilters,
  onCategoryToggle,
  collectionValues,
  collectionFilter,
  onCollectionToggle,
  reveal,
  groupBy = null,
  onGroupByChange,
  categoryColumns = [],
  documentStyles,
  onDocumentStyleChange,
  filteredByCategory,
  excludedProductIds,
  onExcludedProductsChange,
  presentFilter = [],
  onPresentFilterRemove,
  nameColumnIndex,
  productImageType,
  categoryImageType,
  onProductImageTypeChange,
  onCategoryImageTypeChange,
  availableRoles = [],
}) {
  const t = useT();
  const [open, setOpen] = useState(null); // null | 'products' | 'info'
  const ref = useRef(null);

  useEffect(() => {
    function onOpen(e) {
      const which = e.detail === 'info' ? 'info' : 'products';
      setOpen(which);
    }
    window.addEventListener('produlog:content-popover', onOpen);
    return () => window.removeEventListener('produlog:content-popover', onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(null); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  function toggle(which) {
    setOpen((cur) => {
      const next = cur === which ? null : which;
      if (next) trackActivation('content_popover_opened', { which: next });
      return next;
    });
  }

  const hasActiveImages = hasActiveImageLibrary(productImageType, categoryImageType);
  const imageRoleColumns = resolveImageRoleColumns(documentStyles, hasActiveImages);
  const imageRoleColumnPositions = resolveImageRoleColumnPositions(documentStyles, imageRoleColumns);

  return (
    <div ref={ref} style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }} data-toolbar-content>
      <ToolbarPopoverButton
        id="products"
        open={open === 'products'}
        onToggle={() => toggle('products')}
        label={t('editorSecProducts')}
        count={t('tbProductsCount', includedCount, rows.length)}
        title={t('tbProductsTitle')}
        tour="catalog-products"
        icon="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"
      >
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
      </ToolbarPopoverButton>
      <ToolbarPopoverButton
        id="info"
        open={open === 'info'}
        onToggle={() => toggle('info')}
        label={t('editorSecInfo')}
        count={selectedColumns.length}
        title={t('tbInfoTitle')}
        tour="group-by"
        icon="M9 4v16M15 4v16M3 8h18M3 16h18"
      >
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
          groupBy={groupBy}
          onGroupByChange={onGroupByChange}
          categoryColumns={categoryColumns}
        />
      </ToolbarPopoverButton>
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
  function dropdownLabel(header) {
    return categoryRoleLabel(t, header.role) || header.name;
  }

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
            label={dropdownLabel(header)}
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
            onClick={() => setColsOpen(!colsOpen)}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-left"
            style={{ background: 'transparent' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <svg
                className={`w-3 h-3 shrink-0 transition-transform ${colsOpen ? 'rotate-90' : ''}`}
                fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
                style={{ color: 'var(--fg-3)' }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
              </svg>
              <span className="text-[13px] font-medium truncate" style={{ color: 'var(--fg-2)' }}>
                {t('filterColumns')}
              </span>
            </div>
            {activeExtraCount > 0 && (
              <span className="pl-mono shrink-0" style={{
                fontSize: 9, padding: '2px 6px', borderRadius: 4,
                background: 'var(--accent-tint)', color: 'var(--accent)',
              }}>
                {activeExtraCount}
              </span>
            )}
          </button>

          {colsOpen && (
            <div className="ml-5">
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
        label="All Products"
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
