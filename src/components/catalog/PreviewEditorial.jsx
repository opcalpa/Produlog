import { useState, useEffect } from 'react';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { applyStyle, overrideStyle, overrideImageSrc, overrideImgColor, nameElementId, cellElementId, imageElementId, ROLE } from '../../lib/catalogOverrides';
import { nameStyle, priceStyle, descStyle, imageTreatment } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';
import { pickTextColor, luminance } from '../../utils/contrast';
import useAutoCutoutStore from '../../store/useAutoCutoutStore';
import { resolveHeroCutout } from '../../lib/heroCutout';
import useImageFailures from '../../store/useImageFailures';
import { heroRoleFor } from '../../lib/imageRoleColumns';
import { placeholderInitial, isPriceHeader, isDescriptionHeader, isWholesaleName, wholesalePriceColumnIndex, NAME_PATTERNS, fallbackNameIndex } from '../../utils/cardColumns';

function HeroImage({ src, focalX, focalY, bgColor, productName, sku, categoryName, accentColor, font, elementId, styleOverride, treatment }) {
  const [failed, setFailed] = useState(false);
  // Ett omförsök ska verkligen HÄMTA om: den lokala flaggan nollställs och
  // `key={retryToken}` monterar om <img> så webbläsaren går ut på nätet igen.
  // Utan bådadera hade knappen sett ut att göra något utan att göra det.
  const retryToken = useImageFailures((st) => st.retryToken);
  useEffect(() => { setFailed(false); }, [retryToken]);
  // imgColor is folded into `treatment`; keep it out of inline style.
  const { imgColor: _ic, ...cssOverride } = styleOverride || {};

  if (src && !failed) {
    return (
      <img
        key={retryToken}
        src={src}
        alt=""
        data-style-target="image" data-style-label="Product image"
        data-element-id={elementId}
        data-role={ROLE.image}
        style={applyStyle({
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: `${focalX}% ${focalY}%`,
          display: 'block',
          ...treatment,
        }, cssOverride)}
        onError={() => { setFailed(true); useImageFailures.getState().note(src); }}
        onLoad={() => useImageFailures.getState().noteOk(src)}
      />
    );
  }

  return (
    <div
      data-style-target="image" data-style-label="Product image"
      data-element-id={elementId}
      data-role={ROLE.image}
      style={applyStyle({
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        backgroundColor: bgColor,
      }, cssOverride)}
    >
      <span
        style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          backgroundColor: accentColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 28,
          fontWeight: 500,
          color: pickTextColor(accentColor),
          fontFamily: font,
          lineHeight: 1,
        }}
      >
        {placeholderInitial(productName, sku)}
      </span>
      {categoryName && (
        <span
          style={{
            fontSize: 10,
            color: '#9ca3af',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            fontFamily: font,
          }}
        >
          {categoryName}
        </span>
      )}
    </div>
  );
}

export default function PreviewEditorial({
  headers,
  rows,
  selectedColumns,
  documentStyles,
  imageLookup,
  skuColumnIndex,
}) {
  const ds = documentStyles || {};
  const overrides = useCatalogPageStore((s) => s.overrides);
  const cutouts = useAutoCutoutStore((s) => s.cutouts);
  const requestCutout = useAutoCutoutStore((s) => s.request);

  // Find first group header (if any) and first data row
  let groupHeader = null;
  let row = null;
  for (const r of rows) {
    if (r._groupHeader && !groupHeader) {
      groupHeader = r;
    } else if (!r._groupHeader && !row) {
      row = r;
    }
    if (row) break;
  }
  if (!row) return null;

  const headerFontSize = ds.headerFontSize || 12;

  // Find image column and text columns (hard rule: one hero per product)
  let heroColIndex = null;
  const textColumns = [];
  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    const isImageCol = header.type === 'image' || header.type === 'image-library';
    if (heroColIndex === null && isImageCol) {
      heroColIndex = ci;
    } else if (isImageCol) {
      continue; // extra image columns ignored
    } else {
      textColumns.push(ci);
    }
  }

  // Get hero image with full cascade: column URL → SKU library → category image
  // P1a images-as-roles: Editorial is single-hero per product; uses the first
  // declared role in imageRoleColumns (default 'main').
  const hasActiveImages = !!(imageLookup?.hasProductImages || imageLookup?.hasCategoryImages);
  const heroRole = heroRoleFor(ds, hasActiveImages) || 'main';
  const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
  const libraryImage = sku ? imageLookup?.getProductImage(sku, heroRole) : null;
  const catColForImage = headers.findIndex(
    (h) => h && (h.type === 'category' || /category|kategori/i.test(h.name || ''))
  );
  const categoryNameForImage = catColForImage >= 0 ? (row.cells[catColForImage] ?? '').trim() : '';
  const categoryImage = categoryNameForImage
    ? imageLookup?.getCategoryImage?.(categoryNameForImage, heroRole)
    : null;
  const eImgEid = imageElementId(row.id);
  const rawHeroSrc = overrideImageSrc(overrides, eImgEid)
    || (heroColIndex !== null ? row.cells[heroColIndex] : null)
    || libraryImage
    || categoryImage
    || null;
  const { src: heroSrc, isCutout: heroIsCutout } = resolveHeroCutout(
    rawHeroSrc, ds, cutouts, requestCutout, imageLookup?.isCutout?.(rawHeroSrc)
  );

  // Separate name, price, description, and other columns.
  //
  // 🔑 DEN HÄR RADEN VAR ETT TREDJE SYSKON SOM SA EMOT. Den tog `textColumns[0]`
  // — första textkolumnen — medan PreviewCards och PreviewGrid båda använder
  // NAME_PATTERNS + fallbackNameIndex, den plockning cardColumns.js beskriver
  // som "the SINGLE canonical pick shared by the catalog cards, the grid, the
  // agent context and the table". Editorial fick aldrig det memot.
  //
  // Konsekvens, mätt på en riktig Google-feed 2026-08-25: feedens kolumnordning
  // börjar på `SKU`, så VARJE kort i Editorial-mallen titulerades "NB-201" i
  // stället för "Brenn Pendant 40". Samma sak gäller vilket kalkylark som helst
  // vars första kolumn är ett artikelnummer — buggen är alltså inte feedens,
  // feeden bara avslöjade den. Fjärde gången samma två-bilder-av-datat-klass.
  const namedCol = textColumns.find((ci) => NAME_PATTERNS.test((headers[ci]?.name || '').trim()));
  // `?? null` och inte `||`: kolumnindex 0 är falsigt men fullt giltigt.
  const nameColIndex = namedCol ?? fallbackNameIndex(textColumns, headers) ?? null;
  const productName = nameColIndex !== null ? (row.cells[nameColIndex] ?? '') : '';

  // Price via the cardColumns canon (was a local includes('price') check that
  // missed Swedish "Pris"/"Utpris" AND ignored linesheet priceMode — cowork
  // R6 fynd: a wholesale link in editorial layout kept showing retail).
  let priceColIndex = null;
  let descColIndex = null;
  const otherColumns = [];

  for (const ci of textColumns) {
    if (ci === nameColIndex) continue;
    const header = headers[ci];
    if (!header) continue;
    if (priceColIndex === null && isPriceHeader(header)) {
      priceColIndex = ci;
    } else if (!descColIndex && isDescriptionHeader(header)) {
      descColIndex = ci;
    } else {
      otherColumns.push(ci);
    }
  }

  // Linesheet price mode (fable-4): same swap as Cards/Grid.
  if (ds.priceMode === 'wholesale') {
    const w = wholesalePriceColumnIndex(headers);
    if (w >= 0) priceColIndex = w;
  } else if (priceColIndex !== null && isWholesaleName(headers[priceColIndex]?.name)) {
    const retail = headers.findIndex((h) => isPriceHeader(h) && !isWholesaleName(h?.name));
    if (retail >= 0) priceColIndex = retail;
  }

  const priceHeader = priceColIndex !== null ? headers[priceColIndex] : null;
  const price = priceColIndex !== null ? formatCellValue(row.cells[priceColIndex] ?? '', priceHeader) : '';
  const description = descColIndex !== null ? (row.cells[descColIndex] ?? '') : '';

  const isDarkPage = luminance(ds.catalogBgColor || '#ffffff') < 0.35;
  const placeholderBg = ds.productImageBg || (isDarkPage ? '#2a2a2a' : '#f3f4f6');
  const placeholderAccent = ds.borderColor || (isDarkPage ? '#4b5563' : '#cbd5e1');

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: ds.fontFamily,
        fontSize: ds.fontSize ? `${ds.fontSize}px` : '11px',
        color: ds.cellColor || '#1f2937',
        overflow: 'hidden',
      }}
    >
      {/* Group header — category name above product */}
      {groupHeader && (
        <div
          data-style-target="group" data-style-label="Category header"
          style={{
            padding: '8px 12px',
            fontFamily: ds.headerFontFamily || ds.fontFamily,
            fontSize: `${(ds.headerFontSize || 12) * 1.1}px`,
            fontWeight: 600,
            color: ds.groupHeaderColor || ds.headerColor || '#1a1a1a',
            borderBottom: `1px solid ${ds.borderColor || '#e5e7eb'}`,
            letterSpacing: '-0.01em',
            flexShrink: 0,
          }}
        >
          {groupHeader.categoryName}
        </div>
      )}

      {/* Hero image — top 65% */}
      <div
        style={{
          flex: '0 0 65%',
          width: '100%',
          backgroundColor: placeholderBg,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <HeroImage
          src={heroSrc}
          focalX={ds.productImageFocalX ?? 50}
          focalY={ds.productImageFocalY ?? 50}
          bgColor={placeholderBg}
          productName={productName}
          sku={sku}
          categoryName={categoryNameForImage}
          accentColor={placeholderAccent}
          font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
          elementId={eImgEid}
          styleOverride={overrideStyle(overrides, eImgEid)}
          treatment={imageTreatment(ds, heroIsCutout, overrideImgColor(overrides, eImgEid))}
        />
      </div>

      {/* Product info — bottom 35% */}
      <div
        style={{
          flex: '0 0 35%',
          padding: `${ds.imageTextGap ?? 16}px 24px 16px`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          gap: '6px',
          overflow: 'hidden',
        }}
      >
        {/* Name and price row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          {productName && (
            <div
              data-style-target="header" data-style-label="Product name"
              data-element-id={nameElementId(row.id)}
              data-role={ROLE.name}
              style={applyStyle({
                ...nameStyle(ds),
                fontSize: `${ds.nameFontSize || Math.round(headerFontSize * 2)}px`,
                lineHeight: 1.15,
                letterSpacing: ds.productNameSpacing ? `${ds.productNameSpacing / 100}em` : '-0.02em',
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }, overrideStyle(overrides, nameElementId(row.id)))}
            >
              {productName}
            </div>
          )}
          {price && (
            <div
              data-style-target="body" data-style-label="Price"
              data-element-id={cellElementId(row.id, priceHeader?.id || 'price')}
              data-role={ROLE.price}
              style={applyStyle({
                ...priceStyle(ds),
                fontSize: `${ds.priceFontSize || Math.round(headerFontSize * 1.4)}px`,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }, overrideStyle(overrides, cellElementId(row.id, priceHeader?.id || 'price')))}
            >
              {price}
            </div>
          )}
        </div>

        {/* Description */}
        {description && (
          <div
            data-style-target="body" data-style-label="Description"
            data-element-id={cellElementId(row.id, 'desc')}
            data-role={ROLE.desc}
            style={applyStyle({
              ...descStyle(ds),
              lineHeight: 1.5,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
            }, overrideStyle(overrides, cellElementId(row.id, 'desc')))}
          >
            {description}
          </div>
        )}

        {/* Other columns as label-value pairs */}
        {otherColumns.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              marginTop: '4px',
            }}
          >
            {otherColumns.map((ci) => {
              const header = headers[ci];
              if (!header) return null;
              const value = row.cells[ci] ?? '';
              if (!value) return null;
              const showHeader = !ds.hideColumnHeaders && !(ds.hiddenColumnTitles || []).includes(ci);
              return (
                <div key={header.id} style={{ lineHeight: 1.4 }}>
                  {showHeader && (
                    <>
                      <span
                        data-style-target="header" data-style-label="Header font & size"
                        style={{
                          fontFamily: ds.headerFontFamily,
                          fontSize: ds.headerFontSize
                            ? `${ds.headerFontSize}px`
                            : undefined,
                          fontWeight: 600,
                          color: ds.headerColor || '#9ca3af',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                        }}
                      >
                        {(ds.columnTitleOverrides || {})[ci] || header.name}
                      </span>
                      {'  '}
                    </>
                  )}
                  <span data-style-target="body" data-style-label="Body text" style={{ color: ds.cellColor || '#374151' }}>
                    {header.type === 'image' && value ? (
                      <img
                        src={value}
                        alt=""
                        style={{
                          width: 24,
                          height: 24,
                          objectFit: 'cover',
                          borderRadius: 3,
                          display: 'inline-block',
                          verticalAlign: 'middle',
                        }}
                      />
                    ) : (
                      formatCellValue(value, header)
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
