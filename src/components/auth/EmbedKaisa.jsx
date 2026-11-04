import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import KaisaHero from './KaisaHero'
import Logo from '../common/Logo'
import useIsMobile from '../../hooks/useIsMobile'
import { useSetLang } from '../../i18n/useI18n'

/* =========================================================================
   /embed/kaisa — Kaisa's scripted hero as a frame-friendly page.
   carlpalmquist.com embeds it in an <iframe>, so the portfolio shows the LIVE
   component: every improvement to KaisaHero ships there automatically, no
   code copied. Composed as the landing hero in miniature (wordmark + headline
   on the left, Kaisa on the right, the Instrument grid behind) so the frame
   reads as "this is Produlog", not a chat box floating on black. No nav, no
   sections, no consent banner. CTAs open getprodulog.com in a new tab — the
   frame is a window, not the front door.
   Zero backend, zero tokens, same as the landing hero. Safe to expose.
   ========================================================================= */
const SITE = 'https://getprodulog.com'
const open = (path) => () => window.open(SITE + path, '_blank', 'noopener')

export default function EmbedKaisa() {
  const isMobile = useIsMobile()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1000)
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 1000)
    window.addEventListener('resize', on); return () => window.removeEventListener('resize', on)
  }, [])
  // KaisaHero seeds its greeting from the language at MOUNT, so the hero waits until the
  // requested language is in the store — otherwise the first bubble comes out in the old one.
  const setLang = useSetLang()
  const [ready, setReady] = useState(false)
  // The frame that embeds this page has a fixed height (carlpalmquist.com: 856×535). KaisaHero
  // is ~600 px tall by nature, so the column scales itself down to fit the viewport height
  // instead of being cropped at the bottom. Measured, not guessed: re-runs on resize.
  const kaisaRef = useRef(null)
  const [fit, setFit] = useState({ k: 1, h: null })
  useLayoutEffect(() => {
    const el = kaisaRef.current
    if (!el || !ready) return
    const measure = () => {
      const avail = window.innerHeight - (isMobile ? 48 : 56)
      const natural = el.firstElementChild ? el.firstElementChild.offsetHeight : el.offsetHeight
      // transform ändrar inte layouthöjden, så wrappern får sin krympta höjd explicit — annars
      // står raden kvar i naturlig höjd och varumärkeskolumnen centreras mot tomrum.
      const k = natural > avail ? Math.max(0.6, avail / natural) : 1
      setFit({ k, h: k < 1 ? Math.round(natural * k) : null })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [ready, isMobile])
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get('lang')
    if (want === 'en' || want === 'sv') setLang(want)
    setReady(true)
  }, [setLang])
  return (
    <div className="pl-root pl-gridbg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', background: 'var(--bg)', color: 'var(--fg)' }}>
      <div
        style={{
          width: '100%', maxWidth: 1200, margin: '0 auto', boxSizing: 'border-box',
          padding: isMobile ? '24px 18px' : '28px 32px',
          // I en smal ram (carlpalmquist.com: 856 px) får Kaisa mer av bredden, annars radbryts
          // chipsen och foten; i full bredd räcker den jämnare fördelningen.
          display: 'grid', gridTemplateColumns: isMobile ? '1fr' : (narrow ? '0.62fr 1.38fr' : '0.85fr 1.15fr'),
          gap: isMobile ? 26 : 44, alignItems: 'center',
        }}
      >
        {/* Wordmark + headline: the hero in miniature. */}
        <div style={{ order: isMobile ? 2 : 1 }}>
          <a href={SITE} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', color: 'var(--fg)', marginBottom: 20 }}>
            <Logo height={34} />
          </a>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pl-dot" />
            <span>/ public beta · for brands &amp; studios</span>
          </div>
          <h1 className="pl-display" style={{ fontSize: isMobile ? 36 : (narrow ? 34 : 'clamp(34px, 3.6vw, 52px)'), margin: '0 0 14px', lineHeight: 1.02 }}>
            Your shop in.
            <br />
            <span className="pl-acid">Catalog out.</span>
          </h1>
          <p style={{ fontSize: narrow ? 13.5 : 15, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: 400, margin: '0 0 18px', fontWeight: 300 }}>
            Paste your shop URL and watch a catalog build itself from your products, prices and images, plus your fonts, colours and logo.
          </p>
          <a href={SITE} target="_blank" rel="noopener noreferrer" className="pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--accent)', textDecoration: 'none' }}>
            getprodulog.com →
          </a>
        </div>
        {/* Kaisa — to the right, with air. */}
        <div
          ref={kaisaRef}
          style={{ order: isMobile ? 1 : 2, width: '100%', maxWidth: 680, justifySelf: 'end', position: 'relative',
                   height: fit.h || undefined, transform: fit.k < 1 ? `scale(${fit.k})` : undefined, transformOrigin: 'top right' }}
        >
          {ready && <KaisaHero onDemo={open('/demo')} onSignup={open('/')} onTryShop={open('/demo/onboarding')} />}
        </div>
      </div>
    </div>
  )
}
