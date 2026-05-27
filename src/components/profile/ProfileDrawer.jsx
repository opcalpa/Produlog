import { useEffect } from 'react';
import useProfileDrawer from '../../store/useProfileDrawer';
import ProfilePage from './ProfilePage';
import { useT } from '../../i18n/useI18n';

/* Profile as a right-side slide-in drawer (Direction B), so opening it never
   navigates away from the current page. Renders the existing ProfilePage
   content inside the panel — ProfilePage is `h-full overflow-auto`, so it
   scrolls within the panel. Mounted once per route tree (App + DemoPage). */
export default function ProfileDrawer() {
  const open = useProfileDrawer((s) => s.open);
  const close = useProfileDrawer((s) => s.closeProfile);
  const t = useT();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <div
      aria-hidden={!open}
      style={{ position: 'fixed', inset: 0, zIndex: 120, pointerEvents: open ? 'auto' : 'none' }}
    >
      {/* Backdrop */}
      <div
        onClick={close}
        style={{
          position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)',
          opacity: open ? 1 : 0, transition: 'opacity .25s ease',
        }}
      />
      {/* Panel */}
      <div
        className="pl-root"
        role="dialog"
        aria-modal="true"
        style={{
          position: 'absolute', top: 0, right: 0, height: '100%',
          width: 'min(460px, 100%)', background: 'var(--bg)',
          borderLeft: '1px solid var(--rule)', color: 'var(--fg)',
          transform: open ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform .28s cubic-bezier(.4,0,.2,1)',
          display: 'flex', flexDirection: 'column',
          boxShadow: '-8px 0 30px rgba(0,0,0,0.25)',
        }}
      >
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 16px', height: 48, flexShrink: 0,
            background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)',
          }}
        >
          <span className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg)', letterSpacing: '0.12em' }}>
            {t('navProfile') || 'Profile'}
          </span>
          <button onClick={close} className="pl-iconbtn pl-tt" data-tt={t('close') || 'Close'} aria-label={t('close') || 'Close'}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {/* Content — mount ProfilePage only while open so it re-reads fresh state. */}
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {open && <ProfilePage />}
        </div>
      </div>
    </div>
  );
}
