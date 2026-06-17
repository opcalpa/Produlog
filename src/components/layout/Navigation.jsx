import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import useIsMobile from '../../hooks/useIsMobile';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useProfileDrawer from '../../store/useProfileDrawer';
import { getAppThemes } from '../../hooks/useAppTheme';
import { useT, useLang, useSetLang } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import CustomThemeEditor from '../catalog/CustomThemeEditor';
import BrandSwitcher from '../workspace/BrandSwitcher';
import Logo from '../common/Logo';
import FeedbackButton from './FeedbackButton';

function LangToggle() {
  const lang = useLang();
  const setLang = useSetLang();
  return (
    <button
      onClick={() => setLang(lang === 'en' ? 'sv' : 'en')}
      className="transition-colors"
      style={{ fontSize: 11, fontWeight: 400, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', padding: '4px 6px' }}
      title={lang === 'en' ? 'Byt till svenska' : 'Switch to English'}
    >
      {lang === 'en' ? 'SV' : 'EN'}
    </button>
  );
}

// Three-state color mode: auto (follow the OS) → light → dark → auto. The
// icon shows the CURRENT mode; the tooltip says what a click switches to.
export const COLOR_MODE_CYCLE = { system: 'light', light: 'dark', dark: 'system' };
export const COLOR_MODE_NEXT_LABEL = {
  system: 'Switch to light mode',
  light: 'Switch to dark mode',
  dark: 'Follow system (auto)',
};
export const COLOR_MODE_ICONS = {
  light: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ),
  dark: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ),
  // Auto = half-filled circle (half sun / half moon).
  system: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none" />
    </svg>
  ),
};

function ColorModeToggle() {
  const appColorMode = useUiPrefsStore((s) => s.appColorMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const mode = COLOR_MODE_CYCLE[appColorMode] ? appColorMode : 'dark';
  return (
    <button
      onClick={() => setPref('appColorMode', COLOR_MODE_CYCLE[mode])}
      className="text-xs px-2 py-1 transition-colors flex items-center"
      style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
      title={COLOR_MODE_NEXT_LABEL[mode]}
      aria-label="Toggle color mode"
    >
      {COLOR_MODE_ICONS[mode]}
    </button>
  );
}

// Kept (not currently mounted) — see the note in the right cluster below: the
// app-palette theme toggle was pulled from the UI 2026-05-21 but the component
// and its state are retained for when it's reinstated.
// eslint-disable-next-line no-unused-vars
function ThemeToggle() {
  const [open, setOpen] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const ref = useRef(null);
  const currentId = useUiPrefsStore((s) => s.appThemeId);
  const savedCustomThemes = useUiPrefsStore((s) => s.savedCustomThemes) || [];
  const setPref = useUiPrefsStore((s) => s.setPref);
  const setPrefs = useUiPrefsStore((s) => s.setPrefs);
  const themes = getAppThemes();

  const t = useT();
  function deleteCustomTheme(id) {
    if (!confirm(t('deleteThemeConfirm') || 'Delete this custom theme?')) return;
    const next = savedCustomThemes.filter((x) => x.id !== id);
    const patch = { savedCustomThemes: next };
    if (currentId === id) patch.appThemeId = '';
    setPrefs(patch);
  }

  useEffect(() => {
    if (!open) return;
    function close(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="text-xs px-2 py-1 transition-colors flex items-center gap-1"
        style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
        title="App theme"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a10 10 0 0 1 0 20" fill="currentColor" opacity="0.15" />
        </svg>
      </button>
      {open && (
        <div className="pl-grid-menu absolute right-0 top-full mt-1 border rounded-lg w-52 z-50 flex flex-col max-h-[70vh]">
          {/* Customize button — always visible at top */}
          <button
            onClick={() => { setShowEditor(true); setOpen(false); }}
            className="w-full text-left px-3 py-2 text-[12px] font-medium hover:bg-gray-50 flex items-center gap-2 text-gray-800 border-b border-gray-100 flex-shrink-0 rounded-t-lg"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            {t('customize')}
          </button>

          {/* Scrollable theme list */}
          <div className="overflow-y-auto py-1 flex-1">
            <button
              onClick={() => { setPref('appThemeId', ''); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-[12px] hover:bg-gray-50 flex items-center gap-2 ${!currentId ? 'font-medium text-gray-900' : 'text-gray-600'}`}
            >
              <span className="w-3 h-3 rounded-full border border-gray-300 bg-white shrink-0" />
              Default
              {!currentId && <span className="ml-auto text-[10px] text-gray-400">active</span>}
            </button>
            <div className="border-t border-gray-100 my-1" />
            {themes.map((theme) => (
              <button
                key={theme.id}
                onClick={() => { setPref('appThemeId', theme.id); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 text-[12px] hover:bg-gray-50 flex items-center gap-2 ${currentId === theme.id ? 'font-medium text-gray-900' : 'text-gray-600'}`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-gray-200"
                  style={{ backgroundColor: theme.styles.bgColor === '#ffffff' ? theme.styles.accentColor : theme.styles.bgColor }}
                />
                {theme.name}
                {currentId === theme.id && <span className="ml-auto text-[10px] text-gray-400">active</span>}
              </button>
            ))}

            {savedCustomThemes.length > 0 && (
              <>
                <div className="border-t border-gray-100 my-1" />
                <div className="px-3 py-0.5 text-[9px] font-semibold text-gray-400 uppercase tracking-wider">{t('myThemes')}</div>
                {savedCustomThemes.map((theme) => (
                  <div key={theme.id} className="group flex items-center">
                    <button
                      onClick={() => { setPref('appThemeId', theme.id); setOpen(false); }}
                      className={`flex-1 text-left px-3 py-1.5 text-[12px] hover:bg-gray-50 flex items-center gap-2 ${currentId === theme.id ? 'font-medium text-gray-900' : 'text-gray-600'}`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-gray-200"
                        style={{ backgroundColor: theme.styles?.accentColor || theme.styles?.bgColor || '#ccc' }}
                      />
                      {theme.name}
                      {currentId === theme.id && <span className="ml-auto text-[10px] text-gray-400">active</span>}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteCustomTheme(theme.id); }}
                      className="px-2 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Delete"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {showEditor && <CustomThemeEditor onClose={() => setShowEditor(false)} />}
    </div>
  );
}

export default function Navigation() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const isDemo = useDemoMode();

  // In demo mode, paths are prefixed with /demo
  const pathname = isDemo ? location.pathname.replace(/^\/demo/, '') || '/' : location.pathname;
  const isTable = pathname === '/';
  const isCatalog = pathname === '/catalog';
  const isImages = pathname === '/images';
  const isProfile = pathname === '/profile';

  // Prefix for links — in demo mode all app routes live under /demo
  const base = isDemo ? '/demo' : '';
  const p = (path) => `${base}${path}`;

  function handleSignOut() {
    if (isDemo) {
      navigate('/');
    } else {
      supabase.auth.signOut();
    }
  }
  const currentView = searchParams.get('view') || 'all';

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  function handleNav(view) {
    setOpen(false);
    navigate(view === 'all' ? p('/') : `${p('/')}?view=${view}`);
  }

  // ── MOBILE: Bottom nav ──
  if (isMobile) {
    return (
      <>
        {/* Slim top bar — just logo + sign out */}
        <nav className="px-4 py-2.5 flex items-center justify-between sticky top-0 z-[60]" style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)' }}>
          {isDemo ? (
            <Logo height={20} style={{ color: 'var(--fg)' }} />
          ) : (
            <BrandSwitcher />
          )}
          <button
            onClick={handleSignOut}
            className="p-1 transition-colors"
            style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
            title="Sign out"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </nav>

        {/* Bottom nav */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 pb-[env(safe-area-inset-bottom)]" style={{ background: 'var(--bg-2)', borderTop: '1px solid var(--rule)' }}>
          <div className="flex justify-around h-14">
            <button
              onClick={() => navigate(p('/'))}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] transition-colors"
              style={{ color: isTable ? 'var(--accent)' : 'var(--fg-3)', background: 'transparent', border: 0 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10h18M3 14h18M3 18h18M3 6h18" />
              </svg>
              <span className="text-[10px] font-medium">{t('navTables')}</span>
            </button>
            <button
              onClick={() => navigate(p('/catalog'))}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] transition-colors"
              style={{ color: isCatalog ? 'var(--accent)' : 'var(--fg-3)', background: 'transparent', border: 0 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span className="text-[10px] font-medium">{t('navCatalog')}</span>
            </button>
            <button
              onClick={() => navigate(p('/images'))}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] transition-colors"
              style={{ color: isImages ? 'var(--accent)' : 'var(--fg-3)', background: 'transparent', border: 0 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span className="text-[10px] font-medium">{t('navImages')}</span>
            </button>
            <button
              onClick={isDemo ? () => navigate('/') : () => useProfileDrawer.getState().openProfile()}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] transition-colors"
              style={{ color: isProfile ? 'var(--accent)' : 'var(--fg-3)', background: 'transparent', border: 0 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span className="text-[10px] font-medium">{isDemo ? t('navSignIn') : t('navProfile')}</span>
            </button>
          </div>
        </nav>
      </>
    );
  }

  // ── DESKTOP: Top nav ──
  const viewLabel = isTable && currentView !== 'all'
    ? currentView === 'products' ? t('navProductTable')
      : currentView === 'collections' ? t('navCollectionsTable')
        : t('navCategoryTable')
    : t('navTables');

  // Route-adaptive breadcrumb label (the segment after "Workspace /")
  const sectionLabel = isImages ? t('navImages') : isProfile ? t('navProfile') : t('navTables');
  // Persistent Design / Data / Review mode toggle — identical to the catalog
  // EditorAppBar so the top chrome never "switches paradigm" between routes.
  // On non-catalog routes Data is the active mode (this IS the data surface).
  // Icons mirror EditorAppBar's mode toggle so the top chrome looks identical
  // across routes (the Data-surface app bar was rendering label-only).
  const MODE_ICONS = {
    design: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /><circle cx="11" cy="11" r="2" />
      </svg>
    ),
    data: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" />
      </svg>
    ),
    review: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
      </svg>
    ),
  };
  const MODES = [
    { id: 'design', label: 'Design', icon: MODE_ICONS.design, onClick: () => navigate(p('/catalog')) },
    { id: 'data', label: 'Data', icon: MODE_ICONS.data, onClick: () => navigate(p('/')) },
    { id: 'review', label: 'Review', icon: MODE_ICONS.review, onClick: () => navigate(p('/catalog')) },
  ];
  const activeMode = isTable ? 'data' : null;
  const iconBtn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' };

  return (
    <nav className="pl-root" style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0, color: 'var(--fg)', position: 'sticky', top: 0, zIndex: 60 }}>
      {/* Workspace */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
        <span style={{ width: 24, height: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
        {isDemo ? (
          <div className="pl-mono" style={{ fontSize: 11 }}>
            <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>workspace</div>
            <div style={{ color: 'var(--fg)' }}>Demo</div>
          </div>
        ) : (
          <BrandSwitcher />
        )}
      </div>

      {/* Breadcrumb — section + (on Tables) the All/Products/Categories switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', flex: 1, minWidth: 0 }}>
        <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>{sectionLabel} /</span>
        {isTable && (
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setOpen(!open)}
              className="pl-view-trigger inline-flex items-center gap-1.5"
              style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', border: 0, cursor: 'pointer' }}
            >
              {currentView === 'all' ? t('navAllTables') : viewLabel}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--fg-3)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {open && (
              <div className="pl-grid-menu absolute left-0 top-full mt-1.5 border rounded-lg z-50" style={{ minWidth: 200, padding: '5px 0' }}>
                {[
                  { view: 'all', label: t('navAllTables') },
                  { view: 'products', label: t('navProductTable') },
                  { view: 'categories', label: t('navCategoryTable') },
                  // Collections sits alone below a rule — it's a derived
                  // sibling module, not part of the core trio.
                  { view: 'collections', label: t('navCollectionsTable'), divider: true },
                ].map(({ view, label, divider }) => {
                  const sel = isTable && currentView === view;
                  return (
                    <div key={view}>
                      {divider && <div style={{ borderTop: '1px solid var(--rule)', margin: '5px 0' }} />}
                      <button
                        onClick={() => handleNav(view)}
                        className="pl-mono pl-caps w-full text-left flex items-center justify-between gap-3"
                        style={{ fontSize: 11, letterSpacing: '0.06em', padding: '9px 14px', color: sel ? 'var(--accent)' : 'var(--fg-2)', background: 'transparent', border: 0, cursor: 'pointer', boxShadow: sel ? 'inset 2px 0 0 0 var(--accent)' : 'none' }}
                      >
                        {label}
                        {sel && (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mode toggle — persistent across Catalog/Data/Review */}
      <div style={{ display: 'flex', alignItems: 'stretch', borderLeft: '1px solid var(--rule)', borderRight: '1px solid var(--rule)' }}>
        {MODES.map((m) => {
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              onClick={m.onClick}
              style={{ padding: '0 14px', display: 'flex', alignItems: 'center', gap: 8, color: active ? 'var(--accent)' : 'var(--fg-2)', background: active ? 'rgba(212,237,31,0.07)' : 'transparent', borderBottom: '2px solid ' + (active ? 'var(--accent)' : 'transparent'), border: 'none', borderBottomWidth: 2, fontSize: 12, fontWeight: 500, cursor: 'pointer' }}
            >
              {m.icon} {m.label}
            </button>
          );
        })}
      </div>

      {/* Right cluster — identical to EditorAppBar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 12px' }}>
        <button onClick={() => navigate(p('/'))} style={{ ...iconBtn, color: isTable ? 'var(--accent)' : 'var(--fg-3)' }} title={t('navTables')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10h18M3 14h18M3 18h18M3 6h18" /></svg>
        </button>
        <button onClick={() => navigate(p('/images'))} style={{ ...iconBtn, color: isImages ? 'var(--accent)' : 'var(--fg-3)' }} title={t('navImages')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
        </button>
        <button onClick={isDemo ? () => navigate('/') : () => useProfileDrawer.getState().openProfile()} style={{ ...iconBtn, color: isProfile ? 'var(--accent)' : 'var(--fg-3)' }} title={isDemo ? t('navSignIn') : t('navProfile')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
        </button>
        <FeedbackButton />
        <span style={{ width: 1, height: 22, background: 'var(--rule)', margin: '0 4px' }} />
        <ColorModeToggle />
        {/* App-palette themes (Nordic Minimal / Tokyo Precision / etc.) were
            removed from the UI 2026-05-21 — they only re-skinned the older
            --app-* vars and clashed visibly with the Direction-B chrome.
            Underlying state (appThemeId, customThemeStyles, savedCustomThemes)
            and the useAppTheme hook are kept so persisted prefs survive;
            bring the toggle back once the system holds up against the
            Direction-B + light/dark surfaces. */}
        <LangToggle />
        <button onClick={handleSignOut} style={iconBtn} title="Sign out">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
        </button>
      </div>
    </nav>
  );
}
