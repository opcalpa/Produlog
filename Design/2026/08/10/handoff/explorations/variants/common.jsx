// Shared icons, fonts, and faux-preview used across all three variants.

// ─────────────────────────────────────────────────────────────
// Icon set — line icons, 16px / 20px / 24px sizes via stroke + currentColor
// ─────────────────────────────────────────────────────────────
const Icon = ({ d, size = 16, sw = 1.5, fill = 'none', children, viewBox = '0 0 24 24', style }) => (
  <svg width={size} height={size} viewBox={viewBox} fill={fill} stroke="currentColor"
       strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={style}>
    {d ? <path d={d} /> : children}
  </svg>
);

const Icons = {
  search: (p) => <Icon {...p}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></Icon>,
  sparkle: (p) => <Icon {...p}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></Icon>,
  template: (p) => <Icon {...p}><rect x="3" y="3" width="18" height="6" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="14" y="13" width="7" height="8" rx="1.5"/></Icon>,
  database: (p) => <Icon {...p}><ellipse cx="12" cy="5" rx="8" ry="2.5"/><path d="M4 5v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5"/><path d="M4 11v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-6"/></Icon>,
  grid: (p) => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></Icon>,
  list: (p) => <Icon {...p}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></Icon>,
  type: (p) => <Icon {...p}><path d="M4 7V4h16v3M9 20h6M12 4v16"/></Icon>,
  palette: (p) => <Icon {...p}><path d="M12 22a10 10 0 1 1 10-10c0 2.5-2.5 3-4 3h-2a2 2 0 0 0-2 2 2 2 0 0 1-2 2 2 2 0 0 0 0 3z"/><circle cx="7.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="12" cy="7" r=".8" fill="currentColor"/><circle cx="16.5" cy="10.5" r=".8" fill="currentColor"/></Icon>,
  brand: (p) => <Icon {...p}><path d="M12 2 4 6v6c0 5 3.4 9.3 8 10 4.6-.7 8-5 8-10V6l-8-4z"/></Icon>,
  pages: (p) => <Icon {...p}><rect x="4" y="3" width="11" height="14" rx="1.5"/><rect x="9" y="7" width="11" height="14" rx="1.5"/></Icon>,
  layers: (p) => <Icon {...p}><path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></Icon>,
  image: (p) => <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></Icon>,
  settings: (p) => <Icon {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></Icon>,
  check: (p) => <Icon {...p}><path d="M20 6 9 17l-5-5"/></Icon>,
  chev_down: (p) => <Icon {...p}><path d="m6 9 6 6 6-6"/></Icon>,
  chev_right: (p) => <Icon {...p}><path d="m9 6 6 6-6 6"/></Icon>,
  chev_left: (p) => <Icon {...p}><path d="m15 6-6 6 6 6"/></Icon>,
  plus: (p) => <Icon {...p}><path d="M12 5v14M5 12h14"/></Icon>,
  arrow_right: (p) => <Icon {...p}><path d="M5 12h14M13 5l7 7-7 7"/></Icon>,
  edit: (p) => <Icon {...p}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></Icon>,
  layout: (p) => <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></Icon>,
  download: (p) => <Icon {...p}><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></Icon>,
  share: (p) => <Icon {...p}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></Icon>,
  more: (p) => <Icon {...p}><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/></Icon>,
  help: (p) => <Icon {...p}><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 1 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></Icon>,
  command: (p) => <Icon {...p}><path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></Icon>,
  filter: (p) => <Icon {...p}><path d="M3 5h18l-7 8v6l-4-2v-4z"/></Icon>,
  zap: (p) => <Icon {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></Icon>,
  back: (p) => <Icon {...p}><path d="m15 18-6-6 6-6"/></Icon>,
  close: (p) => <Icon {...p}><path d="M18 6 6 18M6 6l12 12"/></Icon>,
};

// ─────────────────────────────────────────────────────────────
// Workspace logo "P" — small green tile, matches existing screenshot
// ─────────────────────────────────────────────────────────────
const Logo = ({ size = 28, color = '#d8f24a', text = '#0a0a0a' }) => (
  <div style={{
    width: size, height: size, background: color, color: text,
    borderRadius: 6, display: 'grid', placeItems: 'center',
    fontFamily: 'Geist, system-ui', fontWeight: 700, fontSize: size * 0.55,
    letterSpacing: '-0.02em', flexShrink: 0,
  }}>P</div>
);

// ─────────────────────────────────────────────────────────────
// Faux catalog preview — simplified product spread for the right side
// ─────────────────────────────────────────────────────────────
const ProductCard = ({ name, scent, hue = 200, dark, hideTags = false, accent }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{
      width: '100%', aspectRatio: '1 / 1.05', borderRadius: 2,
      background: dark ? `oklch(0.22 0.01 ${hue})` : `oklch(0.93 0.012 ${hue})`,
      backgroundImage: dark
        ? 'repeating-linear-gradient(135deg, rgba(255,255,255,.04) 0 1px, transparent 1px 14px)'
        : 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 14px)',
      position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: '22% 30%',
        background: dark ? `oklch(0.32 0.015 ${hue})` : `oklch(0.82 0.018 ${hue})`,
        borderRadius: 1,
      }}/>
      <div style={{
        position: 'absolute', inset: '38% 38% 22% 38%',
        background: accent || (dark ? `oklch(0.48 0.05 ${hue})` : `oklch(0.62 0.04 ${hue})`),
      }}/>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: 9, letterSpacing: '0.04em', fontWeight: 600, color: dark ? '#e8e8e6' : '#1a1a18' }}>
        {name.toUpperCase()}
      </div>
      {!hideTags && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: 7, color: dark ? '#888' : '#777', fontFamily: 'Geist Mono, monospace' }}>
          <div><span style={{ color: dark ? '#666' : '#aaa' }}>SCENT</span> · {scent}</div>
          <div><span style={{ color: dark ? '#666' : '#aaa' }}>SIZE</span> · 250ml</div>
          <div><span style={{ color: dark ? '#666' : '#aaa' }}>SKU</span> · 1660{Math.floor(20 + (name.length * 7) % 80)}</div>
        </div>
      )}
    </div>
  </div>
);

const FauxPreview = ({ dark = false, columns = 3, scale = 1, accent }) => {
  const products = [
    { name: 'Bergamot & Sage', scent: 'Bergamot', hue: 110 },
    { name: 'Wild Juniper', scent: 'Juniper', hue: 130 },
    { name: 'Cedar Mist', scent: 'Cedar', hue: 90 },
    { name: 'Oyster Fresh', scent: 'Oyster', hue: 200 },
    { name: 'Green Pepper', scent: 'Pepper', hue: 140 },
    { name: 'Salt Bloom', scent: 'Salt', hue: 220 },
  ];
  const shown = products.slice(0, columns * 2);
  return (
    <div style={{
      background: dark ? '#1a1a18' : '#ebe9e4', flex: 1, padding: '24px 28px',
      display: 'flex', gap: 18, justifyContent: 'center', alignItems: 'flex-start',
      overflow: 'hidden',
    }}>
      {[0, 1].map((page) => (
        <div key={page} style={{
          background: dark ? '#0e0e0c' : '#fff', width: 280, aspectRatio: '210 / 297',
          padding: '28px 26px', boxShadow: dark
            ? '0 1px 0 rgba(255,255,255,.04), 0 20px 40px rgba(0,0,0,.4)'
            : '0 1px 0 rgba(0,0,0,.04), 0 20px 40px rgba(0,0,0,.08)',
          display: 'flex', flexDirection: 'column', gap: 10,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 7, fontFamily: 'Geist Mono, monospace', color: dark ? '#888' : '#999', marginBottom: 6 }}>
            <span>COJA · HANDS</span>
            <span>— {page === 0 ? '4' : '5'} —</span>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: 14, flex: 1,
          }}>
            {shown.slice(page * columns, page * columns + columns).map((p, i) => (
              <ProductCard key={i} {...p} dark={dark} accent={accent} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Template thumbnails (mini renders used inside template picker)
// ─────────────────────────────────────────────────────────────
const TemplateThumb = ({ kind = 'grid', accent = '#1a1a18', bg = '#fff', label, selected, dark, onClick }) => {
  const blockColor = dark ? '#2a2a26' : '#f0eee9';
  const lineColor = dark ? '#3a3a35' : '#d4d2cc';
  return (
    <button onClick={onClick} style={{
      all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6,
      padding: 4, borderRadius: 8,
      outline: selected ? `2px solid ${dark ? '#d8f24a' : '#7c5cff'}` : `1px solid ${dark ? '#2a2a26' : '#e6e3dc'}`,
      outlineOffset: selected ? -2 : -1,
    }}>
      <div style={{ width: '100%', aspectRatio: '210 / 297', background: bg, padding: 10, display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden', borderRadius: 2 }}>
        {kind === 'grid' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, flex: 1 }}>
            {[0,1,2,3].map(i => <div key={i} style={{ background: blockColor, borderRadius: 1 }}/>)}
          </div>
        )}
        {kind === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1 }}>
            {[0,1,2,3,4].map(i => (
              <div key={i} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <div style={{ width: 10, height: 10, background: blockColor }}/>
                <div style={{ flex: 1, height: 1.5, background: lineColor }}/>
              </div>
            ))}
          </div>
        )}
        {kind === 'hero' && (
          <>
            <div style={{ height: '40%', background: accent }}/>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, flex: 1 }}>
              {[0,1].map(i => <div key={i} style={{ background: blockColor }}/>)}
            </div>
          </>
        )}
        {kind === 'editorial' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 3.5, color: lineColor }}>
              <span>—</span><span>01</span>
            </div>
            <div style={{ flex: 1, background: blockColor, margin: '4px 0' }}/>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <div style={{ width: '60%', height: 1.5, background: lineColor }}/>
              <div style={{ width: '40%', height: 1.5, background: lineColor }}/>
            </div>
          </>
        )}
      </div>
      {label && (
        <div style={{ fontSize: 10, color: dark ? '#aaa' : '#666', fontFamily: 'Geist, system-ui', padding: '0 2px', textAlign: 'left' }}>{label}</div>
      )}
    </button>
  );
};

Object.assign(window, { Icons, Logo, FauxPreview, TemplateThumb });
