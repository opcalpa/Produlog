export default function PreviewEditorial({
  headers,
  rows,
  selectedColumns,
  documentStyles,
  imageLookup,
  skuColumnIndex,
}) {
  const ds = documentStyles || {};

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
  const nameFontSize = headerFontSize * 2;

  // Find image column and text columns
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

  const useLibraryHero = heroColIndex === null && imageLookup?.hasProductImages;

  // Get hero image
  const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
  const libraryImage = sku ? imageLookup?.getProductImage(sku) : null;
  const heroSrc =
    heroColIndex !== null ? row.cells[heroColIndex] : libraryImage;
  const showHero = heroColIndex !== null || useLibraryHero;

  // Separate name (first text column), price, description, and other columns
  const nameColIndex = textColumns[0] ?? null;
  const productName = nameColIndex !== null ? (row.cells[nameColIndex] ?? '') : '';

  // Try to find price and description columns by header name
  let priceColIndex = null;
  let descColIndex = null;
  const otherColumns = [];

  for (const ci of textColumns) {
    if (ci === nameColIndex) continue;
    const header = headers[ci];
    if (!header) continue;
    const lowerName = header.name.toLowerCase();
    if (!priceColIndex && (lowerName.includes('price') || lowerName.includes('cost') || lowerName.includes('msrp'))) {
      priceColIndex = ci;
    } else if (!descColIndex && (lowerName.includes('desc') || lowerName.includes('about') || lowerName.includes('detail'))) {
      descColIndex = ci;
    } else {
      otherColumns.push(ci);
    }
  }

  const price = priceColIndex !== null ? (row.cells[priceColIndex] ?? '') : '';
  const description = descColIndex !== null ? (row.cells[descColIndex] ?? '') : '';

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
          backgroundColor: ds.productImageBg || '#f3f4f6',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {showHero && heroSrc ? (
          <img
            src={heroSrc}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: ds.productImageBg || '#f3f4f6',
            }}
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#d1d5db"
              strokeWidth="1"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
        )}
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
              data-style-target="header" data-style-label="Header font & size"
              style={{
                fontFamily: ds.headerFontFamily || ds.fontFamily,
                fontSize: `${nameFontSize}px`,
                fontWeight: 600,
                color: ds.headerColor || '#111827',
                lineHeight: 1.15,
                letterSpacing: '-0.02em',
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {productName}
            </div>
          )}
          {price && (
            <div
              style={{
                fontFamily: ds.headerFontFamily || ds.fontFamily,
                fontSize: `${headerFontSize * 1.4}px`,
                fontWeight: 500,
                color: ds.headerColor || '#111827',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {price}
            </div>
          )}
        </div>

        {/* Description */}
        {description && (
          <div
            style={{
              fontStyle: 'italic',
              color: ds.cellColor || '#6b7280',
              lineHeight: 1.5,
              fontSize: ds.fontSize ? `${ds.fontSize}px` : '11px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
            }}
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
              return (
                <div key={header.id} style={{ lineHeight: 1.4 }}>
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
                    {header.name}
                  </span>
                  {'  '}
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
                      value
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
