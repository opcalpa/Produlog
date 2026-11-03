import { useState, useEffect, useRef } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'

/* =========================================================================
   LiveMiniDemo — the interactive "real editor" preview. Originally lived in
   the hero; moved to its own SeeItLive section on the landing when the hero
   became the scripted Kaisa surface. Self-contained: sample brands cycle,
   any price cell is editable, layout preset switches, catalog redraws.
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
  const c = landingCopy(useLang()).mini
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
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 20, fontStyle: 'italic', letterSpacing: '-0.02em' }}>{c.collection}</div>
          <div className="pl-mono pl-caps" style={{ fontSize: 7, color: brand.colors[3] }}>{c.pieces(rows.length)}</div>
        </div>
        {layout === 'cards' && <MiniCards rows={rows} brand={brand} />}
        {layout === 'editorial' && <MiniEditorial rows={rows} brand={brand} />}
        {layout === 'grid' && <MiniGrid rows={rows} brand={brand} />}
      </div>
      <div className="pl-mono" style={{ position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center', fontSize: 7, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.18em' }}>06</div>
    </div>
  )
}

export default function LiveMiniDemo({ onDemo }) {
  const c = landingCopy(useLang()).mini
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
        <span>{c.sample} / {brand.id}</span>
        <span style={{ flex: 1 }} />
        {generating ? <span className="pl-acid">{c.rendering}</span> : ms != null ? <span>✓ {ms}ms</span> : null}
        {!isMobile && <span style={{ color: 'var(--fg-4)' }}>·</span>}
        {!isMobile && <span style={{ color: 'var(--fg-3)' }}>{c.editHint}</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.1fr', minHeight: isMobile ? 'auto' : 480 }}>
        <div style={{ borderRight: isMobile ? 0 : '1px solid var(--rule)', borderBottom: isMobile ? '1px solid var(--rule)' : 0, display: 'flex', flexDirection: 'column' }}>
          <div className="pl-mono pl-caps" style={{ padding: '10px 12px', borderBottom: '1px solid var(--rule)', fontSize: 9, color: 'var(--fg-3)', display: 'flex', justifyContent: 'space-between' }}>
            <span>{c.crumbs}</span>
            <span style={{ color: editingPrice != null ? 'var(--accent)' : 'var(--fg-4)' }}>{c.rows(rows.length)}</span>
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
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{c.layout}</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['cards', 'editorial', 'grid'].map((l) => (
                <button
                  key={l}
                  onClick={() => setLayout(l)}
                  className="pl-mono pl-caps"
                  style={{ flex: 1, padding: '8px 4px', fontSize: 9, fontWeight: 500, color: layout === l ? 'var(--bg)' : 'var(--fg-2)', background: layout === l ? 'var(--accent)' : 'transparent', border: '1px solid ' + (layout === l ? 'var(--accent)' : 'var(--rule-2)') }}
                >
                  {c.layouts[l]}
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
        <span style={{ color: 'var(--accent)' }}>{c.tryIt}</span>
        <span>{c.tryHint(BRANDS.length)}</span>
        <span style={{ flex: 1 }} />
        <button onClick={onDemo} style={{ color: 'var(--accent)' }}>{c.demo}</button>
      </div>
    </div>
  )
}
