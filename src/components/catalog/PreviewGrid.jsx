import { forwardRef, useState } from 'react';
import CategoryHeader from './CategoryHeader';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import { applyStyle, overrideStyle, overrideImageSrc, cellElementId, nameElementId, cardElementId, imageElementId, ROLE } from '../../lib/catalogOverrides';
import { nameStyle, priceStyle, descStyle, metaStyle, imageTreatment } from './roleTypography';
import { formatCellValue } from '../../utils/formatCell';
import { pickTextColor, luminance } from '../../utils/contrast';
import useAutoCutoutStore from '../../store/useAutoCutoutStore';
import { resolveHeroCutout } from '../../lib/heroCutout';
import { heroRoleFor } from '../../lib/imageRoleColumns';

function HeroImage({ src, aspectRatio, focalX, focalY, bgColor, productName, categoryName, accentColor, font, elementId, styleOverride, treatment }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src} alt=""
        data-style-target="image" data-style-label="Image size & ratio"
        data-element-id={elementId}
        data-role={ROLE.image}
        style={applyStyle({ width: '100%', aspectRatio, objectFit: 'cover', objectPosition: `${focalX}% ${focalY}%`, display: 'block', backgroundColor: bgColor, ...treatment }, styleOverride)}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div data-style-target="image" data-style-label="Image size & ratio"
      data-element-id={elementId}
      data-role={ROLE.image}
      style={applyStyle({ width: '100%', aspectRatio, backgroundColor: bgColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '6px' }, styleOverride)}>
      <span style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 500, color: pickTextColor(accentColor), fontFamily: font }}>
        {(productName || '?').charAt(0).toUpperCase()}
      </span>
      {categoryName && <span style={{ fontSize: 8, color: '#9ca3af', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{categoryName}</span>}
    </div>
  );
}

const NAME_PATTERNS = /^(name|namn|product|produkt|title|titel|item)$/i;
const PRICE_PATTERNS = /^(price|pris|cost|kostnad|retail|rek\.?\s*pris)$/i;
const DESC_PATTERNS = /desc|about|detail/i;

const RATIO_MAP = {
  '1:1': '1 / 1',
  '3:4': '3 / 4',
  '4:3': '4 / 3',
  '16:9': '16 / 9',
};

const PreviewGrid = forwardRef(function PreviewGrid(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex },
  ref
) {
  const ds = documentStyles || {};
  const cardsPerRow = ds.cardsPerRow ?? 3;
  const isMinimal = ds.cardDensity === 'minimal';
  const nameTransform = ds.productNameTransform || 'none';
  const nameSpacing = ds.productNameSpacing ? `${ds.productNameSpacing / 100}em` : undefined;
  const aspectRatio = RATIO_MAP[ds.productImageRatio] || RATIO_MAP['3:4'];
  const isDarkPage = luminance(ds.catalogBgColor || '#ffffff') < 0.35;
  const placeholderBg = ds.productImageBg || (isDarkPage ? '#2a2a2a' : '#f5f5f4');
  const placeholderAccent = ds.borderColor || (isDarkPage ? '#4b5563' : '#e5e7eb');

  let nameColIndex = null;
  let priceColIndex = null;
  let heroColIndex = null;
  let descColIndex = null;
  let firstTextColIndex = null;

  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    const isImageCol = header.type === 'image' || header.type === 'image-library';
    if (heroColIndex === null && isImageCol) {
      heroColIndex = ci;
      continue;
    }
    if (isImageCol) continue; // hard rule: one hero per card
    if (firstTextColIndex === null) firstTextColIndex = ci;
    if (nameColIndex === null && NAME_PATTERNS.test(header.name.trim())) {
      nameColIndex = ci;
    }
    if (priceColIndex === null && PRICE_PATTERNS.test(header.name.trim())) {
      priceColIndex = ci;
    }
    if (descColIndex === null && DESC_PATTERNS.test(header.name.trim())) {
      descColIndex = ci;
    }
  }
  // Fallback: first non-image text column as name (so the initial-letter placeholder works
  // when header names don't match strict NAME_PATTERNS, e.g. Swedish "PRODUKTNAMN").
  if (nameColIndex === null) nameColIndex = firstTextColIndex;

  const useLibraryHero = heroColIndex === null && imageLookup?.hasProductImages;

  const nameFontSize = Math.round((ds.headerFontSize || 13) * 1.2);

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, minmax(0, 1fr))`,
    rowGap: `${ds.rowGap ?? 24}px`,
    columnGap: `${ds.columnGap ?? 24}px`,
    width: '100%',
    height: '100%',
    alignContent: 'start',
    overflow: 'hidden',
  };

  const placeholderIcon = (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );

  const overrides = useCatalogPageStore((s) => s.overrides);
  const cutouts = useAutoCutoutStore((s) => s.cutouts);
  const requestCutout = useAutoCutoutStore((s) => s.request);

  // P1a images-as-roles: Grid is single-hero per card, same as Cards.
  const hasActiveImages = !!(imageLookup?.hasProductImages || imageLookup?.hasCategoryImages);
  const heroRole = heroRoleFor(ds, hasActiveImages) || 'main';

  return (
    <div ref={ref} style={gridStyle}>
      {rows.map((row, _rowIdx) => {
        if (row._groupHeader) {
          return (
            <CategoryHeader
              key={row.id}
              row={row}
              documentStyles={ds}
              imageLookup={imageLookup}
              isSubGroup={row._groupLevel === 1}
            />
          );
        }

        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage?.(sku, heroRole) : null;
        const catColIdx = headers.findIndex((h) => h.type === 'category' || /category|kategori/i.test(h.name));
        const categoryName = catColIdx >= 0 ? (row.cells[catColIdx] ?? '').trim() : '';
        const categoryImage = categoryName ? imageLookup?.getCategoryImage?.(categoryName, heroRole) : null;
        const gImgEid = imageElementId(row.id);
        const rawHeroSrc = overrideImageSrc(overrides, gImgEid)
          || (heroColIndex !== null ? row.cells[heroColIndex] : null)
          || libraryImage || categoryImage || null;
        const { src: heroSrc, isCutout: heroIsCutout } = resolveHeroCutout(
          rawHeroSrc, ds, cutouts, requestCutout, imageLookup?.isCutout?.(rawHeroSrc)
        );
        const pName = nameColIndex !== null ? (row.cells[nameColIndex] ?? '') : '';
        const isFeatured = row._featured;

        const gCardEid = cardElementId(row.id);
        return (
          <div
            key={row.id}
            data-element-id={gCardEid}
            data-role={ROLE.card}
            style={applyStyle({
              display: 'flex',
              flexDirection: 'column',
              ...(isFeatured ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}),
            }, overrideStyle(overrides, gCardEid))}
          >
            <HeroImage
              src={heroSrc}
              aspectRatio={aspectRatio}
              focalX={ds.productImageFocalX ?? 50}
              focalY={ds.productImageFocalY ?? 50}
              bgColor={placeholderBg}
              productName={pName}
              categoryName={categoryName}
              accentColor={placeholderAccent}
              font={ds.headerFontFamily || ds.fontFamily || 'Arial'}
              elementId={gImgEid}
              styleOverride={overrideStyle(overrides, gImgEid)}
              treatment={imageTreatment(ds, heroIsCutout)}
            />

            {/* Text area */}
            <div style={{ paddingTop: `${ds.imageTextGap ?? 10}px`, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {isMinimal ? (
                // Minimal: name only (+ optional price)
                <>
                  {ds.cardEyebrow && (categoryName || true) && (
                    <div style={{
                      fontFamily: ds.fontFamily || 'inherit',
                      fontSize: 8,
                      letterSpacing: '0.22em',
                      textTransform: 'uppercase',
                      color: ds.accentColor || ds.headingColor,
                      marginBottom: 4,
                      opacity: 0.95,
                    }}>
                      {String(_rowIdx + 1).padStart(2, '0')}{categoryName ? ` · ${categoryName}` : ''}
                    </div>
                  )}
                  {nameColIndex !== null && (
                    <div
                      data-style-target="header" data-style-label="Product name"
                      data-element-id={nameElementId(row.id)}
                      data-role={ROLE.name}
                      style={applyStyle({
                        ...nameStyle(ds),
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }, overrideStyle(overrides, nameElementId(row.id)))}
                    >
                      {row.cells[nameColIndex] ?? ''}
                    </div>
                  )}
                  {ds.cardRule && (
                    <div style={{
                      height: 1,
                      background: ds.accentColor || 'currentColor',
                      opacity: 0.4,
                      width: 32,
                      marginTop: 6,
                      marginBottom: 4,
                    }} />
                  )}
                  {priceColIndex !== null && (
                    <div
                      data-style-target="body" data-style-label="Price"
                      data-element-id={cellElementId(row.id, headers[priceColIndex]?.id || 'price')}
                      data-role={ROLE.price}
                      style={applyStyle({
                        ...priceStyle(ds),
                        opacity: 0.75,
                      }, overrideStyle(overrides, cellElementId(row.id, headers[priceColIndex]?.id || 'price')))}
                    >
                      {formatCellValue(row.cells[priceColIndex] ?? '', headers[priceColIndex])}
                    </div>
                  )}
                </>
              ) : (
                // Normal: all columns
                selectedColumns.map((ci) => {
                  const header = headers[ci];
                  if (!header || header.type === 'image' || header.type === 'image-library') return null;
                  const val = row.cells[ci] ?? '';
                  if (!val) return null;
                  const isName = ci === nameColIndex || NAME_PATTERNS.test(header.name);
                  const isDesc = ci === descColIndex;
                  const hiddenTitle = (ds.hiddenColumnTitles || []).includes(ci);
                  const gCellEid = cellElementId(row.id, header.id);
                  return (
                    <div
                      key={ci}
                      data-style-target={isName ? 'header' : isDesc ? 'body' : 'body'}
                      data-style-label={isName ? 'Product name' : isDesc ? 'Description' : 'Price'}
                      data-element-id={gCellEid}
                      data-role={isName ? ROLE.name : isDesc ? ROLE.desc : ROLE.meta}
                      style={applyStyle(isDesc ? {
                        ...descStyle(ds),
                        lineHeight: 1.55,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        marginTop: '2px',
                      } : isName ? {
                        ...nameStyle(ds),
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      } : {
                        ...metaStyle(ds),
                        lineHeight: 1.3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        opacity: 0.75,
                      }, overrideStyle(overrides, gCellEid))}
                    >
                      {!isDesc && !hiddenTitle && !isName && !ds.hideColumnHeaders && (
                        <span style={{ fontSize: '0.85em', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4, opacity: 0.6 }}>
                          {(ds.columnTitleOverrides || {})[ci] || header.name}
                        </span>
                      )}
                      {formatCellValue(val, header)}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && (
        <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 24px', color: '#9ca3af', fontFamily: ds.fontFamily, fontSize: '13px' }}>
          —
        </div>
      )}
    </div>
  );
});

export default PreviewGrid;
