// Resolves per-role typography from documentStyles with cascading fallbacks.
// Returns a style object ready for inline use. Font features are applied
// globally via CSS on the catalog container (see index.css).

import { imageColorFilter } from '../../lib/coverTreatments';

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

// ── Fältens ETIKETT ("NAME:", "SKU:", "Price:") ────────────────────────────
//
// Calle 2026-08-27, på Maja-mallen: "ifall jag vill ha samma storlek och stil
// på header title, typ 'NAME:' som värdet på name i den produkten, så verkar
// jag inte kunna ändra det i Selection? om jag klickar på 'Name:' så kan jag
// ändra size, men det är bara på själva name värdet som ändras då, inte själva
// header värdet Name i sig?!"
//
// Mätt: han hade rätt. Etiketten styrdes ENBART av dokumentets rubrikstil
// (`header*` — samma nycklar som tabellens kolumnrubriker), medan värdet styrs
// av rollens stil (`name*`/`meta*`/`price*`). Inspektorn redigerar rollen, så
// etiketten stod orörd hur man än drog i reglaget.
//
// Tre lägen, EN nyckel (`fieldLabelMode`), undefined = som förut:
//   'header' (default) — dokumentets rubrikstil, precis som i dag
//   'match'            — etiketten följer VÄRDET: samma familj, storlek, vikt,
//                        färg. "Många vill säkert bara ha exakt samma."
//   'custom'           — egen storlek/vikt/färg (`fieldLabel*`), familjen ärvs
//                        från värdet så de aldrig spretar i typsnitt.
//
// Skiftläget (`fieldLabelTransform`) ligger UTANFÖR lägena: "NAME:" kontra
// "Name:" är ett eget beslut oavsett om etiketten följer rubriken eller värdet.
// Bara CSS-lägena — versaler, gemener, stor bokstav i varje ord. "Inledande
// stor bokstav i varje mening" och "växla skiftläge" är inte stilar utan
// omskrivningar av texten, och en etikett är en textrad; de hör hemma som en
// datakorrigering, inte i typografin.
export function fieldLabelStyle(ds = {}, kind = 'meta') {
  const value = kind === 'name' ? nameStyle(ds) : kind === 'price' ? priceStyle(ds) : metaStyle(ds);
  const mode = ds.fieldLabelMode || 'header';
  const tr = ds.fieldLabelTransform;
  const textTransform = tr && tr !== 'none' ? tr : undefined;
  if (mode === 'match') {
    return { fontFamily: value.fontFamily, fontSize: value.fontSize, fontWeight: value.fontWeight, color: value.color, textTransform };
  }
  if (mode === 'custom') {
    return {
      fontFamily: value.fontFamily,
      fontSize: ds.fieldLabelFontSize ? `${ds.fieldLabelFontSize}px` : value.fontSize,
      fontWeight: ds.fieldLabelBold === false ? '400' : '700',
      color: ds.fieldLabelColor || value.color,
      textTransform,
    };
  }
  return {
    fontFamily: ds.headerFontFamily,
    fontSize: ds.headerFontSize ? `${ds.headerFontSize}px` : undefined,
    fontWeight: ds.headerBold === false ? 'normal' : 'bold',
    color: ds.headerColor,
    textTransform,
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

// productEyebrow — the small "02 · KITCHEN" kicker above the product name on
// minimal cards. Own documentStyles keys (cascade: eyebrow → body font,
// accent → heading colour) so it's a first-class selectable object like name
// and price, with the previously-hardcoded values as fallbacks.
export function eyebrowStyle(ds) {
  return {
    fontFamily: ds.eyebrowFontFamily || ds.fontFamily,
    fontSize: `${ds.eyebrowFontSize || 8}px`,
    fontWeight: ds.eyebrowFontWeight || '400',
    color: ds.eyebrowColor || ds.accentColor || ds.headingColor,
    letterSpacing: '0.22em',
    textTransform: 'uppercase',
  };
}

// tableColumnHeader — the <thead> row of the Table layout. Own documentStyles
// keys (cascade: columnHeader -> header -> body) so column titles can be styled
// as their own object, like every other thing on the page.
export function columnHeaderStyle(ds) {
  return {
    fontFamily: ds.columnHeaderFontFamily || ds.headerFontFamily || ds.fontFamily,
    fontSize: `${ds.columnHeaderFontSize || ds.headerFontSize || ds.fontSize}px`,
    fontWeight: ds.columnHeaderFontWeight || (ds.headerBold === false ? 'normal' : 'bold'),
    color: ds.columnHeaderColor || undefined,
  };
}

// productMeta — secondary cells (SKU, Category label, etc). Previously inherited
// from priceStyle which forced coupling between Price and Meta typography. Now
// has its own documentStyles keys (cascade: meta → body) so users can style
// SKU labels distinctly from prices.
export function metaStyle(ds) {
  return {
    fontFamily: ds.metaFontFamily || ds.fontFamily,
    fontSize: `${ds.metaFontSize || ds.fontSize}px`,
    fontWeight: ds.metaFontWeight || '400',
    color: ds.metaColor || ds.cellColor,
    letterSpacing: ds.metaLetterSpacing ? `${ds.metaLetterSpacing / 100}em` : undefined,
  };
}

const DROP_SHADOW = {
  soft: 'drop-shadow(0 6px 9px rgba(0,0,0,0.14))',
  lift: 'drop-shadow(0 16px 20px rgba(0,0,0,0.22))',
  glow: 'drop-shadow(0 12px 26px rgba(196,149,106,0.40))',
};
const BOX_SHADOW = {
  soft: '0 4px 14px rgba(0,0,0,0.08)',
  lift: '0 14px 28px rgba(0,0,0,0.14)',
  glow: '0 0 30px rgba(196,149,106,0.22)',
};

// Premium image treatment. `transparent` bg-mode only engages once an image
// is an actual cutout (alpha PNG) — plain photos keep cover/solid so the
// template's intent never degrades a non-cutout image. drop-shadow follows
// the alpha silhouette (the Aesop/Muuto look); box-shadow frames solid photos.
// Photo filters (B&W, saturation) compose into the same filter chain as
// drop-shadow so order matters: tone first, then shadow.
function photoFilterChain(ds) {
  const parts = [];
  if (ds.photoBW) parts.push('grayscale(100%)');
  if (ds.photoSaturation != null && ds.photoSaturation !== 100) {
    parts.push(`saturate(${ds.photoSaturation}%)`);
  }
  return parts;
}

export function imageTreatment(ds, isCutout, imgColor) {
  const shadow = ds.imageShadow || 'none';
  const transparentActive = ds.imageBgMode === 'transparent' && isCutout;
  // A per-image colour override REPLACES the catalog-wide photo tone (B&W /
  // saturation), mirroring how covers work. '' means "explicitly no tone"
  // (e.g. the True preset on a B&W catalog); undefined means inherit global.
  const colorF = imageColorFilter(imgColor);
  const photoFilters = colorF != null ? (colorF ? [colorF] : []) : photoFilterChain(ds);

  if (transparentActive) {
    const chain = [...photoFilters];
    if (shadow !== 'none') chain.push(DROP_SHADOW[shadow]);
    return {
      objectFit: 'contain',
      backgroundColor: 'transparent',
      boxSizing: 'border-box',
      padding: '7%',
      filter: chain.length ? chain.join(' ') : undefined,
    };
  }
  return {
    boxShadow: shadow !== 'none' ? BOX_SHADOW[shadow] : undefined,
    filter: photoFilters.length ? photoFilters.join(' ') : undefined,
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
