import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { rowsWithValue } from '../../lib/customizer/customLine';
import useZoom from '../../hooks/useZoom';
import useResizable from '../../hooks/useResizable';
import useGoogleFonts from '../../hooks/useGoogleFonts';
import usePageEditor from '../../hooks/usePageEditor';
import useCoverNudge from '../../hooks/useCoverNudge';
import useFreeObjectKeys from '../../hooks/useFreeObjectKeys';
import useMarqueeSelect from '../../hooks/useMarqueeSelect';
import { resolveFreeEls, distribute as distributeEls, align as alignEls } from '../../lib/arrangeFreeObjects';
import { categoryColumnsOf } from '../../lib/categoryColumns';
import { groupingToGroupBy, groupByToGrouping, chapterComparator } from '../../lib/grouping';
import ImageRecoveryOverlay from './ImageRecoveryOverlay';
import useImageFailures from '../../store/useImageFailures';
import CatalogContextMenu from './CatalogContextMenu';
import TryThisCard from '../onboarding/TryThisCard';
import { openProductImages } from '../../lib/openImages';
import { applyLayoutChoice } from '../../lib/layoutNormalize';
import SiteImagePicker from '../images/SiteImagePicker';
import useImageLookup from '../../hooks/useImageLookup';
import useAutoCutout from '../../hooks/useAutoCutout';
import useUndoRedo from '../../hooks/useUndoRedo';
import { registerUndoImpl, takeCoalescedUndoSnapshot } from '../../lib/undoBus';
import PanelEdge, { PANEL_EDGE_W } from './PanelEdge';
import { scopeOfStylePatch, pickRevealTarget, scrollPreviewToPage, pageVisibility } from '../../lib/previewReveal';
import { menuTargetOf } from '../../lib/selectionToMenu';
import { trackActivation } from '../../lib/activation';
import TemplateAppliedToast from './TemplateAppliedToast';
import TemplateTrialBar from './TemplateTrialBar';
import { cancelTrial } from '../../lib/templateTrial';
import useIsMobile from '../../hooks/useIsMobile';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useSyncStore from '../../store/useSyncStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { hydrateSelectedColumns, installSelectedColumnsMirror } from '../../lib/catalogColumnsDoc';
import { collectValidIds } from '../../lib/catalogOverrides';
import { collectionColumnIndex, parseCollections, uniqueCollections } from '../../lib/collectionColumns';
import { accessoryColumnIndex, buildAccessoryMap } from '../../lib/accessoryColumns';
import { useT } from '../../i18n/useI18n';
import useProfileStore from '../../store/useProfileStore';
import useCatalogsStore from '../../store/useCatalogsStore';
import ToolbarContent from './ToolbarContent';
import EditorAppBar from './EditorAppBar';
import EditorInspector from './EditorInspector';
import CatalogRoot from './inspector/CatalogRoot';
import ShapeInspector from './ShapeInspector';
import CatalogSelectionStyles from './CatalogSelectionStyles';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { rememberOrder, reinsertAt } from '../../lib/columnOrderMemory';
import useCatalogVisibility from '../../store/useCatalogVisibility';
import { skuColumnIndex as findSkuColumnIndex, isKeyCatalogColumn, nameColumnIndex as pickNameColumnIndex, reorderCardFields, pruneCardNoise } from '../../utils/cardColumns';
import { isLangVariant, availableCatalogLangs, activeLangVisibility, findLangVariantIndex } from '../../utils/langVariants';
import DocumentPreview from './DocumentPreview';
import GenerationSummaryRail from './GenerationSummaryRail';
import ReadinessGauge from './ReadinessGauge';
import ClickToEditNudge from './ClickToEditNudge';
import PreviewToolbar from './PreviewToolbar';
import CanvasContextMenu from './CanvasContextMenu';
import AddImageDialog from './AddImageDialog';
import ImageReplaceDialog from './ImageReplaceDialog';
import PageRail from './PageRail';
import ReviewMode from './ReviewMode';
import CatalogMobile from './CatalogMobile';
import TemplatesGallery from './TemplatesGallery';
import { autoPickImageFolders } from '../../utils/autoPopulate';
import { deriveCategories } from '../../utils/deriveCategories';
import ExportDialog from './ExportDialog';
import SaveAsTemplateModal from './SaveAsTemplateModal';
import { categoryMetaKey } from '../../lib/categoryMetaKeys';
import { rowAnchorPageId, isRowAnchorPageId } from '../../lib/rowAnchorPages';
import { findFreeElement, rowIdFromElementId, parentOf } from './inspector/helpers';
import { readCardFieldOrder } from '../../lib/cardFieldOrderBus';
import { CATALOG_TEMPLATES } from '../../data/catalogTemplates';

// Är något markerat inuti det som just dolts? (adressen innehåller kolumnen eller raden)
const selectionIn = (needle) => useCatalogSelectionStore.getState().selected.some((x) => String(x.id || '').includes(needle));
import { resolveTemplateCardFields } from '../../lib/templateCardFields';

const MM_TO_PX = 3.78;
// Object roles the right-click context menu acts on.
const FREE_ROLES_CP = ['freeText', 'freeShape', 'freeImage'];
const COVER_ROLES_CP = ['pageTitle', 'pageEyebrow', 'pageDescription', 'pageContact', 'pageLogo', 'coverDivider'];
// Kortets fält — de roller Alt+↑/↓ flyttar.
const CARD_FIELD_ROLES = ['productName', 'productPrice', 'productMeta', 'productDesc'];

// Vilken STORE-sida en fysisk sida i DOM:en motsvarar. Specialsidor bär sitt id
// direkt; en produktsida är härledd och har inget eget id — den representeras av
// sin FÖRSTA rad (radankaret), det enda som överlever en ompaginering.
function pageIdOfNode(pageNode) {
  if (!pageNode) return null;
  const special = pageNode.getAttribute('data-special-page-id');
  if (special) return special;
  const rowNode = pageNode.querySelector('[data-element-id^="row-"]');
  const rowId = rowNode ? rowIdFromElementId(rowNode.getAttribute('data-element-id')) : null;
  return rowId != null ? rowAnchorPageId(rowId) : null;
}

// Vad ett klick på canvasen säger om VILKEN sida användaren arbetar på.
const UNDO_PROFILE_KEYS = [
  'brandStory', 'brandImage', 'tagline',
  'seasonTitle', 'seasonSubtitle', 'seasonImage', 'seasonDescription', 'seasonBgColor',
  'headingFont', 'bodyFont', 'brandColors',
];

function anchorFromNode(node) {
  const pageNode = node?.closest?.('[data-page]');
  if (!pageNode) return null;
  const special = pageNode.getAttribute('data-special-page-id');
  if (special) return { kind: 'special', id: special, dataIndex: null, firstRowId: null };
  const rowNode = pageNode.querySelector('[data-element-id^="row-"]');
  return {
    kind: 'data',
    id: null,
    dataIndex: Number(pageNode.getAttribute('data-page')),
    firstRowId: rowNode ? rowIdFromElementId(rowNode.getAttribute('data-element-id')) : null,
  };
}

export default function CatalogPage({ forceBare = false } = {}) {
  const t = useT();
  const navigate = useNavigate();
  const bare = forceBare || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('bare') === '1');
  const { headers, rows, categoryImages, categoryDescriptions } = useTableStore();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const specialPages = useCatalogPageStore((s) => s.specialPages);

  // Undo/Redo for catalog page store.
  //
  // 🔑 `catalogSelectedColumns` ÄR MED, trots att den bor i en ANNAN store.
  // Cowork (allvarligt, 2026-08-27): "Hide this field — Category" lämnade
  // Ångra-knappen grå. Fältet är inte en preferens i praktiken — att dölja det
  // ändrar VARJE kort på VARJE sida, alltså precis den sortens katalogbreda
  // regel som måste gå att ta tillbaka med ett klick. Datat FLYTTAS inte hit
  // (sju payload-vägar bär uiPrefs som det är); historiken läser och skriver
  // bara båda stores i samma ögonblicksbild, så de kan inte glida isär.
  //
  // `_nextId` är också med: den gamla store-stacken bar den, och utan den kan
  // en ångrad sid-tillägg återanvända ett id som fortfarande refereras.
  const { snapshot, undo, redo, canUndo, canRedo } = useUndoRedo(
    useCallback(() => {
      const { specialPages, pageOrder, _nextId, documentStyles, overrides } = useCatalogPageStore.getState();
      const { catalogSelectedColumns } = useUiPrefsStore.getState();
      // Profilens fält som ritas i katalogen (texter på Brand story och kollektionssidan,
      // varumärkets typsnitt och färger) hör till samma ångra (kort undo-covers-text-and-brand).
      // Loggan är inte med: den är stor och byts inte från katalogen.
      const p = useProfileStore.getState();
      const profile = {};
      for (const k of UNDO_PROFILE_KEYS) profile[k] = p[k];
      return { specialPages, pageOrder, _nextId, documentStyles, overrides, catalogSelectedColumns, profile };
    }, []),
    useCallback((state) => {
      const { catalogSelectedColumns, profile, ...pageState } = state;
      if (profile) useProfileStore.getState().restoreFromUndo(profile);
      useCatalogPageStore.getState().restoreFromUndo(pageState);
      // setPref persisterar uiPrefs på sitt eget sätt — gå via den publika
      // vägen i stället för att skriva nyckeln här (skyddsräcke 1).
      useUiPrefsStore.getState().setPref('catalogSelectedColumns', catalogSelectedColumns ?? null);
    }, [])
  );

  // Storen (och därmed de ~20 ställen som redan kallar `snapshot()`) pekas mot
  // den här historiken. Se src/lib/undoBus.js för varför det behövdes.
  useEffect(() => registerUndoImpl({ snapshot, undo, redo }), [snapshot, undo, redo]);

  // Vilka typsnittsfamiljer ska hämtas från Google Fonts?
  //
  // Förut listades bara `fontFamily` + `headerFontFamily`. Alla ROLL-familjer —
  // nameFontFamily, priceFontFamily, descFontFamily, metaFontFamily,
  // eyebrowFontFamily, columnHeaderFontFamily och sidrollernas — samlades INTE
  // in. En roll som pekade på en TREDJE familj begärdes därför aldrig och
  // renderades med systemfallback: användaren väljer "Playfair" för priset i
  // Inspektorn, ser namnet stå kvar i väljaren, och texten ritas i något annat.
  // Ingen varning, inget som säger emot. Ingen mall utlöste det (alla åtta råkar
  // använda samma två familjer överallt), men Inspektorns FontPicker,
  // brand-ingest och nya mallar kan alla sätta en avvikande familj.
  //
  // Listan HÄRLEDS nu ur nycklarnas form i stället för att räknas upp — en ny
  // roll-familj täcks automatiskt i stället för att tyst falla utanför, vilket
  // är exakt så den här luckan uppstod. `[Ff]ontFamily$` fångar både
  // `fontFamily` och alla `xxxFontFamily`.
  const fontsInUse = useMemo(() => {
    const fonts = new Set();
    for (const [key, value] of Object.entries(documentStyles || {})) {
      if (value && typeof value === 'string' && /[Ff]ontFamily$/.test(key)) fonts.add(value);
    }
    // Fria element på specialsidor bär sin egen familj.
    for (const page of Object.values(specialPages)) {
      for (const el of page.elements || []) {
        if (el.fontFamily) fonts.add(el.fontFamily);
      }
    }
    return [...fonts];
  }, [documentStyles, specialPages]);

  useGoogleFonts(fontsInUse);

  const catalogSelectedColumns = useUiPrefsStore((s) => s.catalogSelectedColumns);
  const setPref = useUiPrefsStore((s) => s.setPref);

  // Katalogen äger sitt kolumnval (kort `catalog-owns-its-columns`): läs in
  // det när datat är synkat (så inget lokalt gammalt skrivs över molnets), och
  // igen när katalogens val eller tabellens kolumner ändras.
  const synced = useSyncStore((s) => s.synced);
  const selectedColumnIds = documentStyles?.selectedColumnIds;
  useEffect(() => { installSelectedColumnsMirror(); }, []);
  useEffect(() => {
    if (!synced && !useWorkspaceStore.getState().isGuest) return;
    hydrateSelectedColumns();
  }, [synced, selectedColumnIds, headers]);

  // Auto-detect columns when prefs store has null (first visit).
  // Image-library columns are now first-class citizens — they can be
  // selected and will contribute the card's hero image.
  const selectedColumns = useMemo(() => {
    const allIndices = headers.map((_, i) => i);
    if (catalogSelectedColumns !== null) {
      return catalogSelectedColumns.filter((i) => i < headers.length);
    }
    // 🔑 EN FJÄRDE HANDRULLAD NAMNLISTA, borttagen 2026-08-25. Listan hette
    // ['name','namn','product','size','storlek','price','pris','sku','artikelnr']
    // och saknade `produktnamn` — en synonym NAME_PATTERNS täckt hela tiden.
    // Följden var värre än en felaktig kortrubrik: namnkolumnen valdes aldrig
    // in i katalogen ALLS, så renderaren fick bara SKU att titulera med och
    // gjorde det korrekt givet vad den fick. Mätt på en riktig Google-feed
    // (kolumnerna SKU · Produktnamn · Pris): varje kort hette "NB-201".
    //
    // Att felsöka det i renderaren leder fel — det är samma två-bilder-av-datat
    // -klass som redan kostat fyra gånger, och botemedlet är detsamma varje
    // gång: läs ur cardColumns kanon i stället för att skriva en lista till.
    // Regeln bor nu i cardColumns (isKeyCatalogColumn) där ett test når den.
    // Språkvariant-kolumner ("Beskrivning (ES)") hålls UTANFÖR katalogens
    // auto-valda kolumner — de renderas via språkväljaren i bas-kolumnens plats,
    // aldrig som en egen extra rad.
    const textIndices = allIndices.filter((i) => headers[i]?.type !== 'image-library' && !isLangVariant(headers[i]));
    // Price columns go through the canon (isPriceHeader) instead of exact name
    // match — Swedish sheets say "Utpris"/"Rek. pris", which the old list
    // missed, yielding catalogs with no price at all. Wholesale/purchase-price
    // columns (Inpris/Grossistpris) are deliberately NOT auto-shown: they only
    // render via the per-link linesheet swap, never by default.
    const keyIndices = textIndices.filter((i) => isKeyCatalogColumn(headers[i]));
    // Hjälten är kolumnen med rollen `main` — inte den som råkar stå först.
    //
    // 🔑 MÄTT 2026-09-07 (Calle, goatlane via URL-import): "det verkade vara fel
    // sorts bildkolumn som var aktiverad som start … behövde aktivera en annan
    // bildkolumn och då funkade bilderna". Raden här tog FÖRSTA bildkolumnen
    // efter POSITION och struntade i `imageRole`, som feed-adaptern redan sätter
    // korrekt (`Bild` → main, `Fler bilder` → angle, KNOWN_TYPES i googleFeed).
    // Vann `Fler bilder` blev kortets hjälte en cell som ofta bär FLERA URL:er
    // (eller är tom) — alltså en trasig bild, alltså bokstavscirkel. Renderaren
    // gjorde rätt på fel indata: "First selected image column wins" (PreviewCards:113).
    //
    // Rollen är känd sedan importen. Att inte läsa den var att kasta bort svaret.
    const imageIndices = allIndices.filter((i) => headers[i]?.type === 'image-library');
    const firstImage = imageIndices.find((i) => (headers[i]?.imageRole || 'main') === 'main')
      ?? imageIndices[0];
    const base = keyIndices.length >= 2 ? keyIndices : textIndices;
    // Colour-swatch columns are display data (the chips), so always surface
    // them even when we fell back to the curated key-column set.
    const colorsIndices = allIndices.filter((i) => headers[i]?.type === 'colors' && !base.includes(i));
    // Rensa bort nyckelkolumner som ändå är brus PÅ ETT KORT: artikelnumret när
    // ett riktigt namn finns, och varje prisspalt efter den första (compare-at).
    // Mätt på goatlane.com 2026-09-03 — se pruneCardNoise. Körs EFTER
    // >= 2-fallbacken ovan så urvalslogiken är oförändrad; det här tar bara bort
    // brus ur den mängd som redan valts.
    const withColors = pruneCardNoise(headers, [...base, ...colorsIndices], { minimal: documentStyles?.cardDensity === 'minimal' });
    return firstImage != null ? [firstImage, ...withColors] : withColors;
  }, [catalogSelectedColumns, headers, documentStyles?.cardDensity]);

  // Fas 3: språk katalogen kan visas i = original + varje översatt variant.
  const catalogLangs = useMemo(() => availableCatalogLangs(headers, t('catalogLangOriginal')), [headers, t]);

  const activeLang = documentStyles?.catalogLang || '';

  // Keep selectedColumns in sync when headers are added/removed
  // Only remove invalid indices — do NOT auto-add new columns (that would override user's choice)
  const headerCount = headers.length;
  const prevHeaderCount = useRef(headerCount);
  useEffect(() => {
    if (catalogSelectedColumns === null) return; // auto-detect mode, no sync needed
    if (headerCount === prevHeaderCount.current) return; // no change
    prevHeaderCount.current = headerCount;

    const valid = catalogSelectedColumns.filter((i) => i < headerCount);
    if (valid.length !== catalogSelectedColumns.length) {
      setPref('catalogSelectedColumns', valid);
    }
  }, [headerCount, catalogSelectedColumns, setPref]);

  // useCallback så att handtag som beror på den (handleReorderColumn) inte
  // byter identitet varje render — react-hooks/exhaustive-deps flaggade det.

  const setSelectedColumns = useCallback((val) => {
    const next = typeof val === 'function' ? val(selectedColumns) : val;
    setPref('catalogSelectedColumns', next);
  }, [selectedColumns, setPref]);

  // 🔑 VAD SOM ÄR MED I KATALOGEN ÄR DOKUMENTDATA (kort
  // `catalog-exclude-product-is-document-data`, 2026-11-05). Filtren i
  // Design → Produkter (kategori, kollektion, enskild produkt) låg i useState:
  // förhandsvisningen lydde, men en omladdning glömde dem och PDF-renderaren
  // (en färsk webbläsare) såg dem aldrig — de tio produkter Calle valde bort ur
  // Björk & Berries låg kvar i PDF:en. Nu bor valet i documentStyles.productFilter
  // via setDocumentStyle, samma väg som grupperingen (grouping-is-document-data):
  // editorn, delningslänken, PDF:en och ångra läser EN sanning.
  //
  // Form: { categories: { [headerId]: string[] }, collections: string[] | null,
  // excluded: rowId[] }. `collections: null` = orört (allt passerar), en tom
  // lista = visa inget — samma semantik som förut ([[decision_multi_collection]]).
  const productFilter = documentStyles?.productFilter || null;
  const categoryFilters = useMemo(() => productFilter?.categories || {}, [productFilter]);
  const collectionFilter = productFilter?.collections ?? null;
  const excludedProductIds = useMemo(() => new Set(productFilter?.excluded || []), [productFilter]);
  // Kort custom-save-points-to-catalog: kolumner som måste ha ett värde (Custom-linjen = "Custom har ett värde").
  const presentFilter = useMemo(() => productFilter?.present || [], [productFilter]);
  const writeProductFilter = useCallback((patch) => {
    const cur = useCatalogPageStore.getState().documentStyles?.productFilter || {};
    setDocumentStyle({ productFilter: { categories: {}, collections: null, excluded: [], ...cur, ...patch } });
  }, [setDocumentStyle]);
  // Tipsraden `catalog-missing-images` (fresh-start-images-reflektion): till
  // Bilder med bara de som saknar bild, eller tabellen tills bilderna finns.
  // Registret skickar händelser; sidan äger navigering och skrivning.
  useEffect(() => {
    const toImages = (e) => openProductImages(navigate, { onlyMissing: !!e.detail?.onlyMissing });
    const toLayout = (e) => {
      const layout = e.detail?.layout;
      if (layout !== 'table' && layout !== 'visual') return;
      setDocumentStyle(applyLayoutChoice(useCatalogPageStore.getState().documentStyles, layout));
    };
    window.addEventListener('produlog:open-images', toImages);
    window.addEventListener('produlog:catalog-layout', toLayout);
    return () => {
      window.removeEventListener('produlog:open-images', toImages);
      window.removeEventListener('produlog:catalog-layout', toLayout);
    };
  }, [navigate, setDocumentStyle]);
  const setCategoryFilters = useCallback((next) => {
    const cur = useCatalogPageStore.getState().documentStyles?.productFilter?.categories || {};
    writeProductFilter({ categories: typeof next === 'function' ? next(cur) : next });
  }, [writeProductFilter]);
  const setCollectionFilter = useCallback((values) => {
    writeProductFilter({ collections: values == null ? null : [...values] });
  }, [writeProductFilter]);
  const setExcludedProductIds = useCallback((next) => {
    writeProductFilter({ excluded: [...(next || [])] });
  }, [writeProductFilter]);
  // Vad visas från inspektorn (kort insp-what-then-how, steg 1): samma två
  // vägar som Filter-menyn, inget nytt sparas. Kolumner som döljs härifrån
  // listas med Visa igen under sessionen; Filter-menyn har dem alltid.
  const columnOrderMemory = useUiPrefsStore((s) => s.catalogColumnOrderMemory);
  const [hiddenHere, setHiddenHere] = useState([]);
  const inspectorVisibility = useMemo(() => ({
    selectedColumns,
    excludedProductIds,
    hiddenColumns: hiddenHere.filter((i) => !selectedColumns.includes(i) && i < headers.length),
    hideColumn: (index) => {
      if (selectedColumns.filter((c) => c !== index).length === 0) return; // tömmer aldrig katalogen helt
      snapshot?.();
      setPref('catalogColumnOrderMemory', rememberOrder(columnOrderMemory, selectedColumns));
      setSelectedColumns(selectedColumns.filter((c) => c !== index));
      setHiddenHere((h) => (h.includes(index) ? h : [...h, index]));
      // Avmarkera bara när det markerade försvann (fliken Vad visas står kvar
      // på produkten man klickat, Calle 2026-12-11).
      if (selectionIn(`::col-${headers[index]?.id}`)) useCatalogSelectionStore.getState().clear();
    },
    showColumn: (index) => {
      snapshot?.();
      setSelectedColumns(reinsertAt(columnOrderMemory, selectedColumns, index));
      setHiddenHere((h) => h.filter((i) => i !== index));
    },
    hideProduct: (rowId) => {
      snapshot?.();
      setExcludedProductIds([...excludedProductIds, rowId]);
      if (selectionIn(`row-${rowId}::`)) useCatalogSelectionStore.getState().clear();
    },
    showProduct: (rowId) => {
      snapshot?.();
      setExcludedProductIds([...excludedProductIds].filter((id) => id !== rowId));
    },
    // Grupperna i fliken Vad visas: samma väg som Filter-menyns kategorival.
    categoryFilters,
    setCategory: (headerId, values) => {
      snapshot?.();
      setCategoryFilters((prev) => ({ ...prev, [headerId]: values }));
      useCatalogSelectionStore.getState().clear();
    },
  }), [selectedColumns, excludedProductIds, hiddenHere, headers, categoryFilters, setCategoryFilters, columnOrderMemory, setPref, setSelectedColumns, setExcludedProductIds, snapshot]);
  // Ytans högerklicksmeny läser samma handlingar (bara i editorn).
  useEffect(() => {
    useCatalogVisibility.setState({ v: inspectorVisibility });
  }, [inspectorVisibility]);
  useEffect(() => () => useCatalogVisibility.setState({ v: null }), []);
  const removePresentFilter = useCallback((headerId) => {
    const cur = useCatalogPageStore.getState().documentStyles?.productFilter?.present || [];
    writeProductFilter({ present: cur.filter((id) => id !== headerId) });
  }, [writeProductFilter]);

  const [size, setSize] = useState({
    width: 210,
    height: 297,
    template: 'A4',
    landscape: false,
  });

  const [pageInfo, setPageInfo] = useState({ current: 1, total: 0 });

  // Kapitelindelningen är DOKUMENTDATA (documentStyles.grouping), inte lokal
  // state. Panelen talar fortfarande kolumnINDEX — översättningen sker här, i
  // ETT seam, så LayoutPanel och renderaren är orörda. Se src/lib/grouping.js
  // för varför den bor i documentStyles och nycklas på roll.
  const groupBy = useMemo(
    () => groupingToGroupBy(documentStyles?.grouping, headers),
    [documentStyles?.grouping, headers],
  );
  const setGroupBy = useCallback((next) => {
    const value = typeof next === 'function' ? next(groupBy) : next;
    setDocumentStyle({ grouping: groupByToGrouping(value, headers) });
  }, [groupBy, headers, setDocumentStyle]);

  // F6 + kategori-översättning: is the active language actually visible? A
  // translation projects onto its base column's slot, so if that column is
  // neither a rendered card column NOR the active grouping column (whose values
  // surface as group headers), the switch does nothing. Show a notice with a
  // one-click "reveal the base column" fix instead of a silent no-op.
  const langNotice = useMemo(() => {
    const groupBaseIdx = groupBy.enabled
      ? [groupBy.columnIndex, groupBy.secondaryColumnIndex].filter((i) => i != null)
      : [];
    const vis = activeLangVisibility(headers, selectedColumns, activeLang, groupBaseIdx);
    if (!vis.hidden) return null;
    return {
      note: t('catalogLangHiddenNote'),
      revealLabel: t('catalogLangReveal', vis.baseName),
      onReveal: () => setSelectedColumns((prev) => {
        const cur = Array.isArray(prev) ? prev : [];
        const add = vis.baseIndexes.filter((i) => !cur.includes(i));
        return add.length ? [...cur, ...add] : cur;
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headers, selectedColumns, activeLang, groupBy, t]);

  const [editingPageId, setEditingPageId] = useState(null);
  // + Lägg till → Bild öppnar tre dörrar (bibliotek/uppladdning/URL) i stället
  // för filväljaren direkt — kort `add-image-from-library`.
  const [addImageOpen, setAddImageOpen] = useState(false);
  // Right-click context menu for catalog objects ({ x, y, id, role } | null).
  const [objMenu, setObjMenu] = useState(null);
  // When the user clicks a specific element on a special page in preview, we
  // enter edit mode AND pre-select that element so the toolbar immediately
  // shows its controls — instead of dropping them into edit mode unselected
  // (which felt like the click was "stolen" by page-level settings).
  const [pendingSelectId, setPendingSelectId] = useState(null);
  const handleEditPage = useCallback((pageId, elId) => {
    setEditingPageId(pageId);
    setPendingSelectId(elId || null);
  }, []);
  // Dragging a field on a card reorders EVERY card — it is a catalog rule, not
  // a per-card one. Snapshot first so one Cmd+Z puts it back, and store the
  // explicit id order the renderer computed (catalog-direct-manipulation).
  const handleReorderField = useCallback((ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    useCatalogPageStore.getState().snapshot();
    setDocumentStyle({ cardFieldOrder: ids });
  }, [setDocumentStyle]);
  const fieldLabels = useMemo(() => ({ reorder: t('fieldDragReorder') }), [t]);

  // Tabell-läget: dra en kolumnrubrik → flytta kolumnen. Tabellens ordning ÄR
  // catalogSelectedColumns (inte cardFieldOrder som korten använder), och
  // samma väg som vänstermenyns kolumnlista skriver — en sanning, inte två.
  // Calle 2026-08-26: "verkar jag inte kunna flytta om kolumner i Table läge"
  // — det fanns inget drag alls på canvasen i tabell-läget.
  const handleReorderColumn = useCallback((fromCi, toCi) => {
    const cur = [...selectedColumns];
    const from = cur.indexOf(fromCi);
    const to = cur.indexOf(toCi);
    if (from === -1 || to === -1 || from === to) return;
    const [moved] = cur.splice(from, 1);
    cur.splice(to, 0, moved);
    useCatalogPageStore.getState().snapshot();
    setSelectedColumns(cur);
  }, [selectedColumns, setSelectedColumns]);
  const columnLabels = useMemo(() => ({ reorder: t('columnDragReorder') }), [t]);

  // Right-click a field ON THE PAGE and get the controls that used to live only
  // in the sidebar. Everything here routes through the SAME public actions the
  // panels use — no parallel path (guardrail 1).
  // `order` = den effektiva fältordningen renderaren just ritade, skickad med
  // av PreviewCards/PreviewGrid. Den härleds ALDRIG här: menyn och draget
  // måste arbeta i samma lista, annars betyder "Flytta upp" något annat än
  // att dra ett steg uppåt.
  const [fieldMenu, setFieldMenu] = useState(null); // { ci, x, y, order }
  const handleFieldContextMenu = useCallback((ci, x, y, order, at = null) => {
    const elementId = at?.elementId || null;
    // Markeringen rörs INTE här: ett markerat kort tar fältens högerklick
    // (mätt 2026-12-11, field-menu-move), så menyn bär själv båda Dölj.
    setFieldMenu({ ci, x, y, order: Array.isArray(order) ? order : [], elementId, rowId: at?.rowId ?? null });
  }, []);
  const fieldMenuRowId = useMemo(() => {
    const slug = fieldMenu?.rowId != null ? String(fieldMenu.rowId) : /^row-(.+?)::/.exec(fieldMenu?.elementId || '')?.[1];
    return slug == null ? null : (rows.find((r) => String(r.id) === slug)?.id ?? null);
  }, [fieldMenu, rows]);
  const fieldMenuItems = useMemo(() => {
    if (!fieldMenu) return [];
    const ci = fieldMenu.ci;
    const name = headers[ci]?.name || '';
    const setOrder = (v) => {
      useCatalogPageStore.getState().snapshot();
      setDocumentStyle({ cardFieldOrder: v });
    };

    // Vägen runt greppet — och den enda vägen alls för den som inte kan
    // använda mus (kortet `cowork-field-menu-move-up-down`). Samma utfall som
    // ett drag: reorderCardFields byter plats och lämnar en id-lista.
    const order = fieldMenu.order;
    const at = order.indexOf(ci);
    const moveBy = (delta) => {
      const target = order[at + delta];
      if (target === undefined) return;
      useCatalogPageStore.getState().snapshot();
      setDocumentStyle({ cardFieldOrder: reorderCardFields(order, headers, ci, target) });
    };

    return [
      {
        label: t('wsHideNamed', name),
        // Samma väg som inspektorns Dölj kolumnen (kort insp-what-then-how):
        // ångra, platsminnet och raden "Dold: … · Visa igen".
        // Att dölja ett fält träffar varje kort på varje sida och syns inte
        // som en markering någonstans — det är den ändring som allra mest
        // behöver en väg tillbaka (Cowork: "den enda faktiskt oåterkalleliga
        // känslan i hela passet").
        fn: () => inspectorVisibility.hideColumn(ci),
      },
      ...(fieldMenuRowId != null ? [{ label: t('wsHideProduct'), fn: () => inspectorVisibility.hideProduct(fieldMenuRowId) }] : []),
      { label: t('ctxMoveFieldUp'), disabled: at <= 0, fn: () => moveBy(-1) },
      { label: t('ctxMoveFieldDown'), disabled: at === -1 || at >= order.length - 1, fn: () => moveBy(1) },
      { divider: true },
      { label: `${t('inspFieldOrder')}: ${t('inspFieldSmart')}`, fn: () => setOrder('smart') },
      { label: `${t('inspFieldOrder')}: ${t('inspFieldTable')}`, fn: () => setOrder('table') },
      { divider: true },
      { label: t('ctxProducts'), fn: () => navigate('/') },
    ];
  }, [fieldMenu, headers, setDocumentStyle, t, navigate, inspectorVisibility, fieldMenuRowId]);

  const [replaceImageTarget, setReplaceImageTarget] = useState(null);
  const [inspectorImageTarget, setInspectorImageTarget] = useState(null);
  const [showExport, setShowExport] = useState(false);
  // Right gutter: the Inspector is selection-aware. When nothing is
  // selected it adds little value, so it auto-collapses and the gutter
  // hosts a slim vertical page filmstrip instead (deliberate handoff
  // deviation — see memory). 'auto' follows selection; 'open'/'closed'
  // are manual overrides that reset to 'auto' on the next selection change.
  // Vad som är markerat i KATALOGEN (inte i sidredigeraren). Används för att
  // peka ut var saken styrs i vänstermenyn — se src/lib/selectionToMenu.js.
  const primarySel = useCatalogSelectionStore((s) => s.selected[0] || null);
  // 'auto' = följ selektionen. Ett SPARAT läge betyder att användaren själv
  // valt en gång, och då startar vi explicit — annars hade auto-läget öppnat
  // Inspektorn igen direkt efter varje omladdning, och "fäll ihop" hade bara
  // hållit tills man laddade om.
  const [drawer, setDrawer] = useState(() => {
    const saved = useUiPrefsStore.getState().editorPanels?.inspectorOpen;
    return typeof saved === 'boolean' ? (saved ? 'open' : 'closed') : 'auto';
  });
  const [showApplyToast, setShowApplyToast] = useState(false);
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  // Full-catalog template apply stashes a complete prior state here (incl.
  // _nextId + size, which useUndoRedo doesn't track) for a correct one-step Undo.
  const fullApplyPriorRef = useRef(null);
  const applyToastTimerRef = useRef(null);
  const [previewMode, setPreviewMode] = useState('desktop');
  // Avfärdad bild-återhämtningsruta: tyst tills NYA fel inträffar. En ruta man
  // inte kan bli av med är värre än tystnaden den ersatte.
  const [imgRecoveryOff, setImgRecoveryOff] = useState(false);
  const imgFailCount = useImageFailures((st) => Object.keys(st.failed).length);
  useEffect(() => { if (imgFailCount === 0) setImgRecoveryOff(false); }, [imgFailCount]);

  // Apply a whole-catalog (Custom) template: restore pages/order/overrides/
  // style/size, tag the active marker, and offer a complete one-step Undo.
  function applyFullTemplate(tpl) {
    const cat = tpl?.catalog;
    if (!cat) return;
    const store = useCatalogPageStore.getState();
    fullApplyPriorRef.current = { ...store.getCatalogSnapshot(), size };
    store.loadCatalogState({
      ...cat,
      documentStyles: { ...cat.documentStyles, templateId: tpl.id },
    });
    if (cat.size) setSize(cat.size);
    setShowApplyToast(true);
    clearTimeout(applyToastTimerRef.current);
    applyToastTimerRef.current = setTimeout(() => setShowApplyToast(false), 6000);
  }

  // Direction B editor chrome: app-bar Mode toggle. 'design' = the editor;
  // 'data' navigates to the table route (functional today); 'review' shows
  // a placeholder until Phase 7. Doc name is local/cosmetic for now.
  const [mode, setMode] = useState('design');
  const [docName, setDocName] = useState('');
  const brandName = useProfileStore((s) => s.brandName);
  const isDemo = typeof window !== 'undefined' && window.location.pathname.startsWith('/demo');
  // Multi-catalog: the app-bar name IS the active catalog's name, persisted in
  // the catalog registry (useCatalogsStore). Seed from there; fall back to the
  // brand-derived name ("Acme Catalog") so a fresh/default catalog is never a
  // cold "Untitled catalog". Editing the field renames the active catalog.
  const catalogsList = useCatalogsStore((s) => s.catalogs);
  const activeCatalogId = useCatalogsStore((s) => s.activeId);
  const renameCatalog = useCatalogsStore((s) => s.renameCatalog);
  const activeCatalogName = (catalogsList.find((c) => c.id === activeCatalogId)?.name || '').trim();
  const docNameSeeded = useRef(false);
  useEffect(() => {
    if (docNameSeeded.current || docName) return;
    const seed = (!isDemo && activeCatalogName)
      || (brandName && brandName.trim() ? `${brandName.trim()} Catalog` : '');
    if (seed) {
      setDocName(seed);
      docNameSeeded.current = true;
    }
  }, [brandName, docName, activeCatalogName, isDemo]);
  const handleDocNameChange = useCallback((v) => {
    setDocName(v);
    if (!isDemo && activeCatalogId) renameCatalog(activeCatalogId, v);
  }, [isDemo, activeCatalogId, renameCatalog]);
  // The "Data" mode toggle leaves the editor for the dedicated /tables page —
  // bulk/structural data work lives there; the right inspector handles single
  // products in-context. (The in-editor mini data drawer was removed to avoid
  // a second, lesser table implementation.)
  const handleModeChange = useCallback((m) => {
    if (m === 'data') {
      navigate(isDemo ? '/demo' : '/');
      return;
    }
    setMode(m);
  }, [navigate, isDemo]);

  // 🔑 BORTTAGEN 2026-11-06 (kort `insp-root-as-start`): Design-läget
  // auto-markerade produktsidorna (7d3be1c) så att Layout syntes direkt. Roten
  // "Hela katalogen" har nu egen Layout-rad, och ett förval användaren aldrig
  // gjort ljög i brödsmulan. Editorn öppnar utan markering = roten.

  // Listen for Export button in top nav
  useEffect(() => {
    const handler = () => setShowExport(true);
    window.addEventListener('produlog:open-export', handler);
    return () => window.removeEventListener('produlog:open-export', handler);
  }, []);

  // "Bilder från din sajt" (`mood-image-chooser`). Rutan monteras HÄR, inte i
  // bildpanelen som äger raden: panelen finns bara medan dragspelssektionen är
  // öppen, och tips-kortet (capability `site-images`) måste kunna öppna rutan
  // även när den är stängd. En mount-punkt, ett event, ingen drift.
  const [showSiteImages, setShowSiteImages] = useState(false);
  const [clickNudgeOn, setClickNudgeOn] = useState(false);
  useEffect(() => {
    const handler = () => setShowSiteImages(true);
    window.addEventListener('produlog:open-site-images', handler);
    return () => window.removeEventListener('produlog:open-site-images', handler);
  }, []);
  // Kalkylarksuppmaningen (capability `fill-from-spreadsheet`). Filväljaren
  // öppnas HÄR, synkront i klickets gest: webbläsaren vägrar öppna den efter
  // en navigering. Filen läses och lämnas till tabellsidan, som visar sin
  // vanliga kolumngranskning, samma väg som tabellens egen CSV-import.
  useEffect(() => {
    const handler = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const root = window.location.pathname.startsWith('/demo') ? '/demo' : '/';
          navigate(root, { state: { importCsv: String(reader.result || ''), importName: file.name } });
        };
        reader.readAsText(file);
      };
      input.click();
    };
    window.addEventListener('produlog:pick-spreadsheet', handler);
    return () => window.removeEventListener('produlog:pick-spreadsheet', handler);
  }, [navigate]);
  const [showGrid, setShowGrid] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [spacingMode, setSpacingMode] = useState(false);
  const isMobile = useIsMobile();
  // Auto-detect first product image folder
  const imageFolders = useImageStore((s) => s.folders);
  const productImageType = useUiPrefsStore((s) => s.catalogProductImageType);
  const categoryImageType = useUiPrefsStore((s) => s.catalogCategoryImageType);

  function setProductImageType(val) { setPref('catalogProductImageType', val); }
  function setCategoryImageType(val) { setPref('catalogCategoryImageType', val); }

  // Autopopulation engine (Pillar C): on first visit, coverage-score the
  // image library against the product table and wire the best product +
  // category source folders automatically — "Slides-easy, but smarter".
  // Respects an explicit user clear ([] = intentional, don't override);
  // null/undefined = never set → auto-detect.
  // 🔑 INGEN ENGÅNGSSPÄRR (kort catalog-images-autodetect-latch, 2026-12-01).
  // Förut kördes kopplingen en gång per besök: nollade sedan en import, en
  // demo-seed eller guiden pekaren stod katalogen med bokstavsringar trots
  // ett fullt bibliotek. Nu kopplas den om varje gång en pekare är tom.
  // Effekten skriver bara när den hittar en mapp, så den kan inte loopa.
  useEffect(() => {
    if (!imageFolders || imageFolders.length === 0) return;
    const needP = productImageType === null || productImageType === undefined;
    const needC = categoryImageType === null || categoryImageType === undefined;
    if (!needP && !needC) return;

    const skuIdx = headers.findIndex((h) => h.type === 'sku' || /sku|art\.?nr|artikel/i.test(h.name));
    const skus = skuIdx >= 0 ? rows.map((r) => (r.cells[skuIdx] ?? '').trim()).filter(Boolean) : [];
    const categories = deriveCategories(headers, rows).map((c) => c.name);

    const { productFolderIds, categoryFolderIds } = autoPickImageFolders(imageFolders, skus, categories);
    if (needP && productFolderIds.length > 0) setProductImageType(productFolderIds);
    if (needC && categoryFolderIds.length > 0) setCategoryImageType(categoryFolderIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setters are stable zustand actions, intentionally not in deps.
  }, [imageFolders, headers, rows, productImageType, categoryImageType]);

  // catalogImageRole = per-catalog "which role should the library prefer for each SKU".
  // Defaults to 'main' (legacy behaviour). Editable in Content tab → Columns → Images.
  const imageLookup = useImageLookup(productImageType, categoryImageType, documentStyles?.catalogImageRole || 'main');

  const autoCutout = useAutoCutout(!!documentStyles.autoCutout);

  // SKU-kolumnen via delade SKU_PATTERNS (cardColumns är kanon) — den lokala
  // exakt-match-listan ('sku'/'artikelnr') missade "Artikel" och gav ◇ i
  // stället för artikelnummer-initial i bildfallbacken (cowork R7 fynd 2).
  const skuColumnIndex = useMemo(() => findSkuColumnIndex(headers), [headers]);

  const { zoom, zoomIn, zoomOut, resetZoom: _resetZoom, setZoom, bindPinchZoom } = useZoom(1.0);
  // Panelkanten gör allt: klick fäller ihop, drag ändrar bredd, och BÅDA
  // sparas (`editorPanels`) så panelerna kommer tillbaka där de lämnades.
  // SIDOR-listen längst till vänster. Min-bredden är inte godtycklig: 72 px är
  // vad som krävs för att en miniatyr + dess kant ska rymmas, och drar man
  // smalare än så tolkar useResizable det som "bort med den" (SNAP_MARGIN).
  const pageRailPanel = useResizable({ initial: 92, min: 72, max: 240, prefKey: 'pageRail' });
  const inspectorPanel = useResizable({
    initial: 280, min: 180, max: 480, invert: true, prefKey: 'inspector', defaultOpen: true,
    // Inspektorn följer selektionen (`drawer: 'auto'`) tills användaren själv
    // rör kanten. Då blir hennes val explicit och slutar bli överkört av nästa
    // klick i katalogen — annars hade en hopfälld panel poppat upp igen direkt.
    onOpenChange: (next) => setDrawer(next ? 'open' : 'closed'),
  });
  // Kanten skickas som en NOD in i panelen, så det
  // finns exakt en PanelEdge per panel och den ser likadan ut utfälld som
  // hopfälld.
  const pageRailEdge = {
    open: pageRailPanel.open,
    node: (
      <PanelEdge
        name="pageRail"
        side="left"
        open={pageRailPanel.open}
        onMouseDown={pageRailPanel.onMouseDown}
        onToggle={pageRailPanel.toggle}
        onNudge={pageRailPanel.nudge}
      />
    ),
  };
  const { width: inspectorWidth, onMouseDown: onInspectorDrag } = inspectorPanel;
  const previewContainerRef = useRef(null);

  // ── Förhandsvisningen går till första PÅVERKADE sidan ────────────────────
  // Calle 2026-08-26: ändrar man Table→Visual i vänstermenyn står katalogen
  // kvar på framsidan och man ser inte vad som hände. Målet härleds ur vilka
  // NYCKLAR som skrevs (src/lib/previewReveal.js) — ingen kontroll kopplas för
  // sig, så nästa reglage någon lägger till ärver beteendet gratis.
  // Destrukturerat, inte `pageInfo.x` i effekten: hook-linteren läser
  // `pageInfo.current` som en muterbar ref och vägrar godkänna den som beroende.
  const { measuring: pageMeasuring, total: pageTotal, current: pageCurrent } = pageInfo;
  const pendingReveal = useRef(null);
  const revealNonce = useRef(0);
  const [revealTick, setRevealTick] = useState(0);
  const lastWheelRef = useRef(0);

  // Vänstermenyns dörr. Inspektorn får INTE den här (Calle: den ligger redan
  // vid det den ändrar), och specialsidornas egna paneler inte heller.
  const setDocumentStyleFromMenu = useCallback((patch) => {
    // Ett ångra-steg per följd på samma reglage. Menyns kontroller tog ingen
    // ögonblicksbild alls, så ett typsnittsbyte i Varumärke lämnade Ångra grå
    // (kontrollkörningen 2026-12-08, punkt 8). Här i dörren gäller det alla.
    takeCoalescedUndoSnapshot('menu:' + Object.keys(patch || {}).sort().join(','));
    setDocumentStyle(patch);
    const scope = scopeOfStylePatch(Object.keys(patch || {}));
    if (scope !== 'document') {
      pendingReveal.current = scope;
      revealNonce.current += 1;
      setRevealTick(revealNonce.current);
    }
  }, [setDocumentStyle]);

  // Sidan visas EFTER ompagineringen: ett byte till tabell-läget gick 4 → 3
  // sidor, så ett index taget före mätningen hade pekat på fel papper.
  useEffect(() => {
    const scope = pendingReveal.current;
    if (!scope) return;
    if (pageMeasuring) return; // kör om när mätningen är klar
    const container = previewContainerRef.current;
    if (!container) return;
    const id = setTimeout(() => {
      pendingReveal.current = null;
      // En användare som just scrollat själv ska inte ryckas iväg.
      if (Date.now() - lastWheelRef.current < 400) return;
      const pages = [...container.querySelectorAll('[data-page]')].map((el, i) => ({
        index: i,
        kind: el.getAttribute('data-special-page-id') ? 'special' : 'data',
        id: el.getAttribute('data-special-page-id') || null,
      }));
      const from = pageCurrent;
      const target = pickRevealTarget(pages, scope, (i) => pageVisibility(container, i));
      if (target != null) scrollPreviewToPage(container, target, { block: 'start' });
      trackActivation('preview_reveal', { scope, scrolled: target != null, fromPage: from, toPage: target == null ? null : target + 1 });
    }, 60);
    return () => clearTimeout(id);
  }, [revealTick, pageMeasuring, pageTotal, pageCurrent]);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const mark = () => { lastWheelRef.current = Date.now(); };
    el.addEventListener('wheel', mark, { passive: true });
    return () => el.removeEventListener('wheel', mark);
  }, []);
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
      setEditingPageId(pageEditTargets[target]);
      return;
    }

    // Katalogens inställningar bor i inspektorns ROT (kort `insp-root-design`):
    // avmarkera så roten visas, och fäll ut inspektorn om den var hopfälld.
    useCatalogSelectionStore.getState().clear();
    if (!inspectorPanel.open) inspectorPanel.setOpen(true);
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
  }, [inspectorPanel]);


  // Modeless insert — add a free object (text/shape/line/image) onto the page
  // the user is working on. The object lands selected (Inspector opens for it)
  // so the user can drag/style immediately. Free objects render as an OVERLAY
  // on top of the template (PageElementsOverlay).
  //
  // MÅLSIDAN väljs i fallande ordning: markerat fritt objekt → markerad produkt
  // → senast berörda sida (anchorPage) → sidan närmast vyns mitt → framsidan.
  // Tidigare letade den BARA bland `[data-special-page-id]`, ett attribut som
  // bara specialsidor bär — så ett insert med en produktsida markerad landade
  // tyst på närmaste SPECIALSIDA (Collection). Produktsidor kunde inte ta emot
  // objekt alls; nu ankras de i en rad (src/lib/rowAnchorPages.js).
  const handleInsertElement = useCallback((kind, opts = {}) => {
    const container = previewContainerRef.current;
    const sel = useCatalogSelectionStore.getState();
    const pagesState = useCatalogPageStore.getState().specialPages;

    let pageId = null;
    // 1. Ett markerat fritt objekt → dess egen sida (lägg nästa bredvid det).
    const freeSel = sel.selected.find((s) => FREE_ROLES_CP.includes(s.role));
    if (freeSel) pageId = findFreeElement(pagesState, freeSel.id)?.pageId || null;
    // 2. En markerad produkt (namn/pris/bild/kort …) → produktens radankare.
    if (!pageId) {
      const rowSel = sel.selected.find((s) => rowIdFromElementId(s.id));
      if (rowSel) pageId = rowAnchorPageId(rowIdFromElementId(rowSel.id));
    }
    // 3. Senast berörda sida.
    if (!pageId && sel.anchorPage) {
      const a = sel.anchorPage;
      if (a.kind === 'special' && a.id) pageId = a.id;
      else if (a.kind === 'data' && a.firstRowId != null) pageId = rowAnchorPageId(a.firstRowId);
    }
    // 4. Sidan närmast vyns mitt — ALLA sidor, inte bara specialsidor.
    if (!pageId && container) {
      const mid = container.scrollTop + container.clientHeight / 2;
      let best = Infinity, bestNode = null;
      container.querySelectorAll('[data-page]').forEach((el) => {
        const m = el.offsetTop + el.offsetHeight / 2;
        const d = Math.abs(m - mid);
        if (d < best) { best = d; bestNode = el; }
      });
      if (bestNode) pageId = pageIdOfNode(bestNode);
    }
    // 5. Sista utväg.
    if (!pageId) pageId = 'page_front';

    const store = useCatalogPageStore.getState();
    store.snapshot();
    const bodyFont = documentStyles?.fontFamily || 'Arial';
    const accent = documentStyles?.accentColor || '#3B82F6';
    let el = null;
    if (kind === 'text') {
      el = { type: 'text', x: 60, y: 60, width: 240, height: 48, content: '', fontFamily: bodyFont, fontSize: 18, fontWeight: 400, fontStyle: 'normal', textAlign: 'left', color: documentStyles?.headerColor || '#111111' };
    } else if (kind === 'square') {
      el = { type: 'shape', shape: 'rectangle', x: 60, y: 60, width: 120, height: 120, fill: accent, strokeWidth: 0, borderRadius: 0 };
    } else if (kind === 'circle') {
      el = { type: 'shape', shape: 'circle', x: 60, y: 60, width: 120, height: 120, fill: accent, strokeWidth: 0 };
    } else if (kind === 'line') {
      el = { type: 'shape', shape: 'rectangle', x: 60, y: 80, width: 220, height: 4, fill: documentStyles?.headerColor || '#111111', strokeWidth: 0, borderRadius: 2 };
    } else if (kind === 'image' && opts.src) {
      el = { type: 'image', x: 60, y: 60, width: opts.width || 200, height: opts.height || 200, src: opts.src };
    }
    if (!el) return;
    // Kaskad — fem inserts i rad ska inte hamna exakt ovanpå varandra (då ser
    // det ut som om bara ett objekt lades till).
    const already = (pagesState[pageId]?.elements || []).length;
    const step = Math.min(already, 8) * 16;
    if (step) el = { ...el, x: (el.x || 0) + step, y: (el.y || 0) + step };

    const newId = store.addElement(pageId, el);
    if (newId) {
      const role = kind === 'text' ? 'freeText' : kind === 'image' ? 'freeImage' : 'freeShape';
      useCatalogSelectionStore.getState().select(newId, role);
      trackActivation('free_object_insert', {
        kind,
        pageKind: isRowAnchorPageId(pageId) ? 'row' : 'special',
        layer: el.layer || 'front',
      });
      // Landar objektet utanför vyn syns inte att något hände — scrolla dit.
      if (container) {
        const nodes = [...container.querySelectorAll('[data-page]')];
        const idx = nodes.findIndex((n) => pageIdOfNode(n) === pageId);
        if (idx >= 0 && pageVisibility(container, idx) < 0.5) {
          scrollPreviewToPage(container, idx, { block: 'start' });
        }
      }
    }
  }, [documentStyles]);

  // Klick i SIDOR-rälsen är lika tydligt som ett klick på canvasen: "det är den
  // här sidan jag jobbar på". Scrolla dit OCH flytta insert-ankaret.
  const scrollToPageAndAnchor = useCallback((idx) => {
    const container = previewContainerRef.current;
    // Sidans överkant, inte dess mitt (småskav 7, UX-rond 2026-12-07): en hög sida landade mitt i.
    scrollPreviewToPage(container, idx, { block: 'start' });
    const node = container?.querySelectorAll('[data-page]')?.[idx];
    const anchor = anchorFromNode(node);
    if (anchor) useCatalogSelectionStore.getState().setAnchorPage(anchor);
    // Ett klick i sidlistan markerar sidan, så att panelen visar just den sidans
    // inställningar (kort cat-inspector-follows-the-page: omslaget valt i listan,
    // men panelen visade Kollektionssidan som var markerad förut). Samma markering
    // som ett klick på sidans bakgrund ger (DocumentPreview: data-element-id/data-role).
    const selId = node?.getAttribute('data-element-id');
    const selRole = node?.getAttribute('data-role');
    if (selId && selRole) useCatalogSelectionStore.getState().select(selId, selRole);
  }, []);

  // ── Right-click context menu actions ──────────────────────────────────────
  const findFreeEl = useCallback((id) => {
    const sp = useCatalogPageStore.getState().specialPages;
    for (const pid of Object.keys(sp || {})) {
      const el = (sp[pid].elements || []).find((e) => e.id === id);
      if (el) return { pageId: pid, el };
    }
    return null;
  }, []);
  // Center an object on a page axis, measured off the DOM (works at any zoom).
  // Free objects move via x/y; cover objects via their dx/dy offset override.
  const centerObject = useCallback((id, role, axis) => {
    const isFree = FREE_ROLES_CP.includes(role);
    const canvas = document.querySelector('.pl-design-canvas') || document;
    const node = isFree
      ? canvas.querySelector(`[data-elements-overlay] [data-element-id="${id}"]`)
      : [...canvas.querySelectorAll(`[data-element-id="${id}"]`)].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    const root = node?.closest('[data-cover-root]') || node?.closest('[data-special-page-id]');
    if (!node || !root) return;
    const nr = node.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const store = useCatalogPageStore.getState();
    store.snapshot();
    if (isFree) {
      const f = findFreeEl(id); if (!f) return;
      const zAttr = root.querySelector('[data-cover-zoom]')?.getAttribute('data-cover-zoom');
      const z = (zAttr && parseFloat(zAttr)) || (f.el.width ? nr.width / f.el.width : 1) || 1;
      if (axis === 'x') store.updateElement(f.pageId, id, { x: Math.round((f.el.x || 0) + ((rr.left + rr.width / 2) - (nr.left + nr.width / 2)) / z) });
      else store.updateElement(f.pageId, id, { y: Math.round((f.el.y || 0) + ((rr.top + rr.height / 2) - (nr.top + nr.height / 2)) / z) });
    } else {
      const z = parseFloat(root.getAttribute('data-cover-zoom')) || 1;
      const o = store.overrides[id]?.overrides || {};
      if (axis === 'x') store.setOverride(id, role, { dx: Math.round((o.dx || 0) + ((rr.left + rr.width / 2) - (nr.left + nr.width / 2)) / z) });
      else store.setOverride(id, role, { dy: Math.round((o.dy || 0) + ((rr.top + rr.height / 2) - (nr.top + nr.height / 2)) / z) });
    }
  }, [findFreeEl]);
  const buildMenuItems = useCallback((menu) => {
    if (!menu) return [];
    const store = useCatalogPageStore.getState();
    const items = [
      { label: '↔ Centrera horisontellt', fn: () => centerObject(menu.id, menu.role, 'x') },
      { label: '↕ Centrera vertikalt', fn: () => centerObject(menu.id, menu.role, 'y') },
    ];

    // Arrange — only with 2+ FREE objects selected (mirrors the Inspector's
    // ArrangePanel via the shared lib/arrangeFreeObjects helpers).
    const sel = useCatalogSelectionStore.getState();
    const freeIds = sel.selected.filter((s) => FREE_ROLES_CP.includes(s.role)).map((s) => s.id);
    if (freeIds.length >= 2) {
      const { pageId, els } = resolveFreeEls(store.specialPages, freeIds);
      if (pageId) {
        const run = (fn) => { store.snapshot(); fn(); };
        items.push({ divider: true });
        items.push({ label: `↔ Distribuera jämnt · ${els.length}`, fn: () => run(() => distributeEls(store.updateElement, pageId, els, 'h')) });
        items.push({ label: `↕ Distribuera jämnt · ${els.length}`, fn: () => run(() => distributeEls(store.updateElement, pageId, els, 'v')) });
        items.push({ label: 'Justera vänsterkant', fn: () => run(() => alignEls(store.updateElement, pageId, els, 'left')) });
        items.push({ label: 'Justera överkant', fn: () => run(() => alignEls(store.updateElement, pageId, els, 'top')) });
      }
    }
    if (FREE_ROLES_CP.includes(menu.role)) {
      const f = findFreeEl(menu.id);
      items.push({ divider: true });
      items.push({ label: 'Flytta fram', fn: () => { if (f) { store.snapshot(); store.moveElement(f.pageId, menu.id, 'forward'); } } });
      items.push({ label: 'Flytta bak', fn: () => { if (f) { store.snapshot(); store.moveElement(f.pageId, menu.id, 'backward'); } } });
      items.push({ divider: true });
      items.push({ label: 'Duplicera', fn: () => {
        if (!f) return;
        store.snapshot();
        const copy = { ...f.el }; delete copy.id;
        const newId = store.addElement(f.pageId, { ...copy, x: (f.el.x || 0) + 20, y: (f.el.y || 0) + 20 });
        if (newId) useCatalogSelectionStore.getState().select(newId, menu.role);
      } });
      items.push({ label: 'Ta bort', danger: true, fn: () => {
        if (!f) return;
        store.snapshot();
        store.removeElement(f.pageId, menu.id);
        useCatalogSelectionStore.getState().clear();
      } });
    }
    return items;
  }, [centerObject, findFreeEl]);

  // Bind the right-click handler on the preview canvas. Resolves the clicked
  // object via its data-element-id/role, selects it, and opens the menu.
  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return undefined;
    function onCtx(e) {
      const node = e.target.closest('[data-element-id]');
      const id = node?.dataset.elementId;
      const role = node?.dataset.role;
      if (!id || !role || ![...FREE_ROLES_CP, ...COVER_ROLES_CP].includes(role)) return;
      e.preventDefault();
      // Right-clicking an object that's already part of a multi-selection keeps
      // the whole selection (so Arrange acts on all of them); otherwise it
      // selects just the clicked object (standard editor behaviour).
      const sel = useCatalogSelectionStore.getState();
      const inMulti = sel.selected.length > 1 && sel.selected.some((s) => s.id === id);
      if (!inMulti) sel.select(id, role);
      setObjMenu({ x: e.clientX, y: e.clientY, id, role });
    }
    el.addEventListener('contextmenu', onCtx);
    return () => el.removeEventListener('contextmenu', onCtx);
  }, []);

  // Click on styled text in preview → focus the matching style section in sidebar
  const handlePreviewClick = useCallback((e) => {
    // Vilken sida användaren arbetar på — registreras vid VARJE klick, oavsett
    // vad klicket i övrigt gör. Det är den adressen ett insert landar på.
    const anchor = anchorFromNode(e.target);
    if (anchor) useCatalogSelectionStore.getState().setAnchorPage(anchor);

    // A click directly on a special-page element should enter edit mode and
    // select that element (handled by the page's own onClick) — not get
    // hijacked by the page wrapper's data-style-target="margin" and bounce
    // the user to Page Margin settings.
    if (e.target.closest('[data-el-id]')) {
      // Special-page element → its own canvas machine owns it. Drop any
      // live data-page selection so the Inspector doesn't show a stale
      // element while a special-page element is being edited (4.8).
      useCatalogSelectionStore.getState().clear();
      return;
    }

    // Data-page element → live Inspector selection (Phase 4). A parallel
    // slice to the special-page machine; resolved off the DOM so the
    // Preview*.jsx renderers stay dumb. Takes priority over the coarse
    // data-style-target → sidebar path.
    const elNode = e.target.closest('[data-element-id]');
    if (elNode) {
      const id = elNode.dataset.elementId;
      const role = elNode.dataset.role;
      const sel = useCatalogSelectionStore.getState();
      if (e.shiftKey && sel.selected.length > 0) {
        // Shift-range: select every same-role element (in document order)
        // between the anchor (last current selection) and the clicked one.
        // Falls back to additive toggle if the click is a different role or
        // no same-role anchor exists.
        const anchor = [...sel.selected].reverse().find((s) => s.role === role);
        if (anchor) {
          const nodes = Array.from(
            document.querySelectorAll(`.pl-design-canvas [data-role="${role}"][data-element-id]`)
          );
          const order = nodes.map((n) => n.dataset.elementId);
          const a = order.indexOf(anchor.id);
          const b = order.indexOf(id);
          if (a !== -1 && b !== -1) {
            const [lo, hi] = a < b ? [a, b] : [b, a];
            sel.setSelected(order.slice(lo, hi + 1).map((eid) => ({ id: eid, role })));
            return;
          }
        }
        sel.toggle(id, role);
      } else if (e.metaKey || e.ctrlKey) {
        sel.toggle(id, role);
      } else {
        sel.select(id, role);
      }
      return;
    }

    const target = e.target.closest('[data-style-target]');
    if (!target) {
      // Background click on the canvas clears the live selection.
      useCatalogSelectionStore.getState().clear();
      return;
    }

    // Deselect-first on a background/margin click: if anything is selected, a
    // click on empty page surface just drops the selection — it must NOT also
    // hijack the sidebar to Page Margins (the old "background steals the click"
    // annoyance). Only once nothing is selected does an empty-margin click
    // focus the margin settings.
    {
      const sel = useCatalogSelectionStore.getState();
      if (sel.selected.length) { sel.clear(); return; }
    }

    if (editingPageId) {
      // Check if click is inside the page currently being edited.
      // Template pages have `data-style-target="page-{type}"` on their
      // content wrapper — if the click landed inside that wrapper, let
      // edit mode handle it.
      const pageType = editingPageId.replace('page_', '');
      const isInsideEditingPage = target.closest(`[data-style-target="page-${pageType}"]`);
      if (isInsideEditingPage) return;
      // Click was outside the editing page → close edit mode, then navigate
      setEditingPageId(null);
    }

    // Focus moved to a coarse sidebar style section — drop any live
    // element selection so a stale selected outline doesn't linger.
    useCatalogSelectionStore.getState().clear();
    const styleTarget = target.dataset.styleTarget;
    focusStyleSection(styleTarget);
  }, [editingPageId, focusStyleSection]);

  // Bind pinch-to-zoom on the preview container
  useEffect(() => {
    bindPinchZoom(previewContainerRef.current);
  }, [bindPinchZoom]);

  const pageWidthPx = size.width * MM_TO_PX;
  const pageHeightPx = size.height * MM_TO_PX;

  // Inline page editor hook
  const editor = usePageEditor(editingPageId, pageWidthPx, pageHeightPx);
  // Arrow-key nudge for a selected cover object (front/back). Always armed in
  // the editor — the hook self-gates on a cover object being selected, so it's
  // inert until one is (covers are now editable in place, no edit mode needed).
  useCoverNudge(true);
  // Keyboard commands for free overlay objects: delete, copy/paste, select-all
  // (Cmd+A), and multi-nudge. Self-gates on a free object being selected / in
  // view, and never fires while typing in a field.
  useFreeObjectKeys(true);
  // Drag-a-box selection over empty page surface (disabled in presentation).
  const marqueeRect = useMarqueeSelect(previewContainerRef, !presentationMode);

  // Mallbyte från inspektorns rot (CatalogRoot). Var en inline-callback på
  // vänstermenyn tills DESIGN flyttade (kort `insp-root-design`).
  // Prova-läget lämnas aldrig kvar: byter hon sida medan hon provar är det
  // som om hon tryckt Tillbaka (inget sparades ändå).
  useEffect(() => () => { cancelTrial(); }, []);
  const handleApplyTemplate = (partial, { keepFields = false } = {}) => {
    fullApplyPriorRef.current = null; // style apply → toast Undo uses useUndoRedo
    snapshot();
    setDocumentStyle(partial);
    // Mallen skriver sitt eget fältval in i Product info-kryssrutorna, så
    // panelen alltid förklarar det man ser (kort `card-fields-checkbox-truth`
    // skiva 2). ETT snapshot() ovan täcker båda: `catalogSelectedColumns`
    // ligger med i undo-skivan trots att den bor i en annan store — se
    // registerUndoImpl-blocket överst i filen. Ett uttryckligt mallbyte är
    // också enda vägen hit; omladdning och seed-återställning passerar
    // aldrig den här callbacken, så ingen förlorar sitt val av misstag.
    // Min version tillbaka: hennes fält står kvar, mallens fältval gäller inte.
    const tpl = keepFields ? null : CATALOG_TEMPLATES.find((t) => t.id === partial?.templateId);
    const nextCols = tpl ? resolveTemplateCardFields(tpl, headers, selectedColumns) : null;
    if (nextCols) setSelectedColumns(nextCols);
    setShowApplyToast(true);
    clearTimeout(applyToastTimerRef.current);
    applyToastTimerRef.current = setTimeout(() => setShowApplyToast(false), 6000);
  };

  // Rundturen (tourTargets: section-template/-brand) ber om katalogens rot.
  // Avmarkera + fäll ut, precis som ett klick på "Hela katalogen".
  useEffect(() => {
    function onRoot() {
      useCatalogSelectionStore.getState().clear();
      if (!inspectorPanel.open) inspectorPanel.setOpen(true);
    }
    window.addEventListener('produlog:inspector-root', onRoot);
    return () => window.removeEventListener('produlog:inspector-root', onRoot);
  }, [inspectorPanel]);

  // Whether the right inspector is expanded. Single source of truth so the
  // canvas can RESERVE its width even when collapsed (no page-jump on select)
  // and the JSX below renders the matching column.
  // 🔑 EN SANNING. Fram till 2026-08-27 fanns två: `drawer` (som JSX:en läste)
  // och panelhookens eget `open` (som kanten togglade). De kunde starta i olika
  // lägen — ett sparat `inspectorOpen:false` mötte ett `drawer:'auto'` som stod
  // öppet — och då gjorde ett klick på kanten motsatsen till vad man såg.
  // Hooken äger läget; `drawer` säger bara OM användaren tagit över det.
  const inspectorOpen = inspectorPanel.open;
  // Auto-läget: Inspektorn följer selektionen tills användaren rör kanten.
  // Efter det är hennes val explicit och överlever nästa klick i katalogen —
  // annars hade en hopfälld panel poppat upp igen direkt.
  // 🔑 2026-11-06 (kort `insp-root-design`): auto = ÖPPEN, också tom. Utan
  // markering visar inspektorn katalogens rot (Mall/Varumärke/Format), så att
  // fälla ihop den då gömde hela DESIGN. Det uttryckliga hopfällda läget lever.
  const wantOpen = true;
  useEffect(() => {
    if (drawer !== 'auto') return;
    if (inspectorPanel.open !== wantOpen) inspectorPanel.setOpen(wantOpen, { silent: true });
  }, [drawer, wantOpen, inspectorPanel]);

  // px the canvas pads on the right while collapsed so the page centres exactly
  // as it will once the inspector opens (22px collapse-bar + inspectorWidth,
  // minus the 92px strip that's there when collapsed).
  // Hur mycket canvasen håller undan till höger medan Inspektorn är hopfälld,
  // så sidan centreras EXAKT likadant i båda lägena. Talen är kantens bredd,
  // inte längre 22 px-listen och 92 px-kolumnen som fanns förut (båda borta).
  const rightReserve = inspectorOpen ? 0 : Math.max(0, inspectorWidth - PANEL_EDGE_W);

  // 🔑 BORTTAGEN 2026-08-27: en effekt här nollställde `drawer` till 'auto' vid
  // VARJE selektionsändring, så ett manuellt val "bara varade till nästa
  // markering". Det var rimligt när hopfällt läge var en ful 92 px-kolumn man
  // knappast valde med flit — men Calle bad uttryckligen om motsatsen: panelen
  // ska ligga kvar som en tunn linje tills man klickar på den igen. Och sidan
  // auto-markerar sig själv vid montering, så effekten öppnade dessutom
  // Inspektorn igen vid varje omladdning, tvärs emot det sparade läget.

  // Apply a pending element selection once the editor has mounted the target
  // page (usePageEditor clears selection on pageId change, so this must run
  // after that reset — an effect keyed on the loaded page does exactly that).
  useEffect(() => {
    if (!pendingSelectId) return;
    if (!editor.page || editor.page.id !== editingPageId) return;
    const exists = editor.page.elements?.some((el) => el.id === pendingSelectId);
    if (exists) editor.handleSelectElement(pendingSelectId);
    setPendingSelectId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `editor` is the hook return object; using specific fields intentionally.
  }, [pendingSelectId, editingPageId, editor.page, editor.handleSelectElement]);

  // Close context menu on Escape
  useEffect(() => {
    if (!editor.contextMenu) return;
    function handleKey(e) {
      if (e.key === 'Escape') editor.setContextMenu(null);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- specific editor fields intentionally.
  }, [editor.contextMenu, editor.setContextMenu]);

  // Esc = ETT STEG UT i trappan (kort `inspector-layer-ladder`): bild → kort →
  // produktsidorna → inget valt. Gesten som löser att kortets fria klickyta är
  // 5 %. Aldrig när ett textfält eller contentEditable har fokus.
  useEffect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return;
      const a = document.activeElement;
      if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
      const sel = useCatalogSelectionStore.getState();
      if (!sel.selected.length) return;
      if (sel.selected.length === 1) {
        const cur = sel.selected[0];
        const up = parentOf(cur.id);
        if (up) {
          trackActivation('inspector_step', { from: cur.role, to: up.role, via: 'escape' });
          sel.select(up.id, up.role);
          return;
        }
      }
      sel.clear();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Alt+↑/↓ flyttar det markerade FÄLTET — resten av
  // `cowork-field-menu-move-up-down`, nu som tangentväg (`field-menu-alt-arrows`).
  //
  // Ordningen LÄSES från renderaren (cardFieldOrderBus), aldrig härleds här:
  // den är resultatet av resolveCardFieldOrder över mallens regler, synliga
  // kolumner och rollkolumner, och en andra uträkning hade gett "Flytta upp"
  // en annan innebörd än ett drag uppåt.
  //
  // Alt (inte bara pil) för att pilarna redan nudgar fria objekt och flyttar
  // markering i tabellen; Alt är den modifierare som är ledig på canvasen.
  useEffect(() => {
    function onKey(e) {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      // En aktiv tangentbords-zon (t.ex. tabellens rutnät) äger sina pilar.
      if (e.target?.closest?.('[data-keyboard-scope]')) return;

      const sel = useCatalogSelectionStore.getState().selected;
      if (sel.length !== 1) return;
      if (!CARD_FIELD_ROLES.includes(sel[0].role)) return;

      const order = readCardFieldOrder();
      if (!order || order.length < 2) return;

      // Element-id → kolumnindex. Namnet har ett eget id-format; övriga fält
      // bär kolumnens header-id.
      const id = sel[0].id;
      let ci = -1;
      const m = /::col-(.+)$/.exec(id);
      if (m) ci = headers.findIndex((h) => String(h?.id) === m[1]);
      else if (id.endsWith('::name')) ci = pickNameColumnIndex(headers);
      if (ci < 0) return;

      const at = order.indexOf(ci);
      const target = order[at + (e.key === 'ArrowUp' ? -1 : 1)];
      if (at < 0 || target === undefined) return;

      e.preventDefault();
      useCatalogPageStore.getState().snapshot();
      setDocumentStyle({ cardFieldOrder: reorderCardFields(order, headers, ci, target) });
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [headers, setDocumentStyle]);

  // Phase 4.8 — lazy orphan GC: drop per-element overrides whose row/column
  // was deleted. Debounced + off the hot path (never on row-delete itself);
  // gcOverrides only touches `row-…` ids so category overrides survive.
  useEffect(() => {
    const t = setTimeout(() => {
      useCatalogPageStore.getState().gcOverrides(collectValidIds(rows, headers));
      // Samma lata städning för radankrade sidor: en raderad produkt ska inte
      // lämna osynliga fria objekt kvar i sparat läge. Bara när tabellen
      // faktiskt HAR rader — en tom `rows` under laddning skulle annars
      // uppfattas som att varje produkt raderats.
      if (Array.isArray(rows) && rows.length) {
        useCatalogPageStore.getState().gcRowAnchors(new Set(rows.map((r) => String(r?.id))));
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [rows, headers]);

  // Delad detektering (roll → typ → namn). Var en ren namn-regex, vilket gjorde
  // en rolltaggad kolumn med fritt namn osynlig för både väljaren och
  // grupperingen. Se lib/categoryColumns.js.
  const categoryColumns = useMemo(() => categoryColumnsOf(headers), [headers]);

  function handleCategoryToggle(headerId, values) {
    setCategoryFilters((prev) => ({ ...prev, [headerId]: values }));
  }

  // Multi-Collection Fas 1 — the single role-tagged Collection column (or null).
  // Detected by ROLE, never by name, so it can't collide with name-detected
  // category columns.
  const collectionColIdx = useMemo(() => collectionColumnIndex(headers), [headers]);
  const collectionValues = useMemo(
    () => (collectionColIdx >= 0 ? uniqueCollections(rows, collectionColIdx) : []),
    [rows, collectionColIdx]
  );

  function handleCollectionToggle(values) {
    setCollectionFilter(values);
  }

  // Collection filter runs FIRST in the chain. A product matches if any of its
  // comma-separated collection tags is in the selected set; empty selection =
  // no filtering (everything passes through).
  const collectionFilteredRows = useMemo(() => {
    if (collectionColIdx < 0 || collectionFilter === null) return rows;
    const allow = new Set(collectionFilter);
    // Ett filter vars värden INTE finns i tabellen är kvar från en tidigare
    // import, inte ett val om den här: ignorera det hellre än att tömma
    // katalogen. Ett medvetet "visa inget" (tom lista) gäller fortfarande.
    if (allow.size > 0 && !rows.some((row) => parseCollections(row.cells[collectionColIdx]).some((c) => allow.has(c)))) return rows;
    return rows.filter((row) =>
      parseCollections(row.cells[collectionColIdx]).some((c) => allow.has(c))
    );
  }, [rows, collectionColIdx, collectionFilter]);

  // Filtret loopar de kolumner som HAR ett aktivt filter, inte en fast lista
  // över kategorikolumner. Kategorierna beter sig exakt som förut (de skriver
  // in sig i samma map), men nu kan VILKEN kolumn som helst skära sortimentet
  // — "alla produkter med storlek 250 ml" är lika mycket en katalog som "alla
  // i kategorin Bedroom". Kategori var bara det första som fick en roll.
  //
  // Set i stället för includes: kolumnväljaren kan ge många fler värden än de
  // handfull en kategori har, och filtret körs på varje rad.
  const presentFilteredRows = useMemo(
    () => rowsWithValue(collectionFilteredRows, headers, presentFilter),
    [collectionFilteredRows, headers, presentFilter],
  );

  const categoryFilteredRows = useMemo(() => {
    const active = [];
    for (const [headerId, allowed] of Object.entries(categoryFilters || {})) {
      if (!Array.isArray(allowed)) continue;
      const index = headers.findIndex((h) => h.id === headerId);
      // Kolumnen kan ha tagits bort medan filtret låg kvar — hoppa över den
      // hellre än att filtrera bort allt.
      if (index < 0) continue;
      const allow = new Set(allowed);
      // Samma vakt som kollektionen: inga av filtrets värden finns kvar i
      // kolumnen = ett filter från en tidigare import. Hoppa över det.
      if (allow.size > 0 && !presentFilteredRows.some((row) => allow.has(row.cells[index]))) continue;
      active.push({ index, allow });
    }
    if (!active.length) return presentFilteredRows;
    return presentFilteredRows.filter((row) =>
      active.every(({ index, allow }) => allow.has(row.cells[index]))
    );
  }, [presentFilteredRows, headers, categoryFilters]);

  const filteredRows = useMemo(() => {
    if (excludedProductIds.size === 0) return categoryFilteredRows;
    return categoryFilteredRows.filter((row) => !excludedProductIds.has(row.id));
  }, [categoryFilteredRows, excludedProductIds]);

  // Canonical name-column pick (cardColumns) — Swedish synonyms incl. "Produkt"
  // and never a SKU fallback. A local /name/i-only version titled every card
  // with the article number (cowork 2026-08-18 F7). Clamp to 0 so downstream
  // index math (which assumes a valid column) never sees -1 on an empty sheet.
  const nameColumnIndex = useMemo(() => {
    const i = pickNameColumnIndex(headers);
    return i >= 0 ? i : 0;
  }, [headers]);

  // ── Markering i katalogen → vänstermenyn pekar ut raden ─────────────────
  // Spegelbilden av preview-reveal. Inspektorn rörs inte: den svarar på "vad är
  // valt?", menyn på "var ändrar jag det?" — det är så de slutar krocka.
  const [menuReveal, setMenuReveal] = useState({ nonce: 0, target: null });
  const revealSeq = useRef(0);
  useEffect(() => {
    const target = menuTargetOf(primarySel, { headers, nameColumnIndex });
    if (!target) { setMenuReveal((r) => (r.target ? { nonce: r.nonce, target: null } : r)); return; }
    revealSeq.current += 1;
    setMenuReveal({ nonce: revealSeq.current, target });
    trackActivation('selection_reveal', {
      kind: target.category ? 'category' : (target.columnIndex != null ? 'column' : 'product'),
      opened: target.open.join(','),
    });
  }, [primarySel, headers, nameColumnIndex]);


  // Accessories ("Tillbehör till") — parent→add-on lookup built from the rows
  // that survived filtering, so filters apply to accessories too. When the
  // feature is on and "hide from flow" isn't turned off, linked accessories
  // leave the main product flow and only appear as strips under their parents.
  // An accessory whose parent ref matches nothing stays a normal product row.
  const accessoryColIdx = useMemo(() => accessoryColumnIndex(headers), [headers]);
  const accessoryMap = useMemo(
    () => buildAccessoryMap(filteredRows, accessoryColIdx, skuColumnIndex, nameColumnIndex),
    [filteredRows, accessoryColIdx, skuColumnIndex, nameColumnIndex]
  );
  const accessoriesActive = accessoryColIdx >= 0 && documentStyles.accessoriesEnabled !== false;
  const flowRows = useMemo(() => {
    if (!accessoriesActive || documentStyles.accessoriesHideFromFlow === false) return filteredRows;
    return filteredRows.filter((r) => !accessoryMap.linkedAccessoryIds.has(r.id));
  }, [filteredRows, accessoriesActive, documentStyles.accessoriesHideFromFlow, accessoryMap]);

  // Build display rows — inject group headers when groupBy is active.
  // Sourced from flowRows so linked accessories stay out of the main flow.
  const groupedRows = useMemo(() => {
    if (!groupBy.enabled || groupBy.columnIndex === null) return flowRows;

    const colIdx = groupBy.columnIndex;
    const colHeader = headers[colIdx];
    if (!colHeader) return flowRows;

    const subColIdx = groupBy.secondaryColumnIndex ?? null;
    const subColHeader = subColIdx !== null ? headers[subColIdx] : null;
    const hidePrimaryImage = groupBy.showPrimaryImage === false;
    const hideSecondaryImage = groupBy.showSecondaryImage === false;
    // Beskrivningen gallras HÄR av samma skäl som bilden: raden byggs en gång
    // och konsumeras av BÅDA renderarna (kort + tabell). En vakt i vardera
    // renderare hade blivit två bilder av samma regel — de avviker alltid.
    const hideDescription = groupBy.showDescription === false;

    // F6/kategori-översättning: group headers must render in the active catalog
    // language. Break/sort/lookup on the BASE (source) value so grouping stays
    // stable and category images/descriptions (keyed on the base value) still
    // resolve; only the DISPLAYED label uses the language variant's value
    // (fallback to base when a variant cell is empty). Zero cost when no variant.
    const catVariantIdx = activeLang ? findLangVariantIndex(headers, colIdx, activeLang) : -1;
    const subVariantIdx = (activeLang && subColIdx !== null) ? findLangVariantIndex(headers, subColIdx, activeLang) : -1;
    const displayVal = (row, vi, base) => {
      if (vi < 0) return base;
      const tv = String(row.cells[vi] ?? '').trim();
      return tv || base;
    };

    // Sort rows by primary group, then secondary group (on the base value).
    // Ordningen är ett VAL (`documentStyles.chapterOrder`), inte en regel:
    // 'source' = handlarens egen ordning ur källan, 'alpha' = bokstavsordning
    // (ett register). Saknad nyckel = 'alpha' → nollregression för varje
    // befintlig katalog. Kategorilöst hamnar sist i båda lägena.
    const sorted = [...flowRows].sort(
      chapterComparator(flowRows, colIdx, subColIdx, documentStyles?.chapterOrder)
    );

    const result = [];
    let lastGroup = null;
    let lastSubGroup = null;
    // Kapitelnumret (karaktären `numbered`) är kapitlets PLATS i den ordning
    // läsaren möter dem — inte ett fält i datan. Det räknas därför här, där
    // ordningen redan är avgjord (chapterComparator ovan), och rider med raden
    // som allt annat kapitlet bär. Ingen ny datamodell, och det följer
    // automatiskt med när `chapterOrder` byter mellan källordning och alfabet.
    let chapterNo = 0;
    for (const row of sorted) {
      const groupVal = (row.cells[colIdx] ?? '').trim();
      if (groupVal !== lastGroup) {
        lastGroup = groupVal;
        lastSubGroup = null;
        chapterNo += 1;
        const catKey = categoryMetaKey(colHeader, groupVal);
        const label = displayVal(row, catVariantIdx, groupVal);
        result.push({
          id: `_group_${colHeader.name}_${groupVal}`,
          _groupHeader: true,
          _groupLevel: 0,
          // Kapitelnyckeln: SAMMA nyckel som kategoribilder/-beskrivningar
          // (roll-baserad, kaskaderas av renameCategoryValue) — inte den
          // översatta etiketten. chapter-scoped-layout hänger på den.
          _chapterKey: catKey,
          categoryName: label || t('chapterOther'),
          categoryType: colHeader.name,
          categoryImage: hidePrimaryImage ? '' : (categoryImages[catKey] || ''),
          // 🔑 TOMT RÄCKER INTE SOM "DÖLJ". Mätt 2026-09-02: båda renderarna
          // gör `libraryCategoryImage || row.categoryImage` (CategoryHeader:37,
          // PreviewTable:310) — alltså slår bibliotekets uppslag igenom en
          // blankad cell, och LayoutPanels "Img"-knapp har aldrig dolt en
          // biblioteks-kategoribild i något av lägena. Flaggan säger DÖLJ,
          // vilket är något annat än att värdet saknas.
          categoryImageHidden: hidePrimaryImage,
          categoryDescription: hideDescription ? '' : (categoryDescriptions[catKey] || ''),
          chapterNo,
        });
      }
      if (subColHeader && subColIdx !== null) {
        const subVal = (row.cells[subColIdx] ?? '').trim();
        if (subVal !== lastSubGroup) {
          lastSubGroup = subVal;
          const catKey = categoryMetaKey(subColHeader, subVal);
          const subLabel = displayVal(row, subVariantIdx, subVal);
          result.push({
            id: `_group_${colHeader.name}_${groupVal}_sub_${subVal}`,
            _groupHeader: true,
            _groupLevel: 1,
            _chapterKey: catKey,
            categoryName: subLabel || t('chapterOther'),
            categoryType: subColHeader.name,
            categoryImage: hideSecondaryImage ? '' : (categoryImages[catKey] || ''),
            categoryImageHidden: hideSecondaryImage,
            categoryDescription: hideDescription ? '' : (categoryDescriptions[catKey] || ''),
          });
        }
      }
      result.push(row);
    }
    // Kapitlets storlek på rubrikraden (kort `chapters-thin-pack-rules`): hela
    // kapitlets produkter, inte sidans del av dem, så rubrikens form inte
    // ändras när sidan bryts.
    let head = null;
    for (const r of result) {
      if (r._groupHeader && r._groupLevel === 0) { head = r; head._chapterSize = 0; }
      else if (!r._groupHeader && head) head._chapterSize += 1;
    }
    return result;
  }, [flowRows, groupBy, headers, categoryImages, categoryDescriptions, activeLang, documentStyles?.chapterOrder, t]);

  // DÖLJ KAPITELRUBRIKERNA (Calle 2026-11-03: "snabbt kunna Hide hela
  // category-indelningen"). Dölja ≠ avgruppera: produkterna står kvar
  // sorterade i sina kapitel och innehållsförteckningen (som läser
  // `groupedRows`) listar dem fortfarande — bara rubrikraden lämnar sidan.
  // Gallras HÄR, en gång, så alla renderare (kort, rutnät, tabell, mobil,
  // PDF) får samma rader utan en vakt per renderare. Samma referens när
  // inget är dolt → ingen ompaginering för befintliga kataloger.
  const displayRows = useMemo(() => {
    const hideMain = groupBy.showPrimaryHeader === false;
    const hideSub = groupBy.showSecondaryHeader === false;
    if (!hideMain && !hideSub) return groupedRows;
    return groupedRows.filter((r) => {
      if (!r._groupHeader) return true;
      return (r._groupLevel ?? 0) === 0 ? !hideMain : !hideSub;
    });
  }, [groupedRows, groupBy.showPrimaryHeader, groupBy.showSecondaryHeader]);

  // Compute TOC categories from display rows group headers or first category column
  // Each entry is { name, level } where level 0 = primary, 1 = subcategory
  const tocCategories = useMemo(() => {
    if (groupBy.enabled && groupBy.columnIndex !== null) {
      return groupedRows
        .filter((r) => r._groupHeader)
        .map((r) => ({ name: r.categoryName, level: r._groupLevel ?? 0 }));
    }
    // Fallback: unique values from first category column, rendered in the active
    // language (variant value when present, base otherwise). Uniqueness/sort on
    // the base value so groups stay stable across languages.
    if (categoryColumns.length > 0) {
      const colIdx = categoryColumns[0].index;
      const catVarIdx = activeLang ? findLangVariantIndex(headers, colIdx, activeLang) : -1;
      const seen = new Set();
      const out = [];
      for (const r of filteredRows) {
        const base = (r.cells[colIdx] ?? '').trim();
        if (!base || seen.has(base)) continue;
        seen.add(base);
        const label = catVarIdx >= 0 ? (String(r.cells[catVarIdx] ?? '').trim() || base) : base;
        out.push({ base, name: label });
      }
      out.sort((a, b) => a.base.localeCompare(b.base));
      return out.map(({ name }) => ({ name, level: 0 }));
    }
    return [];
  }, [groupedRows, groupBy, categoryColumns, filteredRows, headers, activeLang]);

  // Pre-editor "New catalog" templates gallery (B5). Reached via ?new=1
  // so it layers on the existing /catalog mount without new App routing
  // or demo-prefix handling. Picking applies the template styles (same
  // path as the in-editor picker) then drops into the editor.
  const showGallery = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('new') === '1';
  if (showGallery && !bare) {
    const toEditor = () => navigate(window.location.pathname);
    return (
      <TemplatesGallery
        workspaceName={brandName || 'Workspace'}
        onUseTemplate={toEditor}
        onBlank={toEditor}
        onCancel={toEditor}
      />
    );
  }

  // Empty state when no products exist
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center" style={{ height: 'calc(100vh - 57px)' }}>
        <div className="flex flex-col items-center text-center max-w-sm">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" className="text-gray-300 mb-4" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4h16v16H4z" stroke="currentColor" fill="currentColor" fillOpacity="0.08" rx="2" />
            <path d="M8 2v4M16 2v4M2 8h20" stroke="currentColor" />
            <line x1="8" y1="12" x2="16" y2="12" stroke="currentColor" />
            <line x1="8" y1="16" x2="13" y2="16" stroke="currentColor" />
          </svg>
          <h2 className="text-lg font-semibold text-gray-700 mb-1">{t('addProductsFirst')}</h2>
          <p className="text-sm text-gray-400 mb-5">{t('catalogNeedsProducts')}</p>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-700 font-medium flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v6m0 0H3m6 0h12M3 9v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9m0 0H3" />
            </svg>
            {t('goToTables')}
          </button>
        </div>
      </div>
    );
  }

  // Telefonen granskar, delar och väljer bland färdiga alternativ för hela
  // katalogen (kort mobile-quality-2026-12): arket Anpassa skriver samma
  // nycklar som datorns meny, via samma handtag som skickas med här.
  if (isMobile && !bare) {
    return (
      <CatalogMobile
        headers={headers}
        rows={displayRows}
        selectedColumns={selectedColumns}
        size={size}
        tocCategories={tocCategories}
        documentStyles={documentStyles}
        imageLookup={imageLookup}
        skuColumnIndex={skuColumnIndex}
        brandName={brandName}
        docName={docName}
        adjust={{
          headers,
          rows,
          includedRows: filteredRows,
          nameColumnIndex,
          skuColumnIndex,
          categoryColumns,
          categoryFilters,
          onCategoryToggle: handleCategoryToggle,
          collectionColIdx,
          collectionFilter,
          onCollectionToggle: handleCollectionToggle,
          onShowAll: () => writeProductFilter({ categories: {}, collections: null }),
          selectedColumns,
          onColumnsChange: setSelectedColumns,
          documentStyles,
          onDocumentStyleChange: setDocumentStyleFromMenu,
        }}
      />
    );
  }

  if (bare) {
    return (
      <div className="flex flex-1 bg-white" data-bare-root>
        <DocumentPreview
          headers={headers}
          rows={displayRows}
          selectedColumns={selectedColumns}
          size={size}
          zoom={1}
          containerRef={previewContainerRef}
          onPageInfo={setPageInfo}
          tocCategories={tocCategories}
          documentStyles={documentStyles}
          imageLookup={imageLookup}
          skuColumnIndex={skuColumnIndex}
          accessories={accessoriesActive ? accessoryMap : null}
          bareMode
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 57px)' }}>
      <GenerationSummaryRail />
      <ReadinessGauge />
      {autoCutout.progress && (
        <div
          className="pl-mono"
          style={{
            position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)',
            zIndex: 90, display: 'flex', alignItems: 'center', gap: 14,
            padding: '10px 16px', background: 'var(--bg-2)', border: '1px solid var(--rule-2)',
            borderRadius: 10, boxShadow: '0 12px 32px -8px rgba(0,0,0,0.5)', fontSize: 11, color: 'var(--fg-2)',
          }}
        >
          <span style={{ display: 'inline-flex', width: 7, height: 7, borderRadius: '50%', background: autoCutout.progress.finished ? 'var(--good, #4ade80)' : 'var(--accent)' }} />
          {(() => {
            const p = autoCutout.progress;
            const totalAttempted = p.total + p.gated;
            if (!p.isPremium && (p.gated > 0 || (p.finished && p.total >= p.previewLimit))) {
              const cutCount = p.total - p.failed;
              return (
                <>
                  <span className="pl-caps" style={{ fontSize: 9, letterSpacing: 1, color: 'var(--accent)' }}>Preview</span>
                  <span>
                    Background remove · {cutCount} of {totalAttempted} images
                  </span>
                  <button
                    onClick={() => navigate('/pricing')}
                    className="pl-mono pl-caps"
                    style={{ fontSize: 9, color: 'var(--bg-1)', background: 'var(--accent)', border: '1px solid var(--accent)', padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Upgrade
                  </button>
                </>
              );
            }
            return (
              <>
                <span>
                  {p.finished
                    ? `Background remove done · ${p.total - p.failed}/${p.total}`
                    : `Removing backgrounds… ${p.done}/${p.total}`}
                  {p.failed > 0 && (
                    <span style={{ color: 'var(--fg-4)' }}> · {p.failed} skipped</span>
                  )}
                </span>
                {!p.finished && (
                  <button
                    onClick={autoCutout.cancel}
                    className="pl-mono pl-caps"
                    style={{ fontSize: 9, color: 'var(--fg-3)', background: 'transparent', border: '1px solid var(--rule-2)', padding: '4px 9px', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                )}
              </>
            );
          })()}
        </div>
      )}
      <EditorAppBar
        workspaceName={brandName || 'Workspace'}
        docName={docName}
        onDocNameChange={handleDocNameChange}
        pageCount={pageInfo.total || 0}
        mode={mode}
        onModeChange={handleModeChange}
        // Play från Granska: presentationen ritas av förhandsvisningen, som bara
        // finns i Design-läget, så läget byts först (Calle 2026-11-30).
        onPresent={() => { if (pageInfo.total > 0) { if (mode === 'review') setMode('design'); setPresentationMode(true); } }}
        onExport={() => window.dispatchEvent(new CustomEvent('produlog:open-export'))}
        onSaveTemplate={() => setShowSaveTemplate(true)}
      />
      {mode === 'review' ? (
        <ReviewMode
          headers={headers}
          rows={displayRows}
          selectedColumns={selectedColumns}
          size={size}
          zoom={zoom}
          tocCategories={tocCategories}
          documentStyles={documentStyles}
          imageLookup={imageLookup}
          skuColumnIndex={skuColumnIndex}
          brandName={brandName}
          onBackToDesign={() => setMode('design')}
        />
      ) : (
      <div className="flex flex-1 overflow-hidden min-h-0">
      {/* SIDOR page rail — its own always-visible panel, furthest left. Was a
          right-side rail that only showed when the inspector was collapsed;
          promoted to a permanent left panel so page navigation is always at
          hand and the section menu to its right can flow as an accordion. */}
      <PageRail
        sideRail
        width={pageRailPanel.width}
        edge={pageRailEdge}
        currentPageIndex={pageInfo.current ? pageInfo.current - 1 : 0}
        dataPageCount={pageInfo.dataPageCount || 0}
        pageWidthPx={pageWidthPx}
        pageHeightPx={pageHeightPx}
        tocCategories={tocCategories}
        onScrollToPage={scrollToPageAndAnchor}
        onEditPage={setEditingPageId}
      />
      {/* Vänstermenyn (CatalogSidebar) är borta sedan 2026-11-30: Design bor i
          inspektorns rot, urvalet i toppraden (ToolbarContent), bilderna under
          + Add. Till vänster står bara sidremsan. Kort insp-insert-from-library. */}
      {/* `relative` så bild-återhämtningsrutan kan täcka canvasen och bara den —
          verktygsfältet och panelerna ska förbli klickbara. */}
      <div className="flex-1 flex flex-col min-w-0" style={{ position: 'relative' }}>
        <ImageRecoveryOverlay dismissed={imgRecoveryOff} onDismiss={() => setImgRecoveryOff(true)} />
        <PreviewToolbar
          zoom={zoom}
          contentSlot={(
            <ToolbarContent
              headers={headers}
              rows={rows}
              includedCount={filteredRows.length}
              selectedColumns={selectedColumns}
              onColumnsChange={setSelectedColumns}
              categoryFilters={categoryFilters}
              onCategoryToggle={handleCategoryToggle}
              collectionValues={collectionValues}
              collectionFilter={collectionFilter}
              onCollectionToggle={handleCollectionToggle}
              reveal={menuReveal}
              groupBy={groupBy}
              onGroupByChange={setGroupBy}
              categoryColumns={categoryColumns}
              documentStyles={documentStyles}
              onDocumentStyleChange={setDocumentStyleFromMenu}
              filteredByCategory={categoryFilteredRows}
              excludedProductIds={excludedProductIds}
              onExcludedProductsChange={setExcludedProductIds}
              presentFilter={presentFilter}
              onPresentFilterRemove={removePresentFilter}
              nameColumnIndex={nameColumnIndex}
              productImageType={productImageType}
              categoryImageType={categoryImageType}
              onProductImageTypeChange={setProductImageType}
              onCategoryImageTypeChange={setCategoryImageType}
              availableRoles={imageLookup.availableRoles}
            />
          )}
          onInsertElement={handleInsertElement}
          onPickImage={() => setAddImageOpen(true)}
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
          onEditSource={() => focusStyleSection(
            editor.page?.type === 'back' ? 'page-back' : 'page-front'
          )}
          onEditText={() => editor.startTextEdit(editor.primarySelected?.id)}
          onAddText={editor.handleAddText}
          onAddShape={editor.handleAddShape}
          onAddImage={editor.handleAddImage}
          onDelete={editor.handleDelete}
          onUpdateElement={editor.handleToolbarUpdate}
          onAlignToPage={editor.alignToPage}
          onLayerAction={editor.handleLayerAction}
          pageType={editor.page?.type}
          onSetBackground={editor.setBackground}
          backgroundImage={editor.page?.backgroundImage}
          onClearBackground={editor.clearBackground}
          bgEditMode={editor.bgEditMode}
          onEnterBgEdit={() => editor.setBgEditMode(true)}
          onExitBgEdit={() => editor.setBgEditMode(false)}
          bgOpacity={editor.page?.bgOpacity}
          onBgOpacityChange={editor.setBgOpacity}
          bgScale={editor.page?.bgScale ?? 1}
          onBgScaleChange={editor.setBgScale}
          bgFit={editor.page?.bgFit || 'cover'}
          onBgFitChange={editor.setBgFit}
          onRecenterBg={editor.recenterBg}
          previewMode={previewMode}
          onPreviewMode={setPreviewMode}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
          onPresentation={() => setPresentationMode(true)}
          catalogLangs={catalogLangs}
          activeLang={activeLang}
          onSetLang={(code) => setDocumentStyle({ catalogLang: code })}
          langNotice={langNotice}
          spacingMode={spacingMode}
          onToggleSpacing={() => setSpacingMode((v) => !v)}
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
          onReorderField={handleReorderField}
          fieldLabels={fieldLabels}
          onReorderColumn={handleReorderColumn}
          columnLabels={columnLabels}
          onFieldContextMenu={handleFieldContextMenu}
          onEditPage={handleEditPage}
          editingPageId={editingPageId}
          selectedElementIds={editor.selectedIds}
          guides={editor.guides}
          bgEditMode={editor.bgEditMode}
          onSelectElement={editor.handleSelectElement}
          onUpdateElement={editor.handleUpdateElement}
          onMoveStart={editor.handleMoveStart}
          onMoveEnd={editor.handleMoveEnd}
          onContextMenu={editor.handleContextMenu}
          editingElementId={editor.editingElementId}
          onStartTextEdit={editor.startTextEdit}
          onStopTextEdit={editor.stopTextEdit}
          onBgDoubleClick={undefined}
          onBgPointerDown={editor.handleBgPointerDown}
          onBgCrop={(c) => {
            if (c.bgScale !== undefined) editor.setBgScale(c.bgScale);
            if (c.bgPositionX !== undefined || c.bgPositionY !== undefined) {
              editor.setBgPosition(
                c.bgPositionX ?? editor.page?.bgPositionX ?? 50,
                c.bgPositionY ?? editor.page?.bgPositionY ?? 50,
              );
            }
          }}
          onClearBackground={editor.clearBackground}
          showGrid={showGrid}
          imageLookup={imageLookup}
          skuColumnIndex={skuColumnIndex}
          accessories={accessoriesActive ? accessoryMap : null}
          onTextStyleClick={handlePreviewClick}
          presentationMode={presentationMode}
          onClosePresentation={() => setPresentationMode(false)}
          spacingMode={spacingMode}
          onDocumentStyleChange={setDocumentStyle}
          rightReserve={rightReserve}
        />

        {/* Rubber-band selection rectangle (viewport coords, zoom-agnostic). */}
        {marqueeRect && (
          <div
            style={{
              position: 'fixed', zIndex: 50, pointerEvents: 'none',
              left: marqueeRect.x, top: marqueeRect.y, width: marqueeRect.w, height: marqueeRect.h,
              border: '1px solid var(--accent, #6366f1)',
              background: 'color-mix(in srgb, var(--accent, #6366f1) 12%, transparent)',
              borderRadius: 2,
            }}
          />
        )}

        <ClickToEditNudge onVisibleChange={setClickNudgeOn} />

        {/* Context menu */}
        <CanvasContextMenu
          contextMenu={editor.contextMenu}
          editor={editor}
          onClose={() => editor.setContextMenu(null)}
          onRequestReplaceImage={(el) => setReplaceImageTarget(el)}
        />

        {replaceImageTarget && (
          <ImageReplaceDialog
            element={replaceImageTarget}
            onReplace={(img) => editor.replaceImageElement(replaceImageTarget.id, img)}
            onClose={() => setReplaceImageTarget(null)}
          />
        )}

        {inspectorImageTarget && (
          <ImageReplaceDialog
            element={{}}
            onReplace={(img) => {
              snapshot();
              // inspectorImageTarget is { id, role } — role lets a swapped
              // cover logo (pageLogo) and a product image (productImage) share
              // the same per-element override map without cross-talk.
              useCatalogPageStore.getState().setImageOverride(inspectorImageTarget.id, inspectorImageTarget.role || 'productImage', img.src);
            }}
            onClose={() => setInspectorImageTarget(null)}
          />
        )}

        {addImageOpen && (
          <AddImageDialog
            onInsert={({ src, width, height }) => handleInsertElement('image', { src, width, height })}
            onClose={() => setAddImageOpen(false)}
          />
        )}

        {showExport && (
          <ExportDialog
            onPrint={() => window.print()}
            onClose={() => setShowExport(false)}
          />
        )}
      </div>
      {/* 🔑 HOPFÄLLD INSPEKTOR = BARA KANTEN. Förut fanns två ytor här: en
          22 px kollaps-list när panelen var öppen, och en 92 px KOLUMN när den
          var stängd — där bara en kort knapp låg högst upp och resten var tom
          bakgrund hela sidhöjden. Det var den vita spalten Calle pekade på, och
          den var dessutom bredare hopfälld (92) än öppen (22). Nu bär
          PanelEdge båda rollerna: klick fäller, drag ändrar bredd. */}
      {inspectorOpen ? (
        <div style={{ display: 'flex', flexShrink: 0, height: '100%', position: 'relative' }}>
          <PanelEdge
            name="inspector"
            side="right"
            open
            onMouseDown={onInspectorDrag}
            onToggle={() => setDrawer('closed')}
            onNudge={inspectorPanel.nudge}
            style={{ left: -6 }}
          />
          {editor.primarySelected?.type === 'shape' ? (
            <ShapeInspector
              element={editor.primarySelected}
              onUpdate={editor.handleToolbarUpdate}
              onSnapshot={snapshot}
              onDelete={editor.handleDelete}
              width={inspectorWidth}
            />
          ) : (
            <EditorInspector visibility={inspectorVisibility} onSnapshot={snapshot} onReplaceImage={setInspectorImageTarget} width={inspectorWidth} imageLookup={imageLookup} groupBy={groupBy} categoryColumns={categoryColumns} onGroupByChange={setGroupBy}
              root={(
                <CatalogRoot
                  documentStyles={documentStyles}
                  onDocumentStyleChange={setDocumentStyleFromMenu}
                  onApplyTemplate={handleApplyTemplate}
                  onApplyFull={applyFullTemplate}
                  onOpenSaveTemplate={() => setShowSaveTemplate(true)}
                  size={size}
                  onSizeChange={setSize}
                />
              )}
            />
          )}
        </div>
      ) : (
        <div className="pl-root" style={{ position: 'relative', width: 6, flexShrink: 0, height: '100%' }}>
          <PanelEdge
            name="inspector"
            side="right"
            open={false}
            onMouseDown={onInspectorDrag}
            onToggle={() => setDrawer('open')}
            onNudge={inspectorPanel.nudge}
            style={{ left: -3 }}
          />
        </div>
      )}
      <CatalogSelectionStyles />
      </div>
      )}
      {!isMobile && <TemplateTrialBar onApply={(patch, trial) => handleApplyTemplate(patch, { keepFields: trial?.id === 'mine' })} />}
      {showApplyToast && (
        <TemplateAppliedToast
          onUndo={() => {
            const prior = fullApplyPriorRef.current;
            if (prior) {
              useCatalogPageStore.getState().loadCatalogState(prior);
              if (prior.size) setSize(prior.size);
              fullApplyPriorRef.current = null;
            } else {
              undo();
            }
            setShowApplyToast(false);
          }}
          onClose={() => setShowApplyToast(false)}
        />
      )}
      {showSaveTemplate && (
        <SaveAsTemplateModal
          documentStyles={documentStyles}
          size={size}
          onClose={() => setShowSaveTemplate(false)}
        />
      )}
      {objMenu && (
        <CatalogContextMenu x={objMenu.x} y={objMenu.y} items={buildMenuItems(objMenu)} onClose={() => setObjMenu(null)} />
      )}
      {fieldMenu && (
        <CatalogContextMenu x={fieldMenu.x} y={fieldMenu.y} items={fieldMenuItems} onClose={() => setFieldMenu(null)} />
      )}
      {/* Feature discovery, one card at a time (plg-feature-discovery).
          Suppressed while a menu is open or an element is being edited — a
          nudge that lands mid-gesture is an interruption, not help. */}
      {!showExport && (
        <TryThisCard
          slot="catalog-idle"
          // 🔑 `showSiteImages` med i vakten: mätt i Chrome 2026-09-04 lyste
          // tips-kortet i nedre vänstra hörnet SAMTIDIGT som rutan det pekar på
          // låg öppen mitt på skärmen. Två rutor som säger samma sak är precis
          // vad PLG-grindens smakregel ("max EN ruta synlig åt gången") finns
          // för att förhindra.
          suppressed={!!fieldMenu || !!objMenu || !!editor.editingElementId || showSiteImages || clickNudgeOn}
          // Lyfts över cookie-bannern medan den syns (--consent-h, ConsentBanner).
          style={{ position: 'fixed', left: 20, bottom: 'calc(20px + var(--consent-h, 0px))', zIndex: 400 }}
        />
      )}
      {showSiteImages && <SiteImagePicker onClose={() => setShowSiteImages(false)} />}
    </div>
  );
}
