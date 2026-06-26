import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useT, useLang } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import useSpotlightStore from '../../store/useSpotlightStore';
import { getHelperFaq } from './helperContent';
import { routeForTarget, targetIsVisible } from './tourTargets';

// In-app helper — a small chat-style window with two views:
//   1. FAQ (default): hand-written quick answers. Fully static, so it costs
//      nothing per use (no LLM). Steps reference real UI labels.
//   2. Report: bug report / feedback. Reuses the landing page's contact
//      pipeline (insert into contact_messages → DB webhook → notify-contact
//      edge fn → Resend email). Page/browser context is attached
//      automatically so a tester only has to describe what went wrong.
export default function FeedbackButton({ buttonStyle, iconSize = 15 }) {
  const t = useT();
  const lang = useLang();
  const faq = getHelperFaq(lang);
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const showSpotlight = useSpotlightStore((s) => s.show);
  const clearSpotlight = useSpotlightStore((s) => s.clear);
  const clickedRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('faq'); // faq | report
  const [openFaq, setOpenFaq] = useState(-1); // accordion index, -1 = none
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const ref = useRef(null);
  const taRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    // Prefill the signed-in user's email so testers don't have to type it.
    supabase.auth.getSession()
      .then(({ data }) => {
        const e = data?.session?.user?.email;
        if (e) setEmail((prev) => prev || e);
      })
      .catch(() => { /* guest — leave empty */ });
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    function onEsc(e) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  // Reset to the FAQ landing whenever the window closes, and focus the
  // textarea whenever the report view opens.
  useEffect(() => {
    if (!open) { setView('faq'); setOpenFaq(-1); }
  }, [open]);
  useEffect(() => {
    if (open && view === 'report') taRef.current?.focus();
  }, [open, view]);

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

  // Guided spotlight. Hover a chip → ring the control in place (only if it's
  // already visible). Click a chip / "Show me" → navigate to its surface,
  // close the helper so the ring is visible, then keep ringing while the
  // target mounts (poll). clickedRef stops the hover-leave from clearing a
  // spotlight we just launched by clicking.
  function peekEnter(target, label) {
    if (targetIsVisible(target)) showSpotlight(target, { poll: false, label });
  }
  function peekLeave() {
    if (clickedRef.current) { clickedRef.current = false; return; }
    clearSpotlight();
  }
  function goTo(target, label) {
    clickedRef.current = true;
    const route = routeForTarget(target, isDemo);
    if (route && route !== window.location.pathname) navigate(route);
    setOpen(false);
    showSpotlight(target, { poll: true, label });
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
        <div className="pl-grid-menu absolute right-0 top-full mt-1.5 border rounded-lg z-[80]" style={{ width: 310, maxHeight: 420, display: 'flex', flexDirection: 'column' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 14px 9px', borderBottom: '1px solid var(--rule-2)' }}>
            <span className="pl-mono pl-caps" style={{ fontSize: 10, letterSpacing: '0.08em', color: 'var(--fg-2)' }}>
              {view === 'report' ? t('feedbackTitle') : t('feedbackTooltip')}
            </span>
            {view === 'report' && (
              <button
                onClick={() => { setView('faq'); setStatus('idle'); }}
                className="pl-mono"
                style={{ fontSize: 10, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                {t('helperBack')}
              </button>
            )}
          </div>

          {view === 'faq' ? (
            <>
              <div style={{ overflowY: 'auto', padding: '10px 14px 4px' }}>
                <div style={{ fontSize: 11.5, color: 'var(--fg-2)', lineHeight: 1.5, marginBottom: 10 }}>
                  {t('helperGreeting')}
                </div>
                <div className="pl-mono pl-caps" style={{ fontSize: 9, letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 6 }}>
                  {t('helperFaqHeading')}
                </div>
                {faq.map((item, i) => {
                  const expanded = openFaq === i;
                  return (
                    <div key={i} style={{ borderTop: i === 0 ? 0 : '1px solid var(--rule-2)' }}>
                      <button
                        onClick={() => setOpenFaq(expanded ? -1 : i)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', padding: '9px 0', background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left', color: expanded ? 'var(--accent)' : 'var(--fg)', fontSize: 12, lineHeight: 1.35 }}
                        aria-expanded={expanded}
                      >
                        <span>{item.q}</span>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}><polyline points="6 9 12 15 18 9" /></svg>
                      </button>
                      {expanded && (
                        <div style={{ padding: '0 0 11px' }}>
                          <div style={{ fontSize: 11.5, color: 'var(--fg-2)', lineHeight: 1.55, whiteSpace: 'pre-line' }}>
                            {item.a}
                          </div>
                          {item.show && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
                              {item.chips?.map((c) => (
                                <button
                                  key={c.target}
                                  onMouseEnter={() => peekEnter(c.target, c.label)}
                                  onMouseLeave={peekLeave}
                                  onClick={() => goTo(c.target, c.label)}
                                  className="pl-mono"
                                  style={{ fontSize: 10, padding: '3px 8px', border: '1px solid var(--accent)', color: 'var(--accent)', background: 'var(--accent-tint, transparent)', borderRadius: 4, cursor: 'pointer' }}
                                >
                                  {c.label}
                                </button>
                              ))}
                              <button
                                onClick={() => goTo(item.show, item.chips?.[0]?.label)}
                                className="pl-mono pl-caps"
                                style={{ marginLeft: 'auto', fontSize: 10, letterSpacing: '0.05em', color: 'var(--fg-2)', background: 'transparent', border: 0, cursor: 'pointer' }}
                              >
                                {t('helperShowMe')}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {/* Report CTA — always reachable at the bottom of the FAQ view */}
              <div style={{ padding: '9px 14px', borderTop: '1px solid var(--rule-2)' }}>
                <button
                  onClick={() => setView('report')}
                  className="pl-mono pl-caps"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, width: '100%', fontSize: 10, letterSpacing: '0.06em', padding: '9px 12px', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>
                  {t('helperReportCta')}
                </button>
              </div>
            </>
          ) : (
            /* Report view — the original feedback form */
            <div style={{ padding: '12px 14px' }}>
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
      )}
    </div>
  );
}
