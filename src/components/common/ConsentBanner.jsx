import { useState, useEffect, useRef } from 'react';
import { useT } from '../../i18n/useI18n';
import { translations } from '../../i18n/translations';

// GDPR/ePrivacy consent gate. Analytics ship default-denied (see index.html:
// gtag consent 'default' denied + PostHog opt_out_capturing_by_default). This
// banner is the only thing that flips them on, and only after an explicit
// choice, which is persisted so it never re-nags.
const KEY = 'pl-analytics-consent';

// Läsrummet (/share/…) är på engelska oavsett webbläsarens språk, så raden
// följer sidan: en svensk cookie-rad på en engelsk katalog såg ut som två
// olika tjänster (mottagarpasset 2026-12-04).
const onEnglishPage = () => typeof window !== 'undefined' && window.location.pathname.startsWith('/share/');

export default function ConsentBanner() {
  const appT = useT();
  const t = onEnglishPage() ? (k) => translations.en[k] ?? appT(k) : appT;
  const [visible, setVisible] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    // Show only until the user has made a choice.
    try {
      // Embedded demos (/embed/*) sit in an iframe on another site: no banner there.
      if (!localStorage.getItem(KEY) && !window.location.pathname.startsWith('/embed/')) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  // 🔑 BANNERNS HÖJD SOM CSS-VARIABEL (`--consent-h`). Tipsrutan och andra
  // fasta saker i nederkanten lyfts med den (`bottom: calc(20px +
  // var(--consent-h, 0px))`) i stället för att ligga under bannern. Mätt
  // 2026-11-03: "Prova det här" i katalogens nedre vänstra hörn skymdes helt,
  // på alla tips. Höjden mäts, den gissas inte: bannern bryts på tre rader
  // på mobil och på en på bred skärm.
  useEffect(() => {
    const root = document.documentElement;
    const el = rootRef.current;
    if (!visible || !el) { root.style.setProperty('--consent-h', '0px'); return undefined; }
    const set = () => root.style.setProperty('--consent-h', `${el.offsetHeight}px`);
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
      try { window.gtag?.('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted' }); } catch { /* gtag absent */ }
    } else {
      // Declined means declined: stop the anonymous funnel measurement too.
      try { window.posthog?.opt_out_capturing?.(); } catch { /* posthog absent */ }
    }
    setVisible(false);
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Cookie consent"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2147483000,
        background: 'var(--bg, #0b0b0c)',
        color: 'var(--fg, #f5f5f5)',
        borderTop: '1px solid var(--rule, #2a2a2e)',
        boxShadow: '0 -8px 30px rgba(0,0,0,0.25)',
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: '0 auto',
          padding: '14px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <p style={{ flex: '1 1 320px', margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--fg-2, #c9c9cf)' }}>
          {/* Var tre rader på mobil, över hjältens andra knapprad (granskning
              2026-10-31). Vilka verktyg det gäller står i integritetspolicyn. */}
          {t('consentText')}{' '}
          <a href="/privacy-policy" style={{ color: 'var(--accent, #b6ff3a)', textDecoration: 'underline' }}>
            {t('consentPolicy')}
          </a>
          .
        </p>
        <div style={{ display: 'flex', gap: 10, flex: '0 0 auto' }}>
          <button
            type="button"
            onClick={() => decide(false)}
            style={{
              height: 38,
              padding: '0 16px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              background: 'transparent',
              color: 'var(--fg-2, #c9c9cf)',
              border: '1px solid var(--rule, #2a2a2e)',
            }}
          >
            {t('consentDecline')}
          </button>
          <button
            type="button"
            onClick={() => decide(true)}
            style={{
              height: 38,
              padding: '0 18px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              background: 'var(--accent, #b6ff3a)',
              color: 'var(--accent-fg, #0b0b0c)',
              border: '1px solid var(--accent, #b6ff3a)',
            }}
          >
            {t('consentAccept')}
          </button>
        </div>
      </div>
    </div>
  );
}
