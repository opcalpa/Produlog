/* Right-side Inspector — Direction B (Instrument) scaffold.
   Ported from Design/20260518/handoff/surfaces/editor-app.jsx (Inspector).
   Phase 3 ships the static "Nothing selected" shell only so the editor
   matches the editor.html 5-region layout. Selection-aware bodies
   (text/image/card inspectors, scope toggle, override badges) are
   Phase 4 — intentionally not wired here. .pl-root for the dark reset. */

export default function EditorInspector() {
  return (
    <div
      className="pl-root"
      style={{ width: 280, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', color: 'var(--fg)' }}
    >
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>Inspector</div>
        <div className="pl-mono" style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)', marginTop: 2 }}>
          Nothing selected
        </div>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center' }}>
        <span
          style={{ width: 44, height: 44, borderRadius: '50%', border: '1.5px solid var(--rule-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-4)' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" />
          </svg>
        </span>
        <div className="pl-fg-2" style={{ fontSize: 13, fontWeight: 300, lineHeight: 1.5, maxWidth: 200 }}>
          Select an element on the page to inspect and edit it here.
        </div>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)' }}>
          Live inspector · Phase 4
        </div>
      </div>
    </div>
  );
}
