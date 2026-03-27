import { useState } from 'react';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';

export default function TemplatePickerPanel({ onApply, documentStyles }) {
  const [activeId, setActiveId] = useState(null);

  function handleApply(template) {
    setActiveId(template.id);
    const mapped = mapTemplateToDocumentStyles(template);
    onApply(mapped);
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {CATALOG_TEMPLATES.map((t) => {
        const isActive = activeId === t.id;
        return (
          <button
            key={t.id}
            onClick={() => handleApply(t)}
            className={`group relative flex flex-col rounded-xl border-2 overflow-hidden text-left transition-all duration-200 hover:shadow-md ${
              isActive
                ? 'border-indigo-500 shadow-md ring-2 ring-indigo-200'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            {/* Gradient preview swatch */}
            <div
              className="h-16 w-full flex-shrink-0"
              style={{ background: t.preview }}
            />

            {/* Template info */}
            <div className="px-2.5 py-2 flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span className={`text-[11px] font-semibold leading-tight ${
                  isActive ? 'text-indigo-700' : 'text-gray-800'
                }`}>
                  {t.name}
                </span>
                {isActive && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="text-indigo-500 flex-shrink-0">
                    <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <span className="text-[10px] text-gray-400 leading-snug line-clamp-2">
                {t.description}
              </span>
            </div>

            {/* Hover overlay */}
            <div className="absolute inset-0 bg-indigo-500/0 group-hover:bg-indigo-500/5 transition-colors pointer-events-none rounded-xl" />
          </button>
        );
      })}
    </div>
  );
}
