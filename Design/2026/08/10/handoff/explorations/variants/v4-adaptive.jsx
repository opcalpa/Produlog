// V4 — "Adaptive" — V1 default + V3 as power mode, switchable
// Top bar has a Simple/Pro toggle. Panel morphs between layouts.
// Same canvas, same data, different surface area of controls.

const v4 = {
  bg: '#f7f5f0',
  panel: '#ffffff',
  panelMute: '#f4f2ec',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  okGreen: '#3a8a4a',
  blue: '#2563eb',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

// ─── Simple (V1-style) ───────────────────────────────────────
const V4StepCard = ({ n, title, summary, active, done, children, onClick }) => (
  <div style={{
    background: v4.panel,
    border: `1px solid ${active ? v4.accent : v4.border}`,
    borderRadius: 12,
    boxShadow: active ? '0 4px 16px rgba(124,92,255,0.08)' : 'none',
    overflow: 'hidden',
  }}>
    <button onClick={onClick} style={{
      all: 'unset', display: 'flex', alignItems: 'center', gap: 12,
      padding: '14px 16px', cursor: 'pointer', width: '100%', boxSizing: 'border-box',
    }}>
      <div style={{
        width: 26, height: 26, borderRadius: 999,
        background: done ? v4.okGreen : (active ? v4.accent : '#f0eee9'),
        color: (done || active) ? '#fff' : v4.textMute,
        display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0,
      }}>{done ? <Icons.check size={14} sw={2.5}/> : n}</div>
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: v4.text, marginBottom: 2 }}>{title}</div>
        {summary && !active && (
          <div style={{ fontSize: 11.5, color: v4.textMute, fontFamily: v4.mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summary}</div>
        )}
      </div>
      <div style={{ color: v4.textDim, transform: active ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }}>
        <Icons.chev_right size={14}/>
      </div>
    </button>
    {active && children && (
      <div style={{ padding: '4px 16px 18px', borderTop: `1px solid ${v4.borderSoft}` }}>{children}</div>
    )}
  </div>
);

const SimplePanel = ({ active, setActive, onProMode }) => (
  <div style={{
    width: 360, background: v4.bg, padding: '18px 16px',
    display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto',
    borderRight: `1px solid ${v4.border}`, boxSizing: 'border-box',
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px 6px' }}>
      <div style={{ flex: 1, height: 4, background: '#e6e3dc', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ width: `${(active / 5) * 100}%`, height: '100%', background: v4.accent, transition: 'width .25s' }}/>
      </div>
      <span style={{ fontSize: 10.5, color: v4.textMute, fontFamily: v4.mono }}>{active}/5</span>
    </div>

    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
      background: '#fff', borderRadius: 9, border: `1px solid ${v4.border}`,
      color: v4.textMute, fontSize: 12.5, cursor: 'pointer',
    }}>
      <Icons.sparkle size={14} style={{ color: v4.accent }}/>
      <span>Ask AI or jump to anything…</span>
      <span style={{ marginLeft: 'auto', fontSize: 10, fontFamily: v4.mono, padding: '2px 5px', background: '#f0eee9', borderRadius: 3 }}>⌘K</span>
    </div>

    <V4StepCard n={1} title="Choose a template" summary="Editorial Grid · 2 per row"
      active={active === 1} done={active > 1}
      onClick={() => setActive(active === 1 ? 0 : 1)}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
        <TemplateThumb kind="editorial" label="Editorial" selected/>
        <TemplateThumb kind="grid" label="Showcase"/>
        <TemplateThumb kind="list" label="Catalogue"/>
        <TemplateThumb kind="hero" label="Lookbook"/>
      </div>
      <button style={{
        all: 'unset', marginTop: 12, padding: '9px 12px', width: '100%', boxSizing: 'border-box',
        background: v4.text, color: '#fff', borderRadius: 7, fontSize: 12, fontWeight: 500,
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      }}>Browse all 6 templates <Icons.arrow_right size={12}/></button>
    </V4StepCard>

    <V4StepCard n={2} title="Pick products & data" summary="47 of 312 products · 6 columns"
      active={active === 2} onClick={() => setActive(active === 2 ? 0 : 2)}/>
    <V4StepCard n={3} title="Layout" summary="Visual grid · 2 per row · normal density"
      active={active === 3} onClick={() => setActive(active === 3 ? 0 : 3)}/>
    <V4StepCard n={4} title="Brand" summary="Söhne · 3 colors · COJA logo"
      active={active === 4} onClick={() => setActive(active === 4 ? 0 : 4)}/>
    <V4StepCard n={5} title="Pages & polish" summary="A4 portrait · 20 pages"
      active={active === 5} onClick={() => setActive(active === 5 ? 0 : 5)}/>

    <div style={{ flex: 1 }}/>

    <button onClick={onProMode} style={{
      all: 'unset', padding: '11px', textAlign: 'center', cursor: 'pointer',
      color: v4.textMute, fontSize: 11.5, border: `1px dashed ${v4.border}`,
      borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    }}>
      <Icons.settings size={12}/> Switch to Pro mode · all controls
    </button>
  </div>
);

// ─── Pro (V3-style) ─────────────────────────────────────────
const ProGroup = ({ label, children, divider = true }) => (
  <div style={{ padding: '12px 14px', borderBottom: divider ? `1px solid ${v4.borderSoft}` : 'none' }}>
    {label && <div style={{
      fontSize: 10, fontFamily: v4.mono, color: v4.textMute,
      textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 9,
    }}>{label}</div>}
    {children}
  </div>
);

const ProField = ({ label, children, half }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: half ? 1 : 'unset' }}>
    <div style={{ fontSize: 10.5, color: v4.textMute, fontFamily: v4.mono }}>{label}</div>
    {children}
  </div>
);

const ProInput = ({ value, suffix, mono = true }) => (
  <div style={{
    display: 'flex', alignItems: 'center', padding: '5px 8px',
    background: v4.panelMute, border: `1px solid ${v4.borderSoft}`,
    borderRadius: 5, fontSize: 12, fontFamily: mono ? v4.mono : v4.font,
  }}>
    <span style={{ flex: 1, color: v4.text }}>{value}</span>
    {suffix && <span style={{ color: v4.textDim, fontSize: 11 }}>{suffix}</span>}
  </div>
);

const ProSeg = ({ options, active, onChange }) => (
  <div style={{ display: 'flex', background: v4.panelMute, padding: 2, borderRadius: 6, border: `1px solid ${v4.borderSoft}` }}>
    {options.map(o => (
      <button key={o.id} onClick={() => onChange && onChange(o.id)} style={{
        all: 'unset', cursor: 'pointer', flex: 1, padding: '5px 8px',
        background: active === o.id ? '#fff' : 'transparent',
        boxShadow: active === o.id ? '0 1px 2px rgba(0,0,0,.08)' : 'none',
        borderRadius: 4, textAlign: 'center', fontSize: 11.5,
        color: active === o.id ? v4.text : v4.textMute, fontWeight: active === o.id ? 600 : 400,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
      }}>{o.icon}{o.label}</button>
    ))}
  </div>
);

const ProOutlineRow = ({ icon, label, active, onClick, sub }) => (
  <button onClick={onClick} style={{
    all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: 4, padding: '10px 0',
    color: active ? v4.blue : v4.textMute,
    background: active ? '#eef2ff' : 'transparent',
    borderLeft: active ? `2px solid ${v4.blue}` : '2px solid transparent',
    width: '100%', boxSizing: 'border-box',
  }}>
    {icon}
    <span style={{ fontSize: 9.5, fontFamily: v4.mono, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</span>
    {sub && <span style={{ fontSize: 9, color: v4.textDim, fontFamily: v4.mono }}>{sub}</span>}
  </button>
);

const ProPanel = ({ onSimpleMode }) => {
  const [section, setSection] = React.useState('layout');
  const [layoutMode, setLayoutMode] = React.useState('grid');
  return (
    <>
      <div style={{
        width: 64, background: v4.panel, borderRight: `1px solid ${v4.border}`,
        display: 'flex', flexDirection: 'column', paddingTop: 6,
      }}>
        <ProOutlineRow icon={<Icons.template size={18}/>} label="Tmpl" active={section==='template'} onClick={()=>setSection('template')}/>
        <ProOutlineRow icon={<Icons.database size={18}/>} label="Data" sub="47" active={section==='data'} onClick={()=>setSection('data')}/>
        <ProOutlineRow icon={<Icons.layout size={18}/>} label="Layout" active={section==='layout'} onClick={()=>setSection('layout')}/>
        <ProOutlineRow icon={<Icons.type size={18}/>} label="Type" active={section==='type'} onClick={()=>setSection('type')}/>
        <ProOutlineRow icon={<Icons.palette size={18}/>} label="Color" active={section==='color'} onClick={()=>setSection('color')}/>
        <ProOutlineRow icon={<Icons.pages size={18}/>} label="Pages" active={section==='pages'} onClick={()=>setSection('pages')}/>
        <ProOutlineRow icon={<Icons.layers size={18}/>} label="Elem" active={section==='elem'} onClick={()=>setSection('elem')}/>
        <div style={{ flex: 1 }}/>
        <ProOutlineRow icon={<Icons.brand size={18}/>} label="Brand"/>
        <button onClick={onSimpleMode} title="Switch to Simple mode" style={{
          all: 'unset', cursor: 'pointer', padding: '12px 0',
          textAlign: 'center', color: v4.textMute, borderTop: `1px solid ${v4.border}`,
        }}>
          <Icons.back size={16}/>
          <div style={{ fontSize: 8.5, fontFamily: v4.mono, marginTop: 3, letterSpacing: '0.04em' }}>SIMPLE</div>
        </button>
      </div>

      <div style={{
        width: 280, background: '#fff', borderRight: `1px solid ${v4.border}`,
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div style={{ padding: '12px 14px 10px', borderBottom: `1px solid ${v4.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icons.layout size={15} style={{ color: v4.textMute }}/>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Layout</span>
          <span style={{ flex: 1 }}/>
          <button style={{ all: 'unset', cursor: 'pointer', color: v4.textDim }}><Icons.more size={14}/></button>
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <ProGroup label="Display">
            <ProSeg active={layoutMode} onChange={setLayoutMode} options={[
              { id: 'table', label: 'Table', icon: <Icons.list size={11}/> },
              { id: 'grid', label: 'Grid', icon: <Icons.grid size={11}/> },
            ]}/>
          </ProGroup>
          <ProGroup label="Grid">
            <div style={{ display: 'flex', gap: 8 }}>
              <ProField label="Per row" half><ProInput value="2" suffix="cards"/></ProField>
              <ProField label="Gap" half><ProInput value="24" suffix="px"/></ProField>
            </div>
            <div style={{ marginTop: 10 }}>
              <ProField label="Density">
                <ProSeg active="normal" options={[
                  { id: 'compact', label: 'Compact' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'airy', label: 'Airy' },
                ]}/>
              </ProField>
            </div>
          </ProGroup>
          <ProGroup label="Card composition">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {[
                { name: 'Image', on: true },
                { name: 'Name', on: true, bold: true },
                { name: 'Size', on: true, mono: true },
                { name: 'Scent', on: true, mono: true },
                { name: 'Category', on: true, mono: true },
                { name: 'SKU', on: true, mono: true },
                { name: 'Price', on: false, mono: true },
              ].map((r,i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '5px 8px', background: r.on ? v4.panelMute : 'transparent',
                  borderRadius: 4, fontSize: 11.5, fontFamily: r.mono ? v4.mono : v4.font,
                  color: r.on ? v4.text : v4.textDim,
                }}>
                  <div style={{
                    width: 9, height: 9, borderRadius: 2,
                    border: `1.5px solid ${r.on ? v4.blue : v4.textDim}`,
                    background: r.on ? v4.blue : 'transparent',
                    display: 'grid', placeItems: 'center', color: '#fff',
                  }}>{r.on && <Icons.check size={7} sw={3}/>}</div>
                  <span style={{ flex: 1, fontWeight: r.bold ? 600 : 400 }}>{r.name}</span>
                  <span style={{ fontSize: 9.5, color: v4.textDim }}>≡</span>
                </div>
              ))}
            </div>
          </ProGroup>
          <ProGroup label="Featured">
            <ProField label="Highlight"><ProInput value="1st in category" mono={false}/></ProField>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <ProField label="Size mult." half><ProInput value="1.5×"/></ProField>
              <ProField label="Position" half><ProInput value="Top-left" mono={false}/></ProField>
            </div>
          </ProGroup>
          <ProGroup label="Labels" divider={false}>
            <ProSeg active="caps" options={[
              { id: 'lower', label: 'name' },
              { id: 'title', label: 'Name' },
              { id: 'caps', label: 'NAME' },
            ]}/>
          </ProGroup>
        </div>
      </div>
    </>
  );
};

// ─── Shell ──────────────────────────────────────────────────
const V4Adaptive = ({ initialMode = 'simple' }) => {
  const [mode, setMode] = React.useState(initialMode);
  const [active, setActive] = React.useState(1);
  return (
    <div style={{
      width: '100%', height: '100%', background: v4.bg, color: v4.text,
      fontFamily: v4.font, display: 'flex', flexDirection: 'column', fontSize: 13,
    }}>
      {/* Top bar */}
      <div style={{
        height: 56, display: 'flex', alignItems: 'center',
        padding: '0 18px', gap: 14, background: '#fff',
        borderBottom: `1px solid ${v4.border}`,
      }}>
        <Logo size={28}/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <span style={{ color: v4.textMute, fontFamily: v4.mono, textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.05em' }}>Swedign /</span>
          <span style={{ fontWeight: 600, color: v4.text }}>COJA Hand Wash — Spring '26</span>
        </div>
        {/* Mode toggle — front and centre so users discover Pro */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <div style={{
            display: 'flex', background: v4.panelMute, padding: 3, borderRadius: 8,
            border: `1px solid ${v4.borderSoft}`,
          }}>
            <button onClick={() => setMode('simple')} style={{
              all: 'unset', cursor: 'pointer', padding: '5px 14px', borderRadius: 6,
              background: mode === 'simple' ? '#fff' : 'transparent',
              boxShadow: mode === 'simple' ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
              fontSize: 12, fontWeight: mode === 'simple' ? 600 : 500,
              color: mode === 'simple' ? v4.accent : v4.textMute,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <Icons.sparkle size={12}/> Simple
            </button>
            <button onClick={() => setMode('pro')} style={{
              all: 'unset', cursor: 'pointer', padding: '5px 14px', borderRadius: 6,
              background: mode === 'pro' ? '#fff' : 'transparent',
              boxShadow: mode === 'pro' ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
              fontSize: 12, fontWeight: mode === 'pro' ? 600 : 500,
              color: mode === 'pro' ? v4.blue : v4.textMute,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <Icons.settings size={12}/> Pro
            </button>
          </div>
        </div>
        <div style={{ fontSize: 11, color: v4.textMute, fontFamily: v4.mono, padding: '6px 10px', background: '#f5f3ee', borderRadius: 6 }}>A4 · 20 PAGES</div>
        <button style={{ all: 'unset', padding: '7px 12px', borderRadius: 7, background: '#f0eee9', fontSize: 12, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Icons.share size={13}/> Share
        </button>
        <button style={{ all: 'unset', padding: '7px 14px', borderRadius: 7, background: v4.text, color: '#fff', fontSize: 12, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Icons.download size={13}/> Export
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {mode === 'simple'
          ? <SimplePanel active={active} setActive={setActive} onProMode={() => setMode('pro')}/>
          : <ProPanel onSimpleMode={() => setMode('simple')}/>}

        {/* Canvas */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
            borderBottom: `1px solid ${v4.border}`, background: '#fff',
            fontSize: 11, color: v4.textMute, fontFamily: v4.mono,
          }}>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px', background: '#f5f3ee', borderRadius: 5 }}>− 100% +</button>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>FIT</button>
            <span style={{ flex: 1 }}/>
            {mode === 'pro' && (
              <span style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '3px 9px', background: '#eef2ff', color: v4.blue, borderRadius: 999,
                fontSize: 10.5, fontWeight: 500,
              }}>
                <span style={{ width: 5, height: 5, background: v4.blue, borderRadius: 999 }}/>
                Pro · click any element to inspect
              </span>
            )}
            <span>Pages 4–5 of 20</span>
          </div>
          <FauxPreview columns={2}/>
        </div>

        {/* Pro: right inspector */}
        {mode === 'pro' && (
          <div style={{
            width: 240, background: '#fff', borderLeft: `1px solid ${v4.border}`,
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
          }}>
            <div style={{ padding: '12px 14px 10px', borderBottom: `1px solid ${v4.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 6, height: 6, background: v4.blue, borderRadius: 1 }}/>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Selected · Name</span>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', color: v4.textDim }}><Icons.close size={13}/></button>
            </div>
            <div style={{ flex: 1, overflow: 'auto' }}>
              <ProGroup label="Type">
                <ProField label="Font"><ProInput value="Söhne" mono={false}/></ProField>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <ProField label="Weight" half><ProInput value="Semibold" mono={false}/></ProField>
                  <ProField label="Size" half><ProInput value="9" suffix="pt"/></ProField>
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <ProField label="Tracking" half><ProInput value="0.04" suffix="em"/></ProField>
                  <ProField label="Leading" half><ProInput value="1.2"/></ProField>
                </div>
              </ProGroup>
              <ProGroup label="Color">
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <div style={{ width: 28, height: 28, background: '#1a1a18', borderRadius: 5, border: `1px solid ${v4.border}` }}/>
                  <ProInput value="#1A1A18"/>
                </div>
              </ProGroup>
              <ProGroup label="Apply to" divider={false}>
                <ProSeg active="all" options={[
                  { id: 'this', label: 'This' },
                  { id: 'all', label: 'All names' },
                ]}/>
                <div style={{ fontSize: 10.5, color: v4.textMute, marginTop: 8, lineHeight: 1.45 }}>
                  Changes apply to all 47 product names in the catalog.
                </div>
              </ProGroup>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

window.V4Adaptive = V4Adaptive;
window.V4AdaptivePro = () => <V4Adaptive initialMode="pro"/>;
