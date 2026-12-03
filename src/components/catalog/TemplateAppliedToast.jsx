import { createPortal } from 'react-dom';
import { useT } from '../../i18n/useI18n';

// Bottom-centre "Template applied · Undo" toast (target: the toast pattern in
// surfaces/template-detail.html). The discoverable "back out any time" affordance
// that replaces the old Try/Replace/Duplicate menu — ⌘Z also reverts.
export default function TemplateAppliedToast({ label, onUndo, onClose }) {
  const t = useT();
  return createPortal(
    <div className="pl-root" style={{ position: 'fixed', left: '50%', bottom: 26, transform: 'translateX(-50%)', zIndex: 1100 }}>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'var(--bg-3)', border: '1px solid var(--accent)',
          padding: '10px 12px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--good, #4ade80)', flexShrink: 0 }} />
        <span>{label || t('tplAppliedToast')}</span>
        <button onClick={onUndo} className="pl-btn pl-btn-caps" style={{ fontSize: 9, padding: '3px 8px', marginLeft: 8, borderColor: 'var(--rule-2)', color: 'var(--fg)' }}>
          {t('pdUndo')}
        </button>
        <button onClick={onClose} className="pl-btn" style={{ fontSize: 11, padding: '2px 5px', color: 'var(--fg-3)' }} aria-label={t('tplToastDismiss')}>✕</button>
      </div>
    </div>,
    document.body,
  );
}
