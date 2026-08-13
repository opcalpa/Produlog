/* global React, rcLT, RcTopBar, RcTabRail, RcPageRail,
   InspectorGroup, InspectorRow, InspValue, Segmented, Pill, Caps, RcIcon, Checkbox */

// Image library — 4 artboards. The Assets tab gets first-class treatment.
// Includes AI cleanup, mobile-photo studio mode, and the bridge back into catalogs.

const ilT = rcLT;

// ─────────────────────────────────────────────────────────────
// Image placeholder primitive — varying hues, optional state badges
// ─────────────────────────────────────────────────────────────
const Img = ({ hue = 30, kind = 'product', size, badge, state, label, sublabel, onWhite }) => {
  const bg = kind === 'lifestyle'
    ? `oklch(0.72 0.06 ${hue})`
    : onWhite
      ? '#fafaf7'
      : `oklch(0.84 0.05 ${hue})`;
  const obj = `oklch(0.62 0.10 ${hue + 30})`;

  return (
    <div style={{
      width: '100%', aspectRatio: size === 'tall' ? '3 / 4' : '1', position: 'relative',
      background: bg, overflow: 'hidden',
      backgroundImage: kind === 'product' ? 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)' : 'none',
    }}>
      {kind === 'product' && (
        <div style={{
          position: 'absolute',
          inset: '22% 24% 26% 24%',
          background: obj,
          borderRadius: '60% 60% 8% 8% / 30% 30% 8% 8%',
          opacity: 0.95,
        }}/>
      )}
      {kind === 'lifestyle' && (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%', background: `oklch(0.55 0.08 ${hue - 20})` }}/>
          <div style={{ position: 'absolute', left: '30%', bottom: '20%', width: 50, height: 64, background: obj }}/>
        </>
      )}
      {state && (
        <div style={{
          position: 'absolute', top: 6, left: 6, padding: '2px 6px',
          background: state === 'ai' ? ilT.accent : state === 'new' ? '#3a8a4a' : state === 'missing' ? '#c43d3d' : ilT.text,
          color: '#fff', fontSize: 8.5, fontFamily: ilT.mono, borderRadius: 3, letterSpacing: '0.04em',
        }}>{state === 'ai' ? 'AI · CLEAN' : state === 'new' ? 'NEW' : state === 'missing' ? 'NO IMG' : state}</div>
      )}
      {badge && (
        <div style={{
          position: 'absolute', top: 6, right: 6, padding: '2px 5px',
          background: 'rgba(255,255,255,0.92)', color: ilT.text,
          fontSize: 8.5, fontFamily: ilT.mono, borderRadius: 3,
        }}>{badge}</div>
      )}
      {label && (
        <div style={{ position: 'absolute', bottom: 6, left: 6, right: 6, fontSize: 9, fontFamily: ilT.mono, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}>{label}</div>
      )}
      {sublabel && (
        <div style={{ position: 'absolute', bottom: 18, left: 6, fontSize: 8, fontFamily: ilT.mono, color: '#fff', opacity: 0.85 }}>{sublabel}</div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Assets sidebar — folder tree
// ─────────────────────────────────────────────────────────────
const AssetsPanel = () => (
  <div>
    {/* Source filters */}
    <div style={{ padding: '14px 16px 8px' }}>
      <Caps t={ilT}>Sources</Caps>
    </div>
    <div style={{ padding: '0 12px 12px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      {[
        { label: 'All images', count: 412, sel: true },
        { label: 'Imported from CSV', count: 287, icon: 'csv' },
        { label: 'Uploaded by you', count: 86, icon: 'up' },
        { label: 'Shopify sync', count: 39, icon: 'sho' },
      ].map((s) => (
        <div key={s.label} style={{
          padding: '7px 9px', borderRadius: 5, display: 'flex', alignItems: 'center', gap: 8,
          background: s.sel ? ilT.panelMute : 'transparent', cursor: 'pointer',
          border: s.sel ? `1px solid ${ilT.borderSoft}` : '1px solid transparent', marginBottom: 1,
        }}>
          <div style={{ fontSize: 12, flex: 1 }}>{s.label}</div>
          <span style={{ fontSize: 10, fontFamily: ilT.mono, color: ilT.textDim }}>{s.count}</span>
        </div>
      ))}
    </div>

    {/* Smart groups */}
    <div style={{ padding: '14px 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Caps t={ilT}>Smart groups</Caps>
      <Pill t={ilT} tone="accent" style={{ fontSize: 9 }}>auto</Pill>
    </div>
    <div style={{ padding: '0 12px 12px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      {[
        { label: 'By product',  count: 287, k: 'prod' },
        { label: 'By category', count: 4,   k: 'cat'  },
        { label: 'By campaign', count: 6,   k: 'camp', sub: 'Spring \'26 + 5 more' },
        { label: 'Lifestyle',   count: 48,  k: 'life' },
        { label: 'Studio',      count: 280, k: 'stud' },
        { label: 'Phone photos', count: 19,  k: 'phone', warn: true, sub: '12 need cleanup' },
      ].map((g) => (
        <div key={g.label} style={{
          padding: '7px 9px', borderRadius: 5,
          display: 'flex', alignItems: 'center', gap: 8,
          background: g.k === 'prod' ? ilT.panel : 'transparent',
          cursor: 'pointer', marginBottom: 2,
        }}>
          <SmartGroupIcon kind={g.k}/>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: ilT.text }}>{g.label}</div>
            {g.sub && <div style={{ fontSize: 10, color: g.warn ? '#c8941f' : ilT.textDim, marginTop: 1 }}>{g.sub}</div>}
          </div>
          <span style={{ fontSize: 10, fontFamily: ilT.mono, color: ilT.textDim }}>{g.count}</span>
        </div>
      ))}
    </div>

    {/* Tags */}
    <div style={{ padding: '14px 16px 8px' }}><Caps t={ilT}>Tags</Caps></div>
    <div style={{ padding: '0 14px 16px', display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {['outdoor', 'detail', 'packaging', 'hands', 'flatlay', 'on-model', 'macro'].map((t) => (
        <span key={t} style={{ padding: '3px 8px', fontSize: 10.5, fontFamily: ilT.mono, color: ilT.textMute, background: ilT.panelMute, borderRadius: 3 }}>{t}</span>
      ))}
    </div>

    {/* Issues */}
    <div style={{ padding: '14px 16px 8px' }}><Caps t={ilT}>Needs attention</Caps></div>
    <div style={{ padding: '0 12px 16px' }}>
      <NeedsAttn icon="missing" label="Missing photos" sub="25 products"/>
      <NeedsAttn icon="quality" label="Low resolution" sub="8 images"/>
      <NeedsAttn icon="phone"   label="Phone photos to clean" sub="12 ready"/>
    </div>
  </div>
);

const SmartGroupIcon = ({ kind }) => {
  const c = ilT.textMute;
  const d = {
    prod:  <><rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 13l4-4 5 5 3-3 4 4"/></>,
    cat:   <><path d="M3 7h18M3 12h18M3 17h18"/></>,
    camp:  <><path d="M3 11l18-8-3 18-7-7L3 11z"/></>,
    life:  <><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
    stud:  <><rect x="3" y="6" width="18" height="12" rx="1"/><circle cx="12" cy="12" r="3"/></>,
    phone: <><rect x="7" y="2" width="10" height="20" rx="2"/><circle cx="12" cy="18" r="1" fill={c}/></>,
  }[kind];
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
};

const NeedsAttn = ({ icon, label, sub }) => (
  <div style={{ padding: '7px 9px', borderRadius: 5, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 1 }}>
    <div style={{ width: 18, height: 18, borderRadius: 4, background: '#fdf4d7', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#8a6f10" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11.5 }}>{label}</div>
      <div style={{ fontSize: 10, color: ilT.textDim, marginTop: 1 }}>{sub}</div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Image library canvas — grid + product clusters
// ─────────────────────────────────────────────────────────────

const LibToolbar = ({ rightExtra }) => (
  <div style={{ height: 46, flexShrink: 0, borderBottom: `1px solid ${ilT.borderSoft}`, background: ilT.panel, display: 'flex', alignItems: 'center', padding: '0 18px', gap: 12, color: ilT.textMute, fontSize: 11.5 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: ilT.panelMute, borderRadius: 6, minWidth: 240 }}>
      <RcIcon t={ilT} size={12} d={<><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></>}/>
      <span style={{ fontSize: 11.5 }}>Search 412 images…</span>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontFamily: ilT.mono, fontSize: 10.5 }}>FILTER</span>
      <Pill t={ilT}>Hands</Pill>
      <Pill t={ilT}>Studio</Pill>
    </div>
    <div style={{ flex: 1 }}/>
    {rightExtra}
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, border: `1px solid ${ilT.borderSoft}`, borderRadius: 5, padding: 2 }}>
      {['Grid','By product','By color'].map((v, i) => (
        <div key={v} style={{ padding: '4px 9px', fontSize: 10.5, fontFamily: ilT.mono, background: i === 1 ? ilT.text : 'transparent', color: i === 1 ? ilT.panel : ilT.textMute, borderRadius: 3, cursor: 'pointer' }}>{v}</div>
      ))}
    </div>
  </div>
);

// Product cluster card — shows all photos of one product in a smart group
const ProductCluster = ({ name, sku, hue, photoCount, primary, lifestyle, sel }) => (
  <div style={{
    background: ilT.panel, border: sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
    borderRadius: 8, padding: sel ? 9 : 10, position: 'relative',
  }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
      <div>
        <div style={{ fontFamily: ilT.serif, fontSize: 13, fontStyle: 'italic' }}>{name}</div>
        <div style={{ fontFamily: ilT.mono, fontSize: 9.5, color: ilT.textDim, marginTop: 1 }}>{sku} · {photoCount} photos</div>
      </div>
      <Pill t={ilT} tone="accent" style={{ fontSize: 9 }}>{primary || 'P1'}</Pill>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
      <Img hue={hue} kind="product" badge="P1"/>
      <Img hue={hue + 5} kind="product" onWhite/>
      <Img hue={hue - 10} kind="product" badge="DTL"/>
      {lifestyle && <Img hue={hue} kind="lifestyle"/>}
      {!lifestyle && <div style={{ aspectRatio: '1', border: `1px dashed ${ilT.border}`, display: 'grid', placeItems: 'center', color: ilT.textDim, fontSize: 18 }}>+</div>}
    </div>
  </div>
);

const ScrLibrary = () => (
  <div style={{ width: '100%', height: '100%', background: ilT.bg, color: ilT.text, fontFamily: ilT.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={ilT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 300, flexShrink: 0, background: ilT.panel, borderRight: `1px solid ${ilT.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active="assets" t={ilT}/>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <AssetsPanel/>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: ilT.bg }}>
        <LibToolbar rightExtra={
          <div style={{ display: 'flex', gap: 6 }}>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '6px 11px', border: `1px solid ${ilT.border}`, borderRadius: 5, color: ilT.text }}>+ Upload</button>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '6px 11px', background: ilT.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>+ New campaign</button>
          </div>
        }/>

        <div style={{ flex: 1, overflow: 'auto', padding: 22 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 18 }}>
            <div>
              <Caps t={ilT}>Smart groups · By product</Caps>
              <div style={{ fontFamily: ilT.serif, fontSize: 24, fontStyle: 'italic', marginTop: 4 }}>Hands · 47 products</div>
            </div>
            <div style={{ fontSize: 11, color: ilT.textMute }}>Showing 6 of 47</div>
          </div>

          {/* Grid of product clusters */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            <ProductCluster name="Cedar Mist"      sku="HND-0421" hue={30}  photoCount={4} lifestyle sel/>
            <ProductCluster name="Sage No. 3"      sku="HND-0418" hue={130} photoCount={3} lifestyle/>
            <ProductCluster name="Tobacco Vetiver" sku="HND-0415" hue={40}  photoCount={2}/>
            <ProductCluster name="Linden"          sku="HND-0411" hue={70}  photoCount={3} lifestyle/>
            <ProductCluster name="Birch"           sku="HND-0408" hue={90}  photoCount={2}/>
            <ProductCluster name="Pine Wash"       sku="HND-0405" hue={150} photoCount={3}/>
          </div>
        </div>
      </div>

      {/* Right inspector — the smart organization story */}
      <div style={{ width: 280, flexShrink: 0, background: ilT.panel, borderLeft: `1px solid ${ilT.border}`, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        <div style={{ padding: '14px 16px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
          <Caps t={ilT}>How this works</Caps>
          <div style={{ fontSize: 12, color: ilT.textMute, marginTop: 6, lineHeight: 1.55 }}>
            Produlog auto-groups images by SKU, category and tags so they're easy to find when you build catalogs. You stay organized without ever building folders.
          </div>
        </div>
        <InspectorGroup t={ilT} title="This view · Cedar Mist">
          <InspectorRow t={ilT} label="Primary"><InspValue t={ilT}>P1 · packshot</InspValue></InspectorRow>
          <InspectorRow t={ilT} label="Detail"><InspValue t={ilT}>DTL · macro</InspValue></InspectorRow>
          <InspectorRow t={ilT} label="Lifestyle"><InspValue t={ilT}>1 image</InspValue></InspectorRow>
          <div style={{ display: 'flex', gap: 6 }}>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '6px 10px', background: ilT.accentSoft, color: ilT.accent, borderRadius: 5, fontWeight: 500 }}>+ Add to catalog</button>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '6px 10px', border: `1px solid ${ilT.border}`, borderRadius: 5 }}>Edit</button>
          </div>
        </InspectorGroup>
        <InspectorGroup t={ilT} title="AI tools">
          <AiQuickAction icon="bg"     label="Remove background"    sub="287 images ready"/>
          <AiQuickAction icon="scene"  label="Change scene"         sub="On-model, flatlay, marble…"/>
          <AiQuickAction icon="studio" label="Clean phone photos"   sub="12 phone shots pending" badge="12"/>
          <AiQuickAction icon="gen"    label="Generate variants"    sub="Different angles / colors"/>
        </InspectorGroup>
      </div>
    </div>
    <RcPageRail t={ilT}/>
  </div>
);

const AiQuickAction = ({ icon, label, sub, badge }) => {
  const c = ilT.accent;
  const d = {
    bg:     <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m21 15-5-5L5 21"/><circle cx="9" cy="9" r="2"/></>,
    scene:  <><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
    studio: <><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M14 4l3 3-3 3M10 14l-3 3 3 3"/></>,
    gen:    <><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"/><circle cx="12" cy="12" r="3"/></>,
  }[icon];
  return (
    <div style={{ display: 'flex', gap: 9, padding: '6px 0', cursor: 'pointer', alignItems: 'flex-start' }}>
      <div style={{ width: 24, height: 24, borderRadius: 5, background: ilT.accentSoft, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ fontSize: 12, color: ilT.text }}>{label}</div>
          {badge && <Pill t={ilT} tone="accent" style={{ fontSize: 9 }}>{badge}</Pill>}
        </div>
        <div style={{ fontSize: 10.5, color: ilT.textMute, marginTop: 2 }}>{sub}</div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Board 2 — AI BACKGROUND EDITOR
// ─────────────────────────────────────────────────────────────

const BgEditorCanvas = () => (
  <div style={{ flex: 1, background: ilT.bg, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
    <LibToolbar rightExtra={
      <span style={{ fontSize: 11, color: ilT.textMute, fontFamily: ilT.mono }}>HND-0421 · cedar-mist-04.jpg</span>
    }/>
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30, padding: 28, position: 'relative' }}>
      {/* Before */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        <Caps t={ilT}>Before</Caps>
        <div style={{ width: 240, height: 300, boxShadow: '0 12px 30px rgba(60,52,30,0.12)' }}>
          <Img hue={30} kind="lifestyle" label="messy bedside table" sublabel="iPhone · 4032×3024"/>
        </div>
      </div>

      {/* Arrow */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={ilT.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 18 12 12 18"/><line x1="6" y1="12" x2="18" y2="12"/></svg>
        <Caps t={ilT} color={ilT.accent}>AI</Caps>
      </div>

      {/* After */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        <Caps t={ilT}>After</Caps>
        <div style={{ width: 240, height: 300, boxShadow: '0 12px 30px rgba(60,52,30,0.12)', position: 'relative' }}>
          <Img hue={30} kind="product" state="ai" onWhite/>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', border: `1px solid ${ilT.border}`, borderRadius: 5 }}>Try again</button>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 10px', background: ilT.text, color: ilT.panel, borderRadius: 5 }}>Keep result</button>
        </div>
      </div>
    </div>

    {/* Progress / cost strip at bottom */}
    <div style={{ flexShrink: 0, padding: '10px 22px', display: 'flex', alignItems: 'center', gap: 14, background: ilT.panel, borderTop: `1px solid ${ilT.borderSoft}`, fontSize: 11.5, color: ilT.textMute }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 6, height: 6, borderRadius: 999, background: '#3a8a4a' }}/>
        Generated in 2.4s
      </span>
      <div style={{ width: 1, height: 14, background: ilT.borderSoft }}/>
      <span>1 of 100 monthly AI credits used</span>
      <div style={{ flex: 1 }}/>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: ilT.accent }}>Apply to all 12 phone photos →</button>
    </div>
  </div>
);

const BgEditorInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      <Caps t={ilT}>Cedar Mist</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Background editor</div>
    </div>

    <InspectorGroup t={ilT} title="Mode">
      <Segmented t={ilT} options={['Remove','Replace','Generate']} value="Replace"/>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Background style">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {[
          { name: 'Studio white', hue: 0,   sat: 0,    sel: true },
          { name: 'Off-white',    hue: 60,  sat: 0.02 },
          { name: 'Concrete',     hue: 60,  sat: 0.01 },
          { name: 'Linen',        hue: 50,  sat: 0.04 },
          { name: 'Brand sand',   hue: 35,  sat: 0.05 },
          { name: 'Ink',          hue: 0,   sat: 0, dark: true },
        ].map((b) => (
          <div key={b.name} style={{
            border: b.sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
            borderRadius: 5, padding: b.sel ? 3 : 4, cursor: 'pointer',
          }}>
            <div style={{
              width: '100%', aspectRatio: '1', borderRadius: 3,
              background: b.dark ? '#1a1a18' : `oklch(${0.94 - b.sat} ${b.sat} ${b.hue})`,
              backgroundImage: b.name === 'Studio white' ? 'none' : 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 5px)',
            }}/>
            <div style={{ fontSize: 9.5, color: ilT.textMute, marginTop: 4, textAlign: 'center', fontFamily: ilT.mono }}>{b.name}</div>
          </div>
        ))}
      </div>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: ilT.accent, paddingTop: 4 }}>+ Custom prompt</button>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Refinement">
      <InspectorRow t={ilT} label="Shadow">
        <Segmented t={ilT} options={['None','Soft','Hard']} value="Soft" compact/>
      </InspectorRow>
      <InspectorRow t={ilT} label="Edge">
        <Segmented t={ilT} options={['Smooth','Hair','Detail']} value="Smooth" compact/>
      </InspectorRow>
      <InspectorRow t={ilT} label="Position">
        <Segmented t={ilT} options={['Center','Rule of 3','Off-center']} value="Center" compact/>
      </InspectorRow>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Apply to">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Checkbox checked t={ilT}/>
        <div style={{ fontSize: 11.5, flex: 1 }}>This image</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Checkbox t={ilT}/>
        <div style={{ fontSize: 11.5, flex: 1 }}>All 3 Cedar Mist photos</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Checkbox t={ilT}/>
        <div style={{ fontSize: 11.5, flex: 1 }}>All 12 phone photos</div>
        <Pill t={ilT} tone="accent" style={{ fontSize: 9 }}>12 credits</Pill>
      </div>
    </InspectorGroup>
  </>
);

const ScrLibBackground = () => (
  <div style={{ width: '100%', height: '100%', background: ilT.bg, color: ilT.text, fontFamily: ilT.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={ilT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 300, flexShrink: 0, background: ilT.panel, borderRight: `1px solid ${ilT.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active="assets" t={ilT}/>
        <div style={{ flex: 1, overflow: 'auto' }}><AssetsPanel/></div>
      </div>
      <BgEditorCanvas/>
      <div style={{ width: 280, flexShrink: 0, background: ilT.panel, borderLeft: `1px solid ${ilT.border}`, overflow: 'auto' }}>
        <BgEditorInspector/>
      </div>
    </div>
    <RcPageRail t={ilT}/>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 3 — MOBILE PHOTO → PRODUCT PHOTO
// ─────────────────────────────────────────────────────────────

const PhonePhotoCanvas = () => (
  <div style={{ flex: 1, background: ilT.bg, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
    <LibToolbar rightExtra={
      <span style={{ fontSize: 11, color: ilT.textMute, fontFamily: ilT.mono }}>Phone batch · 12 photos</span>
    }/>

    {/* Top — original phone photos strip */}
    <div style={{ padding: '14px 22px 0' }}>
      <Caps t={ilT} style={{ marginBottom: 8 }}>Your phone photos</Caps>
      <div style={{ display: 'flex', gap: 8, overflow: 'hidden' }}>
        {[280, 30, 130, 60, 200, 90, 250].map((h, i) => (
          <div key={i} style={{
            width: 90, height: 120, position: 'relative',
            border: i === 0 ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
            padding: i === 0 ? 1 : 2,
          }}>
            <Img hue={h} kind="lifestyle"/>
            {i === 0 && (
              <div style={{ position: 'absolute', top: -8, right: -8, width: 18, height: 18, borderRadius: 999, background: ilT.accent, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 9 }}>1</div>
            )}
          </div>
        ))}
        <div style={{ width: 90, height: 120, border: `1px dashed ${ilT.border}`, display: 'grid', placeItems: 'center', color: ilT.textDim, fontSize: 10, fontFamily: ilT.mono }}>+5 more</div>
      </div>
    </div>

    {/* Middle — main comparison */}
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px 28px', position: 'relative' }}>
      {/* Big before/after slider */}
      <div style={{
        width: 460, height: 320, position: 'relative',
        boxShadow: '0 14px 40px rgba(60,52,30,0.14)',
      }}>
        <Img hue={30} kind="product" onWhite state="ai"/>

        {/* Left half — show original peeking through */}
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '45%', overflow: 'hidden' }}>
          <div style={{ width: 460, height: 320 }}>
            <Img hue={30} kind="lifestyle"/>
          </div>
        </div>

        {/* Slider line */}
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: '45%', width: 2, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.15)' }}>
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 32, height: 32, borderRadius: 999, background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.2)', display: 'grid', placeItems: 'center' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={ilT.text} strokeWidth="2"><polyline points="15 18 9 12 15 6"/><polyline points="9 18 15 12 9 6" transform="translate(-6 0)"/></svg>
          </div>
        </div>

        {/* Corner labels */}
        <div style={{ position: 'absolute', top: 12, left: 12, padding: '3px 8px', background: 'rgba(0,0,0,0.5)', color: '#fff', fontSize: 9.5, fontFamily: ilT.mono, borderRadius: 3 }}>iPHONE ORIGINAL</div>
        <div style={{ position: 'absolute', top: 12, right: 12, padding: '3px 8px', background: ilT.accent, color: '#fff', fontSize: 9.5, fontFamily: ilT.mono, borderRadius: 3 }}>STUDIO · AI</div>
      </div>
    </div>

    {/* Variants strip */}
    <div style={{ padding: '0 28px 14px' }}>
      <Caps t={ilT} style={{ marginBottom: 8 }}>4 variations generated</Caps>
      <div style={{ display: 'flex', gap: 10 }}>
        {[
          { hue: 30, style: 'Studio white', sel: true, onWhite: true },
          { hue: 35, style: 'Brand sand',   onWhite: false },
          { hue: 200, style: 'On marble',   onWhite: true },
          { hue: 270, style: 'Lifestyle',   onWhite: false, kind: 'lifestyle' },
        ].map((v, i) => (
          <div key={i} style={{
            width: 120, border: v.sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
            padding: v.sel ? 3 : 4, background: ilT.panel,
          }}>
            <Img hue={v.hue} kind={v.kind || 'product'} onWhite={v.onWhite}/>
            <div style={{ fontSize: 10, color: ilT.textMute, padding: '5px 2px 1px', fontFamily: ilT.mono, textAlign: 'center' }}>{v.style}</div>
          </div>
        ))}
      </div>
    </div>

    {/* Bottom strip */}
    <div style={{ flexShrink: 0, padding: '10px 22px', display: 'flex', alignItems: 'center', gap: 14, background: ilT.panel, borderTop: `1px solid ${ilT.borderSoft}`, fontSize: 11.5, color: ilT.textMute }}>
      <span>4 credits used · 96 remaining this month</span>
      <div style={{ flex: 1 }}/>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: ilT.textMute }}>Discard</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, padding: '7px 14px', background: ilT.accent, color: '#fff', borderRadius: 6, fontWeight: 500 }}>Keep + apply Studio white to all 12</button>
    </div>
  </div>
);

const PhonePhotoInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      <Caps t={ilT}>AI · Studio mode</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Linden · phone shot</div>
    </div>

    <InspectorGroup t={ilT} title="What we'll do">
      <Toggle label="Remove busy background" sub="Detected: bedside table" checked t={ilT}/>
      <Toggle label="Color correct" sub="Warm tone → neutral" checked t={ilT}/>
      <Toggle label="Straighten + crop" sub="Center the product" checked t={ilT}/>
      <Toggle label="Add subtle shadow" sub="Match your other product shots" checked t={ilT}/>
      <Toggle label="Match Atelier style" sub="From your existing studio photos" checked t={ilT}/>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Style reference">
      <div style={{ fontSize: 11, color: ilT.textMute, lineHeight: 1.5, marginBottom: 8 }}>
        We learned your visual style from these 18 existing Atelier shots:
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {[30, 50, 120, 35, 60, 90, 110, 40].map((h, i) => (
          <div key={i} style={{ aspectRatio: '1' }}>
            <Img hue={h} kind="product" onWhite/>
          </div>
        ))}
      </div>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: ilT.accent, marginTop: 8 }}>Manage style reference →</button>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Output">
      <InspectorRow t={ilT} label="Format"><InspValue t={ilT}>JPG · 2400px sq</InspValue></InspectorRow>
      <InspectorRow t={ilT} label="Save as"><InspValue t={ilT}>P1 · packshot</InspValue></InspectorRow>
    </InspectorGroup>
  </>
);

const Toggle = ({ label, sub, checked }) => (
  <div style={{ display: 'flex', gap: 9, padding: '4px 0' }}>
    <div style={{
      width: 26, height: 14, borderRadius: 8,
      background: checked ? ilT.accent : ilT.panelMute,
      position: 'relative', flexShrink: 0, marginTop: 2,
      border: checked ? 'none' : `1px solid ${ilT.border}`,
    }}>
      <div style={{
        position: 'absolute', top: 1, left: checked ? 13 : 1,
        width: 11, height: 11, borderRadius: 999, background: '#fff',
        boxShadow: '0 1px 2px rgba(0,0,0,0.15)',
      }}/>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: ilT.text }}>{label}</div>
      <div style={{ fontSize: 10.5, color: ilT.textMute, marginTop: 1, lineHeight: 1.4 }}>{sub}</div>
    </div>
  </div>
);

const ScrLibPhone = () => (
  <div style={{ width: '100%', height: '100%', background: ilT.bg, color: ilT.text, fontFamily: ilT.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={ilT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 300, flexShrink: 0, background: ilT.panel, borderRight: `1px solid ${ilT.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active="assets" t={ilT}/>
        <div style={{ flex: 1, overflow: 'auto' }}><AssetsPanel/></div>
      </div>
      <PhonePhotoCanvas/>
      <div style={{ width: 280, flexShrink: 0, background: ilT.panel, borderLeft: `1px solid ${ilT.border}`, overflow: 'auto' }}>
        <PhonePhotoInspector/>
      </div>
    </div>
    <RcPageRail t={ilT}/>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 4 — SMART IMPORT into catalog
// ─────────────────────────────────────────────────────────────

const SmartImportPopover = () => (
  <div style={{
    position: 'absolute', top: 70, right: 24, width: 360,
    background: ilT.panel, border: `1px solid ${ilT.border}`, borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden', zIndex: 10,
  }}>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 22, height: 22, borderRadius: 5, background: ilT.accentSoft, display: 'grid', placeItems: 'center' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={ilT.accent} strokeWidth="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
        <Caps t={ilT}>Smart image picker</Caps>
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>Choose images for 47 Hands products</div>
      <div style={{ fontSize: 11.5, color: ilT.textMute, marginTop: 4, lineHeight: 1.45 }}>
        Pick one rule. Produlog applies it to every product and keeps it updated as your library grows.
      </div>
    </div>

    {/* Rule options */}
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {[
        { id: 'p1',    title: 'Use primary photo (P1)',     sub: 'The packshot. Clean, consistent.', sel: true, badge: 'Recommended' },
        { id: 'life',  title: 'Lifestyle when available',   sub: 'Fall back to P1 if none. Mixed look.' },
        { id: 'best',  title: 'Best for this template',     sub: 'AI picks per product, per page layout.' },
        { id: 'pick',  title: 'Let me pick per product',    sub: 'Manual. Most control. Slowest.' },
      ].map((o) => (
        <div key={o.id} style={{
          padding: '10px 12px', borderRadius: 7,
          background: o.sel ? ilT.accentSoft : 'transparent',
          border: `1px solid ${o.sel ? ilT.accent : ilT.borderSoft}`,
          cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start',
        }}>
          <div style={{
            width: 14, height: 14, borderRadius: 999, marginTop: 1,
            border: `1.5px solid ${o.sel ? ilT.accent : ilT.border}`,
            background: o.sel ? ilT.accent : ilT.panel,
            display: 'grid', placeItems: 'center', flexShrink: 0,
          }}>{o.sel && <div style={{ width: 5, height: 5, borderRadius: 999, background: '#fff' }}/>}</div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>{o.title}</div>
              {o.badge && <Pill t={ilT} tone="accent" style={{ fontSize: 9 }}>{o.badge}</Pill>}
            </div>
            <div style={{ fontSize: 11, color: ilT.textMute, marginTop: 2 }}>{o.sub}</div>
          </div>
        </div>
      ))}
    </div>

    {/* Coverage check */}
    <div style={{ padding: '12px 16px', background: ilT.panelMute, borderTop: `1px solid ${ilT.borderSoft}` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
        <Caps t={ilT}>Coverage with this rule</Caps>
        <div style={{ fontSize: 11, fontFamily: ilT.mono, color: ilT.text, fontWeight: 600 }}>43 / 47</div>
      </div>
      <div style={{ height: 5, background: ilT.border, borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: '91%', background: ilT.accent }}/>
      </div>
      <div style={{ fontSize: 10.5, color: ilT.textMute, marginTop: 6, lineHeight: 1.45 }}>
        4 products have no P1 yet. <span style={{ color: ilT.accent, fontWeight: 500, cursor: 'pointer' }}>Fix with AI →</span> (uses 4 credits) or <span style={{ color: ilT.text, fontWeight: 500, cursor: 'pointer' }}>show as placeholder</span>.
      </div>
    </div>

    <div style={{ padding: '12px 16px', borderTop: `1px solid ${ilT.borderSoft}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: ilT.textMute }}>Cancel</button>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12.5, color: '#fff', background: ilT.accent, padding: '7px 16px', borderRadius: 6, fontWeight: 500 }}>Apply to 47 products</button>
    </div>
  </div>
);

const SmartImportInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${ilT.borderSoft}` }}>
      <Caps t={ilT}>Page · 04</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>Hands · products</div>
    </div>

    <InspectorGroup t={ilT} title="Image source">
      <div style={{ padding: '10px 11px', background: ilT.accentSoft, border: `1px solid ${ilT.accent}`, borderRadius: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RcIcon t={ilT} c={ilT.accent} size={12} d={<><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m21 15-5-5L5 21"/><circle cx="9" cy="9" r="2"/></>}/>
          <Caps t={ilT} color={ilT.accent}>Bound to library</Caps>
        </div>
        <div style={{ fontSize: 11, color: ilT.textMute, marginTop: 6, lineHeight: 1.45 }}>
          Each card pulls <strong style={{ color: ilT.text, fontFamily: ilT.mono, fontWeight: 500 }}>product.images.P1</strong>. New uploads tagged P1 appear automatically.
        </div>
      </div>
    </InspectorGroup>

    <InspectorGroup t={ilT} title="Per-card overrides">
      <div style={{ fontSize: 11, color: ilT.textMute, lineHeight: 1.5 }}>
        <strong style={{ color: ilT.text }}>1 product</strong> on this page uses a different image than the rule.
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: ilT.panelMute, borderRadius: 6 }}>
        <div style={{ width: 22, height: 28 }}>
          <Img hue={30} kind="lifestyle"/>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11.5, fontFamily: ilT.serif, fontStyle: 'italic' }}>Cedar Mist</div>
          <div style={{ fontSize: 10, color: ilT.textMute, fontFamily: ilT.mono, marginTop: 1 }}>lifestyle · DTL-02</div>
        </div>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 10, color: ilT.accent }}>Reset</button>
      </div>
    </InspectorGroup>
  </>
);

const SmartImportCanvas = () => (
  <div style={{ flex: 1, background: ilT.bg, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
    <div style={{ height: 38, flexShrink: 0, borderBottom: `1px solid ${ilT.borderSoft}`, background: ilT.panel, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 14, color: ilT.textMute, fontSize: 11.5 }}>
      <span style={{ fontFamily: ilT.mono }}>04 / 16 · Hands · products spread</span>
      <div style={{ flex: 1 }}/>
    </div>
    <div style={{ flex: 1, display: 'grid', placeItems: 'center', overflow: 'hidden', position: 'relative' }}>
      {/* Paper page */}
      <div style={{
        width: 540, height: 380, background: ilT.paper, position: 'relative',
        boxShadow: '0 14px 40px rgba(60,52,30,0.10)',
        padding: '38px 36px 30px',
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontFamily: ilT.serif, fontSize: 26, fontStyle: 'italic', letterSpacing: '-0.02em' }}>Hands</div>
          <div style={{ fontFamily: ilT.mono, fontSize: 9.5, color: ilT.textMute, textTransform: 'uppercase', letterSpacing: '0.1em' }}>04 · Spring '26</div>
        </div>
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: 12 }}>
          {[
            { name: 'Cedar Mist',      hue: 30,  p: 24 },
            { name: 'Sage No. 3',      hue: 130, p: 28 },
            { name: 'Tobacco Vetiver', hue: 40,  p: 26 },
            { name: 'Linden',          hue: 70,  p: 22 },
            { name: 'Birch',           hue: 90,  p: 20 },
            { name: 'Pine Wash',       hue: 150, p: 24 },
          ].map((p) => (
            <div key={p.name} style={{ position: 'relative' }}>
              <div style={{ width: '100%', aspectRatio: '1', marginBottom: 6 }}>
                <Img hue={p.hue} kind="product" onWhite/>
              </div>
              <div style={{ fontFamily: ilT.serif, fontSize: 11, fontStyle: 'italic' }}>{p.name}</div>
              <div style={{ fontFamily: ilT.mono, fontSize: 8.5, color: ilT.textMute, marginTop: 1 }}>${p.p}</div>
            </div>
          ))}
        </div>
      </div>
      <SmartImportPopover/>
    </div>
  </div>
);

const ScrLibSmartImport = () => (
  <div style={{ width: '100%', height: '100%', background: ilT.bg, color: ilT.text, fontFamily: ilT.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={ilT}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <div style={{ width: 300, flexShrink: 0, background: ilT.panel, borderRight: `1px solid ${ilT.border}`, display: 'flex', overflow: 'hidden' }}>
        <RcTabRail active="pages" t={ilT}/>
        <div style={{ flex: 1, overflow: 'auto', padding: 14 }}>
          <Caps t={ilT}>Linked to library</Caps>
          <div style={{ fontSize: 12, color: ilT.textMute, marginTop: 6, lineHeight: 1.5 }}>
            All product images on this catalog live in your Asset library. Update once, every catalog updates.
          </div>
          <div style={{ marginTop: 14, padding: '10px 12px', background: ilT.accentSoft, borderRadius: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <RcIcon t={ilT} c={ilT.accent} size={12} d={<><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></>}/>
              <span style={{ fontSize: 11, fontWeight: 500, color: ilT.accent }}>Library mode</span>
            </div>
            <div style={{ fontSize: 10.5, color: ilT.textMute, marginTop: 6, lineHeight: 1.45 }}>
              287 images bound to products · 4 placeholders pending
            </div>
          </div>
        </div>
      </div>
      <SmartImportCanvas/>
      <div style={{ width: 280, flexShrink: 0, background: ilT.panel, borderLeft: `1px solid ${ilT.border}`, overflow: 'auto' }}>
        <SmartImportInspector/>
      </div>
    </div>
    <RcPageRail t={ilT}/>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Exports
// ─────────────────────────────────────────────────────────────
Object.assign(window, {
  ScrLibrary, ScrLibBackground, ScrLibPhone, ScrLibSmartImport,
});
