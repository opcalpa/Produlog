import { useState } from 'react';
import FontPicker from './FontPicker';

function FontSelect({ value, onChange }) {
  return <FontPicker value={value} onChange={onChange} />;
}

/** Compact collapsible group within the style panel */
function StyleGroup({ id, label, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div id={id} className="border-b border-gray-100 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-between w-full py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors"
      >
        {label}
        <svg
          width="12" height="12" viewBox="0 0 16 16" fill="none"
          className={`text-gray-400 transition-transform duration-150 ${open ? '' : '-rotate-90'}`}
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && <div className="pb-3 flex flex-col gap-1.5">{children}</div>}
    </div>
  );
}

export default function DocumentStylePanel({ documentStyles, onDocumentStyleChange }) {
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });

  const isCards = s.layout === 'cards';
  const isGrid = s.layout === 'grid';
  const isEditorial = s.layout === 'editorial';
  const isCardLike = isCards || isGrid;

  return (
    <div className="flex flex-col">
      {/* Layout — always visible (not collapsible) */}
      <div className="pb-3 mb-1 border-b border-gray-100">
        <div className="flex gap-1 mb-1.5">
          {[
            { key: 'table', label: 'Table', active: !isCards && !isGrid && !isEditorial },
            { key: 'cards', label: 'Cards', active: isCards },
            { key: 'grid', label: 'Lookbook', active: isGrid },
            { key: 'editorial', label: 'Editorial', active: isEditorial },
          ].map(({ key, label, active }) => (
            <button
              key={key}
              onClick={() => set('layout', key)}
              className={`flex-1 text-xs px-2 py-1 rounded border ${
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
          <div className="flex gap-2 mt-1.5">
            <label className="text-xs text-gray-600 flex items-center gap-1 flex-1">
              {isGrid ? 'Items' : 'Cards'}/row
              <select value={s.cardsPerRow ?? 3} onChange={(e) => set('cardsPerRow', Number(e.target.value))} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1 flex-1">
              Density
              <select value={s.cardDensity ?? 'normal'} onChange={(e) => set('cardDensity', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="normal">Normal</option>
                <option value="minimal">Minimal</option>
              </select>
            </label>
          </div>
        )}
        {isCardLike && (
          <div className="flex gap-2 mt-1.5">
            <label className="text-xs text-gray-600 flex items-center gap-1 flex-1">
              Featured
              <select value={s.featuredMode ?? 'none'} onChange={(e) => set('featuredMode', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="none">None</option>
                <option value="first-in-category">1st in category</option>
                <option value="every-nth">Every Nth</option>
              </select>
            </label>
            {s.featuredMode === 'every-nth' && (
              <label className="text-xs text-gray-600 flex items-center gap-1">
                N=
                <select value={s.featuredNth ?? 5} onChange={(e) => set('featuredNth', Number(e.target.value))} className="text-xs border rounded px-1 py-0.5 w-14">
                  <option value={3}>3</option><option value={4}>4</option><option value={5}>5</option><option value={6}>6</option>
                </select>
              </label>
            )}
          </div>
        )}
      </div>

      {/* Images */}
      <StyleGroup id="style-section-images" label="Images">
        <label className="text-xs text-gray-600 flex items-center gap-2">
          {isCardLike ? 'Hero' : 'Product'}
          <input type="range" min={isCardLike ? 60 : 20} max={isCardLike ? 300 : 120}
            value={s.productImageSize ?? (isCardLike ? 140 : 40)}
            onChange={(e) => set('productImageSize', Number(e.target.value))}
            className="flex-1 accent-indigo-500" />
          <span className="w-8 text-right text-[10px] text-gray-500">{s.productImageSize ?? (isCardLike ? 140 : 40)}px</span>
        </label>
        {isCardLike && (
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Ratio
            <select value={s.productImageRatio ?? '3:4'} onChange={(e) => set('productImageRatio', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
              <option value="1:1">1:1 Square</option>
              <option value="3:4">3:4 Portrait</option>
              <option value="4:3">4:3 Landscape</option>
              <option value="16:9">16:9 Wide</option>
            </select>
          </label>
        )}
        <label className="text-xs text-gray-600 flex items-center gap-2">
          {isCardLike ? 'Column' : 'Category'}
          <input type="range" min={16} max={120} value={s.categoryImageSize ?? 32}
            onChange={(e) => set('categoryImageSize', Number(e.target.value))} className="flex-1 accent-indigo-500" />
          <span className="w-8 text-right text-[10px] text-gray-500">{s.categoryImageSize ?? 32}px</span>
        </label>
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-600 flex items-center gap-1">
            Bg
            <input type="color" value={s.productImageBg || '#f3f4f6'} onChange={(e) => set('productImageBg', e.target.value)}
              className="w-5 h-5 rounded border border-gray-300 cursor-pointer p-0.5" />
          </label>
          {(isCards || isGrid || isEditorial) && (
            <label className="text-xs text-gray-600 flex items-center gap-1 flex-1">
              Gap
              <input type="range" min={0} max={40} value={s.imageTextGap ?? 10}
                onChange={(e) => set('imageTextGap', Number(e.target.value))} className="flex-1 accent-indigo-500" />
              <span className="w-6 text-right text-[10px] text-gray-500">{s.imageTextGap ?? 10}</span>
            </label>
          )}
        </div>
      </StyleGroup>

      {/* Typography */}
      <StyleGroup id="style-section-typography" label="Typography">
        {/* Body */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 w-8 shrink-0">Body</span>
          <FontSelect value={s.fontFamily} onChange={(v) => set('fontFamily', v)} />
          <input type="number" min={8} max={24} value={s.fontSize}
            onChange={(e) => set('fontSize', Number(e.target.value))}
            className="border rounded px-1 py-0.5 text-xs w-12" />
        </div>
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 w-8 shrink-0">Head</span>
          <FontSelect value={s.headerFontFamily} onChange={(v) => set('headerFontFamily', v)} />
          <input type="number" min={8} max={24} value={s.headerFontSize}
            onChange={(e) => set('headerFontSize', Number(e.target.value))}
            className="border rounded px-1 py-0.5 text-xs w-12" />
          <label className="text-xs text-gray-500 flex items-center gap-0.5">
            <input type="checkbox" checked={s.headerBold} onChange={(e) => set('headerBold', e.target.checked)} className="rounded w-3.5 h-3.5" />
            B
          </label>
        </div>
        {/* Product name transform */}
        {isCardLike && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-400 w-8 shrink-0">Name</span>
            <select value={s.productNameTransform ?? 'none'} onChange={(e) => set('productNameTransform', e.target.value)}
              className="text-xs border rounded px-1 py-0.5 flex-1">
              <option value="none">Normal</option>
              <option value="uppercase">UPPER</option>
              <option value="capitalize">Capital</option>
            </select>
            <label className="text-xs text-gray-500 flex items-center gap-1">
              Sp
              <input type="range" min={0} max={20} value={s.productNameSpacing ?? 0}
                onChange={(e) => set('productNameSpacing', Number(e.target.value))}
                className="w-14 accent-indigo-500" />
            </label>
          </div>
        )}
      </StyleGroup>

      {/* Colors */}
      <StyleGroup id="style-section-colors" label="Colors">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.cellColor} onChange={(e) => set('cellColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Body text
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.headerColor} onChange={(e) => set('headerColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Header text
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.headerBg && s.headerBg !== 'transparent' ? s.headerBg : '#f3f4f6'}
              onChange={(e) => set('headerBg', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Header bg
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.borderColor} onChange={(e) => set('borderColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Borders
          </label>
        </div>
      </StyleGroup>

      {/* Page */}
      <StyleGroup id="style-section-page" label="Page">
        <label className="text-xs text-gray-600 flex items-center gap-2">
          Margin
          <input type="range" min={0} max={60} value={s.pageMargin ?? 24}
            onChange={(e) => set('pageMargin', Number(e.target.value))} className="flex-1 accent-indigo-500" />
          <span className="w-8 text-right text-[10px] text-gray-500">{s.pageMargin ?? 24}px</span>
        </label>
      </StyleGroup>

      {/* Category Header */}
      <StyleGroup id="style-section-group" label="Category Header">
        {(isCardLike || isEditorial) && (
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Style
            <select value={s.categoryHeaderStyle ?? 'inline'} onChange={(e) => set('categoryHeaderStyle', e.target.value)}
              className="text-xs border rounded px-1 py-0.5 flex-1">
              <option value="inline">Inline</option>
              <option value="banner">Banner</option>
              <option value="editorial">Editorial</option>
              <option value="overlay">Overlay</option>
              <option value="full-page">Full Page</option>
            </select>
          </label>
        )}
        <div className="flex items-center gap-3">
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.groupHeaderBg} onChange={(e) => set('groupHeaderBg', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Bg
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.groupHeaderColor} onChange={(e) => set('groupHeaderColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Text
          </label>
        </div>
      </StyleGroup>
    </div>
  );
}
