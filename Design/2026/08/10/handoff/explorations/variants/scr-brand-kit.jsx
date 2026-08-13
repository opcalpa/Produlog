// Brand Kit — source of truth for logo, palette, type, and spacing.
// Two-column modal: editing on the left, live "where applied" preview on
// the right with annotated callouts.

const ScrBrandKit = () => {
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
          title="Brand Kit · COJA"
          subtitle="The source of truth for typography, color, and logo. Changes here cascade to every catalog and template you create."
          badge="Workspace level"
          onClose={() => {}}/>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* LEFT — editing */}
          <div style={{ flex: 1.3, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${sc.borderSoft}`, overflow: 'auto' }}>
            {/* LOGO */}
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 22, height: 22, borderRadius: 5, background: '#1a1a18', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 11 }}>1</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Logo</div>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute }}>3 versions</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                {[
                  { name: 'Full', el: <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.03em' }}>COJA</div>, bg: '#fff' },
                  { name: 'Mark', el: <div style={{ width: 32, height: 32, background: '#1a1a18', color: '#fff', borderRadius: 5, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 16 }}>C</div>, bg: '#fff' },
                  { name: 'Reverse', el: <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.03em', color: '#fff' }}>COJA</div>, bg: '#1a1a18' },
                ].map((v, i) => (
                  <div key={i} style={{
                    background: v.bg, height: 80, borderRadius: 8, border: `1px solid ${sc.border}`,
                    display: 'grid', placeItems: 'center', position: 'relative',
                  }}>
                    {v.el}
                    <span style={{
                      position: 'absolute', top: 6, left: 8,
                      fontSize: 9.5, fontFamily: sc.mono, color: v.bg === '#1a1a18' ? '#888' : sc.textMute, textTransform: 'uppercase', letterSpacing: '0.08em',
                    }}>{v.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* COLORS */}
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 22, height: 22, borderRadius: 5, background: '#1a1a18', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 11 }}>2</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Palette</div>
                <span style={{ flex: 1 }}/>
                <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.accent, fontFamily: sc.mono, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Icons.plus size={11}/> Add
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                {[
                  { name: 'Ink', hex: '#1A1A18', role: 'Primary text · headers' },
                  { name: 'Paper', hex: '#F4F2EC', role: 'Background · cards' },
                  { name: 'Stone', hex: '#A8946B', role: 'Accent · category' },
                  { name: 'Pine', hex: '#3A5A3A', role: 'Highlight · sale' },
                ].map(c => (
                  <div key={c.name} style={{
                    border: `1px solid ${sc.border}`, borderRadius: 9,
                    background: '#fff', overflow: 'hidden',
                  }}>
                    <div style={{ background: c.hex, height: 60 }}/>
                    <div style={{ padding: '8px 10px' }}>
                      <div style={{ fontSize: 12, fontWeight: 500 }}>{c.name}</div>
                      <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, marginTop: 1 }}>{c.hex}</div>
                      <div style={{ fontSize: 10.5, color: sc.textMute, marginTop: 4, lineHeight: 1.35 }}>{c.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* TYPE */}
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 22, height: 22, borderRadius: 5, background: '#1a1a18', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 11 }}>3</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Typography</div>
                <span style={{ flex: 1 }}/>
                <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.textMute, fontFamily: sc.mono }}>Pairings →</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { role: 'Display · headlines', font: 'Söhne', sample: 'COJA Hand Wash', size: 22, weight: 600, mono: false },
                  { role: 'Body · running text', font: 'Söhne', sample: 'A foaming, plant-based hand wash with bergamot and sage.', size: 13, weight: 400, mono: false },
                  { role: 'Mono · metadata', font: 'Söhne Mono', sample: 'SKU 166070 · 250ml · €18.00', size: 11, weight: 400, mono: true },
                ].map(t => (
                  <div key={t.role} style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    padding: '10px 14px', background: '#fafaf8', borderRadius: 8,
                    border: `1px solid ${sc.borderSoft}`,
                  }}>
                    <div style={{ width: 130, flexShrink: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 500 }}>{t.font}</div>
                      <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono }}>{t.role}</div>
                    </div>
                    <div style={{
                      flex: 1, fontSize: t.size, fontWeight: t.weight, color: sc.text,
                      fontFamily: t.mono ? sc.mono : sc.font, lineHeight: 1.3, minWidth: 0,
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}>{t.sample}</div>
                    <span style={{ fontSize: 10, fontFamily: sc.mono, color: sc.textDim, flexShrink: 0 }}>{t.size}pt · {t.weight}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* DEFAULTS */}
            <div style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 22, height: 22, borderRadius: 5, background: '#1a1a18', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 11 }}>4</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Catalog defaults</div>
                <span style={{ flex: 1 }}/>
                <span style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textDim }}>Applied to every new catalog</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Page size', value: 'A4 · 210×297' },
                  { label: 'Orientation', value: 'Portrait' },
                  { label: 'Footer', value: 'cojacurtains.com' },
                  { label: 'Page numbers', value: '— N —' },
                  { label: 'Margins', value: '20 / 24 mm' },
                  { label: 'Image radius', value: '0 px' },
                ].map(d => (
                  <div key={d.label} style={{
                    padding: '8px 10px', background: '#fafaf8',
                    border: `1px solid ${sc.borderSoft}`, borderRadius: 6,
                  }}>
                    <div style={{ fontSize: 10.5, fontFamily: sc.mono, color: sc.textMute, marginBottom: 2 }}>{d.label}</div>
                    <div style={{ fontSize: 12, color: sc.text }}>{d.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT — where applied */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#fafaf8' }}>
            <div style={{ padding: '14px 20px', borderBottom: `1px solid ${sc.borderSoft}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 2 }}>Where applied</div>
              <div style={{ fontSize: 11.5, color: sc.textMute, lineHeight: 1.45 }}>Hover any element in this preview to see which brand token drives it.</div>
            </div>

            <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', position: 'relative' }}>
              {/* Page preview */}
              <div style={{
                background: '#fff', width: 280, aspectRatio: '210/297',
                boxShadow: '0 8px 24px rgba(0,0,0,0.08), 0 1px 0 rgba(0,0,0,0.05)',
                padding: '20px 22px', boxSizing: 'border-box',
                display: 'flex', flexDirection: 'column', gap: 8, position: 'relative',
              }}>
                {/* Header with logo + page meta */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '-0.03em' }}>COJA</div>
                  <div style={{ fontSize: 6, fontFamily: sc.mono, color: '#888', letterSpacing: '0.08em' }}>COJA · HANDS</div>
                </div>

                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6, color: '#1a1a18' }}>Bergamot & Sage</div>
                <div style={{ height: 90, background: '#f4f2ec', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', inset: '20% 28%', background: '#d4d2cc' }}/>
                </div>
                <div style={{ fontSize: 8, color: '#1a1a18', lineHeight: 1.4, marginTop: 4 }}>
                  A foaming, plant-based hand wash made in small batches with bergamot and sage.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                  <div style={{ fontSize: 7, fontFamily: sc.mono, color: '#666' }}><span style={{ color: '#a8946b' }}>SCENT</span>  Bergamot & Sage</div>
                  <div style={{ fontSize: 7, fontFamily: sc.mono, color: '#666' }}><span style={{ color: '#a8946b' }}>SIZE</span>  250ml</div>
                  <div style={{ fontSize: 7, fontFamily: sc.mono, color: '#666' }}><span style={{ color: '#a8946b' }}>SKU</span>  166070</div>
                </div>
                <div style={{ flex: 1 }}/>
                <div style={{ textAlign: 'center', fontSize: 6, fontFamily: sc.mono, color: '#888' }}>cojacurtains.com · — 4 —</div>

                {/* Annotation lines — pointing from each preview element to a label
                    on the right side. */}
                <svg style={{ position: 'absolute', top: 0, left: '100%', width: 140, height: '100%', overflow: 'visible' }}>
                  <g stroke="#9a9890" strokeWidth="1" fill="none">
                    <path d="M0 20 L 30 20 L 130 20"/>
                    <path d="M0 60 L 30 60 L 130 60"/>
                    <path d="M0 200 L 30 200 L 130 200"/>
                    <path d="M0 285 L 30 285 L 130 285"/>
                    <path d="M0 370 L 30 370 L 130 370"/>
                  </g>
                  {[20, 60, 200, 285, 370].map(y => (
                    <circle key={y} cx="0" cy={y} r="2.5" fill="#7c5cff"/>
                  ))}
                </svg>
              </div>

              {/* Annotation labels */}
              <div style={{ position: 'absolute', left: 'calc(50% + 154px)', top: 28, display: 'flex', flexDirection: 'column', gap: 25, fontSize: 10.5, fontFamily: sc.mono }}>
                {[
                  { y: 0, badge: 'LOGO', l: 'Mark', detail: 'Brand · Logo' },
                  { y: 12, badge: 'TYPE', l: 'Display', detail: 'Söhne · 14pt · 600' },
                  { y: 140, badge: 'COLOR', l: 'Paper', detail: '#F4F2EC' },
                  { y: 220, badge: 'COLOR', l: 'Stone', detail: '#A8946B' },
                  { y: 300, badge: 'TYPE', l: 'Mono', detail: 'Söhne Mono · 7pt' },
                ].map((a, i) => (
                  <div key={i} style={{ position: 'absolute', top: a.y, left: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 9, padding: '2px 5px', background: sc.accent, color: '#fff', borderRadius: 3, letterSpacing: '0.04em', fontFamily: sc.mono }}>{a.badge}</span>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 500, color: sc.text, fontFamily: sc.font }}>{a.l}</div>
                      <div style={{ fontSize: 10, color: sc.textMute }}>{a.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              padding: '12px 20px', borderTop: `1px solid ${sc.borderSoft}`,
              fontSize: 11.5, color: sc.textMute, lineHeight: 1.5,
            }}>
              <span style={{ color: sc.text, fontWeight: 500 }}>3 catalogs</span> currently use this Brand Kit. Edits apply when you click Save.
            </div>
          </div>
        </div>

        <div style={{
          padding: '14px 24px', borderTop: `1px solid ${sc.borderSoft}`,
          display: 'flex', alignItems: 'center', gap: 12, background: '#fafaf8',
        }}>
          <Btn kind="quiet">Duplicate kit</Btn>
          <Btn kind="quiet">Export as JSON</Btn>
          <span style={{ flex: 1 }}/>
          <Btn kind="ghost">Cancel</Btn>
          <Btn kind="primary">Save Brand Kit</Btn>
        </div>
      </div>
    </div>
  );
};

window.ScrBrandKit = ScrBrandKit;
