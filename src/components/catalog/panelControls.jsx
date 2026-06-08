/* Shared Direction-B panel primitives.
   Extracted from EditorInspector.jsx so the right-side Inspector AND the
   left-menu Design/Content panels render pixel-identical controls from a
   single source of truth (avoids the look-drift that duplicated constants
   produced — e.g. 78px vs 70px label columns, 'number' vs 'plain' enums).

   Pure / presentational — no store coupling. The label column, field box,
   font-picker trigger and the Chrome* row controls all live here; both the
   Inspector and the left panel import them. New shared primitives the left
   panel needs but the Inspector lacked — ChromeSelect, PanelGroup — are
   added here too (the Inspector can adopt them later). */

import ColorField from './ColorField';

// Row layout shared by every labelled control: a fixed label column + control.
export const ROW = { display: 'grid', gridTemplateColumns: '78px 1fr', alignItems: 'center', gap: 8, marginBottom: 8 };
export const LABEL = { fontSize: 9, color: 'var(--fg-3)' };
export const FIELD = {
  width: '100%', padding: '6px 8px', fontSize: 11, background: 'var(--bg-3)',
  color: 'var(--fg)', border: '1px solid var(--rule-2)', borderRadius: 0,
};
// Dark-inspector trigger for the font-preview FontPicker (its popup stays the
// same light list everywhere, so the picker reads identically across surfaces).
export const FONT_TRIGGER = { ...FIELD, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, cursor: 'pointer', textAlign: 'left' };
// Section sub-header inside a panel body (mono-caps, used with className "pl-mono pl-caps").
export const CHROME_HEAD = { fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' };

export function ChromeSlider({ label, value, min, max, step = 1, suffix = 'px', onChange, disabled = false }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ flex: 1, accentColor: 'var(--accent)', opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }} />
        <span className="pl-mono" style={{ fontSize: 11, width: 44, textAlign: 'right' }}>{value}{suffix}</span>
      </div>
    </div>
  );
}

export function ChromeToggle({ label, on, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <button onClick={() => onChange(!on)} className="pl-mono pl-caps"
        style={{
          width: 48, height: 26, fontSize: 9, cursor: 'pointer',
          background: on ? 'var(--accent)' : 'transparent',
          color: on ? 'var(--bg)' : 'var(--fg-2)',
          border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
        }}>{on ? 'On' : 'Off'}</button>
    </div>
  );
}

export function ChromeSeg({ label, value, options, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {options.map((o) => (
          <button key={o.value} onClick={() => onChange(o.value)} className="pl-mono"
            title={o.title || o.label}
            style={{
              flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
              background: value === o.value ? 'var(--accent)' : 'transparent',
              color: value === o.value ? 'var(--bg)' : 'var(--fg-3)',
              border: '1px solid ' + (value === o.value ? 'var(--accent)' : 'var(--rule-2)'),
            }}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

export function ChromeColor({ label, value, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ColorField value={value} onChange={onChange} title={label} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{value}</span>
      </div>
    </div>
  );
}

export function ChromeText({ label, value, placeholder, onChange }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <span className="pl-mono pl-caps" style={{ ...LABEL, display: 'block', marginBottom: 4 }}>{label}</span>
      <input type="text" value={value || ''} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} style={FIELD} />
    </div>
  );
}

// FIELD-styled <select> in a ROW — the left panel has many dropdowns
// (ratio / shadow / density / placement / category-header style) that were
// raw Tailwind <select>s. options: [{ value, label }].
export function ChromeSelect({ label, value, options, onChange }) {
  return (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="pl-mono" style={{ ...FIELD, cursor: 'pointer' }}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// Lightweight section sub-header for grouping rows inside a panel body.
export function PanelGroup({ title, children }) {
  return (
    <div>
      {title ? <div className="pl-mono pl-caps" style={CHROME_HEAD}>{title}</div> : null}
      {children}
    </div>
  );
}
