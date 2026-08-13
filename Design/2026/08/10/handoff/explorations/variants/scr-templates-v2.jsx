// Template gallery v2 — Gallery and Detail views.
// Renders TEMPLATES_V2 via SpreadPreview. Each template now shows its full
// design DNA: palette + type + layout.

// ─────────────────────────────────────────────────────────────
// Gallery card — one tile in the grid
// ─────────────────────────────────────────────────────────────
const GalleryCard = ({ template: t, selected, onClick }) => (
  <button onClick={onClick} style={{
    all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column',
    background: '#fff', borderRadius: 12,
    outline: `${selected ? 2 : 1}px solid ${selected ? sc.accent : sc.border}`,
    outlineOffset: selected ? -2 : -1,
    overflow: 'hidden', transition: 'outline-color .12s, transform .12s',
    boxShadow: selected ? '0 6px 20px rgba(124,92,255,0.14)' : '0 1px 0 rgba(0,0,0,0.04)',
  }}>
    {/* Spread preview area */}
    <div style={{ aspectRatio: '420 / 297', background: sc.panelMute, position: 'relative' }}>
      <SpreadPreview template={t} scale={0.62}/>
      {t.tag && (
        <span style={{
          position: 'absolute', top: 10, left: 10,
          fontSize: 9.5, fontFamily: sc.mono, padding: '2px 7px',
          background: t.tag === 'New' ? '#1a1a18' : sc.accent, color: '#fff',
          borderRadius: 3, letterSpacing: '0.05em', textTransform: 'uppercase',
          boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
        }}>{t.tag}</span>
      )}
      {selected && (
        <div style={{
          position: 'absolute', top: 10, right: 10, width: 22, height: 22,
          background: sc.accent, borderRadius: 999, display: 'grid', placeItems: 'center', color: '#fff',
          boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
        }}><Icons.check size={12} sw={2.8}/></div>
      )}
    </div>

    {/* Meta */}
    <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 3 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: sc.text }}>{t.name}</div>
          <div style={{ fontSize: 10.5, color: sc.textDim, fontFamily: sc.mono }}>{t.layout.perRow}-up</div>
        </div>
        <div style={{ fontSize: 11.5, color: sc.textMute, lineHeight: 1.4 }}>{t.tagline}</div>
      </div>

      {/* Palette + type strip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', gap: 3 }}>
          {t.palette.slice(0, 5).map(c => (
            <div key={c.hex} title={`${c.name} · ${c.hex}`} style={{
              width: 14, height: 14, background: c.hex,
              border: c.hex === '#FFFFFF' ? `1px solid ${sc.border}` : 'none',
              borderRadius: 3,
            }}/>
          ))}
        </div>
        <div style={{ width: 1, height: 14, background: sc.borderSoft }}/>
        <div style={{
          fontFamily: `"${t.type.display.font}", system-ui`,
          fontWeight: t.type.display.weight,
          fontStyle: t.type.display.italic ? 'italic' : 'normal',
          fontSize: 12, color: sc.text, flex: 1, minWidth: 0,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{t.type.display.font}</div>
      </div>

      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {t.personality.map(p => (
          <span key={p} style={{
            fontSize: 10, padding: '2px 7px', background: sc.panelMute, borderRadius: 3,
            color: sc.textMute, fontFamily: sc.mono, textTransform: 'uppercase', letterSpacing: '0.04em',
          }}>{p}</span>
        ))}
      </div>
    </div>
  </button>
);

// ─────────────────────────────────────────────────────────────
// Gallery view
// ─────────────────────────────────────────────────────────────
const TemplateGalleryV2 = ({ onPick }) => {
  const [sel, setSel] = React.useState('editorial');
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
          title="Choose a template"
          subtitle="Each template comes with a full design system — palette, typography, and layout. Click any to see the complete spec."
          badge="6 templates"
          onClose={() => {}}/>

        {/* Filter bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '14px 24px', borderBottom: `1px solid ${sc.borderSoft}`,
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '7px 12px', background: sc.panelMute, borderRadius: 7,
            flex: 1, maxWidth: 300,
          }}>
            <Icons.search size={13} style={{ color: sc.textMute }}/>
            <span style={{ fontSize: 12.5, color: sc.textDim, flex: 1 }}>Search templates or style…</span>
          </div>
          {[
            { l: 'All', n: 6, active: true },
            { l: 'Editorial', n: 2 },
            { l: 'Technical', n: 1 },
            { l: 'Heritage', n: 1 },
            { l: 'Bold', n: 1 },
            { l: 'Minimal', n: 1 },
          ].map((t) => (
            <button key={t.l} style={{
              all: 'unset', cursor: 'pointer', padding: '5px 11px',
              borderRadius: 999, fontSize: 11.5,
              background: t.active ? sc.text : 'transparent',
              color: t.active ? '#fff' : sc.textMute,
              border: t.active ? 'none' : `1px solid ${sc.border}`,
              display: 'inline-flex', alignItems: 'center', gap: 4,
            }}>{t.l}<span style={{ color: t.active ? 'rgba(255,255,255,0.5)' : sc.textDim, fontFamily: sc.mono, fontSize: 10 }}>{t.n}</span></button>
          ))}
          <span style={{ flex: 1 }}/>
          <span style={{ fontSize: 11, color: sc.textMute, fontFamily: sc.mono }}>Preview with your 47 products</span>
        </div>

        {/* Grid */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {TEMPLATES_V2.map(t => (
              <GalleryCard key={t.id} template={t} selected={sel === t.id} onClick={() => setSel(t.id)}/>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 24px', borderTop: `1px solid ${sc.borderSoft}`,
          display: 'flex', alignItems: 'center', gap: 12, background: '#fafaf8',
        }}>
          <div style={{ fontSize: 12, color: sc.textMute }}>
            <span style={{ color: sc.text, fontWeight: 500 }}>{TEMPLATES_V2.find(t => t.id === sel)?.name}</span> selected · click below to see all design details.
          </div>
          <span style={{ flex: 1 }}/>
          <Btn kind="ghost">Cancel</Btn>
          <Btn kind="primary" onClick={onPick}>View design details <Icons.arrow_right size={12}/></Btn>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Detail view — one template's full design DNA
// ─────────────────────────────────────────────────────────────
const TemplateDetail = ({ templateId = 'atelier', onBack }) => {
  const t = TEMPLATES_V2.find(x => x.id === templateId) || TEMPLATES_V2[0];
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
      <Backdrop/>

      <div style={{
        position: 'absolute', inset: '30px 50px',
        background: '#fff', borderRadius: 16,
        boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Detail header — back, title, action */}
        <div style={{
          padding: '16px 24px', borderBottom: `1px solid ${sc.borderSoft}`,
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <button onClick={onBack} style={{
            all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 10px', borderRadius: 6, background: sc.panelMute,
            fontSize: 11.5, color: sc.text,
          }}>
            <Icons.back size={13}/> All templates
          </button>
          <div style={{ flex: 1, display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>{t.name}</div>
            <div style={{ fontSize: 12.5, color: sc.textMute }}>{t.tagline}</div>
          </div>
          {t.tag && (
            <span style={{
              fontSize: 10, fontFamily: sc.mono, padding: '2px 7px',
              background: t.tag === 'New' ? '#1a1a18' : sc.accent, color: '#fff',
              borderRadius: 3, letterSpacing: '0.05em', textTransform: 'uppercase',
            }}>{t.tag}</span>
          )}
          <Btn kind="ghost">Preview fullscreen <Icons.arrow_right size={11}/></Btn>
          <Btn kind="primary">Use this template <Icons.arrow_right size={11}/></Btn>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — big spread preview */}
          <div style={{
            flex: 1.4, background: sc.panelMute,
            padding: '24px 28px', display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Preview with your data</span>
              <span style={{ flex: 1 }}/>
              <div style={{ display: 'flex', gap: 3, alignItems: 'center', fontSize: 11, color: sc.textMute, fontFamily: sc.mono }}>
                {['Cover', 'p.4–5', 'p.6–7', 'Index'].map((p, i) => (
                  <button key={p} style={{
                    all: 'unset', cursor: 'pointer', padding: '4px 10px', borderRadius: 5,
                    background: i === 1 ? '#fff' : 'transparent',
                    boxShadow: i === 1 ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    color: i === 1 ? sc.text : sc.textMute, fontWeight: i === 1 ? 500 : 400,
                  }}>{p}</button>
                ))}
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '100%', maxWidth: 720, aspectRatio: '420/297', boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }}>
                <SpreadPreview template={t} scale={1.4}/>
              </div>
            </div>
            <div style={{
              marginTop: 18, padding: '10px 14px',
              background: '#fff', borderRadius: 8, border: `1px solid ${sc.border}`,
              display: 'flex', alignItems: 'center', gap: 10,
              fontSize: 11.5, color: sc.textMute,
            }}>
              <Icons.database size={13} style={{ color: sc.accent, flexShrink: 0 }}/>
              <span>This preview uses your 47 selected products and 6 columns. Switch templates anytime — your data stays.</span>
            </div>
          </div>

          {/* RIGHT — design DNA panel */}
          <div style={{ flex: 1, borderLeft: `1px solid ${sc.borderSoft}`, overflow: 'auto', background: '#fff' }}>
            {/* Personality */}
            <div style={{ padding: '18px 22px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Personality</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {t.personality.map(p => (
                  <span key={p} style={{
                    fontSize: 11, padding: '4px 10px', background: sc.panelMute,
                    borderRadius: 999, color: sc.text, fontWeight: 500,
                  }}>{p}</span>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: sc.textMute, marginTop: 10, lineHeight: 1.5 }}>
                Best for <span style={{ color: sc.text, fontWeight: 500 }}>{t.layout.best}</span>.
              </div>
            </div>

            {/* Palette */}
            <div style={{ padding: '18px 22px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 10 }}>
                <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Palette</div>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 10.5, color: sc.textDim, fontFamily: sc.mono }}>{t.palette.length} colors</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {t.palette.map(c => (
                  <div key={c.hex} style={{
                    display: 'flex', alignItems: 'center', gap: 11,
                    padding: '7px 9px', background: '#fafaf8', borderRadius: 6, border: `1px solid ${sc.borderSoft}`,
                  }}>
                    <div style={{ width: 32, height: 32, background: c.hex, borderRadius: 4, border: c.hex === '#FFFFFF' ? `1px solid ${sc.border}` : 'none', flexShrink: 0 }}/>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 500, color: sc.text }}>{c.name}</div>
                      <div style={{ fontSize: 10.5, color: sc.textMute, lineHeight: 1.35 }}>{c.role}</div>
                    </div>
                    <span style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono }}>{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Typography */}
            <div style={{ padding: '18px 22px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 12 }}>
                <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Typography</div>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 10.5, color: sc.textDim, fontFamily: sc.mono }}>3 roles</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { role: 'Display', token: t.type.display },
                  { role: 'Body', token: t.type.body },
                  { role: 'Meta', token: t.type.meta },
                ].map(r => (
                  <div key={r.role} style={{
                    padding: '10px 12px', background: '#fafaf8', borderRadius: 6, border: `1px solid ${sc.borderSoft}`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                      <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.05em', width: 50 }}>{r.role}</div>
                      <div style={{ flex: 1, fontSize: 11.5, color: sc.text, fontWeight: 500 }}>{r.token.label}</div>
                      <div style={{ fontSize: 10.5, color: sc.textDim, fontFamily: sc.mono }}>{r.token.size}pt</div>
                    </div>
                    <div style={{
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      color: sc.text,
                    }}>
                      <TypeRender token={{ ...r.token, size: Math.min(r.token.size, 18) }}/>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Layout */}
            <div style={{ padding: '18px 22px' }}>
              <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Layout · rhythm</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { k: 'Per row', v: t.layout.perRow },
                  { k: 'Density', v: t.layout.density },
                  { k: 'Featured', v: t.layout.featured },
                  { k: 'Pages', v: t.layout.pageRange },
                ].map(d => (
                  <div key={d.k} style={{
                    padding: '8px 10px', background: '#fafaf8',
                    border: `1px solid ${sc.borderSoft}`, borderRadius: 6,
                  }}>
                    <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, marginBottom: 2 }}>{d.k}</div>
                    <div style={{ fontSize: 12, color: sc.text, fontWeight: 500 }}>{d.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Two static exports for two artboards in canvas
window.ScrTemplateGalleryV2 = () => <TemplateGalleryV2/>;
window.ScrTemplateDetail = () => <TemplateDetail templateId="atelier"/>;
window.ScrTemplateDetailBauhaus = () => <TemplateDetail templateId="bauhaus"/>;
