import { useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import Logo from '../common/Logo'
import KaisaHero from './KaisaHero'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { ReplacesSection, HowSection, SeeItLiveSection, FeaturesSection, ContactSection, Footer } from './landingSections'

/* =========================================================================
   Funktioner (/features) och Kontakt (/contact) — kort
   `landing-one-purpose-three-sections`, 2026-11-17.

   Startsidan har ett syfte: få en varumärkesägare att klistra in sin
   butiksadress. Allt annat som stod där (verktygsjämförelsen, tre steg,
   mini-editorn, funktionslistan, Kaisa-chatten, kontaktformuläret) flyttade
   hit oförändrat. Inget raderades; allt nås från sidfoten med ett klick.
   ========================================================================= */

function useCopy() {
  return landingCopy(useLang())
}

// Sidorna öppnas från sidfoten längst ner på startsidan; utan det här
// landar man längst ner på den nya sidan också. Med #ankare (gamla
// /#how-länkar) scrollas till sektionen i stället.
function useScrollOnEnter() {
  const { hash } = useLocation()
  useEffect(() => {
    const el = hash && document.getElementById(hash.slice(1))
    if (el) el.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash])
}

function SubNav() {
  const isMobile = useIsMobile()
  const c = useCopy().subpage
  return (
    <div className="pl-landing-nav" style={{ position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '12px 16px' : '14px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link to="/" aria-label="Produlog" style={{ display: 'flex', alignItems: 'center' }}>
          <Logo height={isMobile ? 32 : 40} style={{ color: 'var(--fg)' }} />
        </Link>
        <Link data-subpage-try to="/" style={{ fontSize: 14, color: 'var(--accent)', padding: '12px 8px', textDecoration: 'none' }}>{c.tryShop}</Link>
      </div>
    </div>
  )
}

function PageTitle({ title, sub }) {
  const isMobile = useIsMobile()
  return (
    <section style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '40px 20px 32px' : '72px 48px 56px' }}>
        <h1 className="pl-display" style={{ fontSize: isMobile ? 36 : 64, margin: '0 0 14px', lineHeight: 1.05 }}>{title}</h1>
        {sub && <p style={{ fontSize: isMobile ? 15 : 18, color: 'var(--fg-2)', margin: 0, maxWidth: 620, lineHeight: 1.5, fontWeight: 300 }}>{sub}</p>}
      </div>
    </section>
  )
}

export function FeaturesPage() {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const c = useCopy().subpage
  useScrollOnEnter()
  const goDemo = () => navigate('/demo')
  return (
    <div className="pl-root" style={{ minHeight: '100vh', overflowX: 'hidden', maxWidth: '100vw' }}>
      <SubNav />
      <PageTitle title={c.featuresTitle} sub={c.featuresSub} />
      <ReplacesSection />
      <HowSection />
      <SeeItLiveSection onDemo={goDemo} />
      <FeaturesSection />
      <section id="kaisa" style={{ borderBottom: '1px solid var(--rule)' }}>
        <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
          <KaisaHero onDemo={goDemo} onSignup={() => navigate('/?signup=1')} onTryShop={() => navigate('/demo/onboarding')} />
        </div>
      </section>
      <Footer />
    </div>
  )
}

export function ContactPage() {
  const c = useCopy().subpage
  useScrollOnEnter()
  return (
    <div className="pl-root" style={{ minHeight: '100vh', overflowX: 'hidden', maxWidth: '100vw', display: 'flex', flexDirection: 'column' }}>
      <SubNav />
      <h1 className="pl-sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{c.contactTitle}</h1>
      <div style={{ flex: 1 }}>
        <ContactSection />
      </div>
      <Footer />
    </div>
  )
}
