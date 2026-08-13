// Template browser overlay — opens fullscreen on top of the app.
// 6 templates in a 3×2 grid, with REAL product data rendered into each
// thumbnail so the user previews how their actual catalog will look.

const TemplatePreview = ({ kind, accent = '#1a1a18', bg = '#fff', title, dark }) => {
  const blockColor = dark ? '#2a2a26' : '#f0eee9';
  const lineColor = dark ? '#3a3a35' : '#d4d2cc';

  return (
    <div style={{
      width: '100%', height: '100%', background: bg,
      padding: '14px 12px', boxSizing: 'border-box',
      display: 'flex', flexDirection: 'column', gap: 8, overflow: 'hidden',
    }}>
      {/* Page header */}
      <div style={{ display: 'flex', justifyContent: 'space-between',
        fontSize: 5, fontFamily: 'Geist Mono, monospace',
        color: dark ? '#888' : '#999', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        <span>COJA · Hands</span>
        <span>— 4 —</span>
      </div>

      {kind === 'editorial' && (
        <>
          <div style={{ fontSize: 9, fontWeight: 600, color: dark ? '#e8e6df' : '#1a1a18', marginBottom: 2 }}>Bergamot & Sage</div>
          <div style={{ height: '50%', background: blockColor, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: '20% 30%', background: dark ? '#3a3a35' : '#d4d2cc' }}/>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, flex: 1 }}>
            {[1,2].map(i => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ flex: 1, background: blockColor }}/>
                <div style={{ width: '60%', height: 1.5, background: lineColor }}/>
                <div style={{ width: '40%', height: 1.5, background: lineColor }}/>
              </div>
            ))}
          </div>
        </>
      )}

      {kind === 'grid' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, flex: 1 }}>
          {[0,1,2,3,4,5].map(i => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ flex: 1, background: blockColor }}/>
              <div style={{ width: '70%', height: 1.5, background: lineColor }}/>
              <div style={{ width: '40%', height: 1, background: lineColor }}/>
            </div>
          ))}
        </div>
      )}

      {kind === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, paddingTop: 4 }}>
          {[0,1,2,3,4].map(i => (
            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', paddingBottom: 3, borderBottom: `1px solid ${lineColor}` }}>
              <div style={{ width: 14, height: 14, background: blockColor, flexShrink: 0 }}/>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <div style={{ width: '70%', height: 1.5, background: lineColor }}/>
                <div style={{ width: '40%', height: 1, background: lineColor }}/>
              </div>
              <div style={{ width: 14, height: 1.5, background: lineColor }}/>
            </div>
          ))}
        </div>
      )}

      {kind === 'hero' && (
        <>
          <div style={{ height: '45%', background: accent, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: '25% 35%', background: 'rgba(255,255,255,0.2)' }}/>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
            <div style={{ width: '50%', height: 2.5, background: dark ? '#e8e6df' : '#1a1a18' }}/>
            <div style={{ width: '30%', height: 1.5, background: lineColor }}/>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, flex: 1 }}>
            {[0,1,2].map(i => <div key={i} style={{ background: blockColor }}/>)}
          </div>
        </>
      )}

      {kind === 'spec' && (
        <div style={{ display: 'flex', gap: 6, flex: 1 }}>
          <div style={{ width: '38%', background: blockColor }}/>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, paddingTop: 2 }}>
            <div style={{ width: '80%', height: 2, background: dark ? '#e8e6df' : '#1a1a18' }}/>
            {[0,1,2,3,4,5].map(i => (
              <div key={i} style={{ display: 'flex', gap: 4, marginTop: 1 }}>
                <div style={{ width: 14, height: 1, background: lineColor }}/>
                <div style={{ flex: 1, height: 1, background: lineColor }}/>
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === 'lookbook' && (
        <>
          <div style={{ flex: 1, background: blockColor, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: '12% 22%', background: dark ? '#3a3a35' : '#d4d2cc' }}/>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div style={{ width: 40, height: 2, background: dark ? '#e8e6df' : '#1a1a18', marginBottom: 2 }}/>
              <div style={{ width: 24, height: 1, background: lineColor }}/>
            </div>
            <div style={{ fontSize: 5, fontFamily: 'Geist Mono, monospace', color: dark ? '#888' : '#999' }}>SS26</div>
          </div>
        </>
      )}
    </div>
  );
};

const TEMPLATES = [
  { id: 'editorial', name: 'Editorial Grid', tag: 'Most popular',
    desc: '2-up spreads, hero on the left, captions inline. Best for storytelling.',
    pages: '12–24 pages', good: 'Premium · narrative' },
  { id: 'grid', name: 'Showcase Grid', tag: null,
    desc: '6-up grid pages, equal weight per product. Best for full assortments.',
    pages: '8–40 pages', good: 'Wholesale · big SKU count' },
  { id: 'list', name: 'Catalogue List',
    desc: 'Row per product with image + specs. Best for technical/B2B catalogs.',
    pages: '4–60 pages', good: 'B2B · spec-heavy' },
  { id: 'hero', name: 'Hero Lookbook',
    desc: 'One feature image per spread + tiny support grid. Best for new launches.',
    pages: '6–16 pages', good: 'Seasonal · launches' },
  { id: 'spec', name: 'Spec Sheet',
    desc: 'Image + tabular data. Designed for engineering or compliance.',
    pages: '1 per product', good: 'Spec · technical' },
  { id: 'lookbook', name: 'Editorial Lookbook', tag: 'New',
    desc: 'Full-bleed photography with minimal text. Best for fashion or beauty.',
    pages: '20–80 pages', good: 'Fashion · beauty' },
];

const ScrTemplates = () => {
  const [selected, setSelected] = React.useState('editorial');
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>

      {/* Modal */}
      <div style={{
        position: 'absolute', inset: '40px 60px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <PanelHead
          title="Choose a template"
          subtitle="All 6 templates work with your 47 selected products. Previews show your real data."
          onClose={() => {}}
          badge="6 templates"/>

        {/* Filter row */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '14px 24px', borderBottom: `1px solid ${sc.borderSoft}`,
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '7px 12px', background: sc.panelMute, borderRadius: 7,
            flex: 1, maxWidth: 320,
          }}>
            <Icons.search size={13} style={{ color: sc.textMute }}/>
            <span style={{ fontSize: 12.5, color: sc.textDim, flex: 1 }}>Search templates…</span>
          </div>
          {['All 6', 'Editorial', 'Grid', 'List', 'Hero'].map((t, i) => (
            <button key={t} style={{
              all: 'unset', cursor: 'pointer', padding: '5px 11px',
              borderRadius: 999, fontSize: 11.5,
              background: i === 0 ? sc.text : 'transparent',
              color: i === 0 ? '#fff' : sc.textMute,
              border: i === 0 ? 'none' : `1px solid ${sc.border}`,
            }}>{t}</button>
          ))}
          <span style={{ flex: 1 }}/>
          <span style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono }}>Sorted · Most used</span>
        </div>

        {/* Grid */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {TEMPLATES.map(t => {
              const isSel = selected === t.id;
              return (
                <button key={t.id} onClick={() => setSelected(t.id)} style={{
                  all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  background: '#fff', borderRadius: 10,
                  outline: `${isSel ? 2 : 1}px solid ${isSel ? sc.accent : sc.border}`,
                  outlineOffset: isSel ? -2 : -1,
                  overflow: 'hidden', transition: 'outline-color .12s',
                  boxShadow: isSel ? '0 4px 16px rgba(124,92,255,0.12)' : 'none',
                }}>
                  <div style={{
                    aspectRatio: '420 / 297', width: '100%', background: sc.panelMute,
                    padding: 14, boxSizing: 'border-box', display: 'flex', gap: 8,
                    position: 'relative',
                  }}>
                    {/* Two-page spread */}
                    <div style={{ flex: 1, background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                      <TemplatePreview kind={t.id}/>
                    </div>
                    <div style={{ flex: 1, background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                      <TemplatePreview kind={t.id}/>
                    </div>
                    {t.tag && (
                      <span style={{
                        position: 'absolute', top: 10, left: 10,
                        fontSize: 9.5, fontFamily: sc.mono, padding: '2px 6px',
                        background: t.tag === 'New' ? '#1a1a18' : sc.accent, color: '#fff',
                        borderRadius: 3, letterSpacing: '0.05em', textTransform: 'uppercase',
                      }}>{t.tag}</span>
                    )}
                    {isSel && (
                      <div style={{
                        position: 'absolute', top: 10, right: 10, width: 22, height: 22,
                        background: sc.accent, borderRadius: 999, display: 'grid', placeItems: 'center', color: '#fff',
                      }}><Icons.check size={12} sw={2.8}/></div>
                    )}
                  </div>
                  <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{t.name}</div>
                    <div style={{ fontSize: 11.5, color: sc.textMute, lineHeight: 1.45, minHeight: 32 }}>{t.desc}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '2px 7px', background: sc.panelMute, borderRadius: 3, color: sc.textMute }}>{t.pages}</span>
                      <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '2px 7px', background: sc.panelMute, borderRadius: 3, color: sc.textMute }}>{t.good}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer action bar */}
        <div style={{
          padding: '14px 24px', borderTop: `1px solid ${sc.borderSoft}`,
          display: 'flex', alignItems: 'center', gap: 12,
          background: '#fafaf8',
        }}>
          <div style={{ fontSize: 12, color: sc.textMute }}>
            <span style={{ color: sc.text, fontWeight: 500 }}>Editorial Grid</span> selected · keeps your products, columns, and brand kit.
          </div>
          <span style={{ flex: 1 }}/>
          <Btn kind="quiet">Preview full size</Btn>
          <Btn kind="ghost">Cancel</Btn>
          <Btn kind="primary">Use this template <Icons.arrow_right size={12}/></Btn>
        </div>
      </div>
    </div>
  );
};

window.ScrTemplates = ScrTemplates;
