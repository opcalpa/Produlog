// Direction B primitive — boolean toggle.
// Ported from Design/20260518/handoff/components/Toggle.jsx (canonical).

export function Toggle({ on, onChange, ...props }) {
  return (
    <span
      role="switch"
      aria-checked={on}
      className={'pl-toggle' + (on ? ' on' : '')}
      onClick={() => onChange?.(!on)}
      {...props}
    />
  );
}
