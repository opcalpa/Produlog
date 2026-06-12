import { useState, useRef, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useT } from '../../i18n/useI18n';

// In-app feedback / bug report — reuses the landing page's contact pipeline
// (insert into contact_messages → DB webhook → notify-contact edge fn →
// Resend email). No new backend. Page/browser context is attached
// automatically so a tester only has to describe what went wrong.
export default function FeedbackButton({ buttonStyle, iconSize = 15 }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const ref = useRef(null);
  const taRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    // Prefill the signed-in user's email so testers don't have to type it.
    supabase.auth.getSession()
      .then(({ data }) => {
        const e = data?.session?.user?.email;
        if (e) setEmail((prev) => prev || e);
      })
      .catch(() => { /* guest — leave empty */ });
    taRef.current?.focus();
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    function onEsc(e) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  async function send() {
    if (!message.trim() || status === 'sending') return;
    setStatus('sending');
    const context = [
      `url: ${window.location.href}`,
      `viewport: ${window.innerWidth}x${window.innerHeight}`,
      `mode: ${document.documentElement.getAttribute('data-color-mode') || 'dark'}`,
      `ua: ${navigator.userAgent}`,
    ].join('\n');
    const body = `[App feedback]\n\n${message.trim()}\n\n— auto context —\n${context}`;
    // email is NOT NULL in contact_messages — anonymous reports get a marker.
    const { error } = await supabase
      .from('contact_messages')
      .insert({ email: email.trim() || 'anonymous@in-app.feedback', message: body });
    if (error) { setStatus('error'); return; }
    setStatus('sent');
    setTimeout(() => { setOpen(false); setMessage(''); setStatus('idle'); }, 1600);
  }

  const inputStyle = {
    width: '100%', background: 'var(--bg-3)', border: '1px solid var(--rule-2)',
    color: 'var(--fg)', fontSize: 12, padding: '7px 10px', outline: 'none',
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={buttonStyle || { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, color: open ? 'var(--accent)' : 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer' }}
        title={t('feedbackTooltip')}
        aria-label={t('feedbackTooltip')}
      >
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </button>
      {open && (
        <div className="pl-grid-menu absolute right-0 top-full mt-1.5 border rounded-lg z-[80]" style={{ width: 290, padding: '12px 14px' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 8 }}>
            {t('feedbackTitle')}
          </div>
          <textarea
            ref={taRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('feedbackPlaceholder')}
            rows={4}
            style={{ ...inputStyle, resize: 'vertical', minHeight: 72, lineHeight: 1.5 }}
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('feedbackEmail')}
            style={{ ...inputStyle, marginTop: 8 }}
          />
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4, var(--fg-3))', marginTop: 8, lineHeight: 1.5 }}>
            {t('feedbackContextNote')}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 8 }}>
            <span className="pl-mono" style={{ fontSize: 10, color: status === 'error' ? 'var(--warn, #ff8a5c)' : 'var(--accent)' }}>
              {status === 'sent' ? t('feedbackSent') : status === 'error' ? t('feedbackError') : ''}
            </span>
            <button
              onClick={send}
              disabled={!message.trim() || status === 'sending' || status === 'sent'}
              className="pl-mono pl-caps"
              style={{
                fontSize: 10, letterSpacing: '0.08em', padding: '7px 14px', border: 0,
                cursor: message.trim() && status === 'idle' ? 'pointer' : 'default',
                background: 'var(--accent)', color: 'var(--bg)',
                opacity: !message.trim() || status !== 'idle' ? 0.55 : 1,
              }}
            >
              {status === 'sending' ? t('feedbackSending') : t('feedbackSend')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
