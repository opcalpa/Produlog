import { useT } from '../../i18n/useI18n';

export default function LayoutPanel({ documentStyles, onDocumentStyleChange }) {
  const t = useT();
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });

  const isCards = s.layout === 'cards';
  const isGrid = s.layout === 'grid';
  const isEditorial = s.layout === 'editorial';
  const isCardLike = isCards || isGrid;

  return (
    <div className="flex flex-col gap-2">
      {/* Layout type picker */}
      <div className="flex gap-1">
        {[
          { key: 'table', label: t('layoutTable') || 'Table', active: !isCards && !isGrid && !isEditorial },
          { key: 'cards', label: t('layoutCards') || 'Cards', active: isCards },
          { key: 'grid', label: t('layoutLookbook') || 'Lookbook', active: isGrid },
          { key: 'editorial', label: t('layoutEditorial') || 'Editorial', active: isEditorial },
        ].map(({ key, label, active }) => (
          <button
            key={key}
            onClick={() => set('layout', key)}
            className={`flex-1 text-xs px-2 py-1.5 rounded border transition-colors ${
              active
                ? 'bg-indigo-500 text-white border-indigo-500'
                : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isCardLike && (
        <>
          <div className="flex gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1">
              <span className="w-14 shrink-0">{isGrid ? (t('items') || 'Items') : (t('cards') || 'Cards')}/row</span>
              <select value={s.cardsPerRow ?? 3} onChange={(e) => set('cardsPerRow', Number(e.target.value))} className="text-xs border rounded px-1 py-1 flex-1">
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1">
              <span className="shrink-0">{t('density') || 'Density'}</span>
              <select value={s.cardDensity ?? 'normal'} onChange={(e) => set('cardDensity', e.target.value)} className="text-xs border rounded px-1 py-1 flex-1">
                <option value="normal">{t('normal') || 'Normal'}</option>
                <option value="minimal">{t('minimal') || 'Minimal'}</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1.5 flex-1">
              <span className="shrink-0">{t('featured') || 'Featured'}</span>
              <select value={s.featuredMode ?? 'none'} onChange={(e) => set('featuredMode', e.target.value)} className="text-xs border rounded px-1 py-1 flex-1">
                <option value="none">{t('none') || 'None'}</option>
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
