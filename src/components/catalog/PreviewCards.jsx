import { forwardRef } from 'react';

const PreviewCards = forwardRef(function PreviewCards(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex },
  ref
) {
  const ds = documentStyles || {};
  const cardsPerRow = ds.cardsPerRow ?? 3;
  const productImgSize = ds.productImageSize ?? 140;
  const categoryImgSize = ds.categoryImageSize ?? 32;

  // Find first image column for hero, remaining columns for text fields
  let heroColIndex = null;
  const textColumns = [];
  for (const ci of selectedColumns) {
    const header = headers[ci];
    if (!header) continue;
    if (heroColIndex === null && header.type === 'image') {
      heroColIndex = ci;
    } else {
      textColumns.push(ci);
    }
  }

  // If we have library product images, use those as hero even without an image column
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

  const heroStyle = {
    height: `${productImgSize}px`,
    width: '100%',
    objectFit: 'cover',
    display: 'block',
    backgroundColor: ds.productImageBg || '#f3f4f6',
  };

  const imageTextGap = ds.imageTextGap ?? 10;
  const fieldContainerStyle = {
    padding: `${imageTextGap}px 10px 8px`,
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  };

  return (
    <div ref={ref} style={gridStyle}>
      {rows.map((row) => {
        // Group header row — full-width category break
        if (row._groupHeader) {
          const isSubGroup = row._groupLevel === 1;
          const libraryCategoryImage = imageLookup?.getCategoryImage(row.categoryName);
          const categoryImage = libraryCategoryImage || row.categoryImage;

          return (
            <div
              key={row.id}
              data-style-target="group"
              style={{
                gridColumn: '1 / -1',
                backgroundColor: isSubGroup ? 'transparent' : (ds.groupHeaderBg || 'transparent'),
                color: isSubGroup ? (ds.groupHeaderColor || '#1e293b') : (ds.groupHeaderColor || '#1e293b'),
                borderBottom: `1px solid ${ds.borderColor || '#e2e8f0'}`,
                padding: isSubGroup ? '6px 4px 6px 16px' : '14px 4px 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginTop: isSubGroup ? 0 : '8px',
              }}
            >
              {categoryImage && (
                <img
                  src={categoryImage}
                  alt={row.categoryName}
                  style={{
                    width: isSubGroup ? Math.round(categoryImgSize * 0.75) : categoryImgSize,
                    height: isSubGroup ? Math.round(categoryImgSize * 0.75) : categoryImgSize,
                    objectFit: 'cover',
                    borderRadius: '4px',
                  }}
                />
              )}
              <div>
                <div
                  style={{
                    fontFamily: ds.headerFontFamily || ds.fontFamily,
                    fontSize: isSubGroup ? `${(ds.headerFontSize || 13) * 0.9}px` : `${(ds.headerFontSize || 13) * 1.1}px`,
                    fontWeight: isSubGroup ? 500 : 600,
                    lineHeight: 1.3,
                  }}
                >
                  {row.categoryName}
                </div>
                {row.categoryDescription && (
                  <div style={{ fontSize: '0.85em', opacity: 0.7, marginTop: 2 }}>
                    {row.categoryDescription}
                  </div>
                )}
              </div>
            </div>
          );
        }

        // Regular product card
        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage(sku) : null;

        const heroSrc = heroColIndex !== null
          ? row.cells[heroColIndex]
          : libraryImage;
        const showHero = heroColIndex !== null || useLibraryHero;

        return (
          <div key={row.id} style={cardStyle}>
            {/* Hero image */}
            {showHero && (
              heroSrc ? (
                <img src={heroSrc} alt="" style={heroStyle} />
              ) : (
                <div style={{ ...heroStyle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
              )
            )}

            {/* Text fields */}
            <div style={fieldContainerStyle}>
              {textColumns.map((ci) => {
                const header = headers[ci];
                if (!header) return null;
                const value = row.cells[ci] ?? '';
                return (
                  <div
                    key={header.id}
                    style={{
                      lineHeight: 1.4,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {!ds.hideColumnHeaders && !(ds.hiddenColumnTitles || []).includes(ci) && (
                      <>
                        <span
                          style={{
                            fontFamily: ds.headerFontFamily,
                            fontSize: ds.headerFontSize ? `${ds.headerFontSize}px` : undefined,
                            fontWeight: ds.headerBold === false ? 'normal' : 'bold',
                            color: ds.headerColor,
                          }}
                          data-style-target="header"
                        >
                          {header.name}:
                        </span>{' '}
                      </>
                    )}
                    <span style={{ color: ds.cellColor }} data-style-target="body">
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
              })}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && (
        <div
          style={{
            gridColumn: `1 / -1`,
            textAlign: 'center',
            padding: '24px',
            color: '#9ca3af',
          }}
        >
          —
        </div>
      )}
    </div>
  );
});

export default PreviewCards;
