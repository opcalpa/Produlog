import { useState, useEffect } from 'react';
import { PANEL_TITLE_STYLE } from './PanelEdge';
import CatalogAssetsPanel from './CatalogAssetsPanel';
import { useT } from '../../i18n/useI18n';

// Direction B rail. DESIGN flyttade 2026-11-06 till inspektorns rot
// (inspector/CatalogRoot.jsx, kort `insp-root-design`). INNEHÅLL flyttade
// 2026-11-30 till toppraden (ToolbarContent.jsx, kort `insp-root-content`).
// Kvar här: Resurser, tills `insp-insert-from-library` tar bort menyn helt.
const TABS = [
  { id: 'assets', labelKey: 'editorSideAssets', icon: 'M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z' },
];

export default function CatalogSidebar({
  width,
  onDragHandle,
  edge,
  onPlaceAssetOnPage,
  onSetAssetAsBackground,
}) {
  // Which accordion sections are open — a SET, not one id. Single-open gjorde
  // att INNEHÅLL (vilka fält som är ibockade) och DESIGN (Tabell/Visual) aldrig
  // syntes samtidigt; Calle 2026-08-25: "jobbigt att flippa Tabell vs Visual
  // och sedan inte direkt kunna ändra vilken info som är iklickad, eller bara
  // se detta". Nu stänger en sektion bara sig själv. focusStyleSection och
  // produlog:sidebar-tab ÖPPNAR sin sektion utan att stänga andra.
  // Resurser är ensam kvar och står därför öppen från start: en meny med en
  // enda hopfälld rubrik är en extra klick utan val.
  const [openTabs, setOpenTabs] = useState(() => new Set(['assets']));
  const isTabOpen = (id) => openTabs.has(id);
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

    </aside>
  );
}
