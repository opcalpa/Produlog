// Shared template-thumbnail preview. Used by TemplatePickerPanel and
// TemplateDetailModal. Extracted to its own module so both can import without
// a circular dependency.

export function isDarkColor(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

// User templates store the converted documentStyles shape, but MiniCatalogPreview
// expects the CATALOG_TEMPLATES "styles" shape. Adapt for the thumbnail.
export function dsToPreviewStyles(ds = {}) {
  return {
    bgColor: ds.catalogBgColor || ds.bgColor || '#ffffff',
    catalogBgColor: ds.catalogBgColor || ds.bgColor || '#ffffff',
    headingFont: ds.headerFontFamily || ds.fontFamily || 'serif',
    headingColor: ds.headerColor || ds.groupHeaderColor || ds.cellColor || '#1a1a1a',
    accentColor: ds.groupHeaderBg || ds.accentColor || ds.headerColor || '#1a1a1a',
    fontFamily: ds.fontFamily || 'sans-serif',
    tableHeaderBg: ds.headerBg || ds.catalogBgColor || '#ffffff',
    tableHeaderColor: ds.headerColor || '#666666',
    tableStripeBg: ds.tableStripeBg || ds.catalogBgColor || '#ffffff',
    tableBorderColor: ds.borderColor || '#e5e5e5',
    tableBorderStyle: ds.tableBorderStyle || 'cells',
    color: ds.cellColor || '#333333',
    nameFontFamily: ds.nameFontFamily, nameFontWeight: ds.nameFontWeight, nameColor: ds.nameColor,
    priceFontFamily: ds.priceFontFamily, priceFontWeight: ds.priceFontWeight, priceColor: ds.priceColor,
    productNameTransform: ds.productNameTransform,
    productImageRatio: ds.productImageRatio,
    rowGap: ds.rowGap,
  };
}

export function MiniCatalogPreview({ styles: s }) {
  const isDark = isDarkColor(s.bgColor);
  const imgBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const imgIcon = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)';
  const noBorders = s.tableBorderStyle === 'none';
  const borderVal = noBorders ? 'none' : `0.5px solid ${s.tableBorderColor}`;
  const nameFont = s.nameFontFamily || s.fontFamily;
  const priceFont = s.priceFontFamily || s.fontFamily;
  const nameWeight = s.nameFontWeight || '600';
  const priceWeight = s.priceFontWeight || '400';
  const nameColor = s.nameColor || s.color;
  const priceColor = s.priceColor || s.color;
  const nameTransform = s.productNameTransform && s.productNameTransform !== 'none' ? s.productNameTransform : 'none';
  const gap = s.rowGap ? `${Math.max(1, Math.round(s.rowGap / 6))}px` : '2px';

  return (
    <div className="w-full relative overflow-hidden" style={{ backgroundColor: s.catalogBgColor || s.bgColor, aspectRatio: '3 / 4', padding: '10px 9px 8px' }}>
      {/* Cover-style hero band so each gallery card reads as a real catalogue,
          not a placeholder. Full-bleed at the top (escapes the card padding). */}
      {s.previewImage && (
        <div style={{ margin: '-10px -9px 7px', height: '38%', overflow: 'hidden', position: 'relative' }}>
          <img src={s.previewImage} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
      )}
      <div style={{ fontFamily: `"${s.headingFont}", serif`, fontSize: '11px', fontWeight: 700, color: s.headingColor, letterSpacing: s.headingFont === 'Bebas Neue' ? '1.5px' : '-0.01em', lineHeight: 1.1, marginBottom: '6px', textTransform: s.headingFont === 'Bebas Neue' ? 'uppercase' : 'none' }}>
        Collection
      </div>
      <div style={{ height: '1.5px', width: '18px', backgroundColor: s.accentColor, marginBottom: '6px', borderRadius: '1px' }} />
      {!noBorders && (
        <div className="flex items-center gap-1" style={{ backgroundColor: s.tableHeaderBg, border: borderVal, borderRadius: '1.5px', padding: '2px 3px', marginBottom: gap }}>
          <div style={{ width: '8px' }} />
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', flex: 1 }}>Product</div>
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', width: '22px', textAlign: 'right' }}>Price</div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1" style={{ backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent', borderLeft: noBorders ? 'none' : borderVal, borderRight: noBorders ? 'none' : borderVal, borderBottom: noBorders ? 'none' : borderVal, padding: '2.5px 3px' }}>
            <div style={{ width: s.productImageRatio === '3:4' ? '7px' : '8px', height: s.productImageRatio === '3:4' ? '9px' : '8px', backgroundColor: imgBg, borderRadius: '1px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '4px', height: '3px', borderRadius: '0.5px', backgroundColor: imgIcon }} />
            </div>
            <div style={{ fontFamily: `"${nameFont}", sans-serif`, fontSize: '5px', fontWeight: nameWeight, color: nameColor, textTransform: nameTransform, flex: 1, lineHeight: 1.2 }}>
              {['Silk Blazer', 'Linen Trouser', 'Knit Sweater'][i]}
            </div>
            <div style={{ fontFamily: `"${priceFont}", sans-serif`, fontSize: '5px', fontWeight: priceWeight, color: priceColor, opacity: 0.8, width: '22px', textAlign: 'right', fontFeatureSettings: '"tnum"' }}>
              {['€890', '€420', '€340'][i]}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '2.5px', backgroundColor: s.accentColor, opacity: 0.8 }} />
    </div>
  );
}
