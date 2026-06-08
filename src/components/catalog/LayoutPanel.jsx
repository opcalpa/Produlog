import { normalizeLayout, applyLayoutChoice } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';
import {
  ChromeSlider, ChromeSeg, ChromeSelect, ChromeToggle, ChromeColor,
  ChromeText, CHROME_HEAD,
} from './panelControls';

// User-facing layout has two choices: Table (data-first) and Visual
// (image-first). Visual covers everything that used to be three separate
// modes (Cards / Grid / Editorial) via two sub-controls:
//   • Items per row — 1 = editorial hero, 2-6 = grid/cards density
//   • Label style   — Inline ("Name: X") vs Caps ("NAME X")
// The renderer still uses the underlying PreviewCards/Grid/Editorial
// components; layoutNormalize.pickRenderer maps the new model to them.

const DIVIDER = { borderTop: '1px solid var(--rule)', paddingTop: 10, marginTop: 6 };
const HINT = { fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, marginTop: 2 };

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {/* Top-level: Table vs Visual */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {[
          { key: 'table', label: 'Table', desc: 'Data-first rows' },
          { key: 'visual', label: 'Visual', desc: 'Image-first grid' },
        ].map(({ key, label, desc }) => {
          const active = n.layout === key;
          return (
            <button
              key={key}
              onClick={() => setMany(applyLayoutChoice(s, key))}
              className="pl-mono"
              title={desc}
              style={{
                textAlign: 'left', padding: '8px 10px', cursor: 'pointer',
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600 }}>{label}</div>
              <div style={{ fontSize: 9, marginTop: 2, color: active ? 'var(--bg)' : 'var(--fg-4)', opacity: active ? 0.85 : 1 }}>{desc}</div>
            </button>
          );
        })}
      </div>

      {/* Visual sub-controls */}
      {isVisual && (
        <>
          <ChromeSlider label="Per row" value={n.itemsPerRow} min={1} max={6} suffix=""
            onChange={(v) => set('cardsPerRow', v)} />
          {n.itemsPerRow === 1 && (
            <p className="pl-mono" style={HINT}>One item per page — editorial hero presentation.</p>
          )}

          {n.itemsPerRow > 1 && (
            <ChromeSeg label="Labels" value={n.labelStyle}
              options={[
                { value: 'inline', label: 'Name: X', title: 'Inline label with colon' },
                { value: 'caps', label: 'NAME X', title: 'Small caps label inline' },
              ]}
              onChange={(v) => set('labelStyle', v)} />
          )}

          <ChromeSelect label="Density" value={s.cardDensity ?? 'normal'}
            options={[{ value: 'normal', label: 'Normal' }, { value: 'minimal', label: 'Minimal' }]}
            onChange={(v) => set('cardDensity', v)} />

          {n.itemsPerRow > 1 && (
            <>
              <ChromeSelect label="Featured" value={s.featuredMode ?? 'none'}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'first-in-category', label: '1st in category' },
                  { value: 'every-nth', label: 'Every Nth' },
                ]}
                onChange={(v) => set('featuredMode', v)} />
              {s.featuredMode === 'every-nth' && (
                <ChromeSelect label="Every N" value={String(s.featuredNth ?? 5)}
                  options={[{ value: '3', label: '3' }, { value: '4', label: '4' }, { value: '5', label: '5' }, { value: '6', label: '6' }]}
                  onChange={(v) => set('featuredNth', Number(v))} />
              )}
            </>
          )}
        </>
      )}

      {isTable && (
        <p className="pl-mono" style={HINT}>
          Tabular row layout — best for catalogs where data scanability matters more than image impact.
        </p>
      )}

      {/* Lifestyle band (miljöbild-zon) — opt-in environmental photo down one
          edge of every product page. Hidden for the 1-per-row editorial layout. */}
      {!(isVisual && n.itemsPerRow === 1) && (
        <div style={DIVIDER}>
          <ChromeToggle label="Lifestyle image" on={!!s.lifestyleEnabled}
            onChange={(v) => set('lifestyleEnabled', v)} />
          {!s.lifestyleEnabled && (
            <p className="pl-mono" style={HINT}>Pair products with an environmental photo down one edge of each page.</p>
          )}
          {s.lifestyleEnabled && (
            <>
              <ChromeSeg label="Edge" value={s.lifestyleEdge || 'right'}
                options={[
                  { value: 'left', label: '◧', title: 'left' },
                  { value: 'right', label: '◨', title: 'right' },
                  { value: 'top', label: '⬒', title: 'top' },
                  { value: 'bottom', label: '⬓', title: 'bottom' },
                ]}
                onChange={(v) => set('lifestyleEdge', v)} />
              <ChromeSlider label="Size" value={Math.round((s.lifestyleSize ?? 0.34) * 100)} min={20} max={50} suffix="%"
                onChange={(v) => set('lifestyleSize', v / 100)} />
              <ChromeSeg label="Image" value={s.lifestyleSource || 'auto'}
                options={[
                  { value: 'auto', label: 'Auto', title: "Each page uses its category's lifestyle photo" },
                  { value: 'custom', label: 'Custom', title: 'One image on every page' },
                ]}
                onChange={(v) => set('lifestyleSource', v)} />
              {s.lifestyleSource === 'custom' && (
                <ChromeText label="URL" value={s.lifestyleImage || ''} placeholder="Paste image URL…"
                  onChange={(v) => set('lifestyleImage', v.trim() || null)} />
              )}
              {s.lifestyleSource === 'auto' && (
                <p className="pl-mono" style={HINT}>Falls back to your cover photo when a category has no lifestyle image.</p>
              )}
            </>
          )}
        </div>
      )}

      {/* Colour swatches ("färgprickar") — the colourways a product comes in.
          Data lives in a Colors column; these are display defaults. */}
      <div style={DIVIDER}>
        <ChromeToggle label="Color swatches" on={s.colorDotsEnabled !== false}
          onChange={(v) => set('colorDotsEnabled', v)} />
        {s.colorDotsEnabled === false ? (
          <p className="pl-mono" style={HINT}>
            Show the colourways a product comes in. Add a <strong>Colors</strong> column to the table.
          </p>
        ) : (
          <>
            <ChromeSeg label="Shape" value={s.colorDotsShape || 'dot'}
              options={[{ value: 'dot', label: '● Dots' }, { value: 'square', label: '■ Squares' }]}
              onChange={(v) => set('colorDotsShape', v)} />
            <ChromeSlider label="Size" value={s.colorDotsSize ?? 11} min={7} max={20}
              onChange={(v) => set('colorDotsSize', v)} />
            <ChromeSelect label="Place" value={s.colorDotsPlacement || 'below-text'}
              options={[{ value: 'below-text', label: 'Below text' }, { value: 'below-image', label: 'Below image' }]}
              onChange={(v) => set('colorDotsPlacement', v)} />
            <p className="pl-mono" style={HINT}>
              Set each product's colours in a <strong>Colors</strong> column (Content → table).
            </p>
          </>
        )}
      </div>

      {/* Group by — rows grouped by category column(s). Presentation decision,
          so it lives under Layout. Tag category columns in Content → Info. */}
      {groupBy && onGroupByChange && (
        <div style={DIVIDER}>
          <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 8px' }}>Group by</div>
          {categoryColumns.length === 0 ? (
            <p className="pl-mono" style={HINT}>Tag a column as a category in Content → Info to enable grouping.</p>
          ) : (
            categoryColumns.map(({ header, index }) => {
              const isPrimary = groupBy.enabled && groupBy.columnIndex === index;
              const isSecondary = groupBy.enabled && groupBy.secondaryColumnIndex === index;
              const isActive = isPrimary || isSecondary;
              const label = categoryRoleLabel(t, header.role) || header.name;
              const imgBtn = (on) => ({
                fontSize: 9, padding: '2px 6px', cursor: 'pointer',
                background: on ? 'var(--accent-tint)' : 'transparent',
                color: on ? 'var(--accent)' : 'var(--fg-4)',
                border: '1px solid ' + (on ? 'var(--accent)' : 'var(--rule-2)'),
              });
              return (
                <label key={header.id} className="flex items-center gap-2 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg-2)', marginBottom: 6 }}>
                  <input
                    type="checkbox"
                    checked={isActive}
                    style={{ accentColor: 'var(--accent)' }}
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
                  />
                  <span>{label}</span>
                  {isPrimary && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)' }}>Primary</span>
                      <button className="pl-mono pl-caps"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showPrimaryImage: !(groupBy.showPrimaryImage ?? true) }); }}
                        style={imgBtn(groupBy.showPrimaryImage ?? true)} title="Toggle category image">Img</button>
                    </span>
                  )}
                  {isSecondary && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>Sub-group</span>
                      <button className="pl-mono pl-caps"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showSecondaryImage: !(groupBy.showSecondaryImage ?? true) }); }}
                        style={imgBtn(groupBy.showSecondaryImage ?? true)} title="Toggle category image">Img</button>
                    </span>
                  )}
                </label>
              );
            })
          )}
        </div>
      )}

      {/* Category Header style — only matters when Group by is active, so it
          lives here (turn grouping on → pick how the group header looks). */}
      {groupBy?.enabled && (
        <div id="style-section-group" style={DIVIDER}>
          <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 8px' }}>Category header</div>
          {isVisual && (
            <ChromeSelect label="Style" value={s.categoryHeaderStyle ?? 'inline'}
              options={[
                { value: 'inline', label: 'Inline' },
                { value: 'banner', label: 'Banner' },
                { value: 'editorial', label: 'Editorial' },
                { value: 'overlay', label: 'Overlay' },
                { value: 'full-page', label: 'Full Page' },
              ]}
              onChange={(v) => set('categoryHeaderStyle', v)} />
          )}
          <ChromeColor label="Bg" value={s.groupHeaderBg || '#ffffff'} onChange={(v) => set('groupHeaderBg', v)} />
          <ChromeColor label="Text" value={s.groupHeaderColor || '#1a1a1a'} onChange={(v) => set('groupHeaderColor', v)} />
        </div>
      )}
    </div>
  );
}
