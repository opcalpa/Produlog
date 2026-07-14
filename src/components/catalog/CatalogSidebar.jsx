import { useState, useEffect, useMemo, useCallback, useImperativeHandle, forwardRef } from 'react';
import ColumnFilter from './ColumnFilter';
import { FilterDropdown } from './FilterDropdown';
import SizeControls from './SizeControls';
import PageListPanel from './PageListPanel';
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
import {
  hasActiveImageLibrary,
  resolveImageRoleColumns,
  resolveImageRoleColumnPositions,
} from '../../lib/imageRoleColumns';

// Direction B 6-tab rail. Existing panels are re-bucketed (not rewritten);
// focusStyleSection's tab targets are kept in sync below.
const TABS = [
  { id: 'pages', label: 'Pages', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z' },
  { id: 'content', label: 'Content', icon: 'M4 6h16M4 12h16M4 18h16' },
  { id: 'design', label: 'Design', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
  { id: 'assets', label: 'Assets', icon: 'M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z' },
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
  onEditPage,
  tocCategories,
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
  onScrollToPage,
  onPlaceAssetOnPage,
  onSetAssetAsBackground,
}, ref) {
  // P1a images-as-roles-pipeline: derive role-column state from documentStyles,
  // honouring the legacy singular fields for BC. See src/lib/imageRoleColumns.js.
  const hasActiveImages = hasActiveImageLibrary(productImageType, categoryImageType);
  const imageRoleColumns = resolveImageRoleColumns(documentStyles, hasActiveImages);
  const imageRoleColumnPositions = resolveImageRoleColumnPositions(documentStyles, imageRoleColumns);
  const [activeTab, setActiveTab] = useState('pages');
  const [showInspector, setShowInspector] = useState(false);
  // Child-panel collapse: rail icons stay visible, the content panel hides.
  // Clicking the already-active rail icon toggles this. Clicking a different
  // icon while collapsed expands and switches sections.
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const t = useT();

  // The guided helper switches the sidebar to a given tab before its
  // spotlight can find a section that only renders under that tab.
  useEffect(() => {
    function onTab(e) {
      if (!e.detail) return;
      setPanelCollapsed(false);
      setActiveTab(e.detail);
    }
    window.addEventListener('produlog:sidebar-tab', onTab);
    return () => window.removeEventListener('produlog:sidebar-tab', onTab);
  }, []);

  function handleTabClick(id) {
    if (activeTab === id) {
      setPanelCollapsed((c) => !c);
    } else {
      setPanelCollapsed(false);
      setActiveTab(id);
    }
  }

  const focusStyleSection = useCallback((target) => {
    // Page-type targets live in the Content tab (Pages section),
    // all other targets live in the Design tab.
    const pageCardTargets = {
      'page-front': 'page-card-front',
      'page-toc': 'page-card-toc',
      'page-brand': 'page-card-brand',
      'page-season': 'page-card-season',
      'page-back': 'page-card-back',
    };

    if (pageCardTargets[target]) {
      setActiveTab('pages');
      requestAnimationFrame(() => {
        setTimeout(() => {
          const el = document.getElementById(pageCardTargets[target]);
          if (el) {
            // Expand the card if collapsed (click its collapse button)
            const collapseBtn = el.querySelector('button');
            const chevron = el.querySelector('svg');
            if (chevron?.classList?.contains('-rotate-90') && collapseBtn) {
              collapseBtn.click();
            }
            setTimeout(() => {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('style-highlight');
              setTimeout(() => el.classList.remove('style-highlight'), 2000);
            }, 100);
          }
        }, 100);
      });
      return;
    }

    setActiveTab('design');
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
  }, []);

  useImperativeHandle(ref, () => ({ focusStyleSection }), [focusStyleSection]);

  // Image-library columns are now first-class column selections — their
  // cell value (typically a URL) becomes the product's hero image when
  // checked. Show them alongside text columns in the picker.
  const displayHeaders = headers;

  return (
    <aside
      className="shrink-0 flex relative"
      style={{ width: panelCollapsed ? 48 : width, background: 'var(--bg)', borderRight: '1px solid var(--rule)' }}
    >
      {/* Tab rail — Direction B dark chrome (48px icon column) */}
      <div
        className="pl-root"
        style={{ width: 48, flexShrink: 0, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)' }}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id && !panelCollapsed;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className="pl-tt"
              data-tt={active ? `${tab.label} · click to collapse` : tab.label}
              style={{
                height: 56,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                color: active ? 'var(--accent)' : 'var(--fg-3)',
                background: active ? 'var(--accent-tint)' : 'transparent',
                borderRight: '2px solid ' + (active ? 'var(--accent)' : 'transparent'),
                transition: 'all 0.15s',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={tab.icon} />
              </svg>
              <span className="pl-mono pl-caps" style={{ fontSize: 8 }}>{tab.label}</span>
            </button>
          );
        })}
        <div style={{ flex: 1 }} />
        <button
          onClick={() => setPanelCollapsed((c) => !c)}
          className="pl-tt"
          data-tt={panelCollapsed ? 'Expand panel' : 'Collapse panel'}
          style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-4)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {panelCollapsed
              ? <polyline points="9 18 15 12 9 6" />
              : <polyline points="15 18 9 12 15 6" />}
          </svg>
        </button>
      </div>

      {/* Tab content — light Tailwind panels dark-skinned via .pl-panel-dark */}
      {!panelCollapsed && (
      <div className="pl-panel-dark flex-1 min-w-0 overflow-y-auto sidebar-scroll p-5 flex flex-col gap-5">
        {activeTab === 'pages' && (
          // Rendered directly (no "Pages" CollapsibleSection wrapper) — the rail
          // icon "PAGES" already labels the tab, so an internal "Pages" header
          // with a collapse caret is redundant. The page cards collapse
          // individually. Same reasoning as the Assets tab below.
          <div style={{ padding: '12px 14px' }}>
            <PageListPanel onEditPage={onEditPage} tocCategories={tocCategories} onScrollToPage={onScrollToPage} />
          </div>
        )}

        {activeTab === 'design' && (
          <>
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
          </>
        )}

        {activeTab === 'content' && (
          <>
            {/* Products first: you pick WHICH products belong in the catalog
                before deciding WHAT info to show about them. Filters flattened:
                each category column gets its own CollapsibleSection. Group by
                lives under Layout in the Design tab now — grouping is a
                presentation decision, not a row-inclusion one. */}
            <ConsolidatedFilters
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

            <CollapsibleSection title="Info" icon="M9 4v16M15 4v16M3 8h18M3 16h18">
              <ColumnFilter
                headers={displayHeaders}
                allHeaders={headers}
                selectedColumns={selectedColumns}
                onToggle={onColumnsChange}
                hideColumnHeaders={documentStyles?.hideColumnHeaders || false}
                onHideColumnHeadersChange={(v) => onDocumentStyleChange({ hideColumnHeaders: v })}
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
              />
            </CollapsibleSection>
          </>
        )}

        {activeTab === 'assets' && (
          // Single-section tab — render the panel directly without a
          // CollapsibleSection wrapper. The rail icon "ASSETS" already
          // labels what's inside, so an internal "Catalog Assets" title
          // with a collapse caret is pure noise when there's nothing else
          // to collapse against. Re-wrap if/when this tab grows additional
          // sections (Brand Kit, Recent uploads, etc.).
          <div style={{ padding: '12px 14px' }}>
            <CatalogAssetsPanel onPlaceOnPage={onPlaceAssetOnPage} onSetAsBackground={onSetAssetAsBackground} />
          </div>
        )}
      </div>
      )}

      {/* Drag handle — hidden when child panel is collapsed (nothing to resize). */}
      {!panelCollapsed && (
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
  headers, rows, categoryFilters, onCategoryToggle,
  collectionValues = [], collectionFilter = [], onCollectionToggle,
  filteredByCategory, nameColumnIndex, excludedProductIds, onExcludedProductsChange,
}) {
  const t = useT();
  const catColumns = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) => /category|kategori/i.test(header.name));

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

  const catData = catColumns.map(({ header, index }) => {
    const uniqueValues = [...new Set(rows.map((r) => r.cells[index]).filter(Boolean))].sort();
    const selected = categoryFilters[header.id] ?? uniqueValues;
    return { header, index, uniqueValues, selected };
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
  const hasCollections = collectionValues.length > 0;
  const collectionSelected = collectionFilter ?? collectionValues;
  const collectionSelectedSet = new Set(collectionSelected);
  const collectionItems = collectionValues.map((v) => ({ id: v, label: v }));

  if (catColumns.length === 0 && productItems.length === 0 && !hasCollections) {
    return null;
  }

  // One "Products" section wraps all three filter paths (sub-category,
  // main-category, individual products). Was three separate top-level
  // collapsibles before — but each section only contained a single
  // dropdown, so opening it required two clicks for the same choice.
  return (
    <CollapsibleSection
      title="Products"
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

      {catData.map(({ header, uniqueValues, selected }) => {
        const selectedSet = new Set(selected);
        const items = uniqueValues.map((v) => ({ id: v, label: v }));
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
