import { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useTableStore from '../../store/useTableStore';
import { useT } from '../../i18n/useI18n';
import SpecialPagePreview from './SpecialPagePreview';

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
    case 'free': return page.label || t('freePage') || 'Free Page';
    default: return entry.id;
  }
}

function pageTypeOf(entry, specialPages) {
  if (entry.type === 'data') return 'data';
  return specialPages[entry.id]?.type || 'free';
}

export default function PageRail({ currentPageIndex, onScrollToPage, onEditPage, pageWidthPx, pageHeightPx, tocCategories, embedded, bottomRail, sideRail }) {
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
  const rows = useTableStore((s) => s.rows);

  const dragFrom = useRef(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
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

  function handleDragStart(idx) {
    dragFrom.current = idx;
  }
  function handleDragOver(idx, e) {
    e.preventDefault();
    setDragOverIdx(idx);
  }
  function handleDrop(idx) {
    const from = dragFrom.current;
    dragFrom.current = null;
    setDragOverIdx(null);
    if (from == null || from === idx) return;
    // Build new pageOrder: find original positions of visibleEntries[from] and [idx]
    const fromEntry = visibleEntries[from];
    const toEntry = visibleEntries[idx];
    const fromPos = pageOrder.findIndex((e) => e.id === fromEntry.id);
    const toPos = pageOrder.findIndex((e) => e.id === toEntry.id);
    if (fromPos < 0 || toPos < 0) return;
    const next = [...pageOrder];
    const [moved] = next.splice(fromPos, 1);
    next.splice(toPos, 0, moved);
    setPageOrder?.(next);
  }

  // Direction B: always-on horizontal strip docked at the canvas bottom.
  // Reuses every store/drag/scroll/rename handler; only the wrapper layout
  // differs. embedded/default variants are left intact (de-risk).
  const thumbW = bottomRail ? 58 : sideRail ? 60 : THUMB_WIDTH;

  function renderThumb(entry, idx) {
    const type = pageTypeOf(entry, specialPages);
    const label = labelForEntry(entry, specialPages, t);
    const isFree = type === 'free';
    const isData = type === 'data';
    const isActive = currentPageIndex === idx;
    const isDragTarget = dragOverIdx === idx;
    const pageObj = !isData ? specialPages[entry.id] : null;

    const scale = pageWidthPx ? thumbW / pageWidthPx : 0.1;
    const thumbHeight = pageHeightPx ? Math.round(pageHeightPx * scale) : Math.round(thumbW * 1.414);

    return (
      <div
        key={entry.id}
        draggable
        onDragStart={() => handleDragStart(idx)}
        onDragOver={(e) => handleDragOver(idx, e)}
        onDrop={() => handleDrop(idx)}
        onDragEnd={() => { dragFrom.current = null; setDragOverIdx(null); }}
        onClick={() => onScrollToPage?.(idx)}
        onDoubleClick={() => {
          if (isFree) setRenamingId(entry.id);
          else if (!isData) onEditPage?.(entry.id);
        }}
        style={(bottomRail || sideRail) ? { width: thumbW, flexShrink: 0 } : undefined}
        className={`group relative rounded-lg border transition-all cursor-pointer select-none ${
          isActive
            ? 'border-gray-900 ring-2 ring-gray-900/20 bg-white'
            : isDragTarget
              ? 'border-indigo-400 bg-indigo-50/30'
              : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        title={label}
      >
        {/* Thumbnail surface */}
        {isData ? (
          <div
            className="flex items-center justify-center text-gray-300 bg-white rounded-t-lg relative"
            style={{ height: thumbHeight }}
          >
            <TypeIcon type={type} className="w-6 h-6" />
            {rows.length > 0 && (
              <span className="absolute top-1 right-1 text-[9px] bg-gray-900 text-white rounded-full px-1.5 py-0.5 font-medium">
                {rows.length}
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
      </div>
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
    return (
      <div
        className="pl-root"
        style={{ flexShrink: 0, width: 92, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)', height: '100%' }}
      >
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', padding: '10px 8px 8px', borderBottom: '1px solid var(--rule)', letterSpacing: '0.12em', textAlign: 'center' }}>
          {t('pages') || 'Pages'}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '10px 0' }}>
          {visibleEntries.map((entry, idx) => renderThumb(entry, idx))}
          <button
            onClick={() => addFreePage()}
            title={t('addFreePage') || '+ Add free page'}
            className="pl-iconbtn"
            style={{ flexShrink: 0, width: thumbW, height: 84, border: '1px dashed var(--rule-2)', color: 'var(--fg-3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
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
          {visibleEntries.map((entry, idx) => renderThumb(entry, idx))}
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
        {visibleEntries.map((entry, idx) => renderThumb(entry, idx))}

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
