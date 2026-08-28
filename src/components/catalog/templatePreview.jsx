// Shared template-thumbnail previews. Used by TemplatesGallery,
// TemplatePickerPanel and TemplateDetailModal. Extracted to its own module so
// all can import without a circular dependency.
//
// Design-DNA upgrade (2026-08-11, from the handoff explorations audit):
// - MiniCatalogPreview accepts real user products (names/prices) so every
//   thumbnail previews YOUR catalog, not "Silk Blazer".
// - TemplateCoverPreview renders a composed mini-cover (eyebrow + coverLine in
//   the template's display face + accent mark + real product strip) so gallery
//   cards read as seven distinct catalogs instead of near-empty sheets.
// - TemplateDnaStrip exposes each template's design DNA (palette, typeface,
//   personality, N-up) on the card itself.

import { COVER_TREATMENTS } from '../../lib/coverTreatments';
import { mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { NAME_PATTERNS, SKU_PATTERNS, priceColumnIndex } from '../../utils/cardColumns';

export function isDarkColor(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

// User templates store the converted documentStyles shape, but MiniCatalogPreview
// expects the CATALOG_TEMPLATES "styles" shape. Adapt for the thumbnail.
//
// 🔑 EN KÄLLA (tpl-thumbnail-truth, 2026-08-28). Den här adaptern är numera den
// ENDA vägen till en miniatyr — även för inbyggda mallar, via
// templatePreviewStyles() nedan. Förut läste galleriet mallens `styles` RÅTT,
// och fem nycklar där (`bgColor`, `headingColor`, `imageStyle`, `tableStripeBg`,
// `tableHeaderColor`) når aldrig katalogen: fyra mappas inte alls och den femte
// härleds om. Kortet visade alltså färger sidan aldrig producerar. Mätning och
// dom: specs/mall-verktyg-paritet-2026-08-28.md §4.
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
    categoryHeaderStyle: ds.categoryHeaderStyle,
    color: ds.cellColor || '#333333',
    nameFontFamily: ds.nameFontFamily, nameFontWeight: ds.nameFontWeight, nameColor: ds.nameColor,
    priceFontFamily: ds.priceFontFamily, priceFontWeight: ds.priceFontWeight, priceColor: ds.priceColor,
    productNameTransform: ds.productNameTransform,
    productNameSpacing: ds.productNameSpacing,
    priceLetterSpacing: ds.priceLetterSpacing,
    productImageRatio: ds.productImageRatio,
    rowGap: ds.rowGap,
    layout: ds.layout,
    cardsPerRow: ds.cardsPerRow,
    // Omslagets komposition — mappade nycklar, så gallerikortets omslag talar
    // samma vokabulär som den riktiga framsidan.
    coverAccent: ds.coverAccent,
    coverImageTreatment: ds.coverImageTreatment,
  };
}

// Den enda vägen från en INBYGGD mall till miniatyrstilar: genom exakt samma
// mappning katalogen använder. Ett gallerikort kan därför inte visa ett värde
// katalogen inte producerar.
//
// `previewImage` är gallerie-METADATA — den bor i `styles` men når aldrig
// documentStyles (och ska inte göra det: den är ett fotografi för kortet, inte
// en katalogstil). Därför bärs den över uttryckligen, inte tyst genom mappningen.
export function templatePreviewStyles(template) {
  if (!template) return {};
  return {
    ...dsToPreviewStyles(mapTemplateToDocumentStyles(template)),
    previewImage: template.styles?.previewImage,
  };
}

// Pick a small sample of REAL products (name + price) from the live table so
// template previews render the user's own catalog. Pure — callers read the
// table store themselves. Falls back to null (callers keep their defaults).
export function sampleProductsFromTable(headers = [], rows = [], count = 3) {
  if (!headers.length || !rows.length) return null;
  let nameIdx = headers.findIndex((h) => NAME_PATTERNS.test((h?.name || '').trim()));
  if (nameIdx === -1) {
    nameIdx = headers.findIndex(
      (h) => (h?.type === 'text' || !h?.type) && !SKU_PATTERNS.test((h?.name || '').trim())
    );
  }
  if (nameIdx === -1) return null;
  const priceIdx = priceColumnIndex(headers);
  const out = [];
  for (const row of rows) {
    const name = (row?.cells?.[nameIdx] || '').toString().trim();
    if (!name) continue;
    const price = priceIdx !== -1 ? (row.cells?.[priceIdx] || '').toString().trim() : '';
    out.push({ name, price });
    if (out.length >= count) break;
  }
  return out.length ? out : null;
}

const FALLBACK_PRODUCTS = [
  { name: 'Silk Blazer', price: '€890' },
  { name: 'Linen Trouser', price: '€420' },
  { name: 'Knit Sweater', price: '€340' },
];

export function MiniCatalogPreview({ styles: s, products }) {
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
  const baseData = products && products.length ? products : FALLBACK_PRODUCTS;
  const rowsData = baseData.slice(0, 3);

  // Honor the template's actual product-page layout: card templates preview a
  // card grid at their own cardsPerRow, only table templates preview a table.
  // (Calle 2026-08-23: a table "Collection" page under-sold every card
  // template — all previews looked like the same list, just recolored.)
  const isCards = s.layout != null && s.layout !== 'table';
  const cols = Math.min(Math.max(Number(s.cardsPerRow) || 3, 1), 4);
  const cardCount = cols === 1 ? 2 : cols * 2;
  const cardsData = Array.from({ length: cardCount }, (_, i) => baseData[i % baseData.length]);
  const imgRatio = s.productImageRatio === '3:4' ? '3 / 4' : s.productImageRatio === '4:3' ? '4 / 3' : '1 / 1';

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
      {isCards ? (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: cols >= 4 ? '3px' : '5px' }}>
          {cardsData.map((p, i) => (
            <div key={i} style={{ border: borderVal, padding: noBorders ? 0 : '2px' }}>
              <div style={{ aspectRatio: imgRatio, backgroundColor: imgBg, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '2.5px' }}>
                <div style={{ width: '35%', height: '28%', borderRadius: '0.5px', backgroundColor: imgIcon }} />
              </div>
              <div style={{ fontFamily: `"${nameFont}", sans-serif`, fontSize: cols >= 4 ? '3.5px' : '4.5px', fontWeight: nameWeight, color: nameColor, textTransform: nameTransform, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {p.name}
              </div>
              <div style={{ fontFamily: `"${priceFont}", sans-serif`, fontSize: cols >= 4 ? '3.5px' : '4.5px', fontWeight: priceWeight, color: priceColor, opacity: 0.8, fontFeatureSettings: '"tnum"', whiteSpace: 'nowrap' }}>
                {p.price}
              </div>
            </div>
          ))}
        </div>
      ) : (
      <>
      {!noBorders && (
        <div className="flex items-center gap-1" style={{ backgroundColor: s.tableHeaderBg, border: borderVal, borderRadius: '1.5px', padding: '2px 3px', marginBottom: gap }}>
          <div style={{ width: '8px' }} />
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', flex: 1 }}>Product</div>
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, letterSpacing: '0.04em', textTransform: 'uppercase', width: '22px', textAlign: 'right' }}>Price</div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {rowsData.map((p, i) => (
          <div key={i} className="flex items-center gap-1" style={{ backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent', borderLeft: noBorders ? 'none' : borderVal, borderRight: noBorders ? 'none' : borderVal, borderBottom: noBorders ? 'none' : borderVal, padding: '2.5px 3px' }}>
            <div style={{ width: s.productImageRatio === '3:4' ? '7px' : '8px', height: s.productImageRatio === '3:4' ? '9px' : '8px', backgroundColor: imgBg, borderRadius: '1px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '4px', height: '3px', borderRadius: '0.5px', backgroundColor: imgIcon }} />
            </div>
            <div style={{ fontFamily: `"${nameFont}", sans-serif`, fontSize: '5px', fontWeight: nameWeight, color: nameColor, textTransform: nameTransform, flex: 1, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {p.name}
            </div>
            <div style={{ fontFamily: `"${priceFont}", sans-serif`, fontSize: '5px', fontWeight: priceWeight, color: priceColor, opacity: 0.8, minWidth: '22px', textAlign: 'right', fontFeatureSettings: '"tnum"', whiteSpace: 'nowrap' }}>
              {p.price}
            </div>
          </div>
        ))}
      </div>
      </>
      )}
      <div className="absolute bottom-0 left-0 right-0" style={{ height: '2.5px', backgroundColor: s.accentColor, opacity: 0.8 }} />
    </div>
  );
}

// The accent mark under the cover line, honoring the template's coverAccent
// vocabulary (rule / double / dot / diamond / tapered) at thumbnail scale.
function CoverAccentMark({ kind, color }) {
  switch (kind) {
    case 'double':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, margin: '7px 0' }}>
          <div style={{ height: 1.5, width: 22, backgroundColor: color }} />
          <div style={{ height: 1.5, width: 22, backgroundColor: color }} />
        </div>
      );
    case 'dot':
      return <div style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: color, margin: '7px 0' }} />;
    case 'diamond':
      return <div style={{ width: 5, height: 5, backgroundColor: color, transform: 'rotate(45deg)', margin: '7px 1px' }} />;
    case 'tapered':
      return <div style={{ height: 2, width: 26, background: `linear-gradient(90deg, ${color}, transparent)`, margin: '7px 0' }} />;
    default:
      return <div style={{ height: 1.5, width: 20, backgroundColor: color, margin: '7px 0' }} />;
  }
}

// Composed mini-cover for gallery cards: hero image (with the template's
// cover treatment), eyebrow, the coverLine set in the display face, accent
// mark, then a strip of REAL products in the template's role typography.
// Portrait 3:4 like a real catalogue cover.
export function TemplateCoverPreview({ template, products }) {
  const s = templatePreviewStyles(template);
  const isDark = isDarkColor(s.catalogBgColor || s.bgColor);
  const paper = s.catalogBgColor || s.bgColor || '#ffffff';
  const ink = s.headingColor || '#1a1a1a';
  const accent = s.accentColor || ink;
  const headFont = s.headingFont || s.fontFamily || 'serif';
  const isBebas = headFont === 'Bebas Neue';
  const treatment = COVER_TREATMENTS[s.coverImageTreatment]?.filter;
  const rowsData = (products && products.length ? products : FALLBACK_PRODUCTS).slice(0, 2);
  const nameFont = s.nameFontFamily || s.fontFamily;
  const priceFont = s.priceFontFamily || s.fontFamily;
  const nameTransform = s.productNameTransform && s.productNameTransform !== 'none' ? s.productNameTransform : 'none';
  const hairline = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)';

  return (
    <div style={{ position: 'absolute', inset: 0, background: paper, color: ink, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* hero band with the template's own image treatment */}
      {s.previewImage && (
        <div style={{ height: '42%', overflow: 'hidden', flexShrink: 0 }}>
          <img
            src={s.previewImage}
            alt=""
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: treatment || 'none' }}
          />
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '12px 14px 10px' }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 7, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5 }}>
          Collection 2026
        </span>
        <div style={{ flex: 1 }} />
        <div
          style={{
            fontFamily: `'${headFont}', serif`,
            fontSize: 26,
            fontWeight: isBebas ? 400 : 500,
            lineHeight: 0.98,
            letterSpacing: isBebas ? '0.04em' : '-0.03em',
            textTransform: isBebas ? 'uppercase' : 'none',
          }}
        >
          {template.coverLine || template.name}
        </div>
        <CoverAccentMark kind={s.coverAccent} color={accent} />
        {/* real product strip — YOUR catalog, in the template's role type */}
        <div style={{ borderTop: `1px solid ${hairline}`, paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {rowsData.map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontFamily: `'${nameFont}', sans-serif`, fontSize: 7.5, fontWeight: s.nameFontWeight || '500', color: s.nameColor || ink, textTransform: nameTransform, letterSpacing: nameTransform === 'uppercase' ? '0.06em' : 'normal', flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {p.name}
              </span>
              <span style={{ fontFamily: `'${priceFont}', sans-serif`, fontSize: 7, fontWeight: s.priceFontWeight || '400', color: s.priceColor || ink, opacity: 0.85, whiteSpace: 'nowrap', fontFeatureSettings: '"tnum"' }}>
                {p.price}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Design-DNA strip under each gallery card: palette dots · display face set in
// itself · N-up, then the personality chips. Reads the same dimensions the
// design-judge rubric scores — the gallery and the eval harness speak one
// language.
export function TemplateDnaStrip({ template }) {
  const s = templatePreviewStyles(template);
  const palette = [
    ['Paper', s.catalogBgColor || s.bgColor],
    ['Heading', s.headingColor],
    ['Body', s.color],
    ['Accent', s.accentColor],
  ].filter(([, c]) => !!c);
  const headFont = s.headingFont || s.fontFamily;
  const perRow = s.layout === 'table' ? 'table' : `${s.cardsPerRow || 1}-up`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', gap: 3 }}>
          {palette.map(([name, c]) => (
            <span
              key={name}
              title={`${name} · ${c}`}
              style={{ width: 11, height: 11, background: c, border: '1px solid var(--rule-2)', display: 'inline-block' }}
            />
          ))}
        </div>
        <span style={{ width: 1, height: 11, background: 'var(--rule-2)' }} />
        <span style={{ fontFamily: `'${headFont}', serif`, fontSize: 11, color: 'var(--fg-2)', flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {headFont}
        </span>
        <span className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>{perRow}</span>
      </div>
      {Array.isArray(template.personality) && template.personality.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {template.personality.map((p) => (
            <span key={p} className="pl-mono" style={{ fontSize: 8, padding: '1.5px 6px', background: 'var(--bg-3)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {p}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
