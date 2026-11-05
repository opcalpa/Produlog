import FontPicker from './FontPicker';
import { TABLE_LOOK_GROUP_ID, TablePresetGrid, activeTablePreset } from './TableSurfacePanel';
import { useT } from '../../i18n/useI18n';
import { pickRenderer as pickRendererImported } from '../../lib/layoutNormalize';
import {
  ROW, LABEL, FIELD, FONT_TRIGGER, CHROME_HEAD,
  ChromeSlider, ChromeSelect, ChromeColor, ChromeToggle, ChromeSeg, StyleGroup,
} from './panelControls';

// R1 (left-panel cleanup): the "Per role · catalog-wide" block (Name / Price
// / Description typography rows) lived here as a duplicate of the Inspector's
// "All product names · N" path. Removed in favour of: click an element on
// canvas → Inspector adapts → toggle "All …" to write catalog-wide.
//
// What stays in the left panel: catalog-wide defaults that are NOT a per-
// element style (Body/Head fallback fonts, image-layout defaults, photo
// effects, page layout, table colours).

function FontSelect({ value, onChange }) {
  return <FontPicker value={value} onChange={onChange} triggerClassName="" triggerStyle={FONT_TRIGGER} />;
}

// Multi-home split (decision_layout_to_inspector): `scope` decides WHICH groups
// render. The catalog-wide defaults were once one 'global' block (fonts + page
// background); they're now split so brand identity (fonts) lives under
// DESIGN ▸ Brand and document setup (page bg) under DESIGN ▸ Format:
//   'fonts'   = Body/Head fallback fonts only (Brand section)
//   'page'    = page background only (Format section)
//   'global'  = both (kept for back-compat)
//   'product' = product-page presentation (image treatment, spacing, table
//               colours) — rendered inside the Inspector on a selected product.
export default function DocumentStylePanel({ documentStyles, onDocumentStyleChange, scope = 'global' }) {
  const t = useT();
  const s = documentStyles;
  const set = (key, val) => onDocumentStyleChange({ [key]: val });
  const isGlobal = scope === 'global';
  const isFonts = scope === 'fonts';
  const isPage = scope === 'page';
  const isProduct = scope === 'product';

  const _kind = pickRendererImported(s);
  const isCards = _kind === 'cards';
  const isGrid = _kind === 'grid';
  const isEditorial = _kind === 'editorial';
  const isCardLike = isCards || isGrid;

  const hint = (txt) => <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '2px 0 6px' }}>{txt}</p>;

  // Body + head fallback fonts. Per-role typography lives in the Inspector
  // ("All product names · N" / "Just this"). Rendered bare under Brand (scope
  // 'fonts') or inside a StyleGroup for the legacy 'global' scope.
  const fontRows = (
    <>
      {hint('Body / Head fonts apply to anything without a role-specific override. Click any text on the canvas to edit per-role style in the right Inspector.')}
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('inspFontBody')}</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0 }}><FontSelect value={s.fontFamily} onChange={(v) => set('fontFamily', v)} /></div>
          {/* 6–48, inte 8–24. MÄTT i Chrome 151: type="number" klämmer MJUKT —
              ett inskrivet 7 når onChange orört (bara checkValidity() blir
              false, och den anropar vi aldrig). Värdena var alltså nåbara, men
              spinnern stannade och det DEKLARERADE intervallet motsade våra
              egna mallar (japanese-margin 7 pt; fyra mallar över 24 i rubrik).
              Golvet 6 är samma som textinspektorns (tpl-slider-ranges). */}
          <input type="number" min={6} max={48} value={s.fontSize}
            onFocus={(e) => e.target.select()}
            onChange={(e) => set('fontSize', Number(e.target.value))}
            className="pl-mono" style={{ ...FIELD, width: 44 }} />
        </div>
      </div>
      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('inspFontHead')}</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0 }}><FontSelect value={s.headerFontFamily} onChange={(v) => set('headerFontFamily', v)} /></div>
          <input type="number" min={6} max={48} value={s.headerFontSize}
            onFocus={(e) => e.target.select()}
            onChange={(e) => set('headerFontSize', Number(e.target.value))}
            className="pl-mono" style={{ ...FIELD, width: 44 }} />
          <button onClick={() => set('headerBold', !s.headerBold)} className="pl-mono"
            title="Bold heading"
            style={{
              width: 26, height: 26, flexShrink: 0, fontSize: 11, fontWeight: 700, cursor: 'pointer',
              background: s.headerBold ? 'var(--accent)' : 'transparent',
              color: s.headerBold ? 'var(--bg)' : 'var(--fg-2)',
              border: '1px solid ' + (s.headerBold ? 'var(--accent)' : 'var(--rule-2)'),
            }}>B</button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex flex-col">
      {/* Fonts under Brand — bare (the Brand section provides the heading). */}
      {isFonts && <div id="style-section-document-defaults">{fontRows}</div>}

      {/* Legacy combined 'global' scope keeps the collapsible group. */}
      {isGlobal && (
      <StyleGroup id="style-section-document-defaults" label={t("inspDocDefaults")} defaultOpen>
        {fontRows}
      </StyleGroup>
      )}

      {/* Images — layout sizing + treatment merged into a single group. */}
      {isProduct && (
      <StyleGroup id="style-section-images" label={t("inspImages")}>
        <ChromeSlider label={isCardLike ? t('inspHero') : t('inspProduct')} min={isCardLike ? 60 : 20} max={isCardLike ? 300 : 120}
          value={s.productImageSize ?? (isCardLike ? 140 : 40)}
          onChange={(v) => set('productImageSize', v)} />
        {isCardLike && (
          <>
            <ChromeSelect label={t("inspRatio")} value={s.productImageRatio ?? '3:4'}
              options={[
                { value: '1:1', label: '1:1 Square' },
                { value: '2:3', label: '2:3 Tall' },
                { value: '3:4', label: '3:4 Portrait' },
                { value: '4:3', label: '4:3 Landscape' },
                { value: '16:9', label: '16:9 Wide' },
              ]}
              onChange={(v) => set('productImageRatio', v)} />
            <ChromeSelect label={t("inspBackground")} value={s.imageBgMode ?? 'solid'}
              options={[{ value: 'solid', label: 'Solid (fill frame)' }, { value: 'transparent', label: 'Transparent (cutouts)' }]}
              onChange={(v) => set('imageBgMode', v)} />
            <ChromeSelect label={t("inspShadow")} value={s.imageShadow ?? 'none'}
              options={[{ value: 'none', label: t('inspShadowNone') }, { value: 'soft', label: t('inspShadowSoft') }, { value: 'lift', label: t('inspShadowLift') }, { value: 'glow', label: t('inspShadowGlow') }]}
              onChange={(v) => set('imageShadow', v)} />
            <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '10px 0 6px' }}>{t('inspFocalPoint')}</div>
            <ChromeSlider label="X" value={s.productImageFocalX ?? 50} min={0} max={100} suffix=""
              onChange={(v) => set('productImageFocalX', v)} />
            <ChromeSlider label="Y" value={s.productImageFocalY ?? 50} min={0} max={100} suffix=""
              onChange={(v) => set('productImageFocalY', v)} />
            <ChromeToggle label={t("inspFullBleed")} on={!!s.heroFullBleed} onChange={(v) => set('heroFullBleed', v)} />
          </>
        )}
        <ChromeSlider label={isCardLike ? t('inspColumn') : t('inspCategory')} value={s.categoryImageSize ?? 32} min={16} max={120}
          onChange={(v) => set('categoryImageSize', v)} />
        <ChromeColor label={t("inspImageBg")} value={s.productImageBg || '#f3f4f6'} onChange={(v) => set('productImageBg', v)} />

        {/* Photo effects — catalog-wide image treatment. */}
        <div style={{ borderTop: '1px solid var(--rule)', marginTop: 12, paddingTop: 10 }}>
          <div className="pl-mono pl-caps" style={{ ...CHROME_HEAD, margin: '0 0 8px' }}>{t('inspEffects')}</div>
          <div className="flex items-start gap-2">
            <input
              id="photos-autocutout"
              type="checkbox"
              checked={!!s.autoCutout}
              onChange={(e) => set('autoCutout', e.target.checked)}
              style={{ accentColor: 'var(--accent)', marginTop: 2 }}
            />
            <div className="flex-1 min-w-0">
              <label htmlFor="photos-autocutout" className="flex items-center gap-1.5 cursor-pointer" style={{ fontSize: 11, color: 'var(--fg)' }}>
$1{t("inspBgRemove")}
                <span className="pl-mono pl-caps" style={{ fontSize: 8, letterSpacing: 1, padding: '1px 5px', background: 'var(--accent)', color: 'var(--bg)', borderRadius: 3, fontWeight: 600 }}>Premium</span>
              </label>
              <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 2, lineHeight: 1.4 }}>Free preview: first 3 images. Upgrade for full catalog.</p>
            </div>
          </div>
          <div style={{ marginTop: 8 }}>
            <ChromeToggle label={t("inspBW")} on={!!s.photoBW} onChange={(v) => set('photoBW', v)} />
            <ChromeSlider label={t("inspSaturation")} value={s.photoSaturation ?? 100} min={0} max={150} suffix="%"
              onChange={(v) => set('photoSaturation', v)} />
          </div>
        </div>
      </StyleGroup>
      )}

      {/* Spacing — every gap / margin in one place. */}
      {isProduct && (
      <StyleGroup id="style-section-spacing" label={t("inspSpacing")}>
        <ChromeSlider label={t("inspPageMargin")} value={s.pageMargin ?? 24} min={0} max={60}
          onChange={(v) => {
            if (s.gridGapLockToMargin) onDocumentStyleChange({ pageMargin: v, rowGap: v, columnGap: v });
            else set('pageMargin', v);
          }} />

        {isCardLike && (() => {
          const pageMargin = s.pageMargin ?? 24;
          const locked = !!s.gridGapLockToMargin;
          const rowGap = locked ? pageMargin : (s.rowGap ?? 12);
          const colGap = locked ? pageMargin : (s.columnGap ?? 12);
          return (
            <>
              <ChromeSlider label={t("inspRowGap")} value={rowGap} min={0} max={60} disabled={locked}
                onChange={(v) => set('rowGap', v)} />
              <ChromeSlider label={t("inspColGap")} value={colGap} min={0} max={60} disabled={locked}
                onChange={(v) => set('columnGap', v)} />
              <ChromeToggle label={t("inspLockMargin")} on={locked}
                onChange={(v) => {
                  if (v) onDocumentStyleChange({ gridGapLockToMargin: true, rowGap: pageMargin, columnGap: pageMargin });
                  else set('gridGapLockToMargin', false);
                }} />
            </>
          );
        })()}

        {(isCards || isGrid || isEditorial) && (
          <ChromeSlider label={t("inspImageText")} value={s.imageTextGap ?? 10} min={0} max={40}
            onChange={(v) => set('imageTextGap', v)} />
        )}

        {/* max 60, inte 40: Luxury Noir sätter sectionSpacing 48, och en
            <input type="range"> KLÄMMER hårt — första beröringen snäppte
            värdet till 40 och mallens luft gick inte att få tillbaka
            (tpl-slider-ranges). Samma tak som rad-/kolumngapet. */}
        <ChromeSlider label={t("inspSection")} value={s.sectionSpacing ?? 16} min={0} max={60}
          onChange={(v) => set('sectionSpacing', v)} />
      </StyleGroup>
      )}

      {/* Table colors — only relevant in table-layout mode */}
      {isProduct && (
      <StyleGroup id={TABLE_LOOK_GROUP_ID} data-table-look label={_kind === 'table'
        ? `${t('inspTableLook')} · ${activeTablePreset(s)?.name || t('inspTableLookCustom')}`
        : t('inspTableColors')}>
        {_kind === 'table' && (
          <TablePresetGrid ds={s} onChange={(patch) => onDocumentStyleChange(patch)} />
        )}
        <ChromeColor label={t("inspBodyText")} value={s.cellColor} onChange={(v) => set('cellColor', v)} />
        <ChromeColor label={t("inspHeaderText")} value={s.headerColor} onChange={(v) => set('headerColor', v)} />
        <ChromeColor label={t("inspHeaderBg")} value={s.headerBg && s.headerBg !== 'transparent' ? s.headerBg : '#f3f4f6'} onChange={(v) => set('headerBg', v)} />
        <ChromeColor label={t("inspCellBg")} value={s.cellBg || '#ffffff'} onChange={(v) => set('cellBg', v)} />
        <ChromeColor label={t("inspBorders")} value={s.borderColor} onChange={(v) => set('borderColor', v)} />
        <ChromeSeg label={t("inspBorder")} value={s.tableBorderStyle || 'cells'}
          options={[{ value: 'cells', label: t('inspBorderCells') }, { value: 'rows', label: 'Rows' }, { value: 'none', label: t('inspShadowNone') }]}
          onChange={(v) => set('tableBorderStyle', v)} />
      </StyleGroup>
      )}

      {/* Page background only (global, cascades to every page). */}
      {(isGlobal || isPage) && (
      <StyleGroup id="style-section-page" label={t("inspPageBg")}>
        <ChromeColor label={t("inspPageBgColor")} value={s.catalogBgColor || '#ffffff'} onChange={(v) => set('catalogBgColor', v)} />
        {s.catalogBgColor && s.catalogBgColor !== '#ffffff' && (
          <button onClick={() => set('catalogBgColor', '#ffffff')} className="pl-mono pl-caps"
            style={{ fontSize: 9, color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}>Reset to white</button>
        )}
        {hint('Template pages with their own background override this.')}
        {/* Accentfärgen driver omslagets band, motiven fram och bak, kickerns
            färg och kortlinjens standard — men gick BARA att ändra paketerad
            genom Palette Library, som byter hela paletten på en gång
            (`tpl-accent-swatch`, spec §9 S5). Egen ruta, egen nyckel. Den rör
            medvetet inte `groupHeaderBg`: kategorirubrikens band har en egen
            kontroll på rubriken själv. */}
        <ChromeColor label={t("inspAccent")} value={s.accentColor || '#111111'} onChange={(v) => set('accentColor', v)} />
        {hint('The recurring colour on covers and details — motifs, kicker, card rule.')}
      </StyleGroup>
      )}
    </div>
  );
}
