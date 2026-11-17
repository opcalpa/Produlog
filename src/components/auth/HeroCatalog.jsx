import { useEffect, useState } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { PAPER, PRODUCTS } from './catalogSampleData'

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
   Två rader knappar (Calle 2026-11-17): Innehåll (vad som står i
   katalogen: urval, valuta, storlekar) och Layout (hur sidan ser ut: kort,
   tabell, lookbook). Samma uppdelning som i appen: datan och formen ändras
   var för sig. Utan muspekare spelar den upp STEPS, en ändring var 4:e
   sekund. Hovra över en knapp = den visas direkt och uppspelningen väntar
   tills pekaren lämnar katalogen, och fortsätter sedan därifrån. Klick (och
   tryck på telefon, som saknar hover) låser valet. (Calle 2026-11-17.)
   prefers-reduced-motion: ingen automatisk växling.
   ========================================================================= */

// Innehållet: tre varianter av samma katalog. Kunden får bara fyra produkter.
const VARIANTS = [
  { key: 'shop', currency: 'sek', products: PRODUCTS, sizes: false },
  { key: 'customer', currency: 'eur', products: PRODUCTS.slice(0, 4), sizes: false, customer: true },
  { key: 'sizes', currency: 'eur', products: PRODUCTS.slice(0, 4), sizes: true, customer: true },
]
// Formen: samma tre familjer som appens mallar (kortrutnät, linesheet, lookbook).
const LAYOUTS = ['cards', 'table', 'lookbook']

// Uppspelningen: EN sak ändras per steg, och varvet går genom alla tre
// innehållsval och alla tre layouter innan det börjar om.
const STEPS = [
  ['shop', 'cards'], ['customer', 'cards'], ['sizes', 'cards'],
  ['sizes', 'table'], ['sizes', 'lookbook'], ['shop', 'lookbook'], ['shop', 'table'],
]

const INTERVAL_MS = 4000

// Nästa steg efter det som visas nu. Står vi på en kombination som inte är
// ett steg (efter hover), börjar varvet på det första steg som delar layout.
function nextStep(variant, layout) {
  const i = STEPS.findIndex(([v, l]) => v === variant && l === layout)
  if (i >= 0) return STEPS[(i + 1) % STEPS.length]
  return STEPS.find(([, l]) => l === layout) || STEPS[0]
}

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

const serif = { fontFamily: 'Fraunces, Georgia, serif' }
const imgSrc = (sku) => `/demo-assets/maja/ml-${sku}.jpg`

function Photo({ p, ratio, style }) {
  return (
    <div style={{ aspectRatio: ratio, overflow: 'hidden', background: '#e8dcc8', ...style }}>
      <img src={imgSrc(p.sku)} alt={p.name} loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  )
}

function Price({ p, v }) {
  return <span data-hero-price style={{ color: PAPER.accent, fontWeight: 600 }}>{p[v.currency]}</span>
}

function Size({ p, v }) {
  return <span style={{ transition: 'opacity .3s', opacity: v.sizes ? 1 : 0, whiteSpace: 'nowrap' }}>{p.size}</span>
}

function Cards({ v, isMobile }) {
  // Alltid tre kolumner (Calle 2026-11-17): bytte rutnätet till två när
  // kunden fick färre produkter såg det ut som att valutan ändrade layouten.
  // Nu försvinner bara de produkter som inte är med; resten står kvar.
  const cols = 3
  const ratio = '1 / 1'
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: isMobile ? 10 : 14, alignContent: 'start' }}>
      {v.products.map((p) => (
        <div key={p.sku} style={{ minWidth: 0 }}>
          <Photo p={p} ratio={ratio} />
          <div style={{ ...serif, fontSize: isMobile ? 11 : 13, marginTop: 6, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: isMobile ? 10 : 11, color: PAPER.dim, marginTop: 2 }}>
            <Price p={p} v={v} /><Size p={p} v={v} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Table({ v, isMobile, c }) {
  const thumb = isMobile ? 34 : 44
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `${thumb}px 1fr auto auto`, gap: 12, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: PAPER.dim, paddingBottom: 6, borderBottom: `1px solid ${PAPER.dim}55` }}>
        <span /><span>{c.colProduct}</span>
        <span style={{ transition: 'opacity .3s', opacity: v.sizes ? 1 : 0 }}>{c.colSize}</span>
        <span style={{ minWidth: 52, textAlign: 'right' }}>{v.currency.toUpperCase()}</span>
      </div>
      {v.products.map((p) => (
        <div key={p.sku} style={{ display: 'grid', gridTemplateColumns: `${thumb}px 1fr auto auto`, gap: 12, alignItems: 'center', padding: isMobile ? '5px 0' : '7px 0', borderBottom: `1px solid ${PAPER.dim}33` }}>
          <Photo p={p} ratio="1 / 1" />
          <div style={{ minWidth: 0 }}>
            <div style={{ ...serif, fontSize: isMobile ? 12 : 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
            <div style={{ fontSize: 10, color: PAPER.dim }}>ML-{p.sku}</div>
          </div>
          <span style={{ fontSize: isMobile ? 10 : 11, color: PAPER.dim }}><Size p={p} v={v} /></span>
          <span style={{ minWidth: 52, textAlign: 'right', fontSize: isMobile ? 11 : 12 }}><Price p={p} v={v} /></span>
        </div>
      ))}
    </div>
  )
}

function Lookbook({ v, isMobile }) {
  const [first, ...rest] = v.products
  const small = rest.slice(0, 3)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 12 }}>
      <div>
        <Photo p={first} ratio={isMobile ? '16 / 7' : '16 / 8'} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
          <span style={{ ...serif, fontStyle: 'italic', fontSize: isMobile ? 15 : 18 }}>{first.name}</span>
          <span style={{ fontSize: isMobile ? 10 : 11, color: PAPER.dim, display: 'flex', gap: 10 }}><Size p={first} v={v} /><Price p={first} v={v} /></span>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: isMobile ? 8 : 12 }}>
        {small.map((p) => (
          <div key={p.sku} style={{ minWidth: 0 }}>
            <Photo p={p} ratio="4 / 3" />
            <div style={{ ...serif, fontSize: isMobile ? 10 : 11, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
            <div style={{ fontSize: isMobile ? 9 : 10 }}><Price p={p} v={v} /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

// En rad knappar med en liten etikett framför (Innehåll / Layout).
function ChipRow({ label, items, active, onPick, onPeek, dataAttr, isMobile }) {
  return (
    <div role="tablist" aria-label={label} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
      {/* På telefonen står etiketten ovanför knapparna, så alla tre får plats på en rad. */}
      <span style={{ fontSize: isMobile ? 10 : 11, color: 'var(--fg-3)', flexBasis: isMobile ? '100%' : 62, flexShrink: 0 }}>{label}</span>
      {items.map(([key, text]) => (
        <button
          key={key}
          role="tab"
          aria-selected={key === active}
          {...{ [dataAttr]: key }}
          onClick={() => onPick(key)}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPeek(key) }}
          onFocus={() => onPeek(key)}
          style={{
            fontSize: isMobile ? 11.5 : 12, padding: isMobile ? '5px 9px' : '6px 11px', borderRadius: 999, cursor: 'pointer',
            border: '1px solid ' + (key === active ? 'var(--accent)' : 'var(--rule)'),
            background: key === active ? 'var(--accent)' : 'transparent',
            color: key === active ? 'var(--bg)' : 'var(--fg-3)',
            fontWeight: key === active ? 600 : 400, transition: 'all .25s ease',
          }}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export default function HeroCatalog() {
  const c = landingCopy(useLang()).heroCatalog
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const [shown, setShown] = useState({ variant: STEPS[0][0], layout: STEPS[0][1] })
  const [hovering, setHovering] = useState(false)
  const [locked, setLocked] = useState(false) // efter klick/tryck
  useEffect(() => {
    if (reduced || locked || hovering) return undefined
    const t = setInterval(() => {
      setShown((cur) => { const [variant, layout] = nextStep(cur.variant, cur.layout); return { variant, layout } })
    }, INTERVAL_MS)
    return () => clearInterval(t)
  }, [reduced, locked, hovering])
  const { variant: variantKey, layout } = shown
  const v = VARIANTS.find((x) => x.key === variantKey)
  const show = (patch) => setShown((cur) => ({ ...cur, ...patch }))
  const pick = (patch) => { show(patch); setLocked(true) }

  return (
    <div
      data-hero-catalog data-variant={v.key} data-layout={layout}
      // Bara riktig mus räknas som hover; ett tryck på telefon är ett klick.
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovering(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHovering(false) }}
      style={{ maxWidth: isMobile ? '100%' : 500, marginLeft: 'auto' }}>
      <ChipRow label={c.contentLabel} items={VARIANTS.map((x) => [x.key, c.variants[x.key]])} active={v.key}
        onPick={(k) => pick({ variant: k })} onPeek={(k) => show({ variant: k })} dataAttr="data-hero-variant" isMobile={isMobile} />
      <div style={{ marginBottom: 4 }}>
        <ChipRow label={c.layoutLabel} items={LAYOUTS.map((k) => [k, c.layouts[k]])} active={layout}
          onPick={(k) => pick({ layout: k })} onPeek={(k) => show({ layout: k })} dataAttr="data-hero-layout" isMobile={isMobile} />
      </div>

      <div
        className="pl-paper"
        style={{
          background: PAPER.bg, color: PAPER.ink,
          // Samma höjd för alla varianter och layouter, så sidan inte hoppar.
          aspectRatio: '50 / 56',
          padding: isMobile ? '18px 16px' : '22px 24px', boxShadow: '0 30px 70px -20px rgba(0,0,0,0.55)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'Inter Tight, Inter, sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: PAPER.dim }}>
          <span>Maja Linen Studio</span>
          <span style={{ transition: 'opacity .3s', opacity: v.customer ? 1 : 0 }}>{c.customer}</span>
        </div>
        <div style={{ ...serif, fontStyle: 'italic', fontSize: isMobile ? 22 : 26, letterSpacing: '-0.02em', margin: isMobile ? '8px 0 12px' : '10px 0 14px' }}>
          {c.collection}
        </div>
        {layout === 'table' ? <Table v={v} isMobile={isMobile} c={c} />
          : layout === 'lookbook' ? <Lookbook v={v} isMobile={isMobile} />
          : <Cards v={v} isMobile={isMobile} />}
      </div>
    </div>
  )
}
