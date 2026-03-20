const PRESETS = [
  {
    id: 'classic',
    name: 'Classic',
    preview: { headerBg: '#f3f4f6', borderColor: '#d1d5db', cellBg: '#fff' },
    styles: {
      fontFamily: 'Arial',
      fontSize: 12,
      headerFontFamily: 'Arial',
      headerFontSize: 13,
      headerBold: true,
      headerBg: '#f3f4f6',
      headerColor: '#374151',
      cellColor: '#000000',
      borderColor: '#d1d5db',
      groupHeaderBg: '#eef2ff',
      groupHeaderColor: '#3730a3',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    preview: { headerBg: 'transparent', borderColor: '#e5e7eb', cellBg: '#fff' },
    styles: {
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 11,
      headerFontFamily: 'Inter, system-ui, sans-serif',
      headerFontSize: 10,
      headerBold: true,
      headerBg: 'transparent',
      headerColor: '#9ca3af',
      cellColor: '#374151',
      borderColor: '#f3f4f6',
      groupHeaderBg: '#fafafa',
      groupHeaderColor: '#6b7280',
    },
  },
  {
    id: 'elegant',
    name: 'Elegant',
    preview: { headerBg: 'transparent', borderColor: '#e5e7eb', cellBg: '#fefefe' },
    styles: {
      fontFamily: 'Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Georgia, serif',
      headerFontSize: 10,
      headerBold: false,
      headerBg: 'transparent',
      headerColor: '#9ca3af',
      cellColor: '#1f2937',
      borderColor: '#e5e7eb',
      groupHeaderBg: '#f9fafb',
      groupHeaderColor: '#374151',
    },
  },
  {
    id: 'modern',
    name: 'Modern',
    preview: { headerBg: '#111827', borderColor: 'transparent', cellBg: '#fff' },
    styles: {
      fontFamily: 'system-ui, sans-serif',
      fontSize: 12,
      headerFontFamily: 'system-ui, sans-serif',
      headerFontSize: 11,
      headerBold: true,
      headerBg: '#111827',
      headerColor: '#ffffff',
      cellColor: '#374151',
      borderColor: '#f3f4f6',
      groupHeaderBg: '#f0fdf4',
      groupHeaderColor: '#166534',
    },
  },
  {
    id: 'luxury',
    name: 'Luxury',
    preview: { headerBg: '#1c1917', borderColor: '#d4af37', cellBg: '#fffbeb' },
    styles: {
      fontFamily: 'Didot, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Didot, Georgia, serif',
      headerFontSize: 10,
      headerBold: false,
      headerBg: '#1c1917',
      headerColor: '#d4af37',
      cellColor: '#292524',
      borderColor: '#e7e5e4',
      groupHeaderBg: '#fef3c7',
      groupHeaderColor: '#92400e',
    },
  },
  {
    id: 'bold',
    name: 'Bold',
    preview: { headerBg: '#4f46e5', borderColor: '#e0e7ff', cellBg: '#fff' },
    styles: {
      fontFamily: 'system-ui, sans-serif',
      fontSize: 12,
      headerFontFamily: 'system-ui, sans-serif',
      headerFontSize: 12,
      headerBold: true,
      headerBg: '#4f46e5',
      headerColor: '#ffffff',
      cellColor: '#1e1b4b',
      borderColor: '#e0e7ff',
      groupHeaderBg: '#eef2ff',
      groupHeaderColor: '#4338ca',
    },
  },
];

function PresetSwatch({ preset, isActive, onClick }) {
  const { preview } = preset;
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border-2 transition-all ${
        isActive
          ? 'border-indigo-500 bg-indigo-50'
          : 'border-transparent hover:border-gray-200 hover:bg-gray-50'
      }`}
      title={preset.name}
    >
      {/* Mini preview */}
      <div className="w-full h-10 rounded overflow-hidden border border-gray-200 flex flex-col">
        <div
          className="h-3 w-full"
          style={{ backgroundColor: preview.headerBg || '#f3f4f6' }}
        />
        <div className="flex-1 flex flex-col gap-px p-px" style={{ backgroundColor: preview.cellBg }}>
          <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: preview.borderColor || '#e5e7eb' }} />
          <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: preview.borderColor || '#e5e7eb', opacity: 0.5 }} />
        </div>
      </div>
      <span className="text-[10px] text-gray-600 font-medium">{preset.name}</span>
    </button>
  );
}

export default function TableStylePresets({ documentStyles, onDocumentStyleChange }) {
  const ds = documentStyles || {};

  // Determine active preset
  const activePreset = PRESETS.find((p) =>
    p.styles.headerBg === ds.headerBg &&
    p.styles.borderColor === ds.borderColor &&
    p.styles.fontFamily === ds.fontFamily
  );

  function applyPreset(preset) {
    onDocumentStyleChange(preset.styles);
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {PRESETS.map((preset) => (
          <PresetSwatch
            key={preset.id}
            preset={preset}
            isActive={activePreset?.id === preset.id}
            onClick={() => applyPreset(preset)}
          />
        ))}
      </div>

      {/* Layout toggle */}
      <div className="flex gap-1 p-0.5 bg-gray-100 rounded-lg">
        <button
          onClick={() => onDocumentStyleChange({ layout: 'table' })}
          className={`flex-1 text-xs py-1.5 rounded-md font-medium transition-colors ${
            ds.layout !== 'cards'
              ? 'bg-white text-gray-800 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Table
        </button>
        <button
          onClick={() => onDocumentStyleChange({ layout: 'cards' })}
          className={`flex-1 text-xs py-1.5 rounded-md font-medium transition-colors ${
            ds.layout === 'cards'
              ? 'bg-white text-gray-800 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Cards
        </button>
      </div>

      {ds.layout === 'cards' && (
        <div className="mt-2">
          <label className="text-xs text-gray-500 block mb-1">Cards per row</label>
          <div className="flex gap-1">
            {[2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => onDocumentStyleChange({ cardsPerRow: n })}
                className={`flex-1 text-xs py-1 rounded border ${
                  (ds.cardsPerRow ?? 3) === n
                    ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
