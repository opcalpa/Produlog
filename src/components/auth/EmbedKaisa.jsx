import { useEffect, useState } from 'react'
import KaisaHero from './KaisaHero'
import { useSetLang } from '../../i18n/useI18n'

/* =========================================================================
   /embed/kaisa — Kaisa's scripted hero as a bare, frame-friendly page.
   carlpalmquist.com embeds it in an <iframe>, so the portfolio shows the LIVE
   component: every improvement to KaisaHero ships there automatically, no
   code copied. Only the hero renders (no nav, no sections), wrapped in
   .pl-root so the Instrument tokens + dark reset apply. CTAs open
   getprodulog.com in a new tab — the frame is a window, not the front door.
   Zero backend, zero tokens, same as the landing hero. Safe to expose.
   ========================================================================= */
const SITE = 'https://getprodulog.com'
const open = (path) => () => window.open(SITE + path, '_blank', 'noopener')

export default function EmbedKaisa() {
  // ?lang=en|sv lets the embedding site pick the language (carlpalmquist.com is English);
  // without it Kaisa follows the visitor's browser like the landing page does.
  // KaisaHero seeds its greeting from the language at MOUNT, so the hero waits until the
  // requested language is in the store — otherwise the first bubble comes out in the old one.
  const setLang = useSetLang()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get('lang')
    if (want === 'en' || want === 'sv') setLang(want)
    setReady(true)
  }, [setLang])
  return (
    <div
      className="pl-root"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        boxSizing: 'border-box',
        background: 'var(--bg)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 820, position: 'relative' }}>
        {ready && <KaisaHero onDemo={open('/demo')} onSignup={open('/')} onTryShop={open('/demo/onboarding')} />}
      </div>
    </div>
  )
}
