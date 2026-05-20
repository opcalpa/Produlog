// Right-rail Shape inspector (B4). Direction-B, mirrors EditorInspector's
// visual language. Free shape elements live on usePageEditor's selection
// (not the role-based useCatalogSelectionStore), so CatalogPage swaps this
// in for EditorInspector when the primary selection is a shape — no double
// rail, no entangling the two selection systems. Writes go through the
// editor's existing element-update path; snapshot first for undo.

const SHAPES = [
  ['rectangle', 'M3 3h18v18H3z'],
  ['circle', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z'],
  ['triangle', 'M12 3 22 21 2 21z'],
  ['diamond', 'M12 2 22 12 12 22 2 12z'],
  ['pentagon', 'M12 2 22 9.5 18 21 6 21 2 9.5z'],
  ['hexagon', 'M7 3h10l5 9-5 9H7l-5-9z'],
  ['star', 'M12 2 14.5 9 22 9 16 14 18 21 12 17 6 21 8 14 2 9 9.5 9z'],
  ['arrow', 'M12 2 20 10 15 10 15 22 9 22 9 10 4 10z'],
  ['heart', 'M12 21C7 17 3 13 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5-4 9-9 13z'],
  ['cross', 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z'],
];

const SECT = { padding: '14px 16px', borderBottom: '1px solid var(--rule)' };
const LBL = { fontSize: 9, color: 'var(--fg-3)' };
const FIELD = { width: '100%', padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 0, outline: 'none' };
const ROW = { display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'center', gap: 8, marginBottom: 8 };

export default function ShapeInspector({ element, onUpdate, onSnapshot, onDelete, width = 280 }) {
  if (!element) return null;
  const set = (partial) => { onSnapshot?.(); onUpdate(partial); };
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

  return (
    <div className="pl-root" style={{ width, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)' }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', background: 'var(--bg-3)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>Selection · Shape</div>
        <div className="pl-mono" style={{ fontSize: 15, fontWeight: 600, color: 'var(--accent)', marginTop: 2, wordBreak: 'break-all' }}>{element.id}</div>
      </div>

      <div style={{ flex: 1, overflow: 'auto' }}>
        {/* Shape kind */}
        <div style={SECT}>
          <div className="pl-mono pl-caps" style={{ ...LBL, marginBottom: 10 }}>Shape</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
            {SHAPES.map(([name, d]) => {
              const on = (element.shape || 'rectangle') === name;
              return (
                <button
                  key={name}
                  onClick={() => set({ shape: name })}
                  title={name}
                  style={{ aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: on ? 'rgba(212,237,31,0.1)' : 'transparent', border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)') }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill={on ? 'var(--accent)' : 'var(--fg-3)'}><path d={d} /></svg>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fill + stroke */}
        <div style={SECT}>
          <div className="pl-mono pl-caps" style={{ ...LBL, marginBottom: 10 }}>Appearance</div>
          <div style={ROW}>
            <span className="pl-mono" style={LBL}>Fill</span>
            <input type="color" value={element.fill || '#3B82F6'} onChange={(e) => set({ fill: e.target.value })} style={{ ...FIELD, padding: 2, height: 28, cursor: 'pointer' }} />
          </div>
          <div style={ROW}>
            <span className="pl-mono" style={LBL}>Stroke</span>
            <input type="color" value={element.stroke || '#000000'} onChange={(e) => set({ stroke: e.target.value })} style={{ ...FIELD, padding: 2, height: 28, cursor: 'pointer' }} />
          </div>
          <div style={ROW}>
            <span className="pl-mono" style={LBL}>Border</span>
            <input type="number" min={0} max={40} value={element.strokeWidth ?? 0} onChange={(e) => set({ strokeWidth: Math.max(0, num(e.target.value)) })} style={FIELD} />
          </div>
          {(element.shape || 'rectangle') === 'rectangle' && (
            <div style={ROW}>
              <span className="pl-mono" style={LBL}>Radius</span>
              <input type="number" min={0} max={200} value={element.borderRadius ?? 0} onChange={(e) => set({ borderRadius: Math.max(0, num(e.target.value)) })} style={FIELD} />
            </div>
          )}
          <div style={ROW}>
            <span className="pl-mono" style={LBL}>Opacity</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0} max={100} value={Math.round((element.opacity ?? 1) * 100)} onChange={(e) => set({ opacity: num(e.target.value) / 100 })} style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-2)', width: 30, textAlign: 'right' }}>{Math.round((element.opacity ?? 1) * 100)}%</span>
            </div>
          </div>
        </div>

        {/* Size + position */}
        <div style={SECT}>
          <div className="pl-mono pl-caps" style={{ ...LBL, marginBottom: 10 }}>Frame</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label><span className="pl-mono" style={{ ...LBL, display: 'block', marginBottom: 4 }}>W</span><input type="number" value={Math.round(element.width ?? 0)} onChange={(e) => set({ width: Math.max(1, num(e.target.value)) })} style={FIELD} /></label>
            <label><span className="pl-mono" style={{ ...LBL, display: 'block', marginBottom: 4 }}>H</span><input type="number" value={Math.round(element.height ?? 0)} onChange={(e) => set({ height: Math.max(1, num(e.target.value)) })} style={FIELD} /></label>
            <label><span className="pl-mono" style={{ ...LBL, display: 'block', marginBottom: 4 }}>X</span><input type="number" value={Math.round(element.x ?? 0)} onChange={(e) => set({ x: num(e.target.value) })} style={FIELD} /></label>
            <label><span className="pl-mono" style={{ ...LBL, display: 'block', marginBottom: 4 }}>Y</span><input type="number" value={Math.round(element.y ?? 0)} onChange={(e) => set({ y: num(e.target.value) })} style={FIELD} /></label>
          </div>
        </div>
      </div>

      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
        <button onClick={onDelete} className="pl-mono pl-caps" style={{ width: '100%', padding: '8px 10px', fontSize: 10, border: '1px solid var(--rule-2)', color: 'var(--warn)', background: 'transparent', cursor: 'pointer' }}>
          ✕ Delete shape
        </button>
      </div>
    </div>
  );
}
