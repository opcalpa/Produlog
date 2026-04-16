const TEMPLATES = [
  { name: 'A4', width: 210, height: 297 },
  { name: 'Letter', width: 216, height: 279 },
  { name: '16:9', width: 320, height: 180 },
  { name: 'Custom', width: null, height: null },
];

export default function SizeControls({ size, onSizeChange }) {
  const { width, height, template, landscape } = size;

  function selectTemplate(t) {
    if (t.name === 'Custom') {
      onSizeChange({ ...size, template: 'Custom' });
      return;
    }
    const w = landscape ? t.height : t.width;
    const h = landscape ? t.width : t.height;
    onSizeChange({ width: w, height: h, template: t.name, landscape });
  }

  function toggleLandscape() {
    const next = !landscape;
    const tpl = TEMPLATES.find((t) => t.name === template);
    if (tpl && tpl.width) {
      const w = next ? tpl.height : tpl.width;
      const h = next ? tpl.width : tpl.height;
      onSizeChange({ width: w, height: h, template, landscape: next });
    } else {
      onSizeChange({ width: height, height: width, template, landscape: next });
    }
  }

  const btnBase =
    'flex-1 flex items-center justify-center gap-1.5 text-xs px-1 py-1 rounded border truncate';
  const btnActive = 'bg-indigo-500 text-white border-indigo-500';
  const btnInactive =
    'bg-white text-gray-600 border-gray-300 hover:bg-gray-50';

  return (
    <div>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-4 gap-1">
          {TEMPLATES.map((t) => (
            <button
              key={t.name}
              onClick={() => selectTemplate(t)}
              className={`text-xs px-1 py-1 rounded border truncate ${
                template === t.name
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
              }`}
              title={t.name}
            >
              {t.name}
            </button>
          ))}
        </div>

        {/* Orientation toggle */}
        <div className="flex gap-1">
          <button
            onClick={() => landscape && toggleLandscape()}
            className={`${btnBase} ${!landscape ? btnActive : btnInactive}`}
            title="Portrait"
          >
            <svg width="12" height="16" viewBox="0 0 12 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="0.5" y="0.5" width="11" height="15" rx="1" stroke="currentColor" strokeWidth="1" />
            </svg>
            Portrait
          </button>
          <button
            onClick={() => !landscape && toggleLandscape()}
            className={`${btnBase} ${landscape ? btnActive : btnInactive}`}
            title="Landscape"
          >
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="0.5" y="0.5" width="15" height="11" rx="1" stroke="currentColor" strokeWidth="1" />
            </svg>
            Landscape
          </button>
        </div>

        <div className="flex gap-2 items-center">
          <label className="text-xs text-gray-600">
            W
            <input
              type="number"
              value={width}
              onChange={(e) =>
                onSizeChange({
                  ...size,
                  width: Number(e.target.value),
                  template: 'Custom',
                })
              }
              className="border rounded px-1 py-0.5 text-xs w-16 ml-1"
            />
          </label>
          <span className="text-gray-400 text-xs">x</span>
          <label className="text-xs text-gray-600">
            H
            <input
              type="number"
              value={height}
              onChange={(e) =>
                onSizeChange({
                  ...size,
                  height: Number(e.target.value),
                  template: 'Custom',
                })
              }
              className="border rounded px-1 py-0.5 text-xs w-16 ml-1"
            />
          </label>
          <span className="text-gray-400 text-xs">mm</span>
        </div>
      </div>
    </div>
  );
}
