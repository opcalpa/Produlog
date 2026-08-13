// Composition system — shared data + primitives reused across the 7 screens.
// Builds on the existing `sc` tokens from scr-inline-edit.jsx.

// ─────────────────────────────────────────────────────────────
// Library data — what lives in the Database (workspace), reusable across
// every catalog the user ever makes.
// ─────────────────────────────────────────────────────────────

const LIB = {
  brand: [
    { id: 'bs-1', kind: 'Brand story',  title: 'Our story · since 2021',     blurb: 'Three paragraphs · 1 hero image',  used: 3, hue: 110 },
    { id: 'bs-2', kind: 'Brand story',  title: 'How we make it',             blurb: 'Process · 4 images · short copy',  used: 1, hue: 130 },
    { id: 'bs-3', kind: 'Manifesto',    title: 'Plant-based, always',        blurb: 'One-page statement · large type',  used: 2, hue: 90 },
  ],
  campaigns: [
    { id: 'cmp-1', kind: 'Campaign', title: 'Spring \u201926 · Coastal',       blurb: 'Hero · 6 lifestyle shots',        used: 2, season: 'SS26', hue: 200 },
    { id: 'cmp-2', kind: 'Campaign', title: 'Autumn \u201925 · Field',         blurb: 'Hero · 4 lifestyle shots',        used: 4, season: 'AW25', hue: 30 },
    { id: 'cmp-3', kind: 'Campaign', title: 'Holiday \u201925 · Warm',         blurb: 'Hero · 5 lifestyle shots',        used: 1, season: 'AW25', hue: 350 },
  ],
  editorial: [
    { id: 'ed-1', kind: 'Category intro', title: 'Hands collection',          blurb: 'Color block · short copy',         used: 3, hue: 110 },
    { id: 'ed-2', kind: 'Category intro', title: 'Hair collection',           blurb: 'Color block · short copy',         used: 2, hue: 160 },
    { id: 'ed-3', kind: 'Category intro', title: 'Body collection',           blurb: 'Color block · short copy',         used: 2, hue: 60 },
    { id: 'ed-4', kind: 'Letter',         title: 'From the founder',          blurb: 'Two-column letter · signature',    used: 2, hue: 30 },
    { id: 'ed-5', kind: 'TOC preset',     title: 'Index by category',         blurb: 'Auto from products',               used: 5, hue: 200 },
  ],
};

// ─────────────────────────────────────────────────────────────
// Catalog composition — what's in *this* catalog ("COJA Spring '26")
// ─────────────────────────────────────────────────────────────

const COMP = {
  pages: [
    { id: 'p-cover',   type: 'Cover',          source: 'Brand · COJA',          locked: true },
    { id: 'p-letter',  type: 'Letter',         source: 'Editorial · From the founder' },
    { id: 'p-hero',    type: 'Campaign hero',  source: 'Campaigns · Spring \u201926 · Coastal' },
    { id: 'p-cat-h',   type: 'Category intro', source: 'Editorial · Hands collection' },
    { id: 'p-prods-h', type: 'Product spread', source: 'Content · 6 Hands products',  count: 6 },
    { id: 'p-cat-b',   type: 'Category intro', source: 'Editorial · Body collection' },
    { id: 'p-prods-b', type: 'Product spread', source: 'Content · 3 Body products',   count: 3 },
    { id: 'p-story',   type: 'Brand story',    source: 'Brand · Our story · since 2021' },
    { id: 'p-index',   type: 'Index',          source: 'Editorial · Index by category' },
  ],
};

// Tiny page-thumbnail rendered as a vertical card
const PageTypeChip = ({ type, source, count, locked, color }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 10px', borderRadius: 7,
    border: `1px solid ${sc.borderSoft}`, background: '#fff',
  }}>
    <div style={{
      width: 28, height: 36, background: color || sc.panelMute, borderRadius: 2, flexShrink: 0,
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
    }}/>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: sc.text, display: 'flex', alignItems: 'center', gap: 6 }}>
        {type}
        {count != null && <span style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textMute }}>× {count}</span>}
        {locked && <span style={{ fontSize: 9, fontFamily: sc.mono, color: sc.textDim }}>req</span>}
      </div>
      <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{source}</div>
    </div>
  </div>
);

// Tiny labeled chip for nodes in diagrams
const Node = ({ tone = 'paper', title, sub, children, w, style }) => {
  const tones = {
    paper:    { bg: '#fff',    fg: sc.text,    border: sc.border },
    cream:    { bg: '#f7f3e8', fg: sc.text,    border: '#e8dfc4' },
    ink:      { bg: '#1a1a18', fg: '#f0eee9',  border: '#1a1a18' },
    accent:   { bg: sc.accentSoft, fg: sc.accent, border: sc.accentSoft },
    soft:     { bg: sc.panelMute, fg: sc.text, border: sc.borderSoft },
  };
  const t = tones[tone];
  return (
    <div style={{
      background: t.bg, color: t.fg, border: `1px solid ${t.border}`,
      borderRadius: 10, padding: '14px 16px', width: w,
      display: 'flex', flexDirection: 'column', gap: 8, ...style,
    }}>
      {title && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
          {sub && <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: t.fg === '#f0eee9' ? '#aaa3a0' : sc.textMute, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{sub}</div>}
        </div>
      )}
      {children}
    </div>
  );
};

// Library card — used across screens to show reusable assets
const LibCard = ({ item, selected, onClick, compact }) => (
  <button onClick={onClick} style={{
    all: 'unset', cursor: 'pointer', display: 'flex', gap: 10, padding: 10,
    borderRadius: 8, background: selected ? sc.accentSoft : '#fff',
    border: `1px solid ${selected ? sc.accent : sc.border}`,
    width: '100%', boxSizing: 'border-box', textAlign: 'left',
  }}>
    <div style={{
      width: compact ? 32 : 48, height: compact ? 40 : 60,
      background: `oklch(0.86 0.04 ${item.hue})`,
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
      borderRadius: 3, flexShrink: 0, position: 'relative', overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', inset: '18% 22%', background: `oklch(0.68 0.06 ${item.hue})` }}/>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
        <div style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{item.kind}</div>
        {item.season && (
          <span style={{ fontSize: 9, fontFamily: sc.mono, padding: '1px 4px', background: sc.panelMute, color: sc.textMute, borderRadius: 3 }}>{item.season}</span>
        )}
      </div>
      <div style={{ fontSize: 12.5, fontWeight: 500, color: sc.text, lineHeight: 1.25 }}>{item.title}</div>
      {!compact && (
        <div style={{ fontSize: 11, color: sc.textMute, marginTop: 3, lineHeight: 1.35 }}>{item.blurb}</div>
      )}
      <div style={{ fontSize: 10, color: sc.textDim, marginTop: 4, fontFamily: sc.mono, display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 4, height: 4, borderRadius: 999, background: sc.textDim }}/>
        Used in {item.used} catalog{item.used === 1 ? '' : 's'}
      </div>
    </div>
  </button>
);

// Compact arrow used inside diagrams
const Arrow = ({ dir = 'down', length = 24, label, style }) => {
  const isV = dir === 'down' || dir === 'up';
  return (
    <div style={{ display: 'flex', flexDirection: isV ? 'column' : 'row', alignItems: 'center', gap: 4, ...style }}>
      {label && <div style={{ fontSize: 9.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>}
      <svg width={isV ? 14 : length} height={isV ? length : 14} viewBox={isV ? `0 0 14 ${length}` : `0 0 ${length} 14`}>
        {isV
          ? <path d={`M7 0 V${length - 4} M3 ${length - 8} L7 ${length - 2} L11 ${length - 8}`} stroke={sc.textMute} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          : <path d={`M0 7 H${length - 4} M${length - 8} 3 L${length - 2} 7 L${length - 8} 11`} stroke={sc.textMute} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
        }
      </svg>
    </div>
  );
};

Object.assign(window, { LIB, COMP, PageTypeChip, Node, LibCard, Arrow });
