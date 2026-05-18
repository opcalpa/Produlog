// Direction B — right-side inspector primitives. The KEY surface for the
// Design-mode interactivity model (handoff spec 03).
// Ported from Design/20260518/handoff/components/Inspector.jsx (canonical).

import { Segmented } from './Segmented';

// Outer inspector frame
export function Inspector({ children }) {
  return (
    <aside style={{
      width: 320,
      flexShrink: 0,
      background: 'var(--bg-2)',
      borderLeft: '1px solid var(--rule)',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {children}
    </aside>
  );
}

// Header with title + optional scope toggle (spec 03)
export function InspectorHeader({ kicker, title, subtitle, scope, onScopeChange, scopeLabels }) {
  return (
    <div style={{
      padding: '14px 16px',
      borderBottom: '1px solid var(--rule)',
      background: 'var(--bg-3)',
    }}>
      <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 4 }}>
        {kicker}
      </div>
      <div className="pl-display" style={{ fontSize: 17, fontWeight: 600, color: 'var(--accent)' }}>
        {title}
      </div>
      {subtitle && (
        <div className="pl-mono pl-fg-3" style={{ fontSize: 10, marginTop: 4 }}>{subtitle}</div>
      )}

      {scope && onScopeChange && scopeLabels && (
        <div style={{ marginTop: 12, padding: 8, background: 'var(--bg)', border: '1px solid var(--rule-2)' }}>
          <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 6 }}>
            Apply changes to
          </div>
          <Segmented
            value={scope}
            onChange={onScopeChange}
            options={[
              { id: 'global',   label: scopeLabels.global },
              { id: 'override', label: scopeLabels.override },
            ]}
          />
          <div className="pl-mono pl-fg-4" style={{ fontSize: 9, marginTop: 6, lineHeight: 1.5 }}>
            {scope === 'global'
              ? 'Changes here affect every instance on every page.'
              : 'Changes here override the global style for just this element.'}
          </div>
        </div>
      )}
    </div>
  );
}

// A collapsible-style group of related controls
export function Group({ title, children }) {
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 10 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {children}
      </div>
    </div>
  );
}

// Single labelled row inside a Group
export function Row({ label, children }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr', alignItems: 'center', gap: 10 }}>
      <span className="pl-fg-3" style={{ fontSize: 11 }}>{label}</span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

// Empty-state body for when nothing is selected
export function InspectorEmpty({ children }) {
  return (
    <div style={{ padding: 20, color: 'var(--fg-2)', fontSize: 13, lineHeight: 1.6 }}>
      {children}
    </div>
  );
}
