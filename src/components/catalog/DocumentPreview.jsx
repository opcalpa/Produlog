import { useEffect, useCallback, useMemo, useRef } from 'react';
import { useT } from '../../i18n/useI18n';
import PreviewTable from './PreviewTable';
import PreviewCards from './PreviewCards';
import PreviewGrid from './PreviewGrid';
import PreviewEditorial from './PreviewEditorial';
import SpecialPagePreview from './SpecialPagePreview';
import TocAutoContent from './TocAutoContent';
import BrandIntroContent from './BrandIntroContent';
import SeasonContent from './SeasonContent';
import FrontCoverContent from './FrontCoverContent';
import BackCoverContent from './BackCoverContent';
import PageColorBar from './PageColorBar';
import PresentationMode from './PresentationMode';
import SpacingOverlay from './SpacingOverlay';
import CanvasElement from './CanvasElement';
import BgCropOverlay from './BgCropOverlay';
import { pickRenderer } from '../../lib/layoutNormalize';
import { HorizontalRuler, VerticalRuler } from './Rulers';
import usePagination from './usePagination';
import useCardPagination from './useCardPagination';
import useGridPagination from './useGridPagination';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';

const MM_TO_PX = 3.78;
const PAGE_GAP = 32;

// Downscale + JPEG-recompress an <img> in place so headless Chrome embeds
// reasonably-sized raster data in the PDF instead of the source's natural
// resolution. Best-effort; skips tiny imgs and CORS-tainted canvases.
async function compressOne(img) {
  try {
    if (!img || !img.complete || !img.naturalWidth) return;
    // Page-background images stretch to fill their container with object-fit:
    // cover — running them through canvas would be a no-op or destructive.
    // Leave them so the PDF embeds the source as-is.
    if (img.dataset?.pageBg === 'true') return;
    const dispW = img.offsetWidth || img.naturalWidth;
    const dispH = img.offsetHeight || img.naturalHeight;
    if (dispW < 60 || dispH < 60) return;

    // Uniform downscale to preserve source aspect ratio. Stretching the source
    // into a display-aspect rectangle (the old behavior) silently corrupted
    // every image where display-aspect ≠ source-aspect — object-fit then
    // re-letterboxed the distorted JPEG differently than the original source.
    const targetMaxDim = Math.max(dispW, dispH) * 4; // 4× display = print-grade
    const naturalMaxDim = Math.max(img.naturalWidth, img.naturalHeight);
    if (naturalMaxDim <= targetMaxDim + 10) return; // already at or below target
    const scale = targetMaxDim / naturalMaxDim;
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    // Re-fetch with crossOrigin so the canvas isn't tainted.
    const fresh = await new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = img.src;
    }).catch(() => null);
    if (!fresh) return;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(fresh, 0, 0, targetW, targetH);
    let dataUrl;
    try { dataUrl = canvas.toDataURL('image/jpeg', 0.85); } catch { return; }
    // Always swap — the original src is a URL/data-URL that headless Chrome
    // will embed at the source's natural resolution. The compressed data: URL
    // embeds at targetW×targetH instead.
    await new Promise((resolve) => {
      const probe = new Image();
      probe.onload = () => { img.src = dataUrl; resolve(); };
      probe.onerror = () => resolve();
      probe.src = dataUrl;
    });
  } catch { /* ignore — best-effort */ }
}

export default function DocumentPreview({
  headers,
  rows,
  selectedColumns,
  size,
  zoom,
  containerRef,
  onPageInfo,
  tocCategories,
  documentStyles,
  onEditPage,
  // Inline editing props
  editingPageId,
  selectedElementIds,
  guides,
  bgEditMode,
  onSelectElement,
  onUpdateElement,
  onMoveStart,
  onMoveEnd,
  onContextMenu,
  onBgDoubleClick,
  onBgPointerDown,
  onBgCrop,
  editingElementId,
  onStartTextEdit,
  onStopTextEdit,
  onClearBackground,
  imageLookup,
  skuColumnIndex,
  showGrid,
  onTextStyleClick,
  presentationMode,
  onClosePresentation,
  spacingMode,
  onDocumentStyleChange,
  bareMode,
}) {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const profileStore = useProfileStore;
  const widthPx = size.width * MM_TO_PX;
  const heightPx = size.height * MM_TO_PX;
  // Clamp the page margin so it can never crush the printable area below a
  // safe minimum. Without this, an aggressive margin makes content width/height
  // ≤ 0, which both the pagination hooks and the rendered page box derive from
  // — the result is content overspilling the page instead of flowing onto new
  // pages. One clamped value here keeps pagination and render in agreement.
  const rawMargin = documentStyles?.pageMargin ?? 24;
  const maxMargin = Math.floor(Math.min(widthPx, heightPx) * 0.4);
  const pageMargin = Math.max(0, Math.min(rawMargin, maxMargin));
  const contentW = widthPx - pageMargin * 2;
  const contentH = heightPx - pageMargin * 2;

  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const pageOrder = useCatalogPageStore((s) => s.pageOrder);
  const editingPageRef = useRef(null);

  // Layout taxonomy: user picks 'table' or 'visual'; pickRenderer maps
  // visual + itemsPerRow + labelStyle to the appropriate underlying
  // preview component. Keeps legacy layout values ('cards'/'grid'/
  // 'editorial') working unchanged for existing saved documents.
  const _rendererKind = pickRenderer(documentStyles);
  const isCards = _rendererKind === 'cards';
  const isGrid = _rendererKind === 'grid';
  const isEditorial = _rendererKind === 'editorial';

  // Decorate rows with _featured flag based on featuredMode
  const decoratedRows = useMemo(() => {
    const mode = documentStyles?.featuredMode || 'none';
    if (mode === 'none') return rows;
    const nth = documentStyles?.featuredNth ?? 5;
    let productCount = 0;
    let afterGroupHeader = false;
    return rows.map((row) => {
      if (row._groupHeader) {
        afterGroupHeader = true;
        return row;
      }
      productCount++;
      const isFeatured =
        (mode === 'first-in-category' && afterGroupHeader) ||
        (mode === 'every-nth' && productCount % nth === 1);
      afterGroupHeader = false;
      return isFeatured ? { ...row, _featured: true } : row;
    });
  }, [rows, documentStyles?.featuredMode, documentStyles?.featuredNth]);

  // Always call both hooks (React rules of hooks)
  const tablePagination = usePagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: widthPx,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    productImageSize: documentStyles?.productImageSize ?? 40,
    hasImages: imageLookup?.hasProductImages,
  });

  // Reserve vertical space for master header + footer so paginators don't overflow
  const hasMasterHeader = !!(documentStyles?.showHeader && (documentStyles.headerContent || documentStyles.headerLogoEnabled));
  const hasMasterFooter = !!(documentStyles?.showFooter && documentStyles.footerContent);
  const reserveTop = hasMasterHeader ? (documentStyles.headerHeight || 24) + 8 : 0;
  const reserveBottom = hasMasterFooter ? (documentStyles.footerHeight || 24) + 8 : 0;

  const cardPagination = useCardPagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: widthPx,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    cardsPerRow: documentStyles?.cardsPerRow ?? 3,
    fontSize: documentStyles?.fontSize,
    headerFontSize: documentStyles?.headerFontSize,
    productImageSize: documentStyles?.productImageSize,
    imageTextGap: documentStyles?.imageTextGap,
    hasImages: imageLookup?.hasProductImages,
    categoryHeaderStyle: documentStyles?.categoryHeaderStyle,
    reserveTop,
    reserveBottom,
  });

  const gridPagination = useGridPagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: widthPx,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    cardsPerRow: documentStyles?.cardsPerRow ?? 3,
    fontSize: documentStyles?.fontSize,
    headerFontSize: documentStyles?.headerFontSize,
    imageTextGap: documentStyles?.imageTextGap,
    categoryHeaderStyle: documentStyles?.categoryHeaderStyle,
    reserveTop,
    reserveBottom,
  });

  // Editorial layout: one product per page, no complex pagination needed
  const editorialPagination = useMemo(() => ({
    pages: decoratedRows.filter(r => !r._groupHeader).map(r => [r]),
    measuring: false,
  }), [decoratedRows]);

  const { pages, oversizedPages, measuring, measureRef } = isEditorial
    ? { ...editorialPagination, oversizedPages: [], measureRef: undefined }
    : isGrid
      ? gridPagination
      : isCards
        ? cardPagination
        : tablePagination;

  const allPages = useMemo(() => {
    const result = [];
    for (const entry of pageOrder) {
      if (entry.type === 'data') {
        for (let i = 0; i < pages.length; i++) {
          result.push({ type: 'data', dataIndex: i, rows: pages[i], oversized: !!oversizedPages?.[i] });
        }
      } else if (entry.type === 'special') {
        const page = specialPages[entry.id];
        if (page && page.enabled) {
          result.push({ type: 'special', page });
        }
      }
    }
    return result;
  }, [pageOrder, specialPages, pages, oversizedPages]);

  // Build category → page number map for TOC (both primary and subcategory)
  const categoryPageMap = useMemo(() => {
    const map = {};
    if (!tocCategories || tocCategories.length === 0) return map;
    // Find all category column indices
    const catColIndices = headers
      .map((h, i) => /category|kategori/i.test(h.name) ? i : -1)
      .filter((i) => i >= 0);
    if (catColIndices.length === 0) return map;

    allPages.forEach((entry, pageIdx) => {
      if (entry.type !== 'data' || !entry.rows) return;
      for (const row of entry.rows) {
        if (row._groupHeader) continue;
        // Map all category column values to page numbers
        for (const colIdx of catColIndices) {
          const catVal = (row.cells?.[colIdx] ?? '').trim();
          if (catVal && !map[catVal]) {
            map[catVal] = pageIdx + 1;
          }
        }
      }
    });
    return map;
  }, [allPages, tocCategories, headers]);

  useEffect(() => {
    onPageInfo?.((prev) => ({ ...prev, total: allPages.length, dataPageCount: pages.length }));
  }, [allPages.length, pages.length, onPageInfo]);

  // Print readiness signal — only emitted in bare mode for CF Browser Rendering.
  // Phases: data-synced → pagination settled → images loaded → images compressed
  // → fonts ready → __produlog_ready = true.
  useEffect(() => {
    if (!bareMode) return;
    if (measuring) {
      try { delete window.__produlog_ready; } catch { /* ignore */ }
      return;
    }
    let cancelled = false;
    const start = Date.now();
    let compressionStarted = false;

    async function compressArea() {
      const area = document.getElementById('print-area');
      if (!area) return;
      const imgs = Array.from(area.querySelectorAll('img'));
      await Promise.all(imgs.map(compressOne));
    }

    function check() {
      if (cancelled) return;
      // Phase 1: wait for App/DemoPage cloud-sync hydration.
      if (!window.__produlog_data_synced) {
        if (Date.now() - start > 25000) { window.__produlog_ready = true; return; }
        return setTimeout(check, 100);
      }
      const area = document.getElementById('print-area');
      if (!area) return requestAnimationFrame(check);
      // Phase 2: wait for paginated pages to mount.
      const pageEls = area.querySelectorAll('[data-page]');
      if (pageEls.length === 0) return requestAnimationFrame(check);
      // Phase 3: wait for original images to decode (compression needs naturalWidth).
      const imgs = area.querySelectorAll('img');
      const allLoaded = Array.from(imgs).every((img) => img.complete && img.naturalWidth > 0);
      if (!allLoaded) {
        if (Date.now() - start > 25000) { window.__produlog_ready = true; return; }
        return setTimeout(check, 100);
      }
      // Phase 4: downscale + recompress images to keep PDF size sane. Runs once.
      if (!compressionStarted) {
        compressionStarted = true;
        compressArea().then(() => {
          if (cancelled) return;
          // Give the swapped data: URLs one frame to land in the layer tree.
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (cancelled) return;
            const fontsReady = !document.fonts || document.fonts.status === 'loaded';
            if (fontsReady) {
              window.__produlog_ready = true;
            } else {
              document.fonts.ready.then(() => { if (!cancelled) window.__produlog_ready = true; });
            }
          }));
        }).catch(() => {
          // Compression best-effort — never block PDF render on it.
          if (!cancelled) window.__produlog_ready = true;
        });
      }
    }
    check();
    return () => { cancelled = true; };
  }, [bareMode, measuring, allPages.length]);

  // Convert auto-generated brand/season content into editable free-form elements
  const convertAutoToElements = useCallback((pageId, pageType) => {
    const store = useCatalogPageStore.getState();
    const profile = profileStore.getState();
    store.snapshot();

    const ds = documentStyles || {};
    const headerFont = ds.headerFontFamily || ds.fontFamily || 'Georgia';
    const bodyFont = ds.fontFamily || 'Arial';

    if (pageType === 'brand') {
      const hasImg = Boolean(profile.brandImage);
      const imgH = hasImg ? Math.round(contentH * 0.55) : 0;
      const textY = hasImg ? imgH + 8 : 0;

      if (hasImg) {
        store.addElement(pageId, {
          type: 'image', src: profile.brandImage,
          x: 0, y: 0, width: Math.round(contentW), height: imgH,
        });
      }
      if (profile.brandName || profile.companyName) {
        store.addElement(pageId, {
          type: 'text', content: profile.brandName || profile.companyName,
          x: 0, y: textY + 16, width: Math.round(contentW), height: 36,
          fontFamily: headerFont, fontSize: 22, fontWeight: 300,
          textAlign: 'left', color: ds.headerColor || '#1e293b',
          letterSpacing: 1.5,
        });
      }
      if (profile.brandStory) {
        store.addElement(pageId, {
          type: 'text', content: profile.brandStory,
          x: 0, y: textY + 64, width: Math.round(contentW), height: Math.round(contentH - textY - 80),
          fontFamily: bodyFont, fontSize: ds.fontSize ? ds.fontSize + 1 : 12, fontWeight: 'normal',
          textAlign: 'left', color: ds.cellColor || '#475569',
          lineHeight: 1.75,
        });
      }
    }

    if (pageType === 'season') {
      if (profile.seasonImage) {
        store.addElement(pageId, {
          type: 'image', src: profile.seasonImage,
          x: 0, y: 0, width: Math.round(contentW), height: Math.round(contentH),
        });
      }
      const centerY = Math.round(contentH * 0.4);
      if (profile.seasonSubtitle) {
        store.addElement(pageId, {
          type: 'text', content: profile.seasonSubtitle,
          x: Math.round(contentW * 0.1), y: centerY - 30, width: Math.round(contentW * 0.8), height: 24,
          fontFamily: bodyFont, fontSize: 12, fontWeight: 500,
          textAlign: 'center', color: '#ffffff',
          letterSpacing: 3,
        });
      }
      if (profile.seasonTitle) {
        store.addElement(pageId, {
          type: 'text', content: profile.seasonTitle,
          x: Math.round(contentW * 0.1), y: centerY, width: Math.round(contentW * 0.8), height: 50,
          fontFamily: headerFont, fontSize: 36, fontWeight: 300,
          textAlign: 'center', color: '#ffffff',
          letterSpacing: 2,
        });
      }
      if (profile.seasonDescription) {
        store.addElement(pageId, {
          type: 'text', content: profile.seasonDescription,
          x: Math.round(contentW * 0.2), y: centerY + 70, width: Math.round(contentW * 0.6), height: 60,
          fontFamily: bodyFont, fontSize: ds.fontSize ? ds.fontSize + 1 : 12, fontWeight: 'normal',
          textAlign: 'center', color: 'rgba(255,255,255,0.85)',
          lineHeight: 1.7,
        });
      }
    }
    if (pageType === 'front' || pageType === 'back') {
      const page = store.specialPages[pageId] || {};
      const hasImg = Boolean(page.heroImage);
      if (hasImg) {
        store.addElement(pageId, { type: 'image', src: page.heroImage, x: 0, y: 0, width: Math.round(contentW), height: Math.round(contentH) });
      }
      const txtColor = hasImg ? '#ffffff' : (ds.headerColor || '#1a1a1a');
      const subColor = hasImg ? 'rgba(255,255,255,0.85)' : (ds.cellColor || '#475569');
      const cx = Math.round(contentW * 0.1);
      const innerW = Math.round(contentW * 0.8);
      let y = Math.round(contentH * (pageType === 'front' ? 0.36 : 0.3));

      if (page.includeLogo !== false && profile.brandLogo) {
        const lw = 150, lh = 80;
        store.addElement(pageId, {
          type: 'image', src: profile.brandLogo,
          x: Math.round((contentW - lw) / 2), y: Math.max(0, y - lh - 18), width: lw, height: lh,
        });
      }

      if (pageType === 'front') {
        const eyebrow = page.frontEyebrow;
        const title = page.frontTitle || profile.brandName || profile.companyName;
        if (eyebrow) {
          store.addElement(pageId, { type: 'text', content: eyebrow, x: cx, y, width: innerW, height: 22, fontFamily: bodyFont, fontSize: 12, fontWeight: 500, textAlign: 'center', color: subColor, letterSpacing: 2 });
          y += 30;
        }
        if (title) {
          store.addElement(pageId, { type: 'text', content: title, x: cx, y, width: innerW, height: 52, fontFamily: headerFont, fontSize: 40, fontWeight: 300, textAlign: 'center', color: txtColor, letterSpacing: 1.5 });
        }
      } else {
        const heading = page.backHeading || 'Thank you';
        store.addElement(pageId, { type: 'text', content: heading, x: cx, y, width: innerW, height: 44, fontFamily: headerFont, fontSize: 32, fontWeight: 300, textAlign: 'center', color: txtColor });
        y += 70;
        if (page.backMessage) {
          store.addElement(pageId, { type: 'text', content: page.backMessage, x: Math.round(contentW * 0.2), y, width: Math.round(contentW * 0.6), height: 60, fontFamily: bodyFont, fontSize: ds.fontSize ? ds.fontSize + 1 : 12, textAlign: 'center', color: subColor, lineHeight: 1.7 });
          y += 80;
        }
        const addressLine = [profile.companyAddress, [profile.city, profile.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
        const contact = [profile.websiteUrl, addressLine].filter(Boolean).join('\n');
        if (contact) {
          store.addElement(pageId, { type: 'text', content: contact, x: cx, y, width: innerW, height: 44, fontFamily: bodyFont, fontSize: 11, textAlign: 'center', color: subColor, lineHeight: 1.6 });
          y += 50;
        }
        const socials = ['instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest'].map((k) => profile[k]).filter(Boolean);
        if (socials.length) {
          store.addElement(pageId, { type: 'text', content: socials.join('  ·  '), x: cx, y, width: innerW, height: 22, fontFamily: bodyFont, fontSize: 10, textAlign: 'center', color: subColor, letterSpacing: 1.5 });
        }
      }
    }
    // profileStore is read inside but intentionally not a dep — seeding reads
    // it lazily and must not re-run on every profile keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentStyles, contentW, contentH]);

  const handleScroll = useCallback(() => {
    const container = containerRef?.current;
    if (!container) return;
    const containerMid = container.scrollTop + container.clientHeight / 2;
    const pageElements = container.querySelectorAll('[data-page]');
    let closest = 1;
    let minDist = Infinity;
    pageElements.forEach((el) => {
      const elMid = el.offsetTop + el.offsetHeight / 2;
      const dist = Math.abs(elMid - containerMid);
      if (dist < minDist) { minDist = dist; closest = Number(el.dataset.page) + 1; }
    });
    onPageInfo?.((prev) => ({ ...prev, current: closest }));
  }, [containerRef, onPageInfo]);

  useEffect(() => {
    const el = containerRef?.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [containerRef, handleScroll]);

  const totalHeight = allPages.length * heightPx + (bareMode ? 0 : (allPages.length - 1) * PAGE_GAP);

  function handleEditingPageClick(e) {
    // Only deselect if clicking the page background, not an element
    if (e.target === e.currentTarget) {
      if (bgEditMode) return; // bg image handles its own clicks
      onSelectElement?.(null);
    }
  }

  function handleEditingPageDoubleClick(e) {
    if (e.target !== e.currentTarget) return;
    onBgDoubleClick?.();
  }

  function handleEditingContextMenu(e) {
    e.preventDefault();
    if (bgEditMode) return;
    const rect = editingPageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const canvasX = (e.clientX - rect.left) / zoom;
    const canvasY = (e.clientY - rect.top) / zoom;
    onContextMenu?.(canvasX, canvasY, e.clientX, e.clientY);
  }

  function handleEditingKeyDown(e) {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (bgEditMode) {
        e.preventDefault();
        onClearBackground?.();
        return;
      }
      if (selectedElementIds && selectedElementIds.length > 0) {
        e.preventDefault();
        onSelectElement?.(null, 'delete');
      }
      return;
    }
    if (e.key === 'Escape') {
      onSelectElement?.(null);
    }
  }

  return (
    <div
      ref={containerRef}
      className={bareMode
        ? "flex-1 bg-white flex flex-col items-stretch min-h-0"
        : "flex-1 preview-canvas p-8 overflow-auto flex flex-col items-center min-h-0" + (presentationMode ? "" : " pl-design-canvas")}
      onClick={onTextStyleClick}
    >
      {!isCards && !isGrid && !isEditorial && measuring && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${widthPx - pageMargin * 2}px`, visibility: 'hidden', overflow: 'visible' }}>
          <PreviewTable ref={measureRef} headers={headers} rows={rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
        </div>
      )}

      {/* Hidden measurement pass for Cards layout */}
      {isCards && measuring && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${widthPx - pageMargin * 2}px`, visibility: 'hidden', overflow: 'visible' }}>
          <PreviewCards ref={measureRef} headers={headers} rows={decoratedRows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
        </div>
      )}

      {/* Hidden measurement pass for Grid (Lookbook) layout */}
      {isGrid && measuring && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${widthPx - pageMargin * 2}px`, visibility: 'hidden', overflow: 'visible' }}>
          <PreviewGrid ref={measureRef} headers={headers} rows={decoratedRows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
        </div>
      )}

      <style>{`@page { size: ${size.width}mm ${size.height}mm; margin: 0; }${bareMode ? ` html,body{background:#fff;margin:0;padding:0;} #print-area{gap:0 !important;} [data-page]{box-shadow:none !important;} [data-page]:not(:last-child){break-after:page;page-break-after:always;}` : ''}`}</style>

      <div style={{ width: `${widthPx * zoom}px`, minHeight: `${totalHeight * zoom}px` }}>
        <div
          id="print-area"
          className="flex flex-col gap-8"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', width: `${widthPx}px` }}
        >
          {allPages.map((entry, i) => {
            const isEditing = entry.type === 'special' && entry.page?.id === editingPageId;
            const editingPage = isEditing ? specialPages[editingPageId] : null;
            // Front/Back are structured covers that are ALWAYS directly editable
            // in the document (no separate "Edit" mode) when in the editor.
            const isCover = entry.type === 'special' && (entry.page?.type === 'front' || entry.page?.type === 'back');
            const coverEditable = isCover && !bareMode && !!onEditPage;
            const bgPosX = editingPage?.bgPositionX ?? 50;
            const bgPosY = editingPage?.bgPositionY ?? 50;
            const bgOpacity = editingPage?.bgOpacity ?? 1;
            // Effective bg fit/zoom — live values while editing, persisted
            // values otherwise (so preview + PDF render identically).
            const bgFit = (isEditing ? editingPage : entry.page)?.bgFit || 'cover';
            const bgScale = (isEditing ? editingPage : entry.page)?.bgScale ?? 1;
            const bgFocusX = isEditing ? bgPosX : (entry.page?.bgPositionX ?? 50);
            const bgFocusY = isEditing ? bgPosY : (entry.page?.bgPositionY ?? 50);
            // Phase-2 crop overlay is strictly an edit-time layer. Never in
            // bare/print mode (bareMode never sets bgEditMode anyway) so the
            // print-safe render path stays exactly as Phase 1.
            const bgCropping = isEditing && bgEditMode && !bareMode
              && entry.type === 'special' && !!entry.page?.backgroundImage;

            return (
              <div
                key={entry.type === 'special' ? entry.page.id : `data-${entry.dataIndex}`}
                data-page={i}
                className="shadow-lg catalog-preview"
                data-style-target="margin" data-style-label="Page margins"
                style={{
                  width: `${widthPx}px`,
                  height: `${heightPx}px`,
                  // Special pages (templates, free-form) handle their own internal
                  // padding — the page wrapper goes full-bleed so backgrounds cover
                  // edge to edge. Data pages (product tables) use page margin.
                  padding: entry.type === 'special' ? 0 : `${pageMargin}px`,
                  // Lift the clip while cropping (Slides-style ghost) OR when
                  // this data page holds a single unit too tall to fit — let
                  // it bleed/continue rather than silently truncate.
                  overflow: (bgCropping || entry.oversized) ? 'visible' : 'hidden',
                  backgroundColor: (entry.type === 'special' && entry.page?.customBg)
                    || documentStyles?.catalogBgColor
                    || '#ffffff',
                  position: 'relative',
                }}
              >
                {/* Background image rendered as <img> so browser-direct print
                    (Cmd+P) includes it without the user having to enable
                    "Background graphics" — CSS background-images are skipped
                    when that option is off. data-page-bg tells compressOne to
                    leave this element alone (no canvas redraw → no aspect
                    distortion in the PDF). Explicit pixel width/height (not
                    100%) — Chrome's print pipeline letterboxes an absolutely-
                    positioned <img> with width:100%/height:100%+object-fit:cover,
                    even though the screen renders full-bleed. Fixed-pixel sizing
                    matches the page wrapper exactly and prints reliably. */}
                {entry.type === 'special' && entry.page.backgroundImage && !bgCropping && (
                  <img
                    src={entry.page.backgroundImage}
                    alt=""
                    data-page-bg="true"
                    width={Math.round(widthPx)}
                    height={Math.round(heightPx)}
                    onPointerDown={isEditing && bgEditMode ? (e) => onBgPointerDown?.(e, zoom) : undefined}
                    style={{
                      position: 'absolute',
                      top: 0, left: 0,
                      width: `${widthPx}px`,
                      height: `${heightPx}px`,
                      objectFit: bgFit,
                      objectPosition: `${bgFocusX}% ${bgFocusY}%`,
                      // Zoom on top of the base fit. transform is print-safe
                      // (renders in Chrome's PDF pipeline); transformOrigin
                      // tracks the pan focus so zooming stays centred on it.
                      transform: bgScale !== 1 ? `scale(${bgScale})` : undefined,
                      transformOrigin: `${bgFocusX}% ${bgFocusY}%`,
                      opacity: isEditing ? bgOpacity : (entry.page.bgOpacity ?? 1),
                      pointerEvents: isEditing && bgEditMode ? 'auto' : 'none',
                      cursor: isEditing && bgEditMode ? 'grab' : undefined,
                      zIndex: isEditing && bgEditMode ? 30 : 0,
                      outline: isEditing && bgEditMode ? '2px dashed #6366f1' : 'none',
                      outlineOffset: -2,
                    }}
                  />
                )}

                {/* Phase-2 Slides-style crop overlay (edit-only). */}
                {bgCropping && (
                  <BgCropOverlay
                    src={entry.page.backgroundImage}
                    pageWidthPx={widthPx}
                    pageHeightPx={heightPx}
                    naturalW={entry.page.bgNaturalWidth}
                    naturalH={entry.page.bgNaturalHeight}
                    bgFit={bgFit}
                    bgScale={bgScale}
                    posX={bgFocusX}
                    posY={bgFocusY}
                    opacity={bgOpacity}
                    zoom={zoom}
                    onChange={onBgCrop}
                  />
                )}

                {/* Bg edit hint */}
                {isEditing && bgEditMode && (
                  <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 40, pointerEvents: 'none' }}>
                    <span className="bg-black/70 text-white text-xs px-3 py-1.5 rounded-full">
                      {t('bgDragHint')}
                    </span>
                  </div>
                )}

                {/* Master header (on data pages) */}
                {entry.type === 'data' && documentStyles?.showHeader && (documentStyles.headerContent || documentStyles.headerLogoEnabled) && (
                  <div
                    data-style-target="page-header" data-style-label="Page header"
                    style={{
                      position: 'absolute', top: documentStyles.headerOffset ?? 4, left: pageMargin, right: pageMargin,
                      height: documentStyles.headerHeight || 24,
                      display: 'flex', alignItems: 'center',
                      justifyContent: documentStyles.headerLayout === 'space-between' ? 'space-between'
                        : documentStyles.headerLayout === 'left' ? 'flex-start'
                        : documentStyles.headerLayout === 'right' ? 'flex-end'
                        : 'center',
                      gap: '8px',
                      fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageElementColor || '#9ca3af',
                      zIndex: 2, borderBottom: '0.5px solid #e5e7eb',
                    }}
                  >
                    {documentStyles.headerLogoEnabled && brandLogo && (
                      <img
                        src={brandLogo}
                        alt=""
                        style={{
                          height: Math.min((documentStyles.headerHeight || 24) - 4, 20),
                          width: 'auto',
                          objectFit: 'contain',
                          flexShrink: 0,
                        }}
                      />
                    )}
                    {documentStyles.headerContent && (
                      <span style={{ letterSpacing: '0.04em' }}>{documentStyles.headerContent}</span>
                    )}
                  </div>
                )}

                {/* Master footer (on data pages) */}
                {entry.type === 'data' && documentStyles?.showFooter && documentStyles.footerContent && (
                  <div
                    data-style-target="page-footer" data-style-label="Page footer"
                    style={{
                      position: 'absolute',
                      bottom: documentStyles?.showPageNumbers
                        ? (documentStyles.pageNumberOffset ?? 8) + 18
                        : (documentStyles.footerOffset ?? 4),
                      left: pageMargin, right: pageMargin,
                      height: documentStyles.footerHeight || 24,
                      display: 'flex', alignItems: 'center',
                      justifyContent: documentStyles.footerLayout === 'left' ? 'flex-start'
                        : documentStyles.footerLayout === 'right' ? 'flex-end'
                        : 'center',
                      fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageElementColor || '#9ca3af',
                      zIndex: 2, borderTop: '0.5px solid #e5e7eb',
                    }}
                  >
                    {documentStyles.footerContent}
                  </div>
                )}

                {/* Page number */}
                {documentStyles?.showPageNumbers && (
                  <div
                    data-style-target="page-number" data-style-label="Page numbers"
                    style={{
                      position: 'absolute',
                      bottom: documentStyles.pageNumberOffset ?? 8,
                      left: documentStyles.pageNumberPosition === 'bottom-left' ? pageMargin : undefined,
                      right: documentStyles.pageNumberPosition === 'bottom-right' ? pageMargin : undefined,
                      ...(documentStyles.pageNumberPosition === 'bottom-center' || !documentStyles.pageNumberPosition
                        ? { left: 0, right: 0, textAlign: 'center' }
                        : {}),
                      fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageElementColor || '#9ca3af',
                      zIndex: 2,
                    }}
                  >
                    {documentStyles.pageNumberFormat === 'dash'
                      ? `— ${i + 1} —`
                      : documentStyles.pageNumberFormat === 'of-total'
                        ? `${i + 1} of ${allPages.length}`
                        : `${i + 1}`}
                  </div>
                )}

                {/* Spacing overlay */}
                {spacingMode && entry.type === 'data' && !isEditing && (
                  <SpacingOverlay
                    pageWidth={widthPx}
                    pageHeight={heightPx}
                    pageMargin={pageMargin}
                    imageTextGap={documentStyles?.imageTextGap ?? 10}
                    gridGap={isCards ? 12 : isGrid ? 24 : 0}
                    cardsPerRow={documentStyles?.cardsPerRow ?? 3}
                    productImageSize={documentStyles?.productImageSize ?? 140}
                    zoom={zoom}
                    onChangeMargin={(v) => onDocumentStyleChange?.({ pageMargin: v })}
                    onChangeImageTextGap={(v) => onDocumentStyleChange?.({ imageTextGap: v })}
                    onChangeProductImageSize={(v) => onDocumentStyleChange?.({ productImageSize: v })}
                  />
                )}

                {/* Rulers for editing page */}
                {isEditing && (
                  <>
                    <div style={{ position: 'absolute', top: -22, left: 0, zIndex: 10 }}>
                      <HorizontalRuler
                        widthMm={size.width}
                        zoom={1}
                        marginMm={(documentStyles?.pageMargin || 24) / MM_TO_PX}
                      />
                    </div>
                    <div style={{ position: 'absolute', top: 0, left: -22, zIndex: 10 }}>
                      <VerticalRuler
                        heightMm={size.height}
                        zoom={1}
                        marginMm={(documentStyles?.pageMargin || 24) / MM_TO_PX}
                      />
                    </div>
                  </>
                )}

                {/* Grid overlay */}
                {isEditing && showGrid && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      zIndex: 4,
                      backgroundImage: `
                        linear-gradient(rgba(99, 102, 241, 0.06) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(99, 102, 241, 0.06) 1px, transparent 1px)
                      `,
                      backgroundSize: `${10 * MM_TO_PX}px ${10 * MM_TO_PX}px`,
                    }}
                  />
                )}

                {/* Margin guides on editing page */}
                {isEditing && documentStyles?.pageMargin > 0 && (
                  <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 5 }}>
                    <div className="absolute border-b border-dashed border-indigo-200" style={{ top: pageMargin, left: 0, right: 0 }} />
                    <div className="absolute border-t border-dashed border-indigo-200" style={{ bottom: pageMargin, left: 0, right: 0 }} />
                    <div className="absolute border-r border-dashed border-indigo-200" style={{ left: pageMargin, top: 0, bottom: 0 }} />
                    <div className="absolute border-l border-dashed border-indigo-200" style={{ right: pageMargin, top: 0, bottom: 0 }} />
                  </div>
                )}

                {/* Page content */}
                {isEditing && (
                  (editingPage?.type === 'toc' && editingPage?.tocAutoGenerated) ||
                  ((editingPage?.type === 'brand' || editingPage?.type === 'season') && editingPage?.elements.length === 0) ||
                  // Front & Back are ONE structured cover each — never the empty
                  // free-element canvas. Render the interactive cover in place.
                  editingPage?.type === 'front' || editingPage?.type === 'back'
                ) ? (
                  /* Auto-generated content: show live preview with editing overlay */
                  <div
                    style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}
                  >
                    {editingPage.type === 'toc' && (
                      <TocAutoContent categories={tocCategories || []} documentStyles={documentStyles} categoryPageMap={categoryPageMap} pageColors={editingPage} />
                    )}
                    {editingPage.type === 'brand' && (
                      <BrandIntroContent documentStyles={documentStyles} pageColors={editingPage} />
                    )}
                    {editingPage.type === 'season' && (
                      <SeasonContent documentStyles={documentStyles} pageColors={editingPage} />
                    )}
                    {editingPage.type === 'front' && (
                      <FrontCoverContent documentStyles={documentStyles} pageColors={editingPage} editable zoom={zoom} />
                    )}
                    {editingPage.type === 'back' && (
                      <BackCoverContent documentStyles={documentStyles} pageColors={editingPage} editable zoom={zoom} />
                    )}
                    {/* Page color bar + editing indicator */}
                    <div className="absolute top-0 left-0 right-0" style={{ zIndex: 10 }}>
                      <PageColorBar pageId={editingPageId} />
                    </div>
                    <div
                      className="absolute top-10 right-3 flex items-center gap-2"
                      style={{ zIndex: 10 }}
                    >
                      {(editingPage.type === 'brand' || editingPage.type === 'season') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            convertAutoToElements(editingPageId, editingPage.type);
                          }}
                          className="text-[11px] text-white bg-indigo-500 hover:bg-indigo-600 px-2.5 py-1 rounded-full font-medium transition-colors"
                        >
                          Make editable
                        </button>
                      )}
                      <span className="text-[11px] text-indigo-500 bg-indigo-50 px-2.5 py-1 rounded-full font-medium">
                        {editingPage.type === 'toc'
                          ? (t('tocEditingHint') || 'Style via Design panel')
                          : 'Edit content in sidebar'}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); onEditPage?.(null); }}
                        className="text-[11px] text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded-full transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ) : isEditing ? (
                  <div
                    ref={editingPageRef}
                    tabIndex={0}
                    style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', outline: 'none' }}
                    onClick={handleEditingPageClick}
                    onDoubleClick={handleEditingPageDoubleClick}
                    onContextMenu={handleEditingContextMenu}
                    onKeyDown={handleEditingKeyDown}
                  >
                    {!bgEditMode && editingPage?.elements.filter((el) => !el.hidden).map((el) => (
                      <CanvasElement
                        key={el.id}
                        element={el}
                        selected={selectedElementIds?.includes(el.id) || false}
                        onSelect={onSelectElement}
                        onUpdate={onUpdateElement}
                        onMoveStart={onMoveStart}
                        onMoveEnd={onMoveEnd}
                        zoom={zoom}
                        editing={el.id === editingElementId}
                        onStartEdit={onStartTextEdit}
                        onStopEdit={onStopTextEdit}
                      />
                    ))}

                    {/* Snap guides */}
                    {guides?.map((g, gi) =>
                      g.axis === 'v' ? (
                        <div key={gi} style={{ position: 'absolute', left: g.pos, top: 0, width: 0, height: '100%', borderLeft: '1px dashed #f43f5e', pointerEvents: 'none', zIndex: 50 }} />
                      ) : (
                        <div key={gi} style={{ position: 'absolute', left: 0, top: g.pos, width: '100%', height: 0, borderTop: '1px dashed #f43f5e', pointerEvents: 'none', zIndex: 50 }} />
                      )
                    )}

                    {editingPage?.elements.length === 0 && !bgEditMode && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8' }}>
                        {editingPage.type === 'front' ? t('frontPageAddHint') : t('emptyPageAddHint')}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      position: 'relative', zIndex: 1, width: '100%', height: '100%',
                      // Covers are edited in place (objects handle their own
                      // clicks) — only the OTHER special pages click to enter
                      // their editor.
                      cursor: entry.type === 'special' && onEditPage && !isCover ? 'pointer' : undefined,
                    }}
                    onClick={entry.type === 'special' && onEditPage && !isCover ? (e) => {
                      // Identify the specific element clicked so edit mode opens
                      // with it pre-selected (intuitive direct manipulation),
                      // instead of dropping into the page unselected.
                      const elId = e.target.closest('[data-el-id]')?.dataset?.elId;
                      onEditPage(entry.page.id, elId || undefined);
                    } : undefined}
                    title={entry.type === 'special' && onEditPage && !isCover ? 'Click to edit' : undefined}
                    {...(entry.type === 'special' && entry.page?.type ? {
                      'data-style-target': `page-${entry.page.type}`,
                      'data-style-label': entry.page.type === 'front' ? 'Front page'
                        : entry.page.type === 'toc' ? 'Table of contents'
                        : entry.page.type === 'brand' ? 'Brand introduction'
                        : entry.page.type === 'season' ? 'Collection'
                        : entry.page.type === 'back' ? 'Back page'
                        : entry.page.type,
                    } : {})}
                  >
                    {entry.type === 'data' ? (
                      isEditorial ? (
                        <PreviewEditorial headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                      ) : isGrid ? (
                        <PreviewGrid headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                      ) : isCards ? (
                        <PreviewCards headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                      ) : (
                        <PreviewTable headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                      )
                    ) : (
                      <SpecialPagePreview page={entry.page} tocCategories={tocCategories} documentStyles={documentStyles} categoryPageMap={categoryPageMap} bareMode={bareMode} editable={coverEditable} zoom={zoom} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Presentation mode overlay */}
      {presentationMode && (
        <PresentationMode
          pages={allPages}
          size={size}
          onClose={onClosePresentation}
          startPage={0}
          renderPage={(idx) => {
            const entry = allPages[idx];
            if (!entry) return null;
            return (
              <div style={{ position: 'relative', width: '100%', height: '100%', padding: entry.type === 'special' ? 0 : `${pageMargin}px`, overflow: 'hidden', backgroundColor: (entry.type === 'special' && entry.page?.customBg) || documentStyles?.catalogBgColor || '#ffffff' }}>
                {/* Page background image (front/cover/brand pages). Mirrors the
                    editor render at top of file so presentation doesn't strip
                    the cover photo down to a blank canvas. */}
                {entry.type === 'special' && entry.page?.backgroundImage && (
                  <img
                    src={entry.page.backgroundImage}
                    alt=""
                    data-page-bg="true"
                    style={{
                      position: 'absolute',
                      top: 0, left: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: entry.page.bgFit || 'cover',
                      objectPosition: `${entry.page.bgFocusX ?? 50}% ${entry.page.bgFocusY ?? 50}%`,
                      transform: entry.page.bgScale && entry.page.bgScale !== 1 ? `scale(${entry.page.bgScale})` : undefined,
                      transformOrigin: `${entry.page.bgFocusX ?? 50}% ${entry.page.bgFocusY ?? 50}%`,
                      opacity: entry.page.bgOpacity ?? 1,
                      pointerEvents: 'none',
                      zIndex: 0,
                    }}
                  />
                )}
                {entry.type === 'data' ? (
                  isEditorial ? (
                    <PreviewEditorial headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                  ) : isGrid ? (
                    <PreviewGrid headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                  ) : isCards ? (
                    <PreviewCards headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                  ) : (
                    <PreviewTable headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                  )
                ) : (
                  <SpecialPagePreview page={entry.page} tocCategories={tocCategories} documentStyles={documentStyles} categoryPageMap={categoryPageMap} bareMode />
                )}
                {/* Master header */}
                {entry.type === 'data' && documentStyles?.showHeader && (documentStyles.headerContent || documentStyles.headerLogoEnabled) && (
                  <div style={{
                    position: 'absolute', top: 4, left: pageMargin, right: pageMargin, height: documentStyles.headerHeight || 24,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageElementColor || '#9ca3af',
                    borderBottom: '0.5px solid #e5e7eb',
                  }}>
                    {documentStyles.headerLogoEnabled && brandLogo && (
                      <img src={brandLogo} alt="" style={{ height: Math.min((documentStyles.headerHeight || 24) - 4, 20), width: 'auto', objectFit: 'contain' }} />
                    )}
                    {documentStyles.headerContent && <span style={{ letterSpacing: '0.04em' }}>{documentStyles.headerContent}</span>}
                  </div>
                )}
                {/* Page number */}
                {documentStyles?.showPageNumbers && (
                  <div style={{
                    position: 'absolute', bottom: 8,
                    ...(documentStyles.pageNumberPosition === 'bottom-center' || !documentStyles.pageNumberPosition ? { left: 0, right: 0, textAlign: 'center' } : {}),
                    left: documentStyles.pageNumberPosition === 'bottom-left' ? pageMargin : undefined,
                    right: documentStyles.pageNumberPosition === 'bottom-right' ? pageMargin : undefined,
                    fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageElementColor || '#9ca3af',
                  }}>
                    {documentStyles.pageNumberFormat === 'dash' ? `— ${idx + 1} —` : documentStyles.pageNumberFormat === 'of-total' ? `${idx + 1} of ${allPages.length}` : `${idx + 1}`}
                  </div>
                )}
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
