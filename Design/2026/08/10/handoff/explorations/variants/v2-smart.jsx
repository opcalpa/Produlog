// V2 — "Smart" — Dark, AI-driven, single rail
// IA: AI command bar at top drives everything. Persistent "showing X products
// × Y columns" context strip links design and data. Brand Kit anchored at
// bottom as source-of-truth. Sections smart-expand based on focus.

const v2 = {
  bg: '#0e0e0c',
  panel: '#16161410',
  panelSolid: '#1a1a17',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.12)',
  text: '#e8e6df',
  textMute: '#8e8a7e',
  textDim: '#5f5c54',
  accent: '#d8f24a',   // chartreuse — matches existing
  accentText: '#0a0a0a',
  blue: '#7aa8ff',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

const V2Row = ({ icon, label, value, onClick, danger, hot }) => (
  <button onClick={onClick} style={{
    all: 'unset', display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 10px', cursor: 'pointer', borderRadius: 7,
    color: v2.text, fontSize: 12.5, width: '100%', boxSizing: 'border-box',
  }}>
    <span style={{ color: hot ? v2.accent : v2.textMute, display: 'flex' }}>{icon}</span>
    <span>{label}</span>
    <span style={{ flex: 1 }}/>
    {value && <span style={{ color: v2.textMute, fontFamily: v2.mono, fontSize: 11 }}>{value}</span>}
  </button>
);

const V2Section = ({ title, badge, defaultOpen, children }) => {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div>
      <button onClick={() => setOpen(!open)} style={{
        all: 'unset', display: 'flex', alignItems: 'center', gap: 8,
        width: '100%', boxSizing: 'border-box', padding: '8px 4px',
        cursor: 'pointer',
      }}>
        <Icons.chev_right size={12} style={{ color: v2.textDim, transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}/>
        <span style={{ fontSize: 10.5, fontFamily: v2.mono, color: v2.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{title}</span>
        {badge && (
          <span style={{ fontSize: 9.5, padding: '1px 5px', background: 'rgba(216,242,74,0.15)', color: v2.accent, borderRadius: 3, fontFamily: v2.mono }}>{badge}</span>
        )}
      </button>
      {open && <div style={{ padding: '2px 0 8px' }}>{children}</div>}
    </div>
  );
};

const V2Smart = () => {
  return (
    <div style={{
      width: '100%', height: '100%', background: v2.bg, color: v2.text,
      fontFamily: v2.font, display: 'flex', flexDirection: 'column',
      fontSize: 13,
    }}>
      {/* Top bar */}
      <div style={{
        height: 52, display: 'flex', alignItems: 'center',
        padding: '0 16px', gap: 14,
        borderBottom: `1px solid ${v2.border}`,
      }}>
        <Logo size={26}/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <span style={{ color: v2.textMute, fontFamily: v2.mono, textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.05em' }}>Swedign</span>
          <span style={{ color: v2.textDim }}>/</span>
          <span style={{ fontWeight: 500, color: v2.text }}>COJA Spring '26</span>
        </div>
        <div style={{ flex: 1 }}/>
        <button style={{
          all: 'unset', padding: '6px 12px', borderRadius: 6,
          color: v2.text, border: `1px solid ${v2.borderStrong}`, fontSize: 12,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Icons.share size={12}/> Share
        </button>
        <button style={{
          all: 'unset', padding: '6px 14px', borderRadius: 6, background: v2.accent,
          color: v2.accentText, fontSize: 12, fontWeight: 600, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          Export PDF
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Tiny rail — only the truly orthogonal things */}
        <div style={{
          width: 48, borderRight: `1px solid ${v2.border}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          gap: 4, padding: '12px 0', background: v2.bg,
        }}>
          {[
            { icon: <Icons.pages size={18}/>, label: 'Pages', active: false },
            { icon: <Icons.image size={18}/>, label: 'Assets', active: false },
          ].map((b, i) => (
            <button key={i} style={{
              all: 'unset', width: 36, height: 36, borderRadius: 7,
              display: 'grid', placeItems: 'center', cursor: 'pointer',
              color: b.active ? v2.accent : v2.textMute,
              background: b.active ? 'rgba(216,242,74,0.1)' : 'transparent',
            }} title={b.label}>{b.icon}</button>
          ))}
          <div style={{ flex: 1 }}/>
          <button style={{ all: 'unset', width: 36, height: 36, borderRadius: 7, display: 'grid', placeItems: 'center', cursor: 'pointer', color: v2.textMute }}>
            <Icons.help size={18}/>
          </button>
        </div>

        {/* Main panel */}
        <div style={{
          width: 340, display: 'flex', flexDirection: 'column',
          borderRight: `1px solid ${v2.border}`, background: v2.bg,
          overflow: 'hidden',
        }}>
          {/* AI command bar */}
          <div style={{ padding: '14px 14px 10px' }}>
            <div style={{
              background: '#1a1a17', borderRadius: 10,
              border: `1px solid ${v2.borderStrong}`,
              padding: '11px 12px', display: 'flex', alignItems: 'flex-start', gap: 10,
            }}>
              <Icons.sparkle size={15} style={{ color: v2.accent, marginTop: 1 }}/>
              <div style={{ flex: 1, fontSize: 12.5, color: v2.text, lineHeight: 1.5 }}>
                Make it more editorial — bigger images, drop SKU, add prices
                <span style={{ display: 'inline-block', width: 1.5, height: 14, background: v2.accent, verticalAlign: 'middle', marginLeft: 2, animation: 'blink 1s infinite' }}/>
              </div>
              <span style={{ fontSize: 9.5, fontFamily: v2.mono, padding: '2px 5px', background: '#0e0e0c', borderRadius: 3, color: v2.textMute, marginTop: 1 }}>↵</span>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {['Add prices', 'Use 3-up grid', 'Lighter typography'].map(s => (
                <button key={s} style={{
                  all: 'unset', cursor: 'pointer', padding: '4px 9px', fontSize: 11,
                  borderRadius: 999, border: `1px solid ${v2.border}`, color: v2.textMute,
                }}>
                  <span style={{ color: v2.accent, marginRight: 4 }}>✦</span>{s}
                </button>
              ))}
            </div>
          </div>

          {/* Content showing strip */}
          <div style={{ padding: '0 14px', marginBottom: 8 }}>
            <button style={{
              all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 12px', background: '#1a1a17', borderRadius: 9,
              width: '100%', boxSizing: 'border-box',
              border: `1px solid ${v2.border}`,
            }}>
              <Icons.database size={14} style={{ color: v2.textMute }}/>
              <div style={{ flex: 1, fontSize: 12.5 }}>
                <span style={{ color: v2.text, fontWeight: 500 }}>47 products</span>
                <span style={{ color: v2.textDim }}> × </span>
                <span style={{ color: v2.text, fontWeight: 500 }}>6 columns</span>
              </div>
              <span style={{ color: v2.textMute, fontSize: 11, fontFamily: v2.mono }}>Edit →</span>
            </button>
          </div>

          {/* Scrollable section list */}
          <div style={{ flex: 1, overflow: 'auto', padding: '4px 14px' }}>
            {/* Template card — collapsible big */}
            <V2Section title="Template" defaultOpen={true}>
              <div style={{
                display: 'flex', gap: 10, padding: 10,
                background: '#1a1a17', borderRadius: 9, border: `1px solid ${v2.border}`,
              }}>
                <div style={{ width: 54 }}>
                  <TemplateThumb kind="editorial" dark/>
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>Editorial Grid</div>
                    <div style={{ fontSize: 11, color: v2.textMute, fontFamily: v2.mono, marginTop: 2 }}>2-up · spacious</div>
                  </div>
                  <button style={{
                    all: 'unset', cursor: 'pointer', fontSize: 11, color: v2.accent,
                    fontFamily: v2.mono,
                  }}>Browse 6 →</button>
                </div>
              </div>
            </V2Section>

            <V2Section title="Layout" defaultOpen={true} badge="ACTIVE">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                <button style={{
                  all: 'unset', cursor: 'pointer', padding: '8px 10px',
                  border: `1px solid ${v2.border}`, borderRadius: 7,
                  fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 7, color: v2.textMute,
                }}>
                  <Icons.list size={13}/> Table
                </button>
                <button style={{
                  all: 'unset', cursor: 'pointer', padding: '8px 10px',
                  background: 'rgba(216,242,74,0.12)', borderRadius: 7,
                  border: `1px solid ${v2.accent}`,
                  fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 7, color: v2.accent,
                }}>
                  <Icons.grid size={13}/> Grid
                </button>
              </div>
              <V2Row icon={<Icons.layout size={14}/>} label="Per row" value="2"/>
              <V2Row icon={<Icons.layers size={14}/>} label="Density" value="Normal"/>
              <V2Row icon={<Icons.zap size={14}/>} label="Featured" value="1st in cat."/>
            </V2Section>

            <V2Section title="Page setup">
              <V2Row icon={<Icons.pages size={14}/>} label="Size" value="A4 · 210×297"/>
              <V2Row icon={<Icons.layout size={14}/>} label="Header & footer" value="On"/>
              <V2Row icon={<Icons.layers size={14}/>} label="Category breaks" value="Auto"/>
            </V2Section>
          </div>

          {/* Pinned Brand Kit — source of truth */}
          <div style={{
            padding: '12px 14px', borderTop: `1px solid ${v2.border}`,
            background: 'linear-gradient(180deg, transparent, rgba(216,242,74,0.02))',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 9 }}>
              <Icons.brand size={12} style={{ color: v2.accent }}/>
              <span style={{ fontSize: 10.5, fontFamily: v2.mono, color: v2.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Brand Kit · source</span>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11, color: v2.textMute, fontFamily: v2.mono }}>Edit →</button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, background: '#e8e6df', color: '#0a0a0a', borderRadius: 5, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 14 }}>C</div>
              <div style={{ display: 'flex', gap: 3 }}>
                {['#0a0a0a','#e8e6df','#a8946b','#3a8a4a'].map(c => (
                  <div key={c} style={{ width: 18, height: 18, background: c, borderRadius: 4, border: `1px solid ${v2.border}` }}/>
                ))}
              </div>
              <div style={{ flex: 1, fontSize: 11, color: v2.textMute, fontFamily: v2.mono }}>Söhne</div>
            </div>
          </div>
        </div>

        {/* Canvas */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 18px',
            borderBottom: `1px solid ${v2.border}`,
            fontSize: 11, color: v2.textMute, fontFamily: v2.mono,
          }}>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>−</button>
            <span>100%</span>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>+</button>
            <span style={{ width: 1, height: 14, background: v2.border, margin: '0 6px' }}/>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>FIT</button>
            <span style={{ flex: 1 }}/>
            <span>4–5 / 20</span>
          </div>
          <FauxPreview dark columns={2}/>
        </div>
      </div>
    </div>
  );
};

window.V2Smart = V2Smart;
