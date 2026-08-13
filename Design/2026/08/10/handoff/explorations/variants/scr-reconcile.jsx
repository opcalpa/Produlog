/* global React, sc, Icons */
// Reconcile — bringing the composition-system concepts into the actual app shell,
// in the light/paper/purple visual language we've committed to.
//
// One shell, four states, plus a small dark-mode token-swap preview at the end.

const rcLT = {
  // Light tokens
  bg:        '#f1ede4',          // workspace canvas (warmer paper, like atelier)
  panel:     '#ffffff',
  panelMute: '#f7f4ed',
  panelDeep: '#ecead9',          // tab rail / page rail tint
  border:    '#e0dcd0',
  borderSoft:'#ece8db',
  divider:   '#e8e3d4',
  text:      '#1a1a18',
  textMute:  '#6b6960',
  textDim:   '#9c9a8e',
  textFaint: '#bab8a8',
  accent:    '#7c5cff',
  accentSoft:'#efebff',
  accentDeep:'#5a3fff',
  paper:     '#fbf8f0',          // page (slightly off-white)
  ok:        '#3a8a4a',
  warn:      '#c8941f',
  font:      '"Geist", -apple-system, system-ui, sans-serif',
  mono:      '"Geist Mono", ui-monospace, monospace',
  serif:     '"PT Serif", Georgia, serif',
};

const rcDK = {
  bg:        '#0f0e12',
  panel:     '#17161c',
  panelMute: '#1d1c24',
  panelDeep: '#131218',
  border:    '#28262f',
  borderSoft:'#22212a',
  divider:   '#26242d',
  text:      '#ededec',
  textMute:  '#9c9aa2',
  textDim:   '#6b6970',
  textFaint: '#48464d',
  accent:    '#a18bff',
  accentSoft:'#1f1c2e',
  accentDeep:'#7c5cff',
  paper:     '#1a1922',
  ok:        '#5fb675',
  warn:      '#e0b04a',
  font:      '"Geist", -apple-system, system-ui, sans-serif',
  mono:      '"Geist Mono", ui-monospace, monospace',
  serif:     '"PT Serif", Georgia, serif',
};

// ─────────────────────────────────────────────────────────────
// Sample data — Atelier brand, simulating real catalog state
// ─────────────────────────────────────────────────────────────
const RC_PRODUCTS = [
  { id: 'p1', name: 'Cedar Mist',   cat: 'Hands', price: 24, hue: 30,  swatch: '#c9a380' },
  { id: 'p2', name: 'Lavender Salt',cat: 'Body',  price: 32, hue: 280, swatch: '#b6a8c4' },
  { id: 'p3', name: 'Sage No. 3',   cat: 'Hands', price: 28, hue: 130, swatch: '#aab59b' },
  { id: 'p4', name: 'Oat Milk Bar', cat: 'Body',  price: 14, hue: 60,  swatch: '#d8caa6' },
  { id: 'p5', name: 'Wild Iris',    cat: 'Hair',  price: 36, hue: 260, swatch: '#a89bc1' },
  { id: 'p6', name: 'Tobacco Vetiver', cat: 'Hands', price: 26, hue: 40, swatch: '#a88b6e' },
];

const RC_PAGES = [
  { id: 'pg1', type: 'Cover',        thumb: 'cover'  },
  { id: 'pg2', type: 'Letter',       thumb: 'letter' },
  { id: 'pg3', type: 'Cat. intro',   thumb: 'cat'    },
  { id: 'pg4', type: 'Products',     thumb: 'grid',  active: true },
  { id: 'pg5', type: 'Products',     thumb: 'grid'   },
  { id: 'pg6', type: 'Editorial',    thumb: 'ed'     },
  { id: 'pg7', type: 'Products',     thumb: 'grid'   },
  { id: 'pg8', type: 'Index',        thumb: 'index'  },
];

// ─────────────────────────────────────────────────────────────
// Atoms
// ─────────────────────────────────────────────────────────────
const RcIcon = ({ d, size = 14, t = rcLT, c }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c || t.textMute} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

const Caps = ({ children, t, color, style }) => (
  <div style={{ fontSize: 9.5, fontFamily: t.mono, color: color || t.textDim, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 500, ...style }}>{children}</div>
);

const Pill = ({ children, t, tone = 'mute', style }) => {
  const tones = {
    mute:   { bg: t.panelMute, fg: t.textMute, border: t.borderSoft },
    accent: { bg: t.accentSoft, fg: t.accent,   border: t.accentSoft },
    ink:    { bg: t.text,       fg: t.panel,    border: t.text },
    ok:     { bg: t === rcDK ? '#1a2a1c' : '#eaf5ec', fg: t.ok, border: 'transparent' },
  }[tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 10, fontFamily: t.mono, padding: '2px 6px', borderRadius: 4,
      background: tones.bg, color: tones.fg, border: `1px solid ${tones.border}`,
      ...style,
    }}>{children}</span>
  );
};

// ─────────────────────────────────────────────────────────────
// Top bar (48px)
// ─────────────────────────────────────────────────────────────
const RcTopBar = ({ t }) => (
  <div style={{
    height: 48, flexShrink: 0, background: t.panel,
    borderBottom: `1px solid ${t.border}`,
    display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14,
    fontFamily: t.font, color: t.text,
  }}>
    {/* Logo */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 14, borderRight: `1px solid ${t.borderSoft}`, height: 26 }}>
      <div style={{ width: 18, height: 18, background: t.text, borderRadius: 4, position: 'relative' }}>
        <div style={{ position: 'absolute', inset: 4, background: t.accent, borderRadius: 1 }}/>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '-0.01em' }}>Produlog</div>
    </div>

    {/* Workspace */}
    <button style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: t.textMute }}>
      <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 3, background: '#c4815a' }}/>
      Atelier Studio
      <RcIcon t={t} size={11} d={<polyline points="6 9 12 15 18 9"/>}/>
    </button>

    {/* Doc title */}
    <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 500 }}>COJA · Spring '26 Catalog</div>
      <Pill t={t} tone="ok"><span style={{ width: 5, height: 5, borderRadius: 999, background: t.ok }}/> Saved</Pill>
    </div>

    {/* Right actions */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: t.textMute, padding: '6px 10px' }}>Share</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: t.text, padding: '6px 10px', border: `1px solid ${t.border}`, borderRadius: 6 }}>Preview</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: '#fff', background: t.accent, padding: '6px 12px', borderRadius: 6, fontWeight: 500 }}>Export PDF</button>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Tab rail icons
// ─────────────────────────────────────────────────────────────
const TabIcon = ({ kind, t, active }) => {
  const c = active ? t.accent : t.textMute;
  const d = {
    pages:   <><rect x="5" y="3" width="11" height="14" rx="1"/><path d="M9 7h4M9 11h4M9 15h2"/></>,
    design:  <><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></>,
    brand:   <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill={c}/></>,
    content: <><rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="11" width="11" height="3" rx="1"/><rect x="3" y="17" width="14" height="3" rx="1"/></>,
    layout:  <><rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="4"/><rect x="13" y="9" width="8" height="12"/><rect x="3" y="13" width="8" height="8"/></>,
    assets:  <><rect x="3" y="3" width="18" height="18" rx="1"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></>,
  }[kind];
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
};

// ─────────────────────────────────────────────────────────────
// Left sidebar — tab rail + active panel
// ─────────────────────────────────────────────────────────────
const RcTabRail = ({ active, t }) => {
  const tabs = [
    { id: 'pages',   label: 'Pages'   },
    { id: 'content', label: 'Content' },
    { id: 'design',  label: 'Design'  },
    { id: 'brand',   label: 'Brand'   },
    { id: 'layout',  label: 'Layout'  },
    { id: 'assets',  label: 'Assets'  },
  ];
  return (
    <div style={{
      width: 52, flexShrink: 0, background: t.panelDeep, borderRight: `1px solid ${t.border}`,
      display: 'flex', flexDirection: 'column', alignItems: 'stretch', paddingTop: 6,
    }}>
      {tabs.map((tab) => (
        <div key={tab.id} style={{
          padding: '10px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
          position: 'relative', cursor: 'pointer',
          background: active === tab.id ? t.panel : 'transparent',
        }}>
          {active === tab.id && (
            <div style={{ position: 'absolute', left: 0, top: 6, bottom: 6, width: 2, background: t.accent, borderRadius: '0 2px 2px 0' }}/>
          )}
          <TabIcon kind={tab.id} t={t} active={active === tab.id}/>
          <div style={{ fontSize: 9.5, fontFamily: t.mono, color: active === tab.id ? t.text : t.textDim, letterSpacing: '0.02em' }}>{tab.label}</div>
        </div>
      ))}
    </div>
  );
};

const SbSection = ({ title, hint, action, children, t, bare, style }) => (
  <div style={{ borderBottom: bare ? 'none' : `1px solid ${t.borderSoft}`, ...style }}>
    {title && (
      <div style={{ padding: '14px 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Caps t={t} color={t.textMute}>{title}</Caps>
          {hint && <div style={{ fontSize: 10.5, color: t.textDim, marginTop: 2 }}>{hint}</div>}
        </div>
        {action}
      </div>
    )}
    <div style={{ padding: '0 12px 14px' }}>{children}</div>
  </div>
);

const SbRow = ({ children, active, t, onClick, style }) => (
  <div onClick={onClick} style={{
    padding: '8px 10px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8,
    background: active ? t.panelMute : 'transparent',
    border: active ? `1px solid ${t.borderSoft}` : '1px solid transparent',
    cursor: 'pointer', fontSize: 12.5, color: t.text,
    ...style,
  }}>{children}</div>
);

// Pages panel
const RcPagesPanel = ({ t }) => (
  <>
    <SbSection t={t} title="Pages" hint="8 pages · drag to reorder" action={
      <button style={{ all: 'unset', cursor: 'pointer', width: 22, height: 22, borderRadius: 5, background: t.panelMute, color: t.textMute, display: 'grid', placeItems: 'center', fontSize: 14 }}>+</button>
    }>
      {RC_PAGES.map((p, i) => (
        <SbRow key={p.id} active={p.active} t={t}>
          <div style={{ fontSize: 10, color: t.textDim, fontFamily: t.mono, width: 16 }}>{String(i + 1).padStart(2, '0')}</div>
          <PageGlyph kind={p.thumb} t={t}/>
          <div style={{ flex: 1, fontSize: 12 }}>{p.type}</div>
          {p.active && <div style={{ width: 5, height: 5, borderRadius: 999, background: t.accent }}/>}
        </SbRow>
      ))}
    </SbSection>
  </>
);

const PageGlyph = ({ kind, t }) => {
  const w = 22, h = 28;
  const grids = {
    cover:   <><rect width={w} height={h} fill={t.bg}/><rect x="3" y="14" width="14" height="2" fill={t.text}/><rect x="3" y="18" width="9" height="1.5" fill={t.textMute}/></>,
    letter:  <><rect width={w} height={h} fill={t.paper}/>{[7,11,15,19].map(y => <rect key={y} x="3" y={y} width="16" height="0.8" fill={t.textDim}/>)}</>,
    cat:     <><rect width={w} height={h} fill="#d4c2a8"/><rect x="3" y="13" width="11" height="3" fill={t.text}/></>,
    grid:    <><rect width={w} height={h} fill={t.paper}/>{[0,1,2,3,4,5].map(i => <rect key={i} x={3 + (i%2)*9} y={3 + Math.floor(i/2)*8} width="8" height="7" fill={t.borderSoft}/>)}</>,
    ed:      <><rect width={w} height={h} fill={t.paper}/><rect x="2" y="2" width="9" height="24" fill="#c8a489"/><rect x="13" y="6" width="6" height="1" fill={t.text}/><rect x="13" y="9" width="6" height="0.6" fill={t.textMute}/><rect x="13" y="11" width="5" height="0.6" fill={t.textMute}/></>,
    index:   <><rect width={w} height={h} fill={t.paper}/>{[5,9,13,17,21].map(y => <rect key={y} x="3" y={y} width="16" height="0.6" fill={t.textDim}/>)}</>,
  };
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ borderRadius: 2, border: `1px solid ${t.border}`, flexShrink: 0 }}>
      {grids[kind]}
    </svg>
  );
};

// Content panel — promoted "Products" as first-class
const RcContentPanel = ({ t }) => (
  <>
    <SbSection t={t} title="Products" hint="filter from Database" action={<Pill t={t} tone="accent">47 / 312</Pill>}>
      {/* category tree */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {[
          { cat: 'Hands', count: 18, sel: 18, exp: true },
          { cat: 'Body',  count: 24, sel: 22 },
          { cat: 'Hair',  count: 12, sel: 7, partial: true },
          { cat: 'Home',  count: 8,  sel: 0, off: true },
        ].map((c) => (
          <SbRow key={c.cat} t={t} style={{ padding: '6px 8px' }}>
            <RcIcon t={t} size={11} d={<polyline points="6 9 12 15 18 9"/>}/>
            <Checkbox checked={c.sel === c.count} partial={c.partial} t={t}/>
            <div style={{ flex: 1, fontSize: 12, color: c.off ? t.textDim : t.text }}>{c.cat}</div>
            <Caps t={t} color={c.off ? t.textFaint : t.textDim}>{c.sel}/{c.count}</Caps>
          </SbRow>
        ))}
      </div>

      {/* sub of expanded Hands */}
      <div style={{ marginTop: 4, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {['Cedar Mist','Sage No. 3','Tobacco Vetiver','Linden','Birch'].map((n) => (
          <SbRow key={n} t={t} style={{ padding: '4px 8px' }}>
            <Checkbox checked t={t}/>
            <div style={{ flex: 1, fontSize: 11.5, color: t.textMute }}>{n}</div>
          </SbRow>
        ))}
        <div style={{ paddingLeft: 28, fontSize: 10.5, color: t.textDim, fontFamily: t.mono, marginTop: 2 }}>+13 more</div>
      </div>
    </SbSection>

    <SbSection t={t} title="Editorial" hint="optional add-ons" action={<button style={addBtn(t)}>+ Add</button>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          { kind: 'Brand story',    title: 'From the founder',    hue: 30 },
          { kind: 'Campaign hero',  title: 'Spring \u201926 · Coastal', hue: 200 },
          { kind: 'Category intro', title: 'Hands collection',    hue: 110 },
        ].map((e) => (
          <SbRow key={e.title} t={t} style={{ padding: '6px 8px' }}>
            <div style={{ width: 22, height: 28, borderRadius: 2, background: `oklch(0.86 0.05 ${e.hue})`, flexShrink: 0, position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: '20% 28%', background: `oklch(0.65 0.07 ${e.hue})` }}/>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Caps t={t}>{e.kind}</Caps>
              <div style={{ fontSize: 11.5, color: t.text, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.title}</div>
            </div>
          </SbRow>
        ))}
      </div>
    </SbSection>

    <SbSection t={t} title="Free elements" hint="textboxes & shapes" action={<button style={addBtn(t)}>+ Add</button>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <SbRow t={t} style={{ padding: '6px 8px' }}>
          <RcIcon t={t} size={12} d={<><rect x="4" y="6" width="16" height="12" rx="1"/><path d="M8 10h8M8 14h5"/></>}/>
          <div style={{ flex: 1, fontSize: 11.5 }}>Custom textbox <Pill t={t} tone="accent" style={{ marginLeft: 4 }}>bound</Pill></div>
        </SbRow>
        <SbRow t={t} style={{ padding: '6px 8px' }}>
          <RcIcon t={t} size={12} d={<rect x="4" y="4" width="16" height="16" rx="1"/>}/>
          <div style={{ flex: 1, fontSize: 11.5, color: t.textMute }}>Color block</div>
        </SbRow>
      </div>
    </SbSection>
  </>
);

const addBtn = (t) => ({
  all: 'unset', cursor: 'pointer', fontSize: 10.5, fontFamily: t.mono,
  color: t.textMute, padding: '2px 6px', border: `1px solid ${t.borderSoft}`,
  borderRadius: 4, background: t.panel,
});

const Checkbox = ({ checked, partial, t }) => (
  <div style={{
    width: 13, height: 13, borderRadius: 3,
    border: `1px solid ${checked || partial ? t.accent : t.border}`,
    background: checked ? t.accent : partial ? t.accentSoft : t.panel,
    display: 'grid', placeItems: 'center', flexShrink: 0,
  }}>
    {checked && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
    {partial && <div style={{ width: 6, height: 2, background: t.accent }}/>}
  </div>
);

// ─────────────────────────────────────────────────────────────
// Center canvas — paper page
// ─────────────────────────────────────────────────────────────
const RcCanvas = ({ t, children, mode = 'grid', selectFree, selectProduct }) => (
  <div style={{
    flex: 1, background: t.bg, position: 'relative', overflow: 'hidden',
    display: 'flex', flexDirection: 'column',
  }}>
    {/* Canvas toolbar */}
    <div style={{ height: 38, flexShrink: 0, borderBottom: `1px solid ${t.borderSoft}`, background: t.panel, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, fontFamily: t.font, color: t.textMute, fontSize: 11.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button style={{ all:'unset', cursor:'pointer', width: 22, height: 22, display:'grid', placeItems:'center', borderRadius: 4 }}><RcIcon t={t} size={12} d={<polyline points="15 18 9 12 15 6"/>}/></button>
        <span style={{ fontFamily: t.mono, fontSize: 11 }}>04 / 08</span>
        <button style={{ all:'unset', cursor:'pointer', width: 22, height: 22, display:'grid', placeItems:'center', borderRadius: 4 }}><RcIcon t={t} size={12} d={<polyline points="9 18 15 12 9 6"/>}/></button>
      </div>
      <div style={{ flex: 1 }}/>
      <span style={{ fontFamily: t.mono }}>Hands · Products spread</span>
      <div style={{ flex: 1 }}/>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, border: `1px solid ${t.borderSoft}`, borderRadius: 5, padding: '2px 8px', fontFamily: t.mono, fontSize: 11 }}>
        <button style={{ all:'unset', cursor:'pointer', color: t.textMute }}>−</button>
        <span>72%</span>
        <button style={{ all:'unset', cursor:'pointer', color: t.textMute }}>+</button>
      </div>
    </div>

    {/* Page */}
    <div style={{ flex: 1, display: 'grid', placeItems: 'center', overflow: 'hidden', position: 'relative' }}>
      <div style={{
        width: 540, height: 380, background: t.paper, position: 'relative',
        boxShadow: t === rcDK ? '0 14px 40px rgba(0,0,0,0.4)' : '0 14px 40px rgba(60,52,30,0.10), 0 2px 6px rgba(60,52,30,0.06)',
        borderRadius: 1, fontFamily: t.font, color: t.text,
      }}>
        {mode === 'grid' && <RcGridPage t={t} selectProduct={selectProduct}/>}
        {mode === 'free' && <RcFreeBindingPage t={t} selectFree={selectFree}/>}
        {mode === 'override' && <RcGridPage t={t} selectProduct={selectProduct} override/>}
        {children}
      </div>
    </div>
  </div>
);

const RcGridPage = ({ t, selectProduct, override }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '38px 36px 30px', display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
      <div style={{ fontFamily: t.serif, fontSize: 26, fontStyle: 'italic', letterSpacing: '-0.02em' }}>Hands</div>
      <div style={{ fontFamily: t.mono, fontSize: 9.5, color: t.textMute, textTransform: 'uppercase', letterSpacing: '0.1em' }}>04 · Spring '26</div>
    </div>
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: 12 }}>
      {RC_PRODUCTS.slice(0, 6).map((p, i) => {
        const isSel = selectProduct && p.id === 'p1';
        const isFeatured = override && p.id === 'p1';
        return (
          <div key={p.id} style={{
            position: 'relative',
            ...(isSel ? { outline: `2px solid ${t.accent}`, outlineOffset: 2, borderRadius: 2 } : {}),
          }}>
            <div style={{
              width: '100%', aspectRatio: '1', background: p.swatch, marginBottom: 6,
              backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
              position: 'relative',
            }}>
              {isFeatured && (
                <div style={{ position: 'absolute', top: 4, left: 4, fontSize: 8, fontFamily: t.mono, padding: '2px 5px', background: 'rgba(255,255,255,0.9)', color: '#000' }}>FEATURED</div>
              )}
            </div>
            <div style={{ fontFamily: t.serif, fontSize: 11, fontStyle: 'italic' }}>{p.name}</div>
            <div style={{ fontFamily: t.mono, fontSize: 8.5, color: t.textMute, marginTop: 1 }}>${p.price}</div>
          </div>
        );
      })}
    </div>
  </div>
);

const RcFreeBindingPage = ({ t, selectFree }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '38px 36px 30px', display: 'flex', flexDirection: 'column' }}>
    {/* Hero image area */}
    <div style={{
      width: '100%', height: 200, background: '#c9a380', position: 'relative',
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
    }}>
      <div style={{ position: 'absolute', bottom: 12, left: 14, color: '#fff', fontFamily: t.mono, fontSize: 8.5, opacity: 0.7 }}>HERO · Campaign Spring '26</div>
    </div>

    {/* Headline — the FREE element (selected) */}
    <div style={{ marginTop: 24, position: 'relative' }}>
      <div style={{
        fontFamily: t.serif, fontSize: 26, fontStyle: 'italic', lineHeight: 1.15,
        outline: selectFree ? `2px dashed ${t.accent}` : 'none',
        outlineOffset: 4, padding: '4px 0',
        position: 'relative',
      }}>
        A coastal spring, in three notes.
        {selectFree && (
          <>
            <Handle pos="tl" t={t}/><Handle pos="tr" t={t}/><Handle pos="bl" t={t}/><Handle pos="br" t={t}/>
          </>
        )}
      </div>
      {selectFree && (
        <div style={{
          position: 'absolute', top: -22, left: -2,
          background: t.accent, color: '#fff', fontSize: 9.5, fontFamily: t.mono,
          padding: '2px 7px', borderRadius: 3, letterSpacing: '0.02em',
        }}>Free textbox · bound to <span style={{ opacity: 0.8 }}>campaign.spring26.heading</span></div>
      )}
    </div>

    <div style={{ marginTop: 14, fontFamily: t.font, fontSize: 10.5, color: t.textMute, lineHeight: 1.55, maxWidth: 360 }}>
      From the coast of Halland we drew the palette of this season — bleached driftwood, salt, the cool blue of pine shade. Three new fragrances, two returning favorites.
    </div>
  </div>
);

const Handle = ({ pos, t }) => {
  const s = { width: 7, height: 7, background: '#fff', border: `1.5px solid ${t.accent}`, position: 'absolute' };
  const map = {
    tl: { top: -8, left: -8 }, tr: { top: -8, right: -8 },
    bl: { bottom: -8, left: -8 }, br: { bottom: -8, right: -8 },
  };
  return <div style={{ ...s, ...map[pos] }}/>;
};

// ─────────────────────────────────────────────────────────────
// Right inspector
// ─────────────────────────────────────────────────────────────
const RcInspector = ({ t, mode = 'page' }) => (
  <div style={{
    width: 260, flexShrink: 0, background: t.panel, borderLeft: `1px solid ${t.border}`,
    display: 'flex', flexDirection: 'column', overflow: 'hidden',
  }}>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <Caps t={t}>{mode === 'free' ? 'Free textbox' : mode === 'override' ? 'Product · Cedar Mist' : 'Page · Products spread'}</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, color: t.text, marginTop: 2, letterSpacing: '-0.01em' }}>
        {mode === 'free' ? 'Headline' : mode === 'override' ? 'Cedar Mist' : 'Hands · Page 04'}
      </div>
    </div>

    {mode === 'page' && <RcPageInspector t={t}/>}
    {mode === 'free' && <RcFreeInspector t={t}/>}
    {mode === 'override' && <RcOverrideInspector t={t}/>}
  </div>
);

const InspectorGroup = ({ title, children, t }) => (
  <div style={{ padding: '14px 16px', borderBottom: `1px solid ${t.borderSoft}` }}>
    <Caps t={t} style={{ marginBottom: 10 }}>{title}</Caps>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
  </div>
);

const InspectorRow = ({ label, children, t }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', alignItems: 'center', gap: 8 }}>
    <div style={{ fontSize: 11, color: t.textMute }}>{label}</div>
    {children}
  </div>
);

const InspValue = ({ children, t, mono, style }) => (
  <div style={{ padding: '5px 8px', border: `1px solid ${t.borderSoft}`, borderRadius: 5, background: t.panel, fontSize: 11.5, color: t.text, fontFamily: mono ? t.mono : t.font, ...style }}>{children}</div>
);

const Segmented = ({ options, value, t, compact }) => (
  <div style={{ display: 'flex', border: `1px solid ${t.borderSoft}`, borderRadius: 5, padding: 2, background: t.panelMute, gap: 1 }}>
    {options.map((o) => (
      <div key={o} style={{
        flex: 1, textAlign: 'center', padding: compact ? '3px 4px' : '4px 6px', fontSize: 10.5,
        background: value === o ? t.panel : 'transparent', borderRadius: 3,
        color: value === o ? t.text : t.textMute, fontFamily: t.mono,
        boxShadow: value === o ? `0 1px 1px rgba(0,0,0,0.05)` : 'none', cursor: 'pointer',
      }}>{o}</div>
    ))}
  </div>
);

const RcPageInspector = ({ t }) => (
  <div style={{ overflow: 'auto' }}>
    <InspectorGroup t={t} title="Layout">
      <InspectorRow t={t} label="Template"><InspValue t={t}>Atelier · v2</InspValue></InspectorRow>
      <InspectorRow t={t} label="Grid"><Segmented t={t} options={['2×2','3×2','3×3','4×3']} value="3×2"/></InspectorRow>
      <InspectorRow t={t} label="Spacing"><InspValue t={t} mono>12 px</InspValue></InspectorRow>
    </InspectorGroup>

    <InspectorGroup t={t} title="Content source">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5 }}>
        <div style={{ width: 8, height: 8, borderRadius: 999, background: t.accent }}/>
        <span style={{ flex: 1 }}>From <span style={{ fontFamily: t.mono }}>Content · Products</span></span>
      </div>
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.45 }}>
        6 of 18 Hands products auto-flow onto this spread. Page <span style={{ fontFamily: t.mono }}>05</span> continues.
      </div>
    </InspectorGroup>

    <InspectorGroup t={t} title="Per-product overrides">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.45 }}>
        <span style={{ color: t.text, fontWeight: 500 }}>1 product</span> on this page differs from the template default.
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: t.panelMute, borderRadius: 6 }}>
        <div style={{ width: 18, height: 22, background: '#c9a380' }}/>
        <div style={{ flex: 1, fontSize: 11.5, fontFamily: t.serif, fontStyle: 'italic' }}>Cedar Mist</div>
        <Pill t={t} tone="accent">Featured</Pill>
      </div>
    </InspectorGroup>
  </div>
);

const RcFreeInspector = ({ t }) => (
  <div style={{ overflow: 'auto' }}>
    <InspectorGroup t={t} title="Binding">
      <div style={{ padding: '10px 11px', background: t.accentSoft, border: `1px solid ${t.accent}`, borderRadius: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RcIcon t={t} c={t.accent} size={12} d={<><path d="M10 8h-1a4 4 0 0 0 0 8h1M14 8h1a4 4 0 0 1 0 8h-1M8 12h8"/></>}/>
          <div style={{ fontSize: 10.5, fontFamily: t.mono, color: t.accent, textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Bound</div>
        </div>
        <div style={{ fontSize: 11.5, fontFamily: t.mono, color: t.text, marginTop: 6, wordBreak: 'break-all' }}>campaign.spring26.heading</div>
        <button style={{ all: 'unset', cursor: 'pointer', marginTop: 8, fontSize: 11, color: t.accent, fontFamily: t.font }}>Edit binding →</button>
      </div>
      <InspectorRow t={t} label="Fallback"><InspValue t={t}>—</InspValue></InspectorRow>
      <InspectorRow t={t} label="On change"><Segmented t={t} options={['Live','Freeze']} value="Live"/></InspectorRow>
    </InspectorGroup>

    <InspectorGroup t={t} title="Typography">
      <InspectorRow t={t} label="Font"><InspValue t={t}>PT Serif · Italic</InspValue></InspectorRow>
      <InspectorRow t={t} label="Size"><InspValue t={t} mono>26 / 30 px</InspValue></InspectorRow>
      <InspectorRow t={t} label="Color"><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><div style={{ width: 14, height: 14, background: t.text, borderRadius: 3 }}/><span style={{ fontSize: 11, fontFamily: t.mono, color: t.textMute }}>brand.ink</span></div></InspectorRow>
    </InspectorGroup>

    <InspectorGroup t={t} title="Position">
      <InspectorRow t={t} label="X / Y"><InspValue t={t} mono>36 · 262</InspValue></InspectorRow>
      <InspectorRow t={t} label="W / H"><InspValue t={t} mono>360 · auto</InspValue></InspectorRow>
    </InspectorGroup>
  </div>
);

const RcOverrideInspector = ({ t }) => (
  <div style={{ overflow: 'auto' }}>
    <InspectorGroup t={t} title="Override">
      <div style={{ fontSize: 11, color: t.textMute, lineHeight: 1.5 }}>
        These overrides apply only to <strong style={{ color: t.text }}>this catalog</strong>. The product itself is unchanged.
      </div>
      <InspectorRow t={t} label="Size">
        <Segmented t={t} options={['XS','S','M','L','XL']} value="L"/>
      </InspectorRow>
      <InspectorRow t={t} label="Depth">
        <Segmented t={t} options={['Image','+Title','Std','Ext']} value="Std" compact/>
      </InspectorRow>
      <InspectorRow t={t} label="Layout">
        <Segmented t={t} options={['Left','Right','Center','Spread']} value="Center" compact/>
      </InspectorRow>
    </InspectorGroup>

    <InspectorGroup t={t} title="Template default">
      <div style={{ fontSize: 11, color: t.textMute, fontFamily: t.mono, lineHeight: 1.6 }}>
        Size <span style={{ color: t.text }}>M</span><br/>
        Depth <span style={{ color: t.text }}>Std</span><br/>
        Layout <span style={{ color: t.text }}>Center</span>
      </div>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: t.accent }}>Reset to default</button>
    </InspectorGroup>

    <InspectorGroup t={t} title="Product">
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ width: 50, height: 60, background: '#c9a380', flexShrink: 0 }}/>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontFamily: t.serif, fontStyle: 'italic' }}>Cedar Mist</div>
          <div style={{ fontSize: 10.5, color: t.textMute, fontFamily: t.mono, marginTop: 2 }}>HND-0421 · $24</div>
          <Pill t={t} style={{ marginTop: 6 }}>Hands</Pill>
        </div>
      </div>
    </InspectorGroup>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Bottom page rail
// ─────────────────────────────────────────────────────────────
const RcPageRail = ({ t }) => (
  <div style={{
    height: 76, flexShrink: 0, background: t.panelDeep, borderTop: `1px solid ${t.border}`,
    display: 'flex', alignItems: 'center', padding: '0 18px', gap: 10, overflow: 'hidden',
  }}>
    {RC_PAGES.map((p, i) => (
      <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flexShrink: 0 }}>
        <div style={{
          padding: 3, borderRadius: 3,
          background: p.active ? t.accent : 'transparent',
        }}>
          <div style={{ borderRadius: 1, overflow: 'hidden', display: 'block' }}>
            <PageGlyphLarge kind={p.thumb} t={t}/>
          </div>
        </div>
        <div style={{ fontSize: 9.5, color: p.active ? t.text : t.textMute, fontFamily: t.mono }}>{String(i + 1).padStart(2, '0')}</div>
      </div>
    ))}
    <div style={{ width: 1, height: 38, background: t.border, marginLeft: 4 }}/>
    <button style={{ all: 'unset', cursor: 'pointer', width: 28, height: 36, border: `1px dashed ${t.border}`, color: t.textDim, display: 'grid', placeItems: 'center', borderRadius: 2, fontSize: 14 }}>+</button>
  </div>
);

const PageGlyphLarge = ({ kind, t }) => {
  const w = 34, h = 44;
  const grids = {
    cover:   <><rect width={w} height={h} fill={t.bg}/><rect x="5" y="22" width="22" height="3" fill={t.text}/><rect x="5" y="28" width="14" height="2" fill={t.textMute}/></>,
    letter:  <><rect width={w} height={h} fill={t.paper}/>{[10,16,22,28,34].map(y => <rect key={y} x="5" y={y} width="24" height="1" fill={t.textDim}/>)}</>,
    cat:     <><rect width={w} height={h} fill="#d4c2a8"/><rect x="5" y="20" width="18" height="4" fill={t.text}/></>,
    grid:    <><rect width={w} height={h} fill={t.paper}/>{[0,1,2,3,4,5].map(i => <rect key={i} x={5 + (i%2)*14} y={5 + Math.floor(i/2)*12} width="12" height="10" fill={t.borderSoft}/>)}</>,
    ed:      <><rect width={w} height={h} fill={t.paper}/><rect x="2" y="2" width="13" height="40" fill="#c8a489"/><rect x="19" y="10" width="11" height="2" fill={t.text}/><rect x="19" y="15" width="10" height="1" fill={t.textMute}/></>,
    index:   <><rect width={w} height={h} fill={t.paper}/>{[8,14,20,26,32,38].map(y => <rect key={y} x="5" y={y} width="24" height="1" fill={t.textDim}/>)}</>,
  };
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ border: `1px solid ${t.border}`, display: 'block' }}>{grids[kind]}</svg>;
};

// ─────────────────────────────────────────────────────────────
// Shell — orchestrates everything
// ─────────────────────────────────────────────────────────────
const RcShell = ({ tab = 'pages', t = rcLT, mode = 'grid', inspector = 'page', overlay = null, selectFree, selectProduct }) => (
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
      <RcCanvas t={t} mode={mode} selectFree={selectFree} selectProduct={selectProduct}>
        {overlay}
      </RcCanvas>
      <RcInspector t={t} mode={inspector}/>
    </div>
    <RcPageRail t={t}/>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Overlay components
// ─────────────────────────────────────────────────────────────
const SmartBindingPopover = ({ t }) => (
  <div style={{
    position: 'absolute', top: 230, left: 320, width: 320,
    background: t.panel, border: `1px solid ${t.border}`, borderRadius: 10,
    boxShadow: t === rcDK ? '0 16px 50px rgba(0,0,0,0.6)' : '0 16px 50px rgba(60,52,30,0.18)',
    overflow: 'hidden', fontFamily: t.font, zIndex: 10,
  }}>
    {/* Header */}
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${t.borderSoft}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <Caps t={t}>Bind to data</Caps>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2, color: t.text }}>Headline → field</div>
      </div>
      <div style={{ width: 24, height: 24, display: 'grid', placeItems: 'center', borderRadius: 5, background: t.panelMute, color: t.textMute, fontSize: 14 }}>×</div>
    </div>

    {/* Search */}
    <div style={{ padding: '10px 12px', borderBottom: `1px solid ${t.borderSoft}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: t.panelMute, borderRadius: 6 }}>
        <RcIcon t={t} size={12} d={<><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></>}/>
        <div style={{ fontSize: 11.5, color: t.text, flex: 1 }}>spring</div>
        <span style={{ fontSize: 10, fontFamily: t.mono, color: t.textDim }}>3 matches</span>
      </div>
    </div>

    {/* Field list */}
    <div style={{ maxHeight: 200, overflow: 'auto', padding: '6px 8px' }}>
      {[
        { path: 'campaign.spring26.heading', type: 'text',   ex: 'A coastal spring, in three notes.', sel: true },
        { path: 'campaign.spring26.subhead', type: 'text',   ex: 'Three new fragrances.' },
        { path: 'campaign.spring26.season',  type: 'text',   ex: 'SS26' },
      ].map((f) => (
        <div key={f.path} style={{
          padding: '8px 10px', borderRadius: 6,
          background: f.sel ? t.accentSoft : 'transparent',
          border: f.sel ? `1px solid ${t.accent}` : '1px solid transparent',
          marginBottom: 2, cursor: 'pointer',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Pill t={t} tone="mute" style={{ fontSize: 9 }}>{f.type}</Pill>
            <div style={{ fontSize: 11.5, fontFamily: t.mono, color: f.sel ? t.accent : t.text }}>{f.path}</div>
          </div>
          <div style={{ fontSize: 10.5, color: t.textMute, marginTop: 4, fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>"{f.ex}"</div>
        </div>
      ))}
    </div>

    {/* Tabs at bottom */}
    <div style={{ padding: '8px 12px', borderTop: `1px solid ${t.borderSoft}`, background: t.panelMute, display: 'flex', gap: 14, fontSize: 11, color: t.textMute, fontFamily: t.mono }}>
      <span style={{ color: t.text, fontWeight: 500 }}>Campaigns</span>
      <span>Products</span>
      <span>Brand</span>
      <span>Computed…</span>
    </div>
  </div>
);

const OverridePopover = ({ t }) => (
  <div style={{
    position: 'absolute', top: 168, left: 138, width: 280,
    background: t.panel, border: `1px solid ${t.border}`, borderRadius: 10,
    boxShadow: t === rcDK ? '0 16px 50px rgba(0,0,0,0.6)' : '0 16px 50px rgba(60,52,30,0.18)',
    overflow: 'hidden', fontFamily: t.font, zIndex: 10,
  }}>
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${t.borderSoft}`, display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ width: 26, height: 32, background: '#c9a380' }}/>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Caps t={t}>Override</Caps>
        <div style={{ fontSize: 13, fontWeight: 600, fontFamily: t.serif, fontStyle: 'italic', marginTop: 1 }}>Cedar Mist</div>
      </div>
    </div>

    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
          <Caps t={t}>Size</Caps>
          <div style={{ fontSize: 9.5, color: t.textDim, fontFamily: t.mono }}>default <span style={{ color: t.textMute }}>M</span></div>
        </div>
        <Segmented t={t} options={['XS','S','M','L','XL']} value="L"/>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
          <Caps t={t}>Depth</Caps>
          <div style={{ fontSize: 9.5, color: t.textDim, fontFamily: t.mono }}>default <span style={{ color: t.textMute }}>Std</span></div>
        </div>
        <Segmented t={t} options={['Image','+Title','Std','Ext']} value="Std" compact/>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
          <Caps t={t}>Layout</Caps>
          <div style={{ fontSize: 9.5, color: t.textDim, fontFamily: t.mono }}>default <span style={{ color: t.textMute }}>Center</span></div>
        </div>
        <Segmented t={t} options={['Left','Right','Center','Spread']} value="Center" compact/>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: t.panelMute, borderRadius: 6 }}>
        <div style={{ fontSize: 11, color: t.text }}>This catalog only</div>
        <div style={{ width: 26, height: 14, borderRadius: 8, background: t.accent, position: 'relative' }}>
          <div style={{ position: 'absolute', right: 1, top: 1, width: 12, height: 12, borderRadius: 999, background: '#fff' }}/>
        </div>
      </div>
    </div>

    <div style={{ padding: '10px 14px', borderTop: `1px solid ${t.borderSoft}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: t.textMute }}>Reset</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: '#fff', background: t.accent, padding: '6px 14px', borderRadius: 5 }}>Apply</button>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Artboard wrappers
// ─────────────────────────────────────────────────────────────
const ScrReconcileShell    = () => <RcShell tab="pages"   inspector="page"/>;
const ScrReconcileContent  = () => <RcShell tab="content" inspector="page"/>;
const ScrReconcileBinding  = () => <RcShell tab="content" inspector="free" mode="free" selectFree overlay={<SmartBindingPopover t={rcLT}/>}/>;
const ScrReconcileOverride = () => <RcShell tab="pages"   inspector="override" mode="override" selectProduct overlay={<OverridePopover t={rcLT}/>}/>;

// Dark mode preview — same shell, swapped tokens
const ScrReconcileDark = () => <RcShell tab="pages" t={rcDK} inspector="page"/>;

Object.assign(window, {
  ScrReconcileShell, ScrReconcileContent, ScrReconcileBinding,
  ScrReconcileOverride, ScrReconcileDark,
  rcLT, rcDK,
  // Building blocks for downstream files
  RcTopBar, RcTabRail, RcPagesPanel, RcContentPanel, RcCanvas, RcPageRail,
  RcGridPage, RcInspector, InspectorGroup, InspectorRow, InspValue,
  Segmented, Pill, Caps, RcIcon, Checkbox, SbSection, SbRow, PageGlyph,
  RC_PRODUCTS, RC_PAGES, addBtn,
});
