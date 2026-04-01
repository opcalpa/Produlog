import { useState } from 'react';

export default function CollapsibleSection({ id, title, icon, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div id={id} data-collapsible={open ? 'open' : 'closed'}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 w-full py-2 px-3 -mx-3 rounded-lg hover:bg-gray-50/80 transition-colors"
      >
        {icon && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-300 flex-shrink-0">
            <path d={icon} />
          </svg>
        )}
        <span className="flex-1 text-left text-[13px] font-medium text-gray-800 tracking-tight">{title}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          className={`shrink-0 text-gray-300 transition-transform duration-200 ease-out ${open ? '' : '-rotate-90'}`}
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
