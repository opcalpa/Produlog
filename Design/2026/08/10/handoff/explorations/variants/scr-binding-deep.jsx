/* global React, rcLT, RcTopBar, RcTabRail, RcContentPanel, RcPagesPanel,
   RcPageRail, RcCanvas, InspectorGroup, InspectorRow, InspValue, Segmented,
   Pill, Caps, RcIcon, Checkbox, RC_PRODUCTS */

// Smart binding — deep dive. 4 artboards exploring the "free element bound
// to data" concept. Reuses the reconcile light-mode shell pieces.

const t = rcLT;

// ─────────────────────────────────────────────────────────────
// Custom shell wrapper that takes raw inspector/canvas/banner nodes
// ─────────────────────────────────────────────────────────────
const BindShell = ({ tab = 'content', canvasContent, inspectorContent, banner, modal }) => (
  <div style={{ width: '100%', height: '100%', background: t.bg, color: t.text, fontFamily: t.font, display: 'flex', flexDirection: 'column', position: 'relative' }}>
    <RcTopBar t={t}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 300, flexShrink: 0, background: t.panel, borderRight: `1px solid ${t.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active={tab} t={t}/>
        <div style={{ flex: 1, overflow: 'auto' }}>
          {tab === 'pages'   && <RcPagesPanel t={t}/>}
          {tab === 'content' && <RcContentPanel t={t}/>}
        </div>
      </div>

      {/* Center column with optional banner */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {banner}
        <div style={{ flex: 1, minHeight: 0 }}>{canvasContent}</div>
      </div>

      {/* Right inspector */}
      <div style={{ width: 280, flexShrink: 0, background: t.panel, borderLeft: `1px solid ${t.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {inspectorContent}
      </div>
    </div>
    <RcPageRail t={t}/>
    {modal}
  </div>
);

// ─────────────────────────────────────────────────────────────
// Canvas — different scenes per board
// ─────────────────────────────────────────────────────────────
const PaperCanvas = ({ children, overlay, dim, toolbarMid = 'Hands · Products spread' }) => (
  <div style={{
    flex: 1, background: t.bg, position: 'relative', overflow: 'hidden',
    display: 'flex', flexDirection: 'column', height: '100%',
  }}>
    {/* Canvas toolbar */}
    <div style={{ height: 38, flexShrink: 0, borderBottom: `1px solid ${t.borderSoft}`, background: t.panel, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, color: t.textMute, fontSize: 11.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button style={{ all:'unset', cursor:'pointer', width: 22, height: 22, display:'grid', placeItems:'center', borderRadius: 4 }}><RcIcon t={t} size={12} d={<polyline points="15 18 9 12 15 6"/>}/></button>
        <span style={{ fontFamily: t.mono, fontSize: 11 }}>04 / 08</span>
        <button style={{ all:'unset', cursor:'pointer', width: 22, height: 22, display:'grid', placeItems:'center', borderRadius: 4 }}><RcIcon t={t} size={12} d={<polyline points="9 18 15 12 9 6"/>}/></button>
      </div>
      <div style={{ flex: 1 }}/>
      <span style={{ fontFamily: t.mono }}>{toolbarMid}</span>
      <div style={{ flex: 1 }}/>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, border: `1px solid ${t.borderSoft}`, borderRadius: 5, padding: '2px 8px', fontFamily: t.mono, fontSize: 11 }}>
        <button style={{ all:'unset', cursor:'pointer', color: t.textMute }}>−</button>
        <span>72%</span>
        <button style={{ all:'unset', cursor:'pointer', color: t.textMute }}>+</button>
      </div>
    </div>

    {/* Page + overlay */}
    <div style={{ flex: 1, display: 'grid', placeItems: 'center', overflow: 'hidden', position: 'relative' }}>
      <div style={{
        width: 540, height: 380, background: t.paper, position: 'relative',
        boxShadow: '0 14px 40px rgba(60,52,30,0.10), 0 2px 6px rgba(60,52,30,0.06)',
      }}>
        {children}
      </div>
      {dim && <div style={{ position: 'absolute', inset: 0, background: 'rgba(20,18,14,0.10)', pointerEvents: 'none' }}/>}
      {overlay}
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Hands grid page — extended with selection / states per product
// ─────────────────────────────────────────────────────────────
const HandsGrid = ({ selectAll, brokenIdx }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '38px 36px 30px', display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
      <div style={{ fontFamily: t.serif, fontSize: 26, fontStyle: 'italic', letterSpacing: '-0.02em' }}>Hands</div>
      <div style={{ fontFamily: t.mono, fontSize: 9.5, color: t.textMute, textTransform: 'uppercase', letterSpacing: '0.1em' }}>04 · Spring '26</div>
    </div>
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: 12 }}>
      {RC_PRODUCTS.slice(0, 6).map((p, i) => {
        const sel = selectAll;
        const broken = brokenIdx === i;
        return (
          <div key={p.id} style={{
            position: 'relative', padding: 2,
            ...(sel ? { outline: `2px solid ${t.accent}`, outlineOffset: 2 } : {}),
          }}>
            <div style={{
              width: '100%', aspectRatio: '1', background: p.swatch, marginBottom: 6,
              backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
            }}/>
            <div style={{
              fontFamily: t.serif, fontSize: 11, fontStyle: 'italic',
              ...(broken ? { color: '#c43d3d', textDecoration: 'underline wavy #c43d3d', textDecorationThickness: 1 } : {}),
            }}>{broken ? '[missing field]' : p.name}</div>
            <div style={{ fontFamily: t.mono, fontSize: 8.5, color: t.textMute, marginTop: 1 }}>${p.price}</div>
          </div>
        );
      })}
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 1 — BATCH BINDING via auto-detected pattern
// ─────────────────────────────────────────────────────────────

const BatchBindingPopover = () => (
  <div style={{
    position: 'absolute', top: 30, right: 24, width: 360,
    background: t.panel, border: `1px solid ${t.border}`, borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden', zIndex: 10,
  }}>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 22, height: 22, borderRadius: 5, background: t.accentSoft, display: 'grid', placeItems: 'center' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth="2" strokeLinecap="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        </div>
        <Caps t={t}>Smart binding</Caps>
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>Bind 6 cards to data</div>
      <div style={{ fontSize: 11.5, color: t.textMute, marginTop: 3, lineHeight: 1.45 }}>
        We detected a repeating pattern. Pick how the cards should fill from your Database:
      </div>
    </div>

    {/* Pattern options */}
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, borderBottom: `1px solid ${t.borderSoft}` }}>
      {[
        { id: 'flow', title: 'Auto-flow Hands category', sub: 'Each card → next product · 18 available', sel: true, badge: 'Recommended' },
        { id: 'same', title: 'All cards → same product', sub: 'Pick one product · Cedar Mist' },
        { id: 'manual', title: 'Manual per card', sub: 'Drag products one by one' },
      ].map((o) => (
        <div key={o.id} style={{
          padding: '10px 12px', borderRadius: 7,
          background: o.sel ? t.accentSoft : t.panel,
          border: `1px solid ${o.sel ? t.accent : t.borderSoft}`,
          cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start',
        }}>
          <div style={{
            width: 14, height: 14, borderRadius: 999, marginTop: 1,
            border: `1.5px solid ${o.sel ? t.accent : t.border}`,
            background: o.sel ? t.accent : t.panel,
            display: 'grid', placeItems: 'center', flexShrink: 0,
          }}>{o.sel && <div style={{ width: 5, height: 5, borderRadius: 999, background: '#fff' }}/>}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 500, color: t.text }}>{o.title}</div>
              {o.badge && <Pill t={t} tone="accent" style={{ fontSize: 9 }}>{o.badge}</Pill>}
            </div>
            <div style={{ fontSize: 11, color: t.textMute, marginTop: 2 }}>{o.sub}</div>
          </div>
        </div>
      ))}
    </div>

    {/* Field mapping (auto-detected) */}
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <Caps t={t}>Field mapping</Caps>
        <Pill t={t} tone="ok" style={{ fontSize: 9 }}>auto-detected</Pill>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          { el: 'Image',    field: 'product.image_primary',     bound: true },
          { el: 'Title',    field: 'product.name',              bound: true },
          { el: 'Price',    field: 'product.price · $0.00',     bound: true },
          { el: 'Subtitle', field: 'leave empty',               bound: false },
        ].map((m) => (
          <div key={m.el} style={{ display: 'grid', gridTemplateColumns: '70px 16px 1fr', gap: 8, alignItems: 'center', padding: '4px 0' }}>
            <div style={{ fontSize: 11, color: t.text }}>{m.el}</div>
            <div style={{ display: 'grid', placeItems: 'center', color: t.textDim, fontFamily: t.mono, fontSize: 11 }}>→</div>
            <div style={{
              fontSize: 10.5, fontFamily: t.mono, padding: '3px 7px', borderRadius: 4,
              background: m.bound ? t.accentSoft : t.panelMute,
              color: m.bound ? t.accent : t.textMute,
              display: 'inline-flex', alignSelf: 'flex-start',
            }}>{m.field}</div>
          </div>
        ))}
      </div>
    </div>

    {/* Footer */}
    <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: t.textMute }}>Customize mapping</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12.5, color: '#fff', background: t.accent, padding: '7px 16px', borderRadius: 6, fontWeight: 500 }}>Bind 6 cards</button>
    </div>
  </div>
);

const BatchBindingInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t}>Multi-select</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>6 product cards</div>
    </div>
    <InspectorGroup t={t} title="Pattern detected">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 11px', background: t.accentSoft, borderRadius: 6, border: `1px solid ${t.accent}` }}>
        <RcIcon t={t} c={t.accent} size={14} d={<><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>}/>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: t.accent, fontWeight: 500 }}>Repeating structure</div>
          <div style={{ fontSize: 10.5, color: t.textMute, marginTop: 2 }}>Image + Title + Price, 6×</div>
        </div>
      </div>
    </InspectorGroup>
    <InspectorGroup t={t} title="Source">
      <InspectorRow t={t} label="From"><InspValue t={t} mono>Hands · 18</InspValue></InspectorRow>
      <InspectorRow t={t} label="Order"><Segmented t={t} options={['Manual','Name','Newest']} value="Manual"/></InspectorRow>
      <InspectorRow t={t} label="Overflow"><Segmented t={t} options={['Next page','Hide','Compact']} value="Next page" compact/></InspectorRow>
    </InspectorGroup>
    <InspectorGroup t={t} title="Help">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.5 }}>
        Smart bindings update automatically when products change in the Database. You can <span style={{ color: t.accent, cursor: 'pointer' }}>freeze individual cards</span> if you want them to stay fixed.
      </div>
    </InspectorGroup>
  </>
);

const ScrBindBatch = () => (
  <BindShell
    tab="content"
    canvasContent={
      <PaperCanvas overlay={<BatchBindingPopover/>}>
        <HandsGrid selectAll/>
      </PaperCanvas>
    }
    inspectorContent={<BatchBindingInspector/>}
  />
);

// ─────────────────────────────────────────────────────────────
// Board 2 — COMPUTED FIELD editor
// ─────────────────────────────────────────────────────────────

const HeroProductPage = ({ priceSel }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '40px 44px', display: 'flex', gap: 28 }}>
    {/* Big image */}
    <div style={{
      width: 230, height: 300, background: '#c9a380',
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
      flexShrink: 0,
    }}/>
    {/* Text col */}
    <div style={{ flex: 1, paddingTop: 30, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Caps t={t} style={{ fontSize: 9.5 }}>Hands · No. 04</Caps>
      <div style={{ fontFamily: t.serif, fontSize: 36, fontStyle: 'italic', lineHeight: 1, letterSpacing: '-0.02em' }}>Cedar Mist</div>
      <div style={{ fontSize: 10.5, color: t.textMute, lineHeight: 1.55, maxWidth: 230 }}>
        Forest air after light rain. A hand soap that smells like the path home from the studio.
      </div>

      {/* Price block — the selected, computed element */}
      <div style={{ position: 'relative', marginTop: 12, display: 'inline-flex', alignItems: 'baseline', gap: 10,
        outline: priceSel ? `2px dashed ${t.accent}` : 'none', outlineOffset: 4, padding: '2px 0' }}>
        <div style={{ fontFamily: t.serif, fontSize: 24, fontStyle: 'italic', color: t.text }}>$19.20</div>
        <div style={{ fontFamily: t.mono, fontSize: 11, color: t.textMute, textDecoration: 'line-through' }}>$24.00</div>
        <Pill t={t} tone="accent" style={{ fontSize: 9 }}>20% off</Pill>
        {priceSel && (
          <div style={{
            position: 'absolute', top: -22, left: -2, background: t.accent, color: '#fff',
            fontSize: 9.5, fontFamily: t.mono, padding: '2px 7px', borderRadius: 3,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/></svg>
            Computed
          </div>
        )}
      </div>
    </div>
  </div>
);

const ComputedFieldEditor = () => (
  <div style={{
    position: 'absolute', top: 200, right: 56, width: 360,
    background: t.panel, border: `1px solid ${t.border}`, borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)', overflow: 'hidden', zIndex: 10,
  }}>
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t}>Computed field</Caps>
      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>Sale price formula</div>
    </div>

    {/* Expression builder — chips */}
    <div style={{ padding: '14px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t} style={{ marginBottom: 6 }}>Expression</Caps>
      <div style={{
        background: t.panelMute, border: `1px solid ${t.borderSoft}`, borderRadius: 7,
        padding: '10px 10px', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
        minHeight: 32,
      }}>
        <span style={{ fontSize: 11.5, fontFamily: t.mono, background: t.accentSoft, padding: '3px 7px', borderRadius: 4, border: `1px solid ${t.accent}`, color: t.accent }}>product.price</span>
        <span style={{ fontFamily: t.mono, color: t.textMute, fontSize: 13 }}>×</span>
        <span style={{ fontSize: 11.5, fontFamily: t.mono, color: t.text, background: t.panel, padding: '3px 7px', borderRadius: 4, border: `1px solid ${t.border}` }}>0.8</span>
        <span style={{ width: 1, height: 14, background: t.accent, marginLeft: 2, animation: 'blink 1s infinite' }}/>
      </div>

      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        {['Field', 'Number', '+', '−', '×', '÷', 'fn'].map((b) => (
          <button key={b} style={{
            all: 'unset', cursor: 'pointer', padding: '4px 9px', borderRadius: 5,
            background: t.panel, border: `1px solid ${t.borderSoft}`,
            fontSize: 11, fontFamily: t.mono, color: t.textMute,
          }}>{b}</button>
        ))}
      </div>
    </div>

    {/* Format */}
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <InspectorRow t={t} label="Format">
        <InspValue t={t} mono>$0.00</InspValue>
      </InspectorRow>
    </div>

    {/* Live preview */}
    <div style={{ padding: '12px 14px', background: t.panelMute, borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t} style={{ marginBottom: 8 }}>Preview · this product</Caps>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontFamily: t.mono, fontSize: 12, color: t.textMute }}>$24.00</div>
        <RcIcon t={t} size={12} d={<><path d="M5 12h14"/><path d="M13 5l7 7-7 7"/></>}/>
        <div style={{ fontFamily: t.serif, fontStyle: 'italic', fontSize: 18, color: t.text }}>$19.20</div>
      </div>
    </div>

    {/* Save as reusable */}
    <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
      <Checkbox checked t={t}/>
      <div style={{ flex: 1, fontSize: 11.5 }}>
        Save as workspace field
        <div style={{ fontSize: 10.5, color: t.textMute, marginTop: 1 }}>Other catalogs can reuse <span style={{ fontFamily: t.mono }}>product.sale_price</span></div>
      </div>
    </div>

    <div style={{ padding: '10px 14px', borderTop: `1px solid ${t.borderSoft}`, display: 'flex', justifyContent: 'space-between' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: t.textMute }}>Cancel</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12.5, color: '#fff', background: t.accent, padding: '7px 16px', borderRadius: 6, fontWeight: 500 }}>Save formula</button>
    </div>
  </div>
);

const ComputedInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t}>Free element · price</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Sale price</div>
    </div>
    <InspectorGroup t={t} title="Binding">
      <div style={{ padding: '10px 11px', background: t.accentSoft, border: `1px solid ${t.accent}`, borderRadius: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RcIcon t={t} c={t.accent} size={12} d={<><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></>}/>
          <Caps t={t} color={t.accent}>Computed</Caps>
        </div>
        <div style={{ fontSize: 11.5, fontFamily: t.mono, color: t.text, marginTop: 6, lineHeight: 1.35 }}>
          product.price × 0.8
        </div>
        <div style={{ fontSize: 10.5, color: t.textMute, marginTop: 4, fontStyle: 'italic' }}>= $19.20 (live)</div>
      </div>
    </InspectorGroup>
    <InspectorGroup t={t} title="Visible per product">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.5 }}>
        Updates every time <span style={{ fontFamily: t.mono, color: t.text }}>product.price</span> changes in Database.
      </div>
      <InspectorRow t={t} label="When 0"><Segmented t={t} options={['Hide','Show $0','—']} value="Hide" compact/></InspectorRow>
    </InspectorGroup>
    <InspectorGroup t={t} title="Used in">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.55 }}>
        <span style={{ fontFamily: t.mono, color: t.text }}>product.sale_price</span><br/>
        is referenced in <span style={{ color: t.text, fontWeight: 500 }}>3 places</span> in this catalog.
      </div>
    </InspectorGroup>
  </>
);

const ScrBindComputed = () => (
  <BindShell
    tab="content"
    canvasContent={
      <PaperCanvas overlay={<ComputedFieldEditor/>} toolbarMid="Cedar Mist · Feature spread">
        <HeroProductPage priceSel/>
      </PaperCanvas>
    }
    inspectorContent={<ComputedInspector/>}
  />
);

// ─────────────────────────────────────────────────────────────
// Board 3 — DATA DRIFT review
// ─────────────────────────────────────────────────────────────

const DriftBanner = () => (
  <div style={{
    flexShrink: 0, padding: '12px 18px', display: 'flex', alignItems: 'center', gap: 12,
    background: '#fdf4d7', borderBottom: `1px solid ${t.borderSoft}`,
  }}>
    <div style={{ width: 28, height: 28, borderRadius: 6, background: '#f0d36a', display: 'grid', placeItems: 'center' }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a6f10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#5a4708' }}>Database updated · 12 changes affect this catalog</div>
      <div style={{ fontSize: 11, color: '#8a6f10', marginTop: 2 }}>3 prices, 2 names, 7 descriptions changed since you last edited.</div>
    </div>
    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: '#5a4708', padding: '6px 12px' }}>Dismiss</button>
    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: '#fff', background: '#7a5d0d', padding: '7px 14px', borderRadius: 6 }}>Review 12 changes →</button>
  </div>
);

const DriftDrawer = () => (
  <div style={{
    position: 'absolute', top: 24, right: 24, bottom: 24, width: 460,
    background: t.panel, border: `1px solid ${t.border}`, borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)', overflow: 'hidden', zIndex: 10,
    display: 'flex', flexDirection: 'column',
  }}>
    <div style={{ padding: '14px 18px', borderBottom: `1px solid ${t.borderSoft}`, display: 'flex', alignItems: 'flex-start' }}>
      <div style={{ flex: 1 }}>
        <Caps t={t}>Data drift</Caps>
        <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>Review 12 changes</div>
        <div style={{ fontSize: 11.5, color: t.textMute, marginTop: 3 }}>From Database, last 4 days</div>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <Pill t={t} tone="ok">8 accepted</Pill>
        <Pill t={t} tone="mute">4 pending</Pill>
      </div>
    </div>

    {/* Filter chips */}
    <div style={{ padding: '10px 18px', display: 'flex', gap: 6, borderBottom: `1px solid ${t.borderSoft}`, fontSize: 11 }}>
      {['All 12', 'Prices 3', 'Names 2', 'Descriptions 7'].map((c, i) => (
        <span key={c} style={{
          padding: '4px 10px', borderRadius: 4, fontFamily: t.mono, cursor: 'pointer',
          background: i === 0 ? t.text : t.panelMute,
          color: i === 0 ? t.panel : t.textMute,
        }}>{c}</span>
      ))}
    </div>

    {/* Diff rows */}
    <div style={{ flex: 1, overflow: 'auto' }}>
      {[
        { type: 'price', name: 'Cedar Mist',     field: 'price',       old: '$24.00', neu: '$26.00', refs: 3, status: 'pending' },
        { type: 'price', name: 'Lavender Salt',  field: 'price',       old: '$32.00', neu: '$34.00', refs: 2, status: 'pending' },
        { type: 'name',  name: 'Sage No. 3',     field: 'name',        old: 'Sage No.3', neu: 'Sage No. 3', refs: 4, status: 'accepted' },
        { type: 'desc',  name: 'Oat Milk Bar',   field: 'description', old: 'A creamy bar of…', neu: 'Made with rolled oats and unrefined…', refs: 1, status: 'accepted' },
        { type: 'price', name: 'Wild Iris',      field: 'price',       old: '$36.00', neu: '$38.00', refs: 1, status: 'pending' },
      ].map((d) => (
        <div key={d.name} style={{ padding: '12px 18px', borderBottom: `1px solid ${t.borderSoft}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ fontSize: 12.5, fontFamily: t.serif, fontStyle: 'italic' }}>{d.name}</div>
              <Caps t={t}>{d.field}</Caps>
            </div>
            {d.status === 'accepted'
              ? <Pill t={t} tone="ok" style={{ fontSize: 9 }}>accepted</Pill>
              : <Pill t={t} style={{ fontSize: 9 }}>pending</Pill>
            }
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, fontFamily: t.mono, marginBottom: 8 }}>
            <span style={{ padding: '3px 7px', borderRadius: 4, background: '#fceaea', color: '#9a3a3a', textDecoration: 'line-through' }}>{d.old}</span>
            <RcIcon t={t} size={11} d={<><path d="M5 12h14"/><path d="M13 5l7 7-7 7"/></>}/>
            <span style={{ padding: '3px 7px', borderRadius: 4, background: '#eaf5ec', color: '#2d6c3d', fontWeight: 500 }}>{d.neu}</span>
            <div style={{ flex: 1 }}/>
            <span style={{ fontSize: 10, color: t.textDim }}>{d.refs} bindings</span>
          </div>
          {d.status === 'pending' && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', background: t.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>Accept</button>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', background: t.panel, color: t.text, border: `1px solid ${t.border}`, borderRadius: 5 }}>Snapshot</button>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', color: t.textMute }}>Keep current</button>
            </div>
          )}
        </div>
      ))}
    </div>

    <div style={{ padding: '12px 18px', borderTop: `1px solid ${t.borderSoft}`, display: 'flex', alignItems: 'center', gap: 8 }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: t.textMute }}>Snapshot all</button>
      <div style={{ flex: 1 }}/>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: t.text, padding: '7px 14px', border: `1px solid ${t.border}`, borderRadius: 6 }}>Close</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: '#fff', background: t.accent, padding: '7px 14px', borderRadius: 6, fontWeight: 500 }}>Accept all 4</button>
    </div>
  </div>
);

const DriftInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t}>Page · Products spread</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Hands · Page 04</div>
    </div>
    <InspectorGroup t={t} title="This page is affected">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.5 }}>
        <span style={{ color: t.text, fontWeight: 500 }}>3 bindings</span> on this page reference fields that just changed.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
        {[
          { p: 'Cedar Mist',    f: 'price' },
          { p: 'Lavender Salt', f: 'price' },
          { p: 'Sage No. 3',    f: 'name' },
        ].map((x) => (
          <div key={x.p + x.f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
            <div style={{ width: 6, height: 6, borderRadius: 999, background: t.warn }}/>
            <span style={{ fontStyle: 'italic', fontFamily: t.serif }}>{x.p}</span>
            <Caps t={t}>{x.f}</Caps>
          </div>
        ))}
      </div>
    </InspectorGroup>
    <InspectorGroup t={t} title="Catalog policy">
      <InspectorRow t={t} label="Default"><Segmented t={t} options={['Live','Notify','Frozen']} value="Notify"/></InspectorRow>
      <div style={{ fontSize: 10.5, color: t.textMute, lineHeight: 1.45 }}>
        Notify means changes pause until you review. Live applies them silently. Frozen never applies.
      </div>
    </InspectorGroup>
  </>
);

const ScrBindDrift = () => (
  <BindShell
    tab="pages"
    banner={<DriftBanner/>}
    canvasContent={
      <PaperCanvas dim>
        <HandsGrid/>
        <DriftDrawer/>
      </PaperCanvas>
    }
    inspectorContent={<DriftInspector/>}
  />
);

// ─────────────────────────────────────────────────────────────
// Board 4 — UNBIND / FREEZE / BROKEN lifecycle
// ─────────────────────────────────────────────────────────────

const BrokenBindingChip = () => (
  <div style={{
    position: 'absolute', top: 158, left: 60,
    background: t.panel, border: `1px solid #e6b9b9`, borderRadius: 8,
    padding: '10px 12px', width: 240, boxShadow: '0 8px 24px rgba(60,52,30,0.14)',
    zIndex: 8,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c43d3d" strokeWidth="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <Caps t={t} color="#c43d3d">Broken binding</Caps>
    </div>
    <div style={{ fontSize: 11, color: t.text, lineHeight: 1.45 }}>
      Field <span style={{ fontFamily: t.mono, background: '#fceaea', padding: '1px 5px', borderRadius: 3, color: '#9a3a3a' }}>product[2].name</span> was removed from Database.
    </div>
    <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 9px', background: t.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>Bind to…</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 9px', background: t.panel, color: t.text, border: `1px solid ${t.border}`, borderRadius: 5 }}>Make static</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 9px', color: t.textMute }}>Remove</button>
    </div>
  </div>
);

const LifecycleInspector = () => {
  const state = (icon, color, label, desc, sel) => (
    <div style={{
      padding: '10px 11px', borderRadius: 7,
      background: sel ? t.accentSoft : t.panel,
      border: `1px solid ${sel ? t.accent : t.borderSoft}`,
      cursor: 'pointer', display: 'flex', gap: 9, alignItems: 'flex-start',
    }}>
      <div style={{ width: 24, height: 24, borderRadius: 5, background: sel ? t.accent : t.panelMute, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        {icon(sel ? '#fff' : color)}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 500, color: t.text }}>{label}</div>
        <div style={{ fontSize: 10.5, color: t.textMute, marginTop: 2, lineHeight: 1.45 }}>{desc}</div>
      </div>
    </div>
  );

  return (
    <>
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
        <Caps t={t}>Free element · title</Caps>
        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2, fontFamily: t.serif, fontStyle: 'italic' }}>Cedar Mist</div>
        <div style={{ marginTop: 8 }}>
          <Pill t={t} tone="accent">
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><path d="M9 12l2 2 4-4"/></svg>
            <span style={{ marginLeft: 2 }}>Bound · live</span>
          </Pill>
        </div>
        <div style={{ fontSize: 10.5, fontFamily: t.mono, color: t.textMute, marginTop: 8, padding: '5px 7px', background: t.panelMute, borderRadius: 4, wordBreak: 'break-all' }}>
          product[0].name
        </div>
      </div>

      <InspectorGroup t={t} title="Lifecycle">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {state(
            (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>,
            t.accent, 'Live (current)',
            'Text updates whenever the Database changes.',
            true,
          )}
          {state(
            (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></svg>,
            '#3d83c4', 'Freeze',
            'Keep the binding but stop auto-updating. Manual sync only.',
          )}
          {state(
            (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M9 11v4M15 9v4M9 7h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM3 9h2M3 15h2M19 9h2M19 15h2"/></svg>,
            '#888070', 'Unbind',
            'Keep "Cedar Mist" as static text. No future updates.',
          )}
          {state(
            (c) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
            '#888070', 'Re-bind to…',
            'Pick a different field from the Database.',
          )}
        </div>
      </InspectorGroup>
    </>
  );
};

const ScrBindLifecycle = () => (
  <BindShell
    tab="content"
    canvasContent={
      <PaperCanvas toolbarMid="Hands · Products spread · 1 broken">
        <HandsGrid brokenIdx={2}/>
        <BrokenBindingChip/>
      </PaperCanvas>
    }
    inspectorContent={<LifecycleInspector/>}
  />
);

// ─────────────────────────────────────────────────────────────
// Exports
// ─────────────────────────────────────────────────────────────
Object.assign(window, {
  ScrBindBatch, ScrBindComputed, ScrBindDrift, ScrBindLifecycle,
});
