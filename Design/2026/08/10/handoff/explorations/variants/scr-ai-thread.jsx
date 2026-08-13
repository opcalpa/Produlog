/* global React, rcLT, RcTopBar, RcTabRail, RcPageRail, InspectorGroup,
   InspectorRow, InspValue, Segmented, Pill, Caps, RcIcon, Checkbox */

// AI as a thread through the app — not a section.
// File 1 of 2: shared AI primitives + 2 boards (inline AI in Data table, ⌘K command bar).

const aT = rcLT;

// ─────────────────────────────────────────────────────────────
// AI primitives — used in many places
// ─────────────────────────────────────────────────────────────

const Sparkle = ({ size = 11, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color || aT.accent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <path d="M12 3l1.7 4.3 4.3 1.7-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3z"/>
    <path d="M19 14l.8 2 2 .8-2 .8L19 19.6l-.8-1.8-2-.8 2-.8L19 14z"/>
  </svg>
);

// Small inline trigger that sits next to editable text — never demands attention
const AiTrigger = ({ style, active }) => (
  <div style={{
    width: 18, height: 18, borderRadius: 4,
    background: active ? aT.accent : aT.accentSoft,
    display: 'grid', placeItems: 'center', cursor: 'pointer',
    flexShrink: 0, ...style,
  }}>
    <Sparkle size={11} color={active ? '#fff' : aT.accent}/>
  </div>
);

// Sync-destination pill (shown on Source-of-Truth toolbar)
const DestPill = ({ name, color, status }) => (
  <div style={{
    display: 'inline-flex', alignItems: 'center', gap: 5,
    padding: '4px 8px', borderRadius: 5, background: aT.panel,
    border: `1px solid ${aT.borderSoft}`, fontSize: 11,
  }}>
    <div style={{ width: 12, height: 12, borderRadius: 3, background: color, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 8, fontFamily: aT.mono }}>{name[0]}</div>
    <span style={{ color: aT.text, fontWeight: 500 }}>{name}</span>
    {status === 'synced' && <span style={{ width: 5, height: 5, borderRadius: 999, background: '#3a8a4a' }}/>}
    {status === 'pending' && <span style={{ width: 5, height: 5, borderRadius: 999, background: aT.warn }}/>}
  </div>
);

// ─────────────────────────────────────────────────────────────
// SoT (Source of Truth) chrome — Data tab in app
// ─────────────────────────────────────────────────────────────

const SotTopStrip = () => (
  <div style={{
    flexShrink: 0, padding: '12px 18px',
    background: aT.panel, borderBottom: `1px solid ${aT.borderSoft}`,
    display: 'flex', alignItems: 'center', gap: 16,
  }}>
    <div>
      <Caps t={aT}>Source of Truth · Products</Caps>
      <div style={{ fontSize: 18, fontWeight: 600, marginTop: 2, fontFamily: aT.serif, fontStyle: 'italic', letterSpacing: '-0.01em' }}>
        Atelier Studio · 312 products
      </div>
    </div>
    <div style={{ flex: 1 }}/>

    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Caps t={aT}>Pushed to</Caps>
      <DestPill name="Shopify"     color="#7ab55c" status="synced"/>
      <DestPill name="Etsy"        color="#f1641e" status="synced"/>
      <DestPill name="Squarespace" color="#222"    status="pending"/>
      <button style={{
        all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px',
        border: `1px dashed ${aT.border}`, borderRadius: 5, color: aT.textMute,
      }}>+ Destination</button>
    </div>
  </div>
);

const SotToolbar = () => (
  <div style={{
    flexShrink: 0, padding: '8px 18px',
    borderBottom: `1px solid ${aT.borderSoft}`, background: aT.panel,
    display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, color: aT.textMute,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 11px', background: aT.panelMute, borderRadius: 5, minWidth: 180 }}>
      <RcIcon t={aT} size={11} d={<><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></>}/>
      <span style={{ fontSize: 11 }}>Search 312…</span>
    </div>
    <Pill t={aT}>Hands</Pill>
    <Pill t={aT}>In stock</Pill>
    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: aT.textDim }}>+ Filter</button>

    <div style={{ flex: 1 }}/>

    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', color: aT.text, display: 'flex', alignItems: 'center', gap: 5 }}>
      <Sparkle size={11}/> Ask Produlog
      <span style={{ marginLeft: 4, padding: '1px 5px', background: aT.panelMute, borderRadius: 3, fontFamily: aT.mono, fontSize: 9.5, color: aT.textMute }}>⌘K</span>
    </button>
    <div style={{ width: 1, height: 16, background: aT.borderSoft }}/>
    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', border: `1px solid ${aT.border}`, borderRadius: 5 }}>Export CSV</button>
    <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', background: aT.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>Push to destinations</button>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Master DB table
// ─────────────────────────────────────────────────────────────

const COLS_SOT = [
  { id: 'sel',   label: '',            w: 36 },
  { id: 'img',   label: 'IMG',         w: 48 },
  { id: 'sku',   label: 'SKU',         w: 96 },
  { id: 'name',  label: 'NAME',        w: 150 },
  { id: 'cat',   label: 'CAT',         w: 64 },
  { id: 'price', label: 'PRICE',       w: 72 },
  { id: 'desc',  label: 'DESCRIPTION', w: 290 },
  { id: 'tags',  label: 'TAGS',        w: 180 },
  { id: 'sync',  label: 'PUSHED TO',   w: 120 },
];

const SOT_ROWS = [
  { sku: 'HND-0421', name: 'Cedar Mist',      cat: 'Hands', price: 24, hue: 30,  desc: 'Forest air after light rain. A hand soap that smells like the path home from the studio.', tags: ['hands', 'soap', 'cedar', 'spring'], sync: ['S','E','Q'], aiActive: 'name' },
  { sku: 'HND-0418', name: 'Sage No. 3',      cat: 'Hands', price: 28, hue: 130, desc: 'Bright kitchen herb soap — green, clean, leaves no residue.',                                tags: ['hands','soap','sage'],                  sync: ['S','E'] },
  { sku: 'HND-0415', name: 'Tobacco Vetiver', cat: 'Hands', price: 26, hue: 40,  desc: 'Smoky, slightly sweet. Our most-requested gift bar.',                                       tags: ['hands','gift','warm'],                  sync: ['S','E'], aiActive: 'desc' },
  { sku: 'HND-0411', name: 'Linden',          cat: 'Hands', price: 22, hue: 70,  desc: 'Soft floral with a long, quiet lather.',                                                    tags: ['hands','floral','soft'],                sync: ['S'] },
  { sku: 'HND-0408', name: 'Birch',           cat: 'Hands', price: 22, hue: 90,  desc: '',                                                                                          tags: [],                                       sync: [], aiActive: 'tags' },
  { sku: 'HND-0405', name: 'Pine Wash',       cat: 'Hands', price: 24, hue: 150, desc: 'Concentrated. A few drops go a long way.',                                                  tags: ['hands','concentrate','pine'],           sync: ['S','E'] },
  { sku: 'HND-0402', name: 'Salt Rose',       cat: 'Hands', price: 30, hue: 350, desc: 'Coarse exfoliant with rosehip.',                                                            tags: ['hands','scrub','rose'],                 sync: ['S'] },
];

const TableHead = () => (
  <div style={{
    display: 'flex', flexShrink: 0,
    background: aT.panelMute,
    borderBottom: `1px solid ${aT.border}`,
    fontFamily: aT.mono, fontSize: 10, letterSpacing: '0.05em',
    color: aT.textMute,
  }}>
    {COLS_SOT.map((c) => (
      <div key={c.id} style={{
        width: c.w, padding: '9px 10px', flexShrink: 0,
        borderRight: `1px solid ${aT.borderSoft}`,
      }}>{c.label}</div>
    ))}
  </div>
);

const SyncDots = ({ pushed }) => (
  <div style={{ display: 'flex', gap: 4 }}>
    {[
      { k: 'S', color: '#7ab55c' },
      { k: 'E', color: '#f1641e' },
      { k: 'Q', color: '#222' },
    ].map((d) => (
      <div key={d.k} style={{
        width: 14, height: 14, borderRadius: 3,
        background: pushed.includes(d.k) ? d.color : aT.panelMute,
        color: pushed.includes(d.k) ? '#fff' : aT.textDim,
        display: 'grid', placeItems: 'center', fontSize: 8.5, fontFamily: aT.mono, fontWeight: 700,
      }}>{d.k}</div>
    ))}
  </div>
);

const TagChip = ({ children, aiSuggested }) => (
  <span style={{
    padding: '2px 6px', fontSize: 10, fontFamily: aT.mono,
    background: aiSuggested ? aT.accentSoft : aT.panelMute,
    color: aiSuggested ? aT.accent : aT.textMute,
    border: aiSuggested ? `1px dashed ${aT.accent}` : 'none',
    borderRadius: 3,
  }}>{children}</span>
);

const Cell = ({ children, w, mono, dim, accent, style }) => (
  <div style={{
    width: w, padding: '8px 10px', flexShrink: 0,
    borderRight: `1px solid ${aT.borderSoft}`,
    fontSize: 11.5, fontFamily: mono ? aT.mono : aT.font,
    color: accent ? aT.accent : dim ? aT.textDim : aT.text,
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    display: 'flex', alignItems: 'center', gap: 8,
    position: 'relative', ...style,
  }}>{children}</div>
);

// Row with AI suggestion bubble attached for one specific cell
const TableRow = ({ row, selected }) => (
  <div style={{
    display: 'flex', flexShrink: 0,
    borderBottom: `1px solid ${aT.borderSoft}`,
    background: selected ? aT.accentSoft : aT.panel,
    position: 'relative',
  }}>
    <Cell w={36} style={{ borderRight: `1px solid ${aT.borderSoft}` }}>
      <Checkbox checked={selected} t={aT}/>
    </Cell>
    <Cell w={48} style={{ padding: 6 }}>
      <div style={{
        width: 36, height: 36, background: row.desc ? `oklch(0.84 0.05 ${row.hue})` : aT.panelMute,
        backgroundImage: row.desc ? 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)' : 'none',
        display: 'grid', placeItems: 'center',
      }}>
        {!row.desc && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={aT.textDim} strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>}
      </div>
    </Cell>
    <Cell w={96} mono dim>{row.sku}</Cell>

    {/* NAME — editable, has AI trigger when AI-active */}
    <Cell w={150} style={{ ...(row.aiActive === 'name' ? { background: aT.accentSoft } : {}), borderRight: `1px solid ${aT.borderSoft}` }}>
      <span style={{ fontStyle: 'italic', fontFamily: aT.serif, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.name}</span>
      {row.aiActive === 'name' && <AiTrigger active/>}
    </Cell>

    <Cell w={64} dim>{row.cat}</Cell>
    <Cell w={72} mono>${row.price}.00</Cell>

    {/* DESCRIPTION — editable, AI trigger always visible on hover (we show it on focused row) */}
    <Cell w={290} dim={!row.desc} style={{ ...(row.aiActive === 'desc' ? { background: aT.accentSoft } : {}) }}>
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {row.desc || <span style={{ color: aT.textDim, fontStyle: 'italic' }}>Empty</span>}
      </span>
      {(selected || row.aiActive === 'desc') && <AiTrigger active={row.aiActive === 'desc'}/>}
    </Cell>

    {/* TAGS — AI auto-tagging shown as dashed chips when row is .aiActive === 'tags' */}
    <Cell w={180} style={{ ...(row.aiActive === 'tags' ? { background: aT.accentSoft } : {}), gap: 4 }}>
      {row.aiActive === 'tags' ? (
        <>
          <TagChip aiSuggested>hands</TagChip>
          <TagChip aiSuggested>birch</TagChip>
          <TagChip aiSuggested>woody</TagChip>
          <Sparkle size={10}/>
        </>
      ) : row.tags.length > 0 ? (
        <>
          {row.tags.slice(0, 3).map((t) => <TagChip key={t}>{t}</TagChip>)}
          {row.tags.length > 3 && <span style={{ fontSize: 10, color: aT.textDim }}>+{row.tags.length - 3}</span>}
        </>
      ) : (
        <span style={{ color: aT.textDim, fontStyle: 'italic', fontSize: 11 }}>—</span>
      )}
    </Cell>

    <Cell w={120}><SyncDots pushed={row.sync}/></Cell>
  </div>
);

// AI suggestion bubble that overlays one selected cell — Cedar Mist · description
const AiSuggestionBubble = () => (
  <div style={{
    position: 'absolute',
    top: 168, left: 502, width: 360,
    background: aT.panel, border: `1px solid ${aT.accent}`, borderRadius: 8,
    boxShadow: '0 14px 36px rgba(124, 92, 255, 0.20)',
    overflow: 'hidden', zIndex: 10,
  }}>
    <div style={{ padding: '10px 14px', background: aT.accentSoft, display: 'flex', alignItems: 'center', gap: 7, borderBottom: `1px solid ${aT.borderSoft}` }}>
      <Sparkle size={12}/>
      <span style={{ fontSize: 11, fontFamily: aT.mono, color: aT.accent, fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase' }}>AI · Rewrite</span>
      <span style={{ fontSize: 10, color: aT.textMute, marginLeft: 'auto', fontFamily: aT.mono }}>0.4s · 0.001 credits</span>
    </div>

    {/* Variation pills at top */}
    <div style={{ padding: '10px 14px 0', display: 'flex', gap: 6 }}>
      {['Shorter','SEO-fy','Make luxe','Translate','Tone'].map((v, i) => (
        <span key={v} style={{
          padding: '4px 9px', fontSize: 10.5, fontFamily: aT.mono,
          background: i === 2 ? aT.text : aT.panelMute,
          color: i === 2 ? aT.panel : aT.textMute,
          borderRadius: 4, cursor: 'pointer',
        }}>{v}</span>
      ))}
    </div>

    {/* Suggestion */}
    <div style={{ padding: '12px 14px' }}>
      <div style={{ fontSize: 12.5, color: aT.text, lineHeight: 1.55, fontFamily: aT.serif, fontStyle: 'italic' }}>
        "An evening rain on cedar planks. A hand soap that pulls the studio's quiet into the house — slow lather, lingering finish."
      </div>
      <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '6px 14px', background: aT.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>Use</button>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '6px 12px', border: `1px solid ${aT.border}`, borderRadius: 5 }}>Try again</button>
        <div style={{ flex: 1 }}/>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: aT.textMute }}>Apply to 47 Hands →</button>
      </div>
    </div>
  </div>
);

// Right-side inspector — focused on what AI just did, lives in same surface
const SotInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${aT.borderSoft}` }}>
      <Caps t={aT}>Selected · 1 product</Caps>
      <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2, fontFamily: aT.serif, fontStyle: 'italic' }}>Cedar Mist</div>
      <div style={{ fontSize: 11, color: aT.textMute, fontFamily: aT.mono, marginTop: 2 }}>HND-0421 · Hands</div>
    </div>

    <InspectorGroup t={aT} title="AI assistant">
      <AiQuickItem
        icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={aT.accent} strokeWidth="1.6" strokeLinecap="round"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>}
        title="Rewrite description"
        sub="3 tones available"
      />
      <AiQuickItem
        icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={aT.accent} strokeWidth="1.6" strokeLinecap="round"><path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/></svg>}
        title="Translate to language"
        sub="Swedish, German, Japanese…"
      />
      <AiQuickItem
        icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={aT.accent} strokeWidth="1.6" strokeLinecap="round"><path d="M20.6 14.6 21 12l-2.6-1L17 8l-2.6.4L12 6 9.6 8.4 7 8l-1.4 3L3 12l.4 2.6L1 17l2.6 1L5 21l2.6-.4L10 23l2.4-2.4L15 21l1.4-3 2.6-1z"/></svg>}
        title="Suggest tags"
        sub="From product photo + name"
        badge="auto"
      />
      <AiQuickItem
        icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={aT.accent} strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>}
        title="SEO check for Etsy"
        sub="Title, tags, description"
      />
      <AiQuickItem
        icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={aT.accent} strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 1v6M12 17v6M4.22 4.22l4.24 4.24M15.54 15.54l4.24 4.24M1 12h6M17 12h6"/></svg>}
        title="Generate variants"
        sub="Different image angles"
      />
    </InspectorGroup>

    <InspectorGroup t={aT} title="Where this product lives">
      <div style={{ fontSize: 11, color: aT.textMute, lineHeight: 1.5 }}>
        Used in <strong style={{ color: aT.text }}>1 catalog</strong>, pushed to <strong style={{ color: aT.text }}>2 stores</strong>.
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: aT.panelMute, borderRadius: 5, fontSize: 11 }}>
        <div style={{ width: 18, height: 22, background: '#c9a380', flexShrink: 0 }}/>
        <span style={{ flex: 1, fontStyle: 'italic', fontFamily: aT.serif }}>Spring '26</span>
        <span style={{ color: aT.textDim, fontFamily: aT.mono, fontSize: 9.5 }}>p.04</span>
      </div>
    </InspectorGroup>

    <InspectorGroup t={aT} title="Change history">
      <div style={{ fontSize: 10.5, color: aT.textMute, lineHeight: 1.6 }}>
        <div><span style={{ fontFamily: aT.mono }}>2h</span> · You edited price</div>
        <div><span style={{ fontFamily: aT.mono }}>1d</span> · AI rewrote description</div>
        <div><span style={{ fontFamily: aT.mono }}>3d</span> · Imported from CSV</div>
      </div>
    </InspectorGroup>
  </>
);

const AiQuickItem = ({ icon, title, sub, badge }) => (
  <div style={{ display: 'flex', gap: 9, padding: '6px 0', cursor: 'pointer', alignItems: 'flex-start' }}>
    <div style={{ width: 22, height: 22, borderRadius: 5, background: aT.accentSoft, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      {icon}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ fontSize: 12, color: aT.text }}>{title}</div>
        {badge && <Pill t={aT} tone="accent" style={{ fontSize: 9 }}>{badge}</Pill>}
      </div>
      <div style={{ fontSize: 10.5, color: aT.textMute, marginTop: 2 }}>{sub}</div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 1 — AI INLINE IN DATA TABLE
// ─────────────────────────────────────────────────────────────

const DataTabRail = ({ active }) => {
  // Different left rail — Data view has a slightly different tab set
  const tabs = [
    { id: 'products', label: 'Products' },
    { id: 'images',   label: 'Images' },
    { id: 'brand',    label: 'Brand' },
    { id: 'catalogs', label: 'Catalogs' },
    { id: 'dest',     label: 'Destinations' },
  ];
  return (
    <div style={{
      width: 64, flexShrink: 0, background: aT.panelDeep, borderRight: `1px solid ${aT.border}`,
      display: 'flex', flexDirection: 'column', paddingTop: 6,
    }}>
      {tabs.map((tab) => (
        <div key={tab.id} style={{
          padding: '12px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
          position: 'relative', cursor: 'pointer',
          background: active === tab.id ? aT.panel : 'transparent',
        }}>
          {active === tab.id && (
            <div style={{ position: 'absolute', left: 0, top: 6, bottom: 6, width: 2, background: aT.accent, borderRadius: '0 2px 2px 0' }}/>
          )}
          <DataTabIcon kind={tab.id} active={active === tab.id}/>
          <div style={{ fontSize: 9.5, fontFamily: aT.mono, color: active === tab.id ? aT.text : aT.textDim, letterSpacing: '0.02em' }}>{tab.label}</div>
        </div>
      ))}
    </div>
  );
};

const DataTabIcon = ({ kind, active }) => {
  const c = active ? aT.accent : aT.textMute;
  const d = {
    products: <><rect x="3" y="6" width="18" height="14" rx="1"/><path d="M3 10h18M8 6V4h8v2"/></>,
    images:   <><rect x="3" y="3" width="18" height="18" rx="1"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></>,
    brand:    <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill={c}/></>,
    catalogs: <><rect x="5" y="3" width="11" height="14" rx="1"/><path d="M9 7h4M9 11h4M9 15h2"/></>,
    dest:     <><polygon points="3 11 22 2 13 21 11 13 3 11"/></>,
  }[kind];
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
};

const ScrAiInline = () => (
  <div style={{ width: '100%', height: '100%', background: aT.bg, color: aT.text, fontFamily: aT.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={aT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <DataTabRail active="products"/>

      {/* Main panel — table + top strips */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: aT.bg, position: 'relative' }}>
        <SotTopStrip/>
        <SotToolbar/>
        <div style={{ flex: 1, overflow: 'auto', background: aT.panel, position: 'relative' }}>
          <TableHead/>
          {SOT_ROWS.map((r) => (
            <TableRow key={r.sku} row={r} selected={r.sku === 'HND-0421'}/>
          ))}
        </div>
        <AiSuggestionBubble/>
      </div>

      <div style={{ width: 300, flexShrink: 0, background: aT.panel, borderLeft: `1px solid ${aT.border}`, overflow: 'auto' }}>
        <SotInspector/>
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 2 — ASK PRODULOG (⌘K) command bar
// ─────────────────────────────────────────────────────────────

const AskExample = ({ icon, query, sub, result, sel }) => (
  <div style={{
    padding: '12px 14px', borderRadius: 7,
    background: sel ? aT.accentSoft : 'transparent',
    border: sel ? `1px solid ${aT.accent}` : '1px solid transparent',
    cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'flex-start',
  }}>
    <div style={{ width: 26, height: 26, borderRadius: 6, background: sel ? aT.accent : aT.panelMute, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      {React.cloneElement(icon, { stroke: sel ? '#fff' : aT.textMute })}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 13, color: aT.text, fontFamily: aT.font, lineHeight: 1.3 }}>{query}</div>
      <div style={{ fontSize: 11, color: aT.textMute, marginTop: 3 }}>{sub}</div>
    </div>
    {result && (
      <div style={{ fontSize: 10.5, fontFamily: aT.mono, color: aT.textDim, flexShrink: 0, alignSelf: 'center' }}>{result}</div>
    )}
  </div>
);

const AskGroup = ({ label, children }) => (
  <div style={{ padding: '6px 8px' }}>
    <div style={{ padding: '4px 12px', fontSize: 10, fontFamily: aT.mono, color: aT.textDim, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
    {children}
  </div>
);

const AskBar = () => (
  <div style={{
    position: 'absolute', top: 80, left: '50%', transform: 'translateX(-50%)',
    width: 620, background: aT.panel, border: `1px solid ${aT.border}`, borderRadius: 14,
    boxShadow: '0 30px 80px rgba(60,52,30,0.30)',
    overflow: 'hidden', zIndex: 20,
  }}>
    {/* Input */}
    <div style={{ padding: '18px 22px', borderBottom: `1px solid ${aT.borderSoft}`, display: 'flex', alignItems: 'center', gap: 14 }}>
      <Sparkle size={18} color={aT.accent}/>
      <div style={{ flex: 1, fontSize: 17, color: aT.text, lineHeight: 1, fontFamily: aT.font, letterSpacing: '-0.005em', display: 'flex', alignItems: 'center', gap: 1 }}>
        translate Hands descriptions to Swedish
        <span style={{ width: 1.5, height: 17, background: aT.accent, animation: 'blink 1s infinite' }}/>
      </div>
      <span style={{ padding: '3px 8px', background: aT.panelMute, borderRadius: 4, fontFamily: aT.mono, fontSize: 11, color: aT.textMute }}>esc</span>
    </div>

    {/* Match preview banner — what would happen */}
    <div style={{ padding: '12px 22px', background: aT.accentSoft, borderBottom: `1px solid ${aT.borderSoft}`, display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, color: aT.accent, fontWeight: 500 }}>Will translate 47 descriptions · EN → SV · ~ 6 sec</div>
        <div style={{ fontSize: 11, color: aT.textMute, marginTop: 3, lineHeight: 1.45 }}>
          Saved as language variant. Originals untouched. You can review each before publishing.
        </div>
      </div>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, padding: '7px 14px', background: aT.accent, color: '#fff', borderRadius: 6, fontWeight: 500 }}>
        Run ↵
      </button>
    </div>

    {/* Below — alternative interpretations + recent + categories */}
    <div style={{ maxHeight: 340, overflow: 'auto' }}>
      <AskGroup label="Did you mean">
        <AskExample
          sel
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><path d="M5 8h14M9 4l-4 8 4 8M12 22l4-10-4-10"/></svg>}
          query="Translate 47 Hands descriptions · EN → Swedish"
          sub="Stored as language variant"
        />
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><path d="M5 8h14M9 4l-4 8 4 8M12 22l4-10-4-10"/></svg>}
          query="Translate 312 products · EN → Swedish"
          sub="All categories, not just Hands"
        />
      </AskGroup>

      <AskGroup label="Other things you might want">
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>}
          query="Find Hands products without lifestyle photos"
          sub="Filter the table"
          result="12 results"
        />
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>}
          query="Rewrite all Hands descriptions in a more luxe tone"
          sub="Bulk rewrite · review before applying"
        />
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>}
          query="Push all Hands updates to Etsy"
          sub="Only changed fields, since last sync"
          result="47 will sync"
        />
      </AskGroup>

      <AskGroup label="Recent">
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>}
          query="Make Spring '26 cover headline more poetic"
          sub="Yesterday · cover updated"
        />
        <AskExample
          icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>}
          query="Clean 12 phone photos and tag them"
          sub="3 days ago · 12 images updated"
        />
      </AskGroup>
    </div>

    {/* Footer */}
    <div style={{ padding: '10px 22px', borderTop: `1px solid ${aT.borderSoft}`, background: aT.panelMute, display: 'flex', alignItems: 'center', gap: 14, fontSize: 10.5, color: aT.textMute, fontFamily: aT.mono }}>
      <span><kbd style={kbdStyle}>↑↓</kbd> navigate</span>
      <span><kbd style={kbdStyle}>↵</kbd> run</span>
      <span><kbd style={kbdStyle}>⇥</kbd> refine</span>
      <div style={{ flex: 1 }}/>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <Sparkle size={9.5}/>
        Produlog AI · learns from your edits
      </span>
    </div>
  </div>
);

const kbdStyle = {
  padding: '1px 5px', background: aT.panel, border: `1px solid ${aT.border}`,
  borderRadius: 3, fontFamily: 'inherit', fontSize: 10,
};

// Below the bar — dimmed app screen showing the context
const ScrAiCommandBar = () => (
  <div style={{ width: '100%', height: '100%', background: aT.bg, color: aT.text, fontFamily: aT.font, display: 'flex', flexDirection: 'column', position: 'relative' }}>
    {/* Dimmed background — same Data table as board 1 */}
    <div style={{ position: 'absolute', inset: 0, filter: 'blur(1.5px)', opacity: 0.55, pointerEvents: 'none' }}>
      <RcTopBar t={aT}/>
      <div style={{ display: 'flex', height: 'calc(100% - 48px)' }}>
        <DataTabRail active="products"/>
        <div style={{ flex: 1, background: aT.panel }}>
          <SotTopStrip/>
          <SotToolbar/>
          <TableHead/>
          {SOT_ROWS.slice(0, 5).map((r) => <TableRow key={r.sku} row={r}/>)}
        </div>
      </div>
    </div>
    {/* Dim overlay */}
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(20, 18, 14, 0.18)', pointerEvents: 'none' }}/>
    <AskBar/>
  </div>
);

// Local keyframes injector — cursor blink in command bar
const AiCss = () => (
  <style dangerouslySetInnerHTML={{ __html: `
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
  `}}/>
);

const ScrAiInlineWrapped = () => (<><AiCss/><ScrAiInline/></>);
const ScrAiCommandBarWrapped = () => (<><AiCss/><ScrAiCommandBar/></>);

// ─────────────────────────────────────────────────────────────
// Exports — also re-expose the primitives for file 2
// ─────────────────────────────────────────────────────────────
Object.assign(window, {
  ScrAiInline: ScrAiInlineWrapped,
  ScrAiCommandBar: ScrAiCommandBarWrapped,
  Sparkle, AiTrigger, DestPill, SotTopStrip, SotToolbar, TableHead, TableRow,
  SOT_ROWS, DataTabRail, AiQuickItem,
  aT,
});
