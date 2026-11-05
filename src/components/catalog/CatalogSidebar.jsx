import { useState, useEffect, useMemo, useCallback, useImperativeHandle, forwardRef } from 'react';
import ColumnFilter from './ColumnFilter';
import { FilterDropdown } from './FilterDropdown';
import { FIELD } from './panelControls';
import { PANEL_TITLE_STYLE } from './PanelEdge';
import SizeControls from './SizeControls';
import DocumentStylePanel from './DocumentStylePanel';
import CollapsibleSection from './CollapsibleSection';
import MasterElementsPanel from './MasterElementsPanel';
import BrandKit from './BrandKit';
import PaletteLibrary from './PaletteLibrary';
import CatalogAssetsPanel from './CatalogAssetsPanel';
import TemplatePickerPanel from './TemplatePickerPanel';
import LayoutModeToggle from './LayoutModeToggle';
import BrandColorsPanel from './BrandColorsPanel';
import BrandLogoPanel from './BrandLogoPanel';
import DesignInspector from './DesignInspector';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';
import { isCollectionRole, parseCollections } from '../../lib/collectionColumns';
import { categoryColumnsOf } from '../../lib/categoryColumns';
import {
  hasActiveImageLibrary,
  resolveImageRoleColumns,
  resolveImageRoleColumnPositions,
} from '../../lib/imageRoleColumns';

// Direction B 6-tab rail. Existing panels are re-bucketed (not rewritten);
// focusStyleSection's tab targets are kept in sync below.
const TABS = [
  { id: 'content', labelKey: 'editorSideContent', icon: 'M4 6h16M4 12h16M4 18h16' },
  { id: 'design', labelKey: 'editorSideDesign', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
  { id: 'assets', labelKey: 'editorSideAssets', icon: 'M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z' },
];

export default forwardRef(function CatalogSidebar({
  headers,
  rows,
  selectedColumns,
  onColumnsChange,
  categoryFilters,
  onCategoryToggle,
  collectionValues,
  collectionFilter,
  onCollectionToggle,
  size,
  onSizeChange,
  width,
  onDragHandle,
  edge,
  reveal,
  groupBy = null,
  onGroupByChange,
  categoryColumns = [],
  onEditPage,
  documentStyles,
  onDocumentStyleChange,
  onApplyTemplate,
  onApplyFull,
  onOpenSaveTemplate,
  filteredByCategory,
  excludedProductIds,
  onExcludedProductsChange,
  nameColumnIndex,
  productImageType,
  categoryImageType,
  onProductImageTypeChange,
  onCategoryImageTypeChange,
  // P1a images-as-roles-pipeline: surface library roles as catalog columns.
  // availableRoles is the union of role tags present in selected product
  // folders, computed in CatalogPage via useImageLookup.
  availableRoles = [],
  onPlaceAssetOnPage,
  onSetAssetAsBackground,
}, ref) {
  // P1a images-as-roles-pipeline: derive role-column state from documentStyles,
  // honouring the legacy singular fields for BC. See src/lib/imageRoleColumns.js.
  const hasActiveImages = hasActiveImageLibrary(productImageType, categoryImageType);
  const imageRoleColumns = resolveImageRoleColumns(documentStyles, hasActiveImages);
  const imageRoleColumnPositions = resolveImageRoleColumnPositions(documentStyles, imageRoleColumns);
  // Which accordion sections are open — a SET, not one id. Single-open gjorde
  // att INNEHÅLL (vilka fält som är ibockade) och DESIGN (Tabell/Visual) aldrig
  // syntes samtidigt; Calle 2026-08-25: "jobbigt att flippa Tabell vs Visual
  // och sedan inte direkt kunna ändra vilken info som är iklickad, eller bara
  // se detta". Nu stänger en sektion bara sig själv. focusStyleSection och
  // produlog:sidebar-tab ÖPPNAR sin sektion utan att stänga andra.
  const [openTabs, setOpenTabs] = useState(() => new Set(['content']));

  // Reveal från canvasen: öppna Innehåll, stäng aldrig något. Se
  // src/lib/selectionToMenu.js för varför markeringen bara ÖPPNAR.
  useEffect(() => {
    if (!reveal?.nonce) return;
    setOpenTabs((prev) => (prev.has('content') ? prev : new Set([...prev, 'content'])));
  }, [reveal?.nonce]);
  const isTabOpen = (id) => openTabs.has(id);
  const openTab = (id) => setOpenTabs((cur) => (cur.has(id) ? cur : new Set([...cur, id])));
  const [showInspector, setShowInspector] = useState(false);
  const t = useT();

  // The guided helper opens a given section before its spotlight can find a
  // control that only renders while that section is expanded.
  useEffect(() => {
    function onTab(e) {
      if (!e.detail) return;
      setOpenTabs((cur) => (cur.has(e.detail) ? cur : new Set([...cur, e.detail])));
    }
    window.addEventListener('produlog:sidebar-tab', onTab);
    return () => window.removeEventListener('produlog:sidebar-tab', onTab);
  }, []);

  // Toggle a section: only itself — the others stay as they are.
  function handleTabClick(id) {
    setOpenTabs((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // Accordion section header — same icon + caps label + dark-chrome styling as
  // the former tab rail, now a full-width expandable row.
  function renderSectionHeader(id) {
    const tab = TABS.find((x) => x.id === id);
    const open = isTabOpen(id);
    return (
      <button
        onClick={() => handleTabClick(id)}
        className="pl-tt"
        // Testets fäste på sidomenyns sektioner. Etiketten är copy och finns i
        // två språk; att sikta på texten gjorde smoke röd 2026-08-27.
        data-sidebar-section={id}
        data-sidebar-open={open ? 'true' : 'false'}
        data-tt={open ? `${t(tab.labelKey)} · ${t('editorClickCollapse')}` : t(tab.labelKey)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          height: 46, padding: '0 14px', cursor: 'pointer', flexShrink: 0,
          color: open ? 'var(--accent)' : 'var(--fg-2)',
          background: open ? 'var(--accent-tint)' : 'transparent',
          borderBottom: '1px solid var(--rule)',
          borderLeft: '2px solid ' + (open ? 'var(--accent)' : 'transparent'),
          transition: 'all 0.15s',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <path d={tab.icon} />
        </svg>
        <span className="pl-mono pl-caps" style={{ fontSize: 10, flex: 1, textAlign: 'left', letterSpacing: '0.08em' }}>{t(tab.labelKey)}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none', opacity: 0.6 }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
    );
  }

  const focusStyleSection = useCallback((target) => {
    // Page-type targets (the special/template pages) are now edited via the
    // Inspector — the PAGES on/off cards moved into the SIDOR rail. Opening the
    // page for editing is the equivalent of the old "scroll to its card".
    const pageEditTargets = {
      'page-front': 'page_front',
      'page-toc': 'page_toc',
      'page-brand': 'page_brand',
      'page-season': 'page_season',
      'page-back': 'page_back',
    };

    if (pageEditTargets[target]) {
      onEditPage?.(pageEditTargets[target]);
      return;
    }

    openTab('design');
    requestAnimationFrame(() => {
      setTimeout(() => {
        const targetMap = {
          header: 'style-section-document-defaults',
          body: 'style-section-document-defaults',
          image: 'style-section-images',
          group: 'style-section-group',
          'header-bg': 'style-section-colors',
          margin: 'style-section-page',
          border: 'style-section-colors',
          'page-header': 'style-section-page-elements',
          'page-footer': 'style-section-page-elements',
          'page-number': 'style-section-page-elements',
        };
        const sectionId = targetMap[target] || 'style-section-colors';
        const el = document.getElementById(sectionId);

        // Open any ancestor CollapsibleSections that are closed
        let ancestor = el;
        while (ancestor) {
          if (ancestor.dataset?.collapsible === 'closed') {
            const btn = ancestor.querySelector('button');
            if (btn) btn.click();
          }
          ancestor = ancestor.parentElement;
        }

        setTimeout(() => {
          // If this is a StyleGroup (inside Typography & Colors), expand it.
          // Skip if the element is a CollapsibleSection itself — the ancestor
          // loop above already opened it, and clicking the button again would
          // toggle it closed.
          if (el && el.dataset.collapsible === undefined) {
            const content = el.querySelector('.pb-3');
            if (!content) {
              const btn = el.querySelector('button');
              if (btn) btn.click();
            }
          }
          setTimeout(() => {
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('style-highlight');
              setTimeout(() => el.classList.remove('style-highlight'), 2000);
            }
          }, 100);
        }, 150);
      }, 100);
    });
  }, [onEditPage]);

  useImperativeHandle(ref, () => ({ focusStyleSection }), [focusStyleSection]);

  // Image-library columns are now first-class column selections — their
  // cell value (typically a URL) becomes the product's hero image when
  // checked. Show them alongside text columns in the picker.
  const displayHeaders = headers;

  // Hopfälld vänstermeny = bara kanten, precis som Inspektorn. Panelen renderas
  // inte alls: en 0-bredds-aside med overflow hade fortfarande fångat pekaren
  // och lagt ett osynligt band över canvasens vänsterkant.
  if (edge && edge.open === false) {
    return (
      <div className="pl-root shrink-0 relative" style={{ width: 6, background: 'var(--bg)', borderRight: '1px solid var(--rule)' }}>
        {edge.node}
      </div>
    );
  }

  return (
    <aside
      className="pl-root shrink-0 flex flex-col relative"
      style={{ width, background: 'var(--bg)', borderRight: '1px solid var(--rule)', color: 'var(--fg)' }}
    >
      {/* Accordion of expandable sections (single-open). Each header keeps the
          former tab rail's icon + caps label + dark-chrome styling; expanding
          one shows the exact same content the tab did. The SIDOR page rail is a
          separate panel to the left now. */}
      {/* Panelens identitet, i exakt PAGES-rubrikens stil och höjd (PageRail).
          Calle 2026-08-27: tre paneler, tre svar. Den här äger KATALOGEN — vad
          som är med (Content), hur den ser ut som helhet (Design), bilderna
          (Assets). Grupp 1 och 2 av användarna ska aldrig behöva lämna den;
          Inspektorn till höger är för den som markerar en detalj. Axeln är
          katalog ↔ markering, INTE global ↔ detalj: Inspektorns "All" är också
          global. Därför heter den inte "Global". */}
      <div className="pl-mono pl-caps shrink-0" data-panel-title="catalog" style={PANEL_TITLE_STYLE}>
        {t('hdrCatalogPanel')}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto sidebar-scroll flex flex-col">
        {renderSectionHeader('content')}
        {isTabOpen('content') && (
          <div className="pl-panel-dark p-5 flex flex-col gap-5">
            {/* Products first: you pick WHICH products belong in the catalog
                before deciding WHAT info to show about them. Filters flattened:
                each category column gets its own CollapsibleSection. Group by
                lives under Layout in the Design tab now — grouping is a
                presentation decision, not a row-inclusion one. */}
            <ConsolidatedFilters
              reveal={reveal}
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
            />

            <CollapsibleSection openNonce={reveal?.target?.columnIndex != null ? reveal.nonce : 0} title={t('editorSecInfo')} icon="M9 4v16M15 4v16M3 8h18M3 16h18">
              <ColumnFilter
                highlightIndex={reveal?.target?.columnIndex ?? null}
                headers={displayHeaders}
                allHeaders={headers}
                selectedColumns={selectedColumns}
                onToggle={onColumnsChange}
                hideColumnHeaders={documentStyles?.hideColumnHeaders || false}
                onHideColumnHeadersChange={(v) => onDocumentStyleChange({ hideColumnHeaders: v })}
                tableHeaderHidden={documentStyles?.tableHeaderHidden || false}
                onTableHeaderHiddenChange={(v) => onDocumentStyleChange({ tableHeaderHidden: v })}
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
            </CollapsibleSection>
          </div>
        )}

        {renderSectionHeader('design')}
        {isTabOpen('design') && (
          <div className="pl-panel-dark p-5 flex flex-col gap-5">
            {/* Primary Table/Visual switch surfaced here too — it's a
                catalog-wide presentation decision, so it belongs with the
                main settings, not buried behind a product-page click. Same
                documentStyles.layout + shared component as the Inspector's
                LayoutPanel → the two entry points never drift. Fine-tuning
                (per row, density, swatches, hero…) stays in the Inspector. */}
            <div>
              <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('designSecLayout')}</div>
              <LayoutModeToggle
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
              <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, marginTop: 8 }}>
                {t('layoutInspectorHint')}
              </p>
            </div>

            <CollapsibleSection tour="section-template" title={t('designSecTemplate')} icon="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5">
              <TemplatePickerPanel
                documentStyles={documentStyles}
                onApply={onApplyTemplate || onDocumentStyleChange}
                onApplyFull={onApplyFull}
                onOpenSaveTemplate={onOpenSaveTemplate}
              />
              <button
                onClick={() => setShowInspector(true)}
                className="pl-btn pl-btn-line pl-mono w-full mt-2"
                style={{ justifyContent: 'flex-start', gap: 8, fontSize: 11, background: 'rgba(212,237,31,0.06)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
                </svg>
                <span>{t('inspiredBy')}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 'auto', opacity: 0.6 }}>
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </CollapsibleSection>

            {/* Brand — the brand-identity hub: logo + colors + typography +
                saved style presets. Logo and colors are workspace-level
                (useProfileStore), surfaced here so a user sets identity in one
                place; fonts moved here from Format because typeface is brand,
                not document setup. Apply/presets (BrandKit) sit at the bottom
                as consumers of the identity above. */}
            <CollapsibleSection tour="section-brand" title={t('designSecBrand')} icon="M7 21a4 4 0 0 1-4-4V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v12a4 4 0 0 1-4 4zM5 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM21 12.5L17.5 9 14 12.5l3.5 3.5L21 12.5zM17 16l-1.5-1.5">
              <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('brandLogo')}</div>
              <BrandLogoPanel />
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('colors')}</div>
                <BrandColorsPanel />
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('brandSecFonts')}</div>
                <DocumentStylePanel
                  scope="fonts"
                  documentStyles={documentStyles}
                  onDocumentStyleChange={onDocumentStyleChange}
                />
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100">
                <BrandKit
                  documentStyles={documentStyles}
                  onDocumentStyleChange={onDocumentStyleChange}
                />
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100">
                <PaletteLibrary
                  documentStyles={documentStyles}
                  onDocumentStyleChange={onDocumentStyleChange}
                />
              </div>
            </CollapsibleSection>

            {/* Layout moved to the Inspector — click a product page to set
                catalog-wide grid / lifestyle / colour-swatch / grouping. One
                home for product presentation (decision_layout_to_inspector). */}

            {/* Format — the catalog-wide document setup: page background
                (cascades to EVERY page) + paper size/orientation + page-chrome
                toggles. Base fonts moved to the Brand section (typeface is
                brand identity). The home for non-template users who want to set
                the document's frame once; product-specific styling lives in the
                Inspector on the product page (decision_layout_to_inspector).
                Keeps id="style-section-page-elements" so the canvas page-chrome
                pills still scroll here. */}
            <CollapsibleSection id="collapsible-typography" title={t('designSecFormat')} icon="M4 7V4h16v3M9 20h6M12 4v16">
              <DocumentStylePanel
                scope="page"
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
              <div id="style-section-page-elements">
                <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />
                <SizeControls size={size} onSizeChange={onSizeChange} />
                <div style={{ height: 1, background: 'var(--rule)', margin: '14px 0' }} />
                <MasterElementsPanel
                  documentStyles={documentStyles}
                  onDocumentStyleChange={onDocumentStyleChange}
                />
              </div>
            </CollapsibleSection>

            {/* Brand Kit section was here — folded into the top "Brand"
                section above so swatches + Apply button + presets all live
                together. */}
          </div>
        )}

        {renderSectionHeader('assets')}
        {isTabOpen('assets') && (
          // Single-section panel — the assets library (place on page / set as bg).
          <div className="pl-panel-dark" style={{ padding: '12px 14px' }}>
            <CatalogAssetsPanel onPlaceOnPage={onPlaceAssetOnPage} onSetAsBackground={onSetAssetAsBackground} />
          </div>
        )}
      </div>

      {/* Drag handle — resize the section menu from its right edge. */}
      {edge ? edge.node : (
        <div
          onMouseDown={onDragHandle}
          className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-indigo-400 transition-colors"
        />
      )}

      {/* Design Inspector modal */}
      {showInspector && (
        <DesignInspector
          onApply={onApplyTemplate || onDocumentStyleChange}
          onClose={() => setShowInspector(false)}
        />
      )}
    </aside>
  );
});

// Renders top-level CollapsibleSections — one per category column, plus
// one for Products. The outer "Filters" wrapper and the per-category
// "Categories" parent group were removed: Vanessa-IA wants each filter
// dimension at the same nesting level so the sidebar reads as a flat
// list of clear choices. role-tagged columns (P1c: category-1 / -2)
// get a "Main" / "Sub" badge in the section title for orientation.
function ConsolidatedFilters({
  reveal,
  headers, rows, categoryFilters, onCategoryToggle,
  collectionValues = [], collectionFilter = [], onCollectionToggle,
  filteredByCategory, nameColumnIndex, excludedProductIds, onExcludedProductsChange,
}) {
  const t = useT();
  const [colsOpen, setColsOpen] = useState(false);
  useEffect(() => { if (reveal?.nonce) setColsOpen(true); }, [reveal?.nonce]);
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
    <CollapsibleSection
      title={t('editorSecProducts')}
      icon="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
    >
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
    </CollapsibleSection>
  );
}
