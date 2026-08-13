// Composition system — part C (artboards 6-7)

// ═════════════════════════════════════════════════════════════
// ARTBOARD 6 · Per-product override (contextual popover on preview)
// ═════════════════════════════════════════════════════════════
const ScrCompOverride = () => {
  // 6 products on a spread, the 3rd one is selected and shown overridden
  const products = [
    { name: 'Bergamot & Sage', sku: '166070', hue: 110 },
    { name: 'Wild Juniper',    sku: '166080', hue: 130 },
    { name: 'Cedar Mist',      sku: '166090', hue: 90,  selected: true },
    { name: 'Oyster Fresh',    sku: '166059', hue: 200 },
    { name: 'Green Pepper',    sku: '166058', hue: 140 },
    { name: 'Salt Bloom',      sku: '166101', hue: 220 },
  ];

  return (
    <div style={{ width: '100%', height: '100%', background: '#1a1a18', fontFamily: sc.font, display: 'flex', overflow: 'hidden' }}>
      {/* Left rail */}
      <div style={{ width: 52, background: '#0f0f0e', borderRight: '1px solid #25251f', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 0' }}>
        <Logo size={24}/>
        {[<Icons.pages size={16}/>, <Icons.grid size={16}/>, <Icons.layout size={16}/>, <Icons.image size={16}/>].map((ic, i) => (
          <button key={i} style={{ all: 'unset', width: 32, height: 32, borderRadius: 7, color: i === 0 ? '#d8f24a' : '#7a786e', display: 'grid', placeItems: 'center', background: i === 0 ? 'rgba(216,242,74,0.1)' : 'transparent' }}>{ic}</button>
        ))}
      </div>

      {/* Pages list */}
      <div style={{ width: 240, background: '#16161410', borderRight: '1px solid #25251f', padding: '14px 12px', overflow: 'auto' }}>
        <div style={{ fontSize: 10, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10, paddingLeft: 4 }}>Pages</div>
        {[
          { n: 1, t: 'Cover' },
          { n: 2, t: 'Spring \u201926 hero' },
          { n: 3, t: 'Hands intro' },
          { n: 4, t: 'Hands · spread 1', active: true },
          { n: 5, t: 'Hands · spread 2' },
          { n: 6, t: 'Body intro' },
        ].map((p) => (
          <div key={p.n} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px',
            background: p.active ? 'rgba(216,242,74,0.07)' : 'transparent',
            borderRadius: 5, marginBottom: 2,
          }}>
            <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: p.active ? '#d8f24a' : '#5a5852', width: 18 }}>{p.n.toString().padStart(2, '0')}</span>
            <div style={{ width: 18, height: 24, background: p.active ? '#EDE2D2' : '#2a2a26', borderRadius: 1 }}/>
            <span style={{ fontSize: 11.5, color: p.active ? '#f0eee9' : '#a8a59c', flex: 1 }}>{p.t}</span>
          </div>
        ))}
      </div>

      {/* Canvas */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', padding: 24 }}>
        {/* Spread */}
        <div style={{ display: 'flex', gap: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
          {[0, 1].map((page) => (
            <div key={page} style={{
              width: 320, aspectRatio: '210 / 297', background: '#EDE2D2',
              padding: '24px 22px', boxSizing: 'border-box',
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: sc.mono, fontSize: 8, color: '#a8946b', letterSpacing: '0.1em' }}>
                <span>COJA · HANDS</span>
                <span>— 0{page + 4} —</span>
              </div>
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {products.slice(page * 3, page * 3 + 3).map((p, i) => {
                  const isSel = p.selected;
                  return (
                    <div key={p.sku} style={{
                      display: 'flex', flexDirection: 'column', gap: 6,
                      gridColumn: (page === 0 && i === 0) ? 'span 2' : 'span 1',  // first product is featured 2×1
                      position: 'relative',
                      outline: isSel ? `2px solid #d8f24a` : 'none',
                      outlineOffset: 4,
                    }}>
                      <div style={{
                        flex: 1, aspectRatio: (page === 0 && i === 0) ? '2 / 1' : 'auto',
                        background: `oklch(0.88 0.03 ${p.hue})`,
                        position: 'relative', overflow: 'hidden',
                      }}>
                        <div style={{ position: 'absolute', inset: '22% 28%', background: `oklch(0.6 0.06 ${p.hue})` }}/>
                      </div>
                      <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: (page === 0 && i === 0) ? 14 : 11, color: '#B66D4A' }}>{p.name}</div>
                      <div style={{ fontFamily: sc.mono, fontSize: 7, color: '#8a7a5a', letterSpacing: '0.04em' }}>250ML · {p.sku}</div>
                      {(page === 0 && i === 0) && (
                        <div style={{ position: 'absolute', top: -7, left: -7, fontSize: 8, fontFamily: sc.mono, padding: '2px 5px', background: sc.accent, color: '#fff', borderRadius: 3, letterSpacing: '0.05em' }}>RULE · 2×1</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Override popover — attached to Cedar Mist (right page, top-left) */}
        <div style={{
          position: 'absolute', top: 50, right: 60, width: 320,
          background: '#222220', borderRadius: 10, border: '1px solid #3a3a36',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid #2e2e2a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icons.settings size={13} style={{ color: '#d8f24a' }}/>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f0eee9' }}>Override · Cedar Mist</div>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', color: '#7a786e' }}><Icons.close size={11}/></button>
            </div>
            <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: '#7a786e', marginTop: 4 }}>166090 · Hands &middot; default M · standard</div>
          </div>

          <OverrideRow label="Size">
            <Segment options={['S', 'M', 'L', 'XL', 'Spread']} value="L" hint="Default M"/>
          </OverrideRow>

          <OverrideRow label="Depth">
            <Segment options={['Image', 'Image + title', 'Standard', 'Full spec', 'Editorial']} value="Full spec" hint="Default Standard" compact/>
          </OverrideRow>

          <OverrideRow label="Layout">
            <Segment options={['Default', 'Hero', 'Spec sheet', 'Editorial']} value="Default"/>
          </OverrideRow>

          <div style={{ padding: '10px 14px', borderTop: '1px solid #2e2e2a' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Notes</span>
              <span style={{ fontSize: 10, fontFamily: sc.mono, color: '#d8f24a' }}>2 changes from default</span>
            </div>
            <div style={{ fontSize: 11, color: '#a8a59c', lineHeight: 1.45 }}>
              This override sticks to <span style={{ color: '#f0eee9' }}>this catalog only</span>. Cedar Mist in next catalog reverts to template defaults.
            </div>
          </div>

          <div style={{ padding: '10px 14px', borderTop: '1px solid #2e2e2a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: '#7a786e' }}>Reset to default</button>
            <span style={{ flex: 1 }}/>
            <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: '#d8f24a' }}>Apply to all overrides &rarr;</button>
          </div>
        </div>

        {/* Annotation strip */}
        <div style={{
          position: 'absolute', bottom: 20, left: 24, right: 24,
          padding: '12px 16px', background: 'rgba(255,255,255,0.04)',
          borderRadius: 8, border: '1px solid #25251f',
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <Icons.sparkle size={16} style={{ color: '#d8f24a' }}/>
          <div style={{ fontSize: 12, color: '#a8a59c', lineHeight: 1.5, flex: 1 }}>
            <span style={{ color: '#f0eee9', fontWeight: 500 }}>The template proposes a rhythm; you can break it.</span> Click any product to override size, depth, or layout &mdash; without leaving the rhythm engine for the others.
          </div>
        </div>
      </div>
    </div>
  );
};

const OverrideRow = ({ label, children }) => (
  <div style={{ padding: '12px 14px', borderTop: '1px solid #2e2e2a' }}>
    <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: '#7a786e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{label}</div>
    {children}
  </div>
);

const Segment = ({ options, value, hint, compact }) => (
  <>
    <div style={{ display: 'flex', gap: 4, background: '#1a1a18', borderRadius: 6, padding: 3 }}>
      {options.map((o) => (
        <button key={o} style={{
          all: 'unset', cursor: 'pointer', flex: 1, padding: compact ? '5px 4px' : '5px 0',
          textAlign: 'center', fontSize: compact ? 10.5 : 11, fontFamily: sc.mono,
          color: o === value ? '#1a1a18' : '#a8a59c',
          background: o === value ? '#d8f24a' : 'transparent',
          borderRadius: 4,
        }}>{o}</button>
      ))}
    </div>
    {hint && <div style={{ fontSize: 10, color: '#5a5852', fontFamily: sc.mono, marginTop: 5 }}>{hint}</div>}
  </>
);

// ═════════════════════════════════════════════════════════════
// ARTBOARD 7 · Density spectrum
// Same 10 products, 4 levels of depth — visualizes catalog flexibility
// ═════════════════════════════════════════════════════════════
const ScrCompDensity = () => {
  const variants = [
    {
      id: 'list', label: 'Image grid', sub: 'Just product visuals',
      pages: '2 pages', desc: 'Shop-style. Title underneath the image. Suitable for retailers, wholesalers who already know the SKUs.',
      perRow: 4, perPage: 12,
    },
    {
      id: 'std', label: 'Image + title', sub: 'Add scent + size',
      pages: '3 pages', desc: 'Light catalog. Image, name, one line of meta. The most common default.',
      perRow: 3, perPage: 6, withMeta: true,
    },
    {
      id: 'full', label: 'Full spec', sub: 'Description, ingredients',
      pages: '5 pages', desc: 'Detailed catalog. Two products per page with description, ingredients, origin. Used for premium and B2B handouts.',
      perRow: 2, perPage: 2, withMeta: true, withCopy: true,
    },
    {
      id: 'edit', label: 'Editorial', sub: 'One per spread + story',
      pages: '12 pages', desc: 'Brand-led catalog. One product per spread with lifestyle photography and a paragraph of story. Lookbook territory.',
      perRow: 1, perPage: 1, withMeta: true, withCopy: true, withHero: true,
    },
  ];

  return (
    <div style={{ width: '100%', height: '100%', background: '#f7f3e8', fontFamily: sc.font, padding: '28px 36px', boxSizing: 'border-box', overflow: 'auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.1em', padding: '3px 8px', background: '#fff', border: `1px solid ${sc.border}`, borderRadius: 4 }}>Depth spectrum</div>
        <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.015em' }}>Same 10 products, four catalogs</div>
        <span style={{ flex: 1 }}/>
        <div style={{ fontSize: 12, color: sc.textMute, maxWidth: 380, lineHeight: 1.45 }}>
          One product database. The depth slider decides how much of it appears in each catalog &mdash; from skimmable list to editorial story.
        </div>
      </div>

      {/* Spectrum slider header */}
      <div style={{
        background: '#fff', borderRadius: 10, border: `1px solid ${sc.border}`,
        padding: '14px 18px', marginBottom: 18,
        display: 'flex', alignItems: 'center', gap: 18,
      }}>
        <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Depth</div>
        <div style={{ flex: 1, position: 'relative', height: 22 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 2, background: sc.borderSoft, borderRadius: 999 }}/>
          {variants.map((v, i) => {
            const left = (i / (variants.length - 1)) * 100;
            return (
              <div key={v.id} style={{ position: 'absolute', left: `${left}%`, top: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{ width: 12, height: 12, borderRadius: 999, background: sc.text, border: '3px solid #fff', boxShadow: `0 0 0 1px ${sc.text}` }}/>
                <div style={{ fontSize: 9.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{v.label.split(' ')[0]}</div>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: 11.5, color: sc.textMute, fontFamily: sc.mono }}>Same content · same template (Atelier) · only depth changes</div>
      </div>

      {/* 4 mini catalogs side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {variants.map((v) => (
          <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, letterSpacing: '-0.01em' }}>{v.label}</div>
              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textDim, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{v.pages}</div>
            </div>
            <div style={{ fontSize: 11, color: sc.textMute, lineHeight: 1.45, minHeight: 44 }}>{v.desc}</div>
            <MiniCatalog variant={v}/>
            <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono, display: 'flex', justifyContent: 'space-between' }}>
              <span>{v.perRow} per row · {v.perPage} per spread</span>
              <span style={{ color: sc.accent }}>Live preview</span>
            </div>
          </div>
        ))}
      </div>

      {/* Footnote */}
      <div style={{
        marginTop: 24, padding: '14px 16px', background: '#fff', borderRadius: 9,
        border: `1px dashed ${sc.border}`, display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
        <Icons.sparkle size={16} style={{ color: sc.accent, marginTop: 2 }}/>
        <div style={{ fontSize: 12, color: sc.textMute, lineHeight: 1.5, flex: 1 }}>
          <span style={{ color: sc.text, fontWeight: 500 }}>Depth is a global setting per catalog</span> &mdash; but the rhythm engine can locally upgrade a few hero products, and per-product overrides handle the last 5%. Mix and match.
        </div>
      </div>
    </div>
  );
};

const MiniCatalog = ({ variant: v }) => {
  const products = [
    { name: 'Bergamot & Sage', hue: 110, meta: 'BERGAMOT' },
    { name: 'Wild Juniper',    hue: 130, meta: 'JUNIPER' },
    { name: 'Cedar Mist',      hue: 90,  meta: 'CEDAR' },
    { name: 'Oyster Fresh',    hue: 200, meta: 'OYSTER' },
    { name: 'Green Pepper',    hue: 140, meta: 'PEPPER' },
    { name: 'Salt Bloom',      hue: 220, meta: 'SALT' },
    { name: 'Smoke & Ember',   hue: 30,  meta: 'EMBER' },
    { name: 'Linen Quiet',     hue: 60,  meta: 'LINEN' },
    { name: 'Iron Wood',       hue: 50,  meta: 'WOOD' },
    { name: 'Field Mint',      hue: 150, meta: 'MINT' },
  ];

  const Hands = ({ list }) => (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${v.perRow}, 1fr)`,
      gap: 4, flex: 1,
    }}>
      {list.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
          <div style={{
            flex: 1, background: `oklch(0.88 0.03 ${p.hue})`,
            position: 'relative', overflow: 'hidden', minHeight: 16,
          }}>
            <div style={{ position: 'absolute', inset: '22% 28%', background: `oklch(0.6 0.06 ${p.hue})` }}/>
          </div>
          {v.id !== 'list' ? null : (
            <div style={{ fontFamily: sc.mono, fontSize: 4, color: '#3a2a18', letterSpacing: '0.02em', marginTop: 1, textAlign: 'center' }}>{p.name.toUpperCase()}</div>
          )}
        </div>
      ))}
    </div>
  );

  const Cards = ({ list }) => (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${v.perRow}, 1fr)`,
      gap: 8, flex: 1,
    }}>
      {list.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{
            aspectRatio: '1 / 1', background: `oklch(0.88 0.03 ${p.hue})`,
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ position: 'absolute', inset: '22% 28%', background: `oklch(0.6 0.06 ${p.hue})` }}/>
          </div>
          <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: 6.5, color: '#B66D4A', lineHeight: 1.1 }}>{p.name}</div>
          {v.withMeta && (
            <div style={{ fontFamily: sc.mono, fontSize: 4.5, color: '#8a7a5a', letterSpacing: '0.04em' }}>250ML · {p.meta}</div>
          )}
        </div>
      ))}
    </div>
  );

  const FullSpec = ({ list }) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 1 }}>
      {list.map((p, i) => (
        <div key={i} style={{ display: 'flex', gap: 5 }}>
          <div style={{
            width: 32, aspectRatio: '1 / 1.2', background: `oklch(0.88 0.03 ${p.hue})`,
            position: 'relative', overflow: 'hidden', flexShrink: 0,
          }}>
            <div style={{ position: 'absolute', inset: '22% 26%', background: `oklch(0.6 0.06 ${p.hue})` }}/>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: 7, color: '#B66D4A', lineHeight: 1.1 }}>{p.name}</div>
            <div style={{ fontFamily: sc.mono, fontSize: 4, color: '#8a7a5a', letterSpacing: '0.04em' }}>250ML · {p.meta}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0.5, marginTop: 1 }}>
              {[0,1,2,3].map((j) => (
                <div key={j} style={{ height: 0.7, background: '#c4b89e', width: `${[90, 85, 92, 60][j]}%` }}/>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const Editorial = ({ list }) => {
    const p = list[0];
    if (!p) return <div style={{ flex: 1, background: '#ece6d8' }}/>;
    return (
      <div style={{ display: 'flex', flex: 1, gap: 8 }}>
        <div style={{
          flex: 1, background: `oklch(0.88 0.03 ${p.hue})`,
          position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', inset: '15% 22%', background: `oklch(0.55 0.07 ${p.hue})` }}/>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center' }}>
          <div style={{ fontFamily: sc.mono, fontSize: 4, color: '#a8946b', letterSpacing: '0.1em' }}>Nº 03</div>
          <div style={{ fontFamily: '"PT Serif", serif', fontStyle: 'italic', fontSize: 11, color: '#B66D4A', lineHeight: 1, letterSpacing: '-0.01em' }}>{p.name}</div>
          <div style={{ width: 12, height: 0.5, background: '#a8946b' }}/>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0.8, marginTop: 1 }}>
            {[95, 88, 92, 80, 70, 84].map((w, j) => (
              <div key={j} style={{ height: 0.6, background: '#c4b89e', width: `${w}%` }}/>
            ))}
          </div>
        </div>
      </div>
    );
  };

  let Body;
  if (v.id === 'list') Body = Hands;
  else if (v.id === 'std') Body = Cards;
  else if (v.id === 'full') Body = FullSpec;
  else Body = Editorial;

  // For editorial, each spread = 1 product across both pages (image left, text right).
  // For other variants, each spread = perPage products split across 2 pages.
  const isEditorial = v.id === 'edit';
  const slice1 = isEditorial ? products.slice(0, 1) : products.slice(0, v.perPage);
  const slice2 = isEditorial ? products.slice(1, 2) : products.slice(v.perPage, v.perPage * 2);

  if (isEditorial) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[slice1, slice2].map((slice, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 5, background: '#ece6d8', padding: 5 }}>
            <div style={{
              flex: 2, aspectRatio: '420 / 297', background: '#EDE2D2',
              padding: '8px 9px', boxSizing: 'border-box',
              display: 'flex', flexDirection: 'column', gap: 4,
              boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: sc.mono, fontSize: 4, color: '#a8946b', letterSpacing: '0.1em' }}>
                <span>COJA</span>
                <span>— {(idx * 2 + 1).toString().padStart(2, '0')} / {(idx * 2 + 2).toString().padStart(2, '0')} —</span>
              </div>
              <Editorial list={slice}/>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {[slice1, slice2].map((slice, idx) => (
        <div key={idx} style={{ display: 'flex', gap: 5, background: '#ece6d8', padding: 5 }}>
          {[0, 1].map((page) => {
            const half = Math.ceil(v.perPage / 2);
            const pageSlice = slice.slice(page * half, page * half + half);
            return (
              <div key={page} style={{
                flex: 1, aspectRatio: '210 / 297', background: '#EDE2D2',
                padding: '8px 7px', boxSizing: 'border-box',
                display: 'flex', flexDirection: 'column', gap: 4,
                boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: sc.mono, fontSize: 4, color: '#a8946b', letterSpacing: '0.1em' }}>
                  <span>COJA</span>
                  <span>— {(idx * 2 + page + 1).toString().padStart(2, '0')} —</span>
                </div>
                {pageSlice.length > 0 && <Body list={pageSlice}/>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

Object.assign(window, { ScrCompOverride, ScrCompDensity });
