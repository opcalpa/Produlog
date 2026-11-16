import { useEffect, useState } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'

/* =========================================================================
   HeroCatalog — startsidans bild (kort `landing-says-what-it-is`, 2026-11-16).

   Hjälten visade mekanismen (en chatt som "bygger din sida…" bredvid en tom
   svart yta) och ingen katalog syntes förrän tre skärmar ner. Löftet är "en
   produktkatalog för varje kund": samma produkter, en ny katalog på några
   sekunder. Så bilden ÄR det löftet: en riktig katalogsida med riktiga foton
   som byter mellan tre varianter av sig själv (webbutiken i SEK, en kund i
   EUR, samma med storlekar). Flikarna ovanför säger vad som ändrats och går
   att klicka. Ingen text på sidan förklarar; ändringen syns.

   Allt här är sant i appen sedan `catalog-owns-its-columns`: valuta och fält
   är katalogens egna (Pris EUR ikryssad), urvalet är katalogens filter.
   prefers-reduced-motion: ingen automatisk växling.
   ========================================================================= */

const PAPER = { bg: '#f3eee4', ink: '#1a1a1a', dim: '#736356', accent: '#c47a4a' }

// Majas riktiga produkter och foton (public/demo-assets/maja, samma som demot).
const PRODUCTS = [
  { sku: '101', name: 'Lina Bedlinen Set', sek: '1 995 kr', eur: '189 €', size: '220 × 240' },
  { sku: '102', name: 'Astrid Tablecloth', sek: '1 395 kr', eur: '129 €', size: '150 × 250' },
  { sku: '103', name: 'Hanna Apron', sek: '649 kr', eur: '59 €', size: 'One size' },
  { sku: '105', name: 'Ebba Throw', sek: '1 595 kr', eur: '149 €', size: '130 × 170' },
  { sku: '106', name: 'Kerstin Curtain', sek: '2 495 kr', eur: '229 €', size: '140 × 250' },
  { sku: '104', name: 'Saga Tea Towel', sek: '249 kr', eur: '24 €', size: '50 × 70' },
]

// Tre varianter av samma katalog. Kunden får bara fyra produkter (urvalet).
const VARIANTS = [
  { key: 'shop', currency: 'sek', products: PRODUCTS, sizes: false },
  { key: 'customer', currency: 'eur', products: PRODUCTS.slice(0, 4), sizes: false, customer: true },
  { key: 'sizes', currency: 'eur', products: PRODUCTS.slice(0, 4), sizes: true, customer: true },
]

const INTERVAL_MS = 3200

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

export default function HeroCatalog() {
  const c = landingCopy(useLang()).heroCatalog
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (reduced || paused) return undefined
    const t = setInterval(() => setIdx((i) => (i + 1) % VARIANTS.length), INTERVAL_MS)
    return () => clearInterval(t)
  }, [reduced, paused])
  const v = VARIANTS[idx]
  // Kunden får färre produkter: två kolumner med liggande bilder håller sidan
  // lika hög som butikens tre med stående, så inget hoppar när den byter.
  const cols = v.products.length > 4 ? 3 : 2
  const ratio = cols === 3 ? '1 / 1' : '4 / 3'

  return (
    <div data-hero-catalog data-variant={v.key} style={{ maxWidth: isMobile ? '100%' : 500, marginLeft: 'auto' }}>
      <div role="tablist" aria-label={c.tabsLabel} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {VARIANTS.map((x, i) => (
          <button
            key={x.key}
            role="tab"
            aria-selected={i === idx}
            data-hero-variant={x.key}
            onClick={() => { setIdx(i); setPaused(true) }}
            style={{
              fontSize: 12, padding: '6px 11px', borderRadius: 999, cursor: 'pointer',
              border: '1px solid ' + (i === idx ? 'var(--accent)' : 'var(--rule)'),
              background: i === idx ? 'var(--accent)' : 'transparent',
              color: i === idx ? 'var(--bg)' : 'var(--fg-3)',
              fontWeight: i === idx ? 600 : 400, transition: 'all .25s ease',
            }}
          >
            {c.variants[x.key]}
          </button>
        ))}
      </div>

      <div
        className="pl-paper"
        style={{
          background: PAPER.bg, color: PAPER.ink,
          // Samma höjd för alla tre varianterna, så sidan inte hoppar när den byter.
          aspectRatio: '50 / 54',
          padding: isMobile ? '18px 16px' : '22px 24px', boxShadow: '0 30px 70px -20px rgba(0,0,0,0.55)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'Inter Tight, Inter, sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: PAPER.dim }}>
          <span>Maja Linen Studio</span>
          <span style={{ transition: 'opacity .3s', opacity: v.customer ? 1 : 0 }}>{c.customer}</span>
        </div>
        <div style={{ fontFamily: 'Fraunces, Georgia, serif', fontStyle: 'italic', fontSize: isMobile ? 22 : 26, letterSpacing: '-0.02em', margin: isMobile ? '8px 0 12px' : '10px 0 14px' }}>
          {c.collection}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: isMobile ? 10 : 14, flex: 1, alignContent: 'start' }}>
          {v.products.map((p) => (
            <div key={p.sku} style={{ minWidth: 0 }}>
              <div style={{ aspectRatio: ratio, overflow: 'hidden', background: '#e8dcc8' }}>
                <img src={`/demo-assets/maja/ml-${p.sku}.jpg`} alt={p.name} loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
              <div style={{ fontFamily: 'Fraunces, Georgia, serif', fontSize: isMobile ? 11 : 13, marginTop: 6, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: isMobile ? 10 : 11, color: PAPER.dim, marginTop: 2 }}>
                <span data-hero-price style={{ color: PAPER.accent, fontWeight: 600 }}>{p[v.currency]}</span>
                <span style={{ transition: 'opacity .3s', opacity: v.sizes ? 1 : 0, whiteSpace: 'nowrap' }}>{p.size}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
