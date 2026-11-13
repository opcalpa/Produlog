import { useEffect } from 'react';
import useProfileDrawer from '../../store/useProfileDrawer';
import ProfilePage from './ProfilePage';

/* Profile as a right-side slide-in drawer (Direction B), so opening it never
   navigates away from the current page. Renders the existing ProfilePage
   content inside the panel — ProfilePage is `h-full overflow-auto`, so it
   scrolls within the panel. Mounted once per route tree (App + DemoPage). */
export default function ProfileDrawer() {
  const open = useProfileDrawer((s) => s.open);
  const close = useProfileDrawer((s) => s.closeProfile);

  // A brand picked inside the drawer reloads the page; open again on the new brand.
  useEffect(() => {
    try {
      if (sessionStorage.getItem('pl-reopen-profile') === '1') {
        sessionStorage.removeItem('pl-reopen-profile');
        useProfileDrawer.getState().openProfile();
      }
    } catch { /* fine */ }
  }, []);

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
        data-profile-drawer
        style={{
          position: 'absolute', top: 0, right: 0, height: '100%',
          width: 'min(420px, 100%)', background: 'var(--bg)',
          borderLeft: '1px solid var(--rule)', color: 'var(--fg)',
          transform: open ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform .28s cubic-bezier(.4,0,.2,1)',
          display: 'flex', flexDirection: 'column',
          boxShadow: '-8px 0 30px rgba(0,0,0,0.25)',
        }}
      >
        {/* Content — mount ProfilePage only while open so it re-reads fresh state. */}
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {open && <ProfilePage onClose={close} />}
        </div>
      </div>
    </div>
  );
}
