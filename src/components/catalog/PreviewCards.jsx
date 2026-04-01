import { forwardRef } from 'react';
import CategoryHeader from './CategoryHeader';

const NAME_PATTERNS = /^(name|namn|product|produkt|title|titel|item)$/i;

const RATIO_MAP = {
  '1:1': '1 / 1',
  '3:4': '3 / 4',
  '4:3': '4 / 3',
  '16:9': '16 / 9',
};

const PreviewCards = forwardRef(function PreviewCards(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex },
  ref
) {
  const ds = documentStyles || {};
  const cardsPerRow = ds.cardsPerRow ?? 3;
  const categoryImgSize = ds.categoryImageSize ?? 32;
  const isMinimal = ds.cardDensity === 'minimal';
  const nameTransform = ds.productNameTransform || 'none';
  const nameSpacing = ds.productNameSpacing ? `${ds.productNameSpacing / 100}em` : undefined;
  const aspectRatio = RATIO_MAP[ds.productImageRatio] || RATIO_MAP['3:4'];

  // Find first image column for hero, name column, description column, and remaining text fields
  let heroColIndex = null;
  let nameColIndex = null;
  let descColIndex = null;
  const textColumns = [];
  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    if (heroColIndex === null && header.type === 'image') {
      heroColIndex = ci;
    } else {
      textColumns.push(ci);
      if (nameColIndex === null && NAME_PATTERNS.test(header.name.trim())) {
        nameColIndex = ci;
      }
      const lname = header.name.toLowerCase();
      if (descColIndex === null && (lname.includes('desc') || lname.includes('about') || lname.includes('detail'))) {
        descColIndex = ci;
      }
    }
  }
  // Fallback: first text column as name
  if (nameColIndex === null && textColumns.length > 0) nameColIndex = textColumns[0];

  const useLibraryHero = !heroColIndex && imageLookup?.hasProductImages;

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, 1fr)`,
    gap: '12px',
    fontFamily: ds.fontFamily,
    fontSize: ds.fontSize ? `${ds.fontSize}px` : undefined,
  };

  const cardStyle = {
    border: `1px solid ${ds.borderColor || '#d1d5db'}`,
    borderRadius: '6px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const imageTextGap = ds.imageTextGap ?? 10;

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
        const libraryImage = sku ? imageLookup?.getProductImage(sku) : null;
        const heroSrc = heroColIndex !== null ? row.cells[heroColIndex] : libraryImage;
        const showHero = heroColIndex !== null || useLibraryHero;
        const isFeatured = row._featured;

        return (
          <div
            key={row.id}
            style={{
              ...cardStyle,
              ...(isFeatured ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}),
            }}
          >
            {/* Hero image with configurable aspect ratio */}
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
                    backgroundColor: ds.productImageBg || '#f3f4f6',
                  }}
                />
              ) : (
                <div
                  data-style-target="image" data-style-label="Image size & ratio"
                  style={{
                    width: '100%',
                    aspectRatio,
                    backgroundColor: ds.productImageBg || '#f3f4f6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
              )
            )}

            {/* Text fields */}
            <div style={{ padding: `${imageTextGap}px 10px 8px`, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {isMinimal ? (
                // Minimal mode: only product name
                nameColIndex !== null && (
                  <div
                    data-style-target="header" data-style-label="Header font & size"
                    style={{
                      fontFamily: ds.headerFontFamily || ds.fontFamily,
                      fontSize: ds.headerFontSize ? `${ds.headerFontSize}px` : undefined,
                      fontWeight: ds.headerBold === false ? 'normal' : 600,
                      color: ds.headerColor || '#1a1a1a',
                      textTransform: nameTransform !== 'none' ? nameTransform : undefined,
                      letterSpacing: nameSpacing,
                      lineHeight: 1.3,
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                    }}
                  >
                    {row.cells[nameColIndex] ?? ''}
                  </div>
                )
              ) : (
                // Normal mode: all columns
                textColumns.map((ci) => {
                  const header = headers[ci];
                  if (!header) return null;
                  const value = row.cells[ci] ?? '';
                  const isDesc = ci === descColIndex;
                  const isName = ci === nameColIndex;
                  return (
                    <div
                      key={header.id}
                      style={isDesc ? {
                        lineHeight: 1.5,
                        fontSize: `${(ds.fontSize || 12) * 0.85}px`,
                        fontStyle: 'italic',
                        color: ds.cellColor || '#6b7280',
                        opacity: 0.8,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        marginTop: '2px',
                      } : isName ? {
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        textTransform: nameTransform !== 'none' ? nameTransform : undefined,
                        letterSpacing: nameSpacing,
                      } : {
                        lineHeight: 1.4,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {!isDesc && !ds.hideColumnHeaders && !(ds.hiddenColumnTitles || []).includes(ci) && (
                        <>
                          <span
                            style={{
                              fontFamily: ds.headerFontFamily,
                              fontSize: ds.headerFontSize ? `${ds.headerFontSize}px` : undefined,
                              fontWeight: ds.headerBold === false ? 'normal' : 'bold',
                              color: ds.headerColor,
                            }}
                            data-style-target="header" data-style-label="Header font & size"
                          >
                            {header.name}:
                          </span>{' '}
                        </>
                      )}
                      <span style={{ color: isDesc ? undefined : ds.cellColor }} data-style-target="body" data-style-label="Body text">
                        {header.type === 'image' && value ? (
                          <img
                            src={value}
                            alt=""
                            style={{ width: categoryImgSize, height: categoryImgSize, objectFit: 'cover', borderRadius: 3, display: 'inline-block', verticalAlign: 'middle' }}
                          />
                        ) : (
                          value
                        )}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && (
        <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '24px', color: '#9ca3af' }}>
          —
        </div>
      )}
    </div>
  );
});

export default PreviewCards;
