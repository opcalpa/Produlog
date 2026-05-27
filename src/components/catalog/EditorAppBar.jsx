/* Editor top app bar — Direction B (Instrument).
   Ported from Design/20260518/handoff/surfaces/editor-app.jsx (AppBar).
   Chrome-only: wrapped in .pl-root so the scoped dark reset applies here
   while the existing Tailwind editor body stays untouched. Every control
   is wired to real behavior (no dead buttons): Mode toggle drives the
   parent's mode, Export dispatches the existing produlog:open-export
   event, Present calls the parent's presentation handler. */

import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useT, useLang, useSetLang } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import SaveStatusIndicator from './SaveStatusIndicator';
import useProfileDrawer from '../../store/useProfileDrawer';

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
  chevron: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  play: (
    <svg width="9" height="9" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>
  ),
  download: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
};

const MODES = [
  { id: 'design', label: 'Design', icon: I.design },
  { id: 'data', label: 'Data', icon: I.data },
  { id: 'review', label: 'Review', icon: I.review },
];

function Avatar({ initial }) {
  return (
    <span className="pl-avatar sm" title={initial}>{initial}</span>
  );
}

export default function EditorAppBar({
  workspaceName,
  docName,
  onDocNameChange,
  pageCount,
  mode,
  onModeChange,
  onPresent,
  onExport,
  userInitial,
}) {
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const t = useT();
  const lang = useLang();
  const setLang = useSetLang();
  const appColorMode = useUiPrefsStore((s) => s.appColorMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  const toggleColorMode = () => setPref('appColorMode', appColorMode === 'light' ? 'dark' : 'light');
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
      {/* Workspace */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
        <span style={{ width: 24, height: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
        <div className="pl-mono" style={{ fontSize: 11 }}>
          <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>workspace</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg)' }}>
            <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{workspaceName}</span>
            <span style={{ color: 'var(--fg-3)' }}>{I.chevron}</span>
          </div>
        </div>
      </div>

      {/* Doc name — no breadcrumb prefix; the workspace block on the left
          gives context. Page-meta badge hides at narrow widths to prevent
          collision with the mode tabs. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', flex: 1, minWidth: 0 }}>
        <input
          value={docName}
          onChange={(e) => onDocNameChange?.(e.target.value)}
          spellCheck={false}
          style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', outline: 'none', border: 0, minWidth: 80, flex: '1 1 240px', textOverflow: 'ellipsis' }}
        />
        <span className="pl-mono pl-caps pl-appbar-meta" style={{ fontSize: 9, padding: '3px 6px', border: '1px solid var(--rule)', color: 'var(--fg-3)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          A4 · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
        </span>
      </div>

      {/* Mode toggle */}
      <div style={{ display: 'flex', alignItems: 'stretch', borderLeft: '1px solid var(--rule)', borderRight: '1px solid var(--rule)' }}>
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onModeChange?.(m.id)}
              className="pl-tt"
              data-tt={m.label}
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
              {m.icon} {m.label}
            </button>
          );
        })}
      </div>

      {/* Right actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
        <SaveStatusIndicator />
        <button onClick={onPresent} className="pl-btn pl-btn-caps pl-tt" data-tt="Present" style={{ fontSize: 10, color: 'var(--fg-2)' }}>
          {I.play} Present
        </button>
        <button onClick={onExport} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10, padding: '8px 14px' }}>
          {I.download} Export
        </button>
        <span style={{ width: 1, height: 22, background: 'var(--rule-2)', margin: '0 14px' }} />
        {/* App-level nav — distinct group, NOT more mode tabs. Tables nav is
            intentionally omitted: the Catalogs/Workspace breadcrumb already
            handles "back to data," and a Tables icon next to the Data mode
            tab caused real confusion in user testing. Images stays because
            it opens an asset drawer most users want available while editing. */}
        <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', letterSpacing: '0.2em', marginRight: 4 }}>App</span>
        <button onClick={() => go('/images')} className="pl-iconbtn pl-tt" data-tt={t('navImages') || 'Images'}>{NI.images}</button>
        <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 8px' }} />
        <button onClick={toggleColorMode} className="pl-iconbtn pl-tt" data-tt={appColorMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} aria-label="Toggle color mode">
          {appColorMode === 'light' ? NI.moon : NI.sun}
        </button>
        <button onClick={() => setLang(lang === 'en' ? 'sv' : 'en')} className="pl-tt" data-tt={lang === 'en' ? 'Byt till svenska' : 'Switch to English'} style={{ fontSize: 11, fontWeight: 400, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', padding: '0 6px' }}>{lang === 'en' ? 'SV' : 'EN'}</button>
        <button onClick={() => useProfileDrawer.getState().openProfile()} className="pl-iconbtn pl-tt" data-tt={t('navProfile') || 'Profile'}>{NI.profile}</button>
        <button onClick={signOut} className="pl-iconbtn pl-tt" data-tt="Sign out">{NI.signout}</button>
        <Avatar initial={userInitial} />
      </div>
    </div>
  );
}
