// Direction B primitive — segmented control (pick one of 2-4 options).
// Ported from Design/20260518/handoff/components/Segmented.jsx (canonical).

export function Segmented({ value, onChange, options }) {
  return (
    <div className="pl-segmented">
      {options.map((opt) => {
        const id = typeof opt === 'string' ? opt : opt.id;
        const label = typeof opt === 'string' ? opt : opt.label;
        return (
          <button
            key={id}
            className={value === id ? 'active' : ''}
            onClick={() => onChange(id)}
            type="button"
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
