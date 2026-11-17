import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useT } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import useCatalogsStore from '../../store/useCatalogsStore';
import useProfileStore from '../../store/useProfileStore';
import useCustomStore from '../../store/useCustomStore';
import { allDesigns } from '../../lib/customizer/drafts';
import ConfirmDialog from '../table/ConfirmDialog';
import { askConfirm } from '../../lib/ask';

/* SectionRail — the left-hand primary nav shared by BOTH top bars (Navigation
   on the Data surface, EditorAppBar on the Design surface). IA redesign
   2026-08-20 (Calle):

     [ TABELLER │ DESIGN ]  /  <entity ▾>

   · The word pair is FIXED — it never moves, on either surface, in either
     mode. This kills the "toggle shifts sideways" papercut of the old
     right-hand Design/Data tabs (which this rail replaces on both bars).
   · Click a word → navigate straight to that surface (Tabeller = the data
     surface, i.e. the old Data tab; Design = the catalog editor).
   · Hovering a word auto-opens its dropdown: Tabeller lists the table views,
     Design lists the brand's catalogs (+ new/duplicate/delete — the full
     CatalogSwitcher menu, now localized) and, last, Custom editions. Demo
     mode has no catalog persistence, so its Design menu is just Katalogen +
     Custom editions.
   · The entity slot after the pair shows the ACTIVE section's object:
     Data → current table view (click = same dropdown as the word);
     Design → the catalog title as an inline rename input (same wiring as the
     old EditorAppBar docName) + a chevron for the catalog menu.
   Word order Tabeller→Design mirrors the product story (spreadsheet in,
   catalog out) and keeps DESIGN adjacent to the catalog title. */

const HOVER_OPEN_MS = 170;
const HOVER_CLOSE_MS = 240;

const chevron = (open) => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--fg-3)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

// `active`: 'data' | 'design' | null (null = a sibling route like Images or
// Profile — both words render inactive-but-clickable and the entity slot shows
// the static `sectionLabel`).
export default function SectionRail({ active, sectionLabel, docName, onDocNameChange, onDesignClick }) {
  const t = useT();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemo = useDemoMode();
  const base = isDemo ? '/demo' : '';
  const customDrafts = useCustomStore((st) => st.drafts);

  // open: null | 'tables' | 'catalogs'
  const [open, setOpen] = useState(null);
  const [askDelete, setAskDelete] = useState(false);
  const rootRef = useRef(null);
  const timers = useRef({});

  const catalogs = useCatalogsStore((s) => s.catalogs);
  const activeId = useCatalogsStore((s) => s.activeId);
  const brandName = useProfileStore((s) => s.brandName);

  const currentView = searchParams.get('view') || 'all';
  const viewLabel = currentView === 'products' ? t('navProductTable')
    : currentView === 'categories' ? t('navCategoryTable')
      : currentView === 'collections' ? t('navCollectionsTable')
        : t('navAllTables');

  const nameOf = useCallback((c) => (c?.name || '').trim() || (brandName?.trim() ? t('railCatalogOfBrand', brandName.trim()) : t('railUntitledCatalog')), [brandName, t]);
  const activeCatalog = catalogs.find((c) => c.id === activeId) || catalogs[0];

  // Hover choreography: enter arms an open timer, leave arms a close timer;
  // moving between word and its menu cancels the close (menu-bar behavior).
  const arm = (menu) => {
    clearTimeout(timers.current.close);
    clearTimeout(timers.current.open);
    timers.current.open = setTimeout(() => setOpen(menu), HOVER_OPEN_MS);
  };
  const disarm = () => {
    clearTimeout(timers.current.open);
    clearTimeout(timers.current.close);
    timers.current.close = setTimeout(() => setOpen(null), HOVER_CLOSE_MS);
  };
  const pin = () => { clearTimeout(timers.current.close); clearTimeout(timers.current.open); };
  useEffect(() => () => { clearTimeout(timers.current.open); clearTimeout(timers.current.close); }, []);

  // Click-outside + Escape close (for the click-opened entity chevron case).
  useEffect(() => {
    if (!open) return undefined;
    function onDoc(e) { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(null); }
    function onKey(e) { if (e.key === 'Escape') setOpen(null); }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  function goTables(view = null) {
    setOpen(null);
    const home = `${base}/` === '//' ? '/' : `${base}/`;
    navigate(view && view !== 'all' ? `${home}?view=${view}` : home);
  }
  function goDesign() {
    setOpen(null);
    if (onDesignClick) onDesignClick();
    else navigate(`${base}/catalog`);
  }

  async function pickCatalog(id) {
    setOpen(null);
    if (id === activeId) { if (active !== 'design') goDesign(); return; }
    // switchCatalog persists the choice then reloads the CURRENT url — when
    // invoked from the Data surface we first point the url at the editor so
    // the reload lands there (choosing a catalog is a design-surface intent).
    if (active !== 'design') window.history.replaceState(null, '', `${base}/catalog`);
    useCatalogsStore.getState().switchCatalog(id);
  }

  const word = (label, isActive, handlers) => (
    <button
      {...handlers}
      data-rail-word
      className="pl-mono pl-caps"
      style={{
        fontSize: 11, letterSpacing: '0.08em', fontWeight: isActive ? 600 : 500,
        color: isActive ? 'var(--accent)' : 'var(--fg-3)',
        background: 'transparent', border: 0, cursor: 'pointer',
        padding: '0 2px', height: '100%', display: 'inline-flex', alignItems: 'center',
        boxShadow: isActive ? 'inset 0 -2px 0 0 var(--accent)' : 'none',
      }}
      onMouseOver={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--fg)'; }}
      onMouseOut={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--fg-3)'; }}
    >
      {label}
    </button>
  );

  const menuStyle = {
    position: 'absolute', left: 0, top: '100%', marginTop: 6, minWidth: 220,
    zIndex: 60, padding: '5px 0', borderRadius: 8, border: '1px solid var(--rule-2)',
  };
  const rowBase = {
    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 14px', fontSize: 12.5, textAlign: 'left', border: 0,
    background: 'transparent', cursor: 'pointer', color: 'var(--fg-2)',
  };
  const hover = {
    onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--bg-3)'; },
    onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent'; },
  };
  const check = (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  );

  const tablesMenu = (
    <div className="pl-grid-menu" style={menuStyle} onMouseEnter={pin} onMouseLeave={disarm}>
      {[
        { view: 'all', label: t('navAllTables') },
        { view: 'products', label: t('navProductTable') },
        { view: 'categories', label: t('navCategoryTable') },
        { view: 'collections', label: t('navCollectionsTable'), divider: true },
      ].map(({ view, label, divider }) => {
        const sel = active === 'data' && currentView === view;
        return (
          <div key={view}>
            {divider && <div style={{ borderTop: '1px solid var(--rule)', margin: '5px 0' }} />}
            <button
              onClick={() => goTables(view)}
              className="pl-mono pl-caps"
              style={{ ...rowBase, fontSize: 11, letterSpacing: '0.06em', color: sel ? 'var(--accent)' : 'var(--fg-2)', boxShadow: sel ? 'inset 2px 0 0 0 var(--accent)' : 'none', justifyContent: 'space-between' }}
              {...hover}
            >
              {label}
              {sel && check}
            </button>
          </div>
        );
      })}
    </div>
  );

  function confirmDelete() {
    if (catalogs.length <= 1) return; // never delete the last catalog
    setOpen(null);         // close the hover menu behind the dialog
    setAskDelete(true);    // app-themed dialog instead of native confirm() (which froze the app for ~45s)
  }

  // Custom editions (Calle 2026-11-06): the studio lives under Design, as the
  // last row of its menu. In demo (no catalog list) the menu is just the two
  // destinations, so the studio is findable there too.
  // Kort custom-designs-named-and-findable (Calle 2026-11-12): the newest sketches right under
  // the studio's row, one click to open; the rest in the studio's "Mina skisser".
  const recentSketches = allDesigns(customDrafts).slice(0, 5);
  const openSketch = (d) => { setOpen(null); navigate(`${base}/custom?row=${encodeURIComponent(d.originRowId)}&draft=${encodeURIComponent(d.id)}&via=menu`); };
  const sketchRows = recentSketches.length > 0 && (
    <div data-rail-sketches>
      <div className="pl-caps" style={{ padding: '4px 14px 2px 46px', fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.18em' }}>{t('railMySketches')}</div>
      {recentSketches.map((d) => {
        const label = d.title || d.product;
        return (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center' }} data-rail-sketch-row={d.id}>
            <button onClick={() => openSketch(d)} data-rail-sketch={d.id} style={{ ...rowBase, paddingLeft: 46, fontSize: 12, flex: 1, minWidth: 0 }} {...hover}>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--fg-2)' }}>
                {label}{d.product && d.title !== d.product && !d.title.startsWith(`${d.product} `) ? <span style={{ color: 'var(--fg-3)' }}> · {d.product}</span> : null}
              </span>
            </button>
            {/* Kort custom-sketch-delete: same confirm as "Radera katalogen" in this menu; in the
                studio the same delete has Ångra instead. */}
            <button
              type="button"
              data-rail-sketch-delete={d.id}
              title={t('railSketchDelete')}
              aria-label={`${t('railSketchDelete')}: ${label}`}
              onClick={async (e) => {
                e.stopPropagation();
                const ok = await askConfirm({
                  title: t('railSketchDeleteConfirm', label),
                  message: d.inCatalog ? t('railSketchDeleteKept') : undefined,
                  confirmLabel: t('railSketchDelete'),
                  danger: true,
                });
                if (ok) useCustomStore.getState().removeDraft(d.id);
              }}
              style={{ width: 30, height: 28, marginRight: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--fg-3)', flexShrink: 0 }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--bad)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--fg-3)'; }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
            </button>
          </div>
        );
      })}
      <button onClick={() => { setOpen(null); navigate(`${base}/custom?via=menu`); }} style={{ ...rowBase, paddingLeft: 46, fontSize: 11, color: 'var(--fg-3)' }} {...hover}>{t('railAllSketches')}</button>
    </div>
  );
  const customRow = (
    <>
    <button
      onClick={() => { setOpen(null); navigate(`${base}/custom?via=menu`); }}
      data-rail-custom-editions
      style={{ ...rowBase, alignItems: 'flex-start' }}
      {...hover}
    >
      <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)', paddingTop: 2 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z" /></svg>
      </span>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', color: 'var(--fg)' }}>{t('railCustomEditions')}</span>
        <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-3)', marginTop: 2 }}>{t('railCustomEditionsHint')}</span>
      </span>
    </button>
    {sketchRows}
    </>
  );

  const catalogsMenu = (
    <div className="pl-grid-menu pl-mono" style={{ ...menuStyle, minWidth: 260 }} onMouseEnter={pin} onMouseLeave={disarm}>
      <div className="pl-caps" style={{ padding: '7px 14px 5px', fontSize: 9, color: 'var(--fg-3)', letterSpacing: '0.18em' }}>
        {t('railCatalogsTitle')}
      </div>
      {catalogs.map((c) => {
        const sel = c.id === activeId;
        return (
          <button key={c.id} onClick={() => pickCatalog(c.id)} style={{ ...rowBase, color: sel ? 'var(--fg)' : 'var(--fg-2)', fontWeight: sel ? 500 : 400 }} {...hover}>
            <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
            </span>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(c)}</span>
            {sel && check}
          </button>
        );
      })}
      <div style={{ borderTop: '1px solid var(--rule)', margin: '4px 0' }} />
      <button onClick={() => { setOpen(null); useCatalogsStore.getState().createCatalog(t('railNewCatalogName', catalogs.length + 1)); }} style={rowBase} {...hover}>
        <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        </span>
        <span style={{ flex: 1 }}>{t('railNewCatalog')}</span>
      </button>
      <button onClick={() => { setOpen(null); const s = (activeCatalog?.name || '').trim(); useCatalogsStore.getState().duplicateCatalog(activeId, s ? t('railCopySuffix', s) : t('railNewCatalogName', catalogs.length + 1)); }} style={rowBase} {...hover}>
        <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="1.5" /><path d="M5 15V5a1 1 0 0 1 1-1h9" /></svg>
        </span>
        <span style={{ flex: 1 }}>{t('railDuplicateCatalog')}</span>
      </button>
      <button
        onClick={confirmDelete}
        disabled={catalogs.length <= 1}
        style={{ ...rowBase, color: catalogs.length > 1 ? 'var(--fg-2)' : 'var(--fg-4)', cursor: catalogs.length > 1 ? 'pointer' : 'not-allowed' }}
        onMouseEnter={(e) => { if (catalogs.length > 1) e.currentTarget.style.background = 'var(--bg-3)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        title={catalogs.length > 1 ? '' : t('railCatalogNeedsOne')}
      >
        <span style={{ width: 18, display: 'flex', justifyContent: 'center' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /></svg>
        </span>
        <span style={{ flex: 1 }}>{t('railDeleteCatalog')}</span>
      </button>
      <div style={{ borderTop: '1px solid var(--rule)', margin: '4px 0' }} />
      {customRow}
    </div>
  );

  const demoDesignMenu = (
    <div className="pl-grid-menu pl-mono" style={{ ...menuStyle, minWidth: 260 }} onMouseEnter={pin} onMouseLeave={disarm}>
      <button onClick={goDesign} style={rowBase} {...hover}>
        <span style={{ width: 18, display: 'flex', justifyContent: 'center', color: 'var(--fg-3)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
        </span>
        <span style={{ flex: 1 }}>{t('railOpenCatalog')}</span>
      </button>
      <div style={{ borderTop: '1px solid var(--rule)', margin: '4px 0' }} />
      {customRow}
    </div>
  );

  const designHover = { onMouseEnter: () => arm('catalogs'), onMouseLeave: disarm };

  return (
    <div ref={rootRef} style={{ display: 'flex', alignItems: 'stretch', gap: 0, padding: '0 16px', flex: 1, minWidth: 0, position: 'relative' }}>
      {/* Fixed word pair */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 14, position: 'relative' }}>
        <div style={{ display: 'inline-flex', alignItems: 'stretch', position: 'relative' }}
          onMouseEnter={() => arm('tables')} onMouseLeave={disarm}
        >
          {word(t('navTables'), active === 'data', { onClick: () => goTables(), 'data-tour': 'tab-products' })}
          {open === 'tables' && tablesMenu}
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'stretch', position: 'relative' }} {...designHover}>
          {/* Produkter → Katalog (Calle 2026-11-17): flikarna säger ordningen man
              jobbar i, samma ord som startsidan. "Design" lever kvar som
              inspektorns flik för utseendet. */}
          {word(t('navCatalog'), active === 'design', { onClick: goDesign, 'data-tour': 'tab-catalog' })}
          {open === 'catalogs' && (isDemo ? demoDesignMenu : catalogsMenu)}
        </div>
      </div>

      {/* Entity slot — the active section's current object */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 14, minWidth: 0, flex: 1 }}>
        <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)' }}>/</span>
        {active === null ? (
          <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', whiteSpace: 'nowrap' }}>{sectionLabel}</span>
        ) : active === 'data' ? (
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setOpen(open === 'tables' ? null : 'tables')}
              className="pl-view-trigger inline-flex items-center gap-1.5"
              style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', border: 0, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              {viewLabel}
              {chevron(open === 'tables')}
            </button>
          </div>
        ) : (
          <>
            <input
              value={docName ?? ''}
              onChange={(e) => onDocNameChange?.(e.target.value)}
              placeholder={t('editorNameCatalog')}
              spellCheck={false}
              style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', outline: 'none', border: 0, minWidth: 60, flex: '0 1 240px', textOverflow: 'ellipsis' }}
            />
            {!isDemo && (
              <button
                onClick={() => setOpen(open === 'catalogs' ? null : 'catalogs')}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: 5, background: 'transparent', border: 0, cursor: 'pointer' }}
                aria-haspopup="menu"
                aria-expanded={open === 'catalogs'}
                title={t('railCatalogsTitle')}
              >
                {chevron(open === 'catalogs')}
              </button>
            )}
          </>
        )}
      </div>

      {askDelete && (
        <ConfirmDialog
          title={t('railDeleteCatalog')}
          message={t('railDeleteCatalogConfirm', nameOf(activeCatalog))}
          confirmLabel={t('railDeleteCatalog')}
          cancelLabel={t('cancel')}
          danger
          onConfirm={() => { setAskDelete(false); useCatalogsStore.getState().deleteCatalog(activeId); }}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </div>
  );
}
