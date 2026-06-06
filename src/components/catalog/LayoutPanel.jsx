import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';

// User-facing layout has two choices: Table (data-first) and Visual
// (image-first). Visual covers everything that used to be three separate
// modes (Cards / Grid / Editorial) via two sub-controls:
//   • Items per row — 1 = editorial hero, 2-6 = grid/cards density
//   • Label style   — Inline ("Name: X") vs Caps ("NAME X")
// The renderer still uses the underlying PreviewCards/Grid/Editorial
// components; layoutNormalize.pickRenderer maps the new model to them.

export default function LayoutPanel({
  documentStyles,
  onDocumentStyleChange,
  categoryColumns = [],
  groupBy,
  onGroupByChange,
}) {
  const t = useT();
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });
  const setMany = (patch) => onDocumentStyleChange(patch);

  const n = normalizeLayout(s);
  const isVisual = n.layout === 'visual';
  const isTable = n.layout === 'table';

  return (
    <div className="flex flex-col gap-2">
      {/* Top-level: Table vs Visual */}
      <div className="grid grid-cols-2 gap-1">
        {[
          { key: 'table',  label: 'Table',  desc: 'Data-first rows' },
          { key: 'visual', label: 'Visual', desc: 'Image-first grid' },
        ].map(({ key, label, desc }) => {
          const active = n.layout === key;
          return (
            <button
              key={key}
              onClick={() => setMany(applyLayoutChoice(s, key))}
              className={`text-xs px-2 py-1.5 rounded border transition-colors text-left ${
                active
                  ? 'bg-indigo-500 text-white border-indigo-500'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
              }`}
              title={desc}
            >
              <div className="font-medium">{label}</div>
              <div className={`text-[10px] mt-0.5 ${active ? 'text-white/80' : 'text-gray-400'}`}>{desc}</div>
            </button>
          );
        })}
      </div>

      {/* Visual sub-controls */}
      {isVisual && (
        <>
          {/* Items per row — slider so 1 (editorial hero) flows into 6
              (dense grid) on a single intuitive scale instead of three
              discrete preset names. */}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-gray-600 shrink-0">Per row</span>
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={n.itemsPerRow}
              onChange={(e) => set('cardsPerRow', Number(e.target.value))}
              className="flex-1"
            />
            <span className="text-xs font-medium text-gray-700 w-4 text-right tabular-nums">{n.itemsPerRow}</span>
          </div>
          {n.itemsPerRow === 1 && (
            <p className="text-[10px] text-gray-400 leading-tight -mt-1">
              One item per page — editorial hero presentation.
            </p>
          )}

          {/* Label style — controls how product fields render (Inline /
              Caps). Hidden when itemsPerRow=1 since the editorial layout
              always uses caps labels by current convention. */}
          {n.itemsPerRow > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600 shrink-0">Labels</span>
              <div className="grid grid-cols-2 gap-1 flex-1">
                {[
                  { key: 'inline', label: 'Name: X', hint: 'Inline label with colon' },
                  { key: 'caps',   label: 'NAME X',  hint: 'Small caps label inline' },
                ].map(({ key, label, hint }) => {
                  const active = n.labelStyle === key;
                  return (
                    <button
                      key={key}
                      onClick={() => set('labelStyle', key)}
                      className={`text-[11px] px-2 py-1 rounded border transition-colors truncate ${
                        active
                          ? 'bg-indigo-500 text-white border-indigo-500'
                          : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                      }`}
                      title={hint}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Density — existing control, keep available */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-600 shrink-0">Density</span>
            <select
              value={s.cardDensity ?? 'normal'}
              onChange={(e) => set('cardDensity', e.target.value)}
              className="text-xs border rounded px-1 py-1 flex-1 min-w-0"
            >
              <option value="normal">Normal</option>
              <option value="minimal">Minimal</option>
            </select>
          </div>

          {/* Featured-mode — existing control, keep available */}
          {n.itemsPerRow > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600 shrink-0">Featured</span>
              <select
                value={s.featuredMode ?? 'none'}
                onChange={(e) => set('featuredMode', e.target.value)}
                className="text-xs border rounded px-1 py-1 flex-1 min-w-0"
              >
                <option value="none">None</option>
                <option value="first-in-category">1st in category</option>
                <option value="every-nth">Every Nth</option>
              </select>
              {s.featuredMode === 'every-nth' && (
                <label className="text-xs text-gray-600 flex items-center gap-1">
                  N=
                  <select
                    value={s.featuredNth ?? 5}
                    onChange={(e) => set('featuredNth', Number(e.target.value))}
                    className="text-xs border rounded px-1 py-1 w-14"
                  >
                    <option value={3}>3</option><option value={4}>4</option><option value={5}>5</option><option value={6}>6</option>
                  </select>
                </label>
              )}
            </div>
          )}
        </>
      )}

      {isTable && (
        <p className="text-[10px] text-gray-400 leading-tight">
          Tabular row layout — best for catalogs where data scanability matters more than image impact.
        </p>
      )}

      {/* Lifestyle band (miljöbild-zon) — opt-in. Dedicates one edge of every
          product page to an environmental photo while products flow in the
          rest. The single most common disposition in real printed catalogs.
          Hidden for the 1-per-row editorial layout (full-bleed hero already). */}
      {!(isVisual && n.itemsPerRow === 1) && (
        <div className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
          <label className="flex items-center justify-between px-1 cursor-pointer">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Lifestyle image</span>
            <input
              type="checkbox"
              checked={!!s.lifestyleEnabled}
              onChange={(e) => set('lifestyleEnabled', e.target.checked)}
              className="rounded"
            />
          </label>
          {!s.lifestyleEnabled && (
            <p className="text-[10px] text-gray-400 leading-tight px-1">
              Pair products with an environmental photo down one edge of each page.
            </p>
          )}
          {s.lifestyleEnabled && (
            <>
              {/* Edge */}
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs text-gray-600 shrink-0 w-10">Edge</span>
                <div className="grid grid-cols-4 gap-1 flex-1">
                  {[
                    { key: 'left', label: '◧' },
                    { key: 'right', label: '◨' },
                    { key: 'top', label: '⬒' },
                    { key: 'bottom', label: '⬓' },
                  ].map(({ key, label }) => {
                    const active = (s.lifestyleEdge || 'right') === key;
                    return (
                      <button
                        key={key}
                        onClick={() => set('lifestyleEdge', key)}
                        title={key}
                        className={`text-sm px-1 py-1 rounded border transition-colors ${
                          active
                            ? 'bg-indigo-500 text-white border-indigo-500'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* Size */}
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs text-gray-600 shrink-0 w-10">Size</span>
                <input
                  type="range"
                  min={20}
                  max={50}
                  step={1}
                  value={Math.round((s.lifestyleSize ?? 0.34) * 100)}
                  onChange={(e) => set('lifestyleSize', Number(e.target.value) / 100)}
                  className="flex-1"
                />
                <span className="text-xs font-medium text-gray-700 w-8 text-right tabular-nums">{Math.round((s.lifestyleSize ?? 0.34) * 100)}%</span>
              </div>
              {/* Source */}
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs text-gray-600 shrink-0 w-10">Image</span>
                <div className="grid grid-cols-2 gap-1 flex-1">
                  {[
                    { key: 'auto', label: 'Auto', hint: "Each page uses its category's lifestyle photo" },
                    { key: 'custom', label: 'Custom', hint: 'One image on every page' },
                  ].map(({ key, label, hint }) => {
                    const active = (s.lifestyleSource || 'auto') === key;
                    return (
                      <button
                        key={key}
                        onClick={() => set('lifestyleSource', key)}
                        title={hint}
                        className={`text-[11px] px-2 py-1 rounded border transition-colors ${
                          active
                            ? 'bg-indigo-500 text-white border-indigo-500'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {s.lifestyleSource === 'custom' && (
                <input
                  type="text"
                  value={s.lifestyleImage || ''}
                  onChange={(e) => set('lifestyleImage', e.target.value.trim() || null)}
                  placeholder="Paste image URL…"
                  className="text-xs border rounded px-2 py-1 w-full mx-1"
                  style={{ width: 'calc(100% - 8px)' }}
                />
              )}
              {s.lifestyleSource === 'auto' && (
                <p className="text-[10px] text-gray-400 leading-tight px-1">
                  Falls back to your cover photo when a category has no lifestyle image.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Colour swatches ("färgprickar") — render the other colourways a product
          comes in. Data lives in a Colors column in the product table; these are
          the document-level display defaults (shape / size / placement). */}
      <div className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
        <label className="flex items-center justify-between px-1 cursor-pointer">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Color swatches</span>
          <input type="checkbox" checked={s.colorDotsEnabled !== false}
            onChange={(e) => set('colorDotsEnabled', e.target.checked)} className="rounded" />
        </label>
        {s.colorDotsEnabled === false ? (
          <p className="text-[10px] text-gray-400 leading-tight px-1">
            Show the colourways a product comes in. Add a <strong>Colors</strong> column to the table.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs text-gray-600 shrink-0 w-12">Shape</span>
              <div className="grid grid-cols-2 gap-1 flex-1">
                {[{ k: 'dot', l: '● Dots' }, { k: 'square', l: '■ Squares' }].map(({ k, l }) => {
                  const active = (s.colorDotsShape || 'dot') === k;
                  return (
                    <button key={k} onClick={() => set('colorDotsShape', k)}
                      className={`text-[11px] px-2 py-1 rounded border transition-colors ${active ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>
                      {l}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs text-gray-600 shrink-0 w-12">Size</span>
              <input type="range" min={7} max={20} step={1} value={s.colorDotsSize ?? 11}
                onChange={(e) => set('colorDotsSize', Number(e.target.value))} className="flex-1" />
              <span className="text-xs font-medium text-gray-700 w-8 text-right tabular-nums">{s.colorDotsSize ?? 11}px</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs text-gray-600 shrink-0 w-12">Place</span>
              <select value={s.colorDotsPlacement || 'below-text'}
                onChange={(e) => set('colorDotsPlacement', e.target.value)}
                className="text-xs border rounded px-1 py-1 flex-1 min-w-0">
                <option value="below-text">Below text</option>
                <option value="below-image">Below image</option>
              </select>
            </div>
            <p className="text-[10px] text-gray-400 leading-tight px-1">
              Set each product's colours in a <strong>Colors</strong> column (Content → table).
            </p>
          </>
        )}
      </div>

      {/* Group by — rows are grouped by category column(s). Lives under
          Layout because grouping is a presentation decision (how rows are
          structured), not a data-inclusion decision. Tag category columns
          in Content → Info to populate this list. */}
      {groupBy && onGroupByChange && (
        <div className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1">Group by</p>
          {categoryColumns.length === 0 ? (
            <p className="text-[10px] text-gray-400 leading-tight px-1">
              Tag a column as a category in Content → Info to enable grouping.
            </p>
          ) : (
            categoryColumns.map(({ header, index }) => {
              const isPrimary = groupBy.enabled && groupBy.columnIndex === index;
              const isSecondary = groupBy.enabled && groupBy.secondaryColumnIndex === index;
              const isActive = isPrimary || isSecondary;
              // One unified vocabulary (Main / Sub / Level N) across the
              // sidebar, derived from the column's category level.
              const label = categoryRoleLabel(t, header.role) || header.name;
              return (
                <div key={header.id} className="px-1">
                  <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={() => {
                        if (isPrimary) {
                          if (groupBy.secondaryColumnIndex !== null && groupBy.secondaryColumnIndex !== undefined) {
                            onGroupByChange({ ...groupBy, enabled: true, columnIndex: groupBy.secondaryColumnIndex, secondaryColumnIndex: null });
                          } else {
                            onGroupByChange({ ...groupBy, enabled: false, columnIndex: null, secondaryColumnIndex: null });
                          }
                        } else if (isSecondary) {
                          onGroupByChange({ ...groupBy, secondaryColumnIndex: null });
                        } else if (!groupBy.enabled || groupBy.columnIndex === null) {
                          onGroupByChange({ ...groupBy, enabled: true, columnIndex: index, secondaryColumnIndex: null });
                        } else {
                          onGroupByChange({ ...groupBy, secondaryColumnIndex: index });
                        }
                      }}
                      className="rounded"
                    />
                    <span>{label}</span>
                    {isPrimary && (
                      <span className="ml-auto flex items-center gap-1.5">
                        <span className="text-[10px] text-blue-500">Primary</span>
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showPrimaryImage: !(groupBy.showPrimaryImage ?? true) }); }}
                          className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${(groupBy.showPrimaryImage ?? true) ? 'border-blue-300 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-400'}`}
                          title="Toggle category image"
                        >
                          Img
                        </button>
                      </span>
                    )}
                    {isSecondary && (
                      <span className="ml-auto flex items-center gap-1.5">
                        <span className="text-[10px] text-gray-400">Sub-group</span>
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showSecondaryImage: !(groupBy.showSecondaryImage ?? true) }); }}
                          className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${(groupBy.showSecondaryImage ?? true) ? 'border-blue-300 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-400'}`}
                          title="Toggle category image"
                        >
                          Img
                        </button>
                      </span>
                    )}
                  </label>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Category Header style — formerly a separate StyleGroup under
          Typography & Colors. Lives here because it only matters when
          Group by is active, and a user-flow of "turn grouping on → pick
          how the group header looks" should not require hopping panels.
          Title / description / image content stays editable on the dedicated
          Tables page. */}
      {groupBy?.enabled && (
        <div id="style-section-group" className="pt-2 mt-1 border-t border-gray-100 space-y-1.5">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1">Category header</p>
          {isVisual && (
            <label className="text-xs text-gray-600 flex items-center gap-2 px-1">
              Style
              <select value={s.categoryHeaderStyle ?? 'inline'}
                onChange={(e) => set('categoryHeaderStyle', e.target.value)}
                className="text-xs border rounded px-1 py-0.5 flex-1">
                <option value="inline">Inline</option>
                <option value="banner">Banner</option>
                <option value="editorial">Editorial</option>
                <option value="overlay">Overlay</option>
                <option value="full-page">Full Page</option>
              </select>
            </label>
          )}
          <div className="flex items-center gap-3 px-1">
            <label className="text-xs text-gray-600 flex items-center gap-1.5">
              <input type="color" value={s.groupHeaderBg || '#ffffff'}
                onChange={(e) => set('groupHeaderBg', e.target.value)}
                className="w-5 h-5 p-0 border rounded cursor-pointer" />
              Bg
            </label>
            <label className="text-xs text-gray-600 flex items-center gap-1.5">
              <input type="color" value={s.groupHeaderColor || '#1a1a1a'}
                onChange={(e) => set('groupHeaderColor', e.target.value)}
                className="w-5 h-5 p-0 border rounded cursor-pointer" />
              Text
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
