import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../common/Logo'
import KaisaHero from './KaisaHero'
import LiveMiniDemo from './LiveMiniDemo'
import useIsMobile from '../../hooks/useIsMobile'
// Samma normalisering som /demo-dörren använder (DemoBrandPicker) — "tekla.com",
// "www.tekla.com" och "https://tekla.com/" ska alla bli samma adress, och det
// finns ingen anledning att ha två sanningar om vad en butiks-URL är.
import { urlFromText } from '../../lib/classifyDrop'

/* =========================================================================
   Produlog landing — Direction B (Instrument)
   Ported from Design/20260518/handoff/surfaces/landing-app.jsx.
   Visual target verbatim on desktop; responsive collapse for ≤768px is a
   deliberate addition (handoff shipped desktop-only). The handoff's
   `#`/external CTAs are wired to the real auth + demo flow, and the existing
   contact form + login modal logic is preserved (just restyled). Root is
   wrapped in .pl-root so the scoped dark reset in produlog-system.css
   activates without touching the rest of the still-Tailwind app.
   ========================================================================= */

function PlayGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10">
      <polygon points="2,1 9,5 2,9" fill="currentColor" />
    </svg>
  )
}

function StatusBar() {
  const isMobile = useIsMobile()
  if (isMobile) return null
  return (
    <div
      className="pl-mono"
      style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)', fontSize: 11, color: 'var(--fg-2)' }}
    >
      <div style={{ display: 'flex', alignItems: 'stretch', height: 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
          <span className="pl-dot" />
          <span className="pl-caps pl-acid" style={{ fontSize: 10 }}>produlog</span>
          <span style={{ color: 'var(--fg-4)' }}>v2.4.0</span>
        </div>
        <div style={{ padding: '0 14px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: 'var(--fg-3)' }}>status</span>
          <span>all systems operational</span>
        </div>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
          <div className="pl-marquee-track pl-caps" style={{ fontSize: 10, color: 'var(--fg-4)' }}>
            {Array(2)
              .fill(null)
              .map((_, i) => (
                <span key={i}>
                  · public beta · no signup to demo · render engine v2 · streaming pdf · smart links · cloud-synced · built
                  for brands tired of rebuilding the same deck every season ·
                </span>
              ))}
          </div>
        </div>
        <div style={{ padding: '0 14px', borderLeft: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 10, color: 'var(--fg-3)' }}>
          <span>{new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} UTC</span>
        </div>
      </div>
    </div>
  )
}

function Nav({ onDemo, onLogin, onSignup, onContact }) {
  const isMobile = useIsMobile()
  return (
    <div className="pl-landing-nav" style={{ position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '12px 16px' : '14px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <button onClick={onDemo} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Logo height={isMobile ? 32 : 40} style={{ color: 'var(--fg)' }} />
          <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginLeft: 4, padding: '3px 6px', border: '1px solid var(--rule)' }}>beta</span>
        </button>
        {isMobile ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
            <button onClick={onDemo} className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>demo</button>
            <button onClick={onSignup} className="pl-mono pl-caps pl-cta-acid" style={{ fontSize: 10, fontWeight: 600, padding: '8px 12px', whiteSpace: 'nowrap' }}>
              start free →
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
            <button onClick={onDemo} className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>demo</button>
            <a href="#how" className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>how it works</a>
            <a href="#features" className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>features</a>
            <button onClick={onContact} className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>contact</button>
            <span style={{ width: 1, height: 16, background: 'var(--rule)' }} />
            <button onClick={onLogin} className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>log in</button>
            <button onClick={onSignup} className="pl-mono pl-caps pl-cta-acid" style={{ fontSize: 10, fontWeight: 600, padding: '8px 14px' }}>
              start free →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Hero({ onDemo, onSignup, onTryShop, onShopUrl }) {
  const isMobile = useIsMobile()
  const [shopUrl, setShopUrl] = useState('')
  const parsedShopUrl = urlFromText(shopUrl)
  // `?ref=share` sätts av badgen i en delad katalog (ShareViewer). Läses direkt
  // ur URL:en och inte via router-state: länken klistras och delas vidare, och
  // den ska bära sin egen kontext var den än landar.
  const params = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams()
  const ref = params.get('ref')
  const fromShare = ref === 'share'
  // 🔑 EN TREDJE BLICK: HANDLAREN SOM SER SIN EGEN BUTIK (`?ref=owner`).
  // Kalla outreach-gesten, mätt på Gustav/goatlane 2026-09-03: vi bygger en
  // katalog av HANS butik och skickar den. Han är varken främling ("Your shop
  // in") eller mottagare av någon annans katalog ("Like that catalog?") — han
  // tittar på sina egna produkter, sin logga, sina bilder. Att då fråga om han
  // vill ha en sådan är att inte ha förstått vad han just såg.
  const fromOwner = ref === 'owner'
  // Butiksnamnet kommer GRATIS ur delnings-id:t, som sedan 2026-09-04 börjar
  // med varumärkets slug (`goatlane-x7k2m9q4bn3r`). Saneras hårt innan den
  // renderas — den kommer ur en URL vem som helst kan skriva.
  const ownerName = fromOwner
    ? (params.get('sid') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').split('-')[0].slice(0, 24)
    : ''
  const ownerLabel = ownerName ? ownerName.charAt(0).toUpperCase() + ownerName.slice(1) : ''
  return (
    <section className="pl-gridbg" style={{ borderBottom: '1px solid var(--rule)', position: 'relative' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '32px 20px 40px' : '64px 48px 56px', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.05fr', gap: isMobile ? 32 : 56, alignItems: 'center', minHeight: isMobile ? 'auto' : 'calc(100vh - 100px)' }}>
        <div>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: isMobile ? 16 : 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pl-dot" />
            <span>/ public beta · for brands &amp; studios</span>
          </div>
          {/* Rubriken sa "Spreadsheet in. Catalog out." fram till 2026-08-25.
              Den lovade det svåraste steget: att du först skaffar fram en
              export. Butiks-adressen är både lättare och mer imponerande — och
              den enda av de två som tar med bilderna. Kalkylarket lever kvar
              som andrahandsväg, i brödtexten och i flödet. */}
          {/* 🔑 MOTTAGAREN AV EN KATALOG ÄR INTE EN FRÄMLING (kort
              `share-powered-by-loop`, 2026-09-03). Klickar någon "Made with
              Produlog" i foten på en delad katalog har hen precis TITTAT på
              resultatet — hen behöver inte övertygas om vad produkten gör, hen
              behöver veta att hon kan få en sån själv. Att möta den blicken med
              den generiska rubriken vore att börja om från noll.

              Bara rubriken och den ena raden byts; hela resten av sidan är
              densamma. Ingen ny sida, inget nytt flöde — WOW-grinden: det här
              ERSÄTTER hjälterubriken för en trafikkälla, det lägger inte till
              en yta. */}
          <h1 className="pl-display" style={{ fontSize: isMobile ? 44 : 92, margin: isMobile ? '0 0 16px' : '0 0 24px', lineHeight: isMobile ? 1.05 : undefined }}>
            {fromOwner ? (
              <>
                {ownerLabel ? `That's ${ownerLabel}.` : "That's your shop."}
                <br />
                <span className="pl-acid">It&rsquo;s yours to keep.</span>
              </>
            ) : fromShare ? (
              <>
                Like that catalog?
                <br />
                <span className="pl-acid">Make yours.</span>
              </>
            ) : (
              <>
                Your shop in.
                <br />
                <span className="pl-acid">Catalog out.</span>
              </>
            )}
          </h1>
          <p style={{ fontSize: isMobile ? 16 : 19, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: isMobile ? '100%' : 520, margin: isMobile ? '0 0 18px' : '0 0 22px', fontWeight: 300 }}>
            Produlog is the product database, image library, and catalog designer fused into one tool — built for brands tired
            of stitching together Excel, PowerPoint, Keynote, Slides and InDesign every season.
          </p>
          <p style={{ fontSize: isMobile ? 14 : 16, lineHeight: 1.45, color: 'var(--fg)', maxWidth: isMobile ? '100%' : 520, margin: isMobile ? '0 0 24px' : '0 0 32px', fontWeight: 500 }}>
            {fromOwner
              ? 'That catalog was built from your own shop address in under a minute — nothing was uploaded, nothing was typed. Create a free account and it is yours to edit, share and export. '
              : fromShare
                ? 'The catalog you just viewed was built from a shop address in under a minute. '
                : 'Paste your shop URL and watch a catalog build itself '}<span style={{ color: 'var(--fg-3)', fontWeight: 300 }}>— your products, prices and images, plus your fonts, colours and logo. Straight from Shopify, WooCommerce or most shops. A spreadsheet works too.</span>
          </p>
          {/* 🔑 LÖFTET FÅR EN DÖRR (kort `wow-hero-url-door`, Calle 2026-09-04).
              Sidan sa "Paste your shop URL" TVÅ gånger och hade inget fält —
              mätt i prod: 11 handlingar ovanför vecket, ingen av dem tog en
              adress. Den som SÅG ut att göra det (Kaisa-panelens
              "klistra in din butiks-adress") är en scriptad förhandsvisning.

              Fältet kör ingenting här: det navigerar till samma dörr `/demo`
              redan öppnar, och `DemoPage` sätter upp den blanka sandlådan för
              direktlänkar till /demo/onboarding. Ingen ny publik ingest-yta,
              ingen ny kvot — därför gäller inte IP-tak-risken som håller
              `hero-url-live-taste` (smakprov renderat I hjälten) obyggt.

              WOW-grinden: det här ERSÄTTER "run the live demo" som promotad
              handling. Demon och kontot finns kvar som viskningar under. */}
          {!fromOwner && (
            <div style={{ marginBottom: isMobile ? 14 : 18 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: isMobile ? '100%' : 520 }}>
                <input
                  data-hero-shop-url
                  aria-label="Your shop address"
                  value={shopUrl}
                  onChange={(e) => setShopUrl(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && parsedShopUrl) onShopUrl?.(parsedShopUrl) }}
                  placeholder="yourbrand.com"
                  // Samma mobilregler som /demo-fältet: URL-tangentbord utan att
                  // versalisera eller rättstava en domän. INTE type="url" — det
                  // kräver ett schema, och vi ber om "yourbrand.com".
                  inputMode="url"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="pl-mono"
                  style={{
                    flex: '1 1 240px', minWidth: 0, height: isMobile ? 50 : 56, padding: '0 16px',
                    fontSize: isMobile ? 14 : 15, background: 'var(--bg-2)', border: '1px solid var(--rule)',
                    color: 'var(--fg)', outline: 'none',
                  }}
                />
                <button
                  data-hero-shop-go
                  onClick={() => { if (parsedShopUrl) onShopUrl?.(parsedShopUrl) }}
                  disabled={!parsedShopUrl}
                  className="pl-mono pl-caps pl-cta-acid"
                  // 🔑 FÄRGEN SÄTTS INLINE MED FLIT. `.pl-cta-acid` (0,1,0) slås av
                  // reseten `.pl-root button:not([class*="pl-btn"])` (0,2,1) i
                  // produlog-system.css:163, som sätter `background: none`.
                  // Klassen har därför ALDRIG fyllt någon knapp på landningssidan —
                  // mätt 2026-09-04: computed background = rgba(0,0,0,0). Samma
                  // trasiga-kontroll-klass som bildväljarens meny (2026-09-04) och
                  // `reference_disconnected_control`. /demo-dörren löser det på exakt
                  // det här sättet redan (DemoBrandPicker.jsx:73). Den generella
                  // fixen av klassen är ett eget kort — den ändrar varje knapp på
                  // sidan och hör inte hemma i det här.
                  style={{
                    height: isMobile ? 50 : 56, padding: isMobile ? '0 20px' : '0 26px',
                    fontSize: isMobile ? 12 : 13, fontWeight: 600,
                    background: 'var(--accent)', color: 'var(--bg)', border: 0,
                    cursor: parsedShopUrl ? 'pointer' : 'default', opacity: parsedShopUrl ? 1 : 0.45,
                  }}
                >
                  build my catalog →
                </button>
              </div>
              <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-4)', marginTop: 8 }}>
                Shopify, WooCommerce and most shops · no account, nothing saved
              </div>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: isMobile ? 28 : 36 }}>
            {fromOwner ? (
              <button onClick={onSignup} className="pl-mono pl-caps pl-cta-acid" style={{ padding: isMobile ? '14px 22px' : '17px 30px', fontSize: isMobile ? 12 : 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                create your free account →
              </button>
            ) : (
              <button onClick={onSignup} className="pl-mono pl-caps" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                or start free account →
              </button>
            )}
            <button onClick={onDemo} className="pl-mono pl-caps" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <PlayGlyph /> or run the live demo
            </button>
          </div>
          <div className="pl-mono" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 6, columnGap: 18, fontSize: 11, color: 'var(--fg-3)', maxWidth: isMobile ? '100%' : 480 }}>
            <span className="pl-caps pl-acid">replaces</span>
            <span style={{ color: 'var(--fg-2)' }}>Excel + PowerPoint + Dropbox + Adobe InDesign</span>
            <span className="pl-caps pl-acid">built for</span>
            <span style={{ color: 'var(--fg-2)' }}>Fashion, home, accessories — independent labels to established houses</span>
            <span className="pl-caps pl-acid">price</span>
            <span style={{ color: 'var(--fg-2)' }}>
              Free during private beta ·{' '}
              <a href="/pricing" style={{ color: 'var(--accent)', textDecoration: 'none' }}>see pricing →</a>
            </span>
            <span className="pl-caps pl-acid">demo</span>
            <span style={{ color: 'var(--fg-2)' }}>No signup, no email, fully sandboxed</span>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <KaisaHero onDemo={onDemo} onSignup={onSignup} onTryShop={onTryShop} />
        </div>
      </div>
      <div style={{ borderTop: '1px solid var(--rule)', padding: '16px 0', overflow: 'hidden', background: 'var(--bg-2)' }}>
        <div className="pl-marquee-track pl-mono pl-caps" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          {Array(2)
            .fill(null)
            .map((_, k) => (
              <span key={k} style={{ display: 'inline-flex', gap: 32 }}>
                <span style={{ color: 'var(--fg-4)' }}>(your logo here)</span>
                {['Atelier Nord', 'Maja Linen', 'Studio Argile', 'Nordbrenn', 'Soft Goods Co', 'Halland Press'].map((n) => (
                  <span key={n + k} style={{ color: 'var(--fg-3)' }}>{n}</span>
                ))}
                <span style={{ color: 'var(--fg-4)' }}>· demo logos · replace with real ones</span>
              </span>
            ))}
        </div>
      </div>
    </section>
  )
}

function ReplacesSection() {
  const isMobile = useIsMobile()
  const rows = [
    { tool: 'Microsoft Excel', use: 'Product list, prices, SKUs', pain: 'Cannot hold images. Tabs everywhere. Breaks on the way to PowerPoint.' },
    { tool: 'PowerPoint / Keynote', use: 'Visual layout, the actual deck', pain: 'Manual paste. Manual resize. Manual color match. Hours per page.' },
    { tool: 'Dropbox / Drive', use: 'Product photography & logos', pain: 'Naming chaos. No tagging. No relationship to the spreadsheet.' },
    { tool: 'Adobe InDesign', use: 'When you want it nice', pain: '$240/year per seat. Steep learning curve. Single-source-of-truth: ❌.' },
  ]
  return (
    <section style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 01 / the stack you actually have today</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.05fr 1.4fr', gap: isMobile ? 32 : 80, alignItems: 'start' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 34 : 64, margin: '0 0 18px', lineHeight: isMobile ? 1.08 : undefined }}>
              Four tools.
              <br />
              One workflow.
              <br />
              None of them <span className="pl-acid">made for this.</span>
            </h2>
            <p style={{ fontSize: isMobile ? 15 : 16, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 460 }}>
              A new product drop means re-pasting prices from Excel into PowerPoint, dragging photos out of Dropbox folders named{' '}
              <span className="pl-mono">FINAL_v3_REAL</span>, and praying the line spacing stays consistent across 30 pages. Then
              you do it again next season.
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
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>All four, one workflow</div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg)', lineHeight: 1.5, gridColumn: isMobile ? '2' : 'auto', marginTop: isMobile ? 6 : 0 }}>Edit the data. The catalog updates. Share a link. Done.</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function HowSection() {
  const isMobile = useIsMobile()
  const steps = [
    { n: '01', t: 'Drop a CSV', d: 'Or build the database in-app. Image columns are first-class — drag a photo in, every layout uses it.', dur: '~30 seconds' },
    { n: '02', t: 'Pick a layout', d: 'Four templates: Cards, Editorial, Grid, Table. Each tuned by a designer. Apply your brand colors and typefaces — every page updates.', dur: '~10 seconds' },
    { n: '03', t: 'Send a smart link', d: 'PDF if you need it. A smart link if you want recipients to always see the latest — update a price, the link updates.', dur: 'Instant' },
  ]
  return (
    <section id="how" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 02 / how it works</span>
        </div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 56, margin: isMobile ? '0 0 32px' : '0 0 52px', maxWidth: 800, lineHeight: isMobile ? 1.1 : undefined }}>
          From a row to a finished catalog
          <br />
          in three actions.
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {steps.map((s) => (
            <div key={s.n} style={{ background: 'var(--bg)', padding: isMobile ? '28px 24px' : '36px 32px' }}>
              <div className="pl-mono pl-caps pl-acid" style={{ fontSize: 11, fontWeight: 600, marginBottom: 24 }}>{s.n} ·</div>
              <div className="pl-display" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.025em', marginBottom: 12 }}>{s.t}</div>
              <div style={{ fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.55, marginBottom: 20 }}>{s.d}</div>
              <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-4)', borderTop: '1px solid var(--rule)', paddingTop: 14 }}>
                elapsed: <span style={{ color: 'var(--accent)' }}>{s.dur}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function SeeItLiveSection({ onDemo }) {
  const isMobile = useIsMobile()
  return (
    <section id="live" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 03 / see it live</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.15fr', gap: isMobile ? 28 : 64, alignItems: 'center' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 52, margin: '0 0 18px', lineHeight: isMobile ? 1.1 : undefined }}>
              Not a mockup.
              <br />
              The <span className="pl-acid">real editor.</span>
            </h2>
            <p style={{ fontSize: isMobile ? 15 : 16, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 420, marginBottom: 22 }}>
              Kaisa builds the first draft — you take it from there. Edit any price, switch the layout preset, and watch the page
              redraw instantly. This is the actual tool, sandboxed. No signup, nothing saved.
            </p>
            <button onClick={onDemo} className="pl-mono pl-caps pl-cta-line" style={{ padding: '14px 22px', fontSize: 12 }}>
              open the full demo →
            </button>
          </div>
          <LiveMiniDemo onDemo={onDemo} />
        </div>
      </div>
    </section>
  )
}

function FeaturesSection() {
  const isMobile = useIsMobile()
  const cols = isMobile ? 2 : 4
  const features = [
    // Ligger först med avsikt: det är den enda posten som tar bort ARBETE
    // innan du börjar, och den som avgör om en icke-Excel-människa ens provar.
    { t: 'Paste your shop URL', d: 'Products, prices and images — plus your fonts, colours and logo. Straight from Shopify, WooCommerce or most shops. No CSV, no account to try.' },
    { t: 'Image library, properly', d: 'Tag photos by product, by category, by mood. The catalog finds the right shot.' },
    { t: 'Master elements', d: 'Logos, page numbers, footers — defined once, present on every page.' },
    { t: 'Brand kits', d: 'Save your fonts and colors as a kit. Apply to any catalog with one click.' },
    { t: 'Smart links', d: 'Send a URL. Recipients always see the latest version. Edits propagate live.' },
    { t: 'Multi-language', d: 'Run a Swedish, English, and French version of the same catalog from one source.' },
    { t: 'Export anywhere', d: 'High-res PDF, web link, or hand-off to print. Vector text, embedded fonts.' },
    { t: 'Drag-to-rearrange pages', d: 'Page rail with thumbnails. Reorder, duplicate, add cover variants in seconds.' },
    { t: 'Live preview', d: 'No "publish" step. Edit a price; the page redraws. Confidence by feedback.' },
    { t: 'Kaisa, on hand', d: 'Say it in plain words — she restyles pages, fills the gaps in your data and shows you what she changed.' },
    { t: 'Column doctor', d: 'Messy headers read, typed and cleaned up before they ever reach a page. You approve every call.' },
    { t: 'Wholesale linesheets', d: 'The same products as a trade sheet — order quantities, wholesale prices, no re-layout.' },
  ]
  return (
    <section id="features" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 04 / what's inside</span>
        </div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 56, margin: isMobile ? '0 0 32px' : '0 0 52px', maxWidth: 800, lineHeight: isMobile ? 1.1 : undefined }}>
          More than a template tool.
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {features.map((f, i) => (
            <div key={f.t} style={{ background: 'var(--bg)', padding: isMobile ? '22px 18px' : '28px 24px', minHeight: isMobile ? 'auto' : 180, display: 'flex', flexDirection: 'column' }}>
              <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 14 }}>{String(i + 1).padStart(2, '0')}</div>
              <div className="pl-display" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}>{f.t}</div>
              <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, fontWeight: 300 }}>{f.d}</div>
            </div>
          ))}
          {/* Rutnätet ritas av 1px glapp mot en linjefärgad botten, så en
              ofylld sista rad blir ett grått block. Fyll ut den — då tål
              gridet vilket antal poster som helst. */}
          {Array.from({ length: (cols - (features.length % cols)) % cols }, (_, i) => (
            <div key={`fill-${i}`} aria-hidden style={{ background: 'var(--bg)', minHeight: isMobile ? 0 : 180 }} />
          ))}
        </div>
      </div>
    </section>
  )
}

function CtaSection({ onDemo, onSignup }) {
  const isMobile = useIsMobile()
  return (
    <section style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg)', position: 'relative', overflow: 'hidden' }}>
      <div className="pl-gridbg" style={{ position: 'absolute', inset: 0, opacity: 0.6 }} />
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '64px 20px' : '110px 48px', position: 'relative', textAlign: 'center' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 18 }}>§ 05 / get started</div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 44 : 96, margin: '0 0 26px', lineHeight: isMobile ? 1.05 : undefined }}>
          Ready to ship
          <br />
          your <span className="pl-acid">next drop?</span>
        </h2>
        <p style={{ fontSize: isMobile ? 15 : 17, color: 'var(--fg-2)', maxWidth: 540, margin: '0 auto 38px', lineHeight: 1.55, fontWeight: 300 }}>
          Free during private beta. No credit card. Run the live demo first — no signup, no email.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10 }}>
          <button onClick={onDemo} className="pl-mono pl-caps pl-cta-acid" style={{ padding: '16px 26px', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <PlayGlyph /> open the live demo
          </button>
          <button onClick={onSignup} className="pl-mono pl-caps pl-cta-line" style={{ padding: '16px 26px', fontSize: 12 }}>
            ↵ start free account
          </button>
        </div>
      </div>
    </section>
  )
}

function ContactSection({ contactRef }) {
  const isMobile = useIsMobile()
  const [contactEmail, setContactEmail] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [contactSent, setContactSent] = useState(false)
  const [contactSending, setContactSending] = useState(false)

  return (
    <section ref={contactRef} id="contact" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 06 / get in touch</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? 28 : 80, alignItems: 'start' }}>
          <div>
            <h2 className="pl-display" style={{ fontSize: isMobile ? 28 : 48, margin: '0 0 18px', lineHeight: isMobile ? 1.1 : undefined }}>
              Questions,
              <br />
              feedback, <span className="pl-acid">partnerships.</span>
            </h2>
            <p style={{ fontSize: 15, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: isMobile ? '100%' : 420 }}>
              We read everything. Tell us what you're building and what's missing — the roadmap is shaped by brands using it.
            </p>
          </div>
          {contactSent ? (
            <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule)', padding: '32px 28px' }}>
              <div className="pl-display" style={{ fontSize: 22, marginBottom: 8 }}>Message sent.</div>
              <p style={{ fontSize: 13, color: 'var(--fg-2)' }}>
                We'll respond at <span className="pl-acid">{contactEmail}</span> shortly.
              </p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!contactEmail || !contactMessage) return
                setContactSending(true)
                try {
                  const subject = encodeURIComponent(`Produlog Contact: ${contactEmail}`)
                  const body = encodeURIComponent(`From: ${contactEmail}\n\n${contactMessage}`)
                  window.location.href = `mailto:hello@getprodulog.com?subject=${subject}&body=${body}`
                  try {
                    const { supabase } = await import('../../lib/supabase')
                    await supabase.from('contact_messages').insert({ email: contactEmail, message: contactMessage })
                  } catch {}
                  setContactSent(true)
                } catch {
                  setContactSent(true)
                }
                setContactSending(false)
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="email"
                className="pl-input pl-mono"
                style={{ padding: '12px 14px', fontSize: 12 }}
              />
              <textarea
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="your message…"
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
                {contactSending ? 'sending…' : 'send message →'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

function Footer({ onContact }) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  return (
    <footer style={{ background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '32px 20px 24px' : '40px 48px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Logo height={20} style={{ color: 'var(--fg)' }} />
          </div>
          <div className="pl-mono pl-caps" style={{ display: 'flex', gap: 24, fontSize: 10, color: 'var(--fg-3)' }}>
            <button onClick={() => navigate('/pricing')}>pricing</button>
            <button onClick={onContact}>contact</button>
            <button onClick={() => navigate('/privacy-policy')}>privacy</button>
            <button onClick={() => navigate('/tos')}>terms</button>
          </div>
        </div>
        <div className="pl-mono" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-4)' }}>
          <span>Produlog · Stockholm · © {new Date().getFullYear()}</span>
          <span>status all-good</span>
        </div>
      </div>
    </footer>
  )
}

// Shared link styling for the two legal documents. They open in a NEW TAB on
// purpose: this modal holds a half-typed email and password, and navigating
// away in-place would throw that away — which is how a consent link ends up
// being something people click past instead of read.
function LegalLinks() {
  const style = { color: 'var(--accent)', textDecoration: 'underline' }
  return (
    <>
      <a href="/tos" target="_blank" rel="noopener noreferrer" style={style}>terms of service</a>
      {' and '}
      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={style}>privacy policy</a>
    </>
  )
}

function LoginModal({ onClose, onGoogleLogin, onSubmit, onForgotPassword, error, initialSignUp = false }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(initialSignUp)
  const [resetSent, setResetSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // Explicit, affirmative acceptance before an account exists. Required in
  // sign-up mode only — a returning user accepted at sign-up and should not be
  // asked again to log in.
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [consentError, setConsentError] = useState('')
  const consentBlocked = isSignUp && !acceptedTerms

  // "Continue with google" sits OUTSIDE the form and creates an account just as
  // readily as the email path does, so it has to honour the same gate — a
  // checkbox that only guards the email button would be decoration.
  async function handleGoogle() {
    if (consentBlocked) {
      setConsentError('Please accept the terms and privacy policy to create an account.')
      return
    }
    setConsentError('')
    await onGoogleLogin()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          // Guard against double/triple clicks firing multiple signUp calls
          // while the request is in flight (the request can take seconds).
          if (submitting) return
          setSubmitting(true)
          try {
            await onSubmit({ email, password, isSignUp })
          } finally {
            setSubmitting(false)
          }
        }}
        style={{ position: 'relative', background: 'var(--bg-2)', border: '1px solid var(--rule-2)', width: '100%', maxWidth: 400, margin: '0 16px', padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <button type="button" onClick={onClose} className="pl-iconbtn" style={{ position: 'absolute', top: 12, right: 12 }} aria-label="Close">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>

        <div style={{ marginBottom: 6 }}>
          <div className="pl-mono pl-caps pl-acid" style={{ fontSize: 10, marginBottom: 10 }}>/ {isSignUp ? 'create account' : 'log in'}</div>
          <div className="pl-display" style={{ fontSize: 26 }}>{isSignUp ? 'Start free.' : 'Welcome back.'}</div>
          <p style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 6 }}>
            {isSignUp ? 'Free during private beta. No credit card.' : 'Sign in to your workspace.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="pl-mono pl-caps"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, border: '1px solid var(--rule-2)', padding: '12px 14px', fontSize: 11, color: 'var(--fg)', opacity: submitting ? 0.5 : 1, cursor: submitting ? 'default' : 'pointer' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          continue with google
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--rule)' }} />
          <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>or</span>
          <div style={{ flex: 1, height: 1, background: 'var(--rule)' }} />
        </div>

        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email"
          className="pl-input pl-mono"
          style={{ padding: '11px 12px', fontSize: 12 }}
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="password"
          className="pl-input pl-mono"
          style={{ padding: '11px 12px', fontSize: 12 }}
        />

        {error && (
          <p className="pl-mono" style={{ fontSize: 11, color: 'var(--bad)', border: '1px solid var(--bad)', padding: '8px 10px', background: 'rgba(239,68,68,0.06)' }}>
            {error}
          </p>
        )}
        {resetSent && (
          <p className="pl-mono" style={{ fontSize: 11, color: 'var(--good)', border: '1px solid var(--good)', padding: '8px 10px', background: 'rgba(74,222,128,0.06)' }}>
            Password reset email sent.
          </p>
        )}
        {!isSignUp && (
          <button
            type="button"
            onClick={async () => {
              if (!email) return
              await onForgotPassword(email)
              setResetSent(true)
            }}
            className="pl-mono pl-caps"
            style={{ fontSize: 9, color: 'var(--fg-4)', textAlign: 'left' }}
          >
            forgot password?
          </button>
        )}

        {isSignUp ? (
          <>
            <label
              htmlFor="accept-terms"
              style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 12, lineHeight: 1.5, color: 'var(--fg-2)', cursor: 'pointer' }}
            >
              <input
                id="accept-terms"
                name="acceptTerms"
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(e) => { setAcceptedTerms(e.target.checked); if (e.target.checked) setConsentError('') }}
                style={{ marginTop: 2, flexShrink: 0, accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
              />
              <span>I have read and agree to the <LegalLinks />.</span>
            </label>
            {consentError && (
              <p className="pl-mono" style={{ fontSize: 11, color: 'var(--bad)', margin: 0 }} role="alert">
                {consentError}
              </p>
            )}
          </>
        ) : (
          // Login mode asks for nothing, but the OAuth button above can still
          // mint a brand-new account for someone who has never signed up, so
          // the documents stay one click away rather than only in the footer.
          <p style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--fg-2)', margin: 0 }}>
            By continuing you agree to our <LegalLinks />.
          </p>
        )}

        <button type="submit" disabled={submitting} className="pl-mono pl-caps pl-cta-acid" style={{ padding: '12px 16px', fontSize: 12, fontWeight: 600, opacity: submitting ? 0.6 : 1, cursor: submitting ? 'default' : 'pointer' }}>
          {submitting ? (isSignUp ? 'creating…' : 'signing in…') : (isSignUp ? 'create account →' : 'sign in →')}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp)
            setResetSent(false)
            setConsentError('')
          }}
          className="pl-mono pl-caps"
          style={{ fontSize: 9, color: 'var(--fg-3)' }}
        >
          {isSignUp ? 'already have an account? sign in' : "don't have an account? create one"}
        </button>
      </form>
    </div>
  )
}

export default function LandingPage({ onGoogleLogin, onSubmit, onForgotPassword, error }) {
  const navigate = useNavigate()
  // 🔑 REGISTRERINGSAVSIKTEN ÖVERLEVER HOPPET HIT (kort `demo-save-loses-the-work`).
  // "Registrera dig för att spara" i demot navigerade till `/` och slutade där:
  // landningssidan öppnade utan formulär, och gästen fick leta rätt på "start
  // free" själv — mitt i det enda ögonblick hon faktiskt ville skapa kontot.
  // Samma defekt som DemoBanner-knappen redan fått fixad en gång; modalens egen
  // knapp bar den kvar.
  const wantsSignup = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('signup') === '1'
  const [showLogin, setShowLogin] = useState(wantsSignup)
  const [signUpMode, setSignUpMode] = useState(wantsSignup)
  const contactRef = useRef(null)

  const goDemo = () => navigate('/demo')
  // Butiks-adressen förtjänar sin egen landning: gäst-onboardingen, där
  // URL-fältet väntar. /demo öppnar editorn med exempeldata i stället.
  const goTryShop = () => navigate('/demo/onboarding')
  // Hjältens fält: adressen bärs med som `feed`, exakt som /demo-dörren gör.
  // `DemoPage` känner igen direktlänken och sätter upp sandlådan själv.
  const goShopUrl = (url) => navigate(`/demo/onboarding?feed=${encodeURIComponent(url)}`)
  const openSignup = () => { setSignUpMode(true); setShowLogin(true) }
  const openLogin = () => { setSignUpMode(false); setShowLogin(true) }
  const scrollToContact = () => contactRef.current?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="pl-root" style={{ minHeight: '100vh', overflowX: 'hidden', maxWidth: '100vw' }}>
      <StatusBar />
      <Nav onDemo={goDemo} onLogin={openLogin} onSignup={openSignup} onContact={scrollToContact} />
      <Hero onDemo={goDemo} onSignup={openSignup} onTryShop={goTryShop} onShopUrl={goShopUrl} />
      <ReplacesSection />
      <HowSection />
      <SeeItLiveSection onDemo={goDemo} />
      <FeaturesSection />
      <CtaSection onDemo={goDemo} onSignup={openSignup} />
      <ContactSection contactRef={contactRef} />
      <Footer onContact={scrollToContact} />

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onGoogleLogin={onGoogleLogin}
          onSubmit={onSubmit}
          onForgotPassword={onForgotPassword}
          error={error}
          initialSignUp={signUpMode}
        />
      )}
    </div>
  )
}
