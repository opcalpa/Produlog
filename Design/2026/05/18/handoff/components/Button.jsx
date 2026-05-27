// handoff/components/Button.jsx
// Drop-in button primitives. Requires produlog-system.css.

export function Button({ variant = 'default', size = 'md', caps = false, icon, children, ...props }) {
  const cls = [
    'pl-btn',
    variant === 'line' && 'pl-btn-line',
    variant === 'acid' && 'pl-btn-acid',
    size === 'sm' && 'pl-btn-sm',
    size === 'lg' && 'pl-btn-lg',
    caps && 'pl-btn-caps',
  ].filter(Boolean).join(' ');

  return (
    <button className={cls} {...props}>
      {icon}
      {children}
    </button>
  );
}

// Icon button (28x28 square)
export function IconButton({ active, tooltip, icon, ...props }) {
  return (
    <button
      className={'pl-iconbtn' + (active ? ' active' : '') + (tooltip ? ' pl-tt' : '')}
      data-tt={tooltip}
      {...props}
    >
      {icon}
    </button>
  );
}

/* Usage examples
   <Button variant="acid" caps>Continue →</Button>
   <Button variant="line" size="sm">Cancel</Button>
   <IconButton tooltip="Undo (⌘Z)" icon={<UndoIcon />} />
*/
