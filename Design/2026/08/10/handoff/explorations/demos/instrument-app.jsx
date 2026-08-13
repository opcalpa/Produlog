/* global React, ReactDOM, PRODULOG_DEMO */
const { useState, useEffect, useRef, useMemo } = React;
const { brands, layouts } = window.PRODULOG_DEMO;

/* =========================================================================
   INSTRUMENT — Precision / data-tool Produlog demo
   Dark workshop chrome wrapping a warm paper catalog preview.
   ========================================================================= */

const TOUR = [
  { id: 'data',    title: 'data layer',     text: '8 products, 7 fields, 24 images — your single source of truth. Edit a cell, watch every catalog re-render.' },
  { id: 'layout',  title: 'render presets', text: 'Four layouts, each a designer-vetted preset. Toggle to redraw — no resize wrestling.' },
  { id: 'brand',   title: 'brand tokens',   text: 'Accent color and typeface flow through every page, header, and price. Tokens, not overrides.' },
  { id: 'cover',   title: 'cover variants', text: 'Three covers compiled and ready. Pick one and the rest of the document inherits the system.' },
  { id: 'export',  title: 'export',         text: 'PDF or smart link. Update a price tomorrow; the same link always shows the latest.' },
];

const FONT_PAIRS = [
  { id: 'fraunces',   label: 'Fraunces',          display: "'Fraunces', serif",      body: "'Inter Tight', sans-serif", weight: 400, italic: true,  desc: 'Editorial · serif display' },
  { id: 'tight',      label: 'Inter Tight Bold',  display: "'Inter Tight', sans",    body: "'Inter Tight', sans-serif", weight: 800, italic: false, desc: 'Modern · neo-grotesque' },
  { id: 'mono',       label: 'JetBrains Mono',    display: "'JetBrains Mono', mono", body: "'Inter Tight', sans-serif", weight: 500, italic: false, desc: 'Industrial · monospace' },
];

/* ------------------------------------------------------------------- */
/* Top status bar — observability vibe                                 */
/* ------------------------------------------------------------------- */
function StatusBar({ view, onBack, brand }) {
  const [t, setT] = useState(performance.now());
  useEffect(() => {
    const id = setInterval(() => setT(performance.now()), 600);
    return () => clearInterval(id);
  }, []);
  const sessionMs = Math.floor(t);
  return (
    <div className="mono" style={{ borderBottom: '1px solid var(--rule)', background: 'var(--bg-2)', fontSize: 11, color: 'var(--fg-2)' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
          <span className="dot" />
          <span className="caps acid" style={{ fontSize: 10 }}>produlog</span>
          <span style={{ color: 'var(--fg-4)' }}>v2.4.0</span>
        </div>
        <div style={{ padding: '0 14px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--fg-3)' }}>session</span>
          <span>{String(Math.floor(sessionMs / 1000)).padStart(3, '0')}.{String(sessionMs % 1000).padStart(3, '0')}s</span>
        </div>
        <div style={{ padding: '0 14px', borderRight: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--fg-3)' }}>workspace</span>
          <span>{brand ? brand.id : '—'}</span>
        </div>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
          <div className="marquee-track caps" style={{ fontSize: 10, color: 'var(--fg-4)' }}>
            {Array(2).fill(null).map((_, i) => (
              <React.Fragment key={i}>
                <span>· public demo build · no signup · sandboxed data ·</span>
                <span>· render engine v2 · streaming PDF · cloud-synced ·</span>
                <span>· press T for guided walkthrough ·</span>
              </React.Fragment>
            ))}
          </div>
        </div>
        {view === 'editor' && (
          <button onClick={onBack} style={{ padding: '0 14px', borderLeft: '1px solid var(--rule)', color: 'var(--fg-2)' }}>← brands</button>
        )}
        <div style={{ padding: '0 14px', borderLeft: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--fg-3)' }}>
          <span>build a8f3c2</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- */
/* Intro — terminal-flavored hero                                       */
/* ------------------------------------------------------------------- */
function Intro({ onPick, onTour }) {
  return (
    <div style={{ flex: 1, overflow: 'auto', position: 'relative' }} className="gridbg">
      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '64px 48px 96px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 80, alignItems: 'start' }}>
          {/* Left — pitch */}
          <div>
            <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="dot" />
              <span>/ public_demo · catalog generator</span>
            </div>
            <h1 className="display" style={{ fontSize: 100, lineHeight: 0.92, margin: '0 0 28px', letterSpacing: '-0.05em' }}>
              Spreadsheet<br/>
              in.<br/>
              <span className="acid">Catalog out.</span>
            </h1>
            <p style={{ fontSize: 17, lineHeight: 1.55, color: 'var(--fg-2)', maxWidth: 480, margin: '0 0 36px' }}>
              Produlog is the product database, image library, and catalog designer fused into one tool. No Adobe, no PowerPoint, no copy-paste. Pick a sample brand, drive the editor, render a PDF in under a minute.
            </p>
            <div style={{ display: 'flex', gap: 10, marginBottom: 56 }}>
              <button onClick={onTour} className="mono caps" style={{ background: 'var(--accent)', color: 'var(--bg)', padding: '12px 18px', fontSize: 11, fontWeight: 600 }}>
                ▶ run guided demo
              </button>
              <button className="mono caps" style={{ border: '1px solid var(--rule-2)', padding: '12px 18px', fontSize: 11, color: 'var(--fg)' }}>
                ↵ start free account
              </button>
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--fg-3)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', rowGap: 4, columnGap: 16 }}>
                <span className="caps">price</span><span style={{ color: 'var(--fg-2)' }}>free during private beta</span>
                <span className="caps">stack</span><span style={{ color: 'var(--fg-2)' }}>cloud DB · vector PDF · smart links</span>
                <span className="caps">audience</span><span style={{ color: 'var(--fg-2)' }}>brand founders, studios, indie makers</span>
                <span className="caps">replaces</span><span style={{ color: 'var(--fg-2)' }}>excel + powerpoint + dropbox</span>
              </div>
            </div>
          </div>

          {/* Right — brand pickers */}
          <div>
            <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', marginBottom: 14 }}>$ produlog open --sample &lt;brand&gt;</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {brands.map((b, i) => (
                <button
                  key={b.id}
                  onClick={() => onPick(i)}
                  className="pick"
                  style={{
                    background: 'var(--bg-2)',
                    border: '1px solid var(--rule)',
                    padding: 0,
                    textAlign: 'left',
                    display: 'flex',
                    transition: 'all 0.18s',
                  }}
                >
                  <div style={{ width: 84, background: b.colors[1], position: 'relative', flexShrink: 0, borderRight: '1px solid var(--rule)' }}>
                    <CoverPlate brand={b} style="a" mini />
                  </div>
                  <div style={{ padding: '14px 18px', flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 6 }}>
                      <span className="display" style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.02em' }}>{b.name}</span>
                      <span className="mono caps" style={{ fontSize: 9, color: 'var(--accent)', whiteSpace: 'nowrap', marginTop: 4 }}>→ open</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--fg-2)', marginBottom: 10, lineHeight: 1.4 }}>{b.tagline}</div>
                    <div className="mono" style={{ fontSize: 10, color: 'var(--fg-3)', display: 'flex', gap: 14 }}>
                      <span>products: {b.rows.length}</span>
                      <span>fields: {b.headers.length}</span>
                      <span>images: {b.rows.length * 3}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--fg-3)', marginTop: 16, lineHeight: 1.6 }}>
              <span style={{ color: 'var(--accent)' }}>$</span> Each sample is a fully editable copy. Nothing you do persists.<br/>
              <span style={{ color: 'var(--accent)' }}>$</span> Press <kbd style={{ background: 'var(--bg-3)', padding: '2px 6px', fontFamily: 'inherit', border: '1px solid var(--rule-2)' }}>T</kbd> in the editor to run the guided tour.
            </div>
          </div>
        </div>

        {/* Feature triplet */}
        <div style={{ marginTop: 100, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, background: 'var(--rule)', border: '1px solid var(--rule)' }}>
          {[
            { n: '01', t: 'Database, not spreadsheet', d: 'Image columns, variant fields, smart category tags. Sortable, filterable, queryable.', stat: '— 1 source of truth' },
            { n: '02', t: 'Catalogs already laid out', d: 'Four designer-tuned templates. Typography stays correct no matter the data shape.', stat: '— 4 layouts × 3 covers' },
            { n: '03', t: 'Smart links',               d: 'Share a URL instead of a PDF. Update a price; every viewer sees the latest immediately.', stat: '— always current' },
          ].map((f) => (
            <div key={f.n} style={{ background: 'var(--bg)', padding: '32px 28px' }}>
              <div className="mono caps" style={{ fontSize: 10, color: 'var(--accent)', marginBottom: 16 }}>{f.n} ·</div>
              <div className="display" style={{ fontSize: 26, fontWeight: 700, marginBottom: 10, letterSpacing: '-0.025em' }}>{f.t}</div>
              <div style={{ fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.55, marginBottom: 14 }}>{f.d}</div>
              <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{f.stat}</div>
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
function Editor({ brand: srcBrand, tourStep, setTourStep }) {
  const [layout, setLayout] = useState('cards');
  const [coverStyle, setCoverStyle] = useState('a');
  const [accent, setAccent] = useState(srcBrand.sampleColor);
  const [fontPair, setFontPair] = useState(FONT_PAIRS[0]);
  const [generating, setGenerating] = useState(false);
  const [generationMs, setGenerationMs] = useState(null);
  const [showScan, setShowScan] = useState(false);
  const [liveRows, setLiveRows] = useState(srcBrand.rows);
  const [liveCover, setLiveCover] = useState(srcBrand.cover);
  const [recentEditAt, setRecentEditAt] = useState(null);
  const previewRef = useRef(null);

  // Brand object passed downstream uses our live (editable) rows.
  const brand = useMemo(() => ({ ...srcBrand, rows: liveRows, cover: liveCover }), [srcBrand, liveRows, liveCover]);

  // When the source brand changes (user picks a different sample), reset.
  useEffect(() => {
    setLiveRows(srcBrand.rows);
    setLiveCover(srcBrand.cover);
    setAccent(srcBrand.sampleColor);
  }, [srcBrand.id]);

  const editCell = (rowIdx, colIdx, value) => {
    setLiveRows((rows) => rows.map((r, i) => i === rowIdx ? r.map((c, j) => j === colIdx ? value : c) : r));
    setRecentEditAt(performance.now());
    regen();
  };
  const editCoverTitle = (value) => { setLiveCover((c) => ({ ...c, title: value })); setRecentEditAt(performance.now()); regen(); };

  useEffect(() => {
    setGenerating(true); setShowScan(true);
    const start = performance.now();
    const t = setTimeout(() => {
      setGenerating(false);
      setGenerationMs(Math.round(performance.now() - start));
      setTimeout(() => setShowScan(false), 200);
    }, 850);
    return () => clearTimeout(t);
  }, [srcBrand.id]);

  const regen = (fn) => {
    setGenerating(true); setShowScan(true);
    fn?.();
    const start = performance.now();
    setTimeout(() => {
      setGenerating(false);
      setGenerationMs(Math.round(performance.now() - start));
      setTimeout(() => setShowScan(false), 200);
    }, 500);
  };

  return (
    <div style={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
      <DataPanel brand={brand} tourActive={tourStep === 0} onEditCell={editCell} recentEditAt={recentEditAt} />
      <div ref={previewRef} style={{ flex: 1, minWidth: 0, background: 'var(--bg)', overflow: 'auto', position: 'relative' }} className="gridbg">
        <PreviewBar brand={brand} generating={generating} generationMs={generationMs} layout={layout} />
        <div style={{ padding: '32px 40px 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, position: 'relative' }}>
          {showScan && <div className="scanline" />}
          <CatalogPage isCover brand={brand} coverStyle={coverStyle} accent={accent} fontPair={fontPair} pageLabel="01 cover" tourHi={tourStep === 3} />
          <CatalogPage brand={brand} layout="contents" accent={accent} fontPair={fontPair} pageNum="03" pageLabel="03 contents" />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="06" pageLabel={`06 products / i`} tourHi={tourStep === 1} />
          <CatalogPage brand={brand} layout={layout} accent={accent} fontPair={fontPair} pageNum="07" pageLabel="07 products / ii" pageOffset={1} />
          <CatalogPage isBack brand={brand} accent={accent} fontPair={fontPair} pageLabel="back" />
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

/* ----- Preview top bar ----------------------------------------------- */
function PreviewBar({ brand, generating, generationMs, layout }) {
  return (
    <div className="mono" style={{ position: 'sticky', top: 0, zIndex: 10, background: 'rgba(10,10,12,0.92)', backdropFilter: 'blur(10px)', borderBottom: '1px solid var(--rule)', fontSize: 11 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 24px' }}>
        <span style={{ color: 'var(--fg-3)' }}>doc</span>
        <span>{brand.id}.catalog</span>
        <span style={{ color: 'var(--fg-4)' }}>/</span>
        <span style={{ color: 'var(--fg-3)' }}>layout</span>
        <span>{layout}</span>
        <span style={{ color: 'var(--fg-4)' }}>/</span>
        <span style={{ color: 'var(--fg-3)' }}>format</span>
        <span>A4 / portrait</span>
        <span style={{ flex: 1 }} />
        {generating ? (
          <span className="acid">● rendering…</span>
        ) : generationMs != null ? (
          <span style={{ color: 'var(--fg-2)' }}>✓ {generationMs}ms · {brand.rows.length} products · 5 pages</span>
        ) : null}
        <span style={{ color: 'var(--fg-4)' }}>|</span>
        <button className="caps acid-bg" style={{ padding: '6px 14px', fontSize: 10, fontWeight: 600 }}>↓ export pdf</button>
        <button className="caps" style={{ padding: '6px 14px', fontSize: 10, color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>⌘k share link</button>
      </div>
    </div>
  );
}

/* ----- Editable cell --------------------------------------------------*/
function EditableCell({ value, onCommit, style, className }) {
  const ref = useRef(null);
  const commit = () => {
    const v = ref.current?.textContent?.trim() ?? '';
    if (v !== value) onCommit(v);
  };
  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); ref.current?.blur(); }
        if (e.key === 'Escape') { ref.current.textContent = value; ref.current.blur(); }
      }}
      onFocus={(e) => {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(e.target);
        sel.removeAllRanges(); sel.addRange(range);
      }}
      className={className}
      style={{
        ...style,
        outline: 'none',
        cursor: 'text',
        borderRadius: 2,
        padding: '1px 4px',
        margin: '-1px -4px',
        transition: 'background 0.15s, box-shadow 0.15s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(212,237,31,0.06)'; e.currentTarget.style.boxShadow = '0 0 0 1px rgba(212,237,31,0.3)'; }}
      onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) { e.currentTarget.style.background = ''; e.currentTarget.style.boxShadow = ''; } }}
    >
      {value}
    </span>
  );
}

/* ----- Data panel (left) — code-listing style ------------------------ */
function DataPanel({ brand, tourActive, onEditCell, recentEditAt }) {
  const [hoverRow, setHoverRow] = useState(null);
  const [justEditedAt, setJustEditedAt] = useState(null);
  useEffect(() => {
    if (!recentEditAt) return;
    setJustEditedAt(recentEditAt);
    const t = setTimeout(() => setJustEditedAt(null), 1400);
    return () => clearTimeout(t);
  }, [recentEditAt]);

  return (
    <div style={{ width: 380, flexShrink: 0, borderRight: '1px solid var(--rule)', background: 'var(--bg-2)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>tables / products</div>
          <div className="display" style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{brand.rows.length} rows · {brand.headers.length} cols</div>
        </div>
        {tourActive ? <Pip n={1} /> : justEditedAt ? <span className="mono caps acid" style={{ fontSize: 9 }}>● live</span> : null}
      </div>
      <div className="mono caps" style={{ padding: '6px 14px', borderBottom: '1px solid var(--rule)', fontSize: 8, color: 'var(--fg-3)', display: 'flex', gap: 10 }}>
        <span style={{ width: 16 }}>#</span>
        <span style={{ width: 60 }}>sku</span>
        <span style={{ flex: 1 }}>product</span>
        <span style={{ width: 50, textAlign: 'right' }}>price</span>
      </div>
      <div className="mono" style={{ flex: 1, overflow: 'auto', fontSize: 11 }}>
        {brand.rows.map((r, i) => (
          <div
            key={i}
            className="row-hover"
            onMouseEnter={() => setHoverRow(i)}
            onMouseLeave={() => setHoverRow(null)}
            style={{ padding: '8px 14px', borderBottom: '1px solid var(--rule)', display: 'grid', gridTemplateColumns: '16px 60px 1fr 50px', gap: 10, alignItems: 'center', transition: 'background 0.15s', background: hoverRow === i ? 'var(--bg-3)' : 'transparent' }}
          >
            <span style={{ color: 'var(--fg-4)' }}>{String(i + 1).padStart(2, '0')}</span>
            <EditableCell value={r[0]} onCommit={(v) => onEditCell(i, 0, v)} className="acid" style={{ color: 'var(--accent)' }} />
            <EditableCell value={r[1]} onCommit={(v) => onEditCell(i, 1, v)} style={{ color: 'var(--fg)' }} />
            <EditableCell value={r[5]} onCommit={(v) => onEditCell(i, 5, v)} style={{ color: 'var(--fg-3)', textAlign: 'right', display: 'inline-block', minWidth: 30 }} />
          </div>
        ))}
      </div>
      {/* Image library */}
      <div style={{ borderTop: '1px solid var(--rule)', padding: '12px 16px', background: 'var(--bg)' }}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>image_library/</span>
          <span style={{ color: 'var(--fg-4)' }}>{brand.rows.length * 3} files</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 3 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductSwatch key={i} brand={brand} index={i} compact />
          ))}
        </div>
      </div>
    </div>
  );
}

function Pip({ n }) {
  return <span className="acid-bg mono" style={{ width: 18, height: 18, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600 }}>{n}</span>;
}

/* ----- Inspector (right) --------------------------------------------- */
function Inspector({ brand, layout, setLayout, coverStyle, setCoverStyle, accent, setAccent, fontPair, setFontPair, tourStep }) {
  return (
    <div style={{ width: 300, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column' }}>
      <Block label="render preset" step={2} active={tourStep === 1}>
        <div className="mono" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {layouts.map((l) => (
            <button key={l.id} onClick={() => setLayout(l.id)}
              style={{ padding: 8, border: '1px solid ' + (layout === l.id ? 'var(--accent)' : 'var(--rule)'), background: layout === l.id ? 'rgba(212,237,31,0.08)' : 'transparent', color: 'var(--fg)', textAlign: 'left' }}>
              <LayoutGlyph id={l.id} color={layout === l.id ? 'var(--accent)' : 'var(--fg-3)'} />
              <div className="display caps" style={{ fontSize: 11, fontWeight: 600, marginTop: 6, color: layout === l.id ? 'var(--accent)' : 'var(--fg)' }}>{l.name}</div>
              <div style={{ fontSize: 9, color: 'var(--fg-3)', marginTop: 2, lineHeight: 1.35 }}>{l.desc}</div>
            </button>
          ))}
        </div>
      </Block>

      <Block label="brand tokens" step={3} active={tourStep === 2}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>--accent</div>
        <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
          {[brand.colors[2], '#1f3a2f', '#a64545', '#345b7a', '#704530'].map((c) => (
            <button key={c} onClick={() => setAccent(c)}
              style={{ width: 30, height: 30, background: c, border: accent === c ? '2px solid var(--accent)' : '1px solid var(--rule-2)' }} />
          ))}
        </div>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>--font-display</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FONT_PAIRS.map((f) => (
            <button key={f.id} onClick={() => setFontPair(f)}
              style={{ padding: '8px 10px', textAlign: 'left', border: '1px solid ' + (fontPair.id === f.id ? 'var(--accent)' : 'var(--rule)'), background: fontPair.id === f.id ? 'rgba(212,237,31,0.05)' : 'transparent' }}>
              <span style={{ fontFamily: f.display, fontSize: 16, fontWeight: f.weight, fontStyle: f.italic ? 'italic' : 'normal' }}>Aa</span>
              <span className="mono" style={{ fontSize: 9, color: 'var(--fg-3)', marginLeft: 8 }}>{f.desc}</span>
            </button>
          ))}
        </div>
      </Block>

      <Block label="cover variants" step={4} active={tourStep === 3} flex>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {['a', 'b', 'c'].map((s) => (
            <button key={s} onClick={() => setCoverStyle(s)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 4, border: '1px solid ' + (coverStyle === s ? 'var(--accent)' : 'var(--rule)'), background: 'transparent' }}>
              <div style={{ width: 36, height: 50, background: brand.colors[1], position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
                <CoverPlate brand={brand} style={s} mini />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div className="display" style={{ fontSize: 12, fontWeight: 600 }}>{s === 'a' ? 'editorial' : s === 'b' ? 'block' : 'stamp'}</div>
                <div className="mono" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{s === 'a' ? 'serif kicker' : s === 'b' ? 'full bleed' : 'mark + mark'}</div>
              </div>
              {coverStyle === s && <span className="acid mono caps" style={{ fontSize: 9, marginLeft: 'auto' }}>active</span>}
            </button>
          ))}
        </div>
      </Block>

      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)', background: 'var(--bg-3)' }} className="mono">
        <div className="caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6 }}>doc stats</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 3, fontSize: 10, color: 'var(--fg-2)' }}>
          <span>pages</span><span>5</span>
          <span>products</span><span>{brand.rows.length}</span>
          <span>weight (pdf)</span><span>~{1.2 + brand.rows.length * 0.08 | 0}MB</span>
          <span>share link</span><span className="acid">/c/{brand.id}-04</span>
        </div>
      </div>
    </div>
  );
}

function Block({ label, step, active, children, flex }) {
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', flex: flex ? 1 : 'initial' }}>
      <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg)', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span><span style={{ color: 'var(--fg-4)' }}>§</span> {label}</span>
        {active && <Pip n={step} />}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------- */
/* Catalog page renderer — warm paper, same as atelier so the PRINT
   side stays beautiful regardless of the tool's chrome.              */
/* ------------------------------------------------------------------- */
function CatalogPage({ brand, layout, isCover, isBack, coverStyle, accent, fontPair, pageNum, pageLabel, pageOffset = 0, tourHi }) {
  const W = 546;
  const H = 772;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{pageLabel}</div>
      <div
        className="paper-grain"
        style={{
          width: W, height: H, background: brand.colors[1], color: brand.colors[0],
          boxShadow: tourHi
            ? `0 0 0 2px var(--accent), 0 16px 40px -16px rgba(0,0,0,0.4)`
            : `0 16px 40px -16px rgba(0,0,0,0.5)`,
          position: 'relative', overflow: 'hidden',
          fontFamily: fontPair.body,
        }}
      >
        {isCover && <CoverPlate brand={brand} style={coverStyle || 'a'} />}
        {isBack && <BackPlate brand={brand} accent={accent} fontPair={fontPair} />}
        {!isCover && !isBack && layout === 'contents' && <ContentsPage brand={brand} fontPair={fontPair} />}
        {!isCover && !isBack && layout === 'cards' && <CardsLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'editorial' && <EditorialLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}
        {!isCover && !isBack && layout === 'grid' && <GridLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} />}
        {!isCover && !isBack && layout === 'table' && <TableLayout brand={brand} fontPair={fontPair} pageOffset={pageOffset} accent={accent} />}

        {pageNum && (
          <div className="mono" style={{ position: 'absolute', bottom: 18, left: 0, right: 0, textAlign: 'center', fontSize: 9, color: 'var(--ink-3)', letterSpacing: '0.15em' }}>— {pageNum} —</div>
        )}
        {!isCover && !isBack && (
          <div className="mono caps" style={{ position: 'absolute', top: 22, left: 28, right: 28, display: 'flex', justifyContent: 'space-between', fontSize: 8, color: 'var(--ink-3)', letterSpacing: '0.15em' }}>
            <span>{brand.name}</span>
            <span>{brand.issue}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ContentsPage({ brand, fontPair }) {
  const groups = useMemo(() => {
    const m = new Map();
    brand.rows.forEach((r) => m.set(r[2], (m.get(r[2]) || 0) + 1));
    return [...m.entries()];
  }, [brand]);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '88px 44px 60px' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)', letterSpacing: '0.18em', marginBottom: 14 }}>Contents</div>
      <div style={{ fontFamily: fontPair.display, fontSize: 48, fontWeight: fontPair.weight, lineHeight: 0.96, letterSpacing: '-0.03em', marginBottom: 40, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>
        Inside this<br/>issue.
      </div>
      {groups.map(([cat, count], i) => (
        <div key={cat} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: '1px solid var(--rule-paper)', padding: '14px 0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>{String(i + 1).padStart(2, '0')}</span>
            <span style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: 500, letterSpacing: '-0.02em' }}>{cat}</span>
            <span className="mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>{count} products</span>
          </div>
          <span className="mono" style={{ fontSize: 11 }}>{String(6 + i * 2).padStart(2, '0')}</span>
        </div>
      ))}
    </div>
  );
}

function CardsLayout({ brand, fontPair, pageOffset, accent }) {
  const startIdx = pageOffset * 6;
  const items = brand.rows.slice(startIdx, startIdx + 6);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 32px 50px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ fontFamily: fontPair.display, fontSize: 30, fontWeight: fontPair.weight, letterSpacing: '-0.025em', fontStyle: fontPair.italic ? 'italic' : 'normal' }}>The collection</div>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{items.length} pieces</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, flex: 1 }}>
        {items.map((r, i) => (
          <div key={i}>
            <ProductSwatch brand={brand} index={startIdx + i} />
            <div style={{ marginTop: 8 }}>
              <div style={{ fontFamily: fontPair.display, fontSize: 13, fontWeight: 600, letterSpacing: '-0.01em' }}>{r[1]}</div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 1 }}>{r[3]} · {r[4]}</div>
              <div className="mono" style={{ fontSize: 11, marginTop: 3, color: accent }}>{r[5]}</div>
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
    <div style={{ position: 'absolute', inset: 0, padding: '60px 36px 50px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: 9, color: accent, letterSpacing: '0.18em', marginBottom: 10 }}>{r[2]}</div>
      <div style={{ flex: 1, position: 'relative' }}>
        <ProductSwatch brand={brand} index={pageOffset} big />
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 18, gap: 22 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: fontPair.display, fontSize: 36, fontWeight: fontPair.weight, letterSpacing: '-0.03em', lineHeight: 1, fontStyle: fontPair.italic ? 'italic' : 'normal' }}>{r[1]}</div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 8, lineHeight: 1.5, maxWidth: 320 }}>{r[3]}. {r[4] && `Available in ${r[4].toLowerCase()}.`} Designed and produced in {brand.city}.</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="mono caps" style={{ fontSize: 9, color: 'var(--ink-3)' }}>{r[0]}</div>
          <div style={{ fontFamily: fontPair.display, fontSize: 24, fontWeight: fontPair.weight, color: accent, marginTop: 4 }}>{r[5]}</div>
        </div>
      </div>
    </div>
  );
}

function GridLayout({ brand, fontPair, pageOffset }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 24px 50px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: fontPair.weight, letterSpacing: '-0.02em', marginBottom: 16 }}>Index</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {Array.from({ length: 16 }).map((_, i) => {
          const idx = (pageOffset * 16 + i) % brand.rows.length;
          return (
            <div key={i}>
              <ProductSwatch brand={brand} index={idx} compact />
              <div className="mono caps" style={{ fontSize: 8, color: 'var(--ink-3)', marginTop: 4, letterSpacing: '0.1em' }}>{brand.rows[idx][0]}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TableLayout({ brand, fontPair, pageOffset, accent }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 28px 50px' }}>
      <div style={{ fontFamily: fontPair.display, fontSize: 22, fontWeight: fontPair.weight, letterSpacing: '-0.02em', marginBottom: 16 }}>Stocklist</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${brand.colors[0]}` }}>
            {brand.headers.slice(0, 6).map((h) => (
              <th key={h} className="mono caps" style={{ textAlign: 'left', padding: '6px 4px', fontSize: 8, color: 'var(--ink-3)', fontWeight: 400 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {brand.rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--rule-paper)' }}>
              {r.slice(0, 6).map((c, j) => (
                <td key={j} style={{ padding: '8px 4px', fontFamily: j === 0 ? "'JetBrains Mono', monospace" : fontPair.body, fontSize: j === 0 ? 9 : 10, color: j === 5 ? accent : 'inherit' }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CoverPlate({ brand, style, mini }) {
  const f = { fontFamily: 'Fraunces, serif', fontWeight: 400 };
  if (style === 'b') {
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#fff',
        backgroundImage: `repeating-linear-gradient(135deg, ${brand.colors[2]} 0, ${brand.colors[2]} 10px, ${brand.colors[3]} 10px, ${brand.colors[3]} 20px)` }}>
        <div style={{ background: 'rgba(0,0,0,0.55)', padding: mini ? '6px 8px' : '30px 36px' }}>
          <div className="mono caps" style={{ fontSize: mini ? 6 : 10, opacity: 0.85, marginBottom: mini ? 2 : 12 }}>{brand.issue}</div>
          <div style={{ ...f, fontSize: mini ? 11 : 44, lineHeight: 0.95, letterSpacing: '-0.02em', fontStyle: 'italic', whiteSpace: 'pre-line' }}>{brand.cover.title}</div>
        </div>
      </div>
    );
  }
  if (style === 'c') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '6px 8px' : '36px', display: 'flex', flexDirection: 'column' }}>
        <div className="mono caps" style={{ fontSize: mini ? 6 : 10, opacity: 0.6 }}>{brand.city}</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ ...f, fontSize: mini ? 14 : 64, lineHeight: 0.92, letterSpacing: '-0.04em' }}>{brand.name.split(' ')[0]}</div>
          <div style={{ width: mini ? 10 : 56, height: mini ? 10 : 56, background: brand.colors[2], borderRadius: '50%' }} />
        </div>
        <div className="mono caps" style={{ fontSize: mini ? 6 : 9, opacity: 0.6, marginTop: mini ? 3 : 18 }}>{brand.issue}</div>
      </div>
    );
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[1], color: brand.colors[0], padding: mini ? '6px 8px' : '36px 40px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: mini ? 6 : 10, opacity: 0.6 }}>{brand.issue}</div>
      <div style={{ flex: 1 }} />
      <div style={{ ...f, fontSize: mini ? 11 : 58, lineHeight: 0.93, letterSpacing: '-0.035em', whiteSpace: 'pre-line', marginBottom: mini ? 2 : 14 }}>
        {brand.cover.title.split('\n').map((line, i) => (
          <div key={i} style={{ fontStyle: i === 0 ? 'normal' : 'italic' }}>{line}</div>
        ))}
      </div>
      <div style={{ fontFamily: 'Inter Tight, sans-serif', fontSize: mini ? 5 : 13, color: brand.colors[3] }}>{brand.cover.sub}</div>
    </div>
  );
}

function BackPlate({ brand, fontPair }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[0], color: brand.colors[1], padding: '60px 44px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: fontPair.display, fontSize: 32, fontWeight: fontPair.weight, lineHeight: 1.05, letterSpacing: '-0.025em', fontStyle: fontPair.italic ? 'italic' : 'normal' }}>
        Visit, write, or just say hello.
      </div>
      <div className="mono caps" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 30, fontSize: 9, opacity: 0.7 }}>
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

/* ----- Product swatch ------------------------------------------------ */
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
      <span style={{ fontFamily: 'Fraunces, serif', fontSize: big ? 96 : compact ? 18 : 32, fontStyle: 'italic', color: stripeColor, opacity: 0.85 }}>{letter}</span>
      {!compact && (
        <span className="mono caps" style={{ position: 'absolute', bottom: 6, left: 6, fontSize: 8, color: 'rgba(0,0,0,0.45)' }}>[ {product[0]} · {color || 'image'} ]</span>
      )}
    </div>
  );
}

/* ----- Layout glyphs ------------------------------------------------- */
function LayoutGlyph({ id, color }) {
  const c = color;
  if (id === 'cards')      return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="1" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="12" width="8" height="9" fill="none" stroke={c}/></svg>;
  if (id === 'editorial')  return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="14" fill="none" stroke={c}/><line x1="3" y1="17.5" x2="20" y2="17.5" stroke={c}/><line x1="3" y1="20" x2="14" y2="20" stroke={c}/></svg>;
  if (id === 'grid')       return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3].map(x => [0,1,2].map(y => <rect key={`${x}-${y}`} x={1 + x * 7.25} y={1 + y * 6.66} width="6.25" height="5.66" fill="none" stroke={c}/>))}</svg>;
  return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3,4,5].map(y => <line key={y} x1="1" y1={2 + y * 3.4} x2="29" y2={2 + y * 3.4} stroke={c}/>)}</svg>;
}

/* ----- Tour overlay -------------------------------------------------- */
function TourOverlay({ step, setStep, onClose }) {
  const item = TOUR[step] || TOUR[0];
  const positions = [
    { left: 396, top: 96 },
    { right: 316, top: 96 },
    { right: 316, top: 310 },
    { right: 316, top: 560 },
    { right: 16, top: 70 },
  ];
  const pos = positions[step] || positions[0];
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', ...pos, width: 320, background: 'var(--bg-2)', color: 'var(--fg)', padding: 18, pointerEvents: 'auto', border: '1px solid var(--accent)' }}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--accent)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Pip n={step + 1} /><span>· {item.title}</span>
        </div>
        <div className="display" style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.35, marginBottom: 14, letterSpacing: '-0.015em' }}>{item.text}</div>
        <div className="mono" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 10, color: 'var(--fg-3)' }}>{String(step + 1).padStart(2, '0')} / {String(TOUR.length).padStart(2, '0')}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={onClose} className="caps" style={{ color: 'var(--fg-3)', fontSize: 10 }}>esc skip</button>
            {step < TOUR.length - 1 ? (
              <button onClick={() => setStep(step + 1)} className="caps acid-bg" style={{ padding: '6px 12px', fontSize: 10, fontWeight: 600 }}>→ next</button>
            ) : (
              <button onClick={onClose} className="caps acid-bg" style={{ padding: '6px 12px', fontSize: 10, fontWeight: 600 }}>try it</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----- Root ---------------------------------------------------------- */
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
      <StatusBar view={view} onBack={() => setView('intro')} brand={view === 'editor' ? brand : null} />
      {view === 'intro'
        ? <Intro onPick={(i) => { setBrandIdx(i); setView('editor'); }} onTour={() => { setBrandIdx(0); setView('editor'); setTimeout(() => setTourStep(0), 1100); }} />
        : <Editor brand={brand} tourStep={tourStep} setTourStep={setTourStep} />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
