/* Editor top app bar — Direction B (Instrument).
   Ported from Design/20260518/handoff/surfaces/editor-app.jsx (AppBar).
   Chrome-only: wrapped in .pl-root so the scoped dark reset applies here
   while the existing Tailwind editor body stays untouched. Every control
   is wired to real behavior (no dead buttons): Mode toggle drives the
   parent's mode, Export dispatches the existing produlog:open-export
   event, Present calls the parent's presentation handler. */

import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useT, useLang, useSetLang } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import SaveStatusIndicator from './SaveStatusIndicator';
import { COLOR_MODE_CYCLE, COLOR_MODE_NEXT_LABEL, COLOR_MODE_ICONS } from '../layout/Navigation';
import FeedbackButton from '../layout/FeedbackButton';
import useProfileDrawer from '../../store/useProfileDrawer';
import BrandSwitcher from '../workspace/BrandSwitcher';
import CatalogSwitcher from './CatalogSwitcher';

const NI = {
  images: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>,
  profile: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  signout: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>,
  sun: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>,
  moon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>,
};

const I = {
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
  play: (
    <svg width="11" height="11" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>
  ),
  download: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  save: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" />
    </svg>
  ),
};

// Editing modes (centre toggle). Review is a mode too, but lives in the right
// "ship" cluster (Review → Present → Export) — it's the check-before-output
// step, so it reads better next to Present/Export than among the edit surfaces.
const EDIT_MODES = [
  { id: 'design', labelKey: 'editorTabDesign', icon: I.design },
  { id: 'data', labelKey: 'editorTabData', icon: I.data },
];

// The avatar IS the profile button: clicking it opens a small menu with
// "Profile settings" (opens the profile drawer) and "Sign out". This folds
// the former standalone profile + sign-out icon buttons into one control.
function ProfileMenu({ initial, label, onProfile, onSignOut, onSignIn, isDemo, t }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const item = {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
    padding: '7px 12px', background: 'transparent', border: 0,
    fontSize: 12, color: 'var(--fg)', cursor: 'pointer', textAlign: 'left',
  };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="pl-tt"
        data-tt={label}
        aria-haspopup="menu"
        aria-expanded={open}
        style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer', display: 'flex', borderRadius: '50%', outline: open ? '2px solid var(--accent)' : 'none', outlineOffset: 2 }}
      >
        <span className="pl-avatar sm">{initial}</span>
      </button>
      {open && (
        <div
          className="pl-grid-menu"
          role="menu"
          style={{ position: 'absolute', right: 0, top: '100%', marginTop: 8, minWidth: 200, border: '1px solid var(--rule)', borderRadius: 8, padding: '4px 0', zIndex: 60, boxShadow: '0 8px 28px rgba(0,0,0,0.28)' }}
        >
          {isDemo ? (
            /* Guests exploring the demo aren't authenticated — a "Profil / Logga ut"
               menu falsely implies they're signed in. Offer the single real action. */
            <button role="menuitem" style={item} onClick={() => { setOpen(false); onSignIn(); }}>
              {NI.signout} {t('navSignIn') || 'Log in'}
            </button>
          ) : (
            <>
              <button role="menuitem" style={item} onClick={() => { setOpen(false); onProfile(); }}>
                {NI.profile} {t('navProfile') || 'Profile settings'}
              </button>
              <div style={{ height: 1, background: 'var(--rule)', margin: '4px 0' }} />
              <button role="menuitem" style={item} onClick={() => { setOpen(false); onSignOut(); }}>
                {NI.signout} {t('signOut') || 'Sign out'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function EditorAppBar({
  docName,
  onDocNameChange,
  mode,
  onModeChange,
  onPresent,
  onExport,
  onSaveTemplate,
  userInitial,
}) {
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const t = useT();
  const lang = useLang();
  const setLang = useSetLang();
  const appColorMode = useUiPrefsStore((s) => s.appColorMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  // Same three-state cycle as the Navigation toggle: auto → light → dark.
  const colorMode = COLOR_MODE_CYCLE[appColorMode] ? appColorMode : 'dark';
  const toggleColorMode = () => setPref('appColorMode', COLOR_MODE_CYCLE[colorMode]);
  const base = isDemo ? '/demo' : '';
  const go = (path) => navigate(`${base}${path}`);
  function signOut() {
    if (isDemo) navigate('/'); else supabase.auth.signOut();
  }
  return (
    <div
      className="pl-root"
      style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0, color: 'var(--fg)' }}
    >
      {/* Workspace — mirrors the Navigation bar's block: the "P" app mark plus a
          live BrandSwitcher (switch/create brand without leaving the editor). In
          the demo there is no real account, so show a static "Demo" label like
          Navigation does rather than a switcher that implies a signed-in team. */}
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

      {/* Doc name — no breadcrumb prefix; the workspace block on the left
          gives context. Page-meta badge hides at narrow widths to prevent
          collision with the mode tabs. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', flex: 1, minWidth: 0 }}>
        <input
          value={docName}
          onChange={(e) => onDocNameChange?.(e.target.value)}
          placeholder={t('editorNameCatalog')}
          spellCheck={false}
          style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', outline: 'none', border: 0, minWidth: 80, flex: '0 1 240px', textOverflow: 'ellipsis' }}
        />
        {/* Multi-catalog: switch / new / duplicate / delete within this brand.
            Demo has no real persistence, so no switcher there. */}
        {!isDemo && <CatalogSwitcher />}
      </div>

      {/* Ship cluster — the check-and-output actions (Review → Present → Save →
          Export) sit to the LEFT of the mode toggle. That way flipping
          Design↔Data never shoves the Design/Data tabs sideways: these
          design-only buttons appear/disappear here while the flex docname
          above absorbs the width, so the toggle stays put. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', borderLeft: '1px solid var(--rule)' }}>
        <SaveStatusIndicator />
        {/* Review is a mode toggle, placed here as the check-before-output step. */}
        <button
          onClick={() => onModeChange?.('review')}
          className="pl-tt"
          data-tt={t('editorReview')}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', fontSize: 11, fontWeight: 500, cursor: 'pointer',
            color: mode === 'review' ? 'var(--accent)' : 'var(--fg-2)',
            background: mode === 'review' ? 'var(--accent-tint)' : 'transparent',
            border: '1px solid ' + (mode === 'review' ? 'var(--accent)' : 'var(--rule-2)'),
          }}
        >
          {I.review} {t('editorReview')}
        </button>
        {/* Secondary actions = icon-only with hover tooltip (big-app standard:
            Present is icon-only in Figma/Keynote/Pitch). Export stays labeled
            as the primary CTA. */}
        <button onClick={onPresent} className="pl-iconbtn pl-tt" data-tt={t('editorPresent')} aria-label={t('editorPresent')}>
          {I.play}
        </button>
        {onSaveTemplate && (
          <button onClick={onSaveTemplate} className="pl-iconbtn pl-tt" data-tt={t('saveAsTemplate') || 'Save as template'} aria-label={t('saveAsTemplate') || 'Save as template'}>
            {I.save}
          </button>
        )}
        <button onClick={onExport} data-tour="export" className="pl-btn pl-btn-acid pl-btn-caps pl-tt" data-tt={t('editorExport')} style={{ fontSize: 10, padding: '8px 14px' }}>
          {I.download} {t('editorExport')}
        </button>
      </div>

      {/* Mode toggle — editing surfaces only (Review lives in the ship cluster).
          Anchored just before the utility cluster so it aligns with the
          Navigation bar's toggle and doesn't jump between Design/Data. */}
      <div style={{ display: 'flex', alignItems: 'stretch', borderLeft: '1px solid var(--rule)', borderRight: '1px solid var(--rule)' }}>
        {EDIT_MODES.map((m) => {
          const active = mode === m.id;
          const mLabel = t(m.labelKey);
          return (
            <button
              key={m.id}
              onClick={() => onModeChange?.(m.id)}
              className="pl-tt"
              data-tt={mLabel}
              style={{
                padding: '0 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: active ? 'var(--accent)' : 'var(--fg-2)',
                background: active ? 'var(--accent-tint)' : 'transparent',
                borderBottom: '2px solid ' + (active ? 'var(--accent)' : 'transparent'),
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              {m.icon} {mLabel}
            </button>
          );
        })}
      </div>

      {/* Utility cluster — app-level nav (Images / theme / language / profile).
          Kept to the RIGHT of the mode toggle. The old "APP" caps label was
          removed as noise; it only labelled the Images icon. Tables nav stays
          omitted — the Catalogs/Workspace breadcrumb handles "back to data". */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
        <button onClick={() => go('/images')} data-tour="images" className="pl-iconbtn pl-tt" data-tt={t('navImages') || 'Images'}>{NI.images}</button>
        <FeedbackButton />
        <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 8px' }} />
        <button onClick={toggleColorMode} className="pl-iconbtn pl-tt" data-tt={COLOR_MODE_NEXT_LABEL[colorMode]} aria-label="Toggle color mode">
          {COLOR_MODE_ICONS[colorMode]}
        </button>
        <button onClick={() => setLang(lang === 'en' ? 'sv' : 'en')} className="pl-tt" data-tt={lang === 'en' ? 'Byt till svenska' : 'Switch to English'} style={{ fontSize: 11, fontWeight: 400, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', padding: '0 6px' }}>{lang === 'en' ? 'SV' : 'EN'}</button>
        <ProfileMenu
          initial={userInitial}
          label={isDemo ? (t('navSignIn') || 'Log in') : (t('navProfile') || 'Profile')}
          isDemo={isDemo}
          onProfile={() => useProfileDrawer.getState().openProfile()}
          onSignOut={signOut}
          onSignIn={() => navigate('/')}
          t={t}
        />
      </div>
    </div>
  );
}
