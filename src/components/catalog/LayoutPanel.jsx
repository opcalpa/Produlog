import { normalizeLayout } from '../../lib/layoutNormalize';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';
import LayoutModeToggle from './LayoutModeToggle';
import {
  ChromeSlider, ChromeSeg, ChromeSelect, ChromeToggle,
  ChromeText, StyleGroup,
} from './panelControls';

// User-facing layout has two choices: Table (data-first) and Visual
// (image-first). Visual covers everything that used to be three separate
// modes (Cards / Grid / Editorial) via two sub-controls:
//   • Items per row — 1 = editorial hero, 2-6 = grid/cards density
//   • Label style   — Inline ("Name: X") vs Caps ("NAME X")
// The renderer still uses the underlying PreviewCards/Grid/Editorial
// components; layoutNormalize.pickRenderer maps the new model to them.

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

  const n = normalizeLayout(s);
  const isVisual = n.layout === 'visual';
  const isTable = n.layout === 'table';

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Every section is a collapsible StyleGroup (default collapsed) — same
          primitive as the sibling Images/Spacing/Table-colours sections below,
          so the whole product-page inspector minimises consistently. */}
      <StyleGroup label="Layout">
      {/* Top-level: Table vs Visual — shared with the left DESIGN tab */}
      <LayoutModeToggle documentStyles={s} onDocumentStyleChange={onDocumentStyleChange} />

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

          {/* card-field-order-override: curated default, easy opt-out. Smart =
              name → description → price (the designed card order). Table =
              follow the data table's column order (drag columns there). */}
          <ChromeSeg label="Field order" value={s.cardFieldOrder ?? 'smart'}
            options={[
              { value: 'smart', label: 'Smart', title: 'Name → description → price (recommended)' },
              { value: 'table', label: 'Table', title: "Follow the data table's column order — drag columns there to change it" },
            ]}
            onChange={(v) => set('cardFieldOrder', v)} />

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
      </StyleGroup>

      {/* Lifestyle band (miljöbild-zon) — opt-in environmental photo down one
          edge of every product page. Hidden for the 1-per-row editorial layout. */}
      {!(isVisual && n.itemsPerRow === 1) && (
        <StyleGroup label="Lifestyle image">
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
        </StyleGroup>
      )}

      {/* Colour swatches ("färgprickar") — the colourways a product comes in.
          Data lives in a Colors column; these are display defaults. */}
      <StyleGroup label="Color swatches">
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
      </StyleGroup>

      {/* Accessories ("tillbehör") — add-ons linked to a parent product via an
          Accessory of column, shown as a strip under the parent's card. */}
      <StyleGroup label="Accessories">
        <ChromeToggle label="Accessories" on={s.accessoriesEnabled !== false}
          onChange={(v) => set('accessoriesEnabled', v)} />
        {s.accessoriesEnabled === false ? (
          <p className="pl-mono" style={HINT}>
            Show add-ons under their parent product. Link them with an <strong>Accessory of</strong> column.
          </p>
        ) : (
          <>
            <ChromeSeg label="Show as" value={s.accessoriesDisplay || 'strip'}
              options={[
                { value: 'strip', label: 'Rows', title: 'Compact "+ name price" rows' },
                { value: 'cards', label: 'Mini cards', title: 'Small thumbnail tiles' },
                { value: 'table', label: 'Mini table', title: 'Data rows: name · sku · price' },
              ]}
              onChange={(v) => set('accessoriesDisplay', v)} />
            <ChromeToggle label="Only under parent" on={s.accessoriesHideFromFlow !== false}
              onChange={(v) => set('accessoriesHideFromFlow', v)} />
            <p className="pl-mono" style={HINT}>
              Link products with an <strong>Accessory of</strong> column (Content → table).
              &ldquo;Only under parent&rdquo; keeps linked add-ons out of the main product flow.
            </p>
          </>
        )}
      </StyleGroup>

      {/* Group by — rows grouped by category column(s). Presentation decision,
          so it lives under Layout. Tag category columns in Content → Info. */}
      {groupBy && onGroupByChange && (
        <StyleGroup label="Group by">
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
        </StyleGroup>
      )}

      {/* Category-header presentation (Style / BG / Text) moved to the Inspector:
          click a category header on the page → Inspector adapts per level (Main /
          Sub), so each level styles independently (decision_layout_to_inspector). */}
    </div>
  );
}
