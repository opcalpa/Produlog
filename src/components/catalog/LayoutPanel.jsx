import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';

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
              // Same role-based naming as the Content → Products filter
              // dropdowns so "Main Category" / "Sub Category" reads
              // consistently across the sidebar.
              const label = header.role === 'category-1' ? 'Main Category'
                : header.role === 'category-2' ? 'Sub Category'
                : header.name;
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
          Title / description / image content stays editable via DataDrawer
          (P1d.2). */}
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
