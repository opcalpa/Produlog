import { forwardRef } from 'react';

const NAME_PATTERNS = /^(name|namn|product|produkt|title|titel|item)$/i;
const PRICE_PATTERNS = /^(price|pris|cost|kostnad|retail|rek\.?\s*pris)$/i;

const PreviewGrid = forwardRef(function PreviewGrid(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex },
  ref
) {
  const ds = documentStyles || {};
  const cardsPerRow = ds.cardsPerRow ?? 3;

  // Find name and price columns
  let nameColIndex = null;
  let priceColIndex = null;
  let heroColIndex = null;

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
                padding: isSubGroup ? '4px 0 4px 12px' : '16px 0 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                borderBottom: isSubGroup ? 'none' : `1px solid ${ds.borderColor || '#e5e7eb'}`,
              }}
            >
              {categoryImage && (
                <img
                  src={categoryImage}
                  alt={row.categoryName}
                  style={{
                    width: isSubGroup ? 24 : 32,
                    height: isSubGroup ? 24 : 32,
                    objectFit: 'cover',
                    borderRadius: '4px',
                  }}
                />
              )}
              <div>
                <div
                  style={{
                    fontFamily: ds.headerFontFamily || ds.fontFamily,
                    fontSize: isSubGroup ? `${nameFontSize * 0.8}px` : `${nameFontSize}px`,
                    fontWeight: isSubGroup ? 400 : 500,
                    color: ds.groupHeaderColor || ds.headerColor || '#1a1a1a',
                    letterSpacing: '-0.01em',
                    lineHeight: 1.3,
                  }}
                >
                  {row.categoryName}
                </div>
                {row.categoryDescription && (
                  <div style={{
                    fontFamily: ds.fontFamily,
                    fontSize: `${(ds.fontSize || 11) * 0.85}px`,
                    color: ds.cellColor || '#737373',
                    opacity: 0.7,
                    marginTop: 1,
                  }}>
                    {row.categoryDescription}
                  </div>
                )}
              </div>
            </div>
          );
        }

        // Regular product item
        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage?.(sku) : null;

        const heroSrc =
          heroColIndex !== null ? row.cells[heroColIndex] : libraryImage;
        const showHero = heroColIndex !== null || useLibraryHero;

        return (
          <div key={row.id} style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Image area — 3:4 aspect ratio */}
            {showHero && (
              heroSrc ? (
                <img
                  src={heroSrc}
                  alt=""
                  style={{
                    width: '100%',
                    aspectRatio: '3 / 4',
                    objectFit: 'cover',
                    display: 'block',
                    backgroundColor: ds.productImageBg || '#f5f5f4',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '3 / 4',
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

            {/* Text area — all selected columns, one per row */}
            <div style={{ paddingTop: `${ds.imageTextGap ?? 10}px`, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {selectedColumns.map((ci) => {
                const header = headers[ci];
                if (!header || header.type === 'image' || header.type === 'image-library') return null;
                const val = row.cells[ci] ?? '';
                if (!val) return null;
                const isName = /^(name|namn|product)/i.test(header.name);
                const hiddenTitle = (ds.hiddenColumnTitles || []).includes(ci);
                return (
                  <div
                    key={ci}
                    data-style-target={isName ? 'header' : 'body'}
                    style={{
                      fontFamily: isName ? (ds.headerFontFamily || ds.fontFamily) : ds.fontFamily,
                      fontSize: isName ? `${nameFontSize}px` : (ds.fontSize ? `${ds.fontSize}px` : '11px'),
                      fontWeight: isName ? 400 : 'normal',
                      color: isName ? (ds.headerColor || '#1a1a1a') : (ds.cellColor || '#737373'),
                      lineHeight: 1.3,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      opacity: isName ? 1 : 0.75,
                    }}
                  >
                    {!hiddenTitle && !isName && !ds.hideColumnHeaders && (
                      <span style={{ fontSize: '0.85em', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4, opacity: 0.6 }}>
                        {header.name}
                      </span>
                    )}
                    {val}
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
            gridColumn: '1 / -1',
            textAlign: 'center',
            padding: '48px 24px',
            color: '#9ca3af',
            fontFamily: ds.fontFamily,
            fontSize: '13px',
          }}
        >
          —
        </div>
      )}
    </div>
  );
});

export default PreviewGrid;
