import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../common/Logo'
import useIsMobile from '../../hooks/useIsMobile'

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

// Inlined sample brands for the hero mini-demo (handoff pulled these from
// window.PRODULOG_DEMO; the real demo-seed registry is a separate effort —
// these only drive the decorative cycling preview).
const BRANDS = [
  {
    id: 'linen',
    name: 'Maja Linen Studio',
    issue: 'AW26 / Issue 04',
    colors: ['#1a1a1a', '#f3eee4', '#c47a4a', '#736356'],
    rows: [
      ['ML-101', 'Lina Bedlinen Set', 'Bedroom', '', '', '€189'],
      ['ML-102', 'Astrid Tablecloth', 'Dining', '', '', '€129'],
      ['ML-103', 'Hanna Apron', 'Kitchen', '', '', '€59'],
      ['ML-104', 'Saga Tea Towel', 'Kitchen', '', '', '€24'],
      ['ML-105', 'Ebba Throw', 'Living', '', '', '€149'],
      ['ML-106', 'Kerstin Curtain', 'Living', '', '', '€229'],
    ],
  },
  {
    id: 'lighting',
    name: 'Nordbrenn Lighting',
    issue: 'Collection 12',
    colors: ['#0c0c0e', '#ece9e3', '#b78a3d', '#2f2f33'],
    rows: [
      ['NB-301', 'Halo Pendant 220', 'Pendant', '', '', '€489'],
      ['NB-302', 'Arc Floor Lamp', 'Floor', '', '', '€749'],
      ['NB-303', 'Stem Sconce', 'Wall', '', '', '€229'],
      ['NB-304', 'Disc Table 30', 'Table', '', '', '€319'],
      ['NB-305', 'Orb Pendant', 'Pendant', '', '', '€399'],
      ['NB-306', 'Line Track 1m', 'System', '', '', '€189'],
    ],
  },
  {
    id: 'ceramics',
    name: 'Studio Argile',
    issue: 'Series 03',
    colors: ['#211d1a', '#efe9df', '#9c6b4a', '#6b6258'],
    rows: [
      ['SA-201', 'Coupe Bowl L', 'Tableware', '', '', '€68'],
      ['SA-202', 'Sandstone Vase', 'Objects', '', '', '€124'],
      ['SA-203', 'Ash Glaze Mug', 'Tableware', '', '', '€34'],
      ['SA-204', 'Plinth Planter', 'Objects', '', '', '€96'],
      ['SA-205', 'Ridge Platter', 'Tableware', '', '', '€88'],
      ['SA-206', 'Monolith Vase', 'Objects', '', '', '€152'],
    ],
  },
]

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

function PriceCell({ value, editing, onStart, onCommit, onCancel }) {
  const ref = useRef(null)
  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus()
      const sel = window.getSelection()
      const range = document.createRange()
      range.selectNodeContents(ref.current)
      sel.removeAllRanges()
      sel.addRange(range)
    }
  }, [editing])
  if (editing) {
    return (
      <span
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onBlur={(e) => onCommit(e.currentTarget.textContent.trim())}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') onCancel()
        }}
        style={{ color: 'var(--accent)', textAlign: 'right', outline: 'none', background: 'rgba(212,237,31,0.08)', padding: '1px 4px', margin: '-1px -4px', boxShadow: '0 0 0 1px var(--accent)' }}
      >
        {value}
      </span>
    )
  }
  return (
    <span
      onClick={onStart}
      style={{ color: 'var(--accent)', textAlign: 'right', cursor: 'text', borderRadius: 2, padding: '1px 4px', margin: '-1px -4px' }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(212,237,31,0.06)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = '')}
    >
      {value}
    </span>
  )
}

function MiniSwatch({ brand, index, big, compact }) {
  const bg = ['#e8dcc8', '#d8c8ae', '#b8a888', '#9c8868', '#7c6850'][index % 5]
  const product = brand.rows[index % brand.rows.length]
  const letter = (product?.[1] || '?').charAt(0).toUpperCase()
  return (
    <div
      style={{
        aspectRatio: compact ? '1 / 1' : big ? '4 / 3' : '3 / 4',
        width: '100%',
        background: bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage:
          'repeating-linear-gradient(135deg, transparent 0, transparent 10px, rgba(0,0,0,0.06) 10px, rgba(0,0,0,0.06) 11px)',
      }}
    >
      <span style={{ fontFamily: 'Fraunces, serif', fontSize: big ? 60 : compact ? 12 : 18, fontStyle: 'italic', color: brand.colors[2], opacity: 0.85 }}>
        {letter}
      </span>
    </div>
  )
}

function MiniCards({ rows, brand }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 9, flex: 1 }}>
      {rows.slice(0, 6).map((r, i) => (
        <div key={i}>
          <MiniSwatch brand={brand} index={i} />
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 9, marginTop: 4, lineHeight: 1.2 }}>{r[1]}</div>
          <div className="pl-mono" style={{ fontSize: 7, color: brand.colors[3], marginTop: 1 }}>{r[5]}</div>
        </div>
      ))}
    </div>
  )
}

function MiniEditorial({ rows, brand }) {
  const r = rows[0]
  return (
    <>
      <div className="pl-mono pl-caps" style={{ fontSize: 7, color: brand.colors[2], letterSpacing: '0.18em', marginBottom: 6 }}>{r[2]}</div>
      <div style={{ flex: 1, marginBottom: 10 }}>
        <MiniSwatch brand={brand} index={0} big />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 18, fontStyle: 'italic', letterSpacing: '-0.025em', lineHeight: 0.95 }}>{r[1]}</div>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 14, color: brand.colors[2] }}>{r[5]}</div>
      </div>
    </>
  )
}

function MiniGrid({ rows, brand }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, flex: 1 }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <MiniSwatch key={i} brand={brand} index={i % rows.length} compact />
      ))}
    </div>
  )
}

function MiniCatalog({ brand, rows, layout }) {
  return (
    <div
      className="pl-paper"
      style={{ width: '100%', aspectRatio: '210 / 297', background: brand.colors[1], color: brand.colors[0], position: 'relative', overflow: 'hidden', fontFamily: 'Inter Tight, sans-serif', boxShadow: '0 18px 40px -10px rgba(0,0,0,0.5)' }}
    >
      <div className="pl-mono pl-caps" style={{ position: 'absolute', top: 16, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', fontSize: 7, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>
        <span>{brand.name}</span>
        <span>{brand.issue}</span>
      </div>
      <div style={{ padding: '46px 22px 26px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 20, fontStyle: 'italic', letterSpacing: '-0.02em' }}>The collection</div>
          <div className="pl-mono pl-caps" style={{ fontSize: 7, color: brand.colors[3] }}>{rows.length} pieces</div>
        </div>
        {layout === 'cards' && <MiniCards rows={rows} brand={brand} />}
        {layout === 'editorial' && <MiniEditorial rows={rows} brand={brand} />}
        {layout === 'grid' && <MiniGrid rows={rows} brand={brand} />}
      </div>
      <div className="pl-mono" style={{ position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center', fontSize: 7, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.18em' }}>— 06 —</div>
    </div>
  )
}

function LiveMiniDemo({ onDemo }) {
  const isMobile = useIsMobile()
  const [brandIdx, setBrandIdx] = useState(0)
  const brand = BRANDS[brandIdx]
  const [layout, setLayout] = useState('cards')
  const [generating, setGenerating] = useState(false)
  const [ms, setMs] = useState(null)
  const [editingPrice, setEditingPrice] = useState(null)
  const [rows, setRows] = useState(brand.rows)

  useEffect(() => {
    setRows(brand.rows)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand.id])

  useEffect(() => {
    setGenerating(true)
    const start = performance.now()
    const t = setTimeout(() => {
      setGenerating(false)
      setMs(Math.round(performance.now() - start))
    }, 650)
    return () => clearTimeout(t)
  }, [brand.id, layout, rows])

  useEffect(() => {
    const id = setInterval(() => setBrandIdx((i) => (i + 1) % BRANDS.length), 9000)
    return () => clearInterval(id)
  }, [])

  return (
    <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6), 0 0 0 1px rgba(212,237,31,0.08)', position: 'relative' }}>
      <div className="pl-mono" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', rowGap: 4, gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-3)' }}>
        <div style={{ display: 'flex', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
        </div>
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span style={{ color: 'var(--accent)' }}>●</span>
        <span>app.produlog.com / {brand.id}</span>
        <span style={{ flex: 1 }} />
        {generating ? <span className="pl-acid">rendering…</span> : ms != null ? <span>✓ {ms}ms</span> : null}
        {!isMobile && <span style={{ color: 'var(--fg-4)' }}>·</span>}
        {!isMobile && <span style={{ color: 'var(--fg-3)' }}>edit any cell ↓</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.1fr', minHeight: isMobile ? 'auto' : 480 }}>
        <div style={{ borderRight: isMobile ? 0 : '1px solid var(--rule)', borderBottom: isMobile ? '1px solid var(--rule)' : 0, display: 'flex', flexDirection: 'column' }}>
          <div className="pl-mono pl-caps" style={{ padding: '10px 12px', borderBottom: '1px solid var(--rule)', fontSize: 9, color: 'var(--fg-3)', display: 'flex', justifyContent: 'space-between' }}>
            <span>tables / products</span>
            <span style={{ color: editingPrice != null ? 'var(--accent)' : 'var(--fg-4)' }}>{rows.length} rows</span>
          </div>
          <div style={{ flex: 1, fontSize: 11, fontFamily: 'var(--mono)', overflow: 'hidden' }}>
            {rows.slice(0, 6).map((r, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '14px 1fr 50px', gap: 8, alignItems: 'center', padding: '7px 12px', borderBottom: '1px solid var(--rule)' }}>
                <span style={{ color: 'var(--fg-4)' }}>{String(i + 1).padStart(2, '0')}</span>
                <span style={{ color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r[1]}</span>
                <PriceCell
                  value={r[5]}
                  editing={editingPrice === i}
                  onStart={() => setEditingPrice(i)}
                  onCommit={(v) => {
                    setRows((rs) => rs.map((row, j) => (j === i ? row.map((c, k) => (k === 5 ? v : c)) : row)))
                    setEditingPrice(null)
                  }}
                  onCancel={() => setEditingPrice(null)}
                />
              </div>
            ))}
          </div>
          <div style={{ padding: '12px 12px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>render preset</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['cards', 'editorial', 'grid'].map((l) => (
                <button
                  key={l}
                  onClick={() => setLayout(l)}
                  className="pl-mono pl-caps"
                  style={{ flex: 1, padding: '8px 4px', fontSize: 9, fontWeight: 500, color: layout === l ? 'var(--bg)' : 'var(--fg-2)', background: layout === l ? 'var(--accent)' : 'transparent', border: '1px solid ' + (layout === l ? 'var(--accent)' : 'var(--rule-2)') }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ background: 'var(--bg-3)', padding: '20px 18px', position: 'relative', overflow: 'hidden' }}>
          {generating && <div className="pl-scanline" />}
          <div style={{ maxWidth: isMobile ? 280 : 'none', margin: '0 auto' }}>
            <MiniCatalog brand={brand} rows={rows} layout={layout} />
          </div>
        </div>
      </div>

      <div className="pl-mono" style={{ borderTop: '1px solid var(--rule)', padding: '10px 14px', fontSize: 10, color: 'var(--fg-3)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', rowGap: 6, gap: 12 }}>
        <span style={{ color: 'var(--accent)' }}>↳ try it:</span>
        <span>edit any price · switch layout · {BRANDS.length} sample brands cycle every 9s</span>
        <span style={{ flex: 1 }} />
        <button onClick={onDemo} style={{ color: 'var(--accent)' }}>open full demo →</button>
      </div>
    </div>
  )
}

function Hero({ onDemo, onSignup }) {
  const isMobile = useIsMobile()
  return (
    <section className="pl-gridbg" style={{ borderBottom: '1px solid var(--rule)', position: 'relative' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '32px 20px 40px' : '64px 48px 56px', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.05fr', gap: isMobile ? 32 : 56, alignItems: 'center', minHeight: isMobile ? 'auto' : 'calc(100vh - 100px)' }}>
        <div>
          <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: isMobile ? 16 : 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pl-dot" />
            <span>/ public beta · for brands &amp; studios</span>
          </div>
          <h1 className="pl-display" style={{ fontSize: isMobile ? 44 : 92, margin: isMobile ? '0 0 16px' : '0 0 24px', lineHeight: isMobile ? 1.05 : undefined }}>
            Spreadsheet in.
            <br />
            <span className="pl-acid">Catalog out.</span>
          </h1>
          <p style={{ fontSize: isMobile ? 16 : 19, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: isMobile ? '100%' : 520, margin: isMobile ? '0 0 18px' : '0 0 22px', fontWeight: 300 }}>
            Produlog is the product database, image library, and catalog designer fused into one tool — built for brands tired
            of stitching together Excel, PowerPoint, Keynote, Slides and InDesign every season.
          </p>
          <p style={{ fontSize: isMobile ? 14 : 16, lineHeight: 1.45, color: 'var(--fg)', maxWidth: isMobile ? '100%' : 520, margin: isMobile ? '0 0 24px' : '0 0 32px', fontWeight: 500 }}>
            Catalog production from days to hours <span style={{ color: 'var(--fg-3)', fontWeight: 300 }}>— no more copy-pasting between spreadsheets and slides.</span>
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: isMobile ? 28 : 36 }}>
            <button onClick={onDemo} className="pl-mono pl-caps pl-cta-acid" style={{ padding: isMobile ? '14px 22px' : '17px 30px', fontSize: isMobile ? 12 : 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <PlayGlyph /> run the live demo
            </button>
            <button onClick={onSignup} className="pl-mono pl-caps" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              or start free account →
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
          <LiveMiniDemo onDemo={onDemo} />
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

function FeaturesSection() {
  const isMobile = useIsMobile()
  const features = [
    { t: 'Image library, properly', d: 'Tag photos by product, by category, by mood. The catalog finds the right shot.' },
    { t: 'Master elements', d: 'Logos, page numbers, footers — defined once, present on every page.' },
    { t: 'Brand kits', d: 'Save your fonts and colors as a kit. Apply to any catalog with one click.' },
    { t: 'Smart links', d: 'Send a URL. Recipients always see the latest version. Edits propagate live.' },
    { t: 'Multi-language', d: 'Run a Swedish, English, and French version of the same catalog from one source.' },
    { t: 'Export anywhere', d: 'High-res PDF, web link, or hand-off to print. Vector text, embedded fonts.' },
    { t: 'Drag-to-rearrange pages', d: 'Page rail with thumbnails. Reorder, duplicate, add cover variants in seconds.' },
    { t: 'Live preview', d: 'No "publish" step. Edit a price; the page redraws. Confidence by feedback.' },
  ]
  return (
    <section id="features" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '48px 20px' : '80px 48px' }}>
        <div className="pl-section-header" style={{ marginBottom: 22 }}>
          <span>§ 03 / what's inside</span>
        </div>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 30 : 56, margin: isMobile ? '0 0 32px' : '0 0 52px', maxWidth: 800, lineHeight: isMobile ? 1.1 : undefined }}>
          More than a template tool.
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {features.map((f, i) => (
            <div key={f.t} style={{ background: 'var(--bg)', padding: isMobile ? '22px 18px' : '28px 24px', minHeight: isMobile ? 'auto' : 180, display: 'flex', flexDirection: 'column' }}>
              <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 14 }}>{String(i + 1).padStart(2, '0')}</div>
              <div className="pl-display" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}>{f.t}</div>
              <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, fontWeight: 300 }}>{f.d}</div>
            </div>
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
        <div className="pl-mono pl-caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 18 }}>§ 04 / get started</div>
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
          <span>§ 05 / get in touch</span>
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

function LoginModal({ onClose, onGoogleLogin, onSubmit, onForgotPassword, error, initialSignUp = false }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(initialSignUp)
  const [resetSent, setResetSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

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
          onClick={onGoogleLogin}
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

        <button type="submit" disabled={submitting} className="pl-mono pl-caps pl-cta-acid" style={{ padding: '12px 16px', fontSize: 12, fontWeight: 600, opacity: submitting ? 0.6 : 1, cursor: submitting ? 'default' : 'pointer' }}>
          {submitting ? (isSignUp ? 'creating…' : 'signing in…') : (isSignUp ? 'create account →' : 'sign in →')}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp)
            setResetSent(false)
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
  const [showLogin, setShowLogin] = useState(false)
  const [signUpMode, setSignUpMode] = useState(false)
  const contactRef = useRef(null)

  const goDemo = () => navigate('/demo')
  const openSignup = () => { setSignUpMode(true); setShowLogin(true) }
  const openLogin = () => { setSignUpMode(false); setShowLogin(true) }
  const scrollToContact = () => contactRef.current?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="pl-root" style={{ minHeight: '100vh', overflowX: 'hidden', maxWidth: '100vw' }}>
      <StatusBar />
      <Nav onDemo={goDemo} onLogin={openLogin} onSignup={openSignup} onContact={scrollToContact} />
      <Hero onDemo={goDemo} onSignup={openSignup} />
      <ReplacesSection />
      <HowSection />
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
