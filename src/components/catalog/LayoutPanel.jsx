export default function LayoutPanel({ documentStyles, onDocumentStyleChange }) {
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });

  const isCards = s.layout === 'cards';
  const isGrid = s.layout === 'grid';
  const isEditorial = s.layout === 'editorial';
  const isCardLike = isCards || isGrid;

  return (
    <div className="flex flex-col gap-2">
      {/* Layout type picker */}
      <div className="grid grid-cols-4 gap-1">
        {[
          { key: 'table', label: 'Table', active: !isCards && !isGrid && !isEditorial },
          { key: 'cards', label: 'Cards', active: isCards },
          { key: 'grid', label: 'Grid', active: isGrid },
          { key: 'editorial', label: 'Editorial', active: isEditorial },
        ].map(({ key, label, active }) => (
          <button
            key={key}
            onClick={() => set('layout', key)}
            className={`text-xs px-1 py-1.5 rounded border transition-colors truncate ${
              active
                ? 'bg-indigo-500 text-white border-indigo-500'
                : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
            }`}
            title={label}
          >
            {label}
          </button>
        ))}
      </div>

      {isCardLike && (
        <>
          <div className="flex gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1 min-w-0">
              <span className="shrink-0">{isGrid ? 'Items' : 'Cards'}/row</span>
              <select value={s.cardsPerRow ?? 3} onChange={(e) => set('cardsPerRow', Number(e.target.value))} className="text-xs border rounded px-1 py-1 flex-1 min-w-0">
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1 min-w-0">
              <span className="shrink-0">Density</span>
              <select value={s.cardDensity ?? 'normal'} onChange={(e) => set('cardDensity', e.target.value)} className="text-xs border rounded px-1 py-1 flex-1 min-w-0">
                <option value="normal">Normal</option>
                <option value="minimal">Minimal</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1 min-w-0">
              <span className="shrink-0">Featured</span>
              <select value={s.featuredMode ?? 'none'} onChange={(e) => set('featuredMode', e.target.value)} className="text-xs border rounded px-1 py-1 flex-1 min-w-0">
                <option value="none">None</option>
                <option value="first-in-category">1st in category</option>
                <option value="every-nth">Every Nth</option>
              </select>
            </label>
            {s.featuredMode === 'every-nth' && (
              <label className="text-xs text-gray-600 flex items-center gap-1">
                N=
                <select value={s.featuredNth ?? 5} onChange={(e) => set('featuredNth', Number(e.target.value))} className="text-xs border rounded px-1 py-1 w-14">
                  <option value={3}>3</option><option value={4}>4</option><option value={5}>5</option><option value={6}>6</option>
                </select>
              </label>
            )}
          </div>
        </>
      )}
    </div>
  );
}
