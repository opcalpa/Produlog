/* global React, ReactDOM, PRODULOG_DEMO */
const { useState, useEffect, useRef, useMemo } = React;
const { brands, layouts } = window.PRODULOG_DEMO;

/* =========================================================================
   STUDIO — Warm modernist Produlog demo.
   Cream paper, sage rules, terracotta accent, Italiana display.
   ========================================================================= */

const TOUR = [
  { id: 'data',    title: 'I',   text: 'Your products live here. One database — every shelf, every spec, every photograph.' },
  { id: 'layout',  title: 'II',  text: 'Pick a layout. Four templates, each tuned the way a designer would tune them.' },
  { id: 'brand',   title: 'III', text: 'Apply your colors and typefaces. The catalog inherits them everywhere, no overrides.' },
  { id: 'cover',   title: 'IV',  text: 'Choose a cover. Three quietly confident options to begin with.' },
  { id: 'export',  title: 'V',   text: 'Send a PDF or a smart link. Update the data; the link always shows the latest.' },
];

const FONT_PAIRS = [
  { id: 'italiana', label: 'Italiana × Outfit',    display: "'Italiana', serif",          body: "'Outfit', sans-serif", weight: 400, italic: false, desc: 'Boutique · neoclassical' },
  { id: 'fraunces', label: 'Fraunces Italic',      display: "'Fraunces', serif",          body: "'Outfit', sans-serif", weight: 400, italic: true,  desc: 'Editorial · soft serif' },
  { id: 'outfit',   label: 'Outfit Light',         display: "'Outfit', sans-serif",       body: "'Outfit', sans-serif", weight: 300, italic: false, desc: 'Modern · airy sans' },
];

/* ------------------------------------------------------------------- */
/* Slim top bar                                                        */
/* ------------------------------------------------------------------- */
function TopBar({ view, onBack, onTour }) {
  return (
    <div style={{ borderBottom: '1px solid var(--rule)', padding: '20px 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--paper)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <span className="display" style={{ fontSize: 28, letterSpacing: '0.02em' }}>Produlog</span>
        <span className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)' }}>— a live demonstration</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {view === 'editor' && (
          <button onClick={onBack} className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)', padding: '10px 14px' }}>← Brands</button>
        )}
        <button onClick={onTour} className="mono caps" style={{ fontSize: 10, color: 'var(--ink)', padding: '10px 16px', border: '1px solid var(--rule-2)' }}>
          Take the tour
        </button>
        <button className="mono caps" style={{ fontSize: 10, color: 'var(--paper)', padding: '10px 16px', background: 'var(--ink)', marginLeft: 6 }}>
          Start free →
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- */
/* Intro                                                                */
/* ------------------------------------------------------------------- */
function Intro({ onPick }) {
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '80px 56px 120px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 80, alignItems: 'start', marginBottom: 80 }}>
          <div style={{ paddingTop: 8 }}>
            <div className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>Begin · Choose a sample brand</div>
          </div>
          <div>
            <h1 className="display" style={{ fontSize: 128, lineHeight: 0.92, margin: '0 0 36px', letterSpacing: '-0.005em', fontWeight: 400 }}>
              A quieter way<br/>
              to ship a<br/>
              <span style={{ fontFamily: "'Fraunces', serif", fontStyle: 'italic', color: 'var(--terra)' }}>catalog.</span>
            </h1>
            <p style={{ fontSize: 18, lineHeight: 1.55, color: 'var(--ink-2)', maxWidth: 540, margin: '0 0 56px', fontWeight: 300 }}>
              Produlog is the product database, image library, and catalog designer your studio always needed — one tool, no copy-paste, no Adobe. Pick a sample brand and play with the editor.
            </p>
          </div>
        </div>

        {/* Brand cards — row of 3 with generous space */}
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 18, paddingLeft: 4 }}>Three sample studios — open one ↓</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32 }}>
          {brands.map((b, i) => (
            <button key={b.id} onClick={() => onPick(i)}
              className="hov"
              style={{ background: 'transparent', padding: 0, textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
              <div style={{ aspectRatio: '3 / 4', position: 'relative', background: b.colors[1], overflow: 'hidden', marginBottom: 14, border: '1px solid var(--rule)' }}>
                <CoverPlate brand={b} style="a" mini />
              </div>
              <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>{String(i + 1).padStart(2, '0')} · {b.city}</div>
              <div className="display" style={{ fontSize: 30, fontWeight: 400, letterSpacing: '-0.005em', lineHeight: 1, marginBottom: 8 }}>{b.name}</div>
              <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5, fontWeight: 300 }}>{b.tagline}</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, paddingTop: 14, borderTop: '1px solid var(--rule)' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {b.colors.map((c) => (<span key={c} style={{ width: 16, height: 16, background: c, border: '1px solid rgba(0,0,0,0.08)' }} />))}
                </div>
                <span className="mono caps" style={{ fontSize: 10, color: 'var(--terra)' }}>Open studio →</span>
              </div>
            </button>
          ))}
        </div>

        {/* Quiet feature list */}
        <div style={{ marginTop: 120, borderTop: '1px solid var(--rule)' }}>
          <div className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)', padding: '20px 0' }}>The studio includes</div>
          {[
            { n: 'I',   t: 'A product database — properly',   d: 'Image-aware columns, smart category tags, search and filter. Built like a real database, edited like a spreadsheet.' },
            { n: 'II',  t: 'Catalogs already laid out',        d: 'Four templates carefully tuned by a designer. Drop your data in; the typography behaves.' },
            { n: 'III', t: 'Smart links instead of PDFs',      d: 'Share a link instead of attaching a file. Update a price; every viewer sees the latest immediately.' },
          ].map((f) => (
            <div key={f.n} style={{ display: 'grid', gridTemplateColumns: '80px 1fr 2fr', gap: 40, padding: '40px 0', borderBottom: '1px solid var(--rule)', alignItems: 'baseline' }}>
              <span className="mono caps" style={{ fontSize: 11, color: 'var(--sage)' }}>{f.n}</span>
              <div className="display" style={{ fontSize: 30, letterSpacing: '-0.005em', lineHeight: 1.05, fontWeight: 400 }}>{f.t}</div>
              <div style={{ fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.6, fontWeight: 300 }}>{f.d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- */
/* Editor                                                              */
/* ------------------------------------------------------------------- */
function Editor({ brand, tourStep, setTourStep }) {
  const [layout, setLayout] = useState('cards');
  const [coverStyle, setCoverStyle] = useState('a');
  const [accent, setAccent] = useState(brand.sampleColor);
  const [fontPair, setFontPair] = useState(FONT_PAIRS[0]);
  const [generating, setGenerating] = useState(false);
  const [generationMs, setGenerationMs] = useState(null);
  const previewRef = useRef(null);

  useEffect(() => {
    setGenerating(true);
    const start = performance.now();
    const t = setTimeout(() => {
      setGenerating(false);
      setGenerationMs(Math.round(performance.now() - start));
    }, 900);
    return () => clearTimeout(t);
  }, [brand.id]);

  const regen = (fn) => {
    setGenerating(true);
    fn?.();
    const start = performance.now();
    setTimeout(() => { setGenerating(false); setGenerationMs(Math.round(performance.now() - start)); }, 500);
  };

  return (
    <div style={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
      <DataPanel brand={brand} tourActive={tourStep === 0} />
      <div ref={previewRef} style={{ flex: 1, minWidth: 0, background: 'var(--paper-2)', overflow: 'auto', position: 'relative' }} className={generating ? 'gen-pulse' : ''}>
        <PreviewBar brand={brand} generating={generating} generationMs={generationMs} layout={layout} />
        <div style={{ padding: '40px 48px 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36, position: 'relative' }}>
          <CatalogPage isCover brand={brand} coverStyle={coverStyle} accent={accent} fontPair={fontPair} pageLabel="Cover" tourHi={tourStep === 3} />
          <CatalogPage brand={brand} layout="contents" accent={accent} fontPair={fontPair} pageNum="iii" pageLabel="Contents" />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="vi" pageLabel="Products / I" tourHi={tourStep === 1} />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="vii" pageLabel="Products / II" pageOffset={1} />
          <CatalogPage isBack brand={brand} accent={accent} fontPair={fontPair} pageLabel="Back" />
        </div>
      </div>
      <Inspector
        brand={brand}
        layout={layout} setLayout={(v) => regen(() => setLayout(v))}
        coverStyle={coverStyle} setCoverStyle={(v) => regen(() => setCoverStyle(v))}
        accent={accent} setAccent={(v) => regen(() => setAccent(v))}
        fontPair={fontPair} setFontPair={(v) => regen(() => setFontPair(v))}
        tourStep={tourStep}
      />
      {tourStep != null && <TourOverlay step={tourStep} setStep={setTourStep} onClose={() => setTourStep(null)} />}
    </div>
  );
}

function PreviewBar({ brand, generating, generationMs, layout }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'rgba(241,236,225,0.94)', backdropFilter: 'blur(8px)', borderBottom: '1px solid var(--rule)', padding: '14px 28px', display: 'flex', alignItems: 'center', gap: 16 }}>
      <span className="display" style={{ fontSize: 18 }}>{brand.name}</span>
      <span style={{ color: 'var(--ink-4)' }}>·</span>
      <span className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)' }}>{brand.issue}</span>
      <span style={{ color: 'var(--ink-4)' }}>·</span>
      <span className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)' }}>{layouts.find((l) => l.id === layout)?.name}</span>
      <span style={{ flex: 1 }} />
      {generating ? (
        <span className="mono" style={{ fontSize: 11, color: 'var(--terra)' }}>· rendering</span>
      ) : generationMs != null ? (
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>✓ {generationMs}ms · 5 pages</span>
      ) : null}
      <button className="mono caps" style={{ background: 'transparent', color: 'var(--ink)', border: '1px solid var(--rule-2)', padding: '8px 14px', fontSize: 10 }}>Smart link ↗</button>
      <button className="mono caps" style={{ background: 'var(--ink)', color: 'var(--paper)', border: 0, padding: '8px 14px', fontSize: 10 }}>Export PDF ↓</button>
    </div>
  );
}

/* ----- Data panel (left) — gentler vertical list --------------------- */
function DataPanel({ brand, tourActive }) {
  return (
    <div style={{ width: 400, flexShrink: 0, borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', background: 'var(--paper)' }}>
      <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="mono caps" style={{ fontSize: 10, color: 'var(--ink-3)' }}>Products</div>
          <div className="display" style={{ fontSize: 22, marginTop: 4 }}>{brand.rows.length} pieces in stock</div>
        </div>
        {tourActive && <span className="dot-num">1</span>}
      </div>
      <div style={{ flex: 1, overflow: 'auto' }}>
        {brand.rows.map((r, i) => (
          <div key={i} className="pick-row" style={{ padding: '16px 24px', borderBottom: '1px solid var(--rule)', display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 14, alignItems: 'baseline', transition: 'background 0.2s' }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', whiteSpace: 'nowrap' }}>{r[0]}</span>
            <div>
              <div className="display" style={{ fontSize: 17, marginBottom: 2 }}>{r[1]}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 300 }}>{r[2]} · {r[3]}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: 12, color: 'var(--terra)' }}>{r[5]}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ borderTop: '1px solid var(--rule)', padding: '16px 24px' }}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 10 }}>Library · {brand.rows.length * 3} photographs</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {brand.rows.slice(0, 6).map((_, i) => (
            <ProductSwatch key={i} brand={brand} index={i} compact />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----- Inspector ----------------------------------------------------- */
function Inspector({ brand, layout, setLayout, coverStyle, setCoverStyle, accent, setAccent, fontPair, setFontPair, tourStep }) {
  return (
    <div style={{ width: 300, flexShrink: 0, borderLeft: '1px solid var(--rule)', background: 'var(--paper)', display: 'flex', flexDirection: 'column' }}>
      <Section label="Layout" step={2} active={tourStep === 1}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {layouts.map((l) => (
            <button key={l.id} onClick={() => setLayout(l.id)}
              style={{ padding: 12, textAlign: 'left', border: '1px solid ' + (layout === l.id ? 'var(--ink)' : 'var(--rule)'), background: layout === l.id ? 'var(--ink)' : 'transparent', color: layout === l.id ? 'var(--paper)' : 'var(--ink)' }}>
              <LayoutGlyph id={l.id} active={layout === l.id} />
              <div className="display" style={{ fontSize: 16, marginTop: 8 }}>{l.name}</div>
              <div className="mono" style={{ fontSize: 9, opacity: 0.7, marginTop: 3, lineHeight: 1.4 }}>{l.desc}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section label="Brand" step={3} active={tourStep === 2}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 8 }}>Accent</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 18 }}>
          {[brand.colors[2], '#6b7a64', '#9c5328', '#4a4a4f', '#345b7a'].map((c) => (
            <button key={c} onClick={() => setAccent(c)}
              style={{ width: 32, height: 32, background: c, border: accent === c ? '2px solid var(--ink)' : '1px solid var(--rule)' }} />
          ))}
        </div>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 8 }}>Typeface</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FONT_PAIRS.map((f) => (
            <button key={f.id} onClick={() => setFontPair(f)}
              style={{ padding: '10px 12px', textAlign: 'left', border: '1px solid ' + (fontPair.id === f.id ? 'var(--ink)' : 'var(--rule)'), background: fontPair.id === f.id ? 'var(--paper-2)' : 'transparent', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontFamily: f.display, fontSize: 22, fontWeight: f.weight, fontStyle: f.italic ? 'italic' : 'normal', lineHeight: 1 }}>Aa</span>
              <span className="mono" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{f.desc}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section label="Cover" step={4} active={tourStep === 3} flex>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {['a', 'b', 'c'].map((s) => (
            <button key={s} onClick={() => setCoverStyle(s)}
              style={{ border: '1px solid ' + (coverStyle === s ? 'var(--ink)' : 'var(--rule)'), padding: 6, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', background: 'transparent' }}>
              <div style={{ width: 42, height: 56, background: brand.colors[1], position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
                <CoverPlate brand={brand} style={s} mini />
              </div>
              <div>
                <div className="display" style={{ fontSize: 16 }}>{s === 'a' ? 'Editorial' : s === 'b' ? 'Full bleed' : 'Studio mark'}</div>
                <div className="mono" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{s === 'a' ? 'Title + kicker' : s === 'b' ? 'Photo first' : 'Quietly marked'}</div>
              </div>
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({ label, step, active, children, flex }) {
  return (
    <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--rule)', flex: flex ? 1 : 'initial' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--ink)' }}>{label}</div>
        {active && <span className="dot-num">{step - 1}</span>}
      </div>
      {children}
    </div>
  );
}

function LayoutGlyph({ id, active }) {
  const c = active ? 'rgba(241,236,225,0.85)' : 'rgba(43,41,34,0.55)';
  if (id === 'cards')      return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="1" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="12" width="8" height="9" fill="none" stroke={c}/></svg>;
  if (id === 'editorial')  return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="14" fill="none" stroke={c}/><line x1="3" y1="17.5" x2="20" y2="17.5" stroke={c}/><line x1="3" y1="20" x2="14" y2="20" stroke={c}/></svg>;
  if (id === 'grid')       return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3].map(x => [0,1,2].map(y => <rect key={`${x}-${y}`} x={1 + x * 7.25} y={1 + y * 6.66} width="6.25" height="5.66" fill="none" stroke={c}/>))}</svg>;
  return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3,4,5].map(y => <line key={y} x1="1" y1={2 + y * 3.4} x2="29" y2={2 + y * 3.4} stroke={c}/>)}</svg>;
}

/* ----- Catalog pages (same paper, slightly different layouts) ------- */
function CatalogPage({ brand, layout, isCover, isBack, coverStyle, accent, fontPair, pageNum, pageLabel, pageOffset = 0, tourHi }) {
  const W = 546, H = 772;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 10 }}>{pageLabel}</div>
      <div className="paper-grain"
        style={{
          width: W, height: H, background: brand.colors[1], color: brand.colors[0],
          boxShadow: '0 1px 1px rgba(0,0,0,0.04), 0 18px 50px -16px rgba(0,0,0,0.15)',
          position: 'relative', overflow: 'hidden',
          border: tourHi ? '2px solid var(--terra)' : '1px solid rgba(0,0,0,0.06)',
          transition: 'border-color 0.3s',
          fontFamily: fontPair.body,
        }}
      >
        {isCover && <CoverPlate brand={brand} style={coverStyle || 'a'} fontPair={fontPair} />}
        {isBack && <BackPlate brand={brand} accent={accent} fontPair={fontPair} />}
        {!isCover && !isBack && layout === 'contents' && <ContentsPage brand={brand} fontPair={fontPair} accent={accent} />}
        {!isCover && !isBack && layout === 'cards' && <CardsLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'editorial' && <EditorialLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'grid' && <GridLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} />}
        {!isCover && !isBack && layout === 'table' && <TableLayout brand={brand} fontPair={fontPair} accent={accent} />}

        {pageNum && (
          <div className="mono" style={{ position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', fontSize: 9, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.2em' }}>{pageNum}</div>
        )}
        {!isCover && !isBack && (
          <div className="mono caps" style={{ position: 'absolute', top: 24, left: 30, right: 30, display: 'flex', justifyContent: 'space-between', fontSize: 8, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.18em' }}>
            <span>{brand.name}</span>
            <span>{brand.issue}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ContentsPage({ brand, fontPair, accent }) {
  const groups = useMemo(() => {
    const m = new Map();
    brand.rows.forEach((r) => m.set(r[2], (m.get(r[2]) || 0) + 1));
    return [...m.entries()];
  }, [brand]);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '88px 56px 60px' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', letterSpacing: '0.18em', marginBottom: 24 }}>Contents</div>
      <div style={{ fontFamily: fontPair.display, fontSize: 56, fontWeight: fontPair.weight, lineHeight: 0.98, letterSpacing: '-0.01em', marginBottom: 48, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>
        The pieces<br/>inside.
      </div>
      {groups.map(([cat, count], i) => (
        <div key={cat} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 18, alignItems: 'baseline', padding: '18px 0', borderBottom: `1px solid ${brand.colors[3]}33` }}>
          <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>{['I','II','III','IV','V','VI'][i] || (i + 1)}</span>
          <div>
            <div style={{ fontFamily: fontPair.display, fontSize: 26, letterSpacing: '-0.005em', fontWeight: fontPair.weight, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>{cat}</div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>{count} piece{count !== 1 ? 's' : ''}</div>
          </div>
          <span className="mono" style={{ fontSize: 12, color: accent }}>{String(6 + i * 2).padStart(2, '0')}</span>
        </div>
      ))}
    </div>
  );
}

function CardsLayout({ brand, fontPair, pageOffset, accent }) {
  const startIdx = pageOffset * 4;
  const items = brand.rows.slice(startIdx, startIdx + 4);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '76px 36px 56px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 22 }}>
        <div style={{ fontFamily: fontPair.display, fontSize: 34, fontWeight: fontPair.weight, letterSpacing: '-0.005em', fontStyle: fontPair.italic ? 'italic' : 'normal' }}>The collection</div>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{items.length} pieces</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, flex: 1 }}>
        {items.map((r, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
            <ProductSwatch brand={brand} index={startIdx + i} />
            <div style={{ marginTop: 12 }}>
              <div style={{ fontFamily: fontPair.display, fontSize: 18, fontWeight: fontPair.weight, letterSpacing: '-0.005em', fontStyle: fontPair.italic ? 'italic' : 'normal' }}>{r[1]}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2, fontWeight: 300 }}>{r[3]} · {r[4]}</div>
              <div className="mono" style={{ fontSize: 12, marginTop: 6, color: accent }}>{r[5]}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditorialLayout({ brand, fontPair, pageOffset, accent }) {
  const r = brand.rows[pageOffset] || brand.rows[0];
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '76px 40px 56px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: 9, color: accent, letterSpacing: '0.2em', marginBottom: 14 }}>{r[2]}</div>
      <div style={{ flex: 1, position: 'relative', marginBottom: 22 }}>
        <ProductSwatch brand={brand} index={pageOffset} big />
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 22 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: fontPair.display, fontSize: 42, fontWeight: fontPair.weight, letterSpacing: '-0.01em', lineHeight: 0.98, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>{r[1]}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 10, lineHeight: 1.6, maxWidth: 340, fontWeight: 300 }}>{r[3]}. {r[4] && `Available in ${r[4].toLowerCase()}.`} Designed and produced in {brand.city}.</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{r[0]}</div>
          <div style={{ fontFamily: fontPair.display, fontSize: 26, fontWeight: fontPair.weight, color: accent, marginTop: 6 }}>{r[5]}</div>
        </div>
      </div>
    </div>
  );
}

function GridLayout({ brand, fontPair, pageOffset }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '76px 28px 56px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 26, fontWeight: fontPair.weight, letterSpacing: '-0.005em', marginBottom: 18, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>Index</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
        {Array.from({ length: 16 }).map((_, i) => {
          const idx = (pageOffset * 16 + i) % brand.rows.length;
          return (
            <div key={i}>
              <ProductSwatch brand={brand} index={idx} compact />
              <div className="mono caps" style={{ fontSize: 8, color: 'var(--ink-3)', marginTop: 5, letterSpacing: '0.1em' }}>{brand.rows[idx][0]}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TableLayout({ brand, fontPair, accent }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '76px 32px 56px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 26, fontWeight: fontPair.weight, letterSpacing: '-0.005em', marginBottom: 18, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>Stocklist</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${brand.colors[0]}` }}>
            {brand.headers.slice(0, 6).map((h) => (
              <th key={h} className="mono caps" style={{ textAlign: 'left', padding: '8px 4px', fontSize: 8, color: 'var(--ink-3)', fontWeight: 400, letterSpacing: '0.1em' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {brand.rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${brand.colors[3]}33` }}>
              {r.slice(0, 6).map((c, j) => (
                <td key={j} style={{ padding: '9px 4px', fontFamily: j === 0 ? "'JetBrains Mono', monospace" : fontPair.body, fontSize: j === 0 ? 9 : 10, color: j === 5 ? accent : 'inherit' }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CoverPlate({ brand, style, mini, fontPair }) {
  const f = fontPair ? { fontFamily: fontPair.display, fontWeight: fontPair.weight, fontStyle: fontPair.italic ? 'italic' : 'normal' } : { fontFamily: 'Italiana, serif', fontWeight: 400 };
  if (style === 'b') {
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#fff',
        backgroundImage: `repeating-linear-gradient(135deg, ${brand.colors[2]} 0, ${brand.colors[2]} 10px, ${brand.colors[3]} 10px, ${brand.colors[3]} 20px)` }}>
        <div style={{ background: 'rgba(0,0,0,0.55)', padding: mini ? '10px 12px' : '32px 38px' }}>
          <div className="mono caps" style={{ fontSize: mini ? 7 : 10, opacity: 0.85, marginBottom: mini ? 4 : 12 }}>{brand.issue}</div>
          <div style={{ ...f, fontSize: mini ? 16 : 46, lineHeight: 0.95, letterSpacing: '-0.005em', whiteSpace: 'pre-line' }}>{brand.cover.title}</div>
        </div>
      </div>
    );
  }
  if (style === 'c') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '10px' : '40px', display: 'flex', flexDirection: 'column' }}>
        <div className="mono caps" style={{ fontSize: mini ? 7 : 10, opacity: 0.6 }}>{brand.city} — Est.</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ ...f, fontSize: mini ? 22 : 72, lineHeight: 0.92, letterSpacing: '-0.005em' }}>{brand.name.split(' ')[0]}</div>
          <div style={{ width: mini ? 16 : 56, height: mini ? 16 : 56, background: brand.colors[2], borderRadius: '50%' }} />
        </div>
        <div className="mono caps" style={{ fontSize: mini ? 7 : 9, opacity: 0.6, marginTop: mini ? 4 : 18 }}>{brand.issue}</div>
      </div>
    );
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '10px 12px' : '40px 44px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: mini ? 7 : 10, opacity: 0.6 }}>{brand.issue}</div>
      <div style={{ flex: 1 }} />
      <div style={{ ...f, fontSize: mini ? 20 : 66, lineHeight: 0.93, letterSpacing: '-0.01em', whiteSpace: 'pre-line', marginBottom: mini ? 4 : 16 }}>
        {brand.cover.title.split('\n').map((line, i) => (
          <div key={i} style={{ fontStyle: i === 0 ? 'normal' : 'italic', fontFamily: i === 1 ? "'Fraunces', serif" : 'inherit' }}>{line}</div>
        ))}
      </div>
      <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: mini ? 7 : 13, color: brand.colors[3], fontWeight: 300 }}>{brand.cover.sub}</div>
    </div>
  );
}

function BackPlate({ brand, fontPair }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[0], color: brand.colors[1], padding: '64px 48px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: fontPair.display, fontSize: 38, fontWeight: fontPair.weight, lineHeight: 1.05, letterSpacing: '-0.005em', fontStyle: 'italic' }}>
        Visit, write, or just<br/>say hello.
      </div>
      <div className="mono caps" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 36, fontSize: 9, opacity: 0.7 }}>
        <div><div>{brand.name}</div><div style={{ marginTop: 3 }}>{brand.city}</div></div>
        <div style={{ textAlign: 'right' }}><div>{brand.issue}</div><div style={{ marginTop: 3 }}>Produlog · {new Date().getFullYear()}</div></div>
      </div>
    </div>
  );
}

function ProductSwatch({ brand, index, compact, big }) {
  const product = brand.rows[index % brand.rows.length];
  if (!product) return null;
  const [, name, , , color] = product;
  const bg = ['#e8dcc8', '#d8c8ae', '#b8a888', '#9c8868', '#7c6850'][index % 5];
  const stripeColor = brand.colors[2];
  const letter = (name || '?').charAt(0).toUpperCase();
  return (
    <div style={{
      aspectRatio: '1 / 1', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden',
      backgroundImage: `repeating-linear-gradient(135deg, transparent 0, transparent 14px, rgba(0,0,0,0.06) 14px, rgba(0,0,0,0.06) 15px)`,
    }}>
      <span style={{ fontFamily: 'Italiana, serif', fontSize: big ? 110 : compact ? 18 : 32, color: stripeColor, opacity: 0.85, lineHeight: 1 }}>{letter}</span>
      {!compact && (
        <span className="mono caps" style={{ position: 'absolute', bottom: 6, left: 6, fontSize: 8, color: 'rgba(0,0,0,0.45)' }}>[ {product[0]} · {color || 'image'} ]</span>
      )}
    </div>
  );
}

function TourOverlay({ step, setStep, onClose }) {
  const item = TOUR[step] || TOUR[0];
  const positions = [
    { left: 416, top: 110 },
    { right: 316, top: 100 },
    { right: 316, top: 340 },
    { right: 316, top: 580 },
    { right: 16, top: 84 },
  ];
  const pos = positions[step] || positions[0];
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', ...pos, width: 340, background: 'var(--paper)', color: 'var(--ink)', padding: 22, pointerEvents: 'auto', border: '1px solid var(--ink)', boxShadow: '0 20px 40px -16px rgba(0,0,0,0.2)' }}>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--terra)', marginBottom: 10 }}>Chapter {item.title}</div>
        <div className="display" style={{ fontSize: 26, fontWeight: 400, lineHeight: 1.15, marginBottom: 14, letterSpacing: '-0.005em' }}>{item.text}</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>{step + 1} / {TOUR.length}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={onClose} className="mono caps" style={{ color: 'var(--ink-3)', fontSize: 10 }}>Skip</button>
            {step < TOUR.length - 1 ? (
              <button onClick={() => setStep(step + 1)} className="mono caps" style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '8px 14px', fontSize: 10 }}>Next →</button>
            ) : (
              <button onClick={onClose} className="mono caps" style={{ background: 'var(--terra)', color: '#fff', padding: '8px 14px', fontSize: 10 }}>Try it →</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [view, setView] = useState('intro');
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
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <TopBar view={view} onBack={() => setView('intro')} onTour={() => { if (view === 'intro') { setBrandIdx(0); setView('editor'); setTimeout(() => setTourStep(0), 1100); } else { setTourStep(0); } }} />
      {view === 'intro'
        ? <Intro onPick={(i) => { setBrandIdx(i); setView('editor'); }} />
        : <Editor brand={brand} tourStep={tourStep} setTourStep={setTourStep} />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
