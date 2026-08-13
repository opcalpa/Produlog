// V1 — "Steps" — Light, novice-first wizard
// Information architecture: 5 ordered steps with progressive disclosure.
// Each step collapses to a one-line summary; active step shows controls.
// Template picker is the hero of step 1.

const v1 = {
  bg: '#f7f5f0',
  panel: '#ffffff',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  okGreen: '#3a8a4a',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

const StepCard = ({ n, title, summary, active, done, children, onClick }) => (
  <div style={{
    background: v1.panel,
    border: `1px solid ${active ? v1.accent : v1.border}`,
    borderRadius: 12,
    boxShadow: active ? '0 4px 16px rgba(124,92,255,0.08)' : 'none',
    overflow: 'hidden',
  }}>
    <button onClick={onClick} style={{
      all: 'unset', display: 'flex', alignItems: 'center', gap: 12,
      padding: '14px 16px', cursor: 'pointer', width: '100%',
      boxSizing: 'border-box',
    }}>
      <div style={{
        width: 26, height: 26, borderRadius: 999,
        background: done ? v1.okGreen : (active ? v1.accent : '#f0eee9'),
        color: (done || active) ? '#fff' : v1.textMute,
        display: 'grid', placeItems: 'center',
        fontSize: 12, fontWeight: 600, flexShrink: 0,
      }}>
        {done ? <Icons.check size={14} sw={2.5}/> : n}
      </div>
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: v1.text, marginBottom: 2 }}>{title}</div>
        {summary && !active && (
          <div style={{ fontSize: 11.5, color: v1.textMute, fontFamily: v1.mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {summary}
          </div>
        )}
      </div>
      <div style={{ color: v1.textDim, transform: active ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }}>
        <Icons.chev_right size={14}/>
      </div>
    </button>
    {active && children && (
      <div style={{ padding: '4px 16px 18px', borderTop: `1px solid ${v1.borderSoft}` }}>
        {children}
      </div>
    )}
  </div>
);

const V1Steps = () => {
  const [active, setActive] = React.useState(1);
  return (
    <div style={{
      width: '100%', height: '100%', background: v1.bg, color: v1.text,
      fontFamily: v1.font, display: 'flex', flexDirection: 'column',
      fontSize: 13,
    }}>
      {/* Top bar */}
      <div style={{
        height: 56, display: 'flex', alignItems: 'center',
        padding: '0 20px', gap: 16, background: '#fff',
        borderBottom: `1px solid ${v1.border}`,
      }}>
        <Logo size={28}/>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <span style={{ color: v1.textMute, fontFamily: v1.mono, textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.05em' }}>Swedign /</span>
          <span style={{ fontWeight: 600, color: v1.text }}>COJA Hand Wash — Spring '26</span>
        </div>
        <div style={{ flex: 1 }}/>
        <div style={{ fontSize: 11, color: v1.textMute, fontFamily: v1.mono, padding: '6px 10px', background: '#f5f3ee', borderRadius: 6 }}>
          A4 · 20 PAGES
        </div>
        <button style={{
          all: 'unset', padding: '7px 12px', borderRadius: 7, background: '#f0eee9',
          fontSize: 12, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Icons.share size={13}/> Share
        </button>
        <button style={{
          all: 'unset', padding: '7px 14px', borderRadius: 7, background: v1.text, color: '#fff',
          fontSize: 12, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Icons.download size={13}/> Export
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Wizard panel */}
        <div style={{
          width: 360, background: v1.bg, padding: '18px 16px',
          display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto',
          borderRight: `1px solid ${v1.border}`,
        }}>
          {/* Progress + AI search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 4px 6px' }}>
            <div style={{ flex: 1, height: 4, background: '#e6e3dc', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(active / 5) * 100}%`, height: '100%', background: v1.accent, transition: 'width .25s' }}/>
            </div>
            <span style={{ fontSize: 10.5, color: v1.textMute, fontFamily: v1.mono }}>{active}/5</span>
          </div>

          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
            background: '#fff', borderRadius: 9, border: `1px solid ${v1.border}`,
            color: v1.textMute, fontSize: 12.5, cursor: 'pointer',
          }}>
            <Icons.sparkle size={14} style={{ color: v1.accent }}/>
            <span>Ask AI or jump to anything…</span>
            <span style={{ marginLeft: 'auto', fontSize: 10, fontFamily: v1.mono, padding: '2px 5px', background: '#f0eee9', borderRadius: 3 }}>⌘K</span>
          </div>

          {/* Step 1 — Template */}
          <StepCard n={1} title="Choose a template"
            summary="Editorial Grid · 2 per row"
            active={active === 1} done={active > 1}
            onClick={() => setActive(active === 1 ? 0 : 1)}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
              <TemplateThumb kind="editorial" label="Editorial" selected/>
              <TemplateThumb kind="grid" label="Showcase"/>
              <TemplateThumb kind="list" label="Catalogue"/>
              <TemplateThumb kind="hero" label="Lookbook"/>
            </div>
            <button style={{
              all: 'unset', marginTop: 12, padding: '9px 12px', width: '100%',
              boxSizing: 'border-box', background: v1.text, color: '#fff',
              borderRadius: 7, fontSize: 12, fontWeight: 500, textAlign: 'center', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}>
              Browse all 6 templates <Icons.arrow_right size={12}/>
            </button>
          </StepCard>

          {/* Step 2 — Products */}
          <StepCard n={2} title="Pick products & data"
            summary="47 of 312 products · 6 columns"
            active={active === 2}
            onClick={() => setActive(active === 2 ? 0 : 2)}>
            <div style={{ marginTop: 10, padding: 12, background: '#fafaf8', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: v1.textMute, fontFamily: v1.mono, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Selection</div>
              <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 2 }}>47<span style={{ color: v1.textDim, fontSize: 14, fontWeight: 400 }}>/312</span></div>
              <div style={{ fontSize: 11.5, color: v1.textMute }}>products · category "Hands"</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
                {['Name', 'Image', 'Size', 'Scent', 'Category', 'SKU'].map(c => (
                  <span key={c} style={{ fontSize: 10.5, padding: '3px 8px', background: '#fff', border: `1px solid ${v1.border}`, borderRadius: 999, fontFamily: v1.mono }}>{c}</span>
                ))}
                <span style={{ fontSize: 10.5, padding: '3px 8px', background: '#fff', border: `1px dashed ${v1.border}`, borderRadius: 999, fontFamily: v1.mono, color: v1.textDim }}>+ add</span>
              </div>
            </div>
            <button style={{
              all: 'unset', marginTop: 10, padding: '8px 12px', width: '100%',
              boxSizing: 'border-box', background: '#fff', border: `1px solid ${v1.border}`,
              borderRadius: 7, fontSize: 12, fontWeight: 500, textAlign: 'center', cursor: 'pointer',
            }}>
              Edit selection →
            </button>
          </StepCard>

          {/* Step 3 — Layout */}
          <StepCard n={3} title="Layout"
            summary="Visual grid · 2 per row · normal density"
            active={active === 3}
            onClick={() => setActive(active === 3 ? 0 : 3)}/>

          {/* Step 4 — Brand */}
          <StepCard n={4} title="Brand"
            summary="Söhne · 3 colors · COJA logo"
            active={active === 4}
            onClick={() => setActive(active === 4 ? 0 : 4)}>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, background: '#fafaf8', borderRadius: 8 }}>
                <div style={{ width: 36, height: 36, background: v1.text, color: '#fff', borderRadius: 4, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 16 }}>C</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>COJA</div>
                  <div style={{ fontSize: 10.5, color: v1.textMute, fontFamily: v1.mono }}>From Brand Kit</div>
                </div>
                <Icons.edit size={14} style={{ color: v1.textMute }}/>
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontFamily: v1.mono, color: v1.textMute, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Colors</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {['#1a1a18','#e6e3dc','#a8946b','#7c5cff'].map(c => (
                    <div key={c} style={{ width: 28, height: 28, background: c, borderRadius: 5, border: `1px solid ${v1.border}` }}/>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontFamily: v1.mono, color: v1.textMute, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Typography</div>
                <div style={{ padding: '8px 10px', background: '#fafaf8', borderRadius: 6, fontSize: 13 }}>Söhne / Söhne Mono</div>
              </div>
            </div>
          </StepCard>

          {/* Step 5 — Pages & polish */}
          <StepCard n={5} title="Pages & polish"
            summary="A4 portrait · 20 pages · footer on"
            active={active === 5}
            onClick={() => setActive(active === 5 ? 0 : 5)}/>

          <div style={{ flex: 1 }}/>

          <button style={{
            all: 'unset', padding: '11px', textAlign: 'center', cursor: 'pointer',
            color: v1.textMute, fontSize: 11.5, border: `1px dashed ${v1.border}`,
            borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <Icons.settings size={12}/> Power mode · all controls
          </button>
        </div>

        {/* Canvas */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderBottom: `1px solid ${v1.border}`, background: '#fff', fontSize: 11, color: v1.textMute, fontFamily: v1.mono }}>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px', background: '#f5f3ee', borderRadius: 5 }}>− 100% +</button>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>FIT WIDTH</button>
            <button style={{ all:'unset', cursor:'pointer', padding: '4px 8px' }}>FIT PAGE</button>
            <span style={{ flex: 1 }}/>
            <span>Pages 4–5 of 20</span>
          </div>
          <FauxPreview columns={2}/>
        </div>
      </div>
    </div>
  );
};

window.V1Steps = V1Steps;
