/* global React, ReactDOM, PRODULOG_DEMO */
const { useState, useEffect, useRef, useMemo } = React;
const { brands } = window.PRODULOG_DEMO;

/* =========================================================================
   Produlog landing — Direction B (Instrument)
   Short, single-fold-feel, embedded live mini-demo.
   ========================================================================= */

/* ---------- Top status bar ---------- */
function StatusBar() {
  const [t, setT] = useState(performance.now());
  useEffect(() => {
    const id = setInterval(() => setT(performance.now()), 800);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="mono" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)', fontSize: 11, color: 'var(--fg-2)' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
          <span className="dot" />
          <span className="caps acid" style={{ fontSize: 10 }}>produlog</span>
          <span style={{ color: 'var(--fg-4)' }}>v2.4.0</span>
        </div>
        <div style={{ padding: '0 14px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: 'var(--fg-3)' }}>status</span>
          <span>all systems operational</span>
        </div>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
          <div className="marquee-track caps" style={{ fontSize: 10, color: 'var(--fg-4)' }}>
            {Array(2).fill(null).map((_, i) => (
              <React.Fragment key={i}>
                <span>· public beta · no signup to demo · render engine v2 · streaming pdf · smart links · cloud-synced ·</span>
                <span>· built for brands tired of rebuilding the same deck every season ·</span>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div style={{ padding: '0 14px', borderLeft: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 10, color: 'var(--fg-3)' }}>
          <span>{new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} UTC</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Nav ---------- */
function Nav() {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(10,10,12,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '14px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="#" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 28, height: 28, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 14, fontWeight: 700 }}>P</span>
          <span className="display" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.03em' }}>produlog</span>
          <span className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginLeft: 4, padding: '3px 6px', border: '1px solid var(--rule)' }}>beta</span>
        </a>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <a href="#demo" className="mono caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>demo</a>
          <a href="#how" className="mono caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>how it works</a>
          <a href="#features" className="mono caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>features</a>
          <span style={{ width: 1, height: 16, background: 'var(--rule)' }} />
          <a href="#" className="mono caps" style={{ fontSize: 10, color: 'var(--fg-2)' }}>log in</a>
          <a href="#" className="mono caps cta-acid" style={{ fontSize: 10, fontWeight: 600, padding: '8px 14px', background: 'var(--accent)', color: 'var(--bg)' }}>start free →</a>
        </div>
      </div>
    </div>
  );
}

/* ---------- Hero ---------- */
function Hero() {
  return (
    <section className="gridbg" style={{ borderBottom: '1px solid var(--rule)', position: 'relative' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '64px 48px 56px', display: 'grid', gridTemplateColumns: '1fr 1.05fr', gap: 56, alignItems: 'center', minHeight: 'calc(100vh - 100px)' }}>
        {/* Left — claim */}
        <div>
          <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="dot" />
            <span>/ public beta · for brands &amp; studios</span>
          </div>
          <h1 className="display" style={{ fontSize: 92, margin: '0 0 24px' }}>
            Spreadsheet in.<br/>
            <span className="acid">Catalog out.</span>
          </h1>
          <p style={{ fontSize: 19, lineHeight: 1.5, color: 'var(--fg-2)', maxWidth: 520, margin: '0 0 32px', fontWeight: 300 }}>
            Produlog is the product database, image library, and catalog designer fused into one tool — built for brands tired of rebuilding the same season deck in PowerPoint.
          </p>
          <div style={{ display: 'flex', gap: 10, marginBottom: 36 }}>
            <a href="demos/instrument.html" className="mono caps cta-acid" style={{ background: 'var(--accent)', color: 'var(--bg)', padding: '14px 22px', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <PlayGlyph /> run the live demo
            </a>
            <a href="#" className="mono caps cta-line" style={{ border: '1px solid var(--rule-2)', padding: '14px 22px', fontSize: 12, color: 'var(--fg)', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              ↵ start free account
            </a>
          </div>
          <div className="mono" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 6, columnGap: 18, fontSize: 11, color: 'var(--fg-3)', maxWidth: 480 }}>
            <span className="caps acid">replaces</span><span style={{ color: 'var(--fg-2)' }}>Excel + PowerPoint + Dropbox + Adobe InDesign</span>
            <span className="caps acid">built for</span><span style={{ color: 'var(--fg-2)' }}>Fashion, home, accessories — independent brands</span>
            <span className="caps acid">price</span><span style={{ color: 'var(--fg-2)' }}>Free during private beta</span>
            <span className="caps acid">demo</span><span style={{ color: 'var(--fg-2)' }}>No signup, no email, fully sandboxed</span>
          </div>
        </div>

        {/* Right — live mini-demo */}
        <div style={{ position: 'relative' }}>
          <LiveMiniDemo />
        </div>
      </div>
      {/* Bottom marquee — names of brands as gentle social proof slot */}
      <div style={{ borderTop: '1px solid var(--rule)', padding: '16px 0', overflow: 'hidden', background: 'var(--bg-2)' }}>
        <div className="marquee-track mono caps" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          {Array(2).fill(null).map((_, k) => (
            <React.Fragment key={k}>
              <span style={{ color: 'var(--fg-4)' }}>(your logo here)</span>
              {['Atelier Nord', 'Maja Linen', 'Studio Argile', 'Nordbrenn', 'Soft Goods Co', 'Halland Press', 'Brand 06', 'Brand 07', 'Brand 08'].map((n) => (
                <span key={n + k} style={{ color: 'var(--fg-3)' }}>{n}</span>
              ))}
              <span style={{ color: 'var(--fg-4)' }}>· demo logos · replace with real ones</span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Live mini-demo ---------- */
function LiveMiniDemo() {
  // Cycle through brands every 6s for movement; otherwise interactive.
  const [brandIdx, setBrandIdx] = useState(0);
  const brand = brands[brandIdx];
  const [layout, setLayout] = useState('cards');
  const [generating, setGenerating] = useState(false);
  const [ms, setMs] = useState(null);
  const [editingPrice, setEditingPrice] = useState(null);
  const [rows, setRows] = useState(brand.rows);

  useEffect(() => { setRows(brand.rows); }, [brand.id]);

  useEffect(() => {
    setGenerating(true);
    const start = performance.now();
    const t = setTimeout(() => {
      setGenerating(false);
      setMs(Math.round(performance.now() - start));
    }, 650);
    return () => clearTimeout(t);
  }, [brand.id, layout, rows]);

  // Auto cycle through brands
  useEffect(() => {
    const id = setInterval(() => setBrandIdx((i) => (i + 1) % brands.length), 9000);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6), 0 0 0 1px rgba(212,237,31,0.08)', position: 'relative' }}>
      {/* Mock window chrome */}
      <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-3)' }}>
        <div style={{ display: 'flex', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#3a3a45' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#3a3a45' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#3a3a45' }} />
        </div>
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span style={{ color: 'var(--accent)' }}>●</span>
        <span>app.produlog.com / {brand.id}</span>
        <span style={{ flex: 1 }} />
        {generating ? <span className="acid">rendering…</span> : ms != null ? <span>✓ {ms}ms</span> : null}
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span style={{ color: 'var(--fg-3)' }}>edit any cell ↓</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr', minHeight: 480 }}>
        {/* LEFT — mini table */}
        <div style={{ borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column' }}>
          <div className="mono caps" style={{ padding: '10px 12px', borderBottom: '1px solid var(--rule)', fontSize: 9, color: 'var(--fg-3)', display: 'flex', justifyContent: 'space-between' }}>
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
                    setRows((rs) => rs.map((row, j) => j === i ? row.map((c, k) => k === 5 ? v : c) : row));
                    setEditingPrice(null);
                  }}
                  onCancel={() => setEditingPrice(null)}
                />
              </div>
            ))}
          </div>
          {/* layout switcher */}
          <div style={{ padding: '12px 12px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>render preset</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['cards', 'editorial', 'grid'].map((l) => (
                <button key={l} onClick={() => setLayout(l)}
                  className="mono caps"
                  style={{ flex: 1, padding: '8px 4px', fontSize: 9, fontWeight: 500, color: layout === l ? 'var(--bg)' : 'var(--fg-2)', background: layout === l ? 'var(--accent)' : 'transparent', border: '1px solid ' + (layout === l ? 'var(--accent)' : 'var(--rule-2)') }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT — preview */}
        <div style={{ background: 'var(--bg-3)', padding: '20px 18px', position: 'relative', overflow: 'hidden' }}>
          {generating && (
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'var(--accent)', opacity: 0.6,
              animation: 'scan-line 0.7s ease-out' }} />
          )}
          <MiniCatalog brand={brand} rows={rows} layout={layout} />
        </div>
      </div>

      {/* Footer ribbon */}
      <div className="mono" style={{ borderTop: '1px solid var(--rule)', padding: '10px 14px', fontSize: 10, color: 'var(--fg-3)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ color: 'var(--accent)' }}>↳ try it:</span>
        <span>edit any price · switch layout · {brands.length} sample brands cycle every 9s</span>
        <span style={{ flex: 1 }} />
        <a href="demos/instrument.html" style={{ color: 'var(--accent)' }}>open full demo →</a>
      </div>
    </div>
  );
}

function PriceCell({ value, editing, onStart, onCommit, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(ref.current);
      sel.removeAllRanges(); sel.addRange(range);
    }
  }, [editing]);
  if (editing) {
    return (
      <span
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onBlur={(e) => onCommit(e.currentTarget.textContent.trim())}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          if (e.key === 'Escape') { onCancel(); }
        }}
        style={{ color: 'var(--accent)', textAlign: 'right', outline: 'none', background: 'rgba(212,237,31,0.08)', padding: '1px 4px', margin: '-1px -4px', boxShadow: '0 0 0 1px var(--accent)' }}
      >{value}</span>
    );
  }
  return (
    <span onClick={onStart} style={{ color: 'var(--accent)', textAlign: 'right', cursor: 'text', borderRadius: 2, padding: '1px 4px', margin: '-1px -4px' }}
      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(212,237,31,0.06)'}
      onMouseLeave={(e) => e.currentTarget.style.background = ''}
    >{value}</span>
  );
}

function MiniCatalog({ brand, rows, layout }) {
  return (
    <div className="paper-grain" style={{ width: '100%', aspectRatio: '210 / 297', background: brand.colors[1], color: brand.colors[0], position: 'relative', overflow: 'hidden', fontFamily: 'Inter Tight, sans-serif', boxShadow: '0 18px 40px -10px rgba(0,0,0,0.5)' }}>
      {/* running head */}
      <div className="mono caps" style={{ position: 'absolute', top: 16, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', fontSize: 7, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>
        <span>{brand.name}</span>
        <span>{brand.issue}</span>
      </div>
      <div style={{ padding: '46px 22px 26px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 20, fontStyle: 'italic', letterSpacing: '-0.02em' }}>The collection</div>
          <div className="mono caps" style={{ fontSize: 7, color: brand.colors[3] }}>{rows.length} pieces</div>
        </div>
        {layout === 'cards' && <MiniCards rows={rows} brand={brand} />}
        {layout === 'editorial' && <MiniEditorial rows={rows} brand={brand} />}
        {layout === 'grid' && <MiniGrid rows={rows} brand={brand} />}
      </div>
      <div className="mono" style={{ position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center', fontSize: 7, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.18em' }}>— 06 —</div>
    </div>
  );
}

function MiniCards({ rows, brand }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 9, flex: 1 }}>
      {rows.slice(0, 6).map((r, i) => (
        <div key={i}>
          <MiniSwatch brand={brand} index={i} />
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 9, marginTop: 4, lineHeight: 1.2 }}>{r[1]}</div>
          <div className="mono" style={{ fontSize: 7, color: brand.colors[3], marginTop: 1 }}>{r[5]}</div>
        </div>
      ))}
    </div>
  );
}

function MiniEditorial({ rows, brand }) {
  const r = rows[0];
  return (
    <>
      <div className="mono caps" style={{ fontSize: 7, color: brand.colors[2], letterSpacing: '0.18em', marginBottom: 6 }}>{r[2]}</div>
      <div style={{ flex: 1, marginBottom: 10 }}>
        <MiniSwatch brand={brand} index={0} big />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 18, fontStyle: 'italic', letterSpacing: '-0.025em', lineHeight: 0.95 }}>{r[1]}</div>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 14, color: brand.colors[2] }}>{r[5]}</div>
      </div>
    </>
  );
}

function MiniGrid({ rows, brand }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, flex: 1 }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <MiniSwatch key={i} brand={brand} index={i % rows.length} compact />
      ))}
    </div>
  );
}

function MiniSwatch({ brand, index, big, compact }) {
  const bg = ['#e8dcc8', '#d8c8ae', '#b8a888', '#9c8868', '#7c6850'][index % 5];
  const product = brand.rows[index % brand.rows.length];
  const letter = (product?.[1] || '?').charAt(0).toUpperCase();
  return (
    <div style={{
      aspectRatio: compact ? '1 / 1' : big ? '4 / 3' : '3 / 4',
      width: '100%', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundImage: `repeating-linear-gradient(135deg, transparent 0, transparent 10px, rgba(0,0,0,0.06) 10px, rgba(0,0,0,0.06) 11px)`,
    }}>
      <span style={{ fontFamily: 'Fraunces, serif', fontSize: big ? 60 : compact ? 12 : 18, fontStyle: 'italic', color: brand.colors[2], opacity: 0.85 }}>{letter}</span>
    </div>
  );
}

function PlayGlyph() {
  return <svg width="10" height="10" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>;
}

/* ---------- "Replaces" deep section ---------- */
function ReplacesSection() {
  return (
    <section style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '80px 48px' }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 32, height: 1, background: 'var(--accent)' }} />
          <span>§ 01 / the stack you actually have today</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.4fr', gap: 80, alignItems: 'start' }}>
          <div>
            <h2 className="display" style={{ fontSize: 64, margin: '0 0 18px' }}>
              Four tools.<br/>One workflow.<br/>None of them <span className="acid">made for this.</span>
            </h2>
            <p style={{ fontSize: 16, color: 'var(--fg-2)', lineHeight: 1.55, fontWeight: 300, maxWidth: 460 }}>
              A new product drop means re-pasting prices from Excel into PowerPoint, dragging photos out of Dropbox folders named <span className="mono">FINAL_v3_REAL</span>, and praying the line spacing stays consistent across 30 pages. Then you do it again next season.
            </p>
          </div>
          <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule)' }}>
            {[
              { tool: 'Microsoft Excel', use: 'Product list, prices, SKUs', pain: 'Cannot hold images. Tabs everywhere. Breaks on the way to PowerPoint.' },
              { tool: 'PowerPoint / Keynote', use: 'Visual layout, the actual deck', pain: 'Manual paste. Manual resize. Manual color match. Hours per page.' },
              { tool: 'Dropbox / Drive', use: 'Product photography & logos', pain: 'Naming chaos. No tagging. No relationship to the spreadsheet.' },
              { tool: 'Adobe InDesign', use: 'When you want it nice', pain: '$240/year per seat. Steep learning curve. Single-source-of-truth: ❌.' },
            ].map((row, i) => (
              <div key={row.tool} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 20, padding: '20px 24px', borderBottom: i < 3 ? '1px solid var(--rule)' : 0, alignItems: 'baseline' }}>
                <span className="mono caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <div className="display" style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}>{row.tool}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{row.use}</div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>{row.pain}</div>
              </div>
            ))}
            <div style={{ padding: '20px 24px', background: 'rgba(212,237,31,0.04)', display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 20, alignItems: 'baseline' }}>
              <span className="mono caps acid" style={{ fontSize: 9, fontWeight: 600 }}>00</span>
              <div>
                <div className="display acid" style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em' }}>Produlog</div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>All four, one workflow</div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg)', lineHeight: 1.5 }}>Edit the data. The catalog updates. Share a link. Done.</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- How it works (3 steps) ---------- */
function HowSection() {
  return (
    <section id="how" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '80px 48px' }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 32, height: 1, background: 'var(--accent)' }} />
          <span>§ 02 / how it works</span>
        </div>
        <h2 className="display" style={{ fontSize: 56, margin: '0 0 52px', maxWidth: 800 }}>
          From a row to a finished catalog<br/>in three actions.
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {[
            { n: '01', t: 'Drop a CSV', d: 'Or build the database in-app. Image columns are first-class — drag a photo in, every layout uses it.', dur: '~30 seconds' },
            { n: '02', t: 'Pick a layout', d: 'Four templates: Cards, Editorial, Grid, Table. Each tuned by a designer. Apply your brand colors and typefaces — every page updates.', dur: '~10 seconds' },
            { n: '03', t: 'Send a smart link', d: 'PDF if you need it. A smart link if you want recipients to always see the latest — update a price, the link updates.', dur: 'Instant' },
          ].map((s) => (
            <div key={s.n} style={{ background: 'var(--bg)', padding: '36px 32px' }}>
              <div className="mono caps acid" style={{ fontSize: 11, fontWeight: 600, marginBottom: 24 }}>{s.n} ·</div>
              <div className="display" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.025em', marginBottom: 12 }}>{s.t}</div>
              <div style={{ fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.55, marginBottom: 20 }}>{s.d}</div>
              <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-4)', borderTop: '1px solid var(--rule)', paddingTop: 14 }}>elapsed: <span style={{ color: 'var(--accent)' }}>{s.dur}</span></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Features (compact grid) ---------- */
function FeaturesSection() {
  const features = [
    { t: 'Image library, properly',  d: 'Tag photos by product, by category, by mood. The catalog finds the right shot.' },
    { t: 'Master elements',           d: 'Logos, page numbers, footers — defined once, present on every page.' },
    { t: 'Brand kits',                d: 'Save your fonts and colors as a kit. Apply to any catalog with one click.' },
    { t: 'Smart links',               d: 'Send a URL. Recipients always see the latest version. Edits propagate live.' },
    { t: 'Multi-language',            d: 'Run a Swedish, English, and French version of the same catalog from one source.' },
    { t: 'Export anywhere',           d: 'High-res PDF, web link, or hand-off to print. Vector text, embedded fonts.' },
    { t: 'Drag-to-rearrange pages',   d: 'Page rail with thumbnails. Reorder, duplicate, add cover variants in seconds.' },
    { t: 'Live preview',              d: 'No "publish" step. Edit a price; the page redraws. Confidence by feedback.' },
  ];
  return (
    <section id="features" style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '80px 48px' }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 32, height: 1, background: 'var(--accent)' }} />
          <span>§ 03 / what's inside</span>
        </div>
        <h2 className="display" style={{ fontSize: 56, margin: '0 0 52px', maxWidth: 800 }}>
          More than a template tool.
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {features.map((f, i) => (
            <div key={f.t} style={{ background: 'var(--bg)', padding: '28px 24px', minHeight: 180, display: 'flex', flexDirection: 'column' }}>
              <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 14 }}>{String(i + 1).padStart(2, '0')}</div>
              <div className="display" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}>{f.t}</div>
              <div style={{ fontSize: 13, color: 'var(--fg-2)', lineHeight: 1.5, fontWeight: 300 }}>{f.d}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- CTA ---------- */
function CtaSection() {
  return (
    <section style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg)', position: 'relative', overflow: 'hidden' }}>
      <div className="gridbg" style={{ position: 'absolute', inset: 0, opacity: 0.6 }} />
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '110px 48px', position: 'relative', textAlign: 'center' }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 18 }}>§ 04 / get started</div>
        <h2 className="display" style={{ fontSize: 96, margin: '0 0 26px' }}>
          Ready to ship<br/>your <span className="acid">next drop?</span>
        </h2>
        <p style={{ fontSize: 17, color: 'var(--fg-2)', maxWidth: 540, margin: '0 auto 38px', lineHeight: 1.55, fontWeight: 300 }}>
          Free during private beta. No credit card. Run the live demo first — no signup, no email.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <a href="demos/instrument.html" className="mono caps cta-acid" style={{ background: 'var(--accent)', color: 'var(--bg)', padding: '16px 26px', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <PlayGlyph /> open the live demo
          </a>
          <a href="#" className="mono caps cta-line" style={{ border: '1px solid var(--rule-2)', padding: '16px 26px', fontSize: 12, color: 'var(--fg)' }}>
            ↵ start free account
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  return (
    <footer style={{ background: 'var(--bg-2)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '40px 48px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 22, height: 22, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
            <span className="display" style={{ fontSize: 16, fontWeight: 700 }}>produlog</span>
          </div>
          <div className="mono caps" style={{ display: 'flex', gap: 24, fontSize: 10, color: 'var(--fg-3)' }}>
            <a href="#">contact</a>
            <a href="#">privacy</a>
            <a href="#">terms</a>
            <a href="#">changelog</a>
          </div>
        </div>
        <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-4)' }}>
          <span>Produlog AB · Falkenberg / Stockholm · © {new Date().getFullYear()}</span>
          <span>build a8f3c2 · status all-good</span>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Root ---------- */
function App() {
  return (
    <div>
      <StatusBar />
      <Nav />
      <Hero />
      <ReplacesSection />
      <HowSection />
      <FeaturesSection />
      <CtaSection />
      <Footer />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
