// Resolves per-role typography from documentStyles with cascading fallbacks.
// Returns a style object ready for inline use. Font features are applied
// globally via CSS on the catalog container (see index.css).

export function nameStyle(ds) {
  return {
    fontFamily: ds.nameFontFamily || ds.headerFontFamily || ds.fontFamily,
    fontSize: `${ds.nameFontSize || ds.headerFontSize || ds.fontSize}px`,
    fontWeight: ds.nameFontWeight || (ds.headerBold === false ? '400' : '600'),
    color: ds.nameColor || ds.headerColor || ds.cellColor,
    textTransform: ds.productNameTransform !== 'none' ? ds.productNameTransform : undefined,
    letterSpacing: ds.productNameSpacing ? `${ds.productNameSpacing / 100}em` : undefined,
  };
}

export function priceStyle(ds) {
  return {
    fontFamily: ds.priceFontFamily || ds.fontFamily,
    fontSize: `${ds.priceFontSize || ds.fontSize}px`,
    fontWeight: ds.priceFontWeight || '400',
    color: ds.priceColor || ds.cellColor,
    letterSpacing: ds.priceLetterSpacing ? `${ds.priceLetterSpacing / 100}em` : undefined,
    fontFeatureSettings: '"tnum"',
  };
}

export function descStyle(ds) {
  const size = ds.descFontSize || Math.round((ds.fontSize || 12) * 0.85);
  return {
    fontFamily: ds.descFontFamily || ds.fontFamily,
    fontSize: `${size}px`,
    fontWeight: ds.descFontWeight || '400',
    fontStyle: ds.descFontStyle || 'italic',
    color: ds.descColor || ds.cellColor,
    opacity: (ds.descOpacity ?? 80) / 100,
  };
}
