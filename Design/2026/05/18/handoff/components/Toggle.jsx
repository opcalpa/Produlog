// handoff/components/Toggle.jsx
// Boolean toggle. Used everywhere the user flips a feature on/off.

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

/* Usage:
   <Toggle on={showHeader} onChange={setShowHeader} />
*/
