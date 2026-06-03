import { BRAND_INDEX } from '../../data/demoSeeds';

// Brand picker — the /demo entry (decision A.4). Pick a sample brand, then the
// demo loads that brand's seed (enterGuestMode) and drops into the editor.
export default function DemoBrandPicker({ onPick }) {
  return (
    <div className="pl-root" style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column' }}>
      <div className="pl-gridbg" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
        <div style={{ width: '100%', maxWidth: 920 }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>§ Demo · pick a sample brand</div>
          <h1 className="pl-display" style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 12px' }}>
            See it with a <span className="pl-acid">real catalog</span>.
          </h1>
          <p style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: 560, margin: '0 0 36px' }}>
            Three sample brands, fully wired — spreadsheet in, catalog out. Pick one to explore the editor. Nothing is saved; your own data stays untouched.
          </p>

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
                    {b.count} products
                  </span>
                </div>
                <div style={{ padding: '14px 14px 16px' }}>
                  <div className="pl-display" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 4 }}>{b.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-3)', lineHeight: 1.45, minHeight: 34 }}>{b.blurb}</div>
                  <div className="pl-mono pl-caps" style={{ fontSize: 10, marginTop: 12, color: b.accent }}>Open {b.label.split(' ')[0]} →</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
