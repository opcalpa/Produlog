import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import Logo from '../common/Logo';
import { useLang } from '../../i18n/useI18n';

// Prissidan säger det som är sant i dag (kort `adopt-pricing-page-truth`,
// 2026-11-04). Förut lovade den nivåer koden inte har (Studio €15 "ett
// varumärke", Team €49 "flera") medan alla konton får två varumärken och
// affärsplanen sa kronor: tre sanningar. Adoption före monetarisering
// (specs/kommersiell-modell-2026-11-01.md): inga nivåkort före läsdatumet.
//
// Det som står under "utan konto" och "med konto" är grindarna mätta i koden
// (spec §6). Ändras en grind ändras raden här, annars ljuger sidan igen.
//
// EN promotad handling (WOW-grinden): mejlfältet "jag skulle betala". Varje
// handuppräckning skriver till contact_messages (→ Calles inkorg) och skickar
// PostHog-händelsen pricing_intent, den starkaste betalviljesignalen vi har.

const COPY = {
  en: {
    back: '← Back',
    eyebrow: '§ Pricing',
    title: "Free while we're in beta.",
    lead: 'No card, no trial that runs out. You get the tool, we learn what works.',
    guestTitle: 'Without an account',
    guest: [
      'Paste your shop address and get a catalog',
      'Download it as a PDF',
      'Send it as a link, one a week, valid for 30 days',
      'Your work stays in this browser for 30 days',
    ],
    memberTitle: 'With a free account',
    member: [
      'Your work is saved to your account, on every device',
      'Share as many links as you like, with password and no end date',
      'Upload your own images and match the design to your site',
      'Two brands, as many catalogs as you like',
      'Kaisa and the image tools have a daily limit per account',
    ],
    laterTitle: 'After the beta',
    later: "Produlog will cost money. We don't know how much yet. We'll ask you before anything changes, and nothing is charged unless you say yes.",
    formTitle: 'Would you pay for this?',
    formLead: "Leave your email and we'll write to you before the beta ends. We won't charge you anything.",
    placeholder: 'you@yourbrand.com',
    send: 'Keep me posted',
    sending: 'Sending…',
    doneTitle: "Thanks. We'll write before anything changes.",
    doneLead: 'Until then, everything stays free.',
    error: "Couldn't send just now. Email hello@getprodulog.com and we'll sort it.",
  },
  sv: {
    back: '← Tillbaka',
    eyebrow: '§ Priser',
    title: 'Kostnadsfritt under betan.',
    lead: 'Inget kort, ingen provperiod som tar slut. Du får verktyget, vi får veta vad som funkar.',
    guestTitle: 'Utan konto',
    guest: [
      'Klistra in din butiksadress och få en katalog',
      'Ladda ner den som PDF',
      'Skicka den som en länk, en i veckan, som gäller i 30 dagar',
      'Arbetet ligger kvar i den här webbläsaren i 30 dagar',
    ],
    memberTitle: 'Med ett kostnadsfritt konto',
    member: [
      'Arbetet sparas i ditt konto, på alla dina enheter',
      'Dela hur många länkar du vill, med lösenord och utan slutdatum',
      'Ladda upp egna bilder och matcha designen mot din sajt',
      'Två varumärken, hur många kataloger som helst',
      'Kaisa och bildverktygen har ett dagligt tak per konto',
    ],
    laterTitle: 'Efter betan',
    later: 'Produlog kommer att kosta pengar. Vi vet inte än hur mycket. Vi frågar dig innan något ändras, och ingenting dras utan att du säger ja.',
    formTitle: 'Skulle du betala för det här?',
    formLead: 'Lämna din mejl så skriver vi till dig innan betan tar slut. Vi drar inga pengar.',
    placeholder: 'du@dittvarumarke.se',
    send: 'Hör av er',
    sending: 'Skickar…',
    doneTitle: 'Tack. Vi skriver innan något ändras.',
    doneLead: 'Fram till dess är allt kostnadsfritt.',
    error: 'Det gick inte att skicka just nu. Mejla hello@getprodulog.com så löser vi det.',
  },
};

export default function PricingPage() {
  const lang = useLang();
  const c = COPY[lang] || COPY.en;
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | done | error

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || status === 'sending') return;
    setStatus('sending');
    try { window.posthog?.capture?.('pricing_intent', { lang }); } catch { /* consent off */ }
    try {
      const { error } = await supabase.from('contact_messages').insert({
        email: email.trim(),
        message: `Pricing interest — would pay. (Sent from /pricing, ${lang})`,
      });
      setStatus(error ? 'error' : 'done');
    } catch {
      setStatus('error');
    }
  };

  const List = ({ title, items }) => (
    <div style={{ border: '1px solid var(--rule-2)', background: 'var(--bg-2)', padding: 24 }}>
      <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>{title}</div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
        {items.map((f) => (
          <li key={f} className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.45, display: 'flex', gap: 8 }}>
            <span style={{ color: 'var(--fg-3)', flexShrink: 0 }}>✓</span>{f}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', color: 'var(--fg)' }} data-pricing-page>
      <nav className="px-6 h-16 flex items-center justify-between" style={{ borderBottom: '1px solid var(--rule)' }}>
        <a href="/" className="flex items-center gap-2">
          <Logo height={26} style={{ color: 'var(--fg)' }} />
        </a>
        <a href="/" className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{c.back}</a>
      </nav>

      {/* Botten lyfts med cookie-bannerns höjd (ConsentBanner publicerar --consent-h),
          annars ligger mejlfältet under bannern. */}
      <div className="max-w-3xl mx-auto px-6 pt-16" style={{ paddingBottom: 'calc(64px + var(--consent-h, 0px))' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--accent)', marginBottom: 14 }}>{c.eyebrow}</div>
        <h1 className="pl-display" style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 14px' }}>
          {c.title}
        </h1>
        <p className="pl-fg-2" style={{ fontSize: 16, lineHeight: 1.6, maxWidth: 560, margin: '0 0 40px' }}>{c.lead}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 32 }}>
          <List title={c.guestTitle} items={c.guest} />
          <List title={c.memberTitle} items={c.member} />
        </div>

        <div style={{ marginBottom: 40, maxWidth: 620 }}>
          <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{c.laterTitle}</div>
          <p className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.6, margin: 0 }}>{c.later}</p>
        </div>

        {/* Den enda promotade handlingen: den mätbara "jag skulle betala"-handen. */}
        <div style={{ border: '1px solid var(--accent)', background: 'var(--bg-2)', padding: 28, maxWidth: 620 }}>
          {status === 'done' ? (
            <div>
              <div className="pl-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{c.doneTitle}</div>
              <p className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55, margin: 0 }}>{c.doneLead}</p>
            </div>
          ) : (
            <>
              <div className="pl-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>{c.formTitle}</div>
              <p className="pl-fg-2" style={{ fontSize: 13, lineHeight: 1.55, margin: '0 0 16px' }}>{c.formLead}</p>
              <form onSubmit={submit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={c.placeholder}
                  style={{ flex: '1 1 240px', fontSize: 14, padding: '11px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit' }}
                />
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="pl-btn pl-btn-acid pl-btn-caps"
                  style={{ fontSize: 10, opacity: status === 'sending' ? 0.6 : 1, whiteSpace: 'nowrap' }}
                >
                  {status === 'sending' ? c.sending : c.send}
                </button>
              </form>
              {status === 'error' && (
                <div className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 10 }}>{c.error}</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
