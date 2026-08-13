/* global React, rcLT, RcTopBar, RcTabRail, RcPagesPanel, RcContentPanel,
   RcPageRail, InspectorGroup, InspectorRow, InspValue, Segmented, Pill,
   Caps, RcIcon, Checkbox, RC_PRODUCTS */

// Onboarding / first-run flow. 5 artboards.
// Promise: spreadsheet (or store) in → catalog out, in seconds.

const onbT = rcLT;

// ─────────────────────────────────────────────────────────────
// Wizard chrome — minimal top bar, centered content
// ─────────────────────────────────────────────────────────────
const ObTopBar = ({ step }) => (
  <div style={{
    height: 56, flexShrink: 0, background: onbT.panel,
    borderBottom: `1px solid ${onbT.border}`,
    display: 'flex', alignItems: 'center', padding: '0 20px', gap: 18,
    fontFamily: onbT.font,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <div style={{ width: 22, height: 22, background: onbT.text, borderRadius: 5, position: 'relative' }}>
        <div style={{ position: 'absolute', inset: 5, background: onbT.accent, borderRadius: 1 }}/>
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' }}>Produlog</div>
    </div>

    <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
      {['Source', 'Map', 'Review', 'Template', 'Done'].map((label, i) => (
        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <div style={{
              width: 18, height: 18, borderRadius: 999,
              border: `1.5px solid ${i <= step ? onbT.accent : onbT.border}`,
              background: i < step ? onbT.accent : i === step ? onbT.panel : 'transparent',
              display: 'grid', placeItems: 'center',
              color: i === step ? onbT.accent : '#fff',
              fontSize: 9.5, fontWeight: 600, fontFamily: onbT.mono,
            }}>
              {i < step ? '✓' : i === step ? i + 1 : i + 1}
            </div>
            <div style={{ fontSize: 11.5, color: i === step ? onbT.text : onbT.textMute, fontWeight: i === step ? 500 : 400 }}>{label}</div>
          </div>
          {i < 4 && <div style={{ width: 24, height: 1, background: i < step ? onbT.accent : onbT.borderSoft }}/>}
        </div>
      ))}
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: onbT.textMute }}>Save & exit</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: onbT.text, padding: '6px 12px', border: `1px solid ${onbT.border}`, borderRadius: 6 }}>Need help?</button>
    </div>
  </div>
);

const ObWrap = ({ step, children }) => (
  <div style={{ width: '100%', height: '100%', background: onbT.bg, color: onbT.text, fontFamily: onbT.font, display: 'flex', flexDirection: 'column' }}>
    <ObTopBar step={step}/>
    <div style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 1080, padding: '40px 32px' }}>{children}</div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 1 — SOURCE PICKER
// ─────────────────────────────────────────────────────────────
const ObHeading = ({ pre, title, sub }) => (
  <div style={{ marginBottom: 28 }}>
    {pre && <Caps t={onbT}>{pre}</Caps>}
    <div style={{ fontFamily: onbT.serif, fontSize: 38, fontStyle: 'italic', letterSpacing: '-0.025em', marginTop: 6, color: onbT.text, lineHeight: 1.1 }}>{title}</div>
    {sub && <div style={{ fontSize: 14, color: onbT.textMute, marginTop: 10, lineHeight: 1.55, maxWidth: 560 }}>{sub}</div>}
  </div>
);

const SourceCard = ({ icon, label, sub, accent, time, primary }) => (
  <div style={{
    background: onbT.panel,
    border: primary ? `1.5px solid ${onbT.accent}` : `1px solid ${onbT.border}`,
    borderRadius: 10, padding: 18, cursor: 'pointer',
    display: 'flex', flexDirection: 'column', gap: 12, height: 178, position: 'relative',
    boxShadow: primary ? `0 8px 24px rgba(124, 92, 255, 0.10)` : 'none',
  }}>
    {primary && (
      <div style={{ position: 'absolute', top: -10, left: 14, background: onbT.accent, color: '#fff', fontSize: 9.5, fontFamily: onbT.mono, padding: '3px 8px', borderRadius: 4, letterSpacing: '0.04em' }}>
        FASTEST
      </div>
    )}
    <div style={{ width: 40, height: 40, borderRadius: 8, background: accent || onbT.panelMute, display: 'grid', placeItems: 'center' }}>
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 14.5, fontWeight: 600, color: onbT.text }}>{label}</div>
      <div style={{ fontSize: 11.5, color: onbT.textMute, marginTop: 3, lineHeight: 1.45 }}>{sub}</div>
    </div>
    <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10.5, fontFamily: onbT.mono, color: onbT.textDim }}>
      <span>~ {time}</span>
      <span style={{ color: onbT.text }}>→</span>
    </div>
  </div>
);

const ScrObSource = () => (
  <ObWrap step={0}>
    <ObHeading
      pre="Welcome to Produlog · Atelier Studio"
      title="Where are your products today?"
      sub="Bring them in once. Produlog keeps your data, images, and brand in sync — so every catalog you make stays current automatically."
    />

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
      <SourceCard
        primary
        time="2 min"
        accent="#e8f0e8"
        label="CSV or Excel"
        sub="Drop a spreadsheet — even messy. Smart column matching figures out the rest."
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3a8a4a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6M9 17h6M9 9h2"/></svg>
        }
      />
      <SourceCard
        time="3 min"
        accent="#e6f0e6"
        label="Shopify"
        sub="Connect your store. Products and images come over automatically."
        icon={<div style={{ width: 24, height: 24, borderRadius: 5, background: '#7ab55c', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 14, fontFamily: onbT.serif }}>S</div>}
      />
      <SourceCard
        time="3 min"
        accent="#f0eae3"
        label="Squarespace"
        sub="Pull product catalog directly from your Squarespace commerce site."
        icon={<div style={{ width: 24, height: 24, borderRadius: 5, background: '#222', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 11, fontFamily: onbT.mono, fontWeight: 600 }}>Sq</div>}
      />
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 28 }}>
      <SourceCard
        time="3 min"
        accent="#f7e4d6"
        label="Etsy"
        sub="Connect your shop and import listings."
        icon={<div style={{ width: 24, height: 24, borderRadius: 5, background: '#f1641e', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 13, fontFamily: onbT.serif }}>E</div>}
      />
      <SourceCard
        time="3 min"
        accent="#e8e8f3"
        label="WooCommerce"
        sub="Pull from your WordPress store."
        icon={<div style={{ width: 24, height: 24, borderRadius: 5, background: '#7f54b3', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 12 }}>W</div>}
      />
      <SourceCard
        time="3 min"
        accent="#dfe9f7"
        label="Airtable"
        sub="Link a base. Two-way sync."
        icon={<div style={{ width: 24, height: 24, borderRadius: 5, background: '#ffbf00', display: 'grid', placeItems: 'center', color: '#000', fontWeight: 700, fontSize: 11 }}>At</div>}
      />
      <SourceCard
        time="20 min"
        accent={onbT.panelMute}
        label="Start blank"
        sub="Add products one by one. Best for under 10 items."
        icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={onbT.textMute} strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}
      />
    </div>

    <div style={{
      padding: '14px 18px', background: onbT.accentSoft, borderRadius: 8,
      display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5, color: onbT.text,
    }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={onbT.accent} strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
      <div style={{ flex: 1 }}>
        <strong>Multiple sources? No problem.</strong> You can add a second source any time. Produlog dedupes by SKU.
      </div>
    </div>
  </ObWrap>
);

// ─────────────────────────────────────────────────────────────
// Board 2 — CSV COLUMN MAPPING
// ─────────────────────────────────────────────────────────────

const CsvCell = ({ children, w, dim, mono, accent }) => (
  <div style={{
    padding: '7px 10px', width: w, flexShrink: 0,
    fontSize: 11, fontFamily: mono ? onbT.mono : onbT.font,
    color: accent ? onbT.accent : dim ? onbT.textDim : onbT.text,
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  }}>{children}</div>
);

const CsvHeader = ({ children, w, mapped, conf }) => (
  <div style={{
    width: w, padding: '8px 10px', background: onbT.panelMute,
    borderRight: `1px solid ${onbT.borderSoft}`, flexShrink: 0,
    display: 'flex', flexDirection: 'column', gap: 4,
  }}>
    <div style={{ fontSize: 10, fontFamily: onbT.mono, color: onbT.textMute, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{children}</div>
    {mapped && (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 4, padding: '3px 6px',
        background: conf === 'high' ? '#eaf5ec' : conf === 'med' ? '#fdf4d7' : '#fceaea',
        color: conf === 'high' ? '#2d6c3d' : conf === 'med' ? '#8a6f10' : '#9a3a3a',
        borderRadius: 4, fontSize: 10, fontFamily: onbT.mono,
      }}>
        <span style={{ width: 5, height: 5, borderRadius: 999, background: conf === 'high' ? '#3a8a4a' : conf === 'med' ? '#c8941f' : '#c43d3d' }}/>
        → {mapped}
      </div>
    )}
  </div>
);

const ScrObMap = () => {
  const cols = [
    { src: 'product_name',  w: 130, mapped: 'product.name',         conf: 'high' },
    { src: 'sku_code',      w: 100, mapped: 'product.sku',          conf: 'high' },
    { src: 'list_price_usd',w: 110, mapped: 'product.price',        conf: 'high' },
    { src: 'category',      w: 90,  mapped: 'product.category',     conf: 'high' },
    { src: 'short_desc',    w: 180, mapped: 'product.description',  conf: 'med'  },
    { src: 'inventory',     w: 80,  mapped: null,                   conf: null   },
    { src: 'img_url_1',     w: 140, mapped: 'product.image_primary',conf: 'high' },
  ];
  const rows = [
    ['Cedar Mist',     'HND-0421', '24.00', 'Hands', 'Forest air after rain — a hand soap…',     '128', 'cdn.atelier.../cedar-mist-01.jpg'],
    ['Lavender Salt',  'BDY-0203', '32.00', 'Body',  'Coarse bath salts steeped in lavender oil.','64',  'cdn.atelier.../lav-salt-01.jpg'],
    ['Sage No. 3',     'HND-0418', '28.00', 'Hands', 'Bright kitchen herb soap.',                 '212', 'cdn.atelier.../sage-no3-01.jpg'],
    ['Oat Milk Bar',   'BDY-0301', '14.00', 'Body',  'Creamy bar with rolled oats.',              '450', 'cdn.atelier.../oat-bar-01.jpg'],
    ['Wild Iris',      'HAR-0107', '36.00', 'Hair',  'Dry shampoo with iris.',                    '88',  'cdn.atelier.../wild-iris-01.jpg'],
  ];

  return (
    <ObWrap step={1}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 22, gap: 24 }}>
        <div>
          <Caps t={onbT}>products.csv · 312 rows · 7 columns</Caps>
          <div style={{ fontFamily: onbT.serif, fontSize: 30, fontStyle: 'italic', letterSpacing: '-0.02em', marginTop: 4, color: onbT.text }}>
            We figured out 6 of 7 columns
          </div>
          <div style={{ fontSize: 13, color: onbT.textMute, marginTop: 6, maxWidth: 520, lineHeight: 1.5 }}>
            Glance through. Drag a column header to remap it, or leave the unmapped one as-is — you can add it as a custom field later.
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', flexShrink: 0 }}>
          <Pill t={onbT} tone="ok"><span style={{ width: 6, height: 6, borderRadius: 999, background: '#3a8a4a' }}/> 6 high confidence</Pill>
          <Pill t={onbT}><span style={{ width: 6, height: 6, borderRadius: 999, background: '#c8941f' }}/> 1 medium</Pill>
          <Pill t={onbT}><span style={{ width: 6, height: 6, borderRadius: 999, background: onbT.textDim }}/> 1 unmapped</Pill>
        </div>
      </div>

      {/* CSV table */}
      <div style={{ background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 8, overflow: 'hidden', marginBottom: 18 }}>
        {/* Header row */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${onbT.border}` }}>
          {cols.map((c) => (
            <CsvHeader key={c.src} w={c.w} mapped={c.mapped} conf={c.conf}>{c.src}</CsvHeader>
          ))}
        </div>
        {/* Body */}
        {rows.map((row, i) => (
          <div key={i} style={{ display: 'flex', borderBottom: i < rows.length - 1 ? `1px solid ${onbT.borderSoft}` : 'none' }}>
            {row.map((val, j) => (
              <CsvCell key={j} w={cols[j].w} mono={j === 1 || j === 6} dim={cols[j].mapped == null}>{val}</CsvCell>
            ))}
          </div>
        ))}
        <div style={{ padding: '8px 10px', fontSize: 10.5, color: onbT.textDim, fontFamily: onbT.mono, background: onbT.panelMute, textAlign: 'center' }}>
          … 307 more rows
        </div>
      </div>

      {/* Unmapped column callout */}
      <div style={{ display: 'flex', gap: 14, padding: '14px 16px', background: onbT.panel, border: `1px solid ${onbT.borderSoft}`, borderRadius: 8, marginBottom: 20 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: onbT.panelMute, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={onbT.textMute} strokeWidth="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600 }}>What should we do with <span style={{ fontFamily: onbT.mono }}>inventory</span>?</div>
          <div style={{ fontSize: 11.5, color: onbT.textMute, marginTop: 4 }}>It looks like stock levels. Catalogs don't usually show inventory, but you can keep it as a custom field for filtering ("only show in-stock").</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '5px 10px', border: `1px solid ${onbT.border}`, borderRadius: 5 }}>Skip</button>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '5px 10px', background: onbT.text, color: onbT.panel, borderRadius: 5 }}>Keep as custom</button>
        </div>
      </div>

      {/* Footer actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: onbT.textMute }}>← Back</button>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#fff', background: onbT.accent, padding: '10px 22px', borderRadius: 7 }}>Continue · Import 312 products →</button>
      </div>
    </ObWrap>
  );
};

// ─────────────────────────────────────────────────────────────
// Board 3 — MAGIC MOMENT (what we see)
// ─────────────────────────────────────────────────────────────

const CategoryCard = ({ name, count, hue, sample }) => (
  <div style={{
    background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 10,
    padding: 16, display: 'flex', flexDirection: 'column', gap: 12,
  }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <div style={{ fontFamily: onbT.serif, fontSize: 18, fontStyle: 'italic' }}>{name}</div>
      <div style={{ fontFamily: onbT.mono, fontSize: 11, color: onbT.textMute }}>{count} products</div>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} style={{
          aspectRatio: '1', background: `oklch(${0.78 - (i % 3) * 0.04} 0.06 ${hue + (i * 8)})`,
          backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
        }}/>
      ))}
    </div>
    <div style={{ fontSize: 10.5, color: onbT.textMute, fontFamily: onbT.mono }}>{sample}</div>
  </div>
);

const Stat = ({ value, label, accent }) => (
  <div style={{ flex: 1, padding: '14px 18px', background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 8 }}>
    <div style={{ fontFamily: onbT.serif, fontSize: 32, fontStyle: 'italic', letterSpacing: '-0.02em', color: accent || onbT.text, lineHeight: 1 }}>{value}</div>
    <div style={{ fontSize: 11, color: onbT.textMute, marginTop: 6, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: onbT.mono }}>{label}</div>
  </div>
);

const ScrObReview = () => (
  <ObWrap step={2}>
    <div style={{ marginBottom: 26 }}>
      <Caps t={onbT}>Import complete · 4 seconds</Caps>
      <div style={{ fontFamily: onbT.serif, fontSize: 42, fontStyle: 'italic', letterSpacing: '-0.025em', marginTop: 6, color: onbT.text, lineHeight: 1.05 }}>
        Looking good, Mira.
      </div>
      <div style={{ fontSize: 14, color: onbT.textMute, marginTop: 10, maxWidth: 600, lineHeight: 1.55 }}>
        We found <strong style={{ color: onbT.text }}>312 products across 4 categories</strong>. Images are linked, prices are clean. Here's a snapshot of your workspace.
      </div>
    </div>

    {/* Stats row */}
    <div style={{ display: 'flex', gap: 12, marginBottom: 22 }}>
      <Stat value="312" label="Products"/>
      <Stat value="4" label="Categories"/>
      <Stat value="287" label="Images linked"/>
      <Stat value="25" accent={onbT.warn} label="Missing images"/>
    </div>

    {/* Categories */}
    <Caps t={onbT} style={{ marginBottom: 12 }}>Categories</Caps>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 22 }}>
      <CategoryCard name="Hands"  count={47}  hue={30}  sample="Cedar Mist, Sage No. 3, …"/>
      <CategoryCard name="Body"   count={89}  hue={280} sample="Lavender Salt, Oat Bar, …"/>
      <CategoryCard name="Hair"   count={31}  hue={260} sample="Wild Iris, Birch Tonic, …"/>
      <CategoryCard name="Home"   count={145} hue={130} sample="Linden Candle, Pine Spray, …"/>
    </div>

    {/* Issues callout (friendly, never scary) */}
    <div style={{
      padding: '16px 20px', background: '#fdf6e3', borderRadius: 10,
      display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 26,
    }}>
      <div style={{ width: 32, height: 32, borderRadius: 7, background: '#f0d36a', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a6f10" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#5a4708' }}>25 products are missing photos</div>
        <div style={{ fontSize: 11.5, color: '#7a5d0d', marginTop: 4, lineHeight: 1.5 }}>
          We can use placeholders for now, or you can <strong>upload a phone photo of each product</strong> and Produlog's AI will clean them into studio shots. Either way — let's get your first catalog up first.
        </div>
      </div>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: '#5a4708', padding: '6px 10px', flexShrink: 0 }}>I'll do this later</button>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: onbT.textMute }}>← Back</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#fff', background: onbT.accent, padding: '12px 26px', borderRadius: 7 }}>
        Pick a template →
      </button>
    </div>
  </ObWrap>
);

// ─────────────────────────────────────────────────────────────
// Board 4 — TEMPLATE PICKER (with your products!)
// ─────────────────────────────────────────────────────────────

const TplPreview = ({ kind, hue = 30 }) => {
  const paper = onbT.paper;
  if (kind === 'editorial') {
    return (
      <svg viewBox="0 0 200 130" style={{ width: '100%', display: 'block' }}>
        <rect width="200" height="130" fill={paper}/>
        <rect x="10" y="10" width="84" height="110" fill={`oklch(0.78 0.06 ${hue})`}/>
        <text x="104" y="32" fontFamily="Georgia" fontStyle="italic" fontSize="12" fill={onbT.text}>Cedar Mist</text>
        <line x1="104" y1="40" x2="186" y2="40" stroke={onbT.textDim} strokeWidth="0.5"/>
        <text x="104" y="52" fontFamily="monospace" fontSize="6" fill={onbT.textMute}>HANDS · $24</text>
        <rect x="104" y="62" width="82" height="2" fill={onbT.textDim} opacity="0.5"/>
        <rect x="104" y="68" width="76" height="2" fill={onbT.textDim} opacity="0.5"/>
        <rect x="104" y="74" width="68" height="2" fill={onbT.textDim} opacity="0.5"/>
      </svg>
    );
  }
  if (kind === 'grid') {
    return (
      <svg viewBox="0 0 200 130" style={{ width: '100%', display: 'block' }}>
        <rect width="200" height="130" fill={paper}/>
        {Array.from({ length: 6 }).map((_, i) => {
          const x = 12 + (i % 3) * 60;
          const y = 14 + Math.floor(i / 3) * 56;
          return (
            <g key={i}>
              <rect x={x} y={y} width="50" height="36" fill={`oklch(0.78 0.06 ${hue + i * 20})`}/>
              <text x={x} y={y + 46} fontFamily="Georgia" fontStyle="italic" fontSize="5" fill={onbT.text}>Cedar Mist</text>
              <text x={x} y={y + 52} fontFamily="monospace" fontSize="4" fill={onbT.textMute}>$24</text>
            </g>
          );
        })}
      </svg>
    );
  }
  if (kind === 'lookbook') {
    return (
      <svg viewBox="0 0 200 130" style={{ width: '100%', display: 'block' }}>
        <rect width="200" height="130" fill={`oklch(0.72 0.07 ${hue})`}/>
        <text x="14" y="118" fontFamily="Georgia" fontStyle="italic" fontSize="14" fill="#fff">Spring '26</text>
        <text x="14" y="12" fontFamily="monospace" fontSize="5" fill="#fff" opacity="0.7">ATELIER</text>
      </svg>
    );
  }
  if (kind === 'magazine') {
    return (
      <svg viewBox="0 0 200 130" style={{ width: '100%', display: 'block' }}>
        <rect width="200" height="130" fill={paper}/>
        <rect width="100" height="130" fill={`oklch(0.76 0.07 ${hue})`}/>
        <text x="108" y="22" fontFamily="Georgia" fontStyle="italic" fontSize="11" fill={onbT.text}>The Spring</text>
        <text x="108" y="34" fontFamily="Georgia" fontStyle="italic" fontSize="11" fill={onbT.text}>Edit</text>
        {[44, 50, 56, 62, 68, 74, 80, 86].map((y, i) => (
          <rect key={i} x="108" y={y} width={70 - i * 3} height="1.5" fill={onbT.textDim} opacity="0.6"/>
        ))}
      </svg>
    );
  }
  if (kind === 'wholesale') {
    return (
      <svg viewBox="0 0 200 130" style={{ width: '100%', display: 'block' }}>
        <rect width="200" height="130" fill={paper}/>
        {Array.from({ length: 12 }).map((_, i) => {
          const x = 10 + (i % 4) * 47;
          const y = 12 + Math.floor(i / 4) * 35;
          return (
            <g key={i}>
              <rect x={x} y={y} width="42" height="20" fill={`oklch(0.78 0.05 ${hue + i * 12})`}/>
              <text x={x} y={y + 28} fontFamily="monospace" fontSize="3.5" fill={onbT.textMute}>HND-{421 + i}</text>
              <text x={x + 24} y={y + 28} fontFamily="monospace" fontSize="3.5" fill={onbT.text}>${24 + i}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  return null;
};

const TplCard = ({ name, kind, hue, pages, sel, badge }) => (
  <div style={{
    background: onbT.panel,
    border: sel ? `2px solid ${onbT.accent}` : `1px solid ${onbT.border}`,
    borderRadius: 10, padding: sel ? 7 : 8, cursor: 'pointer',
    display: 'flex', flexDirection: 'column',
    boxShadow: sel ? `0 12px 30px rgba(124, 92, 255, 0.16)` : 'none',
    position: 'relative',
  }}>
    {badge && (
      <div style={{ position: 'absolute', top: -8, right: 10, background: onbT.text, color: onbT.panel, fontSize: 9, fontFamily: onbT.mono, padding: '2px 7px', borderRadius: 3, letterSpacing: '0.04em' }}>
        {badge}
      </div>
    )}
    <div style={{ borderRadius: 5, overflow: 'hidden', border: `1px solid ${onbT.borderSoft}` }}>
      <TplPreview kind={kind} hue={hue}/>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 4px 2px' }}>
      <div>
        <div style={{ fontSize: 12.5, fontWeight: 500, fontFamily: onbT.serif, fontStyle: 'italic' }}>{name}</div>
        <div style={{ fontSize: 10, color: onbT.textMute, fontFamily: onbT.mono, marginTop: 1 }}>{pages} pages</div>
      </div>
      {sel && (
        <div style={{ width: 18, height: 18, borderRadius: 999, background: onbT.accent, display: 'grid', placeItems: 'center' }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
      )}
    </div>
  </div>
);

const ScrObTemplate = () => (
  <ObWrap step={3}>
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 24, marginBottom: 26 }}>
      <div>
        <Caps t={onbT}>Pick a template</Caps>
        <div style={{ fontFamily: onbT.serif, fontSize: 34, fontStyle: 'italic', letterSpacing: '-0.025em', marginTop: 4, color: onbT.text }}>
          Previewed with your products.
        </div>
        <div style={{ fontSize: 13, color: onbT.textMute, marginTop: 8, maxWidth: 540, lineHeight: 1.55 }}>
          Every preview below shows <strong>your real catalog</strong>, not stock photos. Hover any template to flip through the spreads. You can switch later.
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 7, padding: 4 }}>
        {['All 24', 'Recommended 5', 'Beauty', 'Lookbook', 'Wholesale'].map((c, i) => (
          <span key={c} style={{
            padding: '6px 11px', fontSize: 11, fontFamily: onbT.mono,
            background: i === 1 ? onbT.text : 'transparent',
            color: i === 1 ? onbT.panel : onbT.textMute,
            borderRadius: 4, cursor: 'pointer',
          }}>{c}</span>
        ))}
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
      <TplCard name="Editorial" kind="editorial" hue={30} pages={16} sel badge="MATCH FOR ATELIER"/>
      <TplCard name="Studio Grid" kind="grid" hue={30} pages={12}/>
      <TplCard name="Lookbook" kind="lookbook" hue={280} pages={20}/>
      <TplCard name="The Edit" kind="magazine" hue={130} pages={24}/>
      <TplCard name="Wholesale" kind="wholesale" hue={30} pages={8}/>
      <TplCard name="Catalogue No. 1" kind="editorial" hue={210} pages={18}/>
      <TplCard name="Postcard set" kind="grid" hue={50} pages={6}/>
      <TplCard name="Indigo zine" kind="magazine" hue={250} pages={32}/>
    </div>

    {/* Selected detail strip */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px', background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 8, marginBottom: 22 }}>
      <div style={{ width: 70, height: 50, borderRadius: 4, overflow: 'hidden', border: `1px solid ${onbT.borderSoft}`, flexShrink: 0 }}>
        <TplPreview kind="editorial" hue={30}/>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 500 }}>Editorial · PT Serif + Geist · 16 pages</div>
        <div style={{ fontSize: 11.5, color: onbT.textMute, marginTop: 3, lineHeight: 1.5 }}>Cover · Letter from founder · 4 category openers · 8 product spreads · Index · Back cover. Recommended for boutique skincare & beauty with strong photography.</div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '7px 12px', border: `1px solid ${onbT.border}`, borderRadius: 5 }}>Preview full</button>
      </div>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, color: onbT.textMute }}>← Back</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 11, color: onbT.textMute }}>Building your catalog takes ~ 8 seconds</div>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#fff', background: onbT.accent, padding: '12px 26px', borderRadius: 7 }}>
          Build my catalog →
        </button>
      </div>
    </div>
  </ObWrap>
);

// ─────────────────────────────────────────────────────────────
// Board 5 — VOILÀ — first catalog rendered
// ─────────────────────────────────────────────────────────────

// We use the full app shell here — the wizard chrome falls away.
// Show the editor with a celebratory toast and a beautifully-rendered spread.

const VoilaToast = () => (
  <div style={{
    position: 'absolute', top: 70, left: '50%', transform: 'translateX(-50%)',
    background: onbT.panel, border: `1px solid ${onbT.border}`, borderRadius: 10,
    boxShadow: '0 16px 50px rgba(60,52,30,0.18)', padding: '14px 20px',
    display: 'flex', alignItems: 'center', gap: 14, zIndex: 20, maxWidth: 560,
  }}>
    <div style={{ width: 36, height: 36, borderRadius: 8, background: onbT.accent, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, color: onbT.text }}>Voilà · your first catalog is ready</div>
      <div style={{ fontSize: 11.5, color: onbT.textMute, marginTop: 3, lineHeight: 1.5 }}>16 pages, 312 products, ready to print. Edit anything — it stays bound to your data.</div>
    </div>
    <div style={{ display: 'flex', gap: 8 }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '6px 11px', border: `1px solid ${onbT.border}`, borderRadius: 5 }}>Take a tour</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '6px 11px', background: onbT.text, color: onbT.panel, borderRadius: 5 }}>Start editing</button>
    </div>
  </div>
);

const VoilaPagesPanel = () => (
  <div style={{ padding: '14px 16px' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
      <div>
        <Caps t={onbT}>Catalog</Caps>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 1, fontFamily: onbT.serif, fontStyle: 'italic' }}>Spring '26</div>
      </div>
      <Pill t={onbT} tone="accent">just built</Pill>
    </div>
    <div style={{ fontSize: 11, color: onbT.textMute, marginBottom: 14, lineHeight: 1.5 }}>
      16 pages · 312 products · Editorial template
    </div>

    {/* Page list — abbreviated */}
    {[
      { n: '01', label: 'Cover',                  hue: 30, kind: 'cover' },
      { n: '02', label: 'From Mira',              hue: 30, kind: 'letter' },
      { n: '03', label: 'Hands · intro',          hue: 110, kind: 'cat' },
      { n: '04', label: 'Hands · products',       hue: 30, active: true, kind: 'grid' },
      { n: '05', label: 'Hands · products',       hue: 30, kind: 'grid' },
      { n: '06', label: 'Body · intro',           hue: 280, kind: 'cat' },
      { n: '07', label: 'Body · products',        hue: 280, kind: 'grid' },
      { n: '08', label: 'Body · products',        hue: 280, kind: 'grid' },
    ].map((p) => (
      <div key={p.n} style={{
        padding: '7px 9px', borderRadius: 5, marginBottom: 2,
        background: p.active ? onbT.panelMute : 'transparent',
        display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
        border: p.active ? `1px solid ${onbT.borderSoft}` : '1px solid transparent',
      }}>
        <div style={{ fontSize: 10, fontFamily: onbT.mono, color: onbT.textDim, width: 16 }}>{p.n}</div>
        <div style={{ width: 18, height: 24, background: p.kind === 'cover' ? onbT.bg : p.kind === 'cat' ? `oklch(0.78 0.05 ${p.hue})` : onbT.paper, border: `1px solid ${onbT.borderSoft}`, flexShrink: 0 }}/>
        <div style={{ flex: 1, fontSize: 11.5 }}>{p.label}</div>
        {p.active && <div style={{ width: 5, height: 5, borderRadius: 999, background: onbT.accent }}/>}
      </div>
    ))}
  </div>
);

const VoilaCanvas = () => (
  <div style={{ flex: 1, background: onbT.bg, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
    <div style={{ height: 38, flexShrink: 0, borderBottom: `1px solid ${onbT.borderSoft}`, background: onbT.panel, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, color: onbT.textMute, fontSize: 11.5 }}>
      <span style={{ fontFamily: onbT.mono, fontSize: 11 }}>04 / 16 · Hands · products</span>
      <div style={{ flex: 1 }}/>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#3a8a4a', fontSize: 11 }}>
        <span style={{ width: 6, height: 6, borderRadius: 999, background: '#3a8a4a' }}/>
        All synced
      </span>
    </div>

    <div style={{ flex: 1, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
      {/* Spread (2-page) */}
      <div style={{ display: 'flex', boxShadow: '0 18px 50px rgba(60,52,30,0.14)' }}>
        {/* LEFT page — category intro */}
        <div style={{ width: 280, height: 380, background: `oklch(0.78 0.06 30)`, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: '20% 18% 30% 14%', background: '#c9a380', backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)' }}/>
          <div style={{ position: 'absolute', bottom: 30, left: 24, right: 24 }}>
            <div style={{ fontSize: 8, fontFamily: onbT.mono, color: '#fff', opacity: 0.6, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Chapter Two</div>
            <div style={{ fontFamily: onbT.serif, fontSize: 32, fontStyle: 'italic', color: '#fff', marginTop: 6, lineHeight: 1 }}>Hands</div>
            <div style={{ fontSize: 9.5, color: '#fff', opacity: 0.85, marginTop: 12, lineHeight: 1.55 }}>
              Forty-seven small rituals, in oat, salt, sage and cedar. The objects you reach for fifty times a day.
            </div>
          </div>
        </div>
        {/* RIGHT page — product grid */}
        <div style={{ width: 280, height: 380, background: onbT.paper, padding: '32px 26px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ fontFamily: onbT.serif, fontSize: 9, fontStyle: 'italic', color: onbT.textMute }}>Hands · selected</div>
            <div style={{ fontFamily: onbT.mono, fontSize: 7, color: onbT.textDim, letterSpacing: '0.1em' }}>04</div>
          </div>
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 10 }}>
            {RC_PRODUCTS.slice(0, 6).map((p) => (
              <div key={p.id}>
                <div style={{
                  width: '100%', aspectRatio: '1', background: p.swatch,
                  backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
                  marginBottom: 4,
                }}/>
                <div style={{ fontFamily: onbT.serif, fontSize: 9, fontStyle: 'italic' }}>{p.name}</div>
                <div style={{ fontFamily: onbT.mono, fontSize: 6.5, color: onbT.textMute, marginTop: 1 }}>${p.price}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);

const VoilaInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${onbT.borderSoft}` }}>
      <Caps t={onbT}>Catalog</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Spring '26</div>
    </div>
    <InspectorGroup t={onbT} title="What to do next">
      <Action
        n={1}
        title="Tweak the cover"
        sub="Replace the headline image or change the title."
      />
      <Action
        n={2}
        title="Add a letter from you"
        sub="Personal note on page 2 makes catalogs feel handmade."
      />
      <Action
        n={3}
        title="Upload missing photos"
        sub="25 products without images. We can clean phone shots."
        badge="25"
      />
      <Action
        n={4}
        title="Export PDF"
        sub="Or send a private preview link to a colleague."
      />
    </InspectorGroup>
    <InspectorGroup t={onbT} title="Help">
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: onbT.text, padding: '8px 10px', background: onbT.panelMute, borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={onbT.text} strokeWidth="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        Watch 2-min tour
      </button>
    </InspectorGroup>
  </>
);

const Action = ({ n, title, sub, badge }) => (
  <div style={{ display: 'flex', gap: 10, padding: '8px 0', cursor: 'pointer' }}>
    <div style={{ width: 20, height: 20, borderRadius: 999, background: onbT.accentSoft, color: onbT.accent, display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 600, fontFamily: onbT.mono, flexShrink: 0 }}>{n}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ fontSize: 12, color: onbT.text, fontWeight: 500 }}>{title}</div>
        {badge && <Pill t={onbT} style={{ fontSize: 9 }}>{badge}</Pill>}
      </div>
      <div style={{ fontSize: 10.5, color: onbT.textMute, marginTop: 2, lineHeight: 1.45 }}>{sub}</div>
    </div>
  </div>
);

const ScrObVoila = () => (
  <div style={{ width: '100%', height: '100%', background: onbT.bg, color: onbT.text, fontFamily: onbT.font, display: 'flex', flexDirection: 'column', position: 'relative' }}>
    <RcTopBar t={onbT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 280, flexShrink: 0, background: onbT.panel, borderRight: `1px solid ${onbT.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active="pages" t={onbT}/>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <VoilaPagesPanel/>
        </div>
      </div>
      <VoilaCanvas/>
      <div style={{ width: 280, flexShrink: 0, background: onbT.panel, borderLeft: `1px solid ${onbT.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <VoilaInspector/>
      </div>
    </div>
    <RcPageRail t={onbT}/>
    <VoilaToast/>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Exports
// ─────────────────────────────────────────────────────────────
Object.assign(window, {
  ScrObSource, ScrObMap, ScrObReview, ScrObTemplate, ScrObVoila,
});
