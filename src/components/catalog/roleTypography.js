// Resolves per-role typography from documentStyles with cascading fallbacks.
// Returns a style object ready for inline use. Font features are applied
// globally via CSS on the catalog container (see index.css).

import { imageColorFilter } from '../../lib/coverTreatments';
import { vectorShadow } from '../../utils/vectorShadow';
import { readableAccent } from '../../utils/contrast';

// ── Kortets texter som EN grupp ────────────────────────────────────────────
//
// Calle 2026-08-27: "låt säga att jag vill öka text storleken generellt för
// mina product cards texter, allihopa samtidigt, som dom relaterade
// skillnaderna dom har … eller att jag väljer att … styra dom alla till en och
// samma size."
//
// Två nycklar, båda på dokumentet (och multiplicerbara per kort):
//   `cardTextScale`   — en MULTIPLIKATOR (1 = orörd). Varje rolls egen storlek
//                       står kvar; hela gruppen växer proportionellt, så
//                       hierarkin överlever. Reversibel (ta bort nyckeln) och
//                       mall-säker: mallarna skriver bara sina egna nycklar, så
//                       en skala överlever ett mallbyte precis som sidrollernas
//                       S/M/L gör (pageTextStyle.js).
//   `cardTextUniform` — ETT tal i px som alla fem roller får. Ett TILLSTÅND,
//                       inte en engångsoperation: slår man av det kommer
//                       skillnaderna tillbaka. En knapp som skrev om fem nycklar
//                       hade varken gått att ångra efter ett mallbyte eller gått
//                       att läsa av för Kaisa.
//
// NOLLREGRESSION: utan nycklar returneras EXAKT samma strängar som förr —
// samma kod-väg, ingen avrundning, ingen calc(). Det är avsiktligt: 26
// anropsställen och tre testsviter asserterar px-strängar.
const clampScale = (v) => Math.min(2, Math.max(0.5, Number(v) || 1));
// Kort catalog-text-size-global: the same scale reaches the texts OUTSIDE the product card
// too (column headers, category headers, ToC/About/Collection). Only the scale, never
// `cardTextUniform` ("one size" is a product-text idea). 1 = untouched.
export function docTextScale(ds = {}) {
  return ds.cardTextScale == null ? 1 : clampScale(ds.cardTextScale);
}
export function scaledPx(ds, base) {
  const k = docTextScale(ds);
  return k === 1 ? `${base}px` : `${Math.round(base * k)}px`;
}

export function cardTextSizePx(ds, base) {
  const scale = ds.cardTextScale == null ? 1 : clampScale(ds.cardTextScale);
  const uniform = ds.cardTextUniform;
  if (scale === 1 && uniform == null) return `${base}px`;
  return `${Math.round((uniform == null ? base : uniform) * scale)}px`;
}

/**
 * documentStyles sett genom ETT korts ögon: dokumentets skala multiplicerad
 * med kortets egen ("Alla kort" × "Bara detta kort"). Returnerar SAMMA
 * referens när kortet inte har någon egen skala, så den vanliga vägen är
 * gratis och renderingen byte-identisk.
 */
export function scopedCardStyles(ds, meta) {
  if (!meta) return ds;
  const own = meta.cardTextScale;
  const uniform = meta.cardTextUniform;
  if (own == null && uniform === undefined) return ds;
  return {
    ...ds,
    cardTextScale: (ds.cardTextScale == null ? 1 : clampScale(ds.cardTextScale)) * (own == null ? 1 : clampScale(own)),
    cardTextUniform: uniform !== undefined ? uniform : ds.cardTextUniform,
  };
}

// Kortets EGEN ruta (fyllning, kant, radie, vaddering) på dokumentnivå. Fanns
// bara som per-kort-override förut, vilket är varför "Alla kort" inte gick att
// säga. Saknas nycklarna returneras ingenting → mallens utseende är orört.
export function cardBoxStyle(ds = {}) {
  const s = {};
  if (ds.cardFillColor) s.backgroundColor = ds.cardFillColor;
  if (ds.cardBorderColor) s.border = `1px solid ${ds.cardBorderColor}`;
  if (ds.cardRadius != null) s.borderRadius = `${ds.cardRadius}px`;
  if (ds.cardPadding != null) s.padding = `${ds.cardPadding}px`;
  return s;
}

export function nameStyle(ds) {
  return {
    fontFamily: ds.nameFontFamily || ds.headerFontFamily || ds.fontFamily,
    fontSize: cardTextSizePx(ds, ds.nameFontSize || ds.headerFontSize || ds.fontSize),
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
    fontSize: cardTextSizePx(ds, ds.priceFontSize || ds.fontSize),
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
    fontSize: cardTextSizePx(ds, ds.eyebrowFontSize || 8),
    fontWeight: ds.eyebrowFontWeight || '400',
    // Överraden ("01 · PENDANTS") målas i accenten, som är en linjefärg och inte
    // vaktas som text. Mätt 2026-12-01: goatlanes accent #33383c på Luxury Noir
    // blev nästan osynlig. En färg hon satt själv (eyebrowColor) rörs inte.
    color: ds.eyebrowColor || (ds.accentColor ? readableAccent(ds.accentColor, ds.catalogBgColor || '#ffffff') : ds.headingColor),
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
    fontSize: scaledPx(ds, ds.columnHeaderFontSize || ds.headerFontSize || ds.fontSize),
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
    fontSize: cardTextSizePx(ds, ds.metaFontSize || ds.fontSize),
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
// Vektorskuggor: samma mjuka fall som `0 4px 14px` m.fl., men ritade utan
// oskärpa så PDF:en inte rastrerar dem (se utils/vectorShadow.js). Skärmen och
// exporten använder SAMMA sträng: förhandsvisningen är exporten.
const BOX_SHADOW = {
  soft: vectorShadow(4, 14, [0, 0, 0], 0.08),
  lift: vectorShadow(14, 28, [0, 0, 0], 0.14),
  glow: vectorShadow(0, 30, [196, 149, 106], 0.22),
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
    fontSize: cardTextSizePx(ds, size),
    fontWeight: ds.descFontWeight || '400',
    fontStyle: ds.descFontStyle || 'italic',
    color: ds.descColor || ds.cellColor,
    opacity: (ds.descOpacity ?? 80) / 100,
  };
}
