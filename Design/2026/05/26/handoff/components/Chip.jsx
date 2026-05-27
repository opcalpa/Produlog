// handoff/components/Chip.jsx
// Compact status / metadata chip. Mono caps style.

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

/* Usage:
   <Chip>A4 · 14 pages</Chip>
   <Chip tone="acid" dot>EDITING</Chip>
   <Chip tone="warn">3 open comments</Chip>
*/
