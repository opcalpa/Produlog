import { useEffect, useRef } from 'react';

// Modeless right-click menu for catalog objects. Presentational only — the
// caller builds `items` ([{ label, fn, danger, disabled } | { divider:true }])
// for the right-clicked object's role. Closes on action / outside-click / Escape.
//
// `disabled` finns för att en post ibland ska SYNAS men inte gå att välja —
// "Flytta upp" på fältet som redan ligger överst. Att i stället dölja posten
// hade fått menyn att byta höjd och innehåll mellan två högerklick, vilket
// läser som att funktionen kommer och går.
export default function CatalogContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose]);
  const rows = items.filter((it) => !it.divider).length;
  const left = Math.min(x, window.innerWidth - 200);
  const top = Math.min(y, window.innerHeight - (rows * 32 + 16));
  return (
    <div ref={ref} data-catalog-menu className="pl-root pl-mono"
      style={{ position: 'fixed', top, left, zIndex: 5000, minWidth: 184, background: 'var(--bg-2)', border: '1px solid var(--rule)', boxShadow: '0 12px 32px rgba(0,0,0,0.4)', padding: 4, color: 'var(--fg)' }}>
      {items.map((it, i) => (it.divider ? (
        <div key={`d${i}`} style={{ height: 1, background: 'var(--rule)', margin: '4px 0' }} />
      ) : (
        <button key={i} onClick={() => { if (it.disabled) return; it.fn(); onClose(); }} className="pl-mono"
          disabled={!!it.disabled}
          aria-disabled={it.disabled ? 'true' : undefined}
          style={{
            display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', fontSize: 11,
            background: 'transparent', border: 0,
            cursor: it.disabled ? 'default' : 'pointer',
            opacity: it.disabled ? 0.4 : 1,
            color: it.danger ? 'var(--bad)' : 'var(--fg-2)',
          }}>
          {it.label}
        </button>
      )))}
    </div>
  );
}
