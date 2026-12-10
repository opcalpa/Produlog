import { useState, useEffect, useRef } from 'react';
import { useT } from '../../i18n/useI18n';
import { translations } from '../../i18n/translations';

// GDPR/ePrivacy consent gate. Analytics ship default-denied (see index.html:
// gtag consent 'default' denied + PostHog opt_out_capturing_by_default). This
// pill is the only thing that flips them on, and only after an explicit
// choice, which is persisted so it never re-nags.
//
// Calle 2026-12-10: "gör den mindre farlig och mer tilltalande att trycka på,
// så sparsmakat som möjligt". Tre grepp:
//   1. Frågan kommer EFTER wow:et: bara där en katalog syns, och först när den
//      synts en stund. Startsidan och väntskärmen är fria. Till dess mäter
//      index.html anonymt i minnet, som förut.
//   2. Ett reglage som står AV och tänds när hon drar det: limegrönt, sedan
//      glider pillen bort. Ett tryck, ingen bekräftelse.
//   3. Raden säger nyttan för henne. "Nej tack" står kvar och fungerar.
// Mätt: consent_prompt { action: shown | accepted | declined }.
const KEY = 'pl-analytics-consent';
const SHOW_AFTER_MS = 2500;
const SETTLE_MS = 550;

// Där en katalog syns. Läsrummet räknas: mottagaren ser en färdig katalog.
const CATALOG_PATH = /^\/(?:demo\/)?catalog(?:\/|$)|^\/share\//;

// Läsrummet (/share/…) är på engelska oavsett webbläsarens språk, så raden
// följer sidan: en svensk cookie-rad på en engelsk katalog såg ut som två
// olika tjänster (mottagarpasset 2026-12-04).
const onEnglishPage = () => typeof window !== 'undefined' && window.location.pathname.startsWith('/share/');

const undecided = () => {
  try { return !localStorage.getItem(KEY); } catch { return true; }
};

const track = (action) => {
  try { window.posthog?.capture?.('consent_prompt', { action, path: window.location.pathname }); } catch { /* posthog absent */ }
};

export default function ConsentBanner() {
  const appT = useT();
  const t = onEnglishPage() ? (k) => translations.en[k] ?? appT(k) : appT;
  const [visible, setVisible] = useState(false);
  const [on, setOn] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const rootRef = useRef(null);

  // Bannern bor utanför routern (main.jsx), så adressen läses en gång i
  // sekunden tills hon valt. Billigt, och inget i appen behöver veta om den.
  useEffect(() => {
    if (!undecided()) return undefined;
    let since = 0;
    let id = 0;
    const tick = () => {
      if (!CATALOG_PATH.test(window.location.pathname)) { since = 0; return; }
      since = since || Date.now();
      if (Date.now() - since >= SHOW_AFTER_MS && undecided()) {
        setVisible(true);
        track('shown');
        clearInterval(id);
      }
    };
    id = setInterval(tick, 500);
    tick();
    return () => clearInterval(id);
  }, []);

  // 🔑 HÖJDEN SOM CSS-VARIABEL (`--consent-h`). Tipsrutan och andra fasta
  // saker i nederkanten lyfts med den i stället för att hamna under pillen.
  useEffect(() => {
    const root = document.documentElement;
    const el = rootRef.current;
    if (!visible || !el) { root.style.setProperty('--consent-h', '0px'); return undefined; }
    const set = () => root.style.setProperty('--consent-h', `${el.offsetHeight + 12}px`);
    set();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); root.style.setProperty('--consent-h', '0px'); };
  }, [visible]);

  if (!visible) return null;

  const decide = (granted) => {
    try { localStorage.setItem(KEY, granted ? 'granted' : 'denied'); } catch { /* storage blocked */ }
    if (granted) {
      // Leave the anonymous cookieless mode (index.html) for full capture:
      // real persistence so a visitor can be followed across sessions, and
      // autocapture on. set_config first, so the opt-in record itself is
      // written to the persistent store rather than to memory.
      try {
        window.posthog?.set_config?.({ persistence: 'localStorage+cookie', autocapture: true });
        window.posthog?.unregister?.('pl_anon');
        window.posthog?.opt_in_capturing?.();
      } catch { /* posthog absent */ }
      track('accepted');
      try { window.gtag?.('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted' }); } catch { /* gtag absent */ }
    } else {
      // Räknas EN gång anonymt, sedan är nej nej: allt stängs av.
      track('declined');
      try { window.posthog?.opt_out_capturing?.(); } catch { /* posthog absent */ }
    }
  };

  const turnOn = () => {
    if (on) return;
    setOn(true);
    decide(true);
    setTimeout(() => setLeaving(true), SETTLE_MS);
    setTimeout(() => setVisible(false), SETTLE_MS + 300);
  };

  const decline = () => { decide(false); setVisible(false); };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Analytics"
      data-consent-pill
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        zIndex: 2147483000,
        maxWidth: 'min(340px, calc(100vw - 32px))',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px 10px 14px',
        borderRadius: 14,
        background: 'var(--bg, #0b0b0c)',
        color: 'var(--fg, #f5f5f5)',
        border: '1px solid var(--rule, #2a2a2e)',
        boxShadow: '0 8px 30px rgba(0,0,0,0.25)',
        opacity: leaving ? 0 : 1,
        transform: leaving ? 'translateY(8px)' : 'none',
        transition: 'opacity .3s ease, transform .3s ease',
        animation: 'pl-consent-in .35s ease',
      }}
    >
      <style>{'@keyframes pl-consent-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'}</style>
      <div style={{ flex: '1 1 auto', minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg-2, #c9c9cf)' }}>
          {t('consentText')}
        </p>
        <p style={{ margin: '3px 0 0', fontSize: 11, lineHeight: 1.4 }}>
          <button
            type="button"
            onClick={decline}
            style={{ padding: 0, background: 'none', border: 0, cursor: 'pointer', color: 'var(--fg-3, #8a8a90)', fontSize: 11, textDecoration: 'underline' }}
          >
            {t('consentDecline')}
          </button>
          <span style={{ color: 'var(--fg-3, #8a8a90)' }}> · </span>
          <a href="/privacy-policy" style={{ color: 'var(--fg-3, #8a8a90)', textDecoration: 'underline' }}>
            {t('consentPolicy')}
          </a>
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={t('consentAccept')}
        onClick={turnOn}
        style={{
          flex: '0 0 auto',
          width: 46,
          height: 28,
          padding: 0,
          borderRadius: 999,
          border: 0,
          cursor: 'pointer',
          position: 'relative',
          background: on ? 'var(--accent, #b6ff3a)' : 'var(--rule-2, #3a3a40)',
          transition: 'background .25s ease',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 3,
            left: on ? 21 : 3,
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
            transition: 'left .25s cubic-bezier(.3,1.4,.6,1)',
          }}
        />
      </button>
    </div>
  );
}
