/* Editor top app bar — Direction B (Instrument).
   Ported from Design/20260518/handoff/surfaces/editor-app.jsx (AppBar).
   Chrome-only: wrapped in .pl-root so the scoped dark reset applies here
   while the existing Tailwind editor body stays untouched. Every control
   is wired to real behavior (no dead buttons): Mode toggle drives the
   parent's mode, Export dispatches the existing produlog:open-export
   event, Present calls the parent's presentation handler. */

const I = {
  design: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /><circle cx="11" cy="11" r="2" />
    </svg>
  ),
  data: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  ),
  review: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
    </svg>
  ),
  chevron: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  play: (
    <svg width="9" height="9" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>
  ),
  download: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
};

const MODES = [
  { id: 'design', label: 'Design', icon: I.design },
  { id: 'data', label: 'Data', icon: I.data },
  { id: 'review', label: 'Review', icon: I.review },
];

function Avatar({ initial }) {
  return (
    <span className="pl-avatar sm" title={initial}>{initial}</span>
  );
}

export default function EditorAppBar({
  workspaceName,
  docName,
  onDocNameChange,
  pageCount,
  mode,
  onModeChange,
  onPresent,
  onExport,
  userInitial,
}) {
  return (
    <div
      className="pl-root"
      style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0, color: 'var(--fg)' }}
    >
      {/* Workspace */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
        <span style={{ width: 24, height: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
        <div className="pl-mono" style={{ fontSize: 11 }}>
          <div className="pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>workspace</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg)' }}>
            <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{workspaceName}</span>
            <span style={{ color: 'var(--fg-3)' }}>{I.chevron}</span>
          </div>
        </div>
      </div>

      {/* Crumb / doc name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', flex: 1, minWidth: 0 }}>
        <span className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>Catalogs /</span>
        <input
          value={docName}
          onChange={(e) => onDocNameChange?.(e.target.value)}
          spellCheck={false}
          style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', outline: 'none', border: 0, minWidth: 120, flex: '0 1 280px' }}
        />
        <span className="pl-mono pl-caps" style={{ fontSize: 9, padding: '3px 6px', border: '1px solid var(--rule)', color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>
          A4 · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
        </span>
      </div>

      {/* Mode toggle */}
      <div style={{ display: 'flex', alignItems: 'stretch', borderLeft: '1px solid var(--rule)', borderRight: '1px solid var(--rule)' }}>
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onModeChange?.(m.id)}
              className="pl-tt"
              data-tt={m.label}
              style={{
                padding: '0 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: active ? 'var(--accent)' : 'var(--fg-2)',
                background: active ? 'rgba(212,237,31,0.07)' : 'transparent',
                borderBottom: '2px solid ' + (active ? 'var(--accent)' : 'transparent'),
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              {m.icon} {m.label}
            </button>
          );
        })}
      </div>

      {/* Right actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
        <button onClick={onPresent} className="pl-btn pl-btn-caps pl-tt" data-tt="Present" style={{ fontSize: 10, color: 'var(--fg-2)' }}>
          {I.play} Present
        </button>
        <button onClick={onExport} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10, padding: '8px 14px' }}>
          {I.download} Export
        </button>
        <span style={{ width: 1, height: 22, background: 'var(--rule)', margin: '0 6px' }} />
        <Avatar initial={userInitial} />
      </div>
    </div>
  );
}
