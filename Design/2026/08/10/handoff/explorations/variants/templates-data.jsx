// Template gallery v2 — 6 templates with full design DNA (palette + type +
// layout). Master-detail flow: grid → click → detail showing big preview +
// all design tokens + "Use this template" CTA.

// ─────────────────────────────────────────────────────────────
// Template definitions — each is a complete tiny design system
// ─────────────────────────────────────────────────────────────
const TEMPLATES_V2 = [
  {
    id: 'editorial',
    name: 'Editorial Grid',
    tagline: 'Spacious narrative · two-up spreads',
    tag: 'Most popular',
    personality: ['Editorial', 'Spacious', 'Calm'],
    layout: { kind: 'grid-2', perRow: 2, density: 'Normal', featured: '1st × 1.5', pageRange: '12–24 pages', best: 'Premium · brand catalogs' },
    palette: [
      { name: 'Paper', hex: '#F4F2EC', role: 'Background' },
      { name: 'Ink',   hex: '#1A1A18', role: 'Primary text' },
      { name: 'Stone', hex: '#A8946B', role: 'Labels · meta' },
    ],
    type: {
      display: { font: 'Geist', weight: 600, label: 'Geist Semibold', sample: 'Bergamot & Sage', size: 22 },
      body:    { font: 'Geist', weight: 400, label: 'Geist Regular', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 13 },
      meta:    { font: 'Geist Mono', weight: 400, label: 'Geist Mono Regular', sample: 'SCENT · BERGAMOT · 250ML', size: 11 },
    },
    bg: '#F4F2EC', card: '#FFFFFF', ink: '#1A1A18', muted: '#A8946B',
  },
  {
    id: 'atelier',
    name: 'Atelier',
    tagline: 'Italian fashion · warm, tactile',
    personality: ['Fashion', 'Warm', 'Tactile'],
    layout: { kind: 'grid-2-airy', perRow: 2, density: 'Airy', featured: 'None', pageRange: '16–32 pages', best: 'Fashion · beauty' },
    palette: [
      { name: 'Cream',      hex: '#EDE2D2', role: 'Background' },
      { name: 'Ink',        hex: '#2A1F18', role: 'Body text' },
      { name: 'Terracotta', hex: '#B66D4A', role: 'Display · accents' },
      { name: 'Sand',       hex: '#D4B594', role: 'Cards · panels' },
    ],
    type: {
      display: { font: 'PT Serif', weight: 700, italic: true, label: 'PT Serif Bold Italic', sample: 'Bergamot & Sage', size: 26 },
      body:    { font: 'Geist',    weight: 400, label: 'Geist Regular', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 12.5 },
      meta:    { font: 'Geist',    weight: 500, label: 'Geist Medium (small caps)', sample: '250ML · BERGAMOT · 166070', size: 10.5, upper: true, tracking: 0.1 },
    },
    bg: '#EDE2D2', card: '#FFFFFF', ink: '#2A1F18', muted: '#B66D4A',
  },
  {
    id: 'mono',
    name: 'Mono Spec',
    tagline: 'Catalog as data · brutalist · table-first',
    personality: ['Technical', 'Dense', 'Brutalist'],
    layout: { kind: 'table', perRow: 1, density: 'Compact', featured: 'None', pageRange: '4–16 pages', best: 'B2B · technical · wholesale' },
    palette: [
      { name: 'Paper',     hex: '#FFFFFF', role: 'Background' },
      { name: 'Ink',       hex: '#000000', role: 'Text · rules · borders' },
      { name: 'Highlight', hex: '#E6FF3D', role: 'Featured rows' },
    ],
    type: {
      display: { font: 'IBM Plex Mono', weight: 700, label: 'Plex Mono Bold', sample: 'BERGAMOT & SAGE', size: 15, upper: true, tracking: 0.02 },
      body:    { font: 'IBM Plex Mono', weight: 400, label: 'Plex Mono Regular', sample: 'A foaming, plant-based hand wash.', size: 11 },
      meta:    { font: 'IBM Plex Mono', weight: 400, label: 'Plex Mono Regular (upper)', sample: '250ML / BERGAMOT / 166070', size: 10, upper: true, tracking: 0.04 },
    },
    bg: '#FFFFFF', card: '#FFFFFF', ink: '#000000', muted: '#000000', borderCol: '#000000',
  },
  {
    id: 'heritage',
    name: 'Heritage Press',
    tagline: 'Old-world catalogue · printed feel · rules',
    personality: ['Classic', 'Printed', 'Warm'],
    layout: { kind: 'grid-3', perRow: 3, density: 'Normal', featured: 'None', pageRange: '24–60 pages', best: 'Wine · heritage brands' },
    palette: [
      { name: 'Cream',    hex: '#F2EAD8', role: 'Background' },
      { name: 'Espresso', hex: '#3A2A18', role: 'Text · ornaments' },
      { name: 'Burgundy', hex: '#7A2A2A', role: 'Display · headings' },
    ],
    type: {
      display: { font: 'Playfair Display', weight: 700, label: 'Playfair Display Bold', sample: 'Bergamot & Sage', size: 20 },
      body:    { font: 'Playfair Display', weight: 400, label: 'Playfair Display Regular', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 12 },
      meta:    { font: 'Geist Mono', weight: 400, label: 'Geist Mono Regular', sample: 'Nº 16 · BERGAMOT · 250ML', size: 10, upper: true, tracking: 0.08 },
    },
    bg: '#F2EAD8', card: '#F2EAD8', ink: '#3A2A18', muted: '#7A2A2A',
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus Block',
    tagline: 'Bold geometric · primary colors',
    tag: 'New',
    personality: ['Modernist', 'Bold', 'Geometric'],
    layout: { kind: 'grid-block', perRow: 3, density: 'Normal', featured: '1st × 2', pageRange: '8–20 pages', best: 'Streetwear · launches' },
    palette: [
      { name: 'Sun',   hex: '#FFD43B', role: 'Featured blocks' },
      { name: 'Ink',   hex: '#0D0D0D', role: 'Text · forms' },
      { name: 'Sky',   hex: '#3760E8', role: 'Categories · accents' },
      { name: 'Coral', hex: '#E03B3B', role: 'Highlights · sale' },
      { name: 'Paper', hex: '#F5F5F0', role: 'Background' },
    ],
    type: {
      display: { font: 'Geist', weight: 800, label: 'Geist Black', sample: 'BERGAMOT & SAGE', size: 22, upper: true, tracking: -0.02 },
      body:    { font: 'Geist', weight: 500, label: 'Geist Medium', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 12 },
      meta:    { font: 'Geist Mono', weight: 600, label: 'Geist Mono Semibold', sample: '01 / 06 · 250ML', size: 10.5, upper: true },
    },
    bg: '#F5F5F0', card: '#FFFFFF', ink: '#0D0D0D', muted: '#3760E8',
  },
  {
    id: 'apothecary',
    name: 'Apothecary',
    tagline: 'Single-product showcase · pharmacy-clean',
    personality: ['Clean', 'Botanical', 'Serif'],
    layout: { kind: 'hero', perRow: 1, density: 'Airy', featured: 'Every product', pageRange: '1 page per product', best: 'Apothecary · skincare' },
    palette: [
      { name: 'Bone',   hex: '#F0E9DC', role: 'Background' },
      { name: 'Forest', hex: '#1F3A2C', role: 'Display · text' },
      { name: 'Sage',   hex: '#8DA084', role: 'Meta · rules · numerals' },
    ],
    type: {
      display: { font: 'Cormorant Garamond', weight: 600, italic: true, label: 'Cormorant Garamond Italic', sample: 'Bergamot & Sage', size: 30 },
      body:    { font: 'Geist',  weight: 300, label: 'Geist Light', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 12 },
      meta:    { font: 'Geist Mono', weight: 400, label: 'Geist Mono Regular', sample: 'Nº 01 · HANDS · 250ML', size: 10, upper: true, tracking: 0.06 },
    },
    bg: '#F0E9DC', card: '#F0E9DC', ink: '#1F3A2C', muted: '#8DA084',
  },
];

// Type renderer with template-specific transforms
const TypeRender = ({ token, scale = 1 }) => {
  if (!token) return null;
  return (
    <span style={{
      fontFamily: `"${token.font}", system-ui`,
      fontWeight: token.weight,
      fontStyle: token.italic ? 'italic' : 'normal',
      fontSize: token.size * scale,
      textTransform: token.upper ? 'uppercase' : 'none',
      letterSpacing: token.tracking != null ? `${token.tracking}em` : 'normal',
      lineHeight: 1.2,
    }}>{token.sample}</span>
  );
};

// Render a product mini per template style
const ProductMini = ({ template, scale = 1, name = 'Bergamot & Sage', sku = '166070', size = '250ml', meta = 'BERGAMOT', hue = 110, featured }) => {
  const t = template;
  const imgBox = (
    <div style={{
      flex: 1, background: '#e6dfd4',
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 8px)',
      position: 'relative', overflow: 'hidden',
      borderRadius: t.id === 'mono' || t.id === 'heritage' || t.id === 'bauhaus' ? 0 : 1,
    }}>
      <div style={{
        position: 'absolute', inset: '20% 28%',
        background: `oklch(0.65 0.06 ${hue})`,
        borderRadius: 0,
      }}/>
    </div>
  );

  if (t.id === 'editorial') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 * scale, height: '100%' }}>
        {imgBox}
        <div style={{
          fontFamily: `"${t.type.display.font}", system-ui`, fontWeight: t.type.display.weight,
          fontSize: 9 * scale, color: t.ink, textTransform: 'uppercase', letterSpacing: '0.03em',
        }}>{name}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 * scale }}>
          {['SCENT  ' + meta, 'SIZE  ' + size, 'SKU  ' + sku].map(l => (
            <div key={l} style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 6 * scale, color: t.muted, letterSpacing: '0.04em' }}>{l}</div>
          ))}
        </div>
      </div>
    );
  }

  if (t.id === 'atelier') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 * scale, height: '100%' }}>
        {imgBox}
        <div style={{
          fontFamily: `"PT Serif", serif`, fontWeight: 700, fontStyle: 'italic',
          fontSize: 12 * scale, color: t.muted, letterSpacing: '-0.01em', marginTop: 2,
        }}>{name}</div>
        <div style={{
          fontFamily: `"Geist", system-ui`, fontSize: 5.5 * scale, color: t.ink, textTransform: 'uppercase',
          letterSpacing: '0.1em', fontWeight: 500,
        }}>{size} · {meta}</div>
      </div>
    );
  }

  if (t.id === 'mono') {
    return (
      <div style={{
        display: 'grid', gridTemplateColumns: '20px 1fr 80px 60px 50px', gap: 4 * scale,
        alignItems: 'center', padding: `${4*scale}px 0`, borderBottom: `1px solid #000`,
        fontFamily: `"IBM Plex Mono", monospace`, fontSize: 6.5 * scale, color: '#000',
        background: featured ? '#E6FF3D' : 'transparent',
      }}>
        <div style={{ width: 14 * scale, height: 14 * scale, background: '#e6dfd4', position: 'relative' }}>
          <div style={{ position: 'absolute', inset: '20% 25%', background: `oklch(0.65 0.06 ${hue})` }}/>
        </div>
        <div style={{ fontWeight: 700, textTransform: 'uppercase' }}>{name}</div>
        <div>{meta}</div>
        <div>{size}</div>
        <div>{sku}</div>
      </div>
    );
  }

  if (t.id === 'heritage') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 * scale, height: '100%', textAlign: 'center', alignItems: 'center' }}>
        {imgBox}
        <div style={{
          fontFamily: `"Playfair Display", serif`, fontWeight: 700,
          fontSize: 9 * scale, color: t.muted, marginTop: 2,
        }}>{name}</div>
        <div style={{ width: '40%', height: 1, background: t.ink, opacity: 0.4 }}/>
        <div style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, color: t.ink, letterSpacing: '0.08em' }}>
          Nº {sku.slice(-2)}
        </div>
      </div>
    );
  }

  if (t.id === 'bauhaus') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: featured ? '#FFD43B' : '#FFFFFF', padding: 4 * scale, gap: 3 * scale, border: `1px solid ${t.ink}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, fontWeight: 600 }}>01/06</span>
          <span style={{ width: 6 * scale, height: 6 * scale, background: featured ? '#E03B3B' : '#3760E8', borderRadius: 999 }}/>
        </div>
        <div style={{ flex: 1, background: '#e6dfd4', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: '20% 25%', background: `oklch(0.55 0.07 ${hue})` }}/>
        </div>
        <div style={{
          fontFamily: `"Geist", system-ui`, fontWeight: 800, fontSize: 7.5 * scale,
          color: t.ink, textTransform: 'uppercase', letterSpacing: '-0.02em',
        }}>{name}</div>
        <div style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, fontWeight: 600 }}>{size}</div>
      </div>
    );
  }

  if (t.id === 'apothecary') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 * scale, height: '100%', alignItems: 'center', textAlign: 'center', padding: `${8*scale}px 0` }}>
        <div style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, color: t.muted, letterSpacing: '0.1em' }}>Nº 01</div>
        <div style={{ flex: 1, width: '70%', background: '#e6dfd4', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: '15% 25%', background: `oklch(0.55 0.05 ${hue})` }}/>
        </div>
        <div style={{
          fontFamily: `"Cormorant Garamond", serif`, fontWeight: 600, fontStyle: 'italic',
          fontSize: 14 * scale, color: t.ink, letterSpacing: '-0.01em',
        }}>{name}</div>
        <div style={{ width: 16, height: 0.5, background: t.muted }}/>
        <div style={{ fontFamily: `"Geist Mono", monospace`, fontSize: 5 * scale, color: t.muted, letterSpacing: '0.08em' }}>
          HANDS · {size.toUpperCase()}
        </div>
      </div>
    );
  }

  return null;
};

// Two-page spread preview at any scale
const SpreadPreview = ({ template, scale = 1 }) => {
  const t = template;
  const products = [
    { name: 'Bergamot & Sage', meta: 'BERGAMOT', sku: '166070', hue: 110 },
    { name: 'Wild Juniper',    meta: 'JUNIPER',  sku: '166080', hue: 130 },
    { name: 'Cedar Mist',      meta: 'CEDAR',    sku: '166090', hue: 90 },
    { name: 'Oyster Fresh',    meta: 'OYSTER',   sku: '166059', hue: 200 },
    { name: 'Green Pepper',    meta: 'PEPPER',   sku: '166058', hue: 140 },
    { name: 'Salt Bloom',      meta: 'SALT',     sku: '166101', hue: 220 },
  ];

  const renderPage = (offset) => {
    let count = 2;
    if (t.layout.kind === 'grid-3' || t.layout.kind === 'grid-block') count = 6;
    if (t.layout.kind === 'table') count = 7;
    if (t.layout.kind === 'hero') count = 1;
    const shown = products.slice(offset, offset + count);

    if (t.layout.kind === 'table') {
      return (
        <div style={{ padding: `${16*scale}px ${14*scale}px`, display: 'flex', flexDirection: 'column', gap: 4 * scale, height: '100%', background: t.bg }}>
          <div style={{ fontFamily: `"IBM Plex Mono", monospace`, fontSize: 7 * scale, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 * scale, borderBottom: `2px solid ${t.ink}`, paddingBottom: 3 * scale, display: 'grid', gridTemplateColumns: '20px 1fr 80px 60px 50px', gap: 4 * scale, color: t.ink }}>
            <span/><span>NAME</span><span>SCENT</span><span>SIZE</span><span>SKU</span>
          </div>
          {shown.map((p, i) => <ProductMini key={i} template={t} scale={scale} {...p} featured={i === 0}/>)}
          <div style={{ flex: 1 }}/>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: `"IBM Plex Mono", monospace`, fontSize: 6 * scale, color: t.ink, textTransform: 'uppercase', marginTop: 4 * scale }}>
            <span>COJA / HANDS</span><span>— {offset === 0 ? '04' : '05'} —</span>
          </div>
        </div>
      );
    }

    if (t.layout.kind === 'hero') {
      const p = shown[0] || products[0];
      return (
        <div style={{ padding: `${20*scale}px ${18*scale}px`, display: 'flex', flexDirection: 'column', height: '100%', background: t.bg, gap: 5 * scale }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, color: t.muted, letterSpacing: '0.1em' }}>
            <span>COJA</span><span>Nº {(offset+1).toString().padStart(2, '0')}</span>
          </div>
          <ProductMini template={t} scale={scale * 1.1} {...p}/>
          <div style={{ fontFamily: `"Geist", system-ui`, fontWeight: 300, fontSize: 7.5 * scale, color: t.ink, textAlign: 'center', lineHeight: 1.5, padding: `0 ${12*scale}px` }}>
            A foaming, plant-based hand wash made with bergamot and sage in small batches.
          </div>
        </div>
      );
    }

    const cols = t.layout.perRow;
    const rows = Math.ceil(count / cols);

    return (
      <div style={{ padding: `${16*scale}px ${14*scale}px`, display: 'flex', flexDirection: 'column', height: '100%', background: t.bg, gap: 6 * scale }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: `"Geist Mono", monospace`, fontSize: 5.5 * scale, color: t.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          <span>{t.name === 'Heritage Press' ? 'COJA · MMXXVI' : 'COJA · HANDS'}</span>
          <span>— {(offset === 0 ? 4 : 5).toString().padStart(2, '0')} —</span>
        </div>
        {t.id === 'heritage' && (
          <div style={{ textAlign: 'center', fontFamily: `"Playfair Display", serif`, fontStyle: 'italic', fontWeight: 400, fontSize: 9 * scale, color: t.muted, paddingTop: 2 * scale, marginBottom: 2 * scale }}>
            Hand Wash Collection
          </div>
        )}
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: t.layout.density === 'Airy' ? 14 * scale : (t.layout.density === 'Compact' ? 6 * scale : 10 * scale),
          flex: 1,
        }}>
          {shown.map((p, i) => (
            <ProductMini key={i} template={t} scale={scale} {...p} featured={t.id === 'bauhaus' && i === 0}/>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', gap: 8 * scale, background: '#eae5d8', padding: 10 * scale, borderRadius: 2, height: '100%', boxSizing: 'border-box' }}>
      <div style={{ flex: 1, background: t.card, boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}>{renderPage(0)}</div>
      <div style={{ flex: 1, background: t.card, boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}>{renderPage(2)}</div>
    </div>
  );
};

window.TEMPLATES_V2 = TEMPLATES_V2;
window.SpreadPreview = SpreadPreview;
window.TypeRender = TypeRender;
