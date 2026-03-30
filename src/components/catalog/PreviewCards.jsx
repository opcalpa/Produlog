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

  // Filter out group header rows
  const dataRows = rows.filter((row) => !row._groupHeader);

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
      {dataRows.map((row) => {
        // Try to get library image via SKU
        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage(sku) : null;

        // Determine hero image source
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
      {dataRows.length === 0 && (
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
