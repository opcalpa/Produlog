import { normalizeLayout } from '../../lib/layoutNormalize';
import { FUNNEL, trackActivation } from '../../lib/activation';
import { useT } from '../../i18n/useI18n';
import { categoryRoleLabel } from '../../lib/categoryLevels';
import LayoutModeToggle from './LayoutModeToggle';
// Standardläget bor på ETT ställe (ColorVariants), så vänstermenyn och
// Inspektorn aldrig kan visa olika "aktivt" val.
import { colorVariantsMode } from './ColorVariants';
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
      <StyleGroup label={t("inspLayout")}>
      {/* Top-level: Table vs Visual — shared with the left DESIGN tab */}
      <LayoutModeToggle documentStyles={s} onDocumentStyleChange={onDocumentStyleChange} />

      {/* Visual sub-controls */}
      {isVisual && (
        <>
          <ChromeSlider label={t("inspPerRow")} value={n.itemsPerRow} min={1} max={6} suffix=""
            onChange={(v) => set('cardsPerRow', v)} />
          {n.itemsPerRow === 1 && (
            <p className="pl-mono" style={HINT}>{t("inspHintOnePerRow")}</p>
          )}

          {n.itemsPerRow > 1 && (
            <ChromeSeg label={t("inspLabels")} value={n.labelStyle}
              options={[
                { value: 'inline', label: 'Name: X', title: 'Inline label with colon' },
                { value: 'caps', label: 'NAME X', title: 'Small caps label inline' },
              ]}
              onChange={(v) => set('labelStyle', v)} />
          )}

          <ChromeSelect label={t("inspDensity")} value={s.cardDensity ?? 'normal'}
            options={[{ value: 'normal', label: t('inspDensityNormal') }, { value: 'minimal', label: t('inspDensityMinimal') }]}
            onChange={(v) => set('cardDensity', v)} />

          {/* card-field-order-override: curated default, easy opt-out. Smart =
              name → description → price (the designed card order). Table =
              follow the data table's column order (drag columns there). */}
          {/* The third option, "Custom", is not something you pick — it lights
              up because you dragged a field on a card. Showing it only then
              keeps the panel honest: a mode you cannot enter from here would
              read as broken (catalog-direct-manipulation). Picking Smart or
              Table again discards the dragged order, which is also the way
              back. */}
          <ChromeSeg label={t("inspFieldOrder")} value={Array.isArray(s.cardFieldOrder) ? 'custom' : (s.cardFieldOrder ?? 'smart')}
            options={[
              { value: 'smart', label: t('inspFieldSmart'), title: 'Name → description → price (recommended)' },
              { value: 'table', label: t('inspFieldTable'), title: "Follow the data table's column order — drag columns there to change it" },
              ...(Array.isArray(s.cardFieldOrder)
                ? [{ value: 'custom', label: t('inspFieldCustom'), title: t('inspFieldCustomTitle') }]
                : []),
            ]}
            onChange={(v) => { if (v !== 'custom') set('cardFieldOrder', v); }} />

          {n.itemsPerRow > 1 && (
            <>
              <ChromeSelect label={t("inspFeatured")} value={s.featuredMode ?? 'none'}
                options={[
                  { value: 'none', label: t('inspFeaturedNone') },
                  { value: 'first-in-category', label: t('inspFeatured1st') },
                  { value: 'every-nth', label: t('inspFeaturedNth') },
                ]}
                onChange={(v) => set('featuredMode', v)} />
              {s.featuredMode === 'every-nth' && (
                <ChromeSelect label={t("inspEveryN")} value={String(s.featuredNth ?? 5)}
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
        <StyleGroup label={t("inspLifestyle")}>
          <ChromeToggle label={t("inspLifestyle")} on={!!s.lifestyleEnabled}
            onChange={(v) => set('lifestyleEnabled', v)} />
          {!s.lifestyleEnabled && (
            <p className="pl-mono" style={HINT}>{t("inspHintLifestyle")}</p>
          )}
          {s.lifestyleEnabled && (
            <>
              <ChromeSeg label={t("inspEdge")} value={s.lifestyleEdge || 'right'}
                options={[
                  { value: 'left', label: '◧', title: 'left' },
                  { value: 'right', label: '◨', title: 'right' },
                  { value: 'top', label: '⬒', title: 'top' },
                  { value: 'bottom', label: '⬓', title: 'bottom' },
                ]}
                onChange={(v) => set('lifestyleEdge', v)} />
              <ChromeSlider label={t("inspSize")} value={Math.round((s.lifestyleSize ?? 0.34) * 100)} min={20} max={50} suffix="%"
                onChange={(v) => set('lifestyleSize', v / 100)} />
              <ChromeSeg label={t("inspImage")} value={s.lifestyleSource || 'auto'}
                options={[
                  { value: 'auto', label: t('inspImageAuto'), title: "Each page uses its category's lifestyle photo" },
                  { value: 'custom', label: t('inspImageCustom'), title: 'One image on every page' },
                ]}
                onChange={(v) => set('lifestyleSource', v)} />
              {s.lifestyleSource === 'custom' && (
                <ChromeText label={t("inspUrl")} value={s.lifestyleImage || ''} placeholder={t("inspPasteUrl")}
                  onChange={(v) => set('lifestyleImage', v.trim() || null)} />
              )}
              {s.lifestyleSource === 'auto' && (
                <p className="pl-mono" style={HINT}>{t("inspHintLifestyleAuto")}</p>
              )}
            </>
          )}
        </StyleGroup>
      )}

      {/* Colour swatches ("färgprickar") — the colourways a product comes in.
          Data lives in a Colors column; these are display defaults. */}
      <StyleGroup label={t("inspColorSwatches")}>
        <ChromeToggle label={t("inspColorSwatches")} on={s.colorDotsEnabled !== false}
          onChange={(v) => set('colorDotsEnabled', v)} />
        {s.colorDotsEnabled === false ? (
          <p className="pl-mono" style={HINT}>
            Show the colourways a product comes in. Add a <strong>Colors</strong> column to the table.
          </p>
        ) : (
          <>
            {/* Visningsläge — samma bibliotek som Inspektorns panel läser.
                'thumbs' (bild per färg) saknas med flit: bildbiblioteket har
                EN variantbild per produkt, inte en per färg (mätt 2026-08-26). */}
            <ChromeSeg label={t("inspShowAs")} value={colorVariantsMode(s)}
              options={[
                { value: 'dots', label: t('colorModeDots'), title: t('colorModeDotsHint') },
                { value: 'named', label: t('colorModeNamed'), title: t('colorModeNamedHint') },
                { value: 'text', label: t('colorModeText'), title: t('colorModeTextHint') },
              ]}
              onChange={(v) => set('colorVariantsDisplay', v)} />
            {colorVariantsMode(s) !== 'text' && (
            <ChromeSeg label={t("inspShape")} value={s.colorDotsShape || 'dot'}
              options={[{ value: 'dot', label: '● Dots' }, { value: 'square', label: '■ Squares' }]}
              onChange={(v) => set('colorDotsShape', v)} />
            )}
            <ChromeSlider label={t("inspSize")} value={s.colorDotsSize ?? 11} min={7} max={20}
              onChange={(v) => set('colorDotsSize', v)} />
            <ChromeSelect label={t("inspPlace")} value={s.colorDotsPlacement || 'below-text'}
              options={[{ value: 'below-text', label: t('inspPlaceBelowText') }, { value: 'below-image', label: t('inspPlaceBelowImage') }]}
              onChange={(v) => set('colorDotsPlacement', v)} />
            <p className="pl-mono" style={HINT}>
              Set each product's colours in a <strong>Colors</strong> column (Content → table).
            </p>
          </>
        )}
      </StyleGroup>

      {/* Accessories ("tillbehör") — add-ons linked to a parent product via an
          Accessory of column, shown as a strip under the parent's card. */}
      <StyleGroup label={t("inspAccessories")}>
        <ChromeToggle label={t("inspAccessories")} on={s.accessoriesEnabled !== false}
          onChange={(v) => set('accessoriesEnabled', v)} />
        {s.accessoriesEnabled === false ? (
          <p className="pl-mono" style={HINT}>
            Show add-ons under their parent product. Link them with an <strong>Accessory of</strong> column.
          </p>
        ) : (
          <>
            <ChromeSeg label={t("inspShowAs")} value={s.accessoriesDisplay || 'strip'}
              options={[
                { value: 'strip', label: t('inspAccRows'), title: 'Compact "+ name price" rows' },
                { value: 'cards', label: t('inspAccMiniCards'), title: 'Small thumbnail tiles' },
                { value: 'table', label: t('inspAccMiniTable'), title: 'Data rows: name · sku · price' },
              ]}
              onChange={(v) => set('accessoriesDisplay', v)} />
            <ChromeToggle label={t("inspOnlyUnderParent")} on={s.accessoriesHideFromFlow !== false}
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
        <StyleGroup id="style-section-groupby" label={t("inspGroupBy")}>
          {categoryColumns.length === 0 ? (
            <p className="pl-mono" style={HINT}>{t("inspHintGroupByEmpty")}</p>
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
                    // Fäste för e2e: panelen har flera kryssrutor, och etiketten
                    // är ett syskon utan koppling till rutan — alltså inget
                    // tillgängligt namn att söka på (samma fälla som
                    // ChromeToggle bär). Kolumnindex, inte ordning i DOM:en.
                    data-groupby-col={index}
                    style={{ accentColor: 'var(--accent)' }}
                    onChange={() => {
                      trackActivation(FUNNEL.GROUP_BY_CHANGED, { via: 'inspector' });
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
                      <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)' }}>{t('inspPrimary')}</span>
                      <button className="pl-mono pl-caps"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showPrimaryImage: !(groupBy.showPrimaryImage ?? true) }); }}
                        style={imgBtn(groupBy.showPrimaryImage ?? true)} title="Toggle category image">Img</button>
                      {/* Rubriken på/av — HÄR, inte bara på rubriken: en dold
                          rubrik går inte att klicka på, så vägen tillbaka
                          måste bo någon annanstans (Calle 2026-11-03). */}
                      <button className="pl-mono pl-caps" data-groupby-header="primary"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showPrimaryHeader: !(groupBy.showPrimaryHeader ?? true) }); }}
                        style={imgBtn(groupBy.showPrimaryHeader ?? true)} title={t('groupHeaderToggleTitle')}>{t('groupHeaderToggle')}</button>
                    </span>
                  )}
                  {isSecondary && (
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{t('inspSubGroup')}</span>
                      <button className="pl-mono pl-caps"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showSecondaryImage: !(groupBy.showSecondaryImage ?? true) }); }}
                        style={imgBtn(groupBy.showSecondaryImage ?? true)} title="Toggle category image">Img</button>
                      <button className="pl-mono pl-caps" data-groupby-header="secondary"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGroupByChange({ ...groupBy, showSecondaryHeader: !(groupBy.showSecondaryHeader ?? true) }); }}
                        style={imgBtn(groupBy.showSecondaryHeader ?? true)} title={t('groupHeaderToggleTitle')}>{t('groupHeaderToggle')}</button>
                    </span>
                  )}
                </label>
              );
            })
          )}
          {/* Kapitlens ORDNING (`ur-goatlane-chapter-order`). Bor här, bland
              grupperingens syskon, för att det är samma sak den handlar om —
              ingen ny panel (Handarbetsgrinden). Visas bara när gruppering
              faktiskt är på: utan kapitel finns ingen ordning att välja. */}
          {/* Vägen till bandets DESIGN. Mätt 2026-09-01 (Calles goatlane-test):
              han bockade i Group by här, fick ett svart band, och hittade inte
              var det styrs — kontrollerna finns på BANDET (klicka det →
              Presentation/Titel/Bg), men härifrån pekade ingenting dit. En
              kontroll utan väg är en kontroll som inte finns (PLG-regeln). */}
          {groupBy.enabled && (
            <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '2px 0 6px' }}>
              {t('inspGroupByDesignHint')}
            </p>
          )}
          {groupBy.enabled && (
            <>
              <ChromeSeg
                label={t('inspChapterOrder')}
                value={s.chapterOrder === 'source' || s.chapterOrder === 'size' ? s.chapterOrder : 'alpha'}
                options={[
                  { value: 'size', label: t('inspChapterOrderSize') },
                  { value: 'source', label: t('inspChapterOrderSource') },
                  { value: 'alpha', label: t('inspChapterOrderAlpha') },
                ]}
                onChange={(v) => set('chapterOrder', v)}
              />
              <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '-2px 0 6px' }}>
                {t('inspChapterOrderHint')}
              </p>
            </>
          )}
        </StyleGroup>
      )}

      {/* Category-header presentation (Style / BG / Text) moved to the Inspector:
          click a category header on the page → Inspector adapts per level (Main /
          Sub), so each level styles independently (decision_layout_to_inspector). */}
    </div>
  );
}
