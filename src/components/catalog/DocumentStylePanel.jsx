import { FONT_LIST } from '../../hooks/useGoogleFonts';
import FontPicker from './FontPicker';

function FontSelect({ value, onChange }) {
  return <FontPicker value={value} onChange={onChange} />;
}

export default function DocumentStylePanel({ documentStyles, onDocumentStyleChange }) {
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });

  const isCards = s.layout === 'cards';
  const isGrid = s.layout === 'grid';
  const isEditorial = s.layout === 'editorial';
  const isCardLike = isCards || isGrid;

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
                !isCards && !isGrid && !isEditorial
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
              Cards
            </button>
            <button
              onClick={() => set('layout', 'grid')}
              className={`flex-1 text-xs px-2 py-1 rounded border ${
                isGrid
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
              }`}
            >
              Lookbook
            </button>
            <button
              onClick={() => set('layout', 'editorial')}
              className={`flex-1 text-xs px-2 py-1 rounded border ${
                isEditorial
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
              }`}
            >
              Editorial
            </button>
          </div>
          {isCardLike && (
            <label className="text-xs text-gray-600 flex items-center gap-2">
              {isGrid ? 'Items' : 'Cards'} per row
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
          {isCardLike && (
            <>
              <label className="text-xs text-gray-600 flex items-center gap-2">
                Density
                <select
                  value={s.cardDensity ?? 'normal'}
                  onChange={(e) => set('cardDensity', e.target.value)}
                  className="text-xs border rounded px-1 py-1 flex-1"
                >
                  <option value="normal">Normal</option>
                  <option value="minimal">Minimal (image + name)</option>
                </select>
              </label>
              <label className="text-xs text-gray-600 flex items-center gap-2">
                Featured
                <select
                  value={s.featuredMode ?? 'none'}
                  onChange={(e) => set('featuredMode', e.target.value)}
                  className="text-xs border rounded px-1 py-1 flex-1"
                >
                  <option value="none">None</option>
                  <option value="first-in-category">First in category</option>
                  <option value="every-nth">Every Nth product</option>
                </select>
              </label>
              {s.featuredMode === 'every-nth' && (
                <label className="text-xs text-gray-600 flex items-center gap-2">
                  Every
                  <select
                    value={s.featuredNth ?? 5}
                    onChange={(e) => set('featuredNth', Number(e.target.value))}
                    className="text-xs border rounded px-1 py-1 flex-1"
                  >
                    <option value={3}>3rd</option>
                    <option value={4}>4th</option>
                    <option value={5}>5th</option>
                    <option value={6}>6th</option>
                  </select>
                </label>
              )}
            </>
          )}
        </div>

        {/* Images — shown here (near Layout) in cards/grid/editorial mode */}
        {(isCardLike || isEditorial) && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500 font-medium">Images</span>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              {isCardLike ? 'Hero' : 'Product'}
              <input
                type="range"
                min={isCardLike ? 60 : 20}
                max={isCardLike ? 300 : 120}
                value={s.productImageSize ?? (isCardLike ? 140 : 40)}
                onChange={(e) => set('productImageSize', Number(e.target.value))}
                className="flex-1 accent-indigo-500"
              />
              <span className="w-8 text-right text-[10px] text-gray-500">{s.productImageSize ?? (isCardLike ? 140 : 40)}px</span>
            </label>
            {isCardLike && (
              <label className="text-xs text-gray-600 flex items-center gap-2">
                Ratio
                <select
                  value={s.productImageRatio ?? '3:4'}
                  onChange={(e) => set('productImageRatio', e.target.value)}
                  className="text-xs border rounded px-1 py-1 flex-1"
                >
                  <option value="1:1">1:1 Square</option>
                  <option value="3:4">3:4 Portrait</option>
                  <option value="4:3">4:3 Landscape</option>
                  <option value="16:9">16:9 Wide</option>
                </select>
              </label>
            )}
            <label className="text-xs text-gray-600 flex items-center gap-2">
              {isCardLike ? 'Column' : 'Category'}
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
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Bg
              <input
                type="color"
                value={s.productImageBg || '#f3f4f6'}
                onChange={(e) => set('productImageBg', e.target.value)}
                className="w-6 h-6 rounded border border-gray-300 cursor-pointer p-0.5"
              />
              <span className="text-[10px] text-gray-400 flex-1">{s.productImageBg || '#f3f4f6'}</span>
              {s.productImageBg && s.productImageBg !== '#f3f4f6' && (
                <button onClick={() => set('productImageBg', '')} className="text-[10px] text-gray-400 hover:text-gray-600">reset</button>
              )}
            </label>
            {(isCards || isGrid || isEditorial) && (
              <label className="text-xs text-gray-600 flex items-center gap-2">
                Text gap
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={s.imageTextGap ?? 10}
                  onChange={(e) => set('imageTextGap', Number(e.target.value))}
                  className="flex-1 accent-indigo-500"
                />
                <span className="w-8 text-right text-[10px] text-gray-500">{s.imageTextGap ?? 10}px</span>
              </label>
            )}
          </div>
        )}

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
        <div id="style-section-body" className="flex flex-col gap-1.5">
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
        <div id="style-section-header" className="flex flex-col gap-1.5">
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
                value={s.headerBg && s.headerBg !== 'transparent' ? s.headerBg : '#f3f4f6'}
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

        {/* Product Name Style — text transform + letterspacing */}
        {isCardLike && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500 font-medium">Product Name</span>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Transform
              <select
                value={s.productNameTransform ?? 'none'}
                onChange={(e) => set('productNameTransform', e.target.value)}
                className="text-xs border rounded px-1 py-1 flex-1"
              >
                <option value="none">None</option>
                <option value="uppercase">UPPERCASE</option>
                <option value="capitalize">Capitalize</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Spacing
              <input
                type="range"
                min={0}
                max={20}
                value={s.productNameSpacing ?? 0}
                onChange={(e) => set('productNameSpacing', Number(e.target.value))}
                className="flex-1 accent-indigo-500"
              />
              <span className="w-10 text-right text-[10px] text-gray-500">{((s.productNameSpacing ?? 0) / 100).toFixed(2)}em</span>
            </label>
          </div>
        )}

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
        <div id="style-section-group" className="flex flex-col gap-1.5">
          <span className="text-xs text-gray-500 font-medium">Category Header</span>
          {(isCardLike || isEditorial) && (
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Style
              <select
                value={s.categoryHeaderStyle ?? 'inline'}
                onChange={(e) => set('categoryHeaderStyle', e.target.value)}
                className="text-xs border rounded px-1 py-1 flex-1"
              >
                <option value="inline">Inline</option>
                <option value="banner">Banner</option>
                <option value="editorial">Editorial</option>
                <option value="overlay">Overlay</option>
                <option value="full-page">Full Page</option>
              </select>
            </label>
          )}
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
        {/* Images — shown in table mode */}
        {!isCardLike && !isEditorial && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500 font-medium">Images</span>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Product
              <input type="range" min={20} max={120} value={s.productImageSize ?? 40}
                onChange={(e) => set('productImageSize', Number(e.target.value))} className="flex-1 accent-indigo-500" />
              <span className="w-8 text-right text-[10px] text-gray-500">{s.productImageSize ?? 40}px</span>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Category
              <input type="range" min={16} max={120} value={s.categoryImageSize ?? 32}
                onChange={(e) => set('categoryImageSize', Number(e.target.value))} className="flex-1 accent-indigo-500" />
              <span className="w-8 text-right text-[10px] text-gray-500">{s.categoryImageSize ?? 32}px</span>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
