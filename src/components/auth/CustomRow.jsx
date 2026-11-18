import { useState } from 'react'
import { Link } from 'react-router-dom'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { PAPER } from './catalogSampleData'

/* =========================================================================
   CustomRow — startsidans rad om custom (kort `landing-custom-row`,
   Calle 2026-11-18).

   Innehåll och Layout i hjälten ändrar KATALOGEN; det här ändrar PRODUKTEN,
   så det fick en egen rad i stället för en tredje knapprad i hjälten. Raden
   ersätter exempelkortet "En egen linje" (custom syns på ett ställe).

   Bilderna är riktiga: Majas förkläde (Hanna Apron), tre kunders loggor
   lagda på bröstet och putsade med studions egen "Gör den riktig"
   (custom-polish, Nano Banana Pro), samma väg en användare går. Filerna
   ligger i public/demo-assets/maja/custom/. Kunderna är påhittade.

   Samma gest som hjältens knappar: hovra = visa, klick (och tryck på
   telefon) = välj. Pekaren som lämnar raden visar valet igen.
   Länken till studion viskar: sidans enda promotade handling är adressfältet.
   ========================================================================= */

const src = (id) => `/demo-assets/maja/custom/apron-${id}.jpg`
const serif = { fontFamily: 'Fraunces, Georgia, serif' }

export default function CustomRow() {
  const isMobile = useIsMobile()
  const c = landingCopy(useLang()).customRow
  const [picked, setPicked] = useState(c.customers[0].id)
  const [hovered, setHovered] = useState(null)
  const shown = c.customers.find((k) => k.id === (hovered || picked)) || c.customers[0]

  const page = (
    <div
      data-custom-customer={shown.id}
      className="pl-paper"
      style={{
        background: PAPER.bg, color: PAPER.ink, padding: isMobile ? '14px 14px 12px' : '20px 20px 16px',
        boxShadow: '0 24px 50px -22px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column',
        fontFamily: 'Inter Tight, Inter, sans-serif', width: '100%', maxWidth: isMobile ? 'none' : 420,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: isMobile ? 8 : 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: PAPER.dim, marginBottom: 8 }}>
        <span>Maja Linen Studio</span>
        <span>{shown.name}</span>
      </div>
      <div style={{ ...serif, fontStyle: 'italic', fontSize: isMobile ? 20 : 24, margin: '0 0 10px' }}>{shown.title}</div>
      {/* Alla tre ligger i DOM:en och tonar, så bytet aldrig väntar på en hämtning. */}
      <div role="img" aria-label={shown.label} style={{ position: 'relative', aspectRatio: '4 / 5', overflow: 'hidden', background: '#e8dcc8' }}>
        {c.customers.map((k) => (
          <img
            key={k.id}
            src={src(k.id)}
            alt=""
            loading="lazy"
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              opacity: k.id === shown.id ? 1 : 0, transition: 'opacity 0.35s ease',
              // Närmare bröstet: märket är det sidan visar, inte väggen.
              transform: 'scale(1.45)', transformOrigin: '50% 46%',
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
        <span style={{ ...serif, fontSize: 13 }}>{c.product}</span>
        <span style={{ fontSize: 12, color: PAPER.accent, fontWeight: 600 }}>{c.price}</span>
      </div>
    </div>
  )

  const heading = (
    <div>
      <h2 className="pl-display" style={{ fontSize: isMobile ? 28 : 44, margin: '0 0 12px', lineHeight: 1.1 }}>{c.title}</h2>
      <p style={{ fontSize: isMobile ? 15 : 17, color: 'var(--fg-2)', margin: 0, maxWidth: 460, lineHeight: 1.5, fontWeight: 300 }}>{c.body}</p>
    </div>
  )

  const picker = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 13, color: 'var(--fg-3)' }}>{c.madeFor}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {c.customers.map((k) => {
          const on = k.id === shown.id
          return (
            <button
              key={k.id}
              type="button"
              data-custom-pick={k.id}
              aria-pressed={k.id === picked}
              onClick={() => { setPicked(k.id); setHovered(null) }}
              onMouseEnter={() => setHovered(k.id)}
              onFocus={() => setHovered(k.id)}
              onBlur={() => setHovered(null)}
              className="pl-custom-pick"
              style={{
                minHeight: 44, padding: '0 18px', fontSize: 15, fontFamily: 'inherit', cursor: 'pointer',
                fontWeight: on ? 600 : 400,
                color: on ? 'var(--accent)' : 'var(--fg-2)',
                background: on ? 'var(--accent-tint)' : 'transparent',
                border: `1px solid ${on ? 'var(--accent)' : 'var(--rule-2)'}`,
              }}
            >
              {k.name}
            </button>
          )
        })}
      </div>
    </div>
  )

  const cta = (
    <Link to="/demo/custom?example=apron&via=landing" data-custom-try style={{ fontSize: 15, color: 'var(--fg-3)', textDecoration: 'none', minHeight: 44, display: 'inline-flex', alignItems: 'center', alignSelf: 'flex-start' }}>
      {c.cta}
    </Link>
  )

  return (
    <section data-landing-custom style={{ borderBottom: '1px solid var(--rule)' }} onMouseLeave={() => setHovered(null)}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '44px 20px 40px' : '80px 48px 72px' }}>
        {isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {heading}
            {page}
            {picker}
            {cta}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 420px', gap: 80, alignItems: 'center', maxWidth: 980 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28, minWidth: 0 }}>
              {heading}
              {picker}
              {cta}
            </div>
            {page}
          </div>
        )}
      </div>
    </section>
  )
}
