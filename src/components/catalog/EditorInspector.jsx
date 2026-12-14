/* Right-side Inspector — Direction B (Instrument).
   Phase 4 chunk 4.4: selection-aware shell. Reads the parallel
   useCatalogSelection slice + the catalog overrides map. Ships the
   header (role · element-id · has-override badge), the global/override
   scope toggle (default per decision: override-if-exists-else-global),
   (the empty state is the catalog root, CatalogRoot). The actual edit controls
   (text / image / card bodies) are chunks 4.5–4.7 — routed here as
   labelled placeholders so the structure is in place. Built with
   Direction-B inline styles + tokens like EditorAppBar; .pl-root for
   the dark reset. Canonical: design-mode-interactive.html:449-491,
   editor-app.jsx:841-993. */

import { useState, useEffect, useMemo } from 'react';
import { useT } from '../../i18n/useI18n';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import ArrangePanel from './ArrangePanel';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { hasAnyOverride } from '../../lib/catalogOverrides';
import { pickRenderer } from '../../lib/layoutNormalize';
import TableSurfacePanel from './TableSurfacePanel';
import { trackActivation } from '../../lib/activation';
import { PANEL_TITLE_STYLE } from './PanelEdge';
import AccessoryDisplayPanel from './AccessoryDisplayPanel';
import ColorVariantsPanel from './ColorVariantsPanel';
import { roleLabel, pageLocator, FREE_ROLES, ancestryOf, childrenOf, ladderOf, nodeOf, canvasRoot, rowIdFromElementId } from './inspector/helpers';
import useTableStore from '../../store/useTableStore';
import { rowNames } from '../../lib/tableHealth';
import { ScopeToggle, ScopeResetRow, ProductFormatControl } from './inspector/controls';
import { SelectedBody, DataModeBody, MultiBody } from './inspector/selectionBodies';
import WhatShowsRow, { HiddenPointer } from './inspector/WhatShowsRow';
import WhatShowsPanel, { ModeTabs } from './inspector/WhatShowsPanel';
import { productPageParts, showAndSelect } from '../../lib/pageParts';

// Page-chrome roles are document-wide: they have no per-element override scope
// and no Style/Data flip. One source of truth keeps the header gating in sync.
const PAGE_CHROME_ROLES = ['page', 'pageHeader', 'pageFooter', 'pageNumber'];

// Friendly page name for a composed special page (keyed by its page id).
// Specialsidornas namn, på gränssnittets språk (stod hårdkodade på engelska).
const SPECIAL_PAGE_KEY = {
  page_front: 'pgFront',
  page_back: 'pgBack',
  page_brand: 'pgBrand',
  page_season: 'pgSeason',
  page_toc: 'pgToc',
};

// Universal, recurring object TYPES — the same Title / Eyebrow / Body / Divider
// / Logo appears on several pages but is ONE style identity (mass-styled via the
// role, overridable per instance with "Just this"). The element id is only the
// ADDRESS; the inspector frames these as "Type · on <page>", never as a
// page-specific object. Keep in sync with the universal page text roles.
const SEMANTIC_PAGE_ROLES = ['pageTitle', 'pageEyebrow', 'pageDescription', 'pageContact', 'coverDivider', 'pageLogo'];

export default function EditorInspector({ onSnapshot, onReplaceImage, width = 280, imageLookup = null, groupBy, categoryColumns, onGroupByChange, root = null, visibility = null }) {
  const t = useT();
  const selected = useCatalogSelectionStore((s) => s.selected);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const clearOverridesForRole = useCatalogPageStore((s) => s.clearOverridesForRole);

  const multi = selected.length > 1;
  // Same-role multi behaves like single (shared edit applied to all in one
  // undo step); mixed-role multi falls back to the count placeholder.
  const sameRole = multi && selected.every((s) => s.role === selected[0].role);
  // 2+ free overlay objects → show Arrange (align / distribute / gap), regardless
  // of whether they share a role.
  const arrangeFree = multi && selected.every((s) => FREE_ROLES.includes(s.role));
  const primary = selected.length === 1 ? selected[0] : (sameRole ? selected[0] : null);
  const siblingIds = sameRole ? selected.slice(1).map((s) => s.id) : [];
  const single = primary; // body components treat the primary as "single"

  const hasOverride = primary
    ? (sameRole
        ? selected.some((s) => hasAnyOverride(overrides[s.id]))
        : hasAnyOverride(overrides[primary.id]))
    : false;

  // Count of sibling elements sharing this role on the canvas → the
  // "All <role>s · N" affordance. Read off the live DOM (renderers tag
  // every instance with data-role); cheap, recomputed per selection.
  const roleCount = useMemo(() => {
    if (!single || typeof document === 'undefined') return 0;
    try {
      return document.querySelectorAll(
        `.pl-design-canvas [data-role="${single.role}"]`
      ).length || 1;
    } catch {
      return 1;
    }
  }, [single]);

  // How many overrides currently target this role → role-bulk reset (4.8).
  const roleOverrideCount = primary
    ? Object.values(overrides).filter((o) => o && o.role === primary.role).length
    : 0;
  const resetRole = () => {
    if (!primary) return;
    onSnapshot?.();
    clearOverridesForRole(primary.role);
  };

  // Scope is per-selection UI state. Decision: default to "override" when
  // the element already has one, else "global".
  const [scope, setScope] = useState('global');
  const singleId = single ? single.id : null;
  useEffect(() => {
    if (singleId) setScope(hasOverride ? 'override' : 'global');
  }, [singleId, hasOverride]);

  // Style | Data flip — when the current selection maps to a real table row
  // (any product role) or a category section, allow flipping the Inspector
  // body into the same vertical "All fields" form that Tables renders.
  // Lets the user edit row/category data without leaving Catalog mode.
  const [mode, setMode] = useState('style');
  const productRoles = ['productName', 'productPrice', 'productMeta', 'productDesc', 'productImage', 'productCard', 'productEyebrow', 'productRule'];
  const isProductSelection = !!(primary && productRoles.includes(primary.role));
  const isCategorySelection = !!(primary && primary.role === 'sectionTitle');
  const dataModeAvailable = isProductSelection || isCategorySelection;
  // Reset to Style if user clicks an element that has no Data view.
  useEffect(() => {
    if (!dataModeAvailable) setMode('style');
  }, [dataModeAvailable]);

  // ── Lagerstegen: härledd ur DOM:en vid varje markering. Kanvasen ritas om
  // efter selektionen, så läsningen görs efter en frame (tick) också.
  const [tick, setTick] = useState(0);
  // Rubriken "Hela katalogen" fäller ut listan över katalogens delar (Calle
  // 2026-12-01): förut låg den som en hopfälld rad längre ned, svår att hitta.
  const [ladderOpen, setLadderOpen] = useState(false);
  // 🔑 VARJE LED I SMULORNA ÄR EN MENY (Calle 2026-12-01): klick fäller ut
  // ledet självt överst (= gå dit) och dess delar under. Ersätter raden
  // "Inuti:" med knappar i panelen och ett eget "Inuti"-led i smulorna.
  // `crumbMenu` = 'catalog' | ett leds id | null.
  const [crumbMenu, setCrumbMenu] = useState(null);
  // 🔑 TVÅ FLIKAR (kort insp-what-then-how, förslag A, Calle ja 2026-12-13):
  // Vad visas (tratt) och Utseende (palett). Fliken står kvar när man klickar
  // runt i katalogen; markeringen ringas in i Vad visas. Utseende är förvalet,
  // så allt som fanns i panelen före flikarna står kvar där det stod.
  const [tab, setTab] = useState('look');
  const whatMode = tab === 'what';
  useEffect(() => {
    const toLook = () => setTab('look');
    const toTab = (e) => { if (e?.detail === 'what' || e?.detail === 'look') setTab(e.detail); };
    window.addEventListener('produlog:inspector-root', toLook);
    window.addEventListener('produlog:inspector-tab', toTab);
    return () => {
      window.removeEventListener('produlog:inspector-root', toLook);
      window.removeEventListener('produlog:inspector-tab', toTab);
    };
  }, []);
  const pickTab = (next) => {
    if (next !== tab) trackActivation('inspector_tab', { to: next, selected: selected.length });
    setTab(next);
  };
  useEffect(() => {
    const r = requestAnimationFrame(() => setTick((n) => n + 1));
    return () => cancelAnimationFrame(r);
  }, [selected]);
  // Tomt läge är startläget (kort `insp-root-as-start`): trappan läses innan
  // omslagen hunnit ritas. Läs om när kanvasens sidor byts, bara utan markering.
  const empty = selected.length === 0;
  useEffect(() => {
    if (!empty || typeof MutationObserver === 'undefined') return undefined;
    let r = 0;
    const mo = new MutationObserver(() => {
      if (r) return;
      r = requestAnimationFrame(() => { r = 0; setTick((n) => n + 1); });
    });
    mo.observe(canvasRoot(document), { childList: true, subtree: true });
    return () => { mo.disconnect(); if (r) cancelAnimationFrame(r); };
  }, [empty]);
  const onlyId = selected.length === 1 ? selected[0].id : null;
  const crumbs = useMemo(() => (onlyId ? ancestryOf(onlyId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick = läs om DOM:en efter ritning
    [onlyId, tick]);
  const insideKids = useMemo(() => (onlyId ? childrenOf(onlyId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick = läs om DOM:en efter ritning
    [onlyId, tick]);
  const ladder = useMemo(() => (selected.length === 0 ? ladderOf() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick = läs om DOM:en efter ritning
    [selected.length, tick]);
  // Ledens namn är de som redan används i rubriken (specialnamnen behålls).
  const labelFor = (it) => {
    if (!it) return '';
    if (it.role === 'page') return t('hdrProductPages');
    if (it.role === 'cover') return (SPECIAL_PAGE_KEY[String(it.id).replace(/::cover$/, '')] ? t(SPECIAL_PAGE_KEY[String(it.id).replace(/::cover$/, '')]) : t('hdrPage'));
    if (it.role === 'sectionTitle') return /^cat-sub::/.test(it.id || '') ? t('hdrSubCategory') : t('hdrMainCategory');
    return roleLabel(t, it.role);
  };
  // Ett led som hör till en produkt heter som produkten, inte "Produktkort".
  const crumbName = (it) => {
    const rid = rowIdFromElementId(it?.id);
    if (rid) {
      const { headers: hs, rows: rs } = useTableStore.getState();
      const r = rs.find((x) => String(x.id) === String(rid));
      const n = r ? rowNames(hs, rs, [r.id])[0] : '';
      if (n) return n;
    }
    return labelFor(it);
  };
  const ROW = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', textAlign: 'left', background: 'transparent', border: 0, borderRadius: 6, cursor: 'pointer', padding: '7px 10px', fontSize: 12 };
  // De yttre leden krymper med "…" så att det valda alltid syns helt
  // (mätt 2026-12-01: "Hela katalogen › Produktsidor › Produktkort ⌄" klipptes).
  const SHRINK = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1 };
  const SEP = { padding: '0 3px', flexShrink: 0 };
  const crumbBtnStyle = { background: 'transparent', border: 0, padding: 0, cursor: 'pointer', color: 'var(--fg-3)', font: 'inherit', letterSpacing: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2, textDecorationColor: 'var(--rule-2)' };
  const toRoot = () => {
    trackActivation('inspector_step', { from: primary?.role || null, to: 'catalog', via: 'crumb' });
    useCatalogSelectionStore.getState().clear();
  };
  const step = (to, via) => {
    trackActivation('inspector_step', { from: primary?.role || null, to: to.role, via });
    useCatalogSelectionStore.getState().select(to.id, to.role);
    try { nodeOf(to.id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch { /* ok */ }
  };

  useEffect(() => { setLadderOpen(false); setCrumbMenu(null); }, [selected.length, onlyId]);

  const showScope = !!(primary && primary.role !== 'sectionTitle' && primary.role !== 'pageLogo' && primary.role !== 'cover' && primary.role !== 'accessoryBlock' && primary.role !== 'colorVariants' && !FREE_ROLES.includes(primary.role) && !PAGE_CHROME_ROLES.includes(primary.role) && mode === 'style');

  // Trädet under "Hela katalogen ▾": samma lista i båda flikarna.
  const ladderMenu = ladder.length > 0 ? (
              <div data-ladder style={{ display: ladderOpen ? 'block' : 'none', margin: '0 0 12px', padding: 4, border: '1px solid var(--rule-2)', borderRadius: 8, background: 'var(--bg-2)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
                <button type="button" data-ladder-root onClick={() => setLadderOpen(false)}
                  style={{ ...ROW, background: 'var(--bg-3)', color: 'var(--fg)' }}>
                  <span>{t('hdrWholeCatalog')}</span><span aria-hidden="true">✓</span>
                </button>
                {ladder.map((item) => (
                  <button key={item.id} type="button" data-rung={item.role} onClick={() => { setLadderOpen(false); step(item, 'ladder'); }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    style={{ ...ROW, color: 'var(--fg-2)' }}>
                    <span>{labelFor(item)}</span>
                  </button>
                ))}
              </div>
  ) : null;

  return (
    <div
      className="pl-root"
      // 🔑 Panelen rullar själv (Calle 2026-12-01): utan egen rullning växte
      // den förbi skärmen, och ett hopp till Layout drog hela editorn uppåt.
      data-inspector-scroll
      style={{ width, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)', overflowY: 'auto', minHeight: 0, paddingBottom: 72 }}
      // paddingBottom: Kaisa-knappen (fast i hörnet) låg över CENTRERA längst ned (småskav 1, UX-rond 2026-12-07).
    >
      {/* Panelens identitet: raden läser ALLTID "Selection", också tom. Förut
          hette den tomma panelen "Inspector" och den fyllda "Selection · X" —
          samma yta, två namn, och det var precis det som gjorde vänstermenyn
          och Inspektorn svåra att skilja åt.

          🔑 RUBRIKRADEN LIGGER UTANFÖR MARKERINGSBLOCKET, inte inuti det.
          Mätt 2026-08-27 efter att Calle sa "ska kännas som en och samma bar":
          raden ärvde `--bg-3` från markeringsblocket (230,230,224) medan PAGES
          låg på 241 och CATALOG på 250 — tre bakgrunder i en bar som ska läsa
          som en. Vadderingen satt dessutom på föräldern, vilket sköt raden tio
          pixlar ned. Nu bär raden sin egen delade stil (PANEL_TITLE_STYLE) och
          markeringens ton färgar bara innehållet UNDER den. */}
      <div className="pl-mono pl-caps" data-panel-title="selection" style={{ ...PANEL_TITLE_STYLE, position: 'sticky', top: 0, zIndex: 3, flexShrink: 0 }}>
          {/* 🔑 BRÖDSMULOR I RUBRIKRADEN (kort `inspector-layer-ladder`). Kortets
              fria klickyta är 5 % (bild + namn + pris täcker resten), så vägen
              upp i trappan måste bo här: varje led bakom det valda är en knapp.
              Flerval: smulorna döljs, "N element" står kvar.

              🔑 ROTEN (kort `insp-root-design`, 2026-11-06): första ledet är
              alltid "Hela katalogen" och tar en dit (avmarkerar). Tom panel =
              roten själv. Förut stod "Markering ·" här, ett prefix som inte
              gick att klicka på och inte sa vart man kunde gå. */}
          {selected.length === 0 ? (
            <button type="button" data-root-title data-ladder-toggle aria-expanded={ladderOpen} title={t('inspPickPart')}
              onClick={() => setLadderOpen((o) => !o)}
              style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', color: ladderOpen ? 'var(--fg)' : 'inherit', font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {t('hdrWholeCatalog')}
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: ladderOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }}><polyline points="6 9 12 15 18 9" /></svg>
            </button>
          ) : (
            // Raden är 280 px och en rad hög (samma höjd som de andra
            // panelernas rubriker). Med tre led klipptes det VALDA bort i prod
            // (2026-11-06). Med roten först räcker inte ens närmaste föräldern
            // (mätt: 265 px innehåll i 247), så vid två led eller fler blir alla
            // mellanled "…" (namnet i title). Roten och det valda skrivs alltid
            // ut. Varje led går att klicka.
            <span data-crumbs style={{ textTransform: 'none', letterSpacing: '0.04em', minWidth: 0, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <button type="button" data-crumb="catalog" aria-expanded={crumbMenu === 'catalog'}
                onClick={() => setCrumbMenu((m) => (m === 'catalog' ? null : 'catalog'))}
                title={t('inspPickPart')}
                className="pl-mono"
                // Roten krymper först, så att produktens namn får plats.
                style={{ ...crumbBtnStyle, ...SHRINK, flexShrink: 6 }}>
                {selected.length === 1 && crumbs.length > 0 ? t('crumbRoot') : t('hdrWholeCatalog')}
              </button><span style={SEP}>›</span>
              {/* Mellanleden blir ETT "…" och närmaste föräldern får sitt
                  namn, för en produkt dess eget ("Lina Bedlinen Set ›
                  Produktnamn"), Calle 2026-12-14: två "…" sa ingenting. */}
              {selected.length === 1 && crumbs.length > 1 && (
                <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                  <button type="button" data-crumb={crumbs[0].role} data-crumb-more aria-expanded={crumbMenu === crumbs[0].id}
                    onClick={() => setCrumbMenu((m) => (m === crumbs[0].id ? null : crumbs[0].id))}
                    title={crumbs.slice(0, -1).map(labelFor).join(' › ')} aria-label={crumbs.slice(0, -1).map(labelFor).join(' › ')}
                    className="pl-mono"
                    style={crumbBtnStyle}>
                    …
                  </button><span style={SEP}>›</span>
                </span>
              )}
              {selected.length === 1 && crumbs.length > 0 && (() => {
                const c = crumbs[crumbs.length - 1];
                const name = crumbName(c);
                return (
                  <span style={{ display: 'flex', alignItems: 'center', minWidth: 0, flexShrink: 1 }}>
                    <button type="button" data-crumb={c.role} aria-expanded={crumbMenu === c.id}
                      onClick={() => setCrumbMenu((m) => (m === c.id ? null : c.id))}
                      title={name} aria-label={name}
                      className="pl-mono"
                      style={{ ...crumbBtnStyle, ...SHRINK }}>
                      {name}
                    </button><span style={SEP}>›</span>
                  </span>
                );
              })()}
              {(() => {
                const label = selected.length === 1 && crumbs.length > 0 ? labelFor(primary)
                  : multi && !sameRole ? t('hdrMultiSelection')
                  : (() => {
                    if (primary.role === 'sectionTitle') {
                      const cm = /^cat-(cat|sub)::/.exec(primary.id || '');
                      return cm && cm[1] === 'sub' ? t('hdrSubCategory') : t('hdrMainCategory');
                    }
                    if (primary.role === 'cover') return labelFor(primary);
                    if (primary.role === 'page') return t('hdrProductPages');
                    return roleLabel(t, primary.role) + (sameRole ? ` · ${selected.length}` : '');
                  })();
                const hasKids = selected.length === 1 && insideKids.length > 0 && mode === 'style';
                if (!hasKids) return <span style={{ color: 'var(--fg-2)', flexShrink: 0 }}>{label}</span>;
                const open = crumbMenu === primary.id;
                return (
                  <button type="button" data-crumb-current data-inside-toggle aria-expanded={open}
                    onClick={() => setCrumbMenu((m) => (m === primary.id ? null : primary.id))}
                    className="pl-mono"
                    style={{ ...crumbBtnStyle, textDecoration: 'none', color: 'var(--fg-2)', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                    {label}<svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none' }}><polyline points="6 9 12 15 18 9" /></svg>
                  </button>
                );
              })()}
            </span>
          )}
      </div>
      <ModeTabs mode={tab} onMode={pickTab} />
      {/* Markeringens ton ligger HÄR, under rubrikraden — inte på den. */}
      {/* Står bara namnet här och det redan syns i smulorna, ritas ingen tom
          grå rand (Calle 2026-12-01, Framsida). */}
      <div style={{ display: (whatMode ? !crumbMenu && !ladderOpen : (single && !multi && !showScope && !crumbMenu && !dataModeAvailable)) ? 'none' : undefined, padding: '10px 16px 14px', borderBottom: '1px solid var(--rule)', background: single || multi ? 'var(--bg-3)' : 'transparent' }}>
        {crumbMenu && selected.length > 0 && (() => {
          // Menyn för ett led: ledet självt överst (= gå dit), dess delar under.
          const isCat = crumbMenu === 'catalog';
          const isCurrent = crumbMenu === primary?.id;
          const self = isCat ? null : (isCurrent ? primary : crumbs.find((c) => c.id === crumbMenu));
          const items = isCat ? ladderOf() : isCurrent ? insideKids : childrenOf(crumbMenu);
          const goSelf = () => { setCrumbMenu(null); if (isCat) toRoot(); else if (!isCurrent && self) step(self, 'crumb'); };
          return (
            <div data-crumb-menu={isCat ? 'catalog' : self?.role} {...(isCurrent ? { 'data-inside': '' } : {})}
              style={{ margin: '0 0 12px', padding: 4, border: '1px solid var(--rule-2)', borderRadius: 8, background: 'var(--bg-2)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
              <button type="button" data-crumb-self onClick={goSelf}
                style={{ ...ROW, background: isCurrent ? 'var(--bg-3)' : 'transparent', color: 'var(--fg)' }}>
                <span>{isCat ? t('hdrWholeCatalog') : labelFor(self)}</span>{isCurrent && <span aria-hidden="true">✓</span>}
              </button>
              {items.map((k) => {
                const here = k.id === primary?.id || crumbs.some((c) => c.id === k.id);
                return (
                  <button key={k.id} type="button" data-rung={k.role} onClick={() => { setCrumbMenu(null); step(k, isCurrent ? 'rung' : 'crumb'); }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    style={{ ...ROW, paddingLeft: 20, color: here ? 'var(--fg)' : 'var(--fg-2)' }}>
                    <span>{labelFor(k)}</span>{here && <span aria-hidden="true">•</span>}
                  </button>
                );
              })}
              {/* Avslagna delar på produktsidorna står kvar här med Visa: vägen
                  tillbaka (kort find-the-setting-anywhere, samma register). */}
              {self?.role === 'page' && productPageParts(documentStyles || {}).filter((p) => !p.isOn(documentStyles || {})).map((p) => (
                <button key={`off-${p.id}`} type="button" data-crumb-off-part={p.id}
                  onClick={() => { setCrumbMenu(null); showAndSelect(p.id); }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  style={{ ...ROW, paddingLeft: 20, color: 'var(--fg-4)' }}>
                  <span>{t(p.label)}</span><span style={{ color: 'var(--accent)', fontSize: 11 }}>{t('ppShow')}</span>
                </button>
              ))}
            </div>
          );
        })()}
        {whatMode ? (
          ladderOpen && selected.length === 0 ? ladderMenu : null
        ) : primary ? (
          // 🔑 RÄCKVIDDEN STÅR PÅ DOMRADEN (kort `insp-scope-one-line`, Calle
          // 2026-11-05). Förut en egen ruta med rubrik, två 41 px-knappar och ett
          // stycke (≈120 px) överst i varje val, fast "Alla" är rätt i 90 % av
          // fallen. Nu ett litet segment efter namnet; konsekvensen bor i title.
          // flexWrap: ett långt namn trycker segmentet till nästa rad i stället
          // för att klippas.
          <div data-insp-domrow style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10, rowGap: 6, marginTop: 2 }}>
          {/* Namnet står redan i smulorna. Det upprepas här bara där det bär
              räckvidden (Alla/Bara detta), inte på en sida som Framsida. */}
          <div className="pl-mono" title={primary.id} style={{ display: showScope ? undefined : 'none', fontSize: 15, fontWeight: 600, color: 'var(--accent)', wordBreak: 'break-all', flex: '1 1 auto', minWidth: 0 }}>
            {(() => {
              // Category header → show the friendly value name, not the
              // technical `cat-(cat|sub)::Value` id.
              if (primary.role === 'sectionTitle') {
                const cm = /^cat-(?:cat|sub)::(.+)$/.exec(primary.id || '');
                return cm ? cm[1] : primary.id;
              }
              // Product/data spread — "Product pages · all" makes the scope
              // explicit (vs special pages, which select individually).
              if (primary.role === 'page') return t('hdrProductPagesAll');
              // Accessory block — document-wide style, so frame it as "all"
              // rather than exposing the technical acc-<rowid> address.
              if (primary.role === 'accessoryBlock') return t('hdrAccessoriesAll');
              // Färgvarianter — samma dokumentbredd som tillbehören, så samma
              // "alla"-inramning i stället för adressen colors-<rowid>.
              if (primary.role === 'colorVariants') return t('hdrColorVariantsAll');
              if (PAGE_CHROME_ROLES.includes(primary.role)) {
                return t('hdrRoleAllPages', roleLabel(t, primary.role));
              }
              if (primary.role === 'cover') {
                return (SPECIAL_PAGE_KEY[primary.id.replace(/::cover$/, '')] ? t(SPECIAL_PAGE_KEY[primary.id.replace(/::cover$/, '')]) : t('hdrPage'));
              }
              if (FREE_ROLES.includes(primary.role)) return roleLabel(t, primary.role);
              // Recurring TYPE on a special page → "Title · Back page", framing
              // it as the shared type located on a page, not a per-page object.
              if (!sameRole) {
                const loc = pageLocator(primary.id);
                if (loc && SEMANTIC_PAGE_ROLES.includes(primary.role)) {
                  return t('hdrRoleLoc', roleLabel(t, primary.role), t(loc));
                }
              }
              // 🔑 SISTA UTVÄGEN VAR EN VARIABEL. `sameRole` kräver `multi`
              // (rad 54–57), så en ENSAM markering föll alltid hit och fick
              // `primary.id` som rubrik: "col-h1::title", "row-3::name".
              // Cowork 2026-08-26: "just den sortens detalj som avgör om ett
              // verktyg känns premium eller som någons interna admin-panel."
              // Kartan fanns redan i inspector/helpers.js — den anropades bara
              // aldrig på den här grenen. Adressen lever kvar som `title` för
              // felsökning, där den inte syns för Vanessa.
              if (sameRole) return t('hdrNRoles', selected.length, roleLabel(t, primary.role).toLowerCase());
              return roleLabel(t, primary.role) || primary.id;
            })()}
            {hasOverride && (
              <span className="pl-mono pl-caps" style={{ marginLeft: 8, fontSize: 9, color: 'var(--warn)', whiteSpace: 'nowrap' }}>{t('hdrOverride')}</span>
            )}
          </div>
          {showScope && (
            <ScopeToggle scope={scope} setScope={setScope} role={primary.role} roleCount={roleCount} multiCount={sameRole ? selected.length : 0} roleOverrideCount={roleOverrideCount} onResetRole={resetRole} />
          )}
          </div>
        ) : multi ? (
          <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2 }}>
            {t('hdrNElements', selected.length)}
          </div>
        ) : (
          // TOMT LÄGE = KATALOGENS ROT + TRAPPAN. Överst det som gäller hela
          // katalogen (Mall/Varumärke/Format, kort `insp-root-design`), under
          // det trappan: vad man kan klicka på. Härledd ur DOM:en, så den
          // alltid stämmer med mallen. Klick = välj första förekomsten.
          // Dom 2026-11-30 (kort editor-top-bars-cleanup): roten säger sin
          // räckvidd på EN rad, hjälpen är ett ⓘ, och listan över det som går
          // att välja är EN hopfälld rad (ett klick i katalogen gör samma sak).
          <>
            {ladderMenu}
            <div data-root-scope style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--fg-3)', margin: '2px 0 10px' }}>
              <span>{t('inspScopeWhole')}</span>
              <span className="pl-tt" data-tt={t('inspRootHelp')} aria-label={t('inspRootHelp')} role="img"
                style={{ width: 18, height: 18, borderRadius: '50%', border: '1px solid var(--rule-2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, cursor: 'help', flexShrink: 0 }}>i</span>
            </div>
            <div style={{ margin: '0 -16px' }}><HiddenPointer visibility={visibility} onOpen={() => pickTab('what')} /></div>
            {root}
          </>
        )}

        {/* Inuti: barnen till det valda (bara när det har några). Klick =
            välj barnet i samma objekt; Alla/Bara detta fungerar som vanligt. */}

        {/* `productCard` låg först i den här uteslutningen, vilket gjorde att
            kortet ALDRIG kunde säga "alla kort" — varje reglage skrev en
            per-kort-override. Nu är kortet med, med Alla som förval, precis som
            smakräcket i `product-object-position-offset` kräver: en ändring
            betyder normalt att man designar om mallen, inte pillar på ett kort. */}
        {/* Återställ-raden hör till räckvidden men tar plats bara när det finns
            något att återställa: den ritas under domraden, inte i den. */}
        {!whatMode && showScope && scope === 'override' && roleOverrideCount > 0 && (
          <ScopeResetRow role={primary.role} roleOverrideCount={roleOverrideCount} onResetRole={resetRole} />
        )}

        {!whatMode && dataModeAvailable && (
          <div style={{ marginTop: 12, display: 'flex', gap: 0, border: '1px solid var(--rule-2)', background: 'var(--bg)' }}>
            {[
              { key: 'style', label: t('inspTabStyle') },
              { key: 'data', label: t('inspTabData') },
            ].map(({ key, label }) => {
              const active = mode === key;
              return (
                <button
                  key={key}
                  onClick={() => setMode(key)}
                  className="pl-mono pl-caps"
                  style={{
                    flex: 1, padding: '7px 10px', fontSize: 9, cursor: 'pointer',
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--bg)' : 'var(--fg-3)',
                    border: 0, fontWeight: active ? 600 : 400, letterSpacing: '0.08em',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-product display format (Card ↔ Row) — lets the user mix table and
          card presentation on the same page. Sits at the very top of the body,
          above the role-specific style controls, since it changes WHAT kind of
          object this is rather than its styling. */}


      {/* Whole-table surfaces + theme presets — the primary editing level when
          the user clicks anywhere in a Table-layout catalog. Document-wide by
          design; the per-role controls below stay the granular escape hatch. */}

      {whatMode && (
        <>
          {selected.length === 1 && <WhatShowsRow elementId={primary?.id} visibility={visibility} />}
          <WhatShowsPanel visibility={visibility ? { ...visibility, groupBy, onGroupByChange, categoryColumns: categoryColumns || [] } : null} />
        </>
      )}
      {!whatMode && (<>
      {/* Vad som visas och döljs bor under fliken Vad visas; här bara en rad dit. */}
      {selected.length === 1 && mode === 'style' && <HiddenPointer visibility={visibility} onOpen={() => pickTab('what')} />}

      {arrangeFree && <ArrangePanel selectedIds={selected.map((s) => s.id)} onSnapshot={onSnapshot} />}

      {mode === 'data' && dataModeAvailable ? (
        <DataModeBody single={primary} isCategorySelection={isCategorySelection} imageLookup={imageLookup} />
      ) : primary && primary.role === 'accessoryBlock' ? (
        <AccessoryDisplayPanel onSnapshot={onSnapshot} />
      ) : primary && primary.role === 'colorVariants' ? (
        <ColorVariantsPanel onSnapshot={onSnapshot} />
      ) : primary ? (
        <SelectedBody single={primary} extraIds={siblingIds} scope={scope} hasOverride={hasOverride} onSnapshot={onSnapshot} onReplaceImage={onReplaceImage} layoutProps={{ groupBy, categoryColumns, onGroupByChange }} onEditData={dataModeAvailable ? () => setMode('data') : undefined} />
      ) : multi ? (
        <MultiBody count={selected.length} />
      ) : null}
      {/* Kort ↔ Rad för just den här produkten: bara under Bara detta, längst
          ned som en rad (kort `insp-scope-one-line`). */}
      {isProductSelection && mode === 'style' && (
        <ProductFormatControl ids={selected.map((s) => s.id)} onSnapshot={onSnapshot} onlyWhenException={scope !== 'override'} />
      )}
      {/* Hela tabellens utseende bor på produktsidorna (kort
          `insp-table-surface-is-a-wall`); här en väg dit, inte panelen själv. */}
      {(isProductSelection || isCategorySelection) && mode === 'style' && pickRenderer(documentStyles) === 'table' && (
        <TableSurfacePanel />
      )}
      </>)}
    </div>
  );
}
