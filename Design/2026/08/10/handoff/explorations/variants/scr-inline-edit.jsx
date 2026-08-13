// Deep-dive screens — each one is an overlay/screen that sits on top of the
// V4 Simple shell. Backdrop = pointer-events:none so the overlay handles all
// interaction. Four screens:
//   1. Inline text-edit popup  (Simple mode's answer to V3's inspector)
//   2. Template browser        ("Browse all 6 templates")
//   3. Data picker             (rows × columns selection)
//   4. Brand Kit detail        (source-of-truth panel)

const sc = {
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
  blue: '#2563eb',
  okGreen: '#3a8a4a',
  warn: '#c8941f',
  scrim: 'rgba(20, 18, 14, 0.45)',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
};

// Non-interactive backdrop showing the V4 Simple shell
const Backdrop = ({ dim = true }) => (
  <>
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <V4Adaptive initialMode="simple"/>
    </div>
    {dim && <div style={{ position: 'absolute', inset: 0, background: sc.scrim, backdropFilter: 'blur(2px)' }}/>}
  </>
);

// ─────────────────────────────────────────────────────────────
// Shared primitives
// ─────────────────────────────────────────────────────────────
const Btn = ({ kind = 'ghost', children, onClick, style }) => {
  const base = {
    all: 'unset', cursor: 'pointer', padding: '8px 14px', borderRadius: 7,
    fontSize: 12.5, fontWeight: 500, display: 'inline-flex',
    alignItems: 'center', gap: 6, justifyContent: 'center', boxSizing: 'border-box',
  };
  const kinds = {
    primary: { background: sc.text, color: '#fff' },
    accent: { background: sc.accent, color: '#fff' },
    ghost: { color: sc.text, border: `1px solid ${sc.border}`, background: '#fff' },
    quiet: { color: sc.textMute, background: 'transparent' },
  };
  return <button onClick={onClick} style={{ ...base, ...kinds[kind], ...style }}>{children}</button>;
};

const PanelHead = ({ title, subtitle, onClose, badge }) => (
  <div style={{
    padding: '20px 24px 18px',
    borderBottom: `1px solid ${sc.borderSoft}`,
    display: 'flex', alignItems: 'flex-start', gap: 14,
  }}>
    <div style={{ flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
        {badge && (
          <span style={{ fontSize: 10, fontFamily: sc.mono, padding: '2px 7px', background: sc.accentSoft, color: sc.accent, borderRadius: 4, fontWeight: 500 }}>{badge}</span>
        )}
      </div>
      {subtitle && <div style={{ fontSize: 12.5, color: sc.textMute, marginTop: 4, lineHeight: 1.45 }}>{subtitle}</div>}
    </div>
    {onClose && (
      <button onClick={onClose} style={{
        all: 'unset', cursor: 'pointer', width: 30, height: 30, borderRadius: 8,
        display: 'grid', placeItems: 'center', color: sc.textMute,
        background: sc.panelMute,
      }}><Icons.close size={14}/></button>
    )}
  </div>
);

// ─────────────────────────────────────────────────────────────
// 1. Inline text-edit popup
// ─────────────────────────────────────────────────────────────
const ScrInlineEdit = () => (
  <div style={{ width: '100%', height: '100%', position: 'relative', fontFamily: sc.font, overflow: 'hidden' }}>
    <Backdrop dim={false}/>

    {/* Selection ring around the targeted text in the canvas — positioned
        over where the product name renders in the preview */}
    <div style={{
      position: 'absolute', top: 354, left: 510, width: 230, height: 18,
      border: `1.5px solid ${sc.accent}`, borderRadius: 2,
      background: 'rgba(124,92,255,0.06)',
      pointerEvents: 'none',
    }}>
      {[
        { top: -3, left: -3 }, { top: -3, right: -3 },
        { bottom: -3, left: -3 }, { bottom: -3, right: -3 },
      ].map((p, i) => (
        <div key={i} style={{
          position: 'absolute', width: 6, height: 6, background: '#fff',
          border: `1.5px solid ${sc.accent}`, borderRadius: 1, ...p,
        }}/>
      ))}
    </div>

    {/* Floating popup near the selection */}
    <div style={{
      position: 'absolute', top: 386, left: 480, width: 320,
      background: '#fff', borderRadius: 12,
      boxShadow: '0 4px 6px rgba(0,0,0,0.04), 0 12px 32px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.05)',
      padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12,
      color: sc.text, fontSize: 12.5,
    }}>
      {/* Caret pointer */}
      <div style={{
        position: 'absolute', top: -7, left: 30, width: 12, height: 12,
        background: '#fff', transform: 'rotate(45deg)',
        boxShadow: '-1px -1px 0 rgba(0,0,0,0.05)',
      }}/>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ fontSize: 11, fontFamily: sc.mono, color: sc.textMute, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Editing · Name
        </div>
        <span style={{ flex: 1 }}/>
        <button style={{ all: 'unset', cursor: 'pointer', color: sc.textDim, padding: 2 }}>
          <Icons.settings size={13}/>
        </button>
        <button style={{ all: 'unset', cursor: 'pointer', color: sc.textDim, padding: 2 }}>
          <Icons.close size={13}/>
        </button>
      </div>

      <div style={{
        padding: '7px 10px', background: sc.panelMute, borderRadius: 6,
        fontSize: 11.5, color: sc.textMute, fontFamily: sc.mono,
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <span>Söhne</span>
        <span style={{ flex: 1 }}/>
        <Icons.chev_down size={11}/>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        {[
          { l: 'Reg', w: 400 }, { l: 'Med', w: 500 }, { l: 'Semi', w: 600, active: true }, { l: 'Bold', w: 700 },
        ].map(b => (
          <button key={b.l} style={{
            all: 'unset', cursor: 'pointer', flex: 1, padding: '6px 0',
            textAlign: 'center', fontSize: 11.5, fontWeight: b.w,
            border: `1px solid ${b.active ? sc.accent : sc.border}`,
            background: b.active ? sc.accentSoft : '#fff',
            color: b.active ? sc.accent : sc.text, borderRadius: 5,
          }}>{b.l}</button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono }}>Size</div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '5px 8px', background: sc.panelMute, borderRadius: 5,
            border: `1px solid ${sc.borderSoft}`,
          }}>
            <button style={{ all: 'unset', cursor: 'pointer', color: sc.textMute, padding: '0 2px' }}>−</button>
            <span style={{ flex: 1, textAlign: 'center', fontFamily: sc.mono, fontSize: 12 }}>9</span>
            <button style={{ all: 'unset', cursor: 'pointer', color: sc.textMute, padding: '0 2px' }}>+</button>
            <span style={{ color: sc.textDim, fontSize: 11 }}>pt</span>
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono }}>Color</div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 8px', background: sc.panelMute, borderRadius: 5,
            border: `1px solid ${sc.borderSoft}`,
          }}>
            <div style={{ width: 16, height: 16, background: '#1a1a18', borderRadius: 3, border: `1px solid ${sc.border}` }}/>
            <span style={{ flex: 1, fontFamily: sc.mono, fontSize: 11.5 }}>#1A1A18</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
        {['left', 'center', 'right'].map((a, i) => (
          <button key={a} style={{
            all: 'unset', cursor: 'pointer', width: 28, height: 26,
            display: 'grid', placeItems: 'center', borderRadius: 5,
            background: i === 0 ? sc.panelMute : 'transparent',
            color: i === 0 ? sc.text : sc.textMute,
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: a === 'center' ? 'center' : (a === 'right' ? 'flex-end' : 'flex-start') }}>
              <div style={{ width: 12, height: 1.5, background: 'currentColor' }}/>
              <div style={{ width: 8, height: 1.5, background: 'currentColor' }}/>
              <div style={{ width: 12, height: 1.5, background: 'currentColor' }}/>
            </div>
          </button>
        ))}
        <span style={{ flex: 1 }}/>
        <button style={{ all: 'unset', cursor: 'pointer', fontSize: 11.5, color: sc.accent, fontFamily: sc.mono }}>
          More →
        </button>
      </div>

      {/* The key feature: scope toggle */}
      <div style={{
        background: '#fafaf7', border: `1px solid ${sc.borderSoft}`,
        borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        <div style={{ fontSize: 10.5, color: sc.textMute, fontFamily: sc.mono, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Apply to
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button style={{
            all: 'unset', cursor: 'pointer', flex: 1, padding: '7px 10px',
            background: sc.accent, color: '#fff', borderRadius: 5, fontSize: 11.5,
            textAlign: 'center', fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <Icons.check size={11} sw={2.5}/> All 47 names
          </button>
          <button style={{
            all: 'unset', cursor: 'pointer', flex: 1, padding: '7px 10px',
            background: '#fff', border: `1px solid ${sc.border}`, color: sc.text,
            borderRadius: 5, fontSize: 11.5, textAlign: 'center',
          }}>Just this</button>
        </div>
        <div style={{ fontSize: 10.5, color: sc.textMute, lineHeight: 1.45 }}>
          Default applies your change to every product name in the catalog. Switch to "Just this" for one-off edits.
        </div>
      </div>
    </div>

    {/* Caption */}
    <div style={{
      position: 'absolute', bottom: 16, right: 16, padding: '8px 12px',
      background: '#fff', borderRadius: 7, boxShadow: '0 2px 8px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.05)',
      fontSize: 11.5, color: sc.textMute, fontFamily: sc.mono, maxWidth: 280,
    }}>
      Triggered by clicking any text in the preview. Lighter than Pro mode's inspector — only the most-used props, plus the "apply to all" scope toggle.
    </div>
  </div>
);

window.ScrInlineEdit = ScrInlineEdit;
// Expose shared primitives so the other deep-dive screens can reuse them.
// Babel script files don't share scope, so we attach to window directly.
Object.assign(window, { sc, Backdrop, Btn, PanelHead });
