import { useState } from 'react';
import { createPortal } from 'react-dom';
import useVersionCheck from '../../hooks/useVersionCheck';
import { useT } from '../../i18n/useI18n';
import useWorkspaceStore from '../../store/useWorkspaceStore';

// Bottom-centre "a new version shipped — reload" nudge. Appears only when a
// newer build has deployed while this tab stayed open (useVersionCheck), and
// only in prod (dev has no /version.json). Dismissible; reload picks up the new
// bundle. Sits just under the consent banner's z-index so a first-load user
// sees consent first.
export default function UpdateToast() {
  const t = useT();
  const updateReady = useVersionCheck();
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const [dismissed, setDismissed] = useState(false);

  // Never nudge a guest to reload. Their sandbox showed the header band
  // "DEMO — NOT SAVED, DON'T RELOAD" and this toast at the same time, with
  // RELOAD as the only prominent button in it (Cowork, allvarligt): the app
  // contradicting itself, with the loud half being the destructive one. A guest
  // session is short — the new build can wait for their next visit.
  if (isGuest || !updateReady || dismissed) return null;

  return createPortal(
    <div
      className="pl-root"
      role="status"
      style={{ position: 'fixed', left: '50%', bottom: 26, transform: 'translateX(-50%)', zIndex: 2147482000 }}
    >
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'var(--bg-3, #1a1a1d)', border: '1px solid var(--accent, #b6ff3a)',
          padding: '10px 12px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg, #f5f5f5)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent, #b6ff3a)', flexShrink: 0 }} />
        <span>{t('updateAvailable')}</span>
        <button
          onClick={() => window.location.reload()}
          className="pl-btn pl-btn-caps"
          style={{ fontSize: 9, padding: '3px 8px', marginLeft: 8, borderColor: 'var(--accent, #b6ff3a)', color: 'var(--fg)' }}
        >
          {t('updateReload')}
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="pl-btn"
          style={{ fontSize: 11, padding: '2px 5px', color: 'var(--fg-3)' }}
          aria-label={t('updateDismiss')}
        >
          ✕
        </button>
      </div>
    </div>,
    document.body,
  );
}
