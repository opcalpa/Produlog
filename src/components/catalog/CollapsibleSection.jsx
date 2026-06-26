import { useState } from 'react';

export default function CollapsibleSection({ id, title, icon, defaultOpen = false, tour, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const [hover, setHover] = useState(false);

  return (
    <div id={id} data-tour={tour} data-collapsible={open ? 'open' : 'closed'}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="flex items-center gap-2 w-full py-2 px-3 -mx-3 rounded-lg transition-colors"
        style={{ background: hover ? 'var(--bg-3)' : 'transparent' }}
      >
        {icon && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0" style={{ color: 'var(--fg-3)' }}>
            <path d={icon} />
          </svg>
        )}
        <span className="flex-1 text-left text-[13px] font-medium tracking-tight" style={{ color: 'var(--fg)' }}>{title}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          className={`shrink-0 transition-transform duration-200 ease-out ${open ? '' : '-rotate-90'}`}
          style={{ color: 'var(--fg-3)' }}
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        className="grid transition-all duration-200 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <div className="mt-2 ml-0.5">{children}</div>
        </div>
      </div>
    </div>
  );
}
