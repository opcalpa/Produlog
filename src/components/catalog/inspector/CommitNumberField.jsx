import { useEffect, useState } from 'react';
import { clampNumber } from '../../../lib/numberField';

// Ett sifferfält som väntar tills du är klar (Enter, Tab eller klick utanför) och
// håller sig inom min och max. Esc tar tillbaka värdet. En ändring = ett ångra-steg,
// eftersom onCommit bara anropas en gång per ändring.
export default function CommitNumberField({ value, min, max, onCommit, style, className, ariaLabel }) {
  const [draft, setDraft] = useState(String(value ?? ''));
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!editing) setDraft(String(value ?? '')); }, [value, editing]);

  const commit = () => {
    setEditing(false);
    const next = clampNumber(draft, min, max, value);
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <input
      type="number"
      min={min}
      max={max}
      value={editing ? draft : String(value ?? '')}
      aria-label={ariaLabel}
      onFocus={(e) => { setEditing(true); setDraft(String(value ?? '')); e.target.select(); }}
      onChange={(e) => { setEditing(true); setDraft(e.target.value); }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); e.currentTarget.blur(); }
        else if (e.key === 'Escape') { e.preventDefault(); setDraft(String(value ?? '')); setEditing(false); e.currentTarget.blur(); }
      }}
      className={className}
      style={style}
    />
  );
}
