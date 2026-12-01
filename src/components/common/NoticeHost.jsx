import { useEffect, useRef, useState } from 'react';
import { NOTICE_EVENT } from '../../lib/notice';

// Shows the latest notice() for a few seconds, above the cookie consent bar
// when it is up (same placement as the table's flash row).
export default function NoticeHost() {
  const [text, setText] = useState('');
  const [action, setAction] = useState(null);
  const timer = useRef(null);
  useEffect(() => {
    const onNotice = (e) => {
      setText(e.detail?.text || '');
      setAction(e.detail?.action || null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setText(''), 6000);
    };
    window.addEventListener(NOTICE_EVENT, onNotice);
    return () => { window.removeEventListener(NOTICE_EVENT, onNotice); clearTimeout(timer.current); };
  }, []);
  if (!text) return null;
  return (
    <div
      role="status"
      data-notice
      onClick={() => setText('')}
      style={{
        position: 'fixed', bottom: 18 + (document.querySelector('[aria-label="Cookie consent"]')?.offsetHeight || 0),
        left: '50%', transform: 'translateX(-50%)', maxWidth: 'min(560px, calc(100vw - 32px))',
        background: 'var(--fg)', color: 'var(--bg)', fontSize: 13, lineHeight: 1.4,
        padding: '9px 16px', borderRadius: 8, zIndex: 210, boxShadow: '0 6px 20px rgba(0,0,0,0.25)', cursor: 'default',
      }}
    >
      {text}
      {action && (
        <button type="button" data-notice-action
          onClick={(e) => { e.stopPropagation(); action.run?.(); setText(''); }}
          style={{ marginLeft: 14, background: 'transparent', border: 0, padding: 0, cursor: 'pointer', color: 'var(--accent)', font: 'inherit', fontWeight: 600 }}>
          {action.label}
        </button>
      )}
    </div>
  );
}
