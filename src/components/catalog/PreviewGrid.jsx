import { forwardRef } from 'react';
import CategoryHeader from './CategoryHeader';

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

  let nameColIndex = null;
  let priceColIndex = null;
  let heroColIndex = null;
  let descColIndex = null;

  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    if (heroColIndex === null && header.type === 'image') {
      heroColIndex = ci;
      continue;
    }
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

  const useLibraryHero = heroColIndex === null && imageLookup?.hasProductImages;

  const gap = 24;
  const nameFontSize = Math.round((ds.headerFontSize || 13) * 1.2);

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, minmax(0, 1fr))`,
    gap: `${gap}px`,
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

  return (
    <div ref={ref} style={gridStyle}>
      {rows.map((row) => {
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
        const libraryImage = sku ? imageLookup?.getProductImage?.(sku) : null;
        const heroSrc = heroColIndex !== null ? row.cells[heroColIndex] : libraryImage;
        const showHero = heroColIndex !== null || useLibraryHero;
        const isFeatured = row._featured;

        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              ...(isFeatured ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}),
            }}
          >
            {/* Image area with configurable aspect ratio */}
            {showHero && (
              heroSrc ? (
                <img
                  src={heroSrc}
                  alt=""
                  data-style-target="image" data-style-label="Image size & ratio"
                  style={{
                    width: '100%',
                    aspectRatio,
                    objectFit: 'cover',
                    display: 'block',
                    backgroundColor: ds.productImageBg || '#f5f5f4',
                  }}
                />
              ) : (
                <div
                  data-style-target="image" data-style-label="Image size & ratio"
                  style={{
                    width: '100%',
                    aspectRatio,
                    backgroundColor: ds.productImageBg || '#f5f5f4',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {placeholderIcon}
                </div>
              )
            )}

            {/* Text area */}
            <div style={{ paddingTop: `${ds.imageTextGap ?? 10}px`, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {isMinimal ? (
                // Minimal: name only (+ optional price)
                <>
                  {nameColIndex !== null && (
                    <div
                      data-style-target="header" data-style-label="Header font & size"
                      style={{
                        fontFamily: ds.headerFontFamily || ds.fontFamily,
                        fontSize: `${nameFontSize}px`,
                        fontWeight: 400,
                        color: ds.headerColor || '#1a1a1a',
                        letterSpacing: nameSpacing || '-0.01em',
                        textTransform: nameTransform !== 'none' ? nameTransform : undefined,
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}
                    >
                      {row.cells[nameColIndex] ?? ''}
                    </div>
                  )}
                  {priceColIndex !== null && (
                    <div
                      data-style-target="body" data-style-label="Body text"
                      style={{
                        fontFamily: ds.fontFamily,
                        fontSize: ds.fontSize ? `${ds.fontSize}px` : '11px',
                        color: ds.cellColor || '#737373',
                        opacity: 0.75,
                      }}
                    >
                      {row.cells[priceColIndex] ?? ''}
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
                  return (
                    <div
                      key={ci}
                      data-style-target={isName ? 'header' : 'body'}
                      style={isDesc ? {
                        fontFamily: ds.fontFamily,
                        fontSize: `${((ds.fontSize || 11)) * 0.85}px`,
                        fontStyle: 'italic',
                        color: ds.cellColor || '#737373',
                        lineHeight: 1.55,
                        opacity: 0.7,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        marginTop: '2px',
                      } : isName ? {
                        fontFamily: ds.headerFontFamily || ds.fontFamily,
                        fontSize: `${nameFontSize}px`,
                        fontWeight: 400,
                        color: ds.headerColor || '#1a1a1a',
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        textTransform: nameTransform !== 'none' ? nameTransform : undefined,
                        letterSpacing: nameSpacing || '-0.01em',
                      } : {
                        fontFamily: ds.fontFamily,
                        fontSize: ds.fontSize ? `${ds.fontSize}px` : '11px',
                        fontWeight: 'normal',
                        color: ds.cellColor || '#737373',
                        lineHeight: 1.3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        opacity: 0.75,
                      }}
                    >
                      {!isDesc && !hiddenTitle && !isName && !ds.hideColumnHeaders && (
                        <span style={{ fontSize: '0.85em', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4, opacity: 0.6 }}>
                          {header.name}
                        </span>
                      )}
                      {val}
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
