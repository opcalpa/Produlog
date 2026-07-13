import { useState, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import Logo from '../common/Logo';

// A place for willingness-to-pay to land. Produlog is free during private beta,
// so this is honest about that — but it shows the planned launch pricing and,
// crucially, lets an interested person raise a hand. Each hand-raise is a hard
// demand signal: it writes to contact_messages (→ Carl's inbox) and fires a
// PostHog event. Clicks here are the strongest signal we have.

const TIERS = [
  {
    id: 'beta',
    name: 'Beta',
    price: 'Free',
    period: 'right now',
    tagline: 'Everything, while we’re in private beta.',
    features: [
      'Unlimited catalogs & products',
      'Image library with roles & tagging',
      'All layout templates + brand kit',
      'PDF export & smart share links',
      'AI-assisted design (fair-use)',
    ],
    cta: 'You’re on it',
    current: true,
  },
  {
    id: 'studio',
    name: 'Studio',
    price: '€15',
    period: '/ month, planned at launch',
    tagline: 'For a solo founder or a single brand.',
    features: [
      'Everything in Beta',
      'One brand workspace',
      'Priority PDF rendering',
      'Early-bird price locked for life',
    ],
    cta: 'Lock in early-bird',
    highlight: true,
  },
  {
    id: 'team',
    name: 'Team',
    price: '€49',
    period: '/ month, planned at launch',
    tagline: 'For studios & brands with a few hands.',
    features: [
      'Everything in Studio',
      'Multiple brand workspaces',
      'Teammate invites & roles',
      'Shared brand kits',
    ],
    cta: 'Lock in early-bird',
  },
];

export default function PricingPage() {
  const [email, setEmail] = useState('');
  const [tier, setTier] = useState('studio');
  const [status, setStatus] = useState('idle'); // idle | sending | done | error
  const formRef = useRef(null);

  const pickTier = (id) => {
    setTier(id);
    try { window.posthog?.capture?.('pricing_tier_click', { tier: id }); } catch { /* consent off */ }
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || status === 'sending') return;
    setStatus('sending');
    try { window.posthog?.capture?.('pricing_intent', { tier }); } catch { /* consent off */ }
    try {
      const { error } = await supabase.from('contact_messages').insert({
        email: email.trim(),
        message: `Pricing interest — would pay. Interested tier: ${tier}. (Sent from /pricing)`,
      });
      setStatus(error ? 'error' : 'done');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <nav className="px-6 h-16 flex items-center justify-between" style={{ borderBottom: '1px solid var(--rule)' }}>
        <a href="/" className="flex items-center gap-2">
          <Logo height={26} style={{ color: 'var(--fg)' }} />
        </a>
        <a href="/" className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>← Back</a>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-16">
        <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--accent)', marginBottom: 14 }}>§ Pricing</div>
        <h1 className="pl-display" style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 14px' }}>
          Free while we’re in beta.
        </h1>
        <p className="pl-fg-2" style={{ fontSize: 16, lineHeight: 1.6, maxWidth: 560, margin: '0 0 44px' }}>
          Produlog is free during private beta — no card, no catch. When we launch, here’s the plan.
          Beta users lock in early-bird pricing for life. If you’d pay for this, tell us below — it genuinely shapes what we build next.
        </p>

        {/* Tiers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 48 }}>
          {TIERS.map((t) => (
            <div
              key={t.id}
              style={{
                border: '1px solid ' + (t.highlight ? 'var(--accent)' : 'var(--rule-2)'),
                background: 'var(--bg-2)', padding: 24, display: 'flex', flexDirection: 'column',
                position: 'relative',
              }}
            >
              {t.highlight && <span className="pl-chip acid" style={{ position: 'absolute', top: 16, right: 16 }}>most popular</span>}
              <div className="pl-display" style={{ fontSize: 20, fontWeight: 700 }}>{t.name}</div>
              <div style={{ margin: '10px 0 4px', display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span className="pl-display" style={{ fontSize: 34, fontWeight: 700, color: t.highlight ? 'var(--accent)' : 'var(--fg)' }}>{t.price}</span>
                <span className="pl-mono pl-fg-3" style={{ fontSize: 11 }}>{t.period}</span>
              </div>
              <div className="pl-fg-2" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 16 }}>{t.tagline}</div>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                {t.features.map((f) => (
                  <li key={f} className="pl-fg-2" style={{ fontSize: 13, display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--accent)', flexShrink: 0 }}>✓</span>{f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => (t.current ? null : pickTier(t.id))}
                disabled={t.current}
                className={t.highlight ? 'pl-btn pl-btn-acid pl-btn-caps' : 'pl-btn pl-btn-line pl-btn-caps'}
                style={{ fontSize: 10, width: '100%', opacity: t.current ? 0.55 : 1, cursor: t.current ? 'default' : 'pointer' }}
              >
                {t.cta}
              </button>
            </div>
          ))}
        </div>

        {/* Intent capture — the measurable "I'd pay" hand-raise. */}
        <div ref={formRef} style={{ border: '1px solid var(--rule-2)', background: 'var(--bg-2)', padding: 28, maxWidth: 620 }}>
          {status === 'done' ? (
            <div>
              <div className="pl-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Thanks — you’re on the early-bird list. ✓</div>
              <p className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55, margin: 0 }}>We’ll reach out before launch with your locked-in price. Meanwhile, everything stays free.</p>
            </div>
          ) : (
            <>
              <div className="pl-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>I’d pay for this — keep me posted.</div>
              <p className="pl-fg-2" style={{ fontSize: 13, lineHeight: 1.55, margin: '0 0 16px' }}>
                Drop your email and we’ll lock in your early-bird price at launch. No charge now.
                {tier ? <> Interested in <span style={{ color: 'var(--accent)' }}>{TIERS.find((x) => x.id === tier)?.name}</span>.</> : null}
              </p>
              <form onSubmit={submit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourbrand.com"
                  style={{ flex: '1 1 240px', fontSize: 14, padding: '11px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit' }}
                />
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="pl-btn pl-btn-acid pl-btn-caps"
                  style={{ fontSize: 10, opacity: status === 'sending' ? 0.6 : 1, whiteSpace: 'nowrap' }}
                >
                  {status === 'sending' ? 'Sending…' : 'Lock in early-bird →'}
                </button>
              </form>
              {status === 'error' && (
                <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 10 }}>Couldn’t send just now — email hello@getprodulog.com and we’ll sort it.</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
