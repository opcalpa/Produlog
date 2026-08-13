// Composition system — part B (artboards 3-7)

// ═════════════════════════════════════════════════════════════
// ARTBOARD 3 · Free element with smart-data binding
// Killer screen: shows that custom textboxes can pull from the database.
// "Canva freedom + Produlog reusability" in one view.
// ═════════════════════════════════════════════════════════════
const ScrCompFreeBinding = () => {
  return (
    <div style={{ width: '100%', height: '100%', background: '#1a1a18', fontFamily: sc.font, position: 'relative', overflow: 'hidden', display: 'flex' }}>
      {/* Tiny rail */}
      <div style={{ width: 52, background: '#0f0f0e', borderRight: '1px solid #25251f', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 0' }}>
        <Logo size={24}/>
        {[<Icons.pages size={16}/>, <Icons.grid size={16}/>, <Icons.layers size={16}/>, <Icons.image size={16}/>].map((ic, i) => (
          <button key={i} style={{ all: 'unset', width: 32, height: 32, borderRadius: 7, color: i === 2 ? '#d8f24a' : '#7a786e', display: 'grid', placeItems: 'center', background: i === 2 ? 'rgba(216,242,74,0.1)' : 'transparent' }}>{ic}</button>
        ))}
      </div>

      {/* Left panel — composition */}
      <div style={{ width: 280, background: '#16161410', borderRight: '1px solid #25251f', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid #25251f' }}>
          <div style={{ fontSize: 10, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Content · Free elements</div>
          <div style={{ fontSize: 13, color: '#e8e6df', fontWeight: 500, marginTop: 4 }}>1 element on page 2</div>
        </div>
        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {[
            { kind: 'Text block', label: 'Section intro', bound: true, source: 'campaign.spring26.heading' },
          ].map((e, i) => (
            <div key={i} style={{
              padding: '10px 12px', borderRadius: 7,
              background: '#222220', border: '1px solid #d8f24a',
              display: 'flex', flexDirection: 'column', gap: 6,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Icons.type size={12} style={{ color: '#d8f24a' }}/>
                <span style={{ fontSize: 12, color: '#f0eee9', fontWeight: 500 }}>{e.label}</span>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 9.5, fontFamily: sc.mono, padding: '1px 5px', background: 'rgba(216,242,74,0.15)', color: '#d8f24a', borderRadius: 3 }}>BOUND</span>
              </div>
              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: '#a8a59c', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Icons.zap size={9}/>
                <span style={{ color: '#d8f24a' }}>{e.source}</span>
              </div>
            </div>
          ))}
          <button style={{ all: 'unset', cursor: 'pointer', padding: '10px 12px', borderRadius: 7, border: '1px dashed #3a3a36', color: '#7a786e', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icons.plus size={12}/> Add free element
          </button>
        </div>

        <div style={{ padding: '14px 16px 10px', borderTop: '1px solid #25251f', marginTop: 12 }}>
          <div style={{ fontSize: 10, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.08em' }}>About bindings</div>
          <div style={{ fontSize: 11.5, color: '#a8a59c', lineHeight: 1.5, marginTop: 6 }}>
            A free element can hold static text — or be <span style={{ color: '#d8f24a' }}>bound to a database field</span>. Bound elements update everywhere when the source changes.
          </div>
        </div>
      </div>

      {/* Canvas area */}
      <div style={{ flex: 1, background: '#1a1a18', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', padding: 30 }}>
        {/* Page */}
        <div style={{
          width: 400, aspectRatio: '210 / 297', background: '#EDE2D2',
          padding: '38px 36px', boxSizing: 'border-box',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          position: 'relative',
          display: 'flex', flexDirection: 'column', gap: 14,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: sc.mono, fontSize: 9, color: '#a8946b', letterSpacing: '0.1em' }}>
            <span>COJA · SS26</span>
            <span>— 02 —</span>
          </div>

          {/* The bound element — highlighted */}
          <div style={{ position: 'relative', marginTop: 12 }}>
            <div style={{
              position: 'absolute', inset: -8, border: '1.5px solid #d8f24a',
              borderRadius: 2, pointerEvents: 'none',
            }}/>
            {/* Corner handles */}
            {[[-1,-1], [-1,1], [1,-1], [1,1]].map(([x,y], i) => (
              <div key={i} style={{
                position: 'absolute', width: 7, height: 7, background: '#d8f24a',
                border: '1.5px solid #1a1a18',
                left: x < 0 ? -12 : 'auto', right: x > 0 ? -12 : 'auto',
                top:  y < 0 ? -12 : 'auto', bottom: y > 0 ? -12 : 'auto',
              }}/>
            ))}
            <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: 26, color: '#B66D4A', lineHeight: 1.1, letterSpacing: '-0.01em' }}>
              Spring, all over again
            </div>
          </div>

          <div style={{ fontFamily: '"Geist", sans-serif', fontSize: 11, color: '#2A1F18', lineHeight: 1.6, marginTop: 8 }}>
            The coastal collection returns this season &mdash; six botanical blends made in small batches in our Stockholm workshop.
          </div>

          {/* Product strip */}
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 14, alignContent: 'start' }}>
            {[110, 130, 90].map((h) => (
              <div key={h} style={{ aspectRatio: '1 / 1.2', background: `oklch(0.88 0.03 ${h})`, position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: '22% 25%', background: `oklch(0.55 0.07 ${h})` }}/>
              </div>
            ))}
          </div>
        </div>

        {/* Bind popover — attached to the element via SVG connector */}
        <div style={{
          position: 'absolute', top: 78, right: 30, width: 340,
          background: '#222220', borderRadius: 10,
          border: '1px solid #3a3a36',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid #2e2e2a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.zap size={13} style={{ color: '#d8f24a' }}/>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f0eee9' }}>Bind to data</div>
            <span style={{ flex: 1 }}/>
            <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '1px 6px', background: 'rgba(216,242,74,0.15)', color: '#d8f24a', borderRadius: 3 }}>1 BOUND</span>
          </div>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid #2e2e2a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', background: '#1a1a18', borderRadius: 6 }}>
              <Icons.search size={11} style={{ color: '#7a786e' }}/>
              <span style={{ fontSize: 11.5, color: '#f0eee9' }}>spring</span>
              <span style={{ flex: 1 }}/>
              <span style={{ fontSize: 9.5, fontFamily: sc.mono, color: '#7a786e' }}>3 matches</span>
            </div>
          </div>
          <div style={{ maxHeight: 320, overflow: 'auto' }}>
            {[
              { src: 'campaign.spring26', field: 'heading', val: 'Spring, all over again', bound: true },
              { src: 'campaign.spring26', field: 'tagline', val: 'Coastal collection · SS26' },
              { src: 'campaign.spring26', field: 'body',    val: 'The coastal collection returns…' },
            ].map((b, i) => (
              <div key={i} style={{
                padding: '10px 14px', borderBottom: '1px solid #2a2a26',
                background: b.bound ? 'rgba(216,242,74,0.05)' : 'transparent',
                display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
              }}>
                <div style={{
                  width: 14, height: 14, borderRadius: 3, marginTop: 2, flexShrink: 0,
                  background: b.bound ? '#d8f24a' : 'transparent',
                  border: b.bound ? 'none' : '1.5px solid #3a3a36',
                  display: 'grid', placeItems: 'center', color: '#1a1a18',
                }}>{b.bound && <Icons.check size={9} sw={3}/>}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontFamily: sc.mono, color: b.bound ? '#d8f24a' : '#a8a59c' }}>
                    {b.src}<span style={{ color: '#7a786e' }}>.</span><span style={{ color: '#f0eee9' }}>{b.field}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#a8a59c', marginTop: 3, lineHeight: 1.35, fontStyle: 'italic' }}>"{b.val}"</div>
                </div>
              </div>
            ))}
            <div style={{ padding: '10px 14px', fontSize: 10, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.06em', background: '#1a1a18' }}>
              Other sources
            </div>
            {[
              { lbl: 'brand.*', sub: '14 fields · logo, palette, copy' },
              { lbl: 'products[*].field', sub: 'Per-product · 12 fields' },
              { lbl: 'computed', sub: 'Sums, counts, conversions' },
            ].map((s) => (
              <div key={s.lbl} style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <Icons.chev_right size={11} style={{ color: '#5a5852' }}/>
                <div style={{ fontSize: 11, fontFamily: sc.mono, color: '#a8a59c' }}>{s.lbl}</div>
                <span style={{ flex: 1 }}/>
                <div style={{ fontSize: 10, color: '#7a786e' }}>{s.sub}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: '10px 14px', borderTop: '1px solid #2e2e2a', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: '#7a786e' }}>Unbind &mdash; revert to static</button>
            <span style={{ fontSize: 10, fontFamily: sc.mono, color: '#7a786e' }}>↩ to confirm</span>
          </div>
        </div>

        {/* Annotation */}
        <div style={{
          position: 'absolute', bottom: 30, left: 30, right: 30,
          padding: '12px 16px', background: 'rgba(255,255,255,0.04)',
          borderRadius: 8, border: '1px solid #25251f',
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <Icons.sparkle size={16} style={{ color: '#d8f24a' }}/>
          <div style={{ fontSize: 12, color: '#a8a59c', lineHeight: 1.5, flex: 1 }}>
            <span style={{ color: '#f0eee9', fontWeight: 500 }}>This is the Canva escape hatch.</span> Add a textbox anywhere &mdash; but if you bind it to <span style={{ fontFamily: sc.mono, color: '#d8f24a' }}>campaign.spring26.heading</span>, editing the campaign in your library updates every catalog that uses it.
          </div>
        </div>
      </div>
    </div>
  );
};

// ═════════════════════════════════════════════════════════════
// ARTBOARD 4 · Editorial library (workspace level)
// Brand stories + Campaigns + Editorial — the parallel-to-Data section
// ═════════════════════════════════════════════════════════════
const ScrCompEditorialLibrary = () => {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>
      <div style={{
        position: 'absolute', inset: '24px 36px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <PanelHead
          title="Editorial library · Workspace"
          subtitle="Brand stories, campaigns and editorial elements. Lives outside any single catalog &mdash; pull them in when you compose a new one."
          badge="Workspace level"
          onClose={() => {}}/>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — Library */}
          <div style={{ flex: 1, padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 18, overflow: 'auto' }}>
            <LibSection
              title="Brand stories"
              hint="Identity copy that goes in every catalog — the story, the manifesto, how it&rsquo;s made."
              items={LIB.brand}
              accent="Often used"/>
            <LibSection
              title="Campaigns"
              hint="Seasonal hero pages. Each campaign bundles a heading, copy, hero shot and lifestyle imagery."
              items={LIB.campaigns}
              accent="Per season"/>
            <LibSection
              title="Editorial elements"
              hint="Small reusable blocks &mdash; category intros, letters, TOC presets."
              items={LIB.editorial}/>
          </div>

          {/* RIGHT — Catalog rail */}
          <div style={{ width: 340, borderLeft: `1px solid ${sc.borderSoft}`, background: '#fafaf6', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>In COJA Spring &rsquo;26</div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>5 editorial pieces added</div>
              <div style={{ fontSize: 11.5, color: sc.textMute, marginTop: 4, lineHeight: 1.5 }}>Pulled from the library &mdash; edits there cascade here. Drag to reorder.</div>
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { idx: '01', kind: 'Letter',          title: 'From the founder',         hue: 30 },
                { idx: '03', kind: 'Campaign',        title: 'Spring \u201926 · Coastal',  hue: 200 },
                { idx: '04', kind: 'Category intro',  title: 'Hands collection',         hue: 110 },
                { idx: '06', kind: 'Category intro',  title: 'Body collection',          hue: 60 },
                { idx: '08', kind: 'Brand story',     title: 'Our story · since 2021',   hue: 110 },
              ].map((c) => (
                <div key={c.idx} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: '#fff', borderRadius: 7, border: `1px solid ${sc.border}` }}>
                  <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textDim, width: 18 }}>{c.idx}</span>
                  <div style={{
                    width: 24, height: 30,
                    background: `oklch(0.86 0.04 ${c.hue})`,
                    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
                    borderRadius: 2, position: 'relative', overflow: 'hidden',
                  }}>
                    <div style={{ position: 'absolute', inset: '18% 22%', background: `oklch(0.62 0.06 ${c.hue})` }}/>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{c.kind}</div>
                    <div style={{ fontSize: 12, fontWeight: 500, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
                  </div>
                  <button style={{ all: 'unset', cursor: 'pointer', color: sc.textDim, padding: 2 }}><Icons.close size={11}/></button>
                </div>
              ))}
              <button style={{ all: 'unset', cursor: 'pointer', padding: '10px 12px', borderRadius: 7, border: `1px dashed ${sc.border}`, color: sc.textMute, fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Icons.plus size={11}/> Add new editorial &mdash; save back to library
              </button>
            </div>
            <div style={{ padding: '12px 20px', borderTop: `1px solid ${sc.borderSoft}`, fontSize: 11, color: sc.textMute, lineHeight: 1.45 }}>
              <Icons.sparkle size={11} style={{ color: sc.accent, marginRight: 4, verticalAlign: 'middle' }}/>
              <span style={{ color: sc.text }}>Editorial is optional.</span> A pure product list works too &mdash; some catalogs use only products + cover.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const LibSection = ({ title, hint, items, accent }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
      <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
      {accent && <div style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textDim, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{accent}</div>}
      <span style={{ flex: 1 }}/>
      <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.accent, fontFamily: sc.mono }}><Icons.plus size={10} style={{ verticalAlign: 'middle', marginRight: 2 }}/> New</button>
    </div>
    <div style={{ fontSize: 11.5, color: sc.textMute, marginBottom: 10, lineHeight: 1.45, maxWidth: 540 }}>{hint}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
      {items.map((it) => <LibCard key={it.id} item={it}/>)}
    </div>
  </div>
);

// ═════════════════════════════════════════════════════════════
// ARTBOARD 5 · Layout rhythm engine
// Formalizes the "every 6th product is featured 2×" idea from v4-adaptive.
// ═════════════════════════════════════════════════════════════
const ScrCompRhythm = () => {
  // Visualize 18 products across 6 spreads with the rhythm applied
  const grid = [];
  for (let i = 0; i < 18; i++) {
    const featured = i % 6 === 0;       // every 6th = 2x1
    const spread   = i === 11;          // mid-collection full-spread feature
    grid.push({ i, featured, spread });
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>
      <div style={{
        position: 'absolute', inset: '24px 36px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <PanelHead
          title="Layout rhythm"
          subtitle="How products flow across pages. The template proposes a rhythm &mdash; you can adjust it, and any product can break the pattern."
          badge="From template · Atelier"
          onClose={() => {}}/>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — Rules */}
          <div style={{ width: 380, borderRight: `1px solid ${sc.borderSoft}`, background: '#fafaf6', display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
            <div style={{ padding: '14px 20px 8px' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Default size</div>
              <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
                {['S', 'M', 'L', 'XL'].map((s) => (
                  <button key={s} style={{
                    all: 'unset', cursor: 'pointer', flex: 1, padding: '8px 0', textAlign: 'center',
                    borderRadius: 6, fontSize: 12, fontFamily: sc.mono,
                    background: s === 'M' ? sc.text : '#fff',
                    color: s === 'M' ? '#fff' : sc.text,
                    border: `1px solid ${s === 'M' ? sc.text : sc.border}`,
                  }}>{s}</button>
                ))}
              </div>
              <div style={{ fontSize: 11, color: sc.textMute, marginTop: 6 }}>1 × 1 in a 2-column grid · Atelier default</div>
            </div>

            <div style={{ padding: '14px 20px 8px', borderTop: `1px solid ${sc.borderSoft}`, marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', flex: 1 }}>Rhythm rules</div>
                <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: sc.accent, fontFamily: sc.mono }}>+ Rule</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                <RhythmRule on every="6th" then="Featured · 2 × 1" detail="Larger image, longer copy"/>
                <RhythmRule on every="category start" then="Full-bleed intro spread" detail="Pulls editorial · Category intro"/>
                <RhythmRule on every="12th" then="Full spread · 2 × 2" detail="Hero treatment · 1 page each side" off/>
                <RhythmRule on every="last in category" then="Quiet spacer + page break" off/>
              </div>
            </div>

            <div style={{ padding: '14px 20px 8px', borderTop: `1px solid ${sc.borderSoft}`, marginTop: 14 }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Overrides</div>
              <div style={{ fontSize: 11.5, color: sc.textMute, marginTop: 6, lineHeight: 1.45 }}>3 products break the rhythm by hand. Click a product in preview to override.</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10 }}>
                {[
                  { id: '166070', name: 'Bergamot & Sage',  diff: 'M → XL · standard → full spec' },
                  { id: '166080', name: 'Wild Juniper',      diff: 'M → L' },
                  { id: '166090', name: 'Cedar Mist',        diff: 'image-only → standard' },
                ].map((o) => (
                  <div key={o.id} style={{ display: 'flex', gap: 8, padding: '7px 10px', background: '#fff', borderRadius: 6, border: `1px solid ${sc.borderSoft}` }}>
                    <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textDim, width: 44 }}>{o.id}</span>
                    <span style={{ fontSize: 11.5, fontWeight: 500, color: sc.text, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.name}</span>
                    <button style={{ all: 'unset', cursor: 'pointer', color: sc.textDim }}><Icons.close size={10}/></button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ flex: 1 }}/>
            <div style={{ padding: '14px 20px', borderTop: `1px solid ${sc.borderSoft}`, fontSize: 11, color: sc.textMute, lineHeight: 1.5 }}>
              <Icons.sparkle size={11} style={{ color: sc.accent, marginRight: 4, verticalAlign: 'middle' }}/>
              Atelier&rsquo;s rhythm is calm (every 6th). Bauhaus is aggressive (every 3rd). Mono Spec has no rhythm.
            </div>
          </div>

          {/* RIGHT — Rhythm preview */}
          <div style={{ flex: 1, background: '#ece6d8', padding: 28, display: 'flex', flexDirection: 'column', gap: 14, overflow: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Rhythm preview · 18 products · 6 spreads</div>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, fontFamily: sc.mono, color: sc.textMute, padding: '4px 10px', background: '#fff', borderRadius: 999, border: `1px solid ${sc.border}` }}>9 products (this catalog)</button>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, fontFamily: sc.mono, color: sc.text, padding: '4px 10px', background: '#fff', borderRadius: 999, border: `1px solid ${sc.text}`, fontWeight: 500 }}>18 simulated</button>
            </div>

            {/* The grid showing the rhythm */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
              {grid.map((c) => {
                const w = c.spread ? 2 : (c.featured ? 2 : 1);
                if (c.spread) return null;
                return (
                  <div key={c.i} style={{
                    gridColumn: `span ${w}`,
                    aspectRatio: c.featured ? '2 / 1.4' : '1 / 1.4',
                    background: '#fff',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                    padding: 8, display: 'flex', flexDirection: 'column', gap: 4,
                    border: c.featured ? `1.5px solid ${sc.accent}` : 'none',
                    position: 'relative',
                  }}>
                    <div style={{
                      flex: 1, background: `oklch(0.88 0.03 ${(c.i * 30) % 360})`,
                      position: 'relative', overflow: 'hidden',
                    }}>
                      <div style={{ position: 'absolute', inset: '22% 28%', background: `oklch(0.6 0.06 ${(c.i * 30) % 360})` }}/>
                    </div>
                    <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: c.featured ? 11 : 8, color: '#B66D4A' }}>Bergamot &amp; Sage</div>
                    <div style={{ fontFamily: sc.mono, fontSize: 6.5, color: '#8a7a5a', letterSpacing: '0.04em' }}>250ML · 16607{c.i % 10}</div>
                    {c.featured && (
                      <div style={{ position: 'absolute', top: -8, right: -8, fontSize: 8.5, fontFamily: sc.mono, padding: '2px 6px', background: sc.accent, color: '#fff', borderRadius: 3, letterSpacing: '0.05em' }}>FEATURED · 2×1</div>
                    )}
                    <div style={{ position: 'absolute', bottom: 4, right: 6, fontSize: 8, fontFamily: sc.mono, color: '#8a7a5a' }}>{(c.i + 1).toString().padStart(2, '0')}</div>
                  </div>
                );
              })}
              {/* The full spread */}
              <div style={{
                gridColumn: 'span 6',
                background: '#B66D4A', padding: 18,
                display: 'flex', flexDirection: 'column', gap: 6,
                minHeight: 110, position: 'relative',
              }}>
                <div style={{ position: 'absolute', top: -8, left: 14, fontSize: 8.5, fontFamily: sc.mono, padding: '2px 6px', background: sc.accent, color: '#fff', borderRadius: 3, letterSpacing: '0.05em' }}>FULL SPREAD · 2×2 · OVERRIDE</div>
                <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: 22, color: '#EDE2D2' }}>Bergamot &amp; Sage</div>
                <div style={{ fontFamily: sc.font, fontSize: 11, color: '#EDE2D2', opacity: 0.85, maxWidth: 420, lineHeight: 1.5 }}>
                  Full spec page &mdash; ingredients, origin, usage, awards. Manually upgraded from default M.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 16, padding: '12px 14px', background: '#fff', borderRadius: 8, border: `1px solid ${sc.borderSoft}`, marginTop: 4 }}>
              <Legend swatch={sc.accent} label="Featured · rule" detail="2 × 1, every 6th"/>
              <Legend swatch="#B66D4A" label="Full spread · override" detail="Cherry-picked"/>
              <Legend swatch="#fff" border label="Default" detail="1 × 1"/>
              <span style={{ flex: 1 }}/>
              <div style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono }}>3 featured · 1 override · 14 default</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const RhythmRule = ({ every, then, detail, off }) => (
  <div style={{
    padding: '10px 12px', background: '#fff', borderRadius: 7,
    border: `1px solid ${off ? sc.borderSoft : sc.border}`,
    opacity: off ? 0.55 : 1,
    display: 'flex', alignItems: 'flex-start', gap: 10,
  }}>
    <div style={{
      width: 28, height: 16, borderRadius: 999,
      background: off ? sc.panelMute : sc.accent,
      position: 'relative', flexShrink: 0, marginTop: 2,
    }}>
      <div style={{
        position: 'absolute', width: 12, height: 12, background: '#fff', borderRadius: 999,
        top: 2, left: off ? 2 : 14,
      }}/>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: sc.text }}>
        <span style={{ fontFamily: sc.mono, color: sc.textMute }}>every</span>{' '}
        <span style={{ fontWeight: 500 }}>{every}</span>{' '}
        <span style={{ fontFamily: sc.mono, color: sc.textMute }}>&rarr;</span>{' '}
        <span style={{ fontWeight: 500 }}>{then}</span>
      </div>
      <div style={{ fontSize: 10.5, color: sc.textMute, marginTop: 2 }}>{detail}</div>
    </div>
  </div>
);

const Legend = ({ swatch, border, label, detail }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <div style={{
      width: 14, height: 14, background: swatch,
      border: border ? `1px solid ${sc.border}` : 'none',
      borderRadius: 2,
    }}/>
    <div>
      <div style={{ fontSize: 11, fontWeight: 500 }}>{label}</div>
      <div style={{ fontSize: 10, color: sc.textMute, fontFamily: sc.mono }}>{detail}</div>
    </div>
  </div>
);

Object.assign(window, { ScrCompFreeBinding, ScrCompEditorialLibrary, ScrCompRhythm });
