import { useState, useMemo, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import ColumnFilter from './ColumnFilter';
import { FilterDropdown } from './FilterDropdown';
import SizeControls from './SizeControls';
import PageListPanel from './PageListPanel';
import DocumentStylePanel from './DocumentStylePanel';
import CollapsibleSection from './CollapsibleSection';
import MasterElementsPanel from './MasterElementsPanel';
import BrandKit from './BrandKit';
import CatalogAssetsPanel from './CatalogAssetsPanel';
import TemplatePickerPanel from './TemplatePickerPanel';
import DesignInspector from './DesignInspector';
import SharePanel from './SharePanel';
import { useT } from '../../i18n/useI18n';

const TABS = [
  { id: 'content', label: 'Content', icon: 'M4 6h16M4 12h16M4 18h16' },
  { id: 'design', label: 'Design', icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
  { id: 'export', label: 'Export', icon: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3' },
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
  filteredByCategory,
  excludedProductIds,
  onExcludedProductsChange,
  nameColumnIndex,
  productImageType,
  categoryImageType,
  onProductImageTypeChange,
  onCategoryImageTypeChange,
  onScrollToPage,
  onCollapse,
  onPlaceAssetOnPage,
  onSetAssetAsBackground,
}, ref) {
  const [activeTab, setActiveTab] = useState('content');
  const [showInspector, setShowInspector] = useState(false);
  const t = useT();

  const focusStyleSection = useCallback((target) => {
    setActiveTab('design');
    requestAnimationFrame(() => {
      setTimeout(() => {
        // 1. Open the parent CollapsibleSection ("Typography & Colors") if closed
        const parentSection = document.getElementById('collapsible-typography');
        if (parentSection && parentSection.dataset.collapsible === 'closed') {
          const btn = parentSection.querySelector('button');
          if (btn) btn.click();
        }

        setTimeout(() => {
          // 2. Find and open the target StyleGroup
          const sectionId = target === 'header' ? 'style-section-typography'
            : target === 'body' ? 'style-section-typography'
            : target === 'image' ? 'style-section-images'
            : target === 'group' ? 'style-section-group'
            : 'style-section-colors';
          const el = document.getElementById(sectionId);
          if (el) {
            // Expand StyleGroup if collapsed
            const content = el.querySelector('.pb-3');
            if (!content) {
              const btn = el.querySelector('button');
              if (btn) btn.click();
            }
            setTimeout(() => {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('style-highlight');
              setTimeout(() => el.classList.remove('style-highlight'), 2000);
            }, 100);
          }
        }, 150);
      }, 100);
    });
  }, []);

  useImperativeHandle(ref, () => ({ focusStyleSection }), [focusStyleSection]);

  // Filter out image-library columns from column picker
  const displayHeaders = headers.filter((h) => h.type !== 'image-library');

  return (
    <aside
      className="shrink-0 bg-white border-r border-gray-200 flex flex-col relative"
      style={{ width }}
    >
      {/* Tab bar — segmented control */}
      <div className="px-4 pt-3 pb-2 flex-shrink-0">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1" />
          {onCollapse && (
            <button
              onClick={onCollapse}
              className="w-6 h-6 rounded-md flex items-center justify-center text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-colors"
              title="Collapse sidebar"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}
        </div>
        <div className="flex bg-gray-100 rounded-lg p-1 gap-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-[11px] font-medium transition-all duration-200 ${
                activeTab === tab.id
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={tab.icon} />
              </svg>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto sidebar-scroll p-5 flex flex-col gap-5">
        {activeTab === 'content' && (
          <>
            <CollapsibleSection title="Pages" icon="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z">
              <PageListPanel onEditPage={onEditPage} tocCategories={tocCategories} onScrollToPage={onScrollToPage} />
            </CollapsibleSection>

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
                productImageType={productImageType}
                onProductImageTypeChange={onProductImageTypeChange}
                categoryImageType={categoryImageType}
                onCategoryImageTypeChange={onCategoryImageTypeChange}
                imageColumnPosition={documentStyles?.imageColumnPosition ?? 0}
                onImageColumnPositionChange={(v) => onDocumentStyleChange({ imageColumnPosition: v })}
              />
            </CollapsibleSection>

            <CollapsibleSection title="Filters" icon="M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2.586a1 1 0 0 1-.293.707l-6.414 6.414a1 1 0 0 0-.293.707V17l-4 4v-6.586a1 1 0 0 0-.293-.707L3.293 7.293A1 1 0 0 1 3 6.586V4z" defaultOpen={false}>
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

            <CollapsibleSection title="Catalog Assets" icon="M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" defaultOpen={false}>
              <CatalogAssetsPanel onPlaceOnPage={onPlaceAssetOnPage} onSetAsBackground={onSetAssetAsBackground} />
            </CollapsibleSection>
          </>
        )}

        {activeTab === 'design' && (
          <>
            <CollapsibleSection title="Templates" icon="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5">
              <TemplatePickerPanel
                documentStyles={documentStyles}
                onApply={onDocumentStyleChange}
              />
              <button
                onClick={() => setShowInspector(true)}
                className="w-full mt-2 flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-violet-50 to-fuchsia-50 border border-violet-200/60 text-violet-600 hover:from-violet-100 hover:to-fuchsia-100 transition-all group"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-violet-400 shrink-0">
                  <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
                </svg>
                <span className="text-[11px] font-medium">{t('inspiredBy')}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-auto opacity-40 group-hover:opacity-70">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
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

            <CollapsibleSection title="Page Elements" icon="M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zM14 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5zM4 15a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4z">
              <MasterElementsPanel
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
            </CollapsibleSection>

            <CollapsibleSection title="Brand Kit" icon="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" defaultOpen={false}>
              <BrandKit
                documentStyles={documentStyles}
                onDocumentStyleChange={onDocumentStyleChange}
              />
            </CollapsibleSection>
          </>
        )}

        {activeTab === 'export' && (
          <div className="space-y-3">
            <div className="text-sm text-gray-600 mb-2">Export your catalog</div>

            <button
              onClick={onPrint}
              className="w-full bg-gray-900 text-white text-[13px] px-4 py-3 rounded-xl hover:bg-gray-800 flex items-center justify-center gap-2 font-medium tracking-wide transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Print / Save as PDF
            </button>

            <div className="text-[10px] text-gray-400 text-center">
              Use your browser's "Save as PDF" option for high-quality export
            </div>

            <div className="text-xs text-gray-500">
              <p className="font-medium mb-1">Tips for best results:</p>
              <ul className="space-y-1 text-gray-400">
                <li>• Set margins to "None" in print dialog</li>
                <li>• Enable "Background graphics"</li>
                <li>• Choose "Save as PDF" as destination</li>
              </ul>
            </div>

            <div className="border-t border-gray-100 pt-3 mt-1">
              <SharePanel />
            </div>
          </div>
        )}
      </div>

      {/* Drag handle */}
      <div
        onMouseDown={onDragHandle}
        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-indigo-400 transition-colors"
      />

      {/* Design Inspector modal */}
      {showInspector && (
        <DesignInspector
          onApply={onDocumentStyleChange}
          onClose={() => setShowInspector(false)}
        />
      )}
    </aside>
  );
});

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

  return (
    <div className="space-y-1">
      {/* Category dropdowns */}
      {catColumns.map(({ header, index }) => {
        const uniqueValues = [...new Set(rows.map((r) => r.cells[index]).filter(Boolean))].sort();
        const selected = categoryFilters[header.id] ?? uniqueValues;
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
      })}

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
