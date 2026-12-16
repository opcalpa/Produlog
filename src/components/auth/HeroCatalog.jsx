import { useEffect, useState } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { PAPER, PRODUCTS } from './catalogSampleData'

/* =========================================================================
   HeroCatalog — startsidans bild.

   2026-12-16 (Calle, skiss "Startsidan: kalkylarket ovanför katalogen" på
   förslagscanvasen): rubriken säger "Gör ditt kalkylark till en färdig
   katalog", så bilden visar just det. Överst ett litet kalkylark med tre av
   Majas produkter, under det katalogsidan. Kolumnrubrikerna är reglagen:
   Bild och Storlek slås av och på (bock), Pris SEK eller Pris EUR väljs
   (prick), bocken framför en rad tar med produkten. Kort, Tabell och Lookbook
   ligger kvar som tre knappar mellan arket och katalogen.

   Utan muspekare spelar den upp STATES, en ändring var 4:e sekund, och en
   pulserande ring sitter på det som ändras härnäst. Hovra = uppspelningen
   väntar. Klick låser, och ringen visar sedan nästa sak du inte provat.
   prefers-reduced-motion: ingen uppspelning och ingen puls.

   Tidigare (2026-11-16/17): två rader knappar, Innehåll och Layout, över en
   katalog med sex produkter. Samma sak, men inget kalkylark syntes.
   ========================================================================= */

// Tre produkter räcker för att poängen syns (Calle 2026-12-16).
const ITEMS = PRODUCTS.filter((p) => ['101', '102', '103'].includes(p.sku))
const LAYOUTS = ['cards', 'table', 'lookbook']
const BASE = { cur: 'sek', sizes: false, img: true, off: [], layout: 'cards' }

// Uppspelningen: EN sak ändras per steg. `ring` = det som ändras i NÄSTA steg.
const STATES = [
  { ...BASE, ring: 'col:eur' },
  { ...BASE, cur: 'eur', ring: 'col:size' },
  { ...BASE, cur: 'eur', sizes: true, ring: 'row:103' },
  { ...BASE, cur: 'eur', sizes: true, off: ['103'], ring: 'layout:table' },
  { ...BASE, cur: 'eur', sizes: true, off: ['103'], layout: 'table', ring: 'layout:lookbook' },
  { ...BASE, cur: 'eur', sizes: true, off: ['103'], layout: 'lookbook', ring: 'col:sek' },
]
// Efter ett klick: ringen visar nästa sak hon inte provat.
const GUIDE = ['col:eur', 'col:size', 'row:103', 'col:img']

const INTERVAL_MS = 4000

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
const mono = { fontFamily: '"JetBrains Mono", ui-monospace, monospace' }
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
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: isMobile ? 10 : 16, alignContent: 'start' }}>
      {v.products.map((p) => (
        <div key={p.sku} style={{ minWidth: 0 }}>
          {v.img && <Photo p={p} ratio="1 / 1" />}
          <div style={{ ...serif, fontSize: isMobile ? 11 : 14, marginTop: v.img ? 8 : 0, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: isMobile ? 10 : 11, color: PAPER.dim, marginTop: 3 }}>
            <Price p={p} v={v} /><Size p={p} v={v} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Table({ v, isMobile, c }) {
  const thumb = v.img ? (isMobile ? 34 : 44) : 0
  const cols = `${thumb}px 1fr auto auto`
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 12, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: PAPER.dim, paddingBottom: 6, borderBottom: `1px solid ${PAPER.dim}55` }}>
        <span /><span>{c.colProduct}</span>
        <span style={{ transition: 'opacity .3s', opacity: v.sizes ? 1 : 0 }}>{c.colSize}</span>
        <span style={{ minWidth: 52, textAlign: 'right' }}>{v.currency.toUpperCase()}</span>
      </div>
      {v.products.map((p) => (
        <div key={p.sku} style={{ display: 'grid', gridTemplateColumns: cols, gap: 12, alignItems: 'center', padding: isMobile ? '5px 0' : '8px 0', borderBottom: `1px solid ${PAPER.dim}33` }}>
          {v.img ? <Photo p={p} ratio="1 / 1" /> : <span />}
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
  // En stor bild till vänster, resten staplade till höger. Fyller sidans
  // höjd i stället för att räkna med den, så inget klipps (mätt 2026-12-16).
  const [first, ...rest] = v.products
  const fill = (p) => (v.img
    ? <img src={imgSrc(p.sku)} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    : null)
  const tile = (p, big) => (
    <div key={p.sku} style={{ minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gridRow: big ? '1 / span 2' : undefined }}>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#e8dcc8' }}>{fill(p)}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
        <span style={{ ...serif, fontStyle: big ? 'italic' : 'normal', fontSize: big ? (isMobile ? 14 : 17) : (isMobile ? 10 : 12), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
        <span style={{ fontSize: isMobile ? 9 : 10, color: PAPER.dim, display: 'flex', gap: 8, flex: 'none' }}>{big && <Size p={p} v={v} />}<Price p={p} v={v} /></span>
      </div>
    </div>
  )
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: rest.length ? '1.5fr 1fr' : '1fr', gridTemplateRows: '1fr 1fr', gap: isMobile ? 8 : 12 }}>
      {tile(first, true)}
      {rest.map((p) => tile(p, false))}
    </div>
  )
}

// Pulsen sitter INUTI cellen (en yttre skugga klipps av cellkanten).
const RING_CSS = '@keyframes pl-hero-ring{0%,100%{box-shadow:inset 0 0 0 1px rgba(212,237,31,.25);background-color:rgba(212,237,31,0)}50%{box-shadow:inset 0 0 0 2px rgba(212,237,31,.95);background-color:rgba(212,237,31,.12)}}'

// Bocken (Bild, Storlek, raderna) och pricken (valutan): samma tecken för
// "det här går att klicka" i rubrikerna som på raderna.
function Mark({ on, round, size = 11 }) {
  return (
    <span aria-hidden="true" style={{
      width: size, height: size, flex: 'none', boxSizing: 'border-box', borderRadius: round ? '50%' : 3,
      border: `1px solid ${on ? 'var(--accent)' : '#5d5d66'}`, background: on ? 'var(--accent)' : 'transparent',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size - 3, lineHeight: 1, color: 'var(--bg)',
    }}>{on && !round ? '✓' : ''}</span>
  )
}

function Sheet({ st, ring, reduced, isMobile, c, onCol, onRow, onPeek }) {
  const ringSt = (key) => (ring === key ? { animation: reduced ? 'none' : 'pl-hero-ring 1.6s ease-out infinite', boxShadow: reduced ? 'inset 0 0 0 2px var(--accent)' : undefined } : null)
  const grid = isMobile ? '28px 30px 1.55fr 0.85fr 0.85fr 0.95fr' : '34px 0.9fr 1.6fr 0.9fr 0.9fr 1fr'
  const cell = { padding: '0 8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', height: '100%', display: 'flex', alignItems: 'center', borderLeft: '1px solid #222228', boxSizing: 'border-box' }
  const lit = (on) => (on ? { color: 'var(--fg)', background: 'rgba(212,237,31,.06)' } : { color: '#4a4a52' })
  const head = (key, label, on, round, ariaLabel) => (
    <button type="button" data-hero-col={key} aria-pressed={on} aria-label={ariaLabel || undefined} onClick={() => onCol(key)}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPeek() }}
      style={{ ...cell, gap: 6, border: 0, borderLeft: '1px solid #222228', cursor: 'pointer', textAlign: 'left', fontSize: isMobile ? 10 : 11, fontWeight: 600, fontFamily: 'inherit',
        color: on ? 'var(--fg)' : '#9c9ca2', background: on ? '#24242c' : 'transparent', ...(on ? { boxShadow: 'inset 0 -2px 0 var(--accent)' } : {}), ...ringSt(`col:${key}`) }}>
      <Mark on={on} round={round} />{label && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>}
    </button>
  )
  return (
    <div data-hero-sheet style={{ border: '1px solid #2a2a31', borderRadius: 6, overflow: 'hidden', background: '#111115', fontSize: isMobile ? 10.5 : 12, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ display: 'grid', gridTemplateColumns: grid, height: 29, background: '#17171c' }}>
        <span style={{ ...cell, borderLeft: 0 }} />
        {head('img', isMobile ? '' : c.colImg, st.img, false, c.colImg)}
        <span style={{ ...cell, color: '#9c9ca2', fontSize: isMobile ? 10 : 11, fontWeight: 600 }}>{c.colName}</span>
        {head('sek', isMobile ? 'SEK' : c.colSek, st.cur === 'sek', true)}
        {head('eur', isMobile ? 'EUR' : c.colEur, st.cur === 'eur', true)}
        {head('size', isMobile ? c.colSizeShort : c.colSize, st.sizes, false)}
      </div>
      {ITEMS.map((p) => {
        const out = st.off.includes(p.sku)
        return (
          <div key={p.sku} style={{ display: 'grid', gridTemplateColumns: grid, height: 27, borderTop: '1px solid #222228', opacity: out ? 0.38 : 1, transition: 'opacity .25s' }}>
            <button type="button" data-hero-row={p.sku} aria-pressed={!out} aria-label={p.name} onClick={() => onRow(p.sku)}
              style={{ border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, ...ringSt(`row:${p.sku}`) }}>
              <Mark on={!out} size={12} />
            </button>
            {isMobile
              ? <span style={{ ...cell, justifyContent: 'center', padding: 0, opacity: st.img ? 1 : 0.3 }}><img src={imgSrc(p.sku)} alt="" style={{ width: 18, height: 18, objectFit: 'cover', display: 'block' }} /></span>
              : <span style={{ ...cell, ...mono, fontSize: 10, ...lit(st.img) }}>{`ml-${p.sku}.jpg`}</span>}
            <span style={{ ...cell, color: 'var(--fg)' }}>{p.name}</span>
            <span style={{ ...cell, ...lit(st.cur === 'sek') }}>{p.sek}</span>
            <span style={{ ...cell, ...lit(st.cur === 'eur') }}>{p.eur}</span>
            <span style={{ ...cell, ...lit(st.sizes) }}>{p.size}</span>
          </div>
        )
      })}
    </div>
  )
}

function changedLine(st, c) {
  const parts = []
  if (st.cur === 'eur') parts.push(c.chEur)
  if (st.sizes) parts.push(c.chSizes)
  if (!st.img) parts.push(c.chNoImg)
  if (st.off.length) parts.push(c.chOf(ITEMS.length - st.off.length, ITEMS.length))
  return parts.length ? `${c.changed} ${parts.join(', ')}` : c.hint
}

export default function HeroCatalog() {
  const c = landingCopy(useLang()).heroCatalog
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const [step, setStep] = useState(0)
  // Uppspelningen läser STATES[step]; efter första klicket äger hon läget själv.
  const [own, setOwn] = useState(null)
  const st = own || STATES[step]
  const [hovering, setHovering] = useState(false)
  const [locked, setLocked] = useState(false) // efter klick/tryck
  const [tried, setTried] = useState([])
  useEffect(() => {
    if (reduced || locked || hovering) return undefined
    const t = setInterval(() => {
      setStep((i) => (i + 1) % STATES.length)
    }, INTERVAL_MS)
    return () => clearInterval(t)
  }, [reduced, locked, hovering])

  const touch = (key, patch) => {
    setLocked(true)
    setTried((tr) => (tr.includes(key) ? tr : [...tr, key]))
    setOwn((cur) => { const base = cur || STATES[step]; return { ...base, ...patch(base) } })
  }
  const onCol = (key) => {
    if (key === 'sek' || key === 'eur') touch(`col:${key}`, () => ({ cur: key }))
    else if (key === 'img') touch('col:img', (cur) => ({ img: !cur.img }))
    else if (key === 'size') touch('col:size', (cur) => ({ sizes: !cur.sizes }))
  }
  const onRow = (sku) => touch(`row:${sku}`, (cur) => {
    const out = cur.off.includes(sku)
    if (!out && ITEMS.length - cur.off.length <= 1) return {} // minst en produkt kvar
    return { off: out ? cur.off.filter((x) => x !== sku) : [...cur.off, sku] }
  })
  const onLayout = (k) => touch(`layout:${k}`, () => ({ layout: k }))

  const ring = locked ? (GUIDE.find((k) => !tried.includes(k)) || null) : st.ring
  const v = { currency: st.cur, sizes: st.sizes, img: st.img, products: ITEMS.filter((p) => !st.off.includes(p.sku)) }
  const forCustomer = st.cur === 'eur' || st.off.length > 0
  const label = { fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--fg-3)' }

  return (
    <div
      data-hero-catalog data-currency={st.cur} data-sizes={String(st.sizes)} data-img={String(st.img)}
      data-products={v.products.length} data-layout={st.layout}
      // Bara riktig mus räknas som hover; ett tryck på telefon är ett klick.
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovering(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHovering(false) }}
      style={{ maxWidth: isMobile ? '100%' : 520, marginLeft: 'auto', display: 'flex', flexDirection: 'column', gap: isMobile ? 8 : 10 }}>
      <style>{RING_CSS}</style>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <span style={label}>{c.sheetLabel}</span>
        <span data-hero-hint style={{ fontSize: isMobile ? 11 : 12, color: 'var(--accent)', textAlign: 'right' }}>{changedLine(st, c)}</span>
      </div>
      <Sheet st={st} ring={ring} reduced={reduced} isMobile={isMobile} c={c} onCol={onCol} onRow={onRow} onPeek={() => {}} />
      <div role="tablist" aria-label={c.layoutLabel} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
        <span style={{ ...label, marginRight: 6 }}>{c.catalogLabel}</span>
        {LAYOUTS.map((k) => {
          const on = st.layout === k
          const r = ring === `layout:${k}`
          return (
            <button key={k} type="button" role="tab" aria-selected={on} data-hero-layout={k} onClick={() => onLayout(k)}
              style={{
                fontSize: isMobile ? 11.5 : 12, padding: isMobile ? '5px 9px' : '5px 11px', borderRadius: 999, cursor: 'pointer',
                border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule)'), background: on ? 'var(--accent)' : 'transparent',
                color: on ? 'var(--bg)' : 'var(--fg-3)', fontWeight: on ? 600 : 400, transition: 'all .25s ease',
                ...(r ? { animation: reduced ? 'none' : 'pl-hero-ring 1.6s ease-out infinite', boxShadow: reduced ? 'inset 0 0 0 2px var(--accent)' : undefined } : {}),
              }}>{c.layouts[k]}</button>
          )
        })}
      </div>

      <div
        className="pl-paper"
        style={{
          background: PAPER.bg, color: PAPER.ink,
          // Samma höjd för alla lägen, så sidan inte hoppar.
          aspectRatio: isMobile ? '50 / 40' : '50 / 36',
          padding: isMobile ? '16px 16px' : '22px 24px', boxShadow: '0 30px 70px -20px rgba(0,0,0,0.55)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'Inter Tight, Inter, sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: PAPER.dim }}>
          <span>Maja Linen Studio</span>
          <span style={{ transition: 'opacity .3s', opacity: forCustomer ? 1 : 0 }}>{c.customer}</span>
        </div>
        <div style={{ ...serif, fontStyle: 'italic', fontSize: isMobile ? 20 : 24, letterSpacing: '-0.02em', margin: isMobile ? '6px 0 10px' : '8px 0 14px' }}>
          {c.collection}
        </div>
        {st.layout === 'table' ? <Table v={v} isMobile={isMobile} c={c} />
          : st.layout === 'lookbook' ? <Lookbook v={v} isMobile={isMobile} />
          : <Cards v={v} isMobile={isMobile} />}
      </div>
    </div>
  )
}
