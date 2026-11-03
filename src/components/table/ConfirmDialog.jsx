import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Small centered confirm dialog for destructive / consequential table actions.
// Light app-themed card (the Tables surface is light). Supports an optional
// secondary action — used by the smart column-delete flow to offer "Hide
// instead" alongside the irreversible "Delete".
//
// Props:
//   title, message    — strings (message may be a node)
//   confirmLabel      — primary button text
//   danger            — primary button styled red + irreversible framing
//   secondaryLabel    — optional middle button (e.g. "Hide instead")
//   cancelLabel       — defaults to "Cancel"
//   field             — optional { value, placeholder }: shows a name field and
//                       passes its text to onConfirm (askText in lib/ask.js)
//   onConfirm / onSecondary / onCancel
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  secondaryLabel,
  cancelLabel = 'Avbryt',
  onConfirm,
  onSecondary,
  onCancel,
  field,
}) {
  const [text, setText] = useState(field?.value ?? '');
  const inputRef = useRef(null);
  const submit = () => onConfirm?.(field ? text : undefined);
  useEffect(() => { if (field) inputRef.current?.select(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onCancel?.();
      // A focused button already clicks on Enter; firing here too ran the action twice.
      else if (e.key === 'Enter' && e.target?.tagName !== 'BUTTON') { e.preventDefault(); submit(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel, onConfirm, text]); // eslint-disable-line react-hooks/exhaustive-deps

  // Portal to <body> so the dialog escapes the table's mono/uppercase theme,
  // its sticky/scroll stacking context, and any fixed-in-transformed-ancestor
  // trapping — it always centers cleanly in the viewport.
  return createPortal((
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: 'rgba(15,15,15,0.45)', fontFamily: 'system-ui, -apple-system, sans-serif', textTransform: 'none', letterSpacing: 'normal' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel?.(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden"
        style={{ border: '1px solid #e5e7eb' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-start gap-3">
            {danger && (
              <span className="shrink-0 mt-0.5" style={{ color: '#dc2626' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-gray-900">{title}</h3>
              {message && <p className="text-[13px] text-gray-600 mt-1.5 leading-relaxed">{message}</p>}
            </div>
          </div>
          {field && (
            <input
              ref={inputRef}
              data-dialog-field
              autoFocus
              value={text}
              placeholder={field.placeholder}
              onChange={(e) => setText(e.target.value)}
              className="mt-3 w-full px-3 py-2 text-[14px] text-gray-900 rounded-lg border border-gray-300 focus:outline-none focus:border-gray-900"
            />
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 bg-gray-50 border-t border-gray-100">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-[13px] text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {cancelLabel}
          </button>
          {secondaryLabel && (
            <button
              onClick={onSecondary}
              className="px-3 py-1.5 text-[13px] font-medium text-gray-700 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
            >
              {secondaryLabel}
            </button>
          )}
          <button
            data-dialog-confirm
            onClick={submit}
            className="px-3.5 py-1.5 text-[13px] font-semibold text-white rounded-lg transition-colors"
            style={{ background: danger ? '#dc2626' : '#111827' }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  ), document.body);
}
