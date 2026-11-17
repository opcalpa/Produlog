import { useState } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../common/Logo'
import LiveMiniDemo from './LiveMiniDemo'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'

/* =========================================================================
   landingSections — sektionerna som flyttade från startsidan till sidan
   Funktioner (/features) och Kontakt (/contact), kort
   `landing-one-purpose-three-sections` 2026-11-17. Flyttade oförändrade
   (klippta, inte avskrivna); bara `export` och sidfotens länkar är nya.
   ========================================================================= */

function useCopy() {
  return landingCopy(useLang())
}

export function ReplacesSection() {
  const isMobile = useIsMobile()
  const c = useCopy().replaces
  const rows = c.rows
  return (
    <section style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>{c.header}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.05fr 1.4fr', gap: isMobile ? 32 : 80, alignItems: 'start' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 34 : 64, margin: '0 0 18px', lineHeight: isMobile ? 1.08 : undefined }}>
              {c.title1}
              <br />
              {c.title2}<span className="pl-acid">{c.acid}</span>
            </h2>
            <p style={{ fontSize: isMobile ? 15 : 16, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 460 }}>
              {c.bodyPre}<span className="pl-mono">FINAL_v3_REAL</span>{c.bodyPost}
            </p>
          </div>
          <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule)' }}>
            {rows.map((row, i) => (
              <div key={row.tool} style={{ display: 'grid', gridTemplateColumns: isMobile ? 'auto 1fr' : 'auto 1fr 1fr', gap: isMobile ? '4px 16px' : 20, padding: isMobile ? '16px 18px' : '20px 24px', borderBottom: i < 3 ? '1px solid var(--rule)' : 0, alignItems: 'baseline' }}>
                <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <div className="pl-display" style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}>{row.tool}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{row.use}</div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5, gridColumn: isMobile ? '2' : 'auto', marginTop: isMobile ? 6 : 0 }}>{row.pain}</div>
              </div>
            ))}
            <div style={{ padding: isMobile ? '16px 18px' : '20px 24px', background: 'rgba(212,237,31,0.04)', display: 'grid', gridTemplateColumns: isMobile ? 'auto 1fr' : 'auto 1fr 1fr', gap: isMobile ? '4px 16px' : 20, alignItems: 'baseline' }}>
              <span className="pl-mono pl-caps pl-acid" style={{ fontSize: 9, fontWeight: 600 }}>00</span>
              <div>
                <div className="pl-display pl-acid" style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em' }}>Produlog</div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{c.usUse}</div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg)', lineHeight: 1.5, gridColumn: isMobile ? '2' : 'auto', marginTop: isMobile ? 6 : 0 }}>{c.usPain}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function HowSection() {
  const isMobile = useIsMobile()
  const c = useCopy().how
  const steps = c.steps
  return (
    <section id="how" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>{c.header}</span>
        </div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 56, margin: isMobile ? '0 0 32px' : '0 0 52px', maxWidth: 800, lineHeight: isMobile ? 1.1 : undefined }}>
          {c.title1}
          <br />
          {c.title2}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {steps.map((s) => (
            <div key={s.n} style={{ background: 'var(--bg)', padding: isMobile ? '28px 24px' : '36px 32px' }}>
              <div className="pl-mono pl-caps pl-acid" style={{ fontSize: 11, fontWeight: 600, marginBottom: 24 }}>{s.n} ·</div>
              <div className="pl-display" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.025em', marginBottom: 12 }}>{s.t}</div>
              <div style={{ fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.55 }}>{s.d}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function SeeItLiveSection({ onDemo }) {
  const isMobile = useIsMobile()
  const c = useCopy().live
  return (
    <section id="live" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>{c.header}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.15fr', gap: isMobile ? 28 : 64, alignItems: 'center' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 52, margin: '0 0 18px', lineHeight: isMobile ? 1.1 : undefined }}>
              {c.title1}
              <br />
              {c.title2}<span className="pl-acid">{c.acid}</span>
            </h2>
            <p style={{ fontSize: isMobile ? 15 : 16, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 420, marginBottom: 22 }}>
              {/* Rubriken sa "Not a mockup. The real editor." ovanför
                  LiveMiniDemo, som ÄR en fristående kopia med tre inbyggda
                  varumärken. Den är bra, men den är inte editorn. */}
              {c.body}
            </p>
            <button onClick={onDemo} className="pl-mono pl-caps pl-cta-line" style={{ padding: '14px 22px', fontSize: 12 }}>
              {c.cta}
            </button>
          </div>
          <LiveMiniDemo onDemo={onDemo} />
        </div>
      </div>
    </section>
  )
}

function FeatureGrid({ items, cols, startAt = 0 }) {
  const isMobile = useIsMobile()
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
      {items.map((f, i) => (
        <div key={f.t} style={{ background: 'var(--bg)', padding: isMobile ? '22px 18px' : '28px 24px', minHeight: isMobile ? 'auto' : 160, display: 'flex', flexDirection: 'column' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 14 }}>{String(startAt + i + 1).padStart(2, '0')}</div>
          <div className="pl-display" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}>{f.t}</div>
          <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, fontWeight: 300 }}>{f.d}</div>
        </div>
      ))}
      {/* Rutnätet ritas av 1px glapp mot en linjefärgad botten, så en
          ofylld sista rad blir ett grått block. Fyll ut den — då tål
          gridet vilket antal poster som helst. */}
      {Array.from({ length: (cols - (items.length % cols)) % cols }, (_, i) => (
        <div key={`fill-${i}`} aria-hidden style={{ background: 'var(--bg)', minHeight: isMobile ? 0 : 160 }} />
      ))}
    </div>
  )
}

export function FeaturesSection() {
  const isMobile = useIsMobile()
  const c = useCopy().features
  // 🔑 TRE SYNLIGA, NIO HOPFÄLLDA (granskning 2026-10-31, coach-grammatiken).
  // Tolv lika tunga kort var en vägg. De tre som syns är dörren (butiks-URL),
  // den som gör jobbet åt dig (Kaisa) och den enda mätta smärtstillaren
  // (linesheets, Goatlane 2026-09-11). Ingen funktion är borta, de nio andra
  // ligger ett klick bort och summaryn säger hur många.
  const lead = c.lead
  const more = c.rest
  return (
    <section id="features" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>{c.header}</span>
        </div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 56, margin: isMobile ? '0 0 32px' : '0 0 52px', maxWidth: 800, lineHeight: isMobile ? 1.1 : undefined }}>
          {c.title}
        </h2>
        <FeatureGrid items={lead} cols={isMobile ? 1 : 3} />
        <details data-features-more style={{ marginTop: 1 }}>
          <summary className="pl-mono pl-caps" style={{ cursor: 'pointer', fontSize: 11, color: 'var(--fg-2)', padding: '16px 0', listStyle: 'none' }}>
            <span className="pl-acid">+</span> {c.more}
          </summary>
          <FeatureGrid items={more} cols={isMobile ? 2 : 3} startAt={lead.length} />
        </details>
      </div>
    </section>
  )
}

export function ContactSection({ contactRef }) {
  const isMobile = useIsMobile()
  const c = useCopy().contact
  const [contactEmail, setContactEmail] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [contactSent, setContactSent] = useState(false)
  const [contactSending, setContactSending] = useState(false)

  return (
    <section ref={contactRef} id="contact" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>{c.header}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? 28 : 80, alignItems: 'start' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 28 : 48, margin: '0 0 18px', lineHeight: isMobile ? 1.1 : undefined }}>
              {c.title1}
              <br />
              {c.title2}<span className="pl-acid">{c.acid}</span>
            </h2>
            <p style={{ fontSize: 15, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 420 }}>
              {c.body}
            </p>
          </div>
          {contactSent ? (
            <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule)', padding: '32px 28px' }}>
              {contactSent === 'saved' ? (
                <>
                  <div className="pl-display" style={{ fontSize: 22, marginBottom: 8 }}>{c.sent}</div>
                  <p style={{ fontSize: 13, color: 'var(--fg-2)' }}>
                    {c.replyPre}<span className="pl-acid">{contactEmail}</span>{c.replyPost}
                  </p>
                </>
              ) : (
                <>
                  <div className="pl-display" style={{ fontSize: 22, marginBottom: 8 }}>{c.almost}</div>
                  <p style={{ fontSize: 13, color: 'var(--fg-2)' }}>
                    {c.mailOpened}
                    <a href="mailto:hello@getprodulog.com" className="pl-acid">hello@getprodulog.com</a>.
                  </p>
                </>
              )}
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!contactEmail || !contactMessage) return
                setContactSending(true)
                // 🔑 "Message sent." VISADES ÄVEN NÄR INGET SKICKADES (granskning
                // 2026-10-31). Förr: mailto öppnades OCH inserten kördes, båda
                // fel svaldes, och kvittot sa "sent" oavsett. Postgrest kastar
                // inte vid fel, det returnerar { error } (session 2026-08-17b),
                // så det felet syntes aldrig. Nu: spara först. Bara om det
                // misslyckas öppnas mejlappen, och kvittot säger vad som hände.
                let saved = false
                try {
                  const { supabase } = await import('../../lib/supabase')
                  const { error } = await supabase.from('contact_messages').insert({ email: contactEmail, message: contactMessage })
                  saved = !error
                } catch { saved = false }
                if (!saved) {
                  const subject = encodeURIComponent(`Produlog Contact: ${contactEmail}`)
                  const body = encodeURIComponent(`From: ${contactEmail}\n\n${contactMessage}`)
                  window.location.href = `mailto:hello@getprodulog.com?subject=${subject}&body=${body}`
                }
                setContactSent(saved ? 'saved' : 'mail')
                setContactSending(false)
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder={c.emailPlaceholder}
                className="pl-input pl-mono"
                style={{ padding: '12px 14px', fontSize: 12 }}
              />
              <textarea
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder={c.messagePlaceholder}
                rows={5}
                className="pl-input pl-mono"
                style={{ padding: '12px 14px', fontSize: 12, resize: 'none' }}
              />
              <button
                type="submit"
                disabled={contactSending}
                className="pl-mono pl-caps pl-cta-acid"
                style={{ padding: '13px 18px', fontSize: 12, fontWeight: 600, opacity: contactSending ? 0.5 : 1 }}
              >
                {contactSending ? c.sending : c.send}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  const isMobile = useIsMobile()
  const c = useCopy().footer
  // Sidfoten är vägen till allt som inte bor på startsidan (kort
  // `landing-one-purpose-three-sections`): Funktioner, Priser, Kontakt och de
  // två juridiska sidorna. Riktiga länkar, så de går att öppna i ny flik.
  const links = [['/features', c.features], ['/pricing', c.pricing], ['/contact', c.contact], ['/privacy-policy', c.privacy], ['/tos', c.terms]]
  return (
    <footer data-landing-footer style={{ background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '32px 20px 24px' : '40px 48px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <Link to="/" aria-label="Produlog" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Logo height={20} style={{ color: 'var(--fg)' }} />
          </Link>
          <nav className="pl-mono pl-caps" style={{ display: 'flex', flexWrap: 'wrap', gap: isMobile ? 0 : 8, fontSize: 10, color: 'var(--fg-3)' }}>
            {links.map(([to, label]) => (
              <Link key={to} to={to} style={{ padding: '12px 8px', color: 'inherit', textDecoration: 'none' }}>{label}</Link>
            ))}
          </nav>
        </div>
        <div className="pl-mono" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-4)' }}>
          <span>Produlog · Stockholm · © {new Date().getFullYear()}</span>
        </div>
      </div>
    </footer>
  )
}
