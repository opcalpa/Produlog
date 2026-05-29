import { useState, useMemo, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import ColumnFilter from './ColumnFilter';
import { FilterDropdown } from './FilterDropdown';
import SizeControls from './SizeControls';
import PageListPanel from './PageListPanel';
import DocumentStylePanel from './DocumentStylePanel';
import LayoutPanel from './LayoutPanel';
import CollapsibleSection from './CollapsibleSection';
import MasterElementsPanel from './MasterElementsPanel';
import BrandKit from './BrandKit';
import CatalogAssetsPanel from './CatalogAssetsPanel';
import TemplatePickerPanel from './TemplatePickerPanel';
import BrandColorsPanel from './BrandColorsPanel';
import DesignInspector from './DesignInspector';
import { useT } from '../../i18n/useI18n';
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
  size,
  onSizeChange,
  onPrint,
  width,
  onDragHandle,
  groupBy,
  onGroupByChange,
  categoryColumns,
  onEditPage,
  tocCategories,
  documentStyles,
  onDocumentStyleChange,
  onApplyTemplate,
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
          header: 'style-section-typography',
          body: 'style-section-typography',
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
          <CollapsibleSection defaultOpen title="Pages" icon="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z">
            <PageListPanel onEditPage={onEditPage} tocCategories={tocCategories} onScrollToPage={onScrollToPage} />
          </CollapsibleSection>
        )}

        {activeTab === 'design' && (
          <>
            <CollapsibleSection title="Templates" icon="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5">
              <TemplatePickerPanel
                documentStyles={documentStyles}
                onApply={onApplyTemplate || onDocumentStyleChange}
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

            {/* Brand — single section combining brand-color editing
                (BrandColorsPanel) + Apply-to-catalog + saved style presets
                (BrandKit). Previously these lived as two separate sections
                with 4 unrelated sections (Layout/Page Size/Typography/Page
                Elements) wedged BETWEEN them, and both showed the same 4
                swatches — confusing. Merged into one collapsible: swatches
                up top (source of truth), Apply button + presets below
                (consumers of those colors). */}
            <CollapsibleSection title="Brand" icon="M7 21a4 4 0 0 1-4-4V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v12a4 4 0 0 1-4 4zM5 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM21 12.5L17.5 9 14 12.5l3.5 3.5L21 12.5zM17 16l-1.5-1.5">
              <BrandColorsPanel />
              <div className="mt-3 pt-3 border-t border-gray-100">
                <BrandKit
                  documentStyles={documentStyles}
                  onDocumentStyleChange={onDocumentStyleChange}
                />
              </div>
            </CollapsibleSection>

            {/* Layout — how product cards render (Table / Visual).
                Conceptually paired with Templates above: both are macro
                presentation decisions. Lived as a dedicated top-level
                tab with one weak panel before — same consolidation
                pattern as BRAND → DESIGN. */}
            <CollapsibleSection title="Layout" icon="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z">
              <LayoutPanel
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
            </CollapsibleSection>

            <CollapsibleSection title="Page Size" icon="M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5z">
              <SizeControls size={size} onSizeChange={onSizeChange} />
            </CollapsibleSection>

            <CollapsibleSection id="collapsible-typography" title="Typography & Colors" icon="M4 7V4h16v3M9 20h6M12 4v16">
              <DocumentStylePanel
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
            </CollapsibleSection>

            <CollapsibleSection id="style-section-page-elements" title="Page Elements" icon="M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zM14 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5zM4 15a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4z">
              <MasterElementsPanel
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
            </CollapsibleSection>

            {/* Brand Kit section was here — folded into the top "Brand"
                section above so swatches + Apply button + presets all live
                together. */}
          </>
        )}

        {activeTab === 'content' && (
          <>
            <CollapsibleSection title="Columns" icon="M9 4v16M15 4v16M3 8h18M3 16h18">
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

            <CollapsibleSection title="Filters" icon="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2.586a1 1 0 0 1-.293.707l-6.414 6.414a1 1 0 0 0-.293.707V17l-4 4v-6.586a1 1 0 0 0-.293-.707L3.293 7.293A1 1 0 0 1 3 6.586V4z">
              <ConsolidatedFilters
                headers={headers}
                rows={rows}
                categoryFilters={categoryFilters}
                onCategoryToggle={onCategoryToggle}
                categoryColumns={categoryColumns}
                groupBy={groupBy}
                onGroupByChange={onGroupByChange}
                filteredByCategory={filteredByCategory}
                nameColumnIndex={nameColumnIndex}
                excludedProductIds={excludedProductIds}
                onExcludedProductsChange={onExcludedProductsChange}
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

// Local collapsible parent for grouping per-column category filters under
// a single "Categories" row. Visually matches FilterDropdown's collapsed
// state (chevron + label + summary chip) so the filter list reads as one
// homogenous list of toggle-rows. Children render nested with a small
// indent so the hierarchy is unambiguous.
function CategoryGroup({ summary, allSelected, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50/80 transition-colors text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg
            className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
            fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
          <span className="text-[13px] font-medium text-gray-700 truncate">Categories</span>
        </div>
        <span className={`text-2xs px-2 py-0.5 rounded-md shrink-0 font-medium ${
          allSelected ? 'bg-gray-100 text-gray-500' : 'bg-indigo-50 text-indigo-600'
        }`}>
          {summary}
        </span>
      </button>
      {open && (
        <div className="ml-3 mt-0.5 pl-2 border-l border-gray-100 space-y-1">
          {children}
        </div>
      )}
    </div>
  );
}

function ConsolidatedFilters({
  headers, rows, categoryFilters, onCategoryToggle,
  categoryColumns, groupBy, onGroupByChange,
  filteredByCategory, nameColumnIndex, excludedProductIds, onExcludedProductsChange,
}) {
  // Build category filter dropdowns
  const catColumns = headers
    .map((h, i) => ({ header: h, index: i }))
    .filter(({ header }) => /category/i.test(header.name));

  // Build product items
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

  // Build per-column category data once so both the aggregated summary on
  // the parent "Categories" toggle and the nested dropdowns can share it.
  const catData = catColumns.map(({ header, index }) => {
    const uniqueValues = [...new Set(rows.map((r) => r.cells[index]).filter(Boolean))].sort();
    const selected = categoryFilters[header.id] ?? uniqueValues;
    return { header, index, uniqueValues, selected };
  });

  // Aggregated summary across all category columns — drives the chip on
  // the collapsed "Categories" parent so users see at a glance whether
  // any sub-filter is active without having to expand it.
  const totalItems = catData.reduce((acc, c) => acc + c.uniqueValues.length, 0);
  const totalSelected = catData.reduce((acc, c) => acc + c.selected.length, 0);
  const allCategoriesSummary = totalSelected === totalItems
    ? 'All'
    : totalSelected === 0
      ? 'None'
      : `${totalSelected} of ${totalItems}`;

  function renderCategoryDropdown({ header, index, uniqueValues, selected }) {
    const selectedSet = new Set(selected);
    const items = uniqueValues.map((v) => ({ id: v, label: v }));
    return (
      <FilterDropdown
        key={header.id}
        label={header.name}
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
  }

  return (
    <div className="space-y-1">
      {/* Category dropdowns — grouped under a single "Categories" parent
          when 2+ category columns exist so the filter list stays compact.
          A single category column renders directly (no parent needed). */}
      {catColumns.length === 1 && renderCategoryDropdown(catData[0])}
      {catColumns.length >= 2 && (
        <CategoryGroup
          summary={allCategoriesSummary}
          allSelected={totalSelected === totalItems}
        >
          {catData.map((c) => renderCategoryDropdown(c))}
        </CategoryGroup>
      )}

      {/* Products dropdown */}
      <FilterDropdown
        label="Products"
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

      {/* Group by category */}
      {categoryColumns.length > 0 && (
        <div className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-2">Group by</p>
          {categoryColumns.map(({ header, index }) => {
            const isPrimary = groupBy.enabled && groupBy.columnIndex === index;
            const isSecondary = groupBy.enabled && groupBy.secondaryColumnIndex === index;
            const isActive = isPrimary || isSecondary;
            const otherIsSet = groupBy.enabled && groupBy.columnIndex !== null && groupBy.columnIndex !== index;

            return (
              <div key={header.id} className="px-2">
                <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={() => {
                      if (isPrimary) {
                        if (groupBy.secondaryColumnIndex !== null && groupBy.secondaryColumnIndex !== undefined) {
                          onGroupByChange({ ...groupBy, enabled: true, columnIndex: groupBy.secondaryColumnIndex, secondaryColumnIndex: null });
                        } else {
                          onGroupByChange({ ...groupBy, enabled: false, columnIndex: null, secondaryColumnIndex: null });
                        }
                      } else if (isSecondary) {
                        onGroupByChange({ ...groupBy, secondaryColumnIndex: null });
                      } else if (!groupBy.enabled || groupBy.columnIndex === null) {
                        onGroupByChange({ ...groupBy, enabled: true, columnIndex: index, secondaryColumnIndex: null });
                      } else {
                        onGroupByChange({ ...groupBy, secondaryColumnIndex: index });
                      }
                    }}
                    className="rounded"
                  />
                  <span>{header.name}</span>
                  {isPrimary && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="text-[10px] text-blue-500">Primary</span>
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showPrimaryImage: !(groupBy.showPrimaryImage ?? true) }); }}
                        className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${(groupBy.showPrimaryImage ?? true) ? 'border-blue-300 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-400'}`}
                        title="Toggle category image"
                      >
                        Img
                      </button>
                    </span>
                  )}
                  {isSecondary && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="text-[10px] text-gray-400">Sub-group</span>
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showSecondaryImage: !(groupBy.showSecondaryImage ?? true) }); }}
                        className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${(groupBy.showSecondaryImage ?? true) ? 'border-blue-300 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-400'}`}
                        title="Toggle category image"
                      >
                        Img
                      </button>
                    </span>
                  )}
                </label>
              </div>
            );
          })}
        </div>
      )}

      {catColumns.length === 0 && productItems.length === 0 && (
        <p className="text-xs text-gray-400 px-2">No filters available</p>
      )}
    </div>
  );
}
