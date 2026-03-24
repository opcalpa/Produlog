import { useState } from 'react';
import { FOLDER_TYPES } from '../../store/useImageStore';

export default function ImageLibraryGuide() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="w-6 h-6 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-blue-500 hover:border-blue-300 transition-colors"
        title="How image types work"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 bg-white rounded-xl border border-gray-200 shadow-xl ring-1 ring-black/5 w-80 p-4 space-y-3">
            <h3 className="text-[13px] font-semibold text-gray-900">How Image Types Work</h3>

            <p className="text-xs text-gray-500 leading-relaxed">
              Every folder has a <strong>type</strong> that tells Produlog where to use its images.
              Images inherit their folder's type automatically.
            </p>

            <div className="space-y-2">
              {Object.entries(FOLDER_TYPES).map(([key, { label, color, description }]) => (
                <div key={key} className="flex gap-2">
                  <span className={`text-2xs px-1.5 py-0.5 rounded-md font-medium shrink-0 mt-0.5 ${color}`}>{label}</span>
                  <p className="text-2xs text-gray-400 leading-relaxed">{description}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100 pt-3 space-y-1.5">
              <p className="text-2xs text-gray-500 font-medium">Tips:</p>
              <ul className="text-2xs text-gray-400 space-y-1 list-disc pl-3.5">
                <li>Right-click any folder to change its type</li>
                <li>Drag & drop your own folders — a wizard helps you assign types</li>
                <li>Name files with SKU/product name for auto-matching</li>
                <li>You can rename and reorganize folders freely — the type is what matters</li>
              </ul>
            </div>

            <button
              onClick={() => setOpen(false)}
              className="w-full text-xs text-gray-400 hover:text-gray-600 py-1 transition-colors"
            >
              Got it
            </button>
          </div>
        </>
      )}
    </div>
  );
}
