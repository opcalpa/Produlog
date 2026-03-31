import useProfileStore from '../../store/useProfileStore';

export default function MasterElementsPanel({ documentStyles, onDocumentStyleChange }) {
  const ds = documentStyles || {};
  const brandLogo = useProfileStore((s) => s.brandLogo);

  return (
    <div className="space-y-4">
      {/* Page Numbers */}
      <div>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-600 mb-2">
          <input
            type="checkbox"
            checked={ds.showPageNumbers || false}
            onChange={(e) => onDocumentStyleChange({ showPageNumbers: e.target.checked })}
            className="rounded"
          />
          Page numbers
        </label>
        {ds.showPageNumbers && (
          <div className="ml-5 space-y-2">
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">Position</label>
              <div className="flex gap-1">
                {[
                  { value: 'bottom-left', label: 'Left' },
                  { value: 'bottom-center', label: 'Center' },
                  { value: 'bottom-right', label: 'Right' },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => onDocumentStyleChange({ pageNumberPosition: value })}
                    className={`flex-1 text-[10px] py-1 rounded border ${
                      (ds.pageNumberPosition || 'bottom-center') === value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">Format</label>
              <div className="flex gap-1">
                {[
                  { value: 'number', label: '1' },
                  { value: 'dash', label: '— 1 —' },
                  { value: 'of-total', label: '1 of 5' },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => onDocumentStyleChange({ pageNumberFormat: value })}
                    className={`flex-1 text-[10px] py-1 rounded border ${
                      (ds.pageNumberFormat || 'number') === value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Header */}
      <div>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-600 mb-2">
          <input
            type="checkbox"
            checked={ds.showHeader || false}
            onChange={(e) => onDocumentStyleChange({ showHeader: e.target.checked })}
            className="rounded"
          />
          Page header
        </label>
        {ds.showHeader && (
          <div className="ml-5 space-y-2">
            <input
              type="text"
              value={ds.headerContent || ''}
              onChange={(e) => onDocumentStyleChange({ headerContent: e.target.value })}
              placeholder="Header text (e.g. brand name, catalog title)"
              className="w-full border border-gray-300 rounded px-2 py-1 text-xs"
            />
            {/* Logo in header */}
            <label className="flex items-center gap-2 text-xs text-gray-500">
              <input
                type="checkbox"
                checked={ds.headerLogoEnabled || false}
                disabled={!brandLogo}
                onChange={(e) => onDocumentStyleChange({ headerLogoEnabled: e.target.checked })}
                className="rounded"
              />
              Show logo
              {!brandLogo && (
                <span className="text-[10px] text-gray-400 italic">
                  (set in Front Page)
                </span>
              )}
            </label>
            {/* Layout */}
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">Layout</label>
              <div className="flex gap-1">
                {[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                  { value: 'space-between', label: 'Logo | Text' },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => onDocumentStyleChange({ headerLayout: value })}
                    className={`flex-1 text-[10px] py-1 rounded border ${
                      (ds.headerLayout || 'center') === value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-600 mb-2">
          <input
            type="checkbox"
            checked={ds.showFooter || false}
            onChange={(e) => onDocumentStyleChange({ showFooter: e.target.checked })}
            className="rounded"
          />
          Page footer
        </label>
        {ds.showFooter && (
          <div className="ml-5 space-y-2">
            <input
              type="text"
              value={ds.footerContent || ''}
              onChange={(e) => onDocumentStyleChange({ footerContent: e.target.value })}
              placeholder="Footer text (e.g. website, contact info)"
              className="w-full border border-gray-300 rounded px-2 py-1 text-xs"
            />
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">Layout</label>
              <div className="flex gap-1">
                {[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                  { value: 'right', label: 'Right' },
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => onDocumentStyleChange({ footerLayout: value })}
                    className={`flex-1 text-[10px] py-1 rounded border ${
                      (ds.footerLayout || 'center') === value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
