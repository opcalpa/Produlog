import { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import { useT } from '../../i18n/useI18n';
import SpecialPagePreview from './SpecialPagePreview';
import PageClone from './PageClone';
import { PANEL_TITLE_STYLE } from './PanelEdge';

// Fixed display order for the special (template) pages in the "Add page" menu —
// mirrors the old PageListPanel card order (Front, Index, Story, Collection, Back).
const SPECIAL_ORDER = ['page_front', 'page_toc', 'page_brand', 'page_season', 'page_back'];

const THUMB_WIDTH = 92;

// Icon map per page type
function TypeIcon({ type, className = '' }) {
  const stroke = 'currentColor';
  switch (type) {
    case 'front':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <rect x="5" y="3" width="14" height="18" rx="1.5" />
          <line x1="8" y1="9" x2="16" y2="9" />
          <line x1="8" y1="13" x2="16" y2="13" />
        </svg>
      );
    case 'toc':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
          <circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" />
        </svg>
      );
    case 'brand':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" />
        </svg>
      );
    case 'season':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
        </svg>
      );
    case 'data':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <rect x="3" y="3" width="18" height="18" rx="1" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="3" y1="15" x2="21" y2="15" />
          <line x1="12" y1="3" x2="12" y2="21" />
        </svg>
      );
    case 'proposal':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <rect x="4" y="3" width="16" height="18" rx="1.5" />
          <rect x="7" y="9" width="5" height="7" />
          <line x1="14" y1="10" x2="17" y2="10" /><line x1="14" y1="13" x2="17" y2="13" />
        </svg>
      );
    case 'back':
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <rect x="5" y="3" width="14" height="18" rx="1.5" />
          <circle cx="12" cy="14" r="2" />
          <line x1="9" y1="8" x2="15" y2="8" />
        </svg>
      );
    case 'free':
    default:
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={className}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
  }
}

function labelForEntry(entry, specialPages, t) {
  if (entry.type === 'data') return t('dataPages') || 'Data Pages';
  const page = specialPages[entry.id];
  if (!page) return entry.id;
  if (page.label) return page.label;
  switch (page.type) {
    case 'front': return t('frontPage') || 'Front Page';
    case 'toc': return t('tableOfContents') || 'Contents';
    case 'brand': return t('brandIntroduction') || 'Brand Introduction';
    case 'season': return t('seasonCollection') || 'Collection';
    case 'back': return t('backPage') || 'Back Page';
    case 'proposal': return t('proposalPage') || 'Proposal';
    case 'free': return page.label || t('freePage') || 'Free Page';
    default: return entry.id;
  }
}

function pageTypeOf(entry, specialPages) {
  if (entry.type === 'data') return 'data';
  return specialPages[entry.id]?.type || 'free';
}

export default function PageRail({ currentPageIndex, onScrollToPage, onEditPage, pageWidthPx, pageHeightPx, tocCategories, embedded, bottomRail, sideRail, dataPageCount = 0, width, edge }) {
  const t = useT();
  const { pageOrder, specialPages, documentStyles } = useCatalogPageStore(useShallow((s) => ({
    pageOrder: s.pageOrder,
    specialPages: s.specialPages,
    documentStyles: s.documentStyles,
  })));
  const addFreePage = useCatalogPageStore((s) => s.addFreePage);
  const removeFreePage = useCatalogPageStore((s) => s.removeFreePage);
  const setPageOrder = useCatalogPageStore((s) => s.setPageOrder);
  const updatePageLabel = useCatalogPageStore((s) => s.updatePageLabel);
  const togglePage = useCatalogPageStore((s) => s.togglePage);

  // Profile presence — drives the "needs profile data" hint on Story/Collection,
  // preserved from the old PageListPanel BrandCard/SeasonCard.
  const { hasBrandData, hasSeasonData } = useProfileStore(useShallow((s) => ({
    hasBrandData: Boolean(s.brandStory || s.brandImage),
    hasSeasonData: Boolean(s.seasonTitle || s.seasonImage),
  })));

  const dragFrom = useRef(null);
  const addBtnRef = useRef(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  // "Add page" menu: which disabled special pages / blank page can be added.
  const [addMenu, setAddMenu] = useState(null); // null | { left, top }

  // Special (template) pages always exist in specialPages (enabled:false when
  // off), so re-enabling one is just togglePage(id) — no creation. List the
  // ones currently OFF for the "Add page" menu, in canonical order.
  const disabledSpecials = useMemo(
    () => SPECIAL_ORDER.filter((id) => specialPages[id] && !specialPages[id].enabled),
    [specialPages],
  );

  function openAddMenu() {
    const r = addBtnRef.current?.getBoundingClientRect();
    if (r) setAddMenu({ left: Math.round(r.right + 6), top: Math.round(r.top) });
    else setAddMenu({ left: 100, top: 100 });
  }
  function enableSpecial(id) {
    togglePage(id);          // enabled:false → true; the thumbnail appears in the rail
    onEditPage?.(id);        // open it for editing (parity with old PageListPanel add)
    setAddMenu(null);
  }
  function addBlankPage() {
    const id = addFreePage();
    onEditPage?.(id);
    setAddMenu(null);
  }
  function hideSpecial(id) {
    togglePage(id);          // enabled:true → false; drops out of visibleEntries
  }
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('produlog-pagerail-collapsed') === '1';
    } catch { return false; }
  });

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('produlog-pagerail-collapsed', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }

  const visibleEntries = useMemo(() =>
    (pageOrder || []).filter((entry) => {
      if (entry.type === 'data') return true;
      const page = specialPages[entry.id];
      if (!page) return false;
      if (page.type === 'free') return true;
      return page.enabled;
    }),
    [pageOrder, specialPages]
  );

  // Flatten logical entries into PHYSICAL pages so the rail mirrors the canvas:
  // a single `data` entry paginates into `dataPageCount` physical pages (the
  // canvas/DocumentPreview reports that count via onPageInfo). physIdx is the
  // physical page index — it matches DocumentPreview's [data-page] DOM order,
  // so numbering, the active highlight (currentPageIndex), and click-to-scroll
  // all line up. Falls back to 1 page per data block before the count arrives.
  const physicalList = useMemo(() => {
    const list = [];
    let phys = 0;
    for (const entry of visibleEntries) {
      if (entry.type === 'data') {
        const n = Math.max(1, dataPageCount || 1);
        for (let s = 0; s < n; s++) {
          list.push({ entry, physIdx: phys, dataSub: s, dataTotal: n });
          phys += 1;
        }
      } else {
        list.push({ entry, physIdx: phys, dataSub: null, dataTotal: 0 });
        phys += 1;
      }
    }
    return list;
  }, [visibleEntries, dataPageCount]);

  // Position of a logical entry in pageOrder (data has no id → match by type).
  function posOf(entry) {
    if (entry.type === 'data') return (pageOrder || []).findIndex((e) => e.type === 'data');
    return (pageOrder || []).findIndex((e) => e.id === entry.id);
  }

  function handleDragStart(entry) {
    dragFrom.current = entry;
  }
  function handleDragOver(physIdx, e) {
    e.preventDefault();
    setDragOverIdx(physIdx);
  }
  // Drag reorders LOGICAL pageOrder entries, even though the rail shows physical
  // pages: dragging any data sub-page moves the whole data block. Dropping within
  // the same logical entry (e.g. one data page onto another) is a no-op.
  function handleDrop(entry) {
    const fromEntry = dragFrom.current;
    dragFrom.current = null;
    setDragOverIdx(null);
    if (!fromEntry) return;
    const fromPos = posOf(fromEntry);
    const toPos = posOf(entry);
    if (fromPos < 0 || toPos < 0 || fromPos === toPos) return;
    const next = [...pageOrder];
    const [moved] = next.splice(fromPos, 1);
    next.splice(toPos, 0, moved);
    setPageOrder?.(next);
  }

  // Direction B: always-on horizontal strip docked at the canvas bottom.
  // Reuses every store/drag/scroll/rename handler; only the wrapper layout
  // differs. embedded/default variants are left intact (de-risk).
  // Miniatyren följer listens bredd i stället för att vara ett fast tal: drar
  // man ut listen ska sidorna faktiskt bli större, annars är breddandet bara
  // tomrum. 32 px är listens vaddering + kantens plats.
  const railW = typeof width === 'number' ? width : 92;
  const thumbW = bottomRail ? 58 : sideRail ? Math.max(44, railW - 32) : THUMB_WIDTH;

  function renderThumb(item) {
    const { entry, physIdx, dataSub, dataTotal } = item;
    const idx = physIdx;
    const type = pageTypeOf(entry, specialPages);
    const label = labelForEntry(entry, specialPages, t);
    const isFree = type === 'free';
    const isData = type === 'data';
    const isActive = currentPageIndex === idx;
    const isDragTarget = dragOverIdx === idx;
    const pageObj = !isData ? specialPages[entry.id] : null;
    const key = isData ? `data-${dataSub}` : entry.id;

    const scale = pageWidthPx ? thumbW / pageWidthPx : 0.1;
    const thumbHeight = pageHeightPx ? Math.round(pageHeightPx * scale) : Math.round(thumbW * 1.414);

    return (
      <div
        key={key}
        draggable
        onDragStart={() => handleDragStart(entry)}
        onDragOver={(e) => handleDragOver(idx, e)}
        onDrop={() => handleDrop(entry)}
        onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
        onClick={() => onScrollToPage?.(idx)}
        onDoubleClick={() => {
          if (isFree) setRenamingId(entry.id);
          else if (!isData) onEditPage?.(entry.id);
        }}
        style={(bottomRail || sideRail) ? { width: thumbW, flexShrink: 0 } : undefined}
        data-page-thumb="" data-tour={type === 'front' ? 'cover' : undefined}
        className={`group relative rounded-lg border transition-all cursor-pointer select-none ${
          isActive
            ? 'border-gray-900 ring-2 ring-gray-900/20 bg-white'
            : isDragTarget
              ? 'border-indigo-400 bg-indigo-50/30'
              : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        title={dataTotal > 1 ? `${label} ${dataSub + 1}/${dataTotal}` : label}
      >
        {/* Thumbnail surface */}
        {isData ? (
          <div
            className="flex items-center justify-center text-gray-300 bg-white rounded-t-lg relative overflow-hidden"
            style={{ height: thumbHeight }}
          >
            <TypeIcon type={type} className="w-6 h-6" />
            {/* Den riktiga sidan, nedskalad, ovanpå ikonen (ikonen syns tills duken ritat). */}
            <PageClone index={idx} width={thumbW} pageWidthPx={pageWidthPx} pageHeightPx={pageHeightPx} />
            {dataTotal > 1 && (
              <span className="absolute top-1 right-1 text-[9px] bg-gray-900 text-white rounded-full px-1.5 py-0.5 font-medium">
                {dataSub + 1}/{dataTotal}
              </span>
            )}
          </div>
        ) : pageObj ? (
          <div
            className="relative overflow-hidden bg-white rounded-t-lg"
            style={{ width: thumbW, height: thumbHeight, pointerEvents: 'none' }}
          >
            <div
              style={{
                width: pageWidthPx,
                height: pageHeightPx,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                position: 'relative',
                backgroundColor: pageObj.customBg || '#ffffff',
                backgroundImage: pageObj.backgroundImage ? `url(${pageObj.backgroundImage})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: `${pageObj.bgPositionX ?? 50}% ${pageObj.bgPositionY ?? 50}%`,
                opacity: 1,
              }}
            >
              <SpecialPagePreview
                page={pageObj}
                tocCategories={tocCategories || []}
                documentStyles={documentStyles}
                categoryPageMap={{}}
              />
            </div>
            {/* Type icon badge */}
            <div className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5 text-gray-400 backdrop-blur-sm" style={{ pointerEvents: 'none' }}>
              <TypeIcon type={type} className="w-3 h-3" />
            </div>
          </div>
        ) : (
          <div
            className="flex items-center justify-center text-gray-300 bg-white rounded-t-lg"
            style={{ height: thumbHeight }}
          >
            <TypeIcon type={type} className="w-6 h-6" />
          </div>
        )}

        {/* Label band */}
        <div className="px-1.5 py-1 border-t border-gray-100 flex items-center gap-1">
          <span className="text-[9px] text-gray-400 font-mono flex-shrink-0">{idx + 1}</span>
          {renamingId === entry.id ? (
            <input
              type="text"
              autoFocus
              defaultValue={label}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  updatePageLabel?.(entry.id, e.target.value.trim() || label);
                  setRenamingId(null);
                } else if (e.key === 'Escape') {
                  setRenamingId(null);
                }
              }}
              onBlur={(e) => {
                updatePageLabel?.(entry.id, e.target.value.trim() || label);
                setRenamingId(null);
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 min-w-0 text-[10px] border border-gray-300 rounded px-1 outline-none focus:ring-1 focus:ring-gray-400"
            />
          ) : (
            <span className="text-[10px] text-gray-700 truncate flex-1">{label}</span>
          )}
        </div>

        {/* Delete button (free pages only) */}
        {isFree && renamingId !== entry.id && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              removeFreePage(entry.id);
            }}
            className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white border border-gray-200 text-gray-300 hover:text-red-500 hover:border-red-300 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
            title={t('delete')}
          >
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        )}

        {/* Hide button (special / template pages) — turns the page off via
            togglePage, so it drops out of visibleEntries. Re-add it from the
            "+ Add page" menu. Uses togglePage (NOT removeFreePage, which guards
            type==='free'). */}
        {!isFree && !isData && pageObj && renamingId !== entry.id && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              hideSpecial(entry.id);
            }}
            className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white border border-gray-200 text-gray-300 hover:text-gray-700 hover:border-gray-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
            title={t('hidePage') || 'Hide page'}
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17.94 17.94A10 10 0 0 1 12 20C7 20 2.73 16.11 1 12a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c5 0 9.27 3.89 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22" /></svg>
          </button>
        )}
      </div>
    );
  }

  // "+ Add page" popover — lists the disabled special/template pages (re-enable
  // via togglePage) plus a blank page. Fixed-positioned so the narrow rail's
  // overflow never clips it. Rendered inside each variant's return.
  function renderAddMenu() {
    if (!addMenu) return null;
    const hover = {
      onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--bg-3)'; },
      onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent'; },
    };
    const rowStyle = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', padding: '7px 8px', color: 'var(--fg)', fontSize: 13, borderRadius: 8, background: 'transparent', transition: 'background 0.12s' };
    return (
      <>
        <div style={{ position: 'fixed', inset: 0, zIndex: 60 }} onClick={() => setAddMenu(null)} />
        <div
          style={{ position: 'fixed', left: addMenu.left, top: addMenu.top, zIndex: 61, width: 210, maxHeight: '70vh', overflowY: 'auto', background: 'var(--bg-2)', border: '1px solid var(--rule)', borderRadius: 10, boxShadow: '0 12px 32px rgba(0,0,0,0.28)', padding: 6 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', letterSpacing: '0.1em', padding: '4px 8px 6px' }}>
            {t('addPage') || 'Add page'}
          </div>
          {disabledSpecials.length === 0 && (
            <div style={{ fontSize: 11, color: 'var(--fg-4)', padding: '2px 8px 8px' }}>
              {t('allTemplatePagesOn') || 'All template pages are on.'}
            </div>
          )}
          {disabledSpecials.map((id) => {
            const page = specialPages[id];
            const needsProfile = (id === 'page_brand' && !hasBrandData) || (id === 'page_season' && !hasSeasonData);
            return (
              <div key={id}>
                <button {...hover} onClick={() => enableSpecial(id)} style={rowStyle}>
                  <span style={{ color: 'var(--fg-3)', display: 'flex', flexShrink: 0 }}><TypeIcon type={page.type} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>{labelForEntry({ id, type: page.type }, specialPages, t)}</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--fg-4)', flexShrink: 0 }}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                </button>
                {needsProfile && (
                  <button
                    onClick={() => { setAddMenu(null); useProfileDrawer.getState().openProfile(); }}
                    style={{ fontSize: 10, color: 'var(--accent)', padding: '0 8px 6px 30px', textAlign: 'left', width: '100%', textDecoration: 'underline', textUnderlineOffset: 2 }}
                  >
                    {t('setUpInProfile') || 'Set up in Profile'}
                  </button>
                )}
              </div>
            );
          })}
          <div style={{ height: 1, background: 'var(--rule)', margin: '6px 4px' }} />
          <button {...hover} onClick={addBlankPage} style={rowStyle}>
            <span style={{ color: 'var(--fg-3)', display: 'flex', flexShrink: 0 }}><TypeIcon type="free" /></span>
            <span style={{ flex: 1, minWidth: 0 }}>{t('addFreePage') || 'Blank page'}</span>
          </button>
        </div>
      </>
    );
  }

  if (collapsed && !embedded && !bottomRail) {
    return (
      <button
        onClick={toggleCollapsed}
        className="shrink-0 w-6 border-r border-gray-200 bg-gray-50/50 hover:bg-gray-100 transition-colors flex items-center justify-center group"
        title={t('pages')}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 group-hover:text-gray-600">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    );
  }

  if (sideRail) {
    // Hopfälld = BARA kanten, samma regel som vänstermenyn och Inspektorn. En
    // 0-bredds-div med overflow hade fortfarande fångat pekaren och lagt ett
    // osynligt band längs canvasens vänsterkant.
    if (edge && edge.open === false) {
      return (
        <div className="pl-root shrink-0 relative" style={{ width: 6, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)' }}>
          {edge.node}
        </div>
      );
    }
    return (
      <div
        className="pl-root relative"
        data-page-rail="" data-tour="page-rail"
        style={{ flexShrink: 0, width: railW, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)', height: '100%' }}
      >
        {/* Cellen i panelrubrikernas bar (stilen delad, PANEL_TITLE_STYLE).
            Ordet SIDOR togs bort 2026-11-30 (Calle: "det fattar ju folk");
            plusset för ny sida tar dess plats, överst och utanför rullningen
            (Calle 2026-08-27: ska alltid synas även med 15–20 sidor). */}
        <div className="pl-mono pl-caps" data-panel-title="pages" style={{ ...PANEL_TITLE_STYLE, display: 'flex', alignItems: 'center' }}>
          <button
            ref={addBtnRef}
            onClick={openAddMenu}
            title={t('addPage') || 'Add page'}
            aria-label={t('addPage') || 'Add page'}
            data-page-rail-add=""
            className="pl-iconbtn pl-mono"
            style={{ flexShrink: 0, width: 24, height: 24, border: 0, color: 'var(--fg-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '8px 0 10px' }}>
          {physicalList.map((item) => renderThumb(item))}
        </div>
        {renderAddMenu()}
        {edge?.node}
      </div>
    );
  }

  if (bottomRail) {
    return (
      <div
        className="pl-root"
        style={{ flexShrink: 0, height: 116, background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', color: 'var(--fg)' }}
      >
        <div className="pl-mono pl-caps" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 9, color: 'var(--fg-3)', padding: '8px 6px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'center', letterSpacing: '0.12em' }}>
          {t('pages') || 'Pages'}
        </div>
        <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px' }}>
          {physicalList.map((item) => renderThumb(item))}
          <button
            onClick={() => addFreePage()}
            title={t('addFreePage') || '+ Add free page'}
            className="pl-iconbtn"
            style={{ flexShrink: 0, width: thumbW, height: 82, border: '1px dashed var(--rule-2)', color: 'var(--fg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  const wrapperClasses = embedded
    ? "border-t border-gray-200 bg-gray-50/50 flex flex-col max-h-[40vh]"
    : "shrink-0 w-[112px] border-r border-gray-200 bg-gray-50/50 flex flex-col h-full";

  return (
    <div className={wrapperClasses}>
      {!embedded && (
        <div className="px-2 py-2 border-b border-gray-100 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">{t('pages')}</span>
          <button
            onClick={toggleCollapsed}
            className="text-gray-300 hover:text-gray-600 transition-colors"
            title={t('collapse') || 'Collapse'}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>
      )}
      {embedded && (
        <div className="px-3 py-2 border-b border-gray-100">
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">{t('pages')}</span>
        </div>
      )}
      <div className={embedded ? "flex-1 overflow-y-auto p-2 grid grid-cols-2 gap-2" : "flex-1 overflow-y-auto p-2 space-y-2"}>
        {physicalList.map((item) => renderThumb(item))}

        {/* Add free page */}
        <button
          onClick={() => addFreePage()}
          className="w-full aspect-[3/4] rounded-lg border-2 border-dashed border-gray-200 text-gray-300 hover:border-indigo-300 hover:text-indigo-500 transition-colors flex items-center justify-center"
          title={t('addFreePage') || '+ Add free page'}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
