import { useState } from 'react';
import { BRAND_INDEX } from '../../data/demoSeeds';
import { urlFromText } from '../../lib/classifyDrop';
import { useLang } from '../../i18n/useI18n';

// Väljarens text på besökarens språk (samma väg B som landingCopy.js,
// 2026-11-04): /demo var hårdkodad engelska under en svensk cookie-banner.
// Varumärkenas egna beskrivningar (BRAND_INDEX.blurb) är innehåll och står kvar.
const COPY = {
  en: {
    eyebrow: '§ Demo · your shop, or a sample',
    titleA: 'See it with ', titleB: 'your catalog',
    lead: 'Paste your shop or product feed address and we build a catalog from your own products, with cover and chapters. We only read your shop, nothing in it changes.',
    label: 'Try it with your webshop address',
    placeholder: 'yourbrand.com',
    go: 'Build my catalog →',
    or: 'Or with these demo brands',
    products: (n) => `${n} products`,
    open: (name) => `Open ${name} →`,
  },
  sv: {
    eyebrow: '§ Demo · din butik, eller ett exempel',
    titleA: 'Se det med ', titleB: 'din katalog',
    lead: 'Klistra in adressen till din butik eller produktfeed så bygger vi en katalog av dina egna produkter, med omslag och kapitel. Vi läser bara din butik, ingenting i den ändras.',
    label: 'Prova med adressen till din webbutik',
    placeholder: 'dittvarumarke.se',
    go: 'Bygg min katalog →',
    or: 'Eller med de här demovarumärkena',
    products: (n) => `${n} produkter`,
    open: (name) => `Öppna ${name} →`,
  },
};

// Brand picker — the /demo entry (decision A.4). Pick a sample brand, then the
// demo loads that brand's seed (enterGuestMode) and drops into the editor.
//
// 🔑 DEN EGNA BUTIKEN LIGGER FÖRST (Calle 2026-09-01).
//
// Landningssidan leder redan med "Paste your shop URL" — men den som klickade
// "Try demo" möttes av tre främmande varumärken och inget annat. Vägen till sin
// EGEN butik gick då genom att först utforska Majas linne och därinne hitta
// "Importera från adress" i verktyget. Det är fel ordning: bevis på någon
// annans sortiment är svalare än bevis på ditt eget, och besökaren har inget
// sätt att veta att det senare ens är möjligt.
//
// Fältet öppnar ingen ny väg — det skickar vidare till /demo/onboarding?feed=…,
// samma dörr direktlänken redan använder (OnboardingWizard läser `feed` ur
// query och hämtar själv). Provsmakningen med ett exempelvarumärke finns kvar
// under, som det den är: ett alternativ, inte enda ingången.
export default function DemoBrandPicker({ onPick, onUrl }) {
  const c = COPY[useLang()] || COPY.en;
  const [url, setUrl] = useState('');
  const parsed = urlFromText(url);
  const go = () => { if (parsed) onUrl?.(parsed); };

  return (
    <div className="pl-root" style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column' }}>
      <div className="pl-gridbg" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
        <div style={{ width: '100%', maxWidth: 920 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>{c.eyebrow}</div>
          <h1 className="pl-display" style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 12px' }}>
            {c.titleA}<span className="pl-acid">{c.titleB}</span>.
          </h1>
          <p style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: 560, margin: '0 0 26px' }}>
            {c.lead}
          </p>

          {/* Den egna butiken: ETT fält, ingen inloggning, samma dörr som
              direktlänken /demo/onboarding?feed=… redan öppnar. */}
          <div style={{ marginBottom: 34 }}>
            <label htmlFor="demo-shop-url" className="pl-mono pl-caps" style={{ display: 'block', fontSize: 10, color: 'var(--fg-3)', marginBottom: 8 }}>
              {c.label}
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="demo-shop-url"
                data-demo-shop-url
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
                placeholder={c.placeholder}
                // Samma mobilregler som onboardingens fält: URL-tangentbord utan
                // att versalisera eller rättstava en domän. INTE type="url" —
                // det kräver ett schema, och vi ber om "yourbrand.com".
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="pl-mono"
                style={{
                  flex: '1 1 260px', minWidth: 0, height: 46, padding: '0 14px', fontSize: 13,
                  background: 'var(--bg-2)', border: '1px solid var(--rule)', color: 'var(--fg)', outline: 'none',
                }}
              />
              <button
                onClick={go}
                disabled={!parsed}
                data-demo-shop-go
                className="pl-mono pl-caps"
                style={{
                  height: 46, padding: '0 20px', fontSize: 11, fontWeight: 600, border: 0,
                  cursor: parsed ? 'pointer' : 'default', opacity: parsed ? 1 : 0.45,
                  background: 'var(--accent)', color: 'var(--bg)',
                }}
              >
                {c.go}
              </button>
            </div>
          </div>

          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>{c.or}</div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 18 }}>
            {BRAND_INDEX.map((b) => (
              <button
                key={b.id}
                onClick={() => onPick(b.id)}
                className="group"
                style={{
                  display: 'flex', flexDirection: 'column', textAlign: 'left', cursor: 'pointer', overflow: 'hidden',
                  background: 'var(--bg-2)', border: '1px solid var(--rule)', transition: 'border-color 0.15s, transform 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = b.accent; e.currentTarget.style.transform = 'translateY(-3px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--rule)'; e.currentTarget.style.transform = 'none'; }}
              >
                <div
                  style={{
                    height: 150, position: 'relative', overflow: 'hidden',
                    background: b.cover ? `${b.accent} url("${b.cover}") center/cover no-repeat` : b.accent,
                  }}
                >
                  {/* bottom scrim so the label stays legible over any image */}
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.12) 34%, rgba(0,0,0,0) 60%)' }} />
                  <span className="pl-mono pl-caps" style={{ position: 'absolute', bottom: 9, left: 13, fontSize: 9, color: 'rgba(255,255,255,0.92)', letterSpacing: '0.1em' }}>
                    {c.products(b.count)}
                  </span>
                </div>
                <div style={{ padding: '14px 14px 16px' }}>
                  <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 4 }}>{b.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-3)', lineHeight: 1.45, minHeight: 34 }}>{b.blurb}</div>
                  <div className="pl-mono pl-caps" style={{ fontSize: 10, marginTop: 12, color: b.accent }}>{c.open(b.label.split(' ')[0])}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
