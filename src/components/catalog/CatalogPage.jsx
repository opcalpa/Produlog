import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useZoom from '../../hooks/useZoom';
import useResizable from '../../hooks/useResizable';
import useGoogleFonts from '../../hooks/useGoogleFonts';
import usePageEditor from '../../hooks/usePageEditor';
import useImageLookup from '../../hooks/useImageLookup';
import useUndoRedo from '../../hooks/useUndoRedo';
import useIsMobile from '../../hooks/useIsMobile';
import CatalogSidebar from './CatalogSidebar';
import DocumentPreview from './DocumentPreview';
import PreviewToolbar from './PreviewToolbar';
import CanvasContextMenu from './CanvasContextMenu';

const MM_TO_PX = 3.78;

export default function CatalogPage() {
  const { headers, rows, categoryImages, categoryDescriptions } = useTableStore();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const specialPages = useCatalogPageStore((s) => s.specialPages);

  // Undo/Redo for catalog page store
  const { snapshot, undo, redo, canUndo, canRedo } = useUndoRedo(
    useCallback(() => {
      const { specialPages, pageOrder, documentStyles } = useCatalogPageStore.getState();
      return { specialPages, pageOrder, documentStyles };
    }, []),
    useCallback((state) => {
      useCatalogPageStore.setState(state);
      const { specialPages, pageOrder, _nextId, documentStyles } = useCatalogPageStore.getState();
      localStorage.setItem('produlog-catalog-pages', JSON.stringify({ specialPages, pageOrder, _nextId, documentStyles }));
    }, [])
  );

  // Collect all font families in use for Google Fonts loading
  const fontsInUse = useMemo(() => {
    const fonts = new Set();
    if (documentStyles.fontFamily) fonts.add(documentStyles.fontFamily);
    if (documentStyles.headerFontFamily) fonts.add(documentStyles.headerFontFamily);
    // Collect from all special page elements
    for (const page of Object.values(specialPages)) {
      for (const el of page.elements || []) {
        if (el.fontFamily) fonts.add(el.fontFamily);
      }
    }
    return [...fonts];
  }, [documentStyles.fontFamily, documentStyles.headerFontFamily, specialPages]);

  useGoogleFonts(fontsInUse);

  const [selectedColumns, setSelectedColumns] = useState(() =>
    headers.map((_, i) => i)
  );

  // Keep selectedColumns in sync when headers are added/removed
  const headerCount = headers.length;
  useEffect(() => {
    setSelectedColumns((prev) => {
      // Remove indices that no longer exist
      const valid = prev.filter((i) => i < headerCount);
      // Auto-include any new columns
      const newIndices = [];
      for (let i = 0; i < headerCount; i++) {
        if (!valid.includes(i)) newIndices.push(i);
      }
      if (newIndices.length === 0 && valid.length === prev.length) return prev;
      return [...valid, ...newIndices].sort((a, b) => a - b);
    });
  }, [headerCount]);

  const [categoryFilters, setCategoryFilters] = useState({});
  const [excludedProductIds, setExcludedProductIds] = useState(() => new Set());

  const [size, setSize] = useState({
    width: 210,
    height: 297,
    template: 'A4',
    landscape: false,
  });

  const [pageInfo, setPageInfo] = useState({ current: 1, total: 0 });
  const [groupBy, setGroupBy] = useState({ enabled: false, columnIndex: null, secondaryColumnIndex: null });
  const [editingPageId, setEditingPageId] = useState(null);
  const [previewMode, setPreviewMode] = useState('desktop');
  const [showGrid, setShowGrid] = useState(false);
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  const [productImageType, setProductImageType] = useState(null);
  const [categoryImageType, setCategoryImageType] = useState(null);
  const imageLookup = useImageLookup(productImageType, categoryImageType);

  const skuColumnIndex = useMemo(() => {
    return headers.findIndex(
      (h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr'
    );
  }, [headers]);

  const { zoom, zoomIn, zoomOut, resetZoom, setZoom, bindPinchZoom } = useZoom(1.0);
  const { width: sidebarWidth, onMouseDown: onSidebarDrag } = useResizable();
  const previewContainerRef = useRef(null);

  // Bind pinch-to-zoom on the preview container
  useEffect(() => {
    bindPinchZoom(previewContainerRef.current);
  }, [bindPinchZoom]);

  const pageWidthPx = size.width * MM_TO_PX;
  const pageHeightPx = size.height * MM_TO_PX;

  // Inline page editor hook
  const editor = usePageEditor(editingPageId, pageWidthPx, pageHeightPx);

  // Close context menu on Escape
  useEffect(() => {
    if (!editor.contextMenu) return;
    function handleKey(e) {
      if (e.key === 'Escape') editor.setContextMenu(null);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [editor.contextMenu, editor.setContextMenu]);

  const categoryColumns = useMemo(
    () =>
      headers
        .map((h, i) => ({ header: h, index: i }))
        .filter(({ header }) => /category/i.test(header.name)),
    [headers]
  );

  function handleCategoryToggle(headerId, values) {
    setCategoryFilters((prev) => ({ ...prev, [headerId]: values }));
  }


  const categoryFilteredRows = useMemo(() => {
    return rows.filter((row) =>
      categoryColumns.every(({ header, index }) => {
        const allowed = categoryFilters[header.id];
        if (!allowed) return true;
        return allowed.includes(row.cells[index]);
      })
    );
  }, [rows, categoryColumns, categoryFilters]);

  const filteredRows = useMemo(() => {
    if (excludedProductIds.size === 0) return categoryFilteredRows;
    return categoryFilteredRows.filter((row) => !excludedProductIds.has(row.id));
  }, [categoryFilteredRows, excludedProductIds]);

  const nameColumnIndex = useMemo(() => {
    const nameIdx = headers.findIndex((h) => /name/i.test(h.name));
    if (nameIdx >= 0) return nameIdx;
    // Fallback: first non-image column
    const nonImage = headers.findIndex((h) => !/image|img|photo|picture/i.test(h.name));
    return nonImage >= 0 ? nonImage : 0;
  }, [headers]);

  // Build display rows — inject group headers when groupBy is active
  const displayRows = useMemo(() => {
    if (!groupBy.enabled || groupBy.columnIndex === null) return filteredRows;

    const colIdx = groupBy.columnIndex;
    const colHeader = headers[colIdx];
    if (!colHeader) return filteredRows;

    const subColIdx = groupBy.secondaryColumnIndex ?? null;
    const subColHeader = subColIdx !== null ? headers[subColIdx] : null;

    // Sort rows by primary group, then secondary group
    const sorted = [...filteredRows].sort((a, b) => {
      const cmp1 = (a.cells[colIdx] ?? '').localeCompare(b.cells[colIdx] ?? '');
      if (cmp1 !== 0 || subColIdx === null) return cmp1;
      return (a.cells[subColIdx] ?? '').localeCompare(b.cells[subColIdx] ?? '');
    });

    const result = [];
    let lastGroup = null;
    let lastSubGroup = null;
    for (const row of sorted) {
      const groupVal = (row.cells[colIdx] ?? '').trim();
      if (groupVal !== lastGroup) {
        lastGroup = groupVal;
        lastSubGroup = null;
        const catKey = `${colHeader.name}::${groupVal}`;
        result.push({
          id: `_group_${colHeader.name}_${groupVal}`,
          _groupHeader: true,
          _groupLevel: 0,
          categoryName: groupVal || '(Uncategorized)',
          categoryType: colHeader.name,
          categoryImage: categoryImages[catKey] || '',
          categoryDescription: categoryDescriptions[catKey] || '',
        });
      }
      if (subColHeader && subColIdx !== null) {
        const subVal = (row.cells[subColIdx] ?? '').trim();
        if (subVal !== lastSubGroup) {
          lastSubGroup = subVal;
          const catKey = `${subColHeader.name}::${subVal}`;
          result.push({
            id: `_group_${colHeader.name}_${groupVal}_sub_${subVal}`,
            _groupHeader: true,
            _groupLevel: 1,
            categoryName: subVal || '(Uncategorized)',
            categoryType: subColHeader.name,
            categoryImage: categoryImages[catKey] || '',
            categoryDescription: categoryDescriptions[catKey] || '',
          });
        }
      }
      result.push(row);
    }
    return result;
  }, [filteredRows, groupBy, headers, categoryImages, categoryDescriptions]);

  // Compute TOC categories from display rows group headers or first category column
  const tocCategories = useMemo(() => {
    if (groupBy.enabled && groupBy.columnIndex !== null) {
      return displayRows
        .filter((r) => r._groupHeader)
        .map((r) => r.categoryName);
    }
    // Fallback: unique values from first category column
    if (categoryColumns.length > 0) {
      const colIdx = categoryColumns[0].index;
      const unique = [...new Set(filteredRows.map((r) => (r.cells[colIdx] ?? '').trim()).filter(Boolean))];
      unique.sort();
      return unique;
    }
    return [];
  }, [displayRows, groupBy, categoryColumns, filteredRows]);

  return (
    <div className="flex flex-1 overflow-hidden" style={{ height: 'calc(100vh - 57px)' }}>
      {/* Sidebar toggle for mobile / collapsed state */}
      {!sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(true)}
          className="shrink-0 w-8 bg-gray-50 border-r border-gray-200 flex items-center justify-center hover:bg-gray-100 transition-colors group"
          title="Show sidebar"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 group-hover:text-gray-600" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      )}
      {sidebarOpen && <CatalogSidebar
        headers={headers}
        rows={rows}
        selectedColumns={selectedColumns}
        onColumnsChange={setSelectedColumns}
        categoryFilters={categoryFilters}
        onCategoryToggle={handleCategoryToggle}
        size={size}
        onSizeChange={setSize}
        onPrint={() => window.print()}
        width={sidebarWidth}
        onDragHandle={onSidebarDrag}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        categoryColumns={categoryColumns}
        onEditPage={setEditingPageId}
        tocCategories={tocCategories}
        documentStyles={documentStyles}
        onDocumentStyleChange={setDocumentStyle}
        filteredByCategory={categoryFilteredRows}
        excludedProductIds={excludedProductIds}
        onExcludedProductsChange={setExcludedProductIds}
        nameColumnIndex={nameColumnIndex}
        productImageType={productImageType}
        categoryImageType={categoryImageType}
        onProductImageTypeChange={setProductImageType}
        onCategoryImageTypeChange={setCategoryImageType}
        onScrollToPage={(idx) => {
          const container = previewContainerRef.current;
          if (!container) return;
          const pages = container.querySelectorAll('[data-page]');
          const target = pages[idx];
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onCollapse={() => setSidebarOpen(false)}
      />}
      <div className="flex-1 flex flex-col min-w-0">
        <PreviewToolbar
          zoom={zoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onSetZoom={setZoom}
          containerRef={previewContainerRef}
          pageWidthPx={pageWidthPx}
          pageHeightPx={pageHeightPx}
          pageInfo={pageInfo}
          editingPageId={editingPageId}
          onDoneEditing={() => setEditingPageId(null)}
          onSnapshot={snapshot}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          selectedElement={editor.primarySelected}
          selectedCount={editor.selectedIds.length}
          onAddText={editor.handleAddText}
          onAddShape={editor.handleAddShape}
          onAddImage={editor.handleAddImage}
          onDelete={editor.handleDelete}
          onUpdateElement={editor.handleToolbarUpdate}
          onAlignToPage={editor.alignToPage}
          pageType={editor.page?.type}
          onSetBackground={editor.setBackground}
          bgEditMode={editor.bgEditMode}
          bgOpacity={editor.page?.bgOpacity}
          onBgOpacityChange={editor.setBgOpacity}
          previewMode={previewMode}
          onPreviewMode={setPreviewMode}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
        />
        <DocumentPreview
          headers={headers}
          rows={displayRows}
          selectedColumns={selectedColumns}
          size={size}
          zoom={previewMode === 'mobile' ? Math.min(zoom, 0.45) : previewMode === 'tablet' ? Math.min(zoom, 0.7) : zoom}
          containerRef={previewContainerRef}
          onPageInfo={setPageInfo}
          tocCategories={tocCategories}
          documentStyles={documentStyles}
          onEditPage={setEditingPageId}
          editingPageId={editingPageId}
          selectedElementIds={editor.selectedIds}
          guides={editor.guides}
          bgEditMode={editor.bgEditMode}
          onSelectElement={editor.handleSelectElement}
          onUpdateElement={editor.handleUpdateElement}
          onMoveStart={editor.handleMoveStart}
          onMoveEnd={editor.handleMoveEnd}
          onContextMenu={editor.handleContextMenu}
          onBgDoubleClick={() => editor.page?.backgroundImage && editor.setBgEditMode(true)}
          onBgPointerDown={editor.handleBgPointerDown}
          onClearBackground={editor.clearBackground}
          showGrid={showGrid}
          imageLookup={imageLookup}
          skuColumnIndex={skuColumnIndex}
        />

        {/* Context menu */}
        <CanvasContextMenu
          contextMenu={editor.contextMenu}
          editor={editor}
          onClose={() => editor.setContextMenu(null)}
        />
      </div>
    </div>
  );
}
