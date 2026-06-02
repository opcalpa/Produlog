import { useState } from 'react';
import FontPicker from './FontPicker';
import { pickRenderer as pickRendererImported } from '../../lib/layoutNormalize';

// R1 (left-panel cleanup): the "Per role · catalog-wide" block (Name / Price
// / Description typography rows) lived here as a duplicate of the Inspector's
// "All product names · N" path. Removed in favour of: click an element on
// canvas → Inspector adapts → toggle "All …" to write catalog-wide. See
// Design/2026/05/26/handoff/OPEN-DECISIONS.md B.1.
//
// What stays in the left panel: catalog-wide defaults that are NOT a per-
// element style (Body/Head fallback fonts, image-layout defaults, photo
// effects, page layout, table colours, category-header layout).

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

  // Layout kind derived via the canonical pickRenderer mapping so this
  // panel reacts identically whether the underlying field is a legacy
  // value ('cards'/'grid'/'editorial') or the new ('visual') with
  // itemsPerRow/labelStyle sub-fields. See src/lib/layoutNormalize.js.
  const _kind = pickRendererImported(s);
  const isCards = _kind === 'cards';
  const isGrid = _kind === 'grid';
  const isEditorial = _kind === 'editorial';
  const isCardLike = isCards || isGrid;

  return (
    <div className="flex flex-col">
      {/* Document defaults — body + head fallbacks. Per-role typography lives
          in the Inspector ("All product names · N" / "Just this"). */}
      <StyleGroup id="style-section-document-defaults" label="Document defaults" defaultOpen>
        <p className="text-[9px] text-gray-400 mb-1.5 leading-tight">
          Body / Head fonts apply to anything without a role-specific override. Click any text on the canvas to edit per-role style in the right Inspector.
        </p>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 w-8 shrink-0">Body</span>
          <div className="flex-1 min-w-0">
            <FontSelect value={s.fontFamily} onChange={(v) => set('fontFamily', v)} />
          </div>
          <input type="number" min={8} max={24} value={s.fontSize}
            onChange={(e) => set('fontSize', Number(e.target.value))}
            className="border rounded px-1 py-0.5 text-xs w-12 shrink-0" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400 w-8 shrink-0">Head</span>
          <div className="flex-1 min-w-0">
            <FontSelect value={s.headerFontFamily} onChange={(v) => set('headerFontFamily', v)} />
          </div>
          <input type="number" min={8} max={24} value={s.headerFontSize}
            onChange={(e) => set('headerFontSize', Number(e.target.value))}
            className="border rounded px-1 py-0.5 text-xs w-12 shrink-0" />
          <label className="text-xs text-gray-500 flex items-center gap-0.5">
            <input type="checkbox" checked={s.headerBold} onChange={(e) => set('headerBold', e.target.checked)} className="rounded w-3.5 h-3.5" />
            B
          </label>
        </div>
      </StyleGroup>

      {/* Images — layout sizing + treatment merged into a single group. */}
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
          <>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Ratio
              <select value={s.productImageRatio ?? '3:4'} onChange={(e) => set('productImageRatio', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="1:1">1:1 Square</option>
                <option value="3:4">3:4 Portrait</option>
                <option value="4:3">4:3 Landscape</option>
                <option value="16:9">16:9 Wide</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Background
              <select value={s.imageBgMode ?? 'solid'} onChange={(e) => set('imageBgMode', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="solid">Solid (fill frame)</option>
                <option value="transparent">Transparent (cutouts)</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Shadow
              <select value={s.imageShadow ?? 'none'} onChange={(e) => set('imageShadow', e.target.value)} className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="none">None</option>
                <option value="soft">Soft</option>
                <option value="lift">Lift</option>
                <option value="glow">Glow</option>
              </select>
            </label>
            <div className="mt-1">
              <div className="text-[10px] text-gray-400 mb-1">Focal point</div>
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-gray-500 flex items-center gap-1 flex-1">
                  X
                  <input type="range" min={0} max={100} value={s.productImageFocalX ?? 50}
                    onChange={(e) => set('productImageFocalX', Number(e.target.value))}
                    className="flex-1 accent-indigo-500" />
                </label>
                <label className="text-[10px] text-gray-500 flex items-center gap-1 flex-1">
                  Y
                  <input type="range" min={0} max={100} value={s.productImageFocalY ?? 50}
                    onChange={(e) => set('productImageFocalY', Number(e.target.value))}
                    className="flex-1 accent-indigo-500" />
                </label>
              </div>
            </div>
            <label className="text-xs text-gray-600 flex items-center gap-2 mt-1">
              <input type="checkbox" checked={s.heroFullBleed || false}
                onChange={(e) => set('heroFullBleed', e.target.checked)}
                className="rounded w-3.5 h-3.5" />
              Full bleed (no card padding)
            </label>
          </>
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
        {/* Spacing controls for card/grid layouts */}
        {isCardLike && (
          <div className="mt-2 space-y-1.5">
            <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Spacing</div>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Row gap
              <input type="range" min={0} max={60} value={s.rowGap ?? 12}
                onChange={(e) => set('rowGap', Number(e.target.value))} className="flex-1 accent-indigo-500" />
              <span className="w-6 text-right text-[10px] text-gray-500">{s.rowGap ?? 12}</span>
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-2">
              Col gap
              <input type="range" min={0} max={60} value={s.columnGap ?? 12}
                onChange={(e) => set('columnGap', Number(e.target.value))} className="flex-1 accent-indigo-500" />
              <span className="w-6 text-right text-[10px] text-gray-500">{s.columnGap ?? 12}</span>
            </label>
          </div>
        )}
        <label className="text-xs text-gray-600 flex items-center gap-2 mt-2">
          Section gap
          <input type="range" min={0} max={40} value={s.sectionSpacing ?? 16}
            onChange={(e) => set('sectionSpacing', Number(e.target.value))} className="flex-1 accent-indigo-500" />
          <span className="w-6 text-right text-[10px] text-gray-500">{s.sectionSpacing ?? 16}</span>
        </label>

        {/* Photo effects — formerly its own group. Catalog-wide image treatment. */}
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1.5">Effects</div>
          <div className="flex items-start gap-2">
            <input
              id="photos-autocutout"
              type="checkbox"
              checked={!!s.autoCutout}
              onChange={(e) => set('autoCutout', e.target.checked)}
              className="rounded w-3.5 h-3.5 mt-0.5"
            />
            <div className="flex-1 min-w-0">
              <label htmlFor="photos-autocutout" className="text-xs text-gray-700 flex items-center gap-1.5 cursor-pointer">
                Background remove
                <span
                  className="pl-mono pl-caps"
                  style={{
                    fontSize: 8, letterSpacing: 1, padding: '1px 5px',
                    background: 'var(--accent, #c4814f)', color: 'var(--bg-1, #fff)',
                    borderRadius: 3, fontWeight: 600,
                  }}
                >
                  Premium
                </span>
              </label>
              <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">
                Free preview: first 3 images. Upgrade for full catalog.
              </p>
            </div>
          </div>
          <label className="text-xs text-gray-600 flex items-center gap-2 mt-1">
            <input
              type="checkbox"
              checked={!!s.photoBW}
              onChange={(e) => set('photoBW', e.target.checked)}
              className="rounded w-3.5 h-3.5"
            />
            Black &amp; white
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-2">
            Saturation
            <input
              type="range" min={0} max={150}
              value={s.photoSaturation ?? 100}
              onChange={(e) => set('photoSaturation', Number(e.target.value))}
              className="flex-1 accent-indigo-500"
            />
            <span className="w-8 text-right text-[10px] text-gray-500">{s.photoSaturation ?? 100}%</span>
          </label>
        </div>
      </StyleGroup>

      {/* Table colors — only relevant in table-layout mode */}
      <StyleGroup id="style-section-colors" label="Table colors">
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
            <input type="color" value={s.cellBg || '#ffffff'}
              onChange={(e) => set('cellBg', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Cell bg
          </label>
          <label className="text-xs text-gray-600 flex items-center gap-1.5">
            <input type="color" value={s.borderColor} onChange={(e) => set('borderColor', e.target.value)}
              className="w-5 h-5 p-0 border rounded cursor-pointer" />
            Borders
          </label>
        </div>
        <div className="mt-2">
          <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Border style</div>
          <div className="inline-flex bg-gray-100 rounded-md p-0.5 text-[11px]">
            {[
              { value: 'cells', label: 'All cells' },
              { value: 'rows',  label: 'Rows only' },
              { value: 'none',  label: 'None' },
            ].map((opt) => {
              const active = (s.tableBorderStyle || 'cells') === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => set('tableBorderStyle', opt.value)}
                  className={`px-2.5 py-1 rounded transition-colors ${active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </StyleGroup>

      {/* Page */}
      <StyleGroup id="style-section-page" label="Page">
        <label className="text-xs text-gray-600 flex items-center gap-2">
          Margin
          <input type="range" min={0} max={60} value={s.pageMargin ?? 24}
            onChange={(e) => {
              const v = Number(e.target.value);
              // When grid gap is locked to margin, keep them in lock-step so
              // the user gets symmetric spacing without a second drag.
              if (s.gridGapLockToMargin) {
                onDocumentStyleChange({ pageMargin: v, rowGap: v, columnGap: v });
              } else {
                set('pageMargin', v);
              }
            }}
            className="flex-1 accent-indigo-500" />
          <span className="w-8 text-right text-[10px] text-gray-500">{s.pageMargin ?? 24}px</span>
        </label>

        {/* Grid gap — only meaningful for card-like layouts (Visual). Hidden
            on Table so the panel stays focused. */}
        {isCardLike && (() => {
          const pageMargin = s.pageMargin ?? 24;
          const locked = !!s.gridGapLockToMargin;
          const advanced = !!s.gridGapAdvanced;
          const rowGap = locked ? pageMargin : (s.rowGap ?? 12);
          const colGap = locked ? pageMargin : (s.columnGap ?? 12);
          return (
            <div className="mt-2 space-y-1.5">
              {!advanced && (
                <label className="text-xs text-gray-600 flex items-center gap-2">
                  Grid gap
                  <input type="range" min={0} max={60} value={rowGap}
                    disabled={locked}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      onDocumentStyleChange({ rowGap: v, columnGap: v });
                    }}
                    className={`flex-1 accent-indigo-500 ${locked ? 'opacity-50 cursor-not-allowed' : ''}`} />
                  <span className="w-8 text-right text-[10px] text-gray-500">{rowGap}px</span>
                </label>
              )}
              {advanced && (
                <>
                  <label className="text-xs text-gray-600 flex items-center gap-2">
                    Row gap
                    <input type="range" min={0} max={60} value={rowGap}
                      disabled={locked}
                      onChange={(e) => set('rowGap', Number(e.target.value))}
                      className={`flex-1 accent-indigo-500 ${locked ? 'opacity-50 cursor-not-allowed' : ''}`} />
                    <span className="w-8 text-right text-[10px] text-gray-500">{rowGap}px</span>
                  </label>
                  <label className="text-xs text-gray-600 flex items-center gap-2">
                    Col gap
                    <input type="range" min={0} max={60} value={colGap}
                      disabled={locked}
                      onChange={(e) => set('columnGap', Number(e.target.value))}
                      className={`flex-1 accent-indigo-500 ${locked ? 'opacity-50 cursor-not-allowed' : ''}`} />
                    <span className="w-8 text-right text-[10px] text-gray-500">{colGap}px</span>
                  </label>
                </>
              )}
              <div className="flex items-center gap-3 pl-1 text-[10px] text-gray-500">
                <label className="flex items-center gap-1 cursor-pointer hover:text-gray-700">
                  <input type="checkbox" checked={locked}
                    onChange={(e) => {
                      const willLock = e.target.checked;
                      if (willLock) {
                        onDocumentStyleChange({ gridGapLockToMargin: true, rowGap: pageMargin, columnGap: pageMargin });
                      } else {
                        set('gridGapLockToMargin', false);
                      }
                    }}
                    className="accent-indigo-500" />
                  Same as margin
                </label>
                <label className="flex items-center gap-1 cursor-pointer hover:text-gray-700">
                  <input type="checkbox" checked={advanced}
                    onChange={(e) => set('gridGapAdvanced', e.target.checked)}
                    className="accent-indigo-500" />
                  Different rows / cols
                </label>
              </div>
            </div>
          );
        })()}

        <label className="text-xs text-gray-600 flex items-center gap-2 mt-2">
          <input type="color" value={s.catalogBgColor || '#ffffff'}
            onChange={(e) => set('catalogBgColor', e.target.value)}
            className="w-5 h-5 p-0 border rounded cursor-pointer" />
          Page background
          {s.catalogBgColor && s.catalogBgColor !== '#ffffff' && (
            <button onClick={() => set('catalogBgColor', '#ffffff')} className="text-[10px] text-gray-400 hover:text-gray-600 ml-auto">reset</button>
          )}
        </label>
        <p className="text-[9px] text-gray-400 mt-0.5 ml-7">Template pages with their own background override this.</p>
      </StyleGroup>

      {/* Category Header — layout style only. Title / description / image
          are edited via the bottom DataDrawer (category mode) per P1d.2. */}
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
