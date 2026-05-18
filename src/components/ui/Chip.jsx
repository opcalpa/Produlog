// Direction B primitive — compact status / metadata chip (mono caps).
// Ported from Design/20260518/handoff/components/Chip.jsx (canonical).

export function Chip({ tone = 'default', dot = false, children }) {
  // tone: 'default' | 'acid' | 'good' | 'warn'
  const cls = ['pl-chip', tone !== 'default' && tone].filter(Boolean).join(' ');
  return (
    <span className={cls}>
      {dot && <span className={'pl-dot' + (tone !== 'default' ? ' ' + tone : '')} />}
      {children}
    </span>
  );
}
