// handoff/components/Segmented.jsx
// Segmented control for picking one of 2-4 short options.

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

/* Usage:
   <Segmented value={layout} onChange={setLayout} options={['cards', 'editorial', 'grid', 'table']} />
   <Segmented value={view} onChange={setView} options={[{id: 'grid', label: '▦ Grid'}, {id: 'list', label: '≡ List'}]} />
*/
