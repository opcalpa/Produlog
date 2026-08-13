// V3 — "Studio" — Light, power-user, dense
// IA: vertical outline rail (Section navigation) + detail panel that shows
// EVERYTHING for the active section, no nested accordions. When user clicks
// an element in preview, a "Selected" panel slides in over the detail column.
// Adobe / Figma / InDesign mental model.

const v3 = {
  bg: '#fafaf7',
  panel: '#ffffff',
  panelMute: '#f4f2ec',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#2563eb',   // blue, more pro
  accentSoft: '#eef2ff',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

const V3Group = ({ label, children, divider = true }) => (
  <div style={{ padding: '12px 14px', borderBottom: divider ? `1px solid ${v3.borderSoft}` : 'none' }}>
    {label && (
      <div style={{
        fontSize: 10, fontFamily: v3.mono, color: v3.textMute,
        textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 9,
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        {label}
      </div>
    )}
    {children}
  </div>
);

const V3Field = ({ label, children, half }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: half ? 1 : 'unset' }}>
    <div style={{ fontSize: 10.5, color: v3.textMute, fontFamily: v3.mono }}>{label}</div>
    {children}
  </div>
);

const V3Input = ({ value, suffix, mono = true }) => (
  <div style={{
    display: 'flex', alignItems: 'center', padding: '5px 8px',
    background: v3.panelMute, border: `1px solid ${v3.borderSoft}`,
    borderRadius: 5, fontSize: 12, fontFamily: mono ? v3.mono : v3.font,
  }}>
    <span style={{ flex: 1, color: v3.text }}>{value}</span>
    {suffix && <span style={{ color: v3.textDim, fontSize: 11 }}>{suffix}</span>}
  </div>
);

const V3Seg = ({ options, active, onChange }) => (
  <div style={{ display: 'flex', background: v3.panelMute, padding: 2, borderRadius: 6, border: `1px solid ${v3.borderSoft}` }}>
    {options.map(o => (
      <button key={o.id} onClick={() => onChange && onChange(o.id)} style={{
        all: 'unset', cursor: 'pointer', flex: 1, padding: '5px 8px',
        background: active === o.id ? '#fff' : 'transparent',
        boxShadow: active === o.id ? '0 1px 2px rgba(0,0,0,.08)' : 'none',
        borderRadius: 4, textAlign: 'center', fontSize: 11.5,
        color: active === o.id ? v3.text : v3.textMute, fontWeight: active === o.id ? 600 : 400,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
      }}>{o.icon}{o.label}</button>
    ))}
  </div>
);

const V3OutlineRow = ({ icon, label, active, onClick, sub }) => (
  <button onClick={onClick} style={{
    all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: 4, padding: '10px 0',
    color: active ? v3.accent : v3.textMute,
    background: active ? v3.accentSoft : 'transparent',
    borderLeft: active ? `2px solid ${v3.accent}` : '2px solid transparent',
    width: '100%', boxSizing: 'border-box',
  }}>
    {icon}
    <span style={{ fontSize: 9.5, fontFamily: v3.mono, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</span>
    {sub && <span style={{ fontSize: 9, color: v3.textDim, fontFamily: v3.mono }}>{sub}</span>}
  </button>
);

const V3Studio = () => {
  const [section, setSection] = React.useState('layout');
  const [layoutMode, setLayoutMode] = React.useState('grid');
  return (
    <div style={{
      width: '100%', height: '100%', background: v3.bg, color: v3.text,
      fontFamily: v3.font, display: 'flex', flexDirection: 'column',
      fontSize: 12.5,
    }}>
      {/* Top bar */}
      <div style={{
        height: 48, display: 'flex', alignItems: 'center',
        padding: '0 14px', gap: 12, background: '#fff',
        borderBottom: `1px solid ${v3.border}`,
      }}>
        <Logo size={24}/>
        <span style={{ color: v3.textMute, fontFamily: v3.mono, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Swedign</span>
        <span style={{ color: v3.textDim }}>/</span>
        <span style={{ fontWeight: 500, fontSize: 12.5 }}>COJA Spring '26.indd</span>
        <span style={{ flex: 1 }}/>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px',
          background: v3.panelMute, borderRadius: 6, fontSize: 11, color: v3.textMute, fontFamily: v3.mono,
        }}>
          <Icons.search size={12}/> Find or run command
          <span style={{ fontSize: 9.5, padding: '1px 4px', background: '#fff', border: `1px solid ${v3.border}`, borderRadius: 3 }}>⌘K</span>
        </div>
        <span style={{ flex: 1 }}/>
        <span style={{ fontSize: 10.5, color: v3.textMute, fontFamily: v3.mono, textTransform: 'uppercase', letterSpacing: '0.05em' }}>A4 · 20p</span>
        <button style={{ all: 'unset', padding: '5px 10px', border: `1px solid ${v3.border}`, borderRadius: 5, fontSize: 11.5, cursor: 'pointer' }}>Share</button>
        <button style={{ all: 'unset', padding: '5px 12px', background: v3.text, color: '#fff', borderRadius: 5, fontSize: 11.5, fontWeight: 500, cursor: 'pointer' }}>Export</button>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Outline rail — wider, labelled icons */}
        <div style={{
          width: 64, background: v3.panel,
          borderRight: `1px solid ${v3.border}`,
          display: 'flex', flexDirection: 'column',
          paddingTop: 6,
        }}>
          <V3OutlineRow icon={<Icons.template size={18}/>} label="Tmpl" active={section==='template'} onClick={()=>setSection('template')}/>
          <V3OutlineRow icon={<Icons.database size={18}/>} label="Data" sub="47" active={section==='data'} onClick={()=>setSection('data')}/>
          <V3OutlineRow icon={<Icons.layout size={18}/>} label="Layout" active={section==='layout'} onClick={()=>setSection('layout')}/>
          <V3OutlineRow icon={<Icons.type size={18}/>} label="Type" active={section==='type'} onClick={()=>setSection('type')}/>
          <V3OutlineRow icon={<Icons.palette size={18}/>} label="Color" active={section==='color'} onClick={()=>setSection('color')}/>
          <V3OutlineRow icon={<Icons.pages size={18}/>} label="Pages" active={section==='pages'} onClick={()=>setSection('pages')}/>
          <V3OutlineRow icon={<Icons.layers size={18}/>} label="Elem" active={section==='elem'} onClick={()=>setSection('elem')}/>
          <div style={{ flex: 1 }}/>
          <V3OutlineRow icon={<Icons.brand size={18}/>} label="Brand"/>
          <V3OutlineRow icon={<Icons.settings size={18}/>} label="Setup"/>
        </div>

        {/* Detail panel — full controls visible for current section */}
        <div style={{
          width: 280, background: '#fff', borderRight: `1px solid ${v3.border}`,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 14px 10px', borderBottom: `1px solid ${v3.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.layout size={15} style={{ color: v3.textMute }}/>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Layout</span>
            <span style={{ flex: 1 }}/>
            <button style={{ all: 'unset', cursor: 'pointer', color: v3.textDim }}><Icons.more size={14}/></button>
          </div>

          <div style={{ flex: 1, overflow: 'auto' }}>
            <V3Group label="Display">
              <V3Seg active={layoutMode} onChange={setLayoutMode} options={[
                { id: 'table', label: 'Table', icon: <Icons.list size={11}/> },
                { id: 'grid', label: 'Grid', icon: <Icons.grid size={11}/> },
              ]}/>
            </V3Group>

            <V3Group label="Grid">
              <div style={{ display: 'flex', gap: 8 }}>
                <V3Field label="Per row" half>
                  <V3Input value="2" suffix="cards"/>
                </V3Field>
                <V3Field label="Gap" half>
                  <V3Input value="24" suffix="px"/>
                </V3Field>
              </div>
              <div style={{ marginTop: 10 }}>
                <V3Field label="Density">
                  <V3Seg active="normal" options={[
                    { id: 'compact', label: 'Compact' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'airy', label: 'Airy' },
                  ]}/>
                </V3Field>
              </div>
            </V3Group>

            <V3Group label="Card composition">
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
                    padding: '5px 8px', background: r.on ? v3.panelMute : 'transparent',
                    borderRadius: 4,
                    fontSize: 11.5, fontFamily: r.mono ? v3.mono : v3.font,
                    color: r.on ? v3.text : v3.textDim,
                  }}>
                    <div style={{
                      width: 9, height: 9, borderRadius: 2,
                      border: `1.5px solid ${r.on ? v3.accent : v3.textDim}`,
                      background: r.on ? v3.accent : 'transparent',
                      display: 'grid', placeItems: 'center', color: '#fff',
                    }}>{r.on && <Icons.check size={7} sw={3}/>}</div>
                    <span style={{ flex: 1, fontWeight: r.bold ? 600 : 400 }}>{r.name}</span>
                    <span style={{ fontSize: 9.5, color: v3.textDim }}>≡</span>
                  </div>
                ))}
              </div>
            </V3Group>

            <V3Group label="Featured">
              <V3Field label="Highlight">
                <V3Input value="1st in category" mono={false}/>
              </V3Field>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <V3Field label="Size mult." half>
                  <V3Input value="1.5×"/>
                </V3Field>
                <V3Field label="Position" half>
                  <V3Input value="Top-left" mono={false}/>
                </V3Field>
              </div>
            </V3Group>

            <V3Group label="Labels" divider={false}>
              <V3Seg active="caps" options={[
                { id: 'lower', label: 'name' },
                { id: 'title', label: 'Name' },
                { id: 'caps', label: 'NAME' },
              ]}/>
            </V3Group>
          </div>
        </div>

        {/* Canvas + right inspector */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', overflow: 'hidden' }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* canvas toolbar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderBottom: `1px solid ${v3.border}`, background: '#fff', fontSize: 11, color: v3.textMute, fontFamily: v3.mono }}>
              {['−','100%','+'].map((t,i)=>(<button key={i} style={{ all:'unset', cursor:'pointer', padding: '3px 7px', borderRadius: 4 }}>{t}</button>))}
              <span style={{ width: 1, height: 14, background: v3.border, margin: '0 4px' }}/>
              <button style={{ all:'unset', cursor:'pointer', padding: '3px 7px' }}>FIT</button>
              <span style={{ flex: 1 }}/>
              <span>4–5/20</span>
            </div>
            <FauxPreview columns={2}/>
          </div>

          {/* Right inspector — shows when something selected */}
          <div style={{
            width: 240, background: '#fff', borderLeft: `1px solid ${v3.border}`,
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
          }}>
            <div style={{ padding: '12px 14px 10px', borderBottom: `1px solid ${v3.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 6, height: 6, background: v3.accent, borderRadius: 1 }}/>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Selected · Name</span>
              <span style={{ flex: 1 }}/>
              <button style={{ all: 'unset', cursor: 'pointer', color: v3.textDim }}><Icons.close size={13}/></button>
            </div>
            <div style={{ flex: 1, overflow: 'auto' }}>
              <V3Group label="Type">
                <V3Field label="Font">
                  <V3Input value="Söhne" mono={false}/>
                </V3Field>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <V3Field label="Weight" half>
                    <V3Input value="Semibold" mono={false}/>
                  </V3Field>
                  <V3Field label="Size" half>
                    <V3Input value="9" suffix="pt"/>
                  </V3Field>
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <V3Field label="Tracking" half>
                    <V3Input value="0.04" suffix="em"/>
                  </V3Field>
                  <V3Field label="Leading" half>
                    <V3Input value="1.2"/>
                  </V3Field>
                </div>
              </V3Group>
              <V3Group label="Color">
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <div style={{ width: 28, height: 28, background: '#1a1a18', borderRadius: 5, border: `1px solid ${v3.border}` }}/>
                  <V3Input value="#1A1A18"/>
                </div>
              </V3Group>
              <V3Group label="Apply to" divider={false}>
                <V3Seg active="all" options={[
                  { id: 'this', label: 'This' },
                  { id: 'all', label: 'All names' },
                ]}/>
                <div style={{ fontSize: 10.5, color: v3.textMute, marginTop: 8, lineHeight: 1.45 }}>
                  Changes apply to all 47 product names in the catalog.
                </div>
              </V3Group>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

window.V3Studio = V3Studio;
