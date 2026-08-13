/* global React, ReactDOM, PRODULOG_DEMO */
const { useState, useEffect, useRef, useMemo } = React;
const { brands, layouts } = window.PRODULOG_DEMO;

/* =========================================================================
   ATELIER — Editorial-sharpened Produlog demo
   ========================================================================= */

const TOUR = [
  { id: 'data',    title: '01 — Your data',           text: 'Every product, fabric, price — one place. Edit the spreadsheet, watch the catalog redraw.' },
  { id: 'layout',  title: '02 — Choose a template',   text: 'Four catalog layouts, each tuned for a job. Switch them as easily as switching slides.' },
  { id: 'brand',   title: '03 — Apply your brand',    text: 'Colors and typefaces flow through every page. No fiddling with masters.' },
  { id: 'cover',   title: '04 — Set the cover',       text: 'Three covers to start. Type a kicker, drop a logo, done.' },
  { id: 'export',  title: '05 — Ship it',             text: 'Press export. PDF, or a smart link you can update without re-sending.' },
];

const FONT_PAIRS = [
  { id: 'fraunces',   label: 'Fraunces × Inter',     display: "'Fraunces', serif", body: "'Inter', sans-serif", weight: 400, italic: true },
  { id: 'serifbold',  label: 'Fraunces SemiBold',    display: "'Fraunces', serif", body: "'Inter', sans-serif", weight: 600, italic: false },
  { id: 'sansonly',   label: 'Inter Display',        display: "'Inter', sans-serif", body: "'Inter', sans-serif", weight: 500, italic: false },
];

/* ----- Top masthead ---------------------------------------------------- */
function Masthead({ onTour, view, onBack }) {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  return (
    <div style={{ borderBottom: '1px solid var(--rule)', background: 'var(--paper)' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: 44 }}>
        <div className="caps mono" style={{ fontSize: 10, color: 'var(--ink-3)', padding: '0 16px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', minWidth: 200 }}>
          {today}
        </div>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', position: 'relative' }}>
          <div className="marquee-track caps mono" style={{ fontSize: 10, color: 'var(--ink-4)' }}>
            {Array(2).fill(null).map((_, i) => (
              <React.Fragment key={i}>
                <span>Produlog — A live demonstration</span>
                <span>·</span>
                <span>Data, designed.</span>
                <span>·</span>
                <span>From spreadsheet to catalog in under a minute</span>
                <span>·</span>
                <span>No Adobe, no PowerPoint</span>
                <span>·</span>
                <span>Press T for guided tour</span>
                <span>·</span>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="caps mono" style={{ fontSize: 10, color: 'var(--ink-3)', padding: '0 16px', borderLeft: '1px solid var(--rule)', display: 'flex', alignItems: 'center' }}>
          {view === 'editor' ? <button onClick={onBack} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit' }}>← Brands</button> : 'No. 26.06'}
        </div>
      </div>
      <div style={{ borderTop: '1px solid var(--rule)', background: 'var(--paper)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: '14px 16px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <span className="serif" style={{ fontSize: 30, fontWeight: 500, letterSpacing: '-0.025em', lineHeight: 1 }}>Produlog</span>
            <span className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)' }}>Live public demonstration</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onTour} className="caps mono" style={{ fontSize: 10, color: 'var(--ink)', background: 'transparent', border: '1px solid var(--rule-2)', padding: '8px 14px', cursor: 'pointer' }}>
              Take the guided tour →
            </button>
            <button className="caps mono" style={{ fontSize: 10, color: 'var(--paper)', background: 'var(--ink)', border: '1px solid var(--ink)', padding: '8px 14px', cursor: 'pointer' }}>
              Start free account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----- Intro / brand picker ------------------------------------------- */
function Intro({ onPick }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', padding: '40px 56px 80px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div className="caps mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 18 }}>Begin / Choose a sample brand</div>
        <h1 className="serif fade-up" style={{ fontSize: 92, lineHeight: 0.96, fontWeight: 350, letterSpacing: '-0.035em', margin: '0 0 24px', maxWidth: 980 }}>
          From a row in a spreadsheet to a <em style={{ fontStyle: 'italic', fontWeight: 400 }}>catalog you'd actually send</em> — in <span style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '0 10px', fontStyle: 'normal' }}>under a minute.</span>
        </h1>
        <p style={{ fontSize: 16, lineHeight: 1.55, color: 'var(--ink-2)', maxWidth: 620, margin: '0 0 56px' }} className="fade-up">
          Produlog is the spreadsheet, image library, and catalog designer your brand never had. Pick a sample brand below and play with the live editor — no signup, no email.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 28, marginTop: 8 }}>
          {brands.map((b, i) => (
            <button
              key={b.id}
              onClick={() => onPick(i)}
              className="fade-up"
              style={{
                animationDelay: `${0.05 + i * 0.06}s`,
                background: 'var(--paper)',
                border: '1px solid var(--rule)',
                padding: 0,
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = 'var(--ink)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.borderColor = 'var(--rule)'; }}
            >
              {/* Cover preview */}
              <div style={{ aspectRatio: '3 / 4', background: b.colors[1], position: 'relative', overflow: 'hidden', borderBottom: '1px solid var(--rule)' }}>
                <CoverPlate brand={b} style="a" mini />
              </div>
              <div style={{ padding: '14px 16px 18px' }}>
                <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>{b.issue} · {b.city}</div>
                <div className="serif" style={{ fontSize: 22, fontWeight: 450, letterSpacing: '-0.02em' }}>{b.name}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 4 }}>{b.tagline}</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {b.colors.map((c) => (<span key={c} style={{ width: 14, height: 14, background: c, border: '1px solid rgba(0,0,0,0.1)' }} />))}
                  </div>
                  <span className="caps mono" style={{ fontSize: 10, color: 'var(--ink)' }}>Open →</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 80, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 56 }}>
          {[
            { n: '01', t: 'Your product DB, finally',     d: 'A real database that handles images, variants, and fabric tags — not just text columns.' },
            { n: '02', t: 'Catalogs that already look right', d: 'Four templates pre-tuned by designers. Plug your data in and the typography stays correct.' },
            { n: '03', t: 'Update once, push anywhere',   d: 'Edit a price; every PDF and shared link reflects it. No more re-attaching files in email.' },
          ].map((f) => (
            <div key={f.n}>
              <div className="caps mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 10 }}>{f.n}</div>
              <div className="serif" style={{ fontSize: 22, fontWeight: 450, letterSpacing: '-0.015em', marginBottom: 6 }}>{f.t}</div>
              <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>{f.d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----- Editor view ---------------------------------------------------- */
function Editor({ brand, onTour, tourStep, setTourStep }) {
  const [layout, setLayout] = useState('cards');
  const [coverStyle, setCoverStyle] = useState('a');
  const [accent, setAccent] = useState(brand.sampleColor);
  const [fontPair, setFontPair] = useState(FONT_PAIRS[0]);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [generationMs, setGenerationMs] = useState(null);
  const previewRef = useRef(null);

  useEffect(() => {
    // First-time generate animation when entering
    setGenerating(true);
    setGenerated(false);
    const start = performance.now();
    const t = setTimeout(() => {
      setGenerating(false);
      setGenerated(true);
      setGenerationMs(Math.round(performance.now() - start));
    }, 900);
    return () => clearTimeout(t);
  }, [brand.id]);

  const regenerate = (next) => {
    setGenerating(true);
    next?.();
    const start = performance.now();
    setTimeout(() => {
      setGenerating(false);
      setGenerationMs(Math.round(performance.now() - start));
    }, 600);
  };

  return (
    <div style={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
      {/* LEFT — data sidebar */}
      <DataSidebar brand={brand} tourActive={tourStep === 0} />

      {/* CENTER — catalog preview */}
      <div ref={previewRef} style={{ flex: 1, minWidth: 0, background: 'var(--paper-2)', overflow: 'auto', position: 'relative' }}>
        <PreviewToolbar
          brand={brand}
          generationMs={generationMs}
          generating={generating}
          layout={layout}
        />
        <div style={{ padding: '32px 40px 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, position: 'relative' }}>
          {generating && <div className="gen-sweep" />}

          <CatalogPage isCover brand={brand} coverStyle={coverStyle} accent={accent} fontPair={fontPair} pageNum="" pageLabel="Cover" tourHi={tourStep === 3} />
          <CatalogPage brand={brand} layout="contents" accent={accent} fontPair={fontPair} pageNum="03" pageLabel="Contents" />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="06" pageLabel="Products / I" tourHi={tourStep === 1} />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="07" pageLabel="Products / II" pageOffset={1} />
          <CatalogPage isBack brand={brand} accent={accent} fontPair={fontPair} pageNum="" pageLabel="Back" />
        </div>
      </div>

      {/* RIGHT — control dock */}
      <ControlDock
        brand={brand}
        layout={layout}
        setLayout={(v) => regenerate(() => setLayout(v))}
        coverStyle={coverStyle}
        setCoverStyle={(v) => regenerate(() => setCoverStyle(v))}
        accent={accent}
        setAccent={(v) => regenerate(() => setAccent(v))}
        fontPair={fontPair}
        setFontPair={(v) => regenerate(() => setFontPair(v))}
        onTour={onTour}
        tourStep={tourStep}
      />

      {tourStep != null && <TourOverlay step={tourStep} setStep={setTourStep} onClose={() => setTourStep(null)} />}
    </div>
  );
}

/* ----- Preview toolbar bar above pages -------------------------------- */
function PreviewToolbar({ brand, generationMs, generating, layout }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'rgba(247,243,234,0.92)', backdropFilter: 'blur(8px)', borderBottom: '1px solid var(--rule)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 24px', fontSize: 11, color: 'var(--ink-3)' }} className="mono">
        <span className="caps" style={{ color: 'var(--ink)' }}>{brand.name}</span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span className="caps">{brand.issue}</span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span className="caps">Layout: {layouts.find((l) => l.id === layout)?.name}</span>
        <span style={{ flex: 1 }} />
        {generating ? (
          <span style={{ color: 'var(--accent)', animation: 'count-flicker 0.5s infinite alternate' }}>● regenerating</span>
        ) : generationMs != null ? (
          <span>✓ rendered in <strong style={{ color: 'var(--ink)' }}>{generationMs}ms</strong></span>
        ) : null}
        <span style={{ opacity: 0.4 }}>·</span>
        <button className="caps" style={{ background: 'var(--ink)', color: 'var(--paper)', border: 0, padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 10 }}>
          Export PDF ↓
        </button>
      </div>
    </div>
  );
}

/* ----- Data sidebar / table panel ------------------------------------- */
function DataSidebar({ brand, tourActive }) {
  const [hoverRow, setHoverRow] = useState(null);
  return (
    <div style={{ width: 380, borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', flexShrink: 0, background: 'var(--paper)' }}>
      <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)' }}>Product database</div>
          <div className="serif" style={{ fontSize: 17, fontWeight: 500, letterSpacing: '-0.01em', marginTop: 2 }}>{brand.rows.length} products · {brand.headers.length} fields</div>
        </div>
        {tourActive && <span className="hotspot-dot">1</span>}
      </div>

      <div style={{ flex: 1, overflow: 'auto' }}>
        {/* Quasi-spreadsheet rendering */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr>
              {brand.headers.slice(0, 4).map((h) => (
                <th key={h} className="caps mono" style={{ textAlign: 'left', fontSize: 9, color: 'var(--ink-3)', fontWeight: 400, padding: '8px 10px', borderBottom: '1px solid var(--rule)', background: 'var(--paper-2)', position: 'sticky', top: 0 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {brand.rows.map((r, i) => (
              <tr
                key={i}
                className="pick-row"
                onMouseEnter={() => setHoverRow(i)}
                onMouseLeave={() => setHoverRow(null)}
                style={{ background: hoverRow === i ? 'var(--paper-2)' : 'transparent', cursor: 'default', transition: 'background 0.15s' }}
              >
                {r.slice(0, 4).map((c, j) => (
                  <td key={j} style={{ padding: '10px', borderBottom: '1px solid var(--rule)', verticalAlign: 'top' }}>
                    {j === 0 ? <span className="mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>{c}</span> :
                     j === 1 ? <span className="serif" style={{ fontSize: 13, color: 'var(--ink)' }}>{c}</span> :
                     <span style={{ fontSize: 11, color: 'var(--ink-2)' }}>{c}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Image library */}
      <div style={{ borderTop: '1px solid var(--rule)', padding: '12px 18px' }}>
        <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 8 }}>Image library · {brand.rows.length * 3} files</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {brand.rows.slice(0, 6).map((r, i) => (
            <ProductSwatch key={i} brand={brand} index={i} compact />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----- Control dock --------------------------------------------------- */
function ControlDock({ brand, layout, setLayout, coverStyle, setCoverStyle, accent, setAccent, fontPair, setFontPair, onTour, tourStep }) {
  return (
    <div style={{ width: 280, flexShrink: 0, background: 'var(--paper)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column' }}>
      <Section title="Layout" step={1} active={tourStep === 1}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {layouts.map((l) => (
            <button
              key={l.id}
              onClick={() => setLayout(l.id)}
              style={{
                background: layout === l.id ? 'var(--ink)' : 'transparent',
                color: layout === l.id ? 'var(--paper)' : 'var(--ink)',
                border: layout === l.id ? '1px solid var(--ink)' : '1px solid var(--rule)',
                padding: '12px 10px',
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
              }}
            >
              <LayoutGlyph id={l.id} active={layout === l.id} />
              <div className="serif" style={{ fontSize: 14, marginTop: 8 }}>{l.name}</div>
              <div className="mono" style={{ fontSize: 9, opacity: 0.65, marginTop: 2, lineHeight: 1.3 }}>{l.desc}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Brand" step={2} active={tourStep === 2}>
        <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>Accent color</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {[brand.colors[2], '#1f3a2f', '#3a3a3a', '#7c4a2b', '#345b7a'].map((c) => (
            <button key={c} onClick={() => setAccent(c)}
              style={{ width: 32, height: 32, background: c, border: accent === c ? '2px solid var(--ink)' : '1px solid var(--rule)', cursor: 'pointer', padding: 0 }} />
          ))}
        </div>
        <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>Typeface</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FONT_PAIRS.map((f) => (
            <button key={f.id} onClick={() => setFontPair(f)}
              style={{
                background: fontPair.id === f.id ? 'var(--paper-2)' : 'transparent',
                border: '1px solid ' + (fontPair.id === f.id ? 'var(--ink)' : 'var(--rule)'),
                padding: '8px 10px', textAlign: 'left', cursor: 'pointer',
              }}>
              <div style={{ fontFamily: f.display, fontSize: 18, fontWeight: f.weight, fontStyle: f.italic ? 'italic' : 'normal' }}>Aa</div>
              <div className="mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginTop: 2 }}>{f.label}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Cover" step={3} active={tourStep === 3} flex>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {['a', 'b', 'c'].map((s) => (
            <button key={s} onClick={() => setCoverStyle(s)}
              style={{ border: '1px solid ' + (coverStyle === s ? 'var(--ink)' : 'var(--rule)'),
                       background: 'var(--paper)', padding: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
              <div style={{ width: 40, height: 54, background: brand.colors[1], position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
                <CoverPlate brand={brand} style={s} mini />
              </div>
              <div>
                <div className="serif" style={{ fontSize: 13 }}>{s === 'a' ? 'Editorial' : s === 'b' ? 'Block' : 'Stamp'}</div>
                <div className="mono" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{s === 'a' ? 'Display + kicker' : s === 'b' ? 'Photo full-bleed' : 'Mark in corner'}</div>
              </div>
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({ title, step, active, children, flex }) {
  return (
    <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)', flex: flex ? 1 : 'initial' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="caps mono" style={{ fontSize: 10, color: 'var(--ink)' }}>{title}</div>
        {active && <span className="hotspot-dot">{step + 1}</span>}
      </div>
      {children}
    </div>
  );
}

/* ----- Tiny layout glyphs in the dock -------------------------------- */
function LayoutGlyph({ id, active }) {
  const c = active ? 'rgba(247,243,234,0.8)' : 'rgba(0,0,0,0.55)';
  if (id === 'cards')      return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="1" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="12" width="8" height="9" fill="none" stroke={c}/></svg>;
  if (id === 'editorial')  return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="14" fill="none" stroke={c}/><line x1="3" y1="17.5" x2="20" y2="17.5" stroke={c}/><line x1="3" y1="20" x2="14" y2="20" stroke={c}/></svg>;
  if (id === 'grid')       return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3].map(x => [0,1,2].map(y => <rect key={`${x}-${y}`} x={1 + x * 7.25} y={1 + y * 6.66} width="6.25" height="5.66" fill="none" stroke={c}/>))}</svg>;
  return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3,4,5].map(y => <line key={y} x1="1" y1={2 + y * 3.4} x2="29" y2={2 + y * 3.4} stroke={c}/>)}</svg>;
}

/* ----- Product image swatch — striped placeholder ----------------------*/
function ProductSwatch({ brand, index, compact, big }) {
  const product = brand.rows[index % brand.rows.length];
  if (!product) return null;
  const [, name, , , color] = product;
  const bg = ['#e8dcc8', '#d8c8ae', '#b8a888', '#9c8868', '#7c6850'][index % 5];
  const stripeColor = brand.colors[2];
  const letter = (name || '?').charAt(0).toUpperCase();
  return (
    <div style={{
      aspectRatio: '1 / 1', background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden',
      backgroundImage: `repeating-linear-gradient(135deg, transparent 0, transparent 14px, rgba(0,0,0,0.06) 14px, rgba(0,0,0,0.06) 15px)`,
    }}>
      <span style={{
        fontFamily: 'Fraunces, serif',
        fontSize: big ? 96 : compact ? 18 : 32,
        fontStyle: 'italic',
        color: stripeColor,
        opacity: 0.85,
      }}>{letter}</span>
      {!compact && (
        <span className="mono" style={{
          position: 'absolute', bottom: 6, left: 6,
          fontSize: 8, color: 'rgba(0,0,0,0.45)',
          textTransform: 'uppercase', letterSpacing: '0.1em',
        }}>[ {product[0]} · {color || 'image'} ]</span>
      )}
    </div>
  );
}

/* ----- Cover plate -------------------------------------------------- */
function CoverPlate({ brand, style, mini }) {
  const f = { fontFamily: 'Fraunces, serif', fontWeight: 400 };
  if (style === 'b') {
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#fff',
        backgroundImage: `repeating-linear-gradient(135deg, ${brand.colors[2]} 0, ${brand.colors[2]} 10px, ${brand.colors[3]} 10px, ${brand.colors[3]} 20px)` }}>
        <div style={{ background: 'rgba(0,0,0,0.55)', padding: mini ? '10px 12px' : '30px 36px' }}>
          <div className="caps mono" style={{ fontSize: mini ? 7 : 10, opacity: 0.85, marginBottom: mini ? 4 : 12 }}>{brand.issue}</div>
          <div style={{ ...f, fontSize: mini ? 16 : 44, lineHeight: 0.95, letterSpacing: '-0.02em', fontStyle: 'italic', whiteSpace: 'pre-line' }}>{brand.cover.title}</div>
        </div>
      </div>
    );
  }
  if (style === 'c') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '10px' : '36px', display: 'flex', flexDirection: 'column' }}>
        <div className="caps mono" style={{ fontSize: mini ? 7 : 10, opacity: 0.6 }}>{brand.city} — Est.</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ ...f, fontSize: mini ? 22 : 64, lineHeight: 0.92, letterSpacing: '-0.04em' }}>{brand.name.split(' ')[0]}</div>
          <div style={{ width: mini ? 16 : 56, height: mini ? 16 : 56, background: brand.colors[2], borderRadius: '50%' }} />
        </div>
        <div className="caps mono" style={{ fontSize: mini ? 7 : 9, opacity: 0.6, marginTop: mini ? 4 : 18 }}>{brand.issue}</div>
      </div>
    );
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '10px 12px' : '36px 40px', display: 'flex', flexDirection: 'column' }}>
      <div className="caps mono" style={{ fontSize: mini ? 7 : 10, opacity: 0.6 }}>{brand.issue}</div>
      <div style={{ flex: 1 }} />
      <div style={{ ...f, fontSize: mini ? 18 : 58, lineHeight: 0.93, letterSpacing: '-0.035em', whiteSpace: 'pre-line', marginBottom: mini ? 4 : 14 }}>
        {brand.cover.title.split('\n').map((line, i) => (
          <div key={i} style={{ fontStyle: i === 0 ? 'normal' : 'italic' }}>{line}</div>
        ))}
      </div>
      <div style={{ fontFamily: 'Inter, sans-serif', fontSize: mini ? 7 : 13, color: brand.colors[3] }}>{brand.cover.sub}</div>
    </div>
  );
}

/* ----- Catalog page renderer ----------------------------------------- */
function CatalogPage({ brand, layout, isCover, isBack, coverStyle, accent, fontPair, pageNum, pageLabel, pageOffset = 0, tourHi }) {
  // A4 portrait ≈ 210×297mm. We render at scaled px (1mm ≈ 2.6 px for fit).
  const W = 546; // ~210mm * 2.6
  const H = 772; // ~297mm * 2.6
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
      <div className="caps mono" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 8 }}>{pageLabel}</div>
      <div
        className="paper-grain"
        style={{
          width: W, height: H, background: brand.colors[1], color: brand.colors[0],
          boxShadow: '0 1px 1px rgba(0,0,0,0.04), 0 16px 40px -16px rgba(0,0,0,0.12)',
          position: 'relative', overflow: 'hidden',
          border: tourHi ? '2px solid var(--accent)' : '1px solid rgba(0,0,0,0.06)',
          transition: 'border-color 0.3s',
        }}
      >
        {isCover && <CoverPlate brand={brand} style={coverStyle || 'a'} />}
        {isBack && <BackPlate brand={brand} accent={accent} fontPair={fontPair} />}
        {!isCover && !isBack && layout === 'contents' && <ContentsPage brand={brand} fontPair={fontPair} />}
        {!isCover && !isBack && layout === 'cards' && <CardsLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'editorial' && <EditorialLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'grid' && <GridLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} />}
        {!isCover && !isBack && layout === 'table' && <TableLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}

        {/* page number */}
        {pageNum && (
          <div style={{ position: 'absolute', bottom: 18, left: 0, right: 0, textAlign: 'center', fontSize: 9, color: brand.colors[3], opacity: 0.7, fontFamily: 'JetBrains Mono, monospace', letterSpacing: '0.15em' }}>
            — {pageNum} —
          </div>
        )}
        {/* running head */}
        {!isCover && !isBack && (
          <div style={{ position: 'absolute', top: 22, left: 28, right: 28, display: 'flex', justifyContent: 'space-between', fontSize: 8, color: brand.colors[3], opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.15em', fontFamily: 'JetBrains Mono, monospace' }}>
            <span>{brand.name}</span>
            <span>{brand.issue}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ----- Layout: Contents ---------------------------------------------- */
function ContentsPage({ brand, fontPair }) {
  const groups = useMemo(() => {
    const m = new Map();
    brand.rows.forEach((r) => {
      const cat = r[2];
      m.set(cat, (m.get(cat) || 0) + 1);
    });
    return [...m.entries()];
  }, [brand]);

  return (
    <div style={{ position: 'absolute', inset: 0, padding: '88px 44px 60px', display: 'flex', flexDirection: 'column' }}>
      <div className="caps" style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: brand.colors[3], letterSpacing: '0.18em', marginBottom: 14 }}>Contents</div>
      <div style={{ fontFamily: fontPair.display, fontSize: 48, fontWeight: fontPair.weight, lineHeight: 0.96, letterSpacing: '-0.03em', marginBottom: 40, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>
        Inside this<br/>issue.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {groups.map(([cat, count], i) => (
          <div key={cat} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: `1px solid ${brand.colors[3]}33`, padding: '14px 0' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: brand.colors[3] }}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: 400, letterSpacing: '-0.02em' }}>{cat}</span>
              <span style={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', color: brand.colors[3] }}>{count} products</span>
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <span style={{ flex: 1, borderTop: `1px dotted ${brand.colors[3]}66`, width: 80 }} />
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>{String(6 + i * 2).padStart(2, '0')}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----- Layout: Cards (3x2) ------------------------------------------- */
function CardsLayout({ brand, fontPair, pageOffset, accent }) {
  const startIdx = pageOffset * 6;
  const items = brand.rows.slice(startIdx, startIdx + 6);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 32px 50px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ fontFamily: fontPair.display, fontSize: 30, fontWeight: 400, letterSpacing: '-0.02em', fontStyle: fontPair.italic ? 'italic' : 'normal' }}>The collection</div>
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: brand.colors[3], textTransform: 'uppercase', letterSpacing: '0.1em' }}>{items.length} pieces</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, flex: 1 }}>
        {items.map((r, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
            <ProductSwatch brand={brand} index={startIdx + i} />
            <div style={{ marginTop: 8 }}>
              <div style={{ fontFamily: fontPair.display, fontSize: 13, fontWeight: 500, letterSpacing: '-0.01em' }}>{r[1]}</div>
              <div style={{ fontSize: 10, color: brand.colors[3], marginTop: 1 }}>{r[3]} · {r[4]}</div>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, marginTop: 3, color: accent }}>{r[5]}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----- Layout: Editorial (1 product) --------------------------------- */
function EditorialLayout({ brand, fontPair, pageOffset, accent }) {
  const r = brand.rows[pageOffset] || brand.rows[0];
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 36px 50px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: accent, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 10 }}>{r[2]}</div>
      <div style={{ flex: 1, position: 'relative' }}>
        <ProductSwatch brand={brand} index={pageOffset} big />
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 18, gap: 22 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: fontPair.display, fontSize: 36, fontWeight: 400, letterSpacing: '-0.025em', lineHeight: 1, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>{r[1]}</div>
          <div style={{ fontSize: 11, color: brand.colors[3], marginTop: 8, lineHeight: 1.5, maxWidth: 320 }}>
            {r[3]}. {r[4] && `Available in ${r[4].toLowerCase()}.`} Designed and produced in {brand.city}, finished by hand.
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: brand.colors[3], textTransform: 'uppercase', letterSpacing: '0.1em' }}>{r[0]}</div>
          <div style={{ fontFamily: fontPair.display, fontSize: 24, fontWeight: 400, color: accent, marginTop: 4 }}>{r[5]}</div>
        </div>
      </div>
    </div>
  );
}

/* ----- Layout: Grid (4x4 tight) -------------------------------------- */
function GridLayout({ brand, fontPair, pageOffset }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 24px 50px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: 400, letterSpacing: '-0.02em', marginBottom: 16 }}>Index</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {Array.from({ length: 16 }).map((_, i) => {
          const idx = (pageOffset * 16 + i) % brand.rows.length;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
              <ProductSwatch brand={brand} index={idx} compact />
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 8, color: brand.colors[3], marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{brand.rows[idx][0]}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----- Layout: Table -------------------------------------------------- */
function TableLayout({ brand, fontPair, pageOffset, accent }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 28px 50px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: 400, letterSpacing: '-0.02em', marginBottom: 16 }}>Stocklist</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${brand.colors[0]}` }}>
            {brand.headers.slice(0, 6).map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '6px 4px', fontSize: 8, textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'JetBrains Mono, monospace', color: brand.colors[3], fontWeight: 400 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {brand.rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${brand.colors[3]}33` }}>
              {r.slice(0, 6).map((c, j) => (
                <td key={j} style={{ padding: '8px 4px', fontFamily: j === 0 ? 'JetBrains Mono, monospace' : fontPair.body, fontSize: j === 0 ? 9 : 10, color: j === 5 ? accent : 'inherit' }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ----- Back cover ---------------------------------------------------- */
function BackPlate({ brand, accent, fontPair }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[0], color: brand.colors[1], padding: '60px 44px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: fontPair.display, fontSize: 32, fontWeight: 400, lineHeight: 1.05, letterSpacing: '-0.025em', fontStyle: 'italic' }}>
        Visit, write, or just say hello.
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 30, fontFamily: 'JetBrains Mono, monospace', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', opacity: 0.7 }}>
        <div>
          <div>{brand.name}</div>
          <div style={{ marginTop: 3 }}>{brand.city}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div>{brand.issue}</div>
          <div style={{ marginTop: 3 }}>Produlog · {new Date().getFullYear()}</div>
        </div>
      </div>
    </div>
  );
}

/* ----- Tour overlay --------------------------------------------------- */
function TourOverlay({ step, setStep, onClose }) {
  const item = TOUR[step] || TOUR[0];
  const positions = [
    { left: 380 + 16, top: 90 },           // data
    { right: 280 + 16, top: 110 },         // layout
    { right: 280 + 16, top: 330 },         // brand
    { right: 280 + 16, top: 540 },         // cover
    { right: 16, top: 50 },                // export
  ];
  const pos = positions[step] || positions[0];
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{
        position: 'absolute', ...pos, width: 320,
        background: 'var(--ink)', color: 'var(--paper)', padding: 18,
        pointerEvents: 'auto', boxShadow: '0 20px 40px -12px rgba(0,0,0,0.4)',
      }} className="fade-up">
        <div className="caps mono" style={{ fontSize: 9, opacity: 0.6, marginBottom: 8 }}>{item.title}</div>
        <div className="serif" style={{ fontSize: 22, fontWeight: 400, letterSpacing: '-0.015em', lineHeight: 1.2, marginBottom: 10, fontStyle: 'italic' }}>{item.text}</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
          <div className="mono" style={{ fontSize: 10, opacity: 0.5 }}>{step + 1} / {TOUR.length}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={onClose} className="caps mono" style={{ background: 'transparent', border: 0, color: 'var(--ink-4)', fontSize: 9, cursor: 'pointer' }}>Skip</button>
            {step < TOUR.length - 1 ? (
              <button onClick={() => setStep(step + 1)} className="caps mono" style={{ background: 'var(--paper)', color: 'var(--ink)', border: 0, padding: '6px 12px', fontSize: 9, cursor: 'pointer' }}>Next →</button>
            ) : (
              <button onClick={onClose} className="caps mono" style={{ background: 'var(--accent)', color: '#fff', border: 0, padding: '6px 12px', fontSize: 9, cursor: 'pointer' }}>Try it yourself</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----- Root app ------------------------------------------------------- */
function App() {
  const [view, setView] = useState('intro'); // 'intro' | 'editor'
  const [brandIdx, setBrandIdx] = useState(0);
  const [tourStep, setTourStep] = useState(null);

  const brand = brands[brandIdx];

  useEffect(() => {
    function onKey(e) {
      if (e.key.toLowerCase() === 't' && view === 'editor') setTourStep(0);
      if (e.key === 'Escape') setTourStep(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', '--brand-accent': brand.sampleColor }}>
      <Masthead view={view} onTour={() => setTourStep(0)} onBack={() => setView('intro')} />
      {view === 'intro'
        ? <Intro onPick={(i) => { setBrandIdx(i); setView('editor'); }} />
        : <Editor brand={brand} onTour={() => setTourStep(0)} tourStep={tourStep} setTourStep={setTourStep} />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
