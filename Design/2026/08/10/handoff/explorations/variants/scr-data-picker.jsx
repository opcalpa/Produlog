// Data picker — the app's USP screen. Pick which rows (products) and which
// columns (data fields) appear in the catalog. Split view so users see both
// dimensions of the decision at the same time.

const PRODUCTS = [
  { id: 1, name: 'Bergamot & Sage Hand Wash', cat: 'Hands', scent: 'Bergamot & Sage', size: '250ml', sku: '166070', price: '€18', sel: true, hue: 110 },
  { id: 2, name: 'Wild Juniper Hand Wash',   cat: 'Hands', scent: 'Juniper',           size: '250ml', sku: '166080', price: '€18', sel: true, hue: 130 },
  { id: 3, name: 'Cedar Mist Hand Wash',     cat: 'Hands', scent: 'Cedar',             size: '250ml', sku: '166090', price: '€18', sel: true, hue: 90 },
  { id: 4, name: 'Oyster Fresh Hand Wash',   cat: 'Hands', scent: 'Oyster',            size: '250ml', sku: '166059', price: '€18', sel: true, hue: 200 },
  { id: 5, name: 'Green Pepper Hand Wash',   cat: 'Hands', scent: 'Green Pepper',      size: '250ml', sku: '166058', price: '€18', sel: true, hue: 140 },
  { id: 6, name: 'Salt Bloom Hand Wash',     cat: 'Hands', scent: 'Salt',              size: '250ml', sku: '166101', price: '€18', sel: true, hue: 220 },
  { id: 7, name: 'Restorative Hair Mask',    cat: 'Hair',  scent: 'Unscented',         size: '150ml', sku: '210045', price: '€42', sel: false, hue: 30 },
  { id: 8, name: 'Scalp Detox Shampoo',      cat: 'Hair',  scent: 'Eucalyptus',        size: '300ml', sku: '210046', price: '€32', sel: false, hue: 160 },
  { id: 9, name: 'Daily Body Lotion',        cat: 'Body',  scent: 'Vanilla & Oat',     size: '500ml', sku: '180012', price: '€28', sel: false, hue: 60 },
];

const COLUMNS = [
  { id: 'image', label: 'Image', sample: '○', selected: true, locked: true, type: 'media' },
  { id: 'name', label: 'Name', sample: 'Bergamot & Sage', selected: true, type: 'text' },
  { id: 'size', label: 'Size', sample: '250ml', selected: true, type: 'text' },
  { id: 'scent', label: 'Scent', sample: 'Bergamot & Sage', selected: true, type: 'text' },
  { id: 'cat', label: 'Category', sample: 'Hands', selected: true, type: 'text' },
  { id: 'sku', label: 'SKU', sample: '166070', selected: true, type: 'text' },
  { id: 'price', label: 'Price (EUR)', sample: '€18.00', selected: false, type: 'number' },
  { id: 'price_usd', label: 'Price (USD)', sample: '$19.50', selected: false, type: 'number' },
  { id: 'descr', label: 'Description', sample: 'A foaming, plant-based…', selected: false, type: 'text' },
  { id: 'ingredients', label: 'Ingredients', sample: 'Aqua, Glycerin…', selected: false, type: 'text' },
  { id: 'origin', label: 'Origin', sample: 'Made in Sweden', selected: false, type: 'text' },
  { id: 'rating', label: 'Rating', sample: '4.8 ★', selected: false, type: 'number' },
];

const Swatch = ({ hue }) => (
  <div style={{
    width: 32, height: 32, borderRadius: 4, flexShrink: 0,
    background: `oklch(0.92 0.014 ${hue})`,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 8px)',
    position: 'relative', overflow: 'hidden',
  }}>
    <div style={{ position: 'absolute', inset: '28% 28%', background: `oklch(0.78 0.022 ${hue})` }}/>
  </div>
);

const ScrDataPicker = () => {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>

      <div style={{
        position: 'absolute', inset: '30px 50px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <PanelHead
          title="Pick products & data"
          subtitle="What rows (products) and columns (fields) should appear in your catalog. Choose freely — changes apply when you click Apply."
          onClose={() => {}}/>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — products (rows) */}
          <div style={{ flex: 1.4, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${sc.borderSoft}`, overflow: 'hidden' }}>
            {/* Search + filters */}
            <div style={{ padding: '14px 20px', borderBottom: `1px solid ${sc.borderSoft}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div style={{
                  flex: 1, display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 12px', background: sc.panelMute, borderRadius: 7,
                }}>
                  <Icons.search size={13} style={{ color: sc.textMute }}/>
                  <span style={{ fontSize: 12.5, color: sc.text, flex: 1 }}>hand</span>
                  <span style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono }}>6 matches</span>
                </div>
                <button style={{ all: 'unset', cursor: 'pointer', padding: '8px 12px', borderRadius: 7, background: sc.panelMute, fontSize: 12, color: sc.text, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Icons.filter size={13}/> Filters <span style={{ fontSize: 9.5, padding: '1px 5px', background: sc.accent, color: '#fff', borderRadius: 999 }}>2</span>
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { l: 'Category: Hands', active: true },
                  { l: 'Size: 250ml', active: true },
                  { l: 'In stock', active: false },
                  { l: 'New in 2026', active: false },
                ].map(c => (
                  <span key={c.l} style={{
                    fontSize: 11, padding: '4px 9px', borderRadius: 999,
                    background: c.active ? sc.accentSoft : '#fff',
                    color: c.active ? sc.accent : sc.textMute,
                    border: `1px solid ${c.active ? sc.accentSoft : sc.border}`,
                    fontFamily: sc.mono, display: 'inline-flex', alignItems: 'center', gap: 4,
                  }}>
                    {c.active && <Icons.check size={9} sw={2.5}/>}
                    {c.l}
                  </span>
                ))}
              </div>
            </div>

            {/* Selection meta */}
            <div style={{
              padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 12,
              borderBottom: `1px solid ${sc.borderSoft}`, background: '#fafaf8',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  width: 16, height: 16, borderRadius: 3,
                  background: sc.accent, display: 'grid', placeItems: 'center', color: '#fff',
                }}><Icons.check size={10} sw={2.8}/></div>
                <span style={{ fontSize: 12.5, fontWeight: 500 }}>6 of 6 selected</span>
                <span style={{ fontSize: 11, color: sc.textMute }}>· 47 in catalog · 312 in database</span>
              </div>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.textMute }}>Clear</button>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.accent, fontFamily: sc.mono }}>Select all in view</button>
            </div>

            {/* Product list */}
            <div style={{ flex: 1, overflow: 'auto' }}>
              {/* Section header: Hands */}
              <div style={{
                padding: '8px 20px', background: '#fafaf8',
                fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute,
                textTransform: 'uppercase', letterSpacing: '0.08em',
                display: 'flex', alignItems: 'center', gap: 8,
                position: 'sticky', top: 0,
              }}>
                <Icons.chev_down size={11}/> Hands · 6 products
              </div>
              {PRODUCTS.filter(p => p.cat === 'Hands').map((p) => (
                <div key={p.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 20px', borderBottom: `1px solid ${sc.borderSoft}`,
                  background: p.sel ? sc.accentSoft + '40' : '#fff', cursor: 'pointer',
                }}>
                  <div style={{
                    width: 16, height: 16, borderRadius: 3,
                    border: `1.5px solid ${p.sel ? sc.accent : sc.borderSoft}`,
                    background: p.sel ? sc.accent : '#fff',
                    display: 'grid', placeItems: 'center', color: '#fff', flexShrink: 0,
                  }}>{p.sel && <Icons.check size={10} sw={2.8}/>}</div>
                  <Swatch hue={p.hue}/>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 2 }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono, display: 'flex', gap: 8 }}>
                      <span>{p.size}</span>
                      <span style={{ color: sc.textDim }}>·</span>
                      <span>{p.scent}</span>
                      <span style={{ color: sc.textDim }}>·</span>
                      <span>{p.sku}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, fontFamily: sc.mono, color: sc.text }}>{p.price}</div>
                </div>
              ))}
              <div style={{
                padding: '8px 20px', background: '#fafaf8',
                fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute,
                textTransform: 'uppercase', letterSpacing: '0.08em',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <Icons.chev_right size={11}/> Hair · 2 products (hidden by filter)
              </div>
              <div style={{
                padding: '8px 20px', background: '#fafaf8',
                fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute,
                textTransform: 'uppercase', letterSpacing: '0.08em',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <Icons.chev_right size={11}/> Body · 1 product (hidden by filter)
              </div>
            </div>
          </div>

          {/* RIGHT — columns (fields) */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#fafaf8' }}>
            <div style={{ padding: '14px 20px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 2 }}>Columns shown · 6 of 12</div>
              <div style={{ fontSize: 11.5, color: sc.textMute }}>Drag to reorder. The order here matches the card layout.</div>
            </div>

            {/* Selected columns — top section */}
            <div style={{ flex: 1, overflow: 'auto', padding: '14px 14px' }}>
              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8, padding: '0 6px' }}>
                In catalog
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 16 }}>
                {COLUMNS.filter(c => c.selected).map((c, i) => (
                  <div key={c.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 10px', background: '#fff', borderRadius: 7,
                    border: `1px solid ${sc.border}`,
                  }}>
                    <span style={{ color: sc.textDim, fontFamily: sc.mono, fontSize: 11, width: 14 }}>≡</span>
                    <span style={{ fontSize: 11.5, color: sc.textDim, width: 14, fontFamily: sc.mono }}>{i + 1}</span>
                    <span style={{ fontSize: 12.5, fontWeight: 500, flex: 1 }}>{c.label}</span>
                    <span style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, maxWidth: 110, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{c.sample}</span>
                    {c.locked ? (
                      <span style={{ color: sc.textDim, fontSize: 11 }} title="Required"><Icons.check size={10}/></span>
                    ) : (
                      <button style={{ all: 'unset', cursor: 'pointer', color: sc.textDim, padding: 2 }}>
                        <Icons.close size={11}/>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8, padding: '0 6px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Available</span>
                <span style={{ flex: 1 }}/>
                <span style={{ textTransform: 'none', letterSpacing: 0, color: sc.textDim }}>from your database</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {COLUMNS.filter(c => !c.selected).map(c => (
                  <button key={c.id} style={{
                    all: 'unset', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 10px', borderRadius: 7,
                    border: `1px dashed ${sc.border}`,
                    color: sc.textMute,
                  }}>
                    <Icons.plus size={12} style={{ color: sc.textDim }}/>
                    <span style={{ fontSize: 12.5, fontWeight: 500, color: sc.text, flex: 1 }}>{c.label}</span>
                    <span style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, maxWidth: 110, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{c.sample}</span>
                    <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '1px 5px', background: sc.panelMute, borderRadius: 3, color: sc.textDim }}>{c.type}</span>
                  </button>
                ))}
              </div>

              <button style={{
                all: 'unset', cursor: 'pointer', marginTop: 12,
                padding: '8px 12px', borderRadius: 7,
                border: `1px dashed ${sc.border}`, width: '100%', boxSizing: 'border-box',
                display: 'flex', alignItems: 'center', gap: 8, color: sc.accent, fontSize: 12,
              }}>
                <Icons.sparkle size={12}/>
                <span>Add computed column · localized price, conversion, etc.</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 24px', borderTop: `1px solid ${sc.borderSoft}`,
          display: 'flex', alignItems: 'center', gap: 12, background: '#fafaf8',
        }}>
          <div style={{ fontSize: 12, color: sc.textMute, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 8, height: 8, background: sc.okGreen, borderRadius: 999 }}/>
            <span><span style={{ color: sc.text, fontWeight: 500 }}>6 products × 6 columns</span> will appear in your catalog</span>
          </div>
          <span style={{ flex: 1 }}/>
          <Btn kind="quiet">Save as preset</Btn>
          <Btn kind="ghost">Cancel</Btn>
          <Btn kind="primary">Apply selection</Btn>
        </div>
      </div>
    </div>
  );
};

window.ScrDataPicker = ScrDataPicker;
