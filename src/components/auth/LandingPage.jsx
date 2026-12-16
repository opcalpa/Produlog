import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import Logo from '../common/Logo'
import HeroCatalog from './HeroCatalog'
import ExampleCatalogs from './ExampleCatalogs'
import CatalogShowcase from './CatalogShowcase'
import CustomRow from './CustomRow'
import { Footer } from './landingSections'
import useIsMobile from '../../hooks/useIsMobile'
// Samma normalisering som /demo-dörren använder (DemoBrandPicker) — "tekla.com",
// "www.tekla.com" och "https://tekla.com/" ska alla bli samma adress, och det
// finns ingen anledning att ha två sanningar om vad en butiks-URL är.
import { urlFromText } from '../../lib/classifyDrop'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { SELECT_ALL_ON_FOCUS } from '../../lib/selectOnFocus'

// Varje sektion läser sitt språk själv (samma `useLang()` som editorn och
// Kaisa), så ingen prop behöver trådas genom sidan. Se landingCopy.js.
function useCopy() {
  return landingCopy(useLang())
}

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

function Nav({ onDemo, onLogin }) {
  const isMobile = useIsMobile()
  const c = useCopy().nav
  // Toppen är loggan och Logga in, inget mer (kort `landing-says-what-it-is`,
  // 2026-11-16). Demo, Så funkar det, Funktioner och Kontakt bor i sidfoten;
  // "Kom igång" nås via Logga in-rutan ("inget konto? skapa ett"). Mätt före:
  // sex menyval i toppen tävlade med hjältens fält.
  return (
    <div className="pl-landing-nav" style={{ position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '12px 16px' : '14px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <button onClick={onDemo} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Logo height={isMobile ? 32 : 40} style={{ color: 'var(--fg)' }} />
          <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginLeft: 4, padding: '3px 6px', border: '1px solid var(--rule)' }}>beta</span>
        </button>
        <button data-landing-login onClick={onLogin} style={{ fontSize: 14, color: 'var(--fg-2)', padding: '12px 8px' }}>{c.login}</button>
      </div>
    </div>
  )
}

// Butiksfältet: samma fält i hjälten och i avslutet (kort
// `landing-one-purpose-three-sections`), så det finns EN sanning om vad en
// adress är och vart den leder. `id` skiljer de två åt (etiketten pekar dit,
// e2e hittar dem via data-hero-shop-url="<id>").
function ShopUrlForm({ id, onShopUrl, ariaLabel }) {
  const isMobile = useIsMobile()
  const c = useCopy().hero
  const [shopUrl, setShopUrl] = useState('')
  const parsedShopUrl = urlFromText(shopUrl)
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: isMobile ? '100%' : 520 }}>
      <input
        {...SELECT_ALL_ON_FOCUS}
        id={id}
        data-hero-shop-url={id}
        aria-label={ariaLabel}
        value={shopUrl}
        onChange={(e) => setShopUrl(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && parsedShopUrl) onShopUrl?.(parsedShopUrl) }}
        placeholder={c.urlPlaceholder}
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
        data-hero-shop-go={id}
        onClick={() => { if (parsedShopUrl) onShopUrl?.(parsedShopUrl) }}
        disabled={!parsedShopUrl}
        className="pl-cta-acid"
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
          fontSize: isMobile ? 15 : 16, fontWeight: 600,
          background: 'var(--accent)', color: 'var(--bg)', border: 0,
          cursor: parsedShopUrl ? 'pointer' : 'default', opacity: parsedShopUrl ? 1 : 0.45,
        }}
      >
        {c.go}
      </button>
    </div>
  )
}

function Hero({ onDemo, onSignup, onShopUrl }) {
  const isMobile = useIsMobile()
  const lang = useLang()
  const c = landingCopy(lang).hero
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
    <section style={{ borderBottom: '1px solid var(--rule)', position: 'relative' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '32px 20px 40px' : '64px 48px 56px', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.05fr', gap: isMobile ? 32 : 56, alignItems: 'center', minHeight: isMobile ? 'auto' : 'calc(100vh - 100px)' }}>
        <div>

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
          <h1 className="pl-display" style={{ fontSize: isMobile ? 40 : 62, margin: isMobile ? '0 0 16px' : '0 0 24px', lineHeight: 1.04 }}>
            {fromOwner ? (
              <>
                {c.ownerTitle(ownerLabel)}
                <br />
                <span className="pl-acid">{c.ownerAcid}</span>
              </>
            ) : fromShare ? (
              <>
                {c.shareTitle}
                <br />
                <span className="pl-acid">{c.shareAcid}</span>
              </>
            ) : (
              <>
                {c.title}
                <br />
                <span className="pl-acid">{c.acid}</span>
              </>
            )}
          </h1>
          {/* Ett stycke under rubriken, inte två (granskning 2026-10-31). Det
              strukna ("Produlog is the product database, image library, and
              catalog designer fused into one tool…") beskrev mekanismen och
              oss; det här säger vad som HÄNDER. Fältet hamnar en skärmrad
              högre, med luft under sig i stället för vid veckets kant. */}
          <p style={{ fontSize: isMobile ? 16 : 19, lineHeight: 1.5, color: 'var(--fg)', maxWidth: isMobile ? '100%' : 520, margin: isMobile ? '0 0 24px' : '0 0 32px', fontWeight: 400 }}>
            {fromOwner ? c.leadOwner : fromShare ? c.leadShare : c.lead}<span style={{ color: 'var(--fg-3)', fontWeight: 300 }}>{c.leadSub}</span>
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
              <label htmlFor="hero-shop-url" style={{ display: 'block', fontSize: 14, color: 'var(--fg-2)', marginBottom: 8 }}>{c.urlLabel}</label>
              <ShopUrlForm id="hero-shop-url" onShopUrl={onShopUrl} />
              <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 8 }}>
                {c.urlNote}
              </div>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: isMobile ? 28 : 36 }}>
            {fromOwner ? (
              <button onClick={onSignup} className="pl-mono pl-caps pl-cta-acid" style={{ padding: isMobile ? '14px 22px' : '17px 30px', fontSize: isMobile ? 12 : 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                {c.createAccount}
              </button>
            ) : null}
            <button data-hero-example onClick={onDemo} style={{ padding: '10px 0', fontSize: 14, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {c.orDemo}
            </button>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          {/* Resultatet, inte mekanismen: en riktig katalog som byter mellan
              varianter av sig själv. Kaisa-panelen som stod här flyttar till
              sidan Funktioner (kort `landing-one-purpose-three-sections`). */}
          <HeroCatalog />
        </div>
      </div>
    </section>
  )
}


// Avslutet: fältet en gång till och en rad om priset (kort
// `landing-one-purpose-three-sections`). Ersätter "Redo att släppa din nästa
// kollektion?" med två knappar (demo, konto) som ledde åt två andra håll än
// sidans enda handling.
function EndCta({ onShopUrl }) {
  const isMobile = useIsMobile()
  const c = useCopy().endcta
  return (
    <section data-landing-endcta style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px 56px' : '88px 48px 96px', display: 'flex', flexDirection: 'column', alignItems: isMobile ? 'stretch' : 'center', textAlign: isMobile ? 'left' : 'center' }}>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 48, margin: '0 0 24px', lineHeight: 1.1 }}>{c.title}</h2>
        <div style={{ width: '100%', maxWidth: 520 }}>
          <ShopUrlForm id="end-shop-url" onShopUrl={onShopUrl} ariaLabel={c.fieldLabel} />
        </div>
        <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 10 }}>{c.note}</div>
      </div>
    </section>
  )
}

// Shared link styling for the two legal documents. They open in a NEW TAB on
// purpose: this modal holds a half-typed email and password, and navigating
// away in-place would throw that away — which is how a consent link ends up
// being something people click past instead of read.
function LegalLinks() {
  const c = useCopy().auth
  const style = { color: 'var(--accent)', textDecoration: 'underline' }
  return (
    <>
      <a href="/tos" target="_blank" rel="noopener noreferrer" style={style}>{c.terms}</a>
      {c.and}
      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={style}>{c.privacy}</a>
    </>
  )
}

function LoginModal({ onClose, onGoogleLogin, onSubmit, onForgotPassword, error, initialSignUp = false }) {
  const c = useCopy().auth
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
      setConsentError(c.consentError)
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
        <button type="button" onClick={onClose} className="pl-iconbtn" style={{ position: 'absolute', top: 12, right: 12 }} aria-label={c.close}>
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>

        <div style={{ marginBottom: 6 }}>
          <div className="pl-mono pl-caps pl-acid" style={{ fontSize: 10, marginBottom: 10 }}>/ {isSignUp ? c.kickerSignup : c.kickerLogin}</div>
          <div className="pl-display" style={{ fontSize: 26 }}>{isSignUp ? c.titleSignup : c.titleLogin}</div>
          <p style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 6 }}>
            {isSignUp ? c.subSignup : c.subLogin}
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
          {c.google}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--rule)' }} />
          <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{c.or}</span>
          <div style={{ flex: 1, height: 1, background: 'var(--rule)' }} />
        </div>

        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={c.email}
          className="pl-input pl-mono"
          style={{ padding: '11px 12px', fontSize: 12 }}
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={c.password}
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
            {c.resetSent}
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
            {c.forgot}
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
              <span>{c.agreePre}<LegalLinks />.</span>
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
            {c.continuePre}<LegalLinks />.
          </p>
        )}

        <button type="submit" disabled={submitting} className="pl-mono pl-caps pl-cta-acid" style={{ padding: '12px 16px', fontSize: 12, fontWeight: 600, opacity: submitting ? 0.6 : 1, cursor: submitting ? 'default' : 'pointer' }}>
          {submitting ? (isSignUp ? c.creating : c.signingIn) : (isSignUp ? c.create : c.signIn)}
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
          {isSignUp ? c.toLogin : c.toSignup}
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
  // Gamla ankare (/#how, /#features, /#contact) pekar på sektioner som
  // flyttat till Funktioner och Kontakt. Skickas vidare dit, så en sparad
  // eller delad länk inte landar på fel ställe.
  const { hash } = useLocation()
  useEffect(() => {
    const moved = { '#how': '/features#how', '#features': '/features#features', '#live': '/features#live', '#contact': '/contact' }
    if (moved[hash]) navigate(moved[hash], { replace: true })
  }, [hash, navigate])

  const goDemo = () => navigate('/demo')
  // Hjältens fält: adressen bärs med som `feed`, exakt som /demo-dörren gör.
  // `DemoPage` känner igen direktlänken och sätter upp sandlådan själv.
  const goShopUrl = (url) => navigate(`/demo/onboarding?feed=${encodeURIComponent(url)}`)
  const openSignup = () => { setSignUpMode(true); setShowLogin(true) }
  const openLogin = () => { setSignUpMode(false); setShowLogin(true) }

  return (
    // overflowX 'clip', inte 'hidden': hidden gör roten till en egen
    // scrollbehållare, och då sitter katalogen i CatalogShowcase aldrig fast
    // (position: sticky följer närmaste scrollbehållare). 2026-12-16.
    <div className="pl-root" style={{ minHeight: '100vh', overflowX: 'clip', maxWidth: '100vw' }}>
      <Nav onDemo={goDemo} onLogin={openLogin} />
      <Hero onDemo={goDemo} onSignup={openSignup} onShopUrl={goShopUrl} />
      <CatalogShowcase />
      <ExampleCatalogs />
      <CustomRow />
      <EndCta onShopUrl={goShopUrl} />
      <Footer />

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
