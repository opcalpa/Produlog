// Composition system — 7 artboards covering the new "catalog = composition"
// model. All share the `sc` tokens from scr-inline-edit.jsx and the LIB/COMP
// data + Node/LibCard primitives from composition-shared.jsx.

// ═════════════════════════════════════════════════════════════
// ARTBOARD 1 · Mental model diagram
// "How Produlog is built" — three layers, top-to-bottom flow
// ═════════════════════════════════════════════════════════════
const ScrCompMentalModel = () => {
  const dbCols = [
    {
      label: 'Products', sub: '312 items',
      items: ['Hands · 6', 'Hair · 12', 'Body · 14', 'Fragrance · 9', '+ 12 more categories'],
      icon: <Icons.grid size={14}/>, tone: 'paper',
    },
    {
      label: 'Brand assets', sub: 'Workspace-level',
      items: ['Logo · 2 variants', 'Palette · 7 colors', 'Typography · 3 roles', 'Brand stories · 3', 'Manifestos · 1'],
      icon: <Icons.brand size={14}/>, tone: 'paper',
    },
    {
      label: 'Editorial library', sub: 'New',
      items: ['Campaigns · 3', 'Category intros · 4', 'Letters · 1', 'Lookbooks · 2', 'TOC presets · 1'],
      icon: <Icons.layers size={14}/>, tone: 'paper',
    },
  ];

  return (
    <div style={{ width: '100%', height: '100%', background: '#f7f3e8', fontFamily: sc.font, padding: '36px 56px', boxSizing: 'border-box', overflow: 'auto', position: 'relative' }}>
      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.1em', padding: '3px 8px', background: '#fff', border: `1px solid ${sc.border}`, borderRadius: 4 }}>Mental model</div>
        <div style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.015em' }}>A catalog is composed, not authored</div>
        <span style={{ flex: 1 }}/>
        <div style={{ fontSize: 12, color: sc.textMute, maxWidth: 380, lineHeight: 1.45 }}>
          Everything lives outside the catalog and is referenced into it. Make a new catalog next month — reuse almost everything.
        </div>
      </div>

      {/* Layer 1 — DATABASE */}
      <div style={{ position: 'relative', marginBottom: 14 }}>
        <div style={{ position: 'absolute', left: 0, top: 16, fontSize: 10, fontFamily: sc.mono, color: sc.textDim, textTransform: 'uppercase', letterSpacing: '0.1em', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
          Workspace · 1
        </div>
        <div style={{ marginLeft: 32, background: '#fff', border: `1px solid ${sc.border}`, borderRadius: 14, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <Icons.database size={16} style={{ color: sc.text }}/>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Database</div>
            <div style={{ fontSize: 11, color: sc.textMute }}>· lives in your workspace, shared by every catalog</div>
            <span style={{ flex: 1 }}/>
            <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '2px 7px', background: sc.panelMute, color: sc.textMute, borderRadius: 3, letterSpacing: '0.04em' }}>EDIT IN SETTINGS</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {dbCols.map((c) => (
              <div key={c.label} style={{ background: '#fafaf6', border: `1px solid ${sc.borderSoft}`, borderRadius: 9, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ color: sc.textMute }}>{c.icon}</span>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{c.label}</div>
                  <span style={{ flex: 1 }}/>
                  <span style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textDim }}>{c.sub}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {c.items.map((it, i) => (
                    <div key={i} style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 3, height: 3, borderRadius: 999, background: sc.textDim }}/>
                      {it}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Arrows down */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 200, margin: '6px 0' }}>
        <Arrow dir="down" length={28} label="filter"/>
        <Arrow dir="down" length={28} label="reference"/>
        <Arrow dir="down" length={28} label="reference"/>
      </div>

      {/* Layer 2 — CATALOG */}
      <div style={{ position: 'relative', marginBottom: 14 }}>
        <div style={{ position: 'absolute', left: 0, top: 16, fontSize: 10, fontFamily: sc.mono, color: sc.textDim, textTransform: 'uppercase', letterSpacing: '0.1em', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
          Catalog · N
        </div>
        <div style={{ marginLeft: 32, background: '#1a1a18', color: '#f0eee9', borderRadius: 14, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <Icons.pages size={16}/>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Catalog: COJA Spring &rsquo;26</div>
            <div style={{ fontSize: 11, color: '#a8a59c' }}>· a composition that points back to the database</div>
            <span style={{ flex: 1 }}/>
            <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '2px 7px', background: 'rgba(255,255,255,0.07)', color: '#d8d4c8', borderRadius: 3, letterSpacing: '0.04em' }}>YOU ARE HERE</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr 1fr', gap: 12 }}>
            {/* Content */}
            <div style={{ background: '#222220', border: '1px solid #2e2e2a', borderRadius: 9, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Content</div>
                <span style={{ fontSize: 10, fontFamily: sc.mono, color: '#a8a59c' }}>what&rsquo;s in this catalog</span>
              </div>
              {[
                { kind: 'Products', detail: '47 from filter · Hands + Body', mono: true },
                { kind: 'Editorial', detail: 'Brand story, Spring \u201926 hero, 2 category intros', mono: true },
                { kind: 'Free elements', detail: '1 letter page, 1 custom intro block', mono: true },
              ].map((r, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', padding: '8px 0', borderTop: i === 0 ? 'none' : '1px solid #2a2a26' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 500, color: '#f0eee9' }}>{r.kind}</div>
                  <div style={{ fontSize: 10.5, color: '#a8a59c', fontFamily: sc.mono, marginTop: 2 }}>{r.detail}</div>
                </div>
              ))}
            </div>
            {/* × Template */}
            <div style={{ background: '#222220', border: '1px solid #2e2e2a', borderRadius: 9, padding: 14, position: 'relative' }}>
              <div style={{ position: 'absolute', left: -10, top: '50%', transform: 'translateY(-50%)', fontSize: 18, color: '#d8f24a', fontFamily: sc.mono }}>×</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Template</div>
                <span style={{ fontSize: 10, fontFamily: sc.mono, color: '#a8a59c' }}>design DNA</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: '#2a2a26', borderRadius: 6 }}>
                <div style={{ width: 28, height: 36, background: '#EDE2D2', borderRadius: 2, position: 'relative' }}>
                  <div style={{ position: 'absolute', inset: '20% 22%', background: '#B66D4A' }}/>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, fontFamily: '"PT Serif", serif', fontStyle: 'italic' }}>Atelier</div>
                  <div style={{ fontSize: 10, color: '#a8a59c', fontFamily: sc.mono }}>PT Serif · Terracotta</div>
                </div>
              </div>
              <div style={{ fontSize: 10.5, color: '#a8a59c', fontFamily: sc.mono, marginTop: 10, lineHeight: 1.4 }}>
                Swap template &rarr; everything re-renders. Content stays.
              </div>
            </div>
            {/* × Composition */}
            <div style={{ background: '#222220', border: '1px solid #2e2e2a', borderRadius: 9, padding: 14, position: 'relative' }}>
              <div style={{ position: 'absolute', left: -10, top: '50%', transform: 'translateY(-50%)', fontSize: 18, color: '#d8f24a', fontFamily: sc.mono }}>×</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Page order</div>
                <span style={{ fontSize: 10, fontFamily: sc.mono, color: '#a8a59c' }}>9 pages</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {COMP.pages.slice(0, 6).map((p, i) => (
                  <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontFamily: sc.mono, color: '#d8d4c8' }}>
                    <span style={{ color: '#6e6c64', width: 16 }}>{(i + 1).toString().padStart(2, '0')}</span>
                    <span style={{ width: 6, height: 8, background: i === 0 ? '#d8f24a' : '#3a3a36', borderRadius: 1 }}/>
                    <span>{p.type}</span>
                  </div>
                ))}
                <div style={{ fontSize: 10.5, color: '#6e6c64', fontFamily: sc.mono, marginTop: 2 }}>+ 3 more</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', margin: '6px 0' }}>
        <Arrow dir="down" length={28} label="render"/>
      </div>

      {/* Layer 3 — Output */}
      <div style={{ marginLeft: 32, display: 'flex', gap: 12, alignItems: 'stretch' }}>
        {[
          { label: 'PDF',     sub: 'Print-ready · 9 pages · 24 MB',           icon: <Icons.download size={14}/> },
          { label: 'Online',  sub: 'Hosted spread viewer · shareable URL',     icon: <Icons.share size={14}/> },
          { label: 'Embed',   sub: 'Iframe + CMS handoff',                     icon: <Icons.zap size={14}/> },
          { label: 'Re-export', sub: 'Same content, different template &rarr; new look',  icon: <Icons.sparkle size={14}/>, accent: true },
        ].map((o, i) => (
          <div key={i} style={{
            flex: 1, background: o.accent ? sc.accentSoft : '#fff', borderRadius: 9,
            border: `1px solid ${o.accent ? sc.accent : sc.border}`,
            padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ color: o.accent ? sc.accent : sc.text }}>{o.icon}</span>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: o.accent ? sc.accent : sc.text }}>{o.label}</div>
              <div style={{ fontSize: 10.5, color: o.accent ? sc.accent : sc.textMute, marginTop: 1 }}>{o.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Footnote */}
      <div style={{
        marginTop: 22, padding: '14px 16px', background: '#fff', borderRadius: 9,
        border: `1px dashed ${sc.border}`, display: 'flex', alignItems: 'flex-start', gap: 12, marginLeft: 32,
      }}>
        <Icons.sparkle size={16} style={{ color: sc.accent, marginTop: 2 }}/>
        <div style={{ fontSize: 12, color: sc.textMute, lineHeight: 1.5, flex: 1 }}>
          <span style={{ color: sc.text, fontWeight: 500 }}>This is how Produlog differs from Canva.</span> Canva documents are one-offs — every text, image and decision lives inside the file. Produlog catalogs are <em>views</em> over a workspace database. Next quarter&rsquo;s catalog reuses 90% of this one.
        </div>
      </div>
    </div>
  );
};

// ═════════════════════════════════════════════════════════════
// ARTBOARD 2 · Content > Products (filter as first-class)
// Replaces the buried "Filter" menu item with a proper composition step.
// ═════════════════════════════════════════════════════════════
const ScrCompProductSelection = () => {
  const tree = [
    { id: 'h', label: 'Hands', count: 6, total: 6, on: 'all', children: [
      { id: 'h-s', label: 'Hand wash', count: 6, total: 6, on: 'all' },
    ]},
    { id: 'hr', label: 'Hair', count: 0, total: 12, on: 'none' },
    { id: 'b', label: 'Body', count: 3, total: 14, on: 'some', children: [
      { id: 'b-l', label: 'Lotion', count: 2, total: 5, on: 'some' },
      { id: 'b-w', label: 'Body wash', count: 1, total: 6, on: 'some' },
      { id: 'b-o', label: 'Oil',  count: 0, total: 3, on: 'none' },
    ]},
    { id: 'f', label: 'Fragrance', count: 0, total: 9, on: 'none' },
    { id: 'g', label: 'Gift sets', count: 0, total: 4, on: 'none' },
  ];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>
      <div style={{
        position: 'absolute', inset: '24px 36px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Breadcrumb header */}
        <div style={{ padding: '16px 24px', borderBottom: `1px solid ${sc.borderSoft}`, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: sc.textMute, fontFamily: sc.mono, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            <Icons.pages size={12}/>
            <span>COJA Spring &rsquo;26</span>
            <Icons.chev_right size={10}/>
            <span>Content</span>
            <Icons.chev_right size={10}/>
            <span style={{ color: sc.text }}>Products</span>
          </div>
          <span style={{ flex: 1 }}/>
          <div style={{ display: 'flex', gap: 6 }}>
            {['Products', 'Editorial', 'Free elements'].map((t, i) => (
              <button key={t} style={{
                all: 'unset', cursor: 'pointer', padding: '6px 12px', borderRadius: 6,
                fontSize: 12, fontWeight: i === 0 ? 600 : 400,
                color: i === 0 ? sc.text : sc.textMute,
                background: i === 0 ? sc.panelMute : 'transparent',
                fontFamily: sc.font,
              }}>{t}{i === 1 && <span style={{ marginLeft: 6, fontSize: 10, fontFamily: sc.mono, color: sc.textDim }}>4</span>}{i === 2 && <span style={{ marginLeft: 6, fontSize: 10, fontFamily: sc.mono, color: sc.textDim }}>1</span>}</button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — Category tree */}
          <div style={{ width: 280, borderRight: `1px solid ${sc.borderSoft}`, background: '#fafaf6', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '14px 18px 10px' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Categories</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', background: '#fff', borderRadius: 6, border: `1px solid ${sc.borderSoft}` }}>
                <Icons.search size={12} style={{ color: sc.textDim }}/>
                <span style={{ fontSize: 12, color: sc.textDim }}>Search categories &amp; products</span>
              </div>
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: '0 8px 12px' }}>
              {tree.map((cat) => (
                <div key={cat.id}>
                  <CatRow {...cat} indent={0}/>
                  {cat.children && cat.children.map(ch => <CatRow key={ch.id} {...ch} indent={1}/>)}
                </div>
              ))}
            </div>
            <div style={{ padding: '12px 18px', borderTop: `1px solid ${sc.borderSoft}`, fontSize: 11, color: sc.textMute, fontFamily: sc.mono, lineHeight: 1.45 }}>
              Saved presets · 3<br/>
              <button style={{ all: 'unset', cursor: 'pointer', color: sc.accent, marginTop: 4 }}>Save current as preset &rarr;</button>
            </div>
          </div>

          {/* CENTER — product list with filter chips */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '12px 20px', borderBottom: `1px solid ${sc.borderSoft}`, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginRight: 4 }}>Filters</div>
              {[
                { l: 'Category: Hands + Body', active: true },
                { l: 'In stock', active: true },
                { l: 'Launched ≥ 2024', active: false },
                { l: 'Price ≤ €30', active: false },
                { l: 'Has hero image', active: true },
              ].map(c => (
                <span key={c.l} style={{
                  fontSize: 11, padding: '4px 9px', borderRadius: 999,
                  background: c.active ? sc.accentSoft : '#fff',
                  color: c.active ? sc.accent : sc.textMute,
                  border: `1px solid ${c.active ? sc.accent : sc.border}`,
                  fontFamily: sc.mono, display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                  {c.active && <Icons.check size={9} sw={2.5}/>}
                  {c.l}
                </span>
              ))}
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, fontFamily: sc.mono, color: sc.accent, padding: '4px 8px' }}>
                <Icons.plus size={10} style={{ marginRight: 3 }}/> Add filter
              </button>
            </div>
            <div style={{ flex: 1, overflow: 'auto' }}>
              {/* Hands group — fully selected */}
              <ProductGroup label="Hands" status="all" count="6 of 6" hue={110}/>
              <ProductGroup label="Body" status="some" count="3 of 14" hue={60}/>
              <ProductGroup label="Hair" status="none" count="0 of 12 · filtered out" hue={160} collapsed/>
            </div>
          </div>

          {/* RIGHT — Composition summary */}
          <div style={{ width: 320, borderLeft: `1px solid ${sc.borderSoft}`, background: '#fafaf6', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px 12px' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>In this catalog</div>
              <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em', marginTop: 4 }}>9 products</div>
              <div style={{ fontSize: 12, color: sc.textMute, marginTop: 2 }}>of 312 in your database</div>
              <div style={{ marginTop: 12, height: 6, background: sc.panelMute, borderRadius: 999, overflow: 'hidden', position: 'relative' }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '3%', background: sc.accent }}/>
              </div>
            </div>
            <div style={{ padding: '0 20px 14px' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Breakdown</div>
              {[
                { l: 'Hands',     n: 6, total: 6,  hue: 110 },
                { l: 'Body',      n: 3, total: 14, hue: 60 },
                { l: 'Hair',      n: 0, total: 12, hue: 160 },
                { l: 'Fragrance', n: 0, total: 9,  hue: 200 },
              ].map(r => (
                <div key={r.l} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0' }}>
                  <span style={{ width: 6, height: 6, borderRadius: 999, background: r.n > 0 ? `oklch(0.58 0.06 ${r.hue})` : sc.borderSoft }}/>
                  <span style={{ fontSize: 12, flex: 1, color: r.n > 0 ? sc.text : sc.textDim }}>{r.l}</span>
                  <span style={{ fontSize: 11, fontFamily: sc.mono, color: r.n > 0 ? sc.text : sc.textDim }}>{r.n}<span style={{ color: sc.textDim }}>/{r.total}</span></span>
                </div>
              ))}
            </div>
            <div style={{ padding: '14px 20px', borderTop: `1px solid ${sc.borderSoft}`, background: '#fff' }}>
              <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Affects</div>
              <div style={{ fontSize: 11.5, color: sc.textMute, lineHeight: 1.55 }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}><Icons.pages size={11} style={{ color: sc.textDim, marginTop: 2 }}/><span>Product spreads &middot; <span style={{ color: sc.text }}>2 of 4 spreads will render</span></span></div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}><Icons.layers size={11} style={{ color: sc.textDim, marginTop: 2 }}/><span>Category intros &middot; <span style={{ color: sc.text }}>Hair + Fragrance hidden</span></span></div>
                <div style={{ display: 'flex', gap: 6 }}><Icons.list size={11} style={{ color: sc.textDim, marginTop: 2 }}/><span>Index &middot; <span style={{ color: sc.text }}>auto-rebuilt</span></span></div>
              </div>
            </div>
            <div style={{ flex: 1 }}/>
            <div style={{ padding: '14px 20px', borderTop: `1px solid ${sc.borderSoft}`, display: 'flex', gap: 8 }}>
              <Btn kind="ghost" style={{ flex: 1 }}>Cancel</Btn>
              <Btn kind="primary" style={{ flex: 1 }}>Apply</Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Category-tree row
const CatRow = ({ label, count, total, on, indent }) => {
  const Box = () => {
    if (on === 'all')  return <div style={{ width: 14, height: 14, background: sc.accent, borderRadius: 3, display: 'grid', placeItems: 'center', color: '#fff' }}><Icons.check size={9} sw={2.8}/></div>;
    if (on === 'some') return <div style={{ width: 14, height: 14, background: sc.accent, borderRadius: 3, display: 'grid', placeItems: 'center' }}><div style={{ width: 6, height: 1.5, background: '#fff' }}/></div>;
    return <div style={{ width: 14, height: 14, border: `1.5px solid ${sc.border}`, borderRadius: 3, background: '#fff' }}/>;
  };
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
      paddingLeft: 8 + indent * 18, cursor: 'pointer', borderRadius: 5,
      background: indent === 0 && on === 'all' ? '#fff' : 'transparent',
    }}>
      <Box/>
      <span style={{ fontSize: 12.5, fontWeight: indent === 0 ? 500 : 400, color: count > 0 ? sc.text : sc.textDim, flex: 1 }}>{label}</span>
      <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: count > 0 ? sc.text : sc.textDim }}>
        {count}<span style={{ color: sc.textDim }}>/{total}</span>
      </span>
    </div>
  );
};

// Product group with thumbnail strip
const ProductGroup = ({ label, count, status, hue, collapsed }) => {
  const items = [1, 2, 3, 4, 5, 6];
  return (
    <div style={{ borderBottom: `1px solid ${sc.borderSoft}` }}>
      <div style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 10, background: '#fafaf6' }}>
        <Icons.chev_down size={11} style={{ color: sc.textDim, transform: collapsed ? 'rotate(-90deg)' : 'none' }}/>
        <span style={{ fontSize: 12, fontWeight: 500, color: collapsed ? sc.textDim : sc.text }}>{label}</span>
        <span style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute }}>· {count}</span>
        <span style={{ flex: 1 }}/>
        {status === 'some' && (
          <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, fontFamily: sc.mono, color: sc.accent }}>Select all</button>
        )}
      </div>
      {!collapsed && (
        <div style={{ padding: '12px 20px 14px', display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>
          {items.map((i) => {
            const on = status === 'all' || (status === 'some' && i <= 3);
            return (
              <div key={i} style={{ position: 'relative' }}>
                <div style={{
                  width: '100%', aspectRatio: '1 / 1.1', background: `oklch(0.9 0.02 ${hue})`,
                  backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
                  borderRadius: 3, position: 'relative', overflow: 'hidden',
                  border: `1.5px solid ${on ? sc.accent : 'transparent'}`,
                  opacity: on ? 1 : 0.55,
                }}>
                  <div style={{ position: 'absolute', inset: '22% 25%', background: `oklch(0.65 0.05 ${hue})` }}/>
                </div>
                <div style={{
                  position: 'absolute', top: 5, left: 5,
                  width: 16, height: 16, borderRadius: 3,
                  background: on ? sc.accent : 'rgba(255,255,255,0.92)',
                  border: on ? 'none' : `1px solid ${sc.border}`,
                  display: 'grid', placeItems: 'center', color: '#fff',
                }}>{on && <Icons.check size={10} sw={2.8}/>}</div>
                <div style={{ fontSize: 10.5, color: on ? sc.text : sc.textDim, fontFamily: sc.mono, marginTop: 5 }}>16607{i}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

Object.assign(window, { ScrCompMentalModel, ScrCompProductSelection });
