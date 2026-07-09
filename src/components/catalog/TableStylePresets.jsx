// Exported for the Inspector's Table section (TableSurfacePanel) — the whole-
// table theme row. Each preset is a coherent surface package: header bg/text,
// cell bg/text, border, group header, fonts. Only some presets set cellBg;
// appliers must reset cellBg first so a dark preset's cell fill never
// survives into a light one.
export const PRESETS = [
  // --- Nordisk / Clean ---
  {
    id: 'nordic',
    name: 'Nordic',
    preview: { headerBg: '#fafafa', borderColor: '#e5e7eb', cellBg: '#fff' },
    styles: {
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 11,
      headerFontFamily: 'Inter, system-ui, sans-serif',
      headerFontSize: 9,
      headerBold: false,
      headerBg: '#fafafa',
      headerColor: '#9ca3af',
      cellColor: '#374151',
      borderColor: '#f3f4f6',
      groupHeaderBg: '#fafafa',
      groupHeaderColor: '#6b7280',
    },
  },
  {
    id: 'planhat',
    name: 'SaaS Clean',
    preview: { headerBg: '#ffffff', borderColor: '#e2e8f0', cellBg: '#fff' },
    styles: {
      fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
      fontSize: 11,
      headerFontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
      headerFontSize: 9,
      headerBold: true,
      headerBg: '#ffffff',
      headerColor: '#64748b',
      cellColor: '#1e293b',
      borderColor: '#f1f5f9',
      groupHeaderBg: '#f8fafc',
      groupHeaderColor: '#475569',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    preview: { headerBg: 'transparent', borderColor: '#e5e7eb', cellBg: '#fff' },
    styles: {
      fontFamily: 'DM Sans, system-ui, sans-serif',
      fontSize: 11,
      headerFontFamily: 'DM Sans, system-ui, sans-serif',
      headerFontSize: 9,
      headerBold: true,
      headerBg: 'transparent',
      headerColor: '#a1a1aa',
      cellColor: '#3f3f46',
      borderColor: '#f4f4f5',
      groupHeaderBg: '#fafafa',
      groupHeaderColor: '#71717a',
    },
  },
  // --- Luxury / Fashion ---
  {
    id: 'gucci',
    name: 'Maison',
    preview: { headerBg: '#1a1a1a', borderColor: '#c8a96e', cellBg: '#faf9f6' },
    styles: {
      fontFamily: 'Cormorant Garamond, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Cormorant Garamond, Georgia, serif',
      headerFontSize: 10,
      headerBold: false,
      headerBg: '#1a1a1a',
      headerColor: '#c8a96e',
      cellColor: '#2d2d2d',
      borderColor: '#e8e4dd',
      groupHeaderBg: '#f5f0e8',
      groupHeaderColor: '#8b7355',
    },
  },
  {
    id: 'bottega',
    name: 'Bottega',
    preview: { headerBg: '#1b3a2d', borderColor: '#2d5a43', cellBg: '#fcfcfa' },
    styles: {
      fontFamily: 'EB Garamond, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'EB Garamond, Georgia, serif',
      headerFontSize: 10,
      headerBold: false,
      headerBg: '#1b3a2d',
      headerColor: '#d4c5a9',
      cellColor: '#2c3e35',
      borderColor: '#e8ebe6',
      groupHeaderBg: '#f0f4ee',
      groupHeaderColor: '#2d5a43',
    },
  },
  {
    id: 'balenciaga',
    name: 'Avant-Garde',
    preview: { headerBg: '#000000', borderColor: '#000', cellBg: '#fff' },
    styles: {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 10,
      headerFontFamily: 'Arial, Helvetica, sans-serif',
      headerFontSize: 9,
      headerBold: true,
      headerBg: '#000000',
      headerColor: '#ffffff',
      cellColor: '#000000',
      borderColor: '#000000',
      groupHeaderBg: '#f5f5f5',
      groupHeaderColor: '#000000',
    },
  },
  {
    id: 'lv',
    name: 'Heritage',
    preview: { headerBg: '#3c2415', borderColor: '#c4a265', cellBg: '#fdf8f0' },
    styles: {
      fontFamily: 'Playfair Display, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Playfair Display, Georgia, serif',
      headerFontSize: 10,
      headerBold: false,
      headerBg: '#3c2415',
      headerColor: '#e8d5b5',
      cellColor: '#3c2415',
      borderColor: '#e2d5c3',
      groupHeaderBg: '#f7f0e5',
      groupHeaderColor: '#6b4c2e',
    },
  },
  // --- Modern / Tech ---
  {
    id: 'dark',
    name: 'Dark Mode',
    preview: { headerBg: '#18181b', borderColor: '#27272a', cellBg: '#09090b' },
    styles: {
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 11,
      headerFontFamily: 'Inter, system-ui, sans-serif',
      headerFontSize: 9,
      headerBold: true,
      headerBg: '#18181b',
      headerColor: '#a1a1aa',
      cellColor: '#d4d4d8',
      cellBg: '#09090b',
      borderColor: '#27272a',
      groupHeaderBg: '#18181b',
      groupHeaderColor: '#71717a',
    },
  },
  {
    id: 'legora',
    name: 'Editorial',
    preview: { headerBg: '#f9f8f5', borderColor: '#d6d3cc', cellBg: '#fefdfb' },
    styles: {
      fontFamily: 'Source Serif 4, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Space Grotesk, system-ui, sans-serif',
      headerFontSize: 9,
      headerBold: true,
      headerBg: '#f9f8f5',
      headerColor: '#78716c',
      cellColor: '#292524',
      borderColor: '#e7e5e4',
      groupHeaderBg: '#f5f3ef',
      groupHeaderColor: '#57534e',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    preview: { headerBg: '#0c4a6e', borderColor: '#0ea5e9', cellBg: '#f0f9ff' },
    styles: {
      fontFamily: 'Outfit, system-ui, sans-serif',
      fontSize: 11,
      headerFontFamily: 'Outfit, system-ui, sans-serif',
      headerFontSize: 10,
      headerBold: true,
      headerBg: '#0c4a6e',
      headerColor: '#e0f2fe',
      cellColor: '#0c4a6e',
      borderColor: '#e0f2fe',
      groupHeaderBg: '#f0f9ff',
      groupHeaderColor: '#0369a1',
    },
  },
  // --- Classic ---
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
    id: 'warm',
    name: 'Warm',
    preview: { headerBg: '#fef3c7', borderColor: '#fbbf24', cellBg: '#fffbeb' },
    styles: {
      fontFamily: 'Lora, Georgia, serif',
      fontSize: 11,
      headerFontFamily: 'Lora, Georgia, serif',
      headerFontSize: 10,
      headerBold: true,
      headerBg: '#fef3c7',
      headerColor: '#92400e',
      cellColor: '#451a03',
      borderColor: '#fde68a',
      groupHeaderBg: '#fef9c3',
      groupHeaderColor: '#854d0e',
    },
  },
];

function PresetSwatch({ preset, isActive, onClick }) {
  const { preview } = preset;
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-all duration-200 ${
        isActive
          ? 'ring-2 ring-indigo-500 ring-offset-2 bg-white'
          : 'border border-gray-100 hover:shadow-md hover:border-gray-200'
      }`}
      title={preset.name}
    >
      {/* Mini preview */}
      <div className="w-full h-14 rounded-md overflow-hidden border border-gray-100 flex flex-col">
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
      <div className="grid grid-cols-3 gap-2 mb-3">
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
