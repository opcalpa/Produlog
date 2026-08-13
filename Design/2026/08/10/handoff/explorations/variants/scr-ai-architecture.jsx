/* global React, rcLT, RcTopBar, InspectorGroup, InspectorRow, InspValue,
   Segmented, Pill, Caps, RcIcon, Checkbox, Sparkle, DataTabRail, SotTopStrip,
   SotToolbar, AiQuickItem */

// AI thread — file 2 of 2: batch operation + architecture map.

const aT2 = rcLT;

// ─────────────────────────────────────────────────────────────
// Board 3 — AI BATCH (translate 47 Hands descriptions to Swedish)
// ─────────────────────────────────────────────────────────────

const BATCH_ROWS = [
  { sku: 'HND-0421', name: 'Cedar Mist',      en: 'Forest air after light rain. A hand soap that smells like the path home from the studio.', sv: 'Skogsluft efter ett lätt regn. En handtvål som doftar som vägen hem från ateljén.', status: 'review' },
  { sku: 'HND-0418', name: 'Sage No. 3',      en: 'Bright kitchen herb soap — green, clean, leaves no residue.',                                 sv: 'Frisk köksörttvål — grön, ren, lämnar inga rester.',                                  status: 'accepted' },
  { sku: 'HND-0415', name: 'Tobacco Vetiver', en: 'Smoky, slightly sweet. Our most-requested gift bar.',                                         sv: 'Rökig, lätt söt. Vår mest efterfrågade presenttvål.',                                  status: 'accepted' },
  { sku: 'HND-0411', name: 'Linden',          en: 'Soft floral with a long, quiet lather.',                                                      sv: 'Mjuk blomdoft med ett långt, stilla lödder.',                                          status: 'accepted' },
  { sku: 'HND-0408', name: 'Birch',           en: '',                                                                                            sv: '—',                                                                                    status: 'skipped' },
  { sku: 'HND-0405', name: 'Pine Wash',       en: 'Concentrated. A few drops go a long way.',                                                    sv: 'Koncentrerad. Några droppar räcker långt.',                                            status: 'accepted' },
  { sku: 'HND-0402', name: 'Salt Rose',       en: 'Coarse exfoliant with rosehip.',                                                              sv: 'Grov peeling med nyponolja.',                                                          status: 'running' },
  { sku: 'HND-0399', name: 'Juniper Smoke',   en: 'A dry, smoky scent for winter mornings.',                                                     sv: '',                                                                                     status: 'queued' },
  { sku: 'HND-0396', name: 'Honey & Oat',     en: 'Soothing, slightly sweet, with rolled oats for gentle exfoliation.',                          sv: '',                                                                                     status: 'queued' },
];

const StatusDot = ({ status }) => {
  const map = {
    accepted: { color: '#3a8a4a', label: 'Accepted' },
    review:   { color: aT2.accent, label: 'Review' },
    running:  { color: aT2.warn,   label: 'Translating…' },
    queued:   { color: aT2.textDim, label: 'Queued' },
    skipped:  { color: aT2.textDim, label: 'Skipped' },
  }[status];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: map.color, fontFamily: aT2.mono }}>
      {status === 'running'
        ? <div style={{ width: 8, height: 8, borderRadius: 999, border: `1.5px solid ${map.color}`, borderRightColor: 'transparent', animation: 'spin 0.9s linear infinite' }}/>
        : <div style={{ width: 5, height: 5, borderRadius: 999, background: map.color }}/>}
      {map.label}
    </div>
  );
};

const DiffRow = ({ row }) => (
  <div style={{
    padding: '14px 18px', borderBottom: `1px solid ${aT2.borderSoft}`,
    background: row.status === 'review' ? aT2.accentSoft : aT2.panel,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 10, fontFamily: aT2.mono, color: aT2.textDim }}>{row.sku}</span>
        <span style={{ fontSize: 13, fontFamily: aT2.serif, fontStyle: 'italic' }}>{row.name}</span>
      </div>
      <StatusDot status={row.status}/>
    </div>

    {row.status !== 'queued' && row.status !== 'skipped' && (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 12px 1fr', gap: 12, alignItems: 'flex-start' }}>
        <div>
          <Caps t={aT2} style={{ fontSize: 9 }}>EN</Caps>
          <div style={{ fontSize: 11.5, color: aT2.textMute, marginTop: 4, lineHeight: 1.55 }}>{row.en}</div>
        </div>
        <div style={{ display: 'grid', placeItems: 'center', alignSelf: 'center', color: aT2.textDim }}>
          <RcIcon t={aT2} size={11} d={<><path d="M5 12h14"/><path d="M13 5l7 7-7 7"/></>}/>
        </div>
        <div>
          <Caps t={aT2} style={{ fontSize: 9 }}>SV</Caps>
          <div style={{ fontSize: 11.5, color: aT2.text, marginTop: 4, lineHeight: 1.55, fontFamily: aT2.serif, fontStyle: 'italic' }}>{row.sv}</div>
        </div>
      </div>
    )}

    {row.status === 'queued' && (
      <div style={{ fontSize: 11, color: aT2.textDim, lineHeight: 1.5 }}>{row.en}</div>
    )}

    {row.status === 'skipped' && (
      <div style={{ fontSize: 11, color: aT2.textDim, fontStyle: 'italic' }}>No description to translate</div>
    )}

    {row.status === 'review' && (
      <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 11px', background: aT2.accent, color: '#fff', borderRadius: 5, fontWeight: 500 }}>Use this</button>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 11px', border: `1px solid ${aT2.border}`, borderRadius: 5 }}>Edit</button>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 11px', border: `1px solid ${aT2.border}`, borderRadius: 5 }}>Try variation</button>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, padding: '5px 9px', color: aT2.textMute }}>Skip</button>
      </div>
    )}
  </div>
);

const BatchHeader = () => (
  <div style={{
    flexShrink: 0, padding: '16px 22px', background: aT2.panel,
    borderBottom: `1px solid ${aT2.borderSoft}`,
    display: 'flex', alignItems: 'flex-start', gap: 18,
  }}>
    <div style={{ width: 36, height: 36, borderRadius: 8, background: aT2.accentSoft, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <Sparkle size={18}/>
    </div>
    <div style={{ flex: 1 }}>
      <Caps t={aT2}>AI batch · Translate</Caps>
      <div style={{ fontSize: 16, fontWeight: 600, marginTop: 3 }}>47 Hands descriptions · English → Swedish</div>
      <div style={{ fontSize: 11.5, color: aT2.textMute, marginTop: 5, lineHeight: 1.5 }}>
        Stored as language variant. Originals untouched. Auto-accept when confidence is high — review only the rest.
      </div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
      <Pill t={aT2} tone="ok"><span style={{ width: 5, height: 5, borderRadius: 999, background: '#3a8a4a' }}/> 32 auto-accepted</Pill>
      <Pill t={aT2} tone="accent"><span style={{ width: 5, height: 5, borderRadius: 999, background: aT2.accent }}/> 1 needs review</Pill>
      <Pill t={aT2}><span style={{ width: 5, height: 5, borderRadius: 999, background: aT2.textDim }}/> 14 queued</Pill>
    </div>
  </div>
);

const BatchProgressBar = () => (
  <div style={{ flexShrink: 0, padding: '12px 22px', background: aT2.panel, borderBottom: `1px solid ${aT2.borderSoft}`, display: 'flex', alignItems: 'center', gap: 14 }}>
    <div style={{ flex: 1, height: 5, background: aT2.border, borderRadius: 999, overflow: 'hidden', position: 'relative' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '70%', background: aT2.accent }}/>
      <div style={{ position: 'absolute', left: '70%', top: 0, bottom: 0, width: 3, background: aT2.accent, animation: 'pulse 1.4s ease-in-out infinite' }}/>
    </div>
    <span style={{ fontSize: 11, fontFamily: aT2.mono, color: aT2.text }}>33 / 47</span>
    <span style={{ fontSize: 11, fontFamily: aT2.mono, color: aT2.textMute }}>~ 4 sec left</span>
    <span style={{ width: 1, height: 14, background: aT2.borderSoft }}/>
    <span style={{ fontSize: 11, fontFamily: aT2.mono, color: aT2.textMute }}>0.12 credits used</span>
  </div>
);

const BatchInspector = () => (
  <>
    <div style={{ padding: '14px 16px', borderBottom: `1px solid ${aT2.borderSoft}` }}>
      <Caps t={aT2}>Batch settings</Caps>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 3 }}>Translation</div>
    </div>

    <InspectorGroup t={aT2} title="From / to">
      <InspectorRow t={aT2} label="From"><InspValue t={aT2}>English (auto)</InspValue></InspectorRow>
      <InspectorRow t={aT2} label="To"><InspValue t={aT2}>Swedish · sv-SE</InspValue></InspectorRow>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: aT2.accent, padding: '2px 0' }}>+ Add another language</button>
    </InspectorGroup>

    <InspectorGroup t={aT2} title="Tone & style">
      <InspectorRow t={aT2} label="Tone"><Segmented t={aT2} options={['Brand','Neutral','Casual']} value="Brand"/></InspectorRow>
      <div style={{ padding: '8px 10px', background: aT2.panelMute, borderRadius: 5, fontSize: 10.5, color: aT2.textMute, lineHeight: 1.5 }}>
        Brand voice learned from 86 of your existing Atelier descriptions. Calm, sensory, short sentences.
      </div>
    </InspectorGroup>

    <InspectorGroup t={aT2} title="Confidence">
      <InspectorRow t={aT2} label="Auto-accept">
        <Segmented t={aT2} options={['High','Medium','None']} value="High"/>
      </InspectorRow>
      <div style={{ fontSize: 10.5, color: aT2.textMute, lineHeight: 1.5 }}>
        High confidence translations apply automatically. Lower confidence comes to you for review.
      </div>
    </InspectorGroup>

    <InspectorGroup t={aT2} title="Where it lands">
      <div style={{ fontSize: 11, color: aT2.textMute, lineHeight: 1.5 }}>
        Stored on each product as <span style={{ fontFamily: aT2.mono, color: aT2.text }}>description.sv</span>. Used automatically when a Swedish catalog or store is selected.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <CheckbookItem label="Spring '26 SV catalog" checked/>
        <CheckbookItem label="Shopify · SE store" checked/>
        <CheckbookItem label="Squarespace · multilang" />
      </div>
    </InspectorGroup>
  </>
);

const CheckbookItem = ({ label, checked }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <Checkbox checked={checked} t={aT2}/>
    <span style={{ fontSize: 11.5, color: checked ? aT2.text : aT2.textMute }}>{label}</span>
  </div>
);

const ScrAiBatch = () => (
  <div style={{ width: '100%', height: '100%', background: aT2.bg, color: aT2.text, fontFamily: aT2.font, display: 'flex', flexDirection: 'column' }}>
    <RcTopBar t={aT2}/>
    <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
      <DataTabRail active="products"/>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <BatchHeader/>
        <BatchProgressBar/>
        <div style={{ flex: 1, overflow: 'auto' }}>
          {BATCH_ROWS.map((r) => <DiffRow key={r.sku} row={r}/>)}
        </div>
        <div style={{ flexShrink: 0, padding: '12px 22px', borderTop: `1px solid ${aT2.borderSoft}`, background: aT2.panel, display: 'flex', alignItems: 'center', gap: 10 }}>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: aT2.textMute }}>Pause batch</button>
          <div style={{ flex: 1 }}/>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, padding: '8px 14px', border: `1px solid ${aT2.border}`, borderRadius: 6 }}>Review later</button>
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 12, padding: '8px 14px', background: aT2.accent, color: '#fff', borderRadius: 6, fontWeight: 500 }}>Accept all 32 & finish</button>
        </div>
      </div>
      <div style={{ width: 300, flexShrink: 0, background: aT2.panel, borderLeft: `1px solid ${aT2.border}`, overflow: 'auto' }}>
        <BatchInspector/>
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// Board 4 — AI ARCHITECTURE MAP
// ─────────────────────────────────────────────────────────────

const ArchHeader = () => (
  <div style={{ padding: '24px 32px 18px', borderBottom: `1px solid ${aT2.borderSoft}`, background: aT2.panel }}>
    <Caps t={aT2}>AI architecture · internal reference</Caps>
    <div style={{ fontFamily: aT2.serif, fontSize: 28, fontStyle: 'italic', letterSpacing: '-0.02em', marginTop: 6, color: aT2.text }}>
      What runs where, and what it costs.
    </div>
    <div style={{ fontSize: 12.5, color: aT2.textMute, marginTop: 8, maxWidth: 700, lineHeight: 1.55 }}>
      Produlog wraps several GenAI services behind one credit currency. Users see <strong style={{ color: aT2.text }}>credits</strong>. We see provider routing, caching, and fallbacks.
    </div>
  </div>
);

const TextChip = ({ children, style }) => (
  <div style={{
    padding: '4px 9px', background: aT2.panel, border: `1px solid ${aT2.border}`,
    borderRadius: 5, fontSize: 10.5, fontFamily: aT2.mono, color: aT2.text,
    ...style,
  }}>{children}</div>
);

const ServiceCard = ({ name, role, models, cost, latency, cached, accent }) => (
  <div style={{
    background: aT2.panel, border: `1px solid ${aT2.border}`, borderRadius: 8, padding: 14,
    display: 'flex', flexDirection: 'column', gap: 10,
  }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
      <div style={{ width: 28, height: 28, borderRadius: 6, background: accent + '20', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <div style={{ width: 12, height: 12, borderRadius: 3, background: accent }}/>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{name}</div>
        <div style={{ fontSize: 10.5, color: aT2.textMute, marginTop: 1, lineHeight: 1.4 }}>{role}</div>
      </div>
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {models.map((m) => <TextChip key={m} style={{ fontSize: 9.5, padding: '2px 6px' }}>{m}</TextChip>)}
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: `1px solid ${aT2.borderSoft}`, fontSize: 10, fontFamily: aT2.mono, color: aT2.textMute }}>
      <span>{cost}</span>
      <span>{latency}</span>
      {cached && <span style={{ color: '#3a8a4a' }}>{cached}</span>}
    </div>
  </div>
);

const FlowNode = ({ title, sub, accent, style }) => (
  <div style={{
    padding: '10px 14px', background: aT2.panel, border: `2px solid ${accent || aT2.border}`,
    borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 130,
    boxShadow: '0 2px 8px rgba(60,52,30,0.04)', ...style,
  }}>
    <div style={{ fontSize: 11.5, fontWeight: 600, color: aT2.text }}>{title}</div>
    {sub && <div style={{ fontSize: 10, color: aT2.textMute, fontFamily: aT2.mono }}>{sub}</div>}
  </div>
);

const ScrAiArchitecture = () => (
  <div style={{ width: '100%', height: '100%', background: aT2.bg, color: aT2.text, fontFamily: aT2.font, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
    <ArchHeader/>
    <div style={{ flex: 1, overflow: 'auto', padding: '24px 32px' }}>

      {/* The flow diagram */}
      <Caps t={aT2} style={{ marginBottom: 14 }}>Request flow</Caps>
      <div style={{
        background: aT2.panel, border: `1px solid ${aT2.border}`, borderRadius: 10, padding: '28px 24px',
        position: 'relative', marginBottom: 28,
      }}>
        {/* Three columns: user action → Produlog layer → providers */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 28px 1.2fr 28px 1.4fr', gap: 0, alignItems: 'center' }}>
          {/* Col 1: User actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Caps t={aT2} style={{ marginBottom: 4 }}>User action</Caps>
            <FlowNode title="Rewrite description" sub="from ✦ inline"/>
            <FlowNode title="Translate batch"     sub="from ⌘K"/>
            <FlowNode title="Remove background"   sub="from image library"/>
            <FlowNode title="Phone → studio"      sub="from image library"/>
            <FlowNode title="Generate variant"    sub="from product card"/>
            <FlowNode title="Suggest tags"        sub="auto · background"/>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <svg width="28" height="14" viewBox="0 0 28 14" fill="none"><path d="M2 7h22M20 3l4 4-4 4" stroke={aT2.textDim} strokeWidth="1.4" strokeLinecap="round"/></svg>
          </div>

          {/* Col 2: Produlog layer */}
          <div style={{
            background: aT2.accentSoft, border: `1.5px solid ${aT2.accent}`, borderRadius: 10,
            padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkle size={13}/>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Produlog AI layer</div>
            </div>
            <FlowItem icon="route" title="Route" sub="Pick provider · cost vs. quality"/>
            <FlowItem icon="brand" title="Brand context" sub="Inject style ref + tone"/>
            <FlowItem icon="cache" title="Cache" sub="Hash inputs · 72h"/>
            <FlowItem icon="meter" title="Meter" sub="Tally credits · per workspace"/>
            <FlowItem icon="fall"  title="Fallback" sub="If provider fails · retry on B"/>
            <FlowItem icon="audit" title="Audit" sub="Log inputs for ‘change history’"/>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <svg width="28" height="14" viewBox="0 0 28 14" fill="none"><path d="M2 7h22M20 3l4 4-4 4" stroke={aT2.textDim} strokeWidth="1.4" strokeLinecap="round"/></svg>
          </div>

          {/* Col 3: Provider categories */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Caps t={aT2} style={{ marginBottom: 4 }}>Providers</Caps>
            <ProviderRow accent="#d77c5c" name="Anthropic Claude"  use="Text · rewrite, brand tone, computed fields"/>
            <ProviderRow accent="#10a37f" name="OpenAI GPT"        use="Text · long-form, SEO drafts"/>
            <ProviderRow accent="#0084ff" name="DeepL"             use="Translation · 31 languages"/>
            <ProviderRow accent="#7e3ff2" name="Replicate · BiRefNet" use="Image · cutout / bg remove"/>
            <ProviderRow accent="#ff5252" name="FAL · Recraft / Flux" use="Image · scene swap, gen variants"/>
            <ProviderRow accent="#6b6960" name="Local · sharp + ML.js"  use="Resize, format, basic OCR"/>
          </div>
        </div>
      </div>

      {/* Per-operation cost table */}
      <Caps t={aT2} style={{ marginBottom: 14 }}>Operation · credits · user-facing cost</Caps>
      <div style={{ background: aT2.panel, border: `1px solid ${aT2.border}`, borderRadius: 10, overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr', background: aT2.panelMute, padding: '10px 16px', fontSize: 10, fontFamily: aT2.mono, color: aT2.textMute, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${aT2.border}` }}>
          <div>Operation</div>
          <div>Primary provider</div>
          <div>Credits</div>
          <div>Latency</div>
          <div>Cached?</div>
        </div>
        {[
          { op: 'Rewrite description (single)', prov: 'Claude Haiku',         credits: '0.001', lat: '0.4s', cache: '72h hash' },
          { op: 'Translate · per description',  prov: 'DeepL',                credits: '0.0003', lat: '0.1s', cache: 'forever' },
          { op: 'Suggest tags (image + name)',  prov: 'Claude Sonnet · Vision', credits: '0.002', lat: '0.6s', cache: 'forever' },
          { op: 'SEO check · Etsy',             prov: 'GPT-4o-mini',          credits: '0.002', lat: '0.5s', cache: '24h' },
          { op: 'Background remove',            prov: 'BiRefNet on Replicate', credits: '0.01',  lat: '1.8s', cache: 'forever' },
          { op: 'Scene swap (white → marble)',  prov: 'FAL · Flux Kontext',   credits: '0.05',  lat: '4s',   cache: 'forever' },
          { op: 'Phone photo → studio',         prov: 'FAL · Recraft v3',     credits: '0.08',  lat: '6s',   cache: 'forever' },
          { op: 'Generate angle variant',       prov: 'FAL · Flux + edit',    credits: '0.10',  lat: '8s',   cache: 'forever' },
        ].map((r, i) => (
          <div key={i} style={{
            display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr',
            padding: '10px 16px', fontSize: 11.5,
            borderBottom: i < 7 ? `1px solid ${aT2.borderSoft}` : 'none',
            alignItems: 'center',
          }}>
            <div style={{ color: aT2.text }}>{r.op}</div>
            <div style={{ color: aT2.textMute }}>{r.prov}</div>
            <div style={{ fontFamily: aT2.mono, color: aT2.text }}>{r.credits}</div>
            <div style={{ fontFamily: aT2.mono, color: aT2.textMute }}>{r.lat}</div>
            <div style={{ fontFamily: aT2.mono, color: '#3a8a4a' }}>{r.cache}</div>
          </div>
        ))}
      </div>

      {/* Plan / credits packaging */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
        <PlanCard plan="Starter"  price="Free"      credits="20" rough="≈ 2 phone photos cleaned"/>
        <PlanCard plan="Studio"   price="$29 / mo"  credits="500" rough="≈ 50 phone photos + unlimited text" highlight/>
        <PlanCard plan="Atelier"  price="$99 / mo"  credits="2 500" rough="≈ Whole catalog generated + reserved capacity"/>
      </div>

      <div style={{ padding: '14px 18px', background: aT2.panel, border: `1px solid ${aT2.border}`, borderRadius: 8, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: aT2.accentSoft, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={aT2.accent} strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/></svg>
        </div>
        <div style={{ flex: 1, fontSize: 12, color: aT2.textMute, lineHeight: 1.55 }}>
          <strong style={{ color: aT2.text }}>Bring your own key (BYOK)</strong> available on Atelier plan — connect your own Anthropic, OpenAI, FAL keys and pay providers directly. Reduces Produlog credit usage by ~ 80%. Useful for teams already on enterprise GenAI contracts.
        </div>
      </div>
    </div>
  </div>
);

const FlowItem = ({ icon, title, sub }) => {
  const d = {
    route: <><path d="M3 12h4l3-9 4 18 3-9h4"/></>,
    brand: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></>,
    cache: <><path d="M21 12c0 4-4 8-9 8s-9-4-9-8 4-8 9-8 9 4 9 8z"/><path d="M12 4v8l4 2"/></>,
    meter: <><path d="M3 21h18M5 17h2v4H5zM10 13h2v8h-2zM15 9h2v12h-2zM20 5h2v16h-2z"/></>,
    fall:  <><polyline points="23 4 23 10 17 10"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/></>,
    audit: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 14h6M9 18h4"/></>,
  }[icon];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <div style={{ width: 22, height: 22, borderRadius: 5, background: aT2.panel, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={aT2.accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11.5, fontWeight: 500, color: aT2.text }}>{title}</div>
        <div style={{ fontSize: 10, color: aT2.textMute, fontFamily: aT2.mono, marginTop: 1 }}>{sub}</div>
      </div>
    </div>
  );
};

const ProviderRow = ({ accent, name, use }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 11px', background: aT2.panel, border: `1px solid ${aT2.border}`, borderRadius: 7 }}>
    <div style={{ width: 8, height: 24, borderRadius: 2, background: accent, flexShrink: 0 }}/>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, fontWeight: 600 }}>{name}</div>
      <div style={{ fontSize: 10.5, color: aT2.textMute, marginTop: 1 }}>{use}</div>
    </div>
  </div>
);

const PlanCard = ({ plan, price, credits, rough, highlight }) => (
  <div style={{
    padding: 16, background: aT2.panel,
    border: highlight ? `2px solid ${aT2.accent}` : `1px solid ${aT2.border}`,
    borderRadius: 8, position: 'relative',
  }}>
    {highlight && (
      <div style={{ position: 'absolute', top: -10, left: 14, background: aT2.accent, color: '#fff', fontSize: 9.5, fontFamily: aT2.mono, padding: '2px 8px', borderRadius: 4, letterSpacing: '0.04em' }}>POPULAR</div>
    )}
    <Caps t={aT2}>{plan}</Caps>
    <div style={{ fontFamily: aT2.serif, fontSize: 22, fontStyle: 'italic', marginTop: 4, color: aT2.text }}>{price}</div>
    <div style={{ marginTop: 12, padding: '10px 12px', background: aT2.panelMute, borderRadius: 5 }}>
      <div style={{ fontSize: 18, fontFamily: aT2.mono, color: aT2.text, fontWeight: 600 }}>{credits}</div>
      <div style={{ fontSize: 10, color: aT2.textMute, marginTop: 2 }}>credits / month</div>
    </div>
    <div style={{ fontSize: 11, color: aT2.textMute, marginTop: 10, lineHeight: 1.5 }}>{rough}</div>
  </div>
);

// Add small CSS animations needed for spinner + cursor blink + progress pulse
const ScrAiInjectCss = () => (
  <style dangerouslySetInnerHTML={{ __html: `
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
  `}}/>
);

// Wrap exports — include CSS inside the components by composing
const ScrAiBatchWrapped = () => (<><ScrAiInjectCss/><ScrAiBatch/></>);
const ScrAiArchWrapped  = () => (<><ScrAiInjectCss/><ScrAiArchitecture/></>);

Object.assign(window, {
  ScrAiBatch: ScrAiBatchWrapped,
  ScrAiArchitecture: ScrAiArchWrapped,
  ScrAiInjectCss,
});
