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
  const dataRows = rows.filter((row) => !row._groupHeader);

  const gap = 24;
  const nameFontSize = Math.round((ds.headerFontSize || 13) * 1.2);

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${cardsPerRow}, 1fr)`,
    gap: `${gap}px`,
    width: '100%',
    height: '100%',
    alignContent: 'start',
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
      {dataRows.map((row) => {
        const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
        const libraryImage = sku ? imageLookup?.getProductImage?.(sku) : null;

        const heroSrc =
          heroColIndex !== null ? row.cells[heroColIndex] : libraryImage;
        const showHero = heroColIndex !== null || useLibraryHero;

        const nameValue = nameColIndex !== null ? row.cells[nameColIndex] ?? '' : '';
        const priceValue = priceColIndex !== null ? row.cells[priceColIndex] ?? '' : '';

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

            {/* Text area — minimal, elegant */}
            <div style={{ paddingTop: '10px' }}>
              {nameValue && (
                <div
                  style={{
                    fontFamily: ds.headerFontFamily || ds.fontFamily,
                    fontSize: `${nameFontSize}px`,
                    fontWeight: 400,
                    color: ds.headerColor || '#1a1a1a',
                    lineHeight: 1.3,
                    letterSpacing: '0.01em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {nameValue}
                </div>
              )}
              {priceValue && (
                <div
                  style={{
                    fontFamily: ds.fontFamily,
                    fontSize: ds.fontSize ? `${ds.fontSize}px` : '11px',
                    color: ds.cellColor || '#737373',
                    lineHeight: 1.4,
                    marginTop: '2px',
                    opacity: 0.75,
                  }}
                >
                  {priceValue}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {dataRows.length === 0 && (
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
