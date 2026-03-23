import { useState, useRef, useEffect } from 'react';
import { FONT_LIST } from '../../hooks/useGoogleFonts';

function FontSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const systemFonts = FONT_LIST.filter((f) => f.isSystem);
  const googleFonts = FONT_LIST.filter((f) => !f.isSystem);
  const filter = (list) =>
    search ? list.filter((f) => f.name.toLowerCase().includes(search.toLowerCase())) : list;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="text-xs border rounded px-2 py-1 w-full text-left flex items-center justify-between gap-1 hover:bg-gray-50"
        style={{ fontFamily: value }}
      >
        <span className="truncate">{FONT_LIST.find((f) => f.value === value)?.name || value}</span>
        <svg className="w-3 h-3 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-gray-200 rounded-lg shadow-xl w-64 max-h-72 overflow-hidden flex flex-col">
          <div className="p-2 border-b border-gray-100">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search fonts..."
              className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:ring-1 focus:ring-blue-300"
              autoFocus
            />
          </div>
          <div className="overflow-auto flex-1">
            {filter(systemFonts).length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50">System</div>
                {filter(systemFonts).map((f) => (
                  <button
                    key={f.value}
                    onClick={() => { onChange(f.value); setOpen(false); setSearch(''); }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 transition-colors ${value === f.value ? 'bg-blue-50' : ''}`}
                  >
                    <span className="text-xs text-gray-700">{value === f.value && '✓ '}{f.name}</span>
                    <div className="text-sm text-gray-400 truncate" style={{ fontFamily: f.value }}>AaBbCc 123</div>
                  </button>
                ))}
              </>
            )}
            {filter(googleFonts).length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50">Google</div>
                {filter(googleFonts).map((f) => (
                  <button
                    key={f.value}
                    onClick={() => { onChange(f.value); setOpen(false); setSearch(''); }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 transition-colors ${value === f.value ? 'bg-blue-50' : ''}`}
                  >
                    <span className="text-xs text-gray-700">{value === f.value && '✓ '}{f.name}</span>
                    <div className="text-sm text-gray-400 truncate" style={{ fontFamily: f.value }}>AaBbCc 123</div>
                  </button>
                ))}
              </>
            )}
            {filter(systemFonts).length === 0 && filter(googleFonts).length === 0 && (
              <div className="px-3 py-4 text-xs text-gray-400 text-center">No fonts found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentStylePanel({ documentStyles, onDocumentStyleChange }) {
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });

  const isCards = s.layout === 'cards';
  const productMin = isCards ? 60 : 20;
  const productMax = isCards ? 300 : 120;
  const productVal = s.productImageSize ?? (isCards ? 140 : 40);

  const imagesSection = (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-gray-500 font-medium">Images</span>
      <label className="text-xs text-gray-600 flex items-center gap-2">
        {isCards ? 'Hero' : 'Product'}
        <input
          type="range"
          min={productMin}
          max={productMax}
          value={productVal}
          onChange={(e) => set('productImageSize', Number(e.target.value))}
          className="flex-1 accent-indigo-500"
        />
        <span className="w-8 text-right text-[10px] text-gray-500">{productVal}px</span>
      </label>
      <label className="text-xs text-gray-600 flex items-center gap-2">
        {isCards ? 'Column' : 'Category'}
        <input
          type="range"
          min={16}
          max={120}
          value={s.categoryImageSize ?? 32}
          onChange={(e) => set('categoryImageSize', Number(e.target.value))}
          className="flex-1 accent-indigo-500"
        />
        <span className="w-8 text-right text-[10px] text-gray-500">{s.categoryImageSize ?? 32}px</span>
      </label>
    </div>
  );

  return (
    <div>
      <div className="flex flex-col gap-3">
        {/* Layout */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Layout</span>
          <div className="flex gap-1">
            <button
              onClick={() => set('layout', 'table')}
              className={`flex-1 text-xs px-2 py-1 rounded border ${
                !isCards
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
              }`}
            >
              Table
            </button>
            <button
              onClick={() => set('layout', 'cards')}
              className={`flex-1 text-xs px-2 py-1 rounded border ${
                isCards
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
              }`}
            >
              Product Cards
            </button>
          </div>
          {isCards && (
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Cards per row
              <select
                value={s.cardsPerRow ?? 3}
                onChange={(e) => set('cardsPerRow', Number(e.target.value))}
                className="text-xs border rounded px-1 py-1 flex-1"
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
          )}
        </div>

        {/* Images — shown here (near Layout) in cards mode */}
        {isCards && imagesSection}

        {/* Page margin */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Page</span>
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Margin
            <input
              type="range"
              min={0}
              max={60}
              value={s.pageMargin ?? 24}
              onChange={(e) => set('pageMargin', Number(e.target.value))}
              className="flex-1 accent-indigo-500"
            />
            <span className="w-8 text-right text-[10px] text-gray-500">{s.pageMargin ?? 24}px</span>
          </label>
        </div>

        {/* Body section */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Body</span>
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Font
            <FontSelect value={s.fontFamily} onChange={(v) => set('fontFamily', v)} />
          </label>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Size
              <input
                type="number"
                min={8}
                max={24}
                value={s.fontSize}
                onChange={(e) => set('fontSize', Number(e.target.value))}
                className="border rounded px-1 py-0.5 text-xs w-14"
              />
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Color
              <input
                type="color"
                value={s.cellColor}
                onChange={(e) => set('cellColor', e.target.value)}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Header section */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Header</span>
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Font
            <FontSelect value={s.headerFontFamily} onChange={(v) => set('headerFontFamily', v)} />
          </label>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Size
              <input
                type="number"
                min={8}
                max={24}
                value={s.headerFontSize}
                onChange={(e) => set('headerFontSize', Number(e.target.value))}
                className="border rounded px-1 py-0.5 text-xs w-14"
              />
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1">
              <input
                type="checkbox"
                checked={s.headerBold}
                onChange={(e) => set('headerBold', e.target.checked)}
                className="rounded"
              />
              Bold
            </label>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Bg
              <input
                type="color"
                value={s.headerBg}
                onChange={(e) => set('headerBg', e.target.value)}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Text
              <input
                type="color"
                value={s.headerColor}
                onChange={(e) => set('headerColor', e.target.value)}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Border */}
        <label className="text-xs text-gray-600 flex items-center gap-2">
          Border Color
          <input
            type="color"
            value={s.borderColor}
            onChange={(e) => set('borderColor', e.target.value)}
            className="w-6 h-6 p-0 border rounded cursor-pointer"
          />
        </label>

        {/* Group header section */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Group Header</span>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Bg
              <input
                type="color"
                value={s.groupHeaderBg}
                onChange={(e) => set('groupHeaderBg', e.target.value)}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1">
              Text
              <input
                type="color"
                value={s.groupHeaderColor}
                onChange={(e) => set('groupHeaderColor', e.target.value)}
                className="w-6 h-6 p-0 border rounded cursor-pointer"
              />
            </label>
          </div>
        </div>
        {/* Images — shown here (at bottom) in table mode */}
        {!isCards && imagesSection}
      </div>
    </div>
  );
}
