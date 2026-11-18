import { useEffect, useCallback, useMemo, useRef } from 'react';
import { useT } from '../../i18n/useI18n';
import PreviewTable from './PreviewTable';
import PreviewCards from './PreviewCards';
import PreviewGrid from './PreviewGrid';
import PreviewEditorial from './PreviewEditorial';
import SpecialPagePreview from './SpecialPagePreview';
import PresentationMode from './PresentationMode';
import SpacingOverlay from './SpacingOverlay';
import CanvasElement from './CanvasElement';
import BgCropOverlay from './BgCropOverlay';
import { pickRenderer } from '../../lib/layoutNormalize';
import { solidBackdrop } from '../../lib/backdropColor';
import { HorizontalRuler, VerticalRuler } from './Rulers';
import usePagination from './usePagination';
import useCardPagination from './useCardPagination';
import useGridPagination from './useGridPagination';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import { lifestyleBandConfig, resolveLifestyleImage, lifestylePanelBg } from '../../lib/lifestyleBand';
import useChapterPagination from './useChapterPagination';
import { hasChapterStyles } from '../../lib/chapters';
import { projectRowsForLang } from '../../utils/langVariants';
import { categoryColumnsOf } from '../../lib/categoryColumns';
import { furnitureColor } from '../../utils/contrast';
import PageElementsOverlay from './PageElementsOverlay';
import { rowAnchorPageId } from '../../lib/rowAnchorPages';
import { headerRuleInk } from './CategoryHeader';
import { specialPageHasContent } from '../../lib/specialPageContent';
import { nextFitStep } from '../../lib/fitRows';

const MM_TO_PX = 3.78;
const PAGE_GAP = 32;

// Renders the lifestyle band (miljöbild-zon) on one edge of a data page.
// Full-bleed to the page edge; an <img> when an image resolves, else a tonal
// panel so it never looks broken. Sits below product content (zIndex 0).
function LifestyleBand({ band, bandPx, image, ds }) {
  const isV = band.vertical;
  const pos = {
    position: 'absolute', zIndex: 0, overflow: 'hidden',
    ...(band.edge === 'left' ? { top: 0, left: 0, bottom: 0, width: bandPx } : {}),
    ...(band.edge === 'right' ? { top: 0, right: 0, bottom: 0, width: bandPx } : {}),
    ...(band.edge === 'top' ? { top: 0, left: 0, right: 0, height: bandPx } : {}),
    ...(band.edge === 'bottom' ? { bottom: 0, left: 0, right: 0, height: bandPx } : {}),
  };
  // A hairline rule between band and content, on the content-facing side.
  const ruleSide = { left: 'borderRight', right: 'borderLeft', top: 'borderBottom', bottom: 'borderTop' }[band.edge];
  return (
    <div style={{ ...pos, [ruleSide]: `1px solid ${ds.borderColor || 'rgba(0,0,0,0.06)'}` }}>
      {image ? (
        <img
          src={image}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <div style={{ width: '100%', height: '100%', backgroundColor: lifestylePanelBg(ds) }} />
      )}
      {band.scrim > 0 && (
        <div style={{
          position: 'absolute', inset: 0,
          background: isV
            ? `linear-gradient(${band.edge === 'left' ? 'to right' : 'to left'}, rgba(0,0,0,${band.scrim}), transparent 70%)`
            : `linear-gradient(${band.edge === 'top' ? 'to bottom' : 'to top'}, rgba(0,0,0,${band.scrim}), transparent 70%)`,
        }} />
      )}
    </div>
  );
}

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
    // Genomskinlighet blir SVART i en JPEG (Garbo&Friends PDF, 2026-11-05).
    // Att lämna bilden orörd bäddade in källan i full upplösning (37 MB för
    // 24 produkter). Måla i stället den färg läsaren ser bakom bilden under de
    // genomskinliga pixlarna och komprimera som vanligt (`solidBackdrop`).
    // Var 4:e pixel räcker — en genomskinlig bakgrund är tusentals pixlar.
    let hasAlpha = false;
    try {
      const d = ctx.getImageData(0, 0, targetW, targetH).data;
      for (let i = 3; i < d.length; i += 16) if (d[i] < 255) { hasAlpha = true; break; }
    } catch { return; }
    if (hasAlpha) {
      // Bara i ett produktkort är det säkert att det som syns bakom är
      // bildrutan. En genomskinlig logga på omslaget ligger över ett FOTO,
      // som är en egen <img> och inte en bakgrund: där lämnas källan orörd.
      if (!img.closest?.('[data-role="productCard"]')) return;
      const chain = [];
      for (let el = img; el; el = el.parentElement) {
        chain.push(getComputedStyle(el));
        if (el.hasAttribute?.('data-page')) break;
      }
      const backdrop = solidBackdrop(chain);
      if (!backdrop) return; // en bild eller toning bakom: källan bäddas in
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.globalCompositeOperation = 'source-over';
    }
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

/**
 * Sidhuvudet som upprepas på PRODUKTSIDORNA (aldrig specialsidorna) — logga,
 * fritext, linje. En katalogs vanligaste sidhuvud: märket uppe till vänster,
 * adressen till höger.
 *
 * 🔑 EN DEFINITION, BÅDA RENDERARNA (kortet `page-header-off-by-default`).
 * Sidhuvudet fanns i två kopior: redigeringsvyn läste `headerLayout` och
 * `headerOffset`, presentations-/utskriftsvyn hårdkodade `justifyContent:
 * 'center'` och `top: 4`. Justeringsreglaget och offset-reglaget gjorde alltså
 * ingenting i PDF:en — samma bortkopplade kontroll som redan bitit oss sex
 * gånger på ett dygn ([reference_disconnected_control]). Två kopior av samma
 * regel avviker alltid; det här är kopian som blev kvar.
 *
 * @param {boolean} selectable  redigeringsvyn sätter selekterings-attributen;
 *                              utskriftsvyn ska inte kunna markeras.
 */
function MasterPageHeader({ ds, brandLogo, pageMargin, selectable = false }) {
  if (!ds?.showHeader) return null;
  if (!ds.headerContent && !ds.headerLogoEnabled) return null;
  const logo = ds.headerLogoEnabled && brandLogo ? (
    <img
      src={brandLogo}
      alt=""
      style={{
        height: Math.min((ds.headerHeight || 24) - 4, 20),
        width: 'auto', objectFit: 'contain', flexShrink: 0,
      }}
    />
  ) : null;
  const text = ds.headerContent
    ? <span style={{ letterSpacing: '0.04em' }}>{ds.headerContent}</span>
    : null;
  const sel = selectable
    ? {
      'data-style-target': 'page-header', 'data-style-label': 'Page header',
      'data-element-id': 'page::header', 'data-role': 'pageHeader',
    }
    : {};
  return (
    <div
      {...sel}
      data-master-header
      style={{
        position: 'absolute', top: ds.headerOffset ?? 4, left: pageMargin, right: pageMargin,
        height: ds.headerHeight || 24,
        display: 'flex', alignItems: 'center',
        // `headerLogoPosition` var en DÖD NYCKEL fram till 2026-09-03: den
        // sattes i catalogDefaults och lästes ingenstans. Den betyder nu det
        // enda den kan betyda med två element — vilket av dem som kommer först.
        flexDirection: ds.headerLogoPosition === 'right' ? 'row-reverse' : 'row',
        justifyContent: ds.headerLayout === 'space-between' ? 'space-between'
          : ds.headerLayout === 'left' ? 'flex-start'
            : ds.headerLayout === 'right' ? 'flex-end'
              : 'center',
        gap: '8px',
        fontFamily: ds.fontFamily,
        fontSize: ds.pageElementFontSize || 9,
        color: ds.pageHeaderColor || ds.pageElementColor || '#9ca3af',
        zIndex: 2,
        // Ingen egen färg → neutralt mörkt bläck (`headerRuleInk`). Kapitlets
        // bläck var defaulten fram till 2026-11-05 och gav indigo i varje
        // katalog utan mall-override.
        borderBottom: ds.headerRule === false ? 'none' : `0.5px solid ${headerRuleInk(ds)}`,
      }}
    >
      {logo}
      {text}
    </div>
  );
}

export default function DocumentPreview({
  headers,
  rows: rowsInput,
  selectedColumns,
  size,
  zoom,
  containerRef,
  onPageInfo,
  tocCategories,
  documentStyles,
  onEditPage,
  // Drag a field on a card to reorder every card. Absent on the bare/PDF
  // mount and on the off-screen measuring pass, which keeps those two byte
  // -identical to each other (see useFieldDrag).
  onReorderField,
  fieldLabels,
  onFieldContextMenu,
  // Tabell-läget: dra en KOLUMNRUBRIK för att flytta kolumnen. Samma hook och
  // samma frånvaro-regel som onReorderField (Calle 2026-08-26: "verkar jag
  // inte kunna flytta om kolumner i Table läge" — det fanns inget drag alls).
  onReorderColumn,
  columnLabels,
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
  accessories,
  showGrid,
  onTextStyleClick,
  presentationMode,
  onClosePresentation,
  spacingMode,
  onDocumentStyleChange,
  bareMode,
  rightReserve = 0,
}) {
  const t = useT();
  const brandLogo = useProfileStore((s) => s.brandLogo);
  // Det specialsidornas innehåll avgörs av (specialPageHasContent).
  const seasonTitle = useProfileStore((s) => s.seasonTitle);
  const seasonSubtitle = useProfileStore((s) => s.seasonSubtitle);
  const seasonImage = useProfileStore((s) => s.seasonImage);
  const brandStoryText = useProfileStore((s) => s.brandStory);
  const brandImageSrc = useProfileStore((s) => s.brandImage);
  const brandNameText = useProfileStore((s) => s.brandName);
  const pageProfile = useMemo(() => ({
    seasonTitle, seasonSubtitle, seasonImage, brandStory: brandStoryText, brandImage: brandImageSrc, brandName: brandNameText,
  }), [seasonTitle, seasonSubtitle, seasonImage, brandStoryText, brandImageSrc, brandNameText]);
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

  // Fas 3 översättning: projicera raderna för aktivt katalog-språk. En bas-
  // beskrivningskolumn med en variant för valt språk renderar variantens text
  // i sin plats (fallback bas). Noll kostnad på enspråks-vägen (returnerar
  // rowsInput oförändrat). Allt nedströms (decoratedRows, grupperade entry.rows)
  // härleds från detta → hela katalogen följer språkvalet.
  const rows = useMemo(
    () => projectRowsForLang(headers, rowsInput, documentStyles?.catalogLang),
    [headers, rowsInput, documentStyles?.catalogLang],
  );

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

  // Reserve vertical space for master header + footer so paginators don't overflow
  const hasMasterHeader = !!(documentStyles?.showHeader && (documentStyles.headerContent || documentStyles.headerLogoEnabled));
  const hasMasterFooter = !!(documentStyles?.showFooter && documentStyles.footerContent);
  // 🔑 RESERVEN MÅSTE OCKSÅ FLYTTA INNEHÅLLET. Fram till 2026-11-01 drog
  // pagineringen av headerns höjd men sidans padding var bara pageMargin, så
  // med en smal marginal låg sidhuvudet (och dess linje) OVANPÅ produkt-
  // bilderna (Calle, Galo-importen). `headerPush` är hur långt innehållet
  // måste ned för att gå fritt från sidhuvudets underkant; 0 när huvudet
  // redan ryms i marginalen, så kataloger som såg rätt ut står still.
  // Reserven blir aldrig mindre än förut — pagineringen ändras inte där den
  // redan fungerade.
  const headerPush = hasMasterHeader
    ? Math.max(0, (documentStyles.headerOffset ?? 4) + (documentStyles.headerHeight || 24) + 8 - pageMargin)
    : 0;
  const footerPush = hasMasterFooter
    ? Math.max(0, (documentStyles.footerOffset ?? 4) + (documentStyles.footerHeight || 24) + 8 - pageMargin)
    : 0;
  const headerReserve = hasMasterHeader ? Math.max((documentStyles.headerHeight || 24) + 8, headerPush) : 0;
  const footerReserve = hasMasterFooter ? Math.max((documentStyles.footerHeight || 24) + 8, footerPush) : 0;

  // Lifestyle band (miljöbild-zon) — opt-in. Uniform footprint on every data
  // page: a vertical band narrows the measured/rendered content WIDTH, a
  // horizontal band reserves top/bottom HEIGHT (so paginators chunk correctly).
  // Editorial (one item per page, full bleed) opts out — the band there would
  // fight the hero. Brand-level fallback image = the cover / brand-page photo.
  // We feed `contentWidthPx` as each paginator's pageWidthPx so a vertical band
  // both reflows the measured DOM and retriggers measurement when it changes.
  const band = isEditorial ? null : lifestyleBandConfig(documentStyles);
  const bandPx = band ? Math.round((band.vertical ? widthPx : heightPx) * band.size) : 0;
  const brandFallback =
    specialPages?.front?.backgroundImage ||
    specialPages?.brand?.backgroundImage ||
    specialPages?.season?.backgroundImage ||
    null;
  const contentWidthPx = widthPx - pageMargin * 2 - (band?.vertical ? bandPx : 0);
  const reserveTop = headerReserve + (band && band.edge === 'top' ? bandPx : 0);
  const reserveBottom = footerReserve + (band && band.edge === 'bottom' ? bandPx : 0);
  // Per-product Card↔Row format overrides change item heights, so the
  // paginators must re-measure when the map changes.
  // Allt som ändrar en rads HÖJD utan att vara en egen hook-parameter måste in
  // här, annars mäts sidorna inte om. `thinChapterHeader` (R1) byter
  // kapitelrubrikens stil; mätt i prod 2026-11-05: växeln slog om rubrikerna men
  // sidorna stod kvar på 7 tills omladdning (sedan 4).
  // Bildformatet likaså: det byter radhöjden men var ingen hook-parameter, så
  // ett formatbyte i Design lämnade sidorna omätta (hittat 2026-11-05 när
  // `fit-three-rows` skulle byta format och mäta om).
  const formatSig = JSON.stringify(documentStyles?.productFormats || {})
    + `|thin:${documentStyles?.thinChapterHeader || ''}`
    + `|ratio:${documentStyles?.productImageRatio || ''}`;

  // Always call all hooks (React rules of hooks)
  const tablePagination = usePagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: contentWidthPx,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    productImageSize: documentStyles?.productImageSize ?? 40,
    hasImages: imageLookup?.hasProductImages,
    reserveTop,
    reserveBottom,
    formatSig,
    // Bandets behandling styr dess höjd även i tabell-läget sedan 2026-09-02 —
    // alltså måste sidorna mätas om när den byts.
    categoryHeaderStyle: documentStyles?.categoryHeaderStyle,
  });

  const cardPagination = useCardPagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: contentWidthPx,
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
    formatSig,
  });

  const gridPagination = useGridPagination({
    headers,
    rows: decoratedRows,
    selectedColumns,
    pageWidthPx: contentWidthPx,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    cardsPerRow: documentStyles?.cardsPerRow ?? 3,
    fontSize: documentStyles?.fontSize,
    headerFontSize: documentStyles?.headerFontSize,
    imageTextGap: documentStyles?.imageTextGap,
    categoryHeaderStyle: documentStyles?.categoryHeaderStyle,
    reserveTop,
    reserveBottom,
    formatSig,
  });

  // Editorial layout: one product per page, no complex pagination needed
  const editorialPagination = useMemo(() => ({
    pages: decoratedRows.filter(r => !r._groupHeader).map(r => [r]),
    measuring: false,
  }), [decoratedRows]);

  // KAPITEL MED EGEN FORM (chapter-scoped-layout). Aktiveras BARA när katalogen
  // faktiskt har kapitelstilar — utan dem rörs ingenting av dagens väg, varken
  // hookar, mätningar eller sidor. Editorial och tabell står utanför v1
  // (beslut (c)): de har egna paginerings-antaganden.
  const chapterMode = hasChapterStyles(documentStyles) && (isCards || isGrid);
  const chapterPagination = useChapterPagination({
    rows: decoratedRows,
    documentStyles,
    pageHeightPx: heightPx,
    pagePadding: pageMargin,
    reserveTop,
    reserveBottom,
    deps: `${contentWidthPx}|${formatSig}|${imageLookup?.hasProductImages ? 1 : 0}`,
    enabled: chapterMode,
  });

  const basePagination = isEditorial
    ? { ...editorialPagination, oversizedPages: [], measureRef: undefined }
    : isGrid
      ? gridPagination
      : isCards
        ? cardPagination
        : tablePagination;
  const { pages, oversizedPages, measuring, measureRef } = chapterMode ? chapterPagination : basePagination;

  // TRE PRODUKTRADER PER SIDA (kort `fit-three-rows`, Calle 2026-11-05). En färsk
  // import bär `fitRows: 'pending'`; här mäts hur många produktrader sidan rymmer,
  // och är det färre än tre tas minsta möjliga steg (bildformat, sedan kort per
  // rad) via samma setDocumentStyle som Design-kontrollerna. Ett steg i taget,
  // och nästa beslut väntar tills sidorna mätts om med det förra.
  // Bara i redigeraren: export och delning ritar det som redan är bestämt.
  const fitEnabled = !bareMode && !!onEditPage;
  // 🔑 VÄNTAN BÄR SITT MÅL (prodprov Björk 2026-11-05). Första versionen väntade
  // på en boolesk "ommätning kommer". Skrevs stilarna över innan ommätningen
  // (redigeraren laddar den sparade katalogen efter GENERERA) fick formatet
  // tillbaka sitt gamla värde, ingen ommätning kom, och regeln stod på
  // 'pending' för alltid. Nu minns väntan VILKET format den väntar på: är
  // formatet ett annat än det vi skrev har någon skrivit över oss, och vi
  // börjar om från det som står.
  const fitWait = useRef(null); // { sig, seen }
  const rowsPerPage = chapterMode ? null : isGrid ? gridPagination.rowsPerPage : isCards ? cardPagination.rowsPerPage : null;
  useEffect(() => {
    if (!fitEnabled || documentStyles?.fitRows !== 'pending') { fitWait.current = null; return; }
    if (measuring) { if (fitWait.current) fitWait.current.seen = true; return; }
    const sigNow = `${documentStyles.productImageRatio || ''}|${documentStyles.cardsPerRow ?? ''}`;
    if (fitWait.current) {
      if (fitWait.current.sig !== sigNow) fitWait.current = null; // överskrivet: börja om
      else if (!fitWait.current.seen) return; // inte ommätt än
      else fitWait.current = null;
    }
    const set = useCatalogPageStore.getState().setDocumentStyle;
    // Kapitel med egen form mäts per körning; regeln gäller dem inte i v1.
    if (chapterMode) { set({ fitRows: 'done' }); return; }
    const patch = nextFitStep(documentStyles, rowsPerPage);
    if (!patch) return;
    const ratio = patch.productImageRatio ?? documentStyles.productImageRatio;
    const perRow = patch.cardsPerRow ?? documentStyles.cardsPerRow;
    const sigNext = `${ratio || ''}|${perRow ?? ''}`;
    if (sigNext !== sigNow) fitWait.current = { sig: sigNext, seen: false };
    set(patch);
  }, [fitEnabled, measuring, rowsPerPage, documentStyles, chapterMode]);
  // Diagnostik för e2e och felsökning, aldrig ett villkor.
  try { if (fitEnabled) window.__produlogRows = { rowsPerPage, fit: documentStyles?.fitRows || null, step: documentStyles?.fitRowsStep ?? null }; } catch { /* ignore */ }
  // Vilken körnings stil varje datasida ska renderas med (kapitel-läget).
  const runOfPage = chapterMode ? chapterPagination.pageRuns : null;
  const stylesForDataPage = (dataIndex) => {
    if (!chapterMode) return documentStyles;
    const run = chapterPagination.runs[runOfPage?.[dataIndex] ?? -1];
    return run ? run.styles : documentStyles;
  };

  const allPages = useMemo(() => {
    const result = [];
    for (const entry of pageOrder) {
      if (entry.type === 'data') {
        for (let i = 0; i < pages.length; i++) {
          result.push({ type: 'data', dataIndex: i, rows: pages[i], oversized: !!oversizedPages?.[i] });
        }
      } else if (entry.type === 'special') {
        const page = specialPages[entry.id];
        // I export (PDF, delningslänk, presentation) skrivs en tänd men TOM
        // kollektions-/berättelsesida aldrig ut: i redigeraren bär den en
        // uppmaning att fyllas i, i ett utskick vore den en blank sida.
        if (page && page.enabled && (!bareMode || specialPageHasContent(page, pageProfile))) {
          result.push({ type: 'special', page });
        }
      }
    }
    return result;
  }, [pageOrder, specialPages, pages, oversizedPages, bareMode, pageProfile]);

  // Build category → page number map for TOC (both primary and subcategory)
  const categoryPageMap = useMemo(() => {
    const map = {};
    if (!tocCategories || tocCategories.length === 0) return map;
    // Find all category column indices
    // Delad detektering: en rolltaggad kolumn med fritt namn ("Rum") gav en
    // TOM sidkarta här, dvs TOC:en tappade sina sidnummer.
    const catColIndices = categoryColumnsOf(headers).map(({ index }) => index);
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
    // measuring följer med så sidräknaren kan visa "…" i stället för ett
    // felaktigt mellanantal medan stora kataloger pagineras (cowork R4
    // fynd 5: "Page 1 of 2" i sekunder innan 501 landade).
    onPageInfo?.((prev) => ({ ...prev, total: allPages.length, dataPageCount: pages.length, measuring }));
  }, [allPages.length, pages.length, measuring, onPageInfo]);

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
      data-bare-canvas={bareMode ? '' : undefined}
      className={bareMode
        ? "flex-1 bg-white flex flex-col items-stretch min-h-0"
        : "flex-1 preview-canvas p-8 overflow-auto flex flex-col items-center min-h-0" + (presentationMode ? "" : " pl-design-canvas")}
      onClick={onTextStyleClick}
      // Reserve the inspector's width in the page-centering even when it's
      // collapsed, so opening it on selection doesn't re-centre (and visibly
      // jump) the page under the cursor. Keeps the base p-8 (32px) right pad.
      //
      // 🔑 `safe center`, inte bara center (mätt 2026-08-26 i 1280 px brett
      // fönster): när sidan är BREDARE än utrymmet mellan panelerna centrerar
      // `align-items: center` den ändå — och spiller lika mycket åt båda håll.
      // Vänstra spillet ligger FÖRE scrollstarten och klipps av overflow-auto:
      // första kortkolumnens kant (och fältgreppet i dess marginal) hamnade
      // vid x=304 medan canvasen började vid 348 — oåtkomligt, hur man än
      // scrollar. `safe` faller tillbaka på start-justering exakt när
      // innehållet inte ryms, så allt går att nå med horisontell scroll; ryms
      // det centreras det precis som förut.
      style={bareMode
        ? undefined
        : { alignItems: 'safe center', ...(rightReserve ? { paddingRight: 32 + rightReserve } : null) }}
    >
      {!isCards && !isGrid && !isEditorial && measuring && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${contentWidthPx}px`, visibility: "hidden", overflow: "visible" }}>
          <PreviewTable ref={measureRef} liftLeadingChapters={false} headers={headers} rows={rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} />
        </div>
      )}

      {/* Hidden measurement pass for Cards layout */}
      {isCards && measuring && !chapterMode && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${contentWidthPx}px`, visibility: "hidden", overflow: "visible" }}>
          <PreviewCards ref={measureRef} headers={headers} rows={decoratedRows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} />
        </div>
      )}

      {/* Mätning per FORM-KÖRNING (kapitel med egen layout). En container per
          körning, renderad med körningens egen stil — annars hade måtten kommit
          från en annan layout än den sidan faktiskt får. */}
      {chapterMode && measuring && chapterPagination.runs.map((run, i) => (
        <div key={`run-${i}`} style={{ position: 'absolute', left: '-9999px', top: 0, width: `${contentWidthPx}px`, visibility: 'hidden', overflow: 'visible' }}>
          {pickRenderer(run.styles) === 'grid' ? (
            <PreviewGrid ref={chapterPagination.measureRefFor(i)} headers={headers} rows={run.rows} selectedColumns={selectedColumns} documentStyles={run.styles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} />
          ) : (
            <PreviewCards ref={chapterPagination.measureRefFor(i)} headers={headers} rows={run.rows} selectedColumns={selectedColumns} documentStyles={run.styles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} />
          )}
        </div>
      ))}

      {/* Hidden measurement pass for Grid (Lookbook) layout */}
      {isGrid && measuring && !chapterMode && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: `${contentWidthPx}px`, visibility: "hidden", overflow: "visible" }}>
          <PreviewGrid ref={measureRef} headers={headers} rows={decoratedRows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} />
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
            // Free (blank) pages are edited in place via the modeless overlay
            // (same system as covers), NOT the legacy CanvasElement edit mode —
            // so they get stable select-on-press + press-drag and never trap
            // clicks into the page-margin background. Hence excluded from isEditing.
            const isEditing = entry.type === 'special' && entry.page?.id === editingPageId && entry.page?.type !== 'free';
            const editingPage = isEditing ? specialPages[editingPageId] : null;
            // Pages whose content auto-composes (mirror of SpecialPagePreview's
            // dispatch) — these render a structured backdrop in edit mode and
            // never show the "Empty page" hint.
            const editingHasStructured = !!editingPage && (
              editingPage.type === 'front' || editingPage.type === 'back' ||
              editingPage.type === 'brand' || editingPage.type === 'season' || editingPage.type === 'proposal' ||
              (editingPage.type === 'toc' && editingPage.tocAutoGenerated)
            );
            // Structured special pages — Front/Back covers + the TOC / Brand /
            // Season auto-pages — are ALWAYS directly editable in place in the
            // document (no separate "Edit" mode): click selects, double-click
            // edits, drag moves. Only genuinely free-form pages still open the
            // element editor. `inlineEditable` also tells the wrapper NOT to
            // route a click into the (free-form) page-edit mode.
            const isInlineEditable = entry.type === 'special' && (
              entry.page?.type === 'front' || entry.page?.type === 'back' ||
              entry.page?.type === 'free' || entry.page?.type === 'proposal' ||
              (entry.page?.type === 'toc' && entry.page?.tocAutoGenerated) ||
              ((entry.page?.type === 'brand' || entry.page?.type === 'season') && (entry.page?.elements?.length ?? 0) === 0)
            );
            const inlineEditable = isInlineEditable && !bareMode && !!onEditPage;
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

            // Fria objekt på en PRODUKTSIDA. De bor inte på sidan (som är
            // härledd och byter innehåll vid ompaginering) utan på en RAD —
            // sentinelsidan `row::<rowId>` i specialPages. Sidan visar alltså
            // objekten för de rader som just nu ligger här; flyttar raden till
            // nästa sida följer objektet med. Se src/lib/rowAnchorPages.js.
            const rowAnchorPages = entry.type === 'data'
              ? (entry.rows || [])
                .map((r) => (r && r.id != null ? specialPages[rowAnchorPageId(r.id)] : null))
                .filter((p) => p && (p.elements || []).some((el) => !el.hidden))
              : [];

            // Lifestyle band — only on data pages. Image resolves per page
            // (auto = dominant category's lifestyle photo), footprint is
            // constant so pagination stays valid. Pad the band edge so product
            // content never overlaps the strip.
            const showBand = !!band && entry.type === 'data';
            const bandImage = showBand
              ? resolveLifestyleImage({ cfg: band, rows: entry.rows, headers, imageLookup, brandFallback })
              : null;
            const dataPad = `${pageMargin + headerPush + (showBand && band.edge === 'top' ? bandPx : 0)}px ${pageMargin + (showBand && band.edge === 'right' ? bandPx : 0)}px ${pageMargin + footerPush + (showBand && band.edge === 'bottom' ? bandPx : 0)}px ${pageMargin + (showBand && band.edge === 'left' ? bandPx : 0)}px`;

            return (
              <div
                key={entry.type === 'special' ? entry.page.id : `data-${entry.dataIndex}`}
                data-page={i}
                className="shadow-lg catalog-preview"
                data-style-target="margin" data-style-label="Page margins"
                {...(entry.type === 'special' ? { 'data-special-page-id': entry.page.id } : {})}
                {...(entry.type === 'data'
                  ? { 'data-element-id': 'page::page', 'data-role': 'page' }
                  : (entry.type === 'special' && ['front', 'back', 'brand', 'season', 'toc'].includes(entry.page?.type)
                    ? { 'data-element-id': `${entry.page.id}::cover`, 'data-role': 'cover' }
                    : {}))}
                style={{
                  width: `${widthPx}px`,
                  height: `${heightPx}px`,
                  // Special pages (templates, free-form) handle their own internal
                  // padding — the page wrapper goes full-bleed so backgrounds cover
                  // edge to edge. Data pages (product tables) use page margin,
                  // plus an extra inset on the lifestyle-band edge when enabled.
                  padding: entry.type === 'special' ? 0 : dataPad,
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
                {/* Lifestyle band (miljöbild-zon) — data pages only, behind content. */}
                {showBand && (
                  <LifestyleBand band={band} bandPx={bandPx} image={bandImage} ds={documentStyles} />
                )}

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
                {entry.type === 'data' && (
                  <MasterPageHeader ds={documentStyles} brandLogo={brandLogo} pageMargin={pageMargin} selectable />
                )}

                {/* Master footer (on data pages) */}
                {entry.type === 'data' && documentStyles?.showFooter && documentStyles.footerContent && (
                  <div
                    data-style-target="page-footer" data-style-label="Page footer"
                    data-element-id="page::footer" data-role="pageFooter"
                    style={{
                      position: 'absolute',
                      // Footer and page number are positioned INDEPENDENTLY —
                      // the footer sits at its own offset, so it can share the
                      // same baseline as an edge-positioned page number instead
                      // of being shoved above it.
                      bottom: documentStyles.footerOffset ?? 4,
                      left: pageMargin, right: pageMargin,
                      height: documentStyles.footerHeight || 24,
                      display: 'flex', alignItems: 'center',
                      justifyContent: documentStyles.footerLayout === 'left' ? 'flex-start'
                        : documentStyles.footerLayout === 'right' ? 'flex-end'
                        : 'center',
                      fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageFooterColor || documentStyles.pageElementColor || '#9ca3af',
                      zIndex: 2, borderTop: documentStyles.footerRule === false ? 'none' : `0.5px solid ${documentStyles.footerRuleColor || '#e5e7eb'}`,
                    }}
                  >
                    {documentStyles.footerContent}
                  </div>
                )}

                {/* Page number */}
                {documentStyles?.showPageNumbers && (
                  <div
                    data-style-target="page-number" data-style-label="Page numbers"
                    data-element-id="page::pageNumber" data-role="pageNumber"
                    style={{
                      position: 'absolute',
                      bottom: documentStyles.pageNumberOffset ?? 8,
                      left: documentStyles.pageNumberPosition === 'bottom-left' ? pageMargin : undefined,
                      right: documentStyles.pageNumberPosition === 'bottom-right' ? pageMargin : undefined,
                      ...(documentStyles.pageNumberPosition === 'bottom-center' || !documentStyles.pageNumberPosition
                        ? { left: 0, right: 0, textAlign: 'center' }
                        : {}),
                      fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageNumberColor || documentStyles.pageElementColor
                        // FALLBACKEN är härledd ur PAPPERET, inte hårdkodad. Ett fast
                        // #9ca3af gav 1.64–2.54:1 i 7 av 8 mallar — läsbart på skärm,
                        // borta i tryck, och en tryckt katalog är hela produktens syfte.
                        // furnitureColor behåller #9ca3af där det redan räcker (Luxury
                        // Noirs mörka duk) och sänker bara tonen där det inte gör det.
                        //
                        // MEN bara när bakgrunden VERKLIGEN är papperet. En SPECIALSIDA
                        // (omslag, säsong, brand, TOC) är en egen komponerad yta — omslagets
                        // mörka botten kommer från omslagsmotorns hjältebild, inte från
                        // page.backgroundImage, så ett villkor på DEN missade fallet och en
                        // mörk pappershärledd ton försvann rakt in i bilden (uppmätt 3.33).
                        // Känner vi sidans egen färg används den; annars den ljusa neutralen,
                        // som är det som läser på ett okänt foto. Användarens eget val rörs aldrig.
                        || (entry.type === 'special'
                          ? (entry.page?.customBg
                            ? furnitureColor(entry.page.customBg)
                            : '#9ca3af')
                          : furnitureColor(documentStyles.catalogBgColor || documentStyles.bgColor || '#ffffff')),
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

                {/* BAKOM-lagret. Ligger på zIndex 0 — efter sidbakgrunden i
                    DOM-ordning (alltså ovanpå den) men under innehållet, som
                    bär zIndex 1. Det är vad "Bakom innehållet" betyder: bakom
                    korten och mallens komposition, framför papperet. */}
                {!isEditing && (entry.type === 'data'
                  ? rowAnchorPages
                  : (entry.page?.elements?.length ? [entry.page] : [])
                ).map((p) => (
                  <div key={`back-${p.id}`} style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
                    <PageElementsOverlay
                      pageId={p.id}
                      elements={p.elements}
                      editable={!bareMode && !!onEditPage}
                      zoom={zoom}
                      layer="back"
                    />
                  </div>
                ))}

                {/* Page content. TOC / Brand / Season are structured auto-pages,
                    edited DIRECTLY in place (single click selects, double click
                    edits, drag moves) like the Front / Back covers — they never
                    enter a separate page-edit mode. Only genuinely free-form
                    pages use the element editor below. */}
                {isEditing ? (
                  <div
                    ref={editingPageRef}
                    tabIndex={0}
                    style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', outline: 'none' }}
                    onClick={handleEditingPageClick}
                    onDoubleClick={handleEditingPageDoubleClick}
                    onContextMenu={handleEditingContextMenu}
                    onKeyDown={handleEditingKeyDown}
                  >
                    {/* Structured auto-pages (covers, Brand, Season, auto-TOC) keep
                        their composed content visible as a static backdrop in the
                        element editor — free elements edit ON TOP. Without this,
                        entering edit mode (rail add/click, sidebar "edit page")
                        blanked the page: the editor renders only free elements,
                        and these pages auto-compose from the profile instead. */}
                    {!bgEditMode && editingHasStructured && (
                      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                        <SpecialPagePreview
                          page={{ ...editingPage, elements: [] }}
                          rows={rows} headers={headers} imageLookup={imageLookup}
                          tocCategories={tocCategories}
                          documentStyles={documentStyles}
                          categoryPageMap={categoryPageMap}
                          bareMode
                        />
                      </div>
                    )}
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

                    {editingPage?.elements.length === 0 && !bgEditMode && !editingHasStructured && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8' }}>
                        {t('emptyPageAddHint')}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      position: 'relative', zIndex: 1, width: '100%', height: '100%',
                      // Structured pages (covers + TOC/Brand/Season) are edited in
                      // place — their objects handle their own clicks. Only the
                      // OTHER (free-form) special pages click to enter their editor.
                      cursor: entry.type === 'special' && onEditPage && !isInlineEditable ? 'pointer' : undefined,
                    }}
                    onClick={entry.type === 'special' && onEditPage && !isInlineEditable ? (e) => {
                      // Identify the specific element clicked so edit mode opens
                      // with it pre-selected (intuitive direct manipulation),
                      // instead of dropping into the page unselected.
                      const elId = e.target.closest('[data-el-id]')?.dataset?.elId;
                      onEditPage(entry.page.id, elId || undefined);
                    } : undefined}
                    title={entry.type === 'special' && onEditPage && !isInlineEditable ? 'Click to edit' : undefined}
                    {...(entry.type === 'special' && entry.page?.type ? {
                      'data-style-target': `page-${entry.page.type}`,
                      'data-style-label': entry.page.type === 'front' ? 'Front page'
                        : entry.page.type === 'toc' ? 'Table of contents'
                        : entry.page.type === 'brand' ? 'Brand introduction'
                        : entry.page.type === 'season' ? 'Collection'
                        : entry.page.type === 'back' ? 'Back page'
                        : entry.page.type === 'proposal' ? 'Proposal'
                        : entry.page.type,
                    } : {})}
                  >
                    {entry.type === 'data' ? (
                      chapterMode ? (
                        pickRenderer(stylesForDataPage(entry.dataIndex)) === 'grid' ? (
                          <PreviewGrid headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={stylesForDataPage(entry.dataIndex)} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                        ) : (
                          <PreviewCards headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={stylesForDataPage(entry.dataIndex)} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                        )
                      ) : isEditorial ? (
                        <PreviewEditorial headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} />
                      ) : isGrid ? (
                        <PreviewGrid headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                      ) : isCards ? (
                        <PreviewCards headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                      ) : (
                        <PreviewTable headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderColumn={onReorderColumn} fieldLabels={columnLabels} />
                      )
                    ) : (
                      <SpecialPagePreview page={entry.page} tocCategories={tocCategories} documentStyles={documentStyles} categoryPageMap={categoryPageMap} bareMode={bareMode} editable={inlineEditable} zoom={zoom} rows={rows} headers={headers} imageLookup={imageLookup} />
                    )}
                  </div>
                )}

                {/* Radankrade fria objekt (produktsidor). Ligger UTANFÖR
                    innehållets padding-box så x/y är sidkoordinater, precis som
                    på en specialsida — och över innehållet (zIndex 3) eftersom
                    ett tillagt objekt ska synas. Containern är click-through;
                    bara objekten själva tar emot klick. */}
                {rowAnchorPages.map((p) => (
                  <div key={p.id} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none' }}>
                    <PageElementsOverlay
                      pageId={p.id}
                      elements={p.elements}
                      editable={!bareMode && !!onEditPage}
                      zoom={zoom}
                      layer="front"
                    />
                  </div>
                ))}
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
            const showBand = !!band && entry.type === 'data';
            const bandImage = showBand
              ? resolveLifestyleImage({ cfg: band, rows: entry.rows, headers, imageLookup, brandFallback })
              : null;
            const dataPad = `${pageMargin + headerPush + (showBand && band.edge === 'top' ? bandPx : 0)}px ${pageMargin + (showBand && band.edge === 'right' ? bandPx : 0)}px ${pageMargin + footerPush + (showBand && band.edge === 'bottom' ? bandPx : 0)}px ${pageMargin + (showBand && band.edge === 'left' ? bandPx : 0)}px`;
            return (
              <div style={{ position: 'relative', width: '100%', height: '100%', padding: entry.type === 'special' ? 0 : dataPad, overflow: 'hidden', backgroundColor: (entry.type === 'special' && entry.page?.customBg) || documentStyles?.catalogBgColor || '#ffffff' }}>
                {showBand && (
                  <LifestyleBand band={band} bandPx={bandPx} image={bandImage} ds={documentStyles} />
                )}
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
                    <PreviewGrid headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                  ) : isCards ? (
                    <PreviewCards headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderField={onReorderField} fieldLabels={fieldLabels} onFieldContextMenu={onFieldContextMenu} />
                  ) : (
                    <PreviewTable headers={headers} rows={entry.rows} selectedColumns={selectedColumns} documentStyles={documentStyles} imageLookup={imageLookup} skuColumnIndex={skuColumnIndex} accessories={accessories} onReorderColumn={onReorderColumn} fieldLabels={columnLabels} />
                  )
                ) : (
                  <SpecialPagePreview page={entry.page} tocCategories={tocCategories} documentStyles={documentStyles} categoryPageMap={categoryPageMap} bareMode rows={rows} headers={headers} imageLookup={imageLookup} />
                )}
                {/* Radankrade objekt — inerta men positionerade, så en
                    presentation visar samma sida som editorn och PDF:en. */}
                {entry.type === 'data' && (entry.rows || [])
                  .map((r) => (r && r.id != null ? specialPages[rowAnchorPageId(r.id)] : null))
                  .filter((p) => p && (p.elements || []).some((el) => !el.hidden))
                  .map((p) => (
                    <div key={p.id} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none' }}>
                      <PageElementsOverlay pageId={p.id} elements={p.elements} editable={false} zoom={1} />
                    </div>
                  ))}
                {/* Master header — samma komponent som redigeringsvyn. Den här
                    vägen hårdkodade tidigare center + top:4, så justering och
                    offset gjorde ingenting i presentation och PDF. */}
                {entry.type === 'data' && (
                  <MasterPageHeader ds={documentStyles} brandLogo={brandLogo} pageMargin={pageMargin} />
                )}
                {/* Page number */}
                {documentStyles?.showPageNumbers && (
                  <div style={{
                    position: 'absolute', bottom: 8,
                    ...(documentStyles.pageNumberPosition === 'bottom-center' || !documentStyles.pageNumberPosition ? { left: 0, right: 0, textAlign: 'center' } : {}),
                    left: documentStyles.pageNumberPosition === 'bottom-left' ? pageMargin : undefined,
                    right: documentStyles.pageNumberPosition === 'bottom-right' ? pageMargin : undefined,
                    fontFamily: documentStyles.fontFamily, fontSize: documentStyles.pageElementFontSize || 9, color: documentStyles.pageNumberColor || documentStyles.pageElementColor
                        // FALLBACKEN är härledd ur PAPPERET, inte hårdkodad. Ett fast
                        // #9ca3af gav 1.64–2.54:1 i 7 av 8 mallar — läsbart på skärm,
                        // borta i tryck, och en tryckt katalog är hela produktens syfte.
                        // furnitureColor behåller #9ca3af där det redan räcker (Luxury
                        // Noirs mörka duk) och sänker bara tonen där det inte gör det.
                        //
                        // MEN bara när bakgrunden VERKLIGEN är papperet. En SPECIALSIDA
                        // (omslag, säsong, brand, TOC) är en egen komponerad yta — omslagets
                        // mörka botten kommer från omslagsmotorns hjältebild, inte från
                        // page.backgroundImage, så ett villkor på DEN missade fallet och en
                        // mörk pappershärledd ton försvann rakt in i bilden (uppmätt 3.33).
                        // Känner vi sidans egen färg används den; annars den ljusa neutralen,
                        // som är det som läser på ett okänt foto. Användarens eget val rörs aldrig.
                        || (entry.type === 'special'
                          ? (entry.page?.customBg
                            ? furnitureColor(entry.page.customBg)
                            : '#9ca3af')
                          : furnitureColor(documentStyles.catalogBgColor || documentStyles.bgColor || '#ffffff')),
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
