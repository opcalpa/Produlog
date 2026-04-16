import useProfileStore from '../../store/useProfileStore';

function OffsetSlider({ label, value, min, max, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-[10px] text-gray-400 w-16 shrink-0">{label}</label>
      <input type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-indigo-500" />
      <span className="text-[10px] text-gray-500 w-7 text-right">{value}px</span>
    </div>
  );
}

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
            <OffsetSlider label="Bottom offset" value={ds.pageNumberOffset ?? 8} min={0} max={40}
              onChange={(v) => onDocumentStyleChange({ pageNumberOffset: v })} />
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
            <OffsetSlider label="Top offset" value={ds.headerOffset ?? 4} min={0} max={40}
              onChange={(v) => onDocumentStyleChange({ headerOffset: v })} />
            <OffsetSlider label="Height" value={ds.headerHeight ?? 24} min={16} max={60}
              onChange={(v) => onDocumentStyleChange({ headerHeight: v })} />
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
            <OffsetSlider label="Bottom offset" value={ds.footerOffset ?? 4} min={0} max={40}
              onChange={(v) => onDocumentStyleChange({ footerOffset: v })} />
            <OffsetSlider label="Height" value={ds.footerHeight ?? 24} min={16} max={60}
              onChange={(v) => onDocumentStyleChange({ footerHeight: v })} />
          </div>
        )}
      </div>

      {/* Shared font size + color for all page elements */}
      {(ds.showHeader || ds.showFooter || ds.showPageNumbers) && (
        <div className="border-t border-gray-100 pt-3 space-y-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Element style</div>
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-gray-400 w-10 shrink-0">Size</label>
            <input type="number" min={6} max={16} value={ds.pageElementFontSize ?? 9}
              onChange={(e) => onDocumentStyleChange({ pageElementFontSize: Number(e.target.value) })}
              className="border rounded px-1 py-0.5 text-xs w-12" />
            <label className="text-[10px] text-gray-400 ml-2">Color</label>
            <input type="color" value={ds.pageElementColor || '#9ca3af'}
              onChange={(e) => onDocumentStyleChange({ pageElementColor: e.target.value })}
              className="w-4 h-4 p-0 border rounded cursor-pointer" />
          </div>
        </div>
      )}
    </div>
  );
}
