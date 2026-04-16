import { forwardRef } from 'react';

const PreviewTable = forwardRef(function PreviewTable(
  { headers, rows, selectedColumns, documentStyles, imageLookup, skuColumnIndex },
  ref
) {
  const visibleHeaders = selectedColumns.map((i) => headers[i]).filter(Boolean);
  const ds = documentStyles || {};
  const hasImages = !!imageLookup?.hasProductImages;
  const imgPos = Math.min(ds.imageColumnPosition ?? 0, visibleHeaders.length);

  // Build unified column list with image column at the correct position
  const columns = [];
  visibleHeaders.forEach((h, vi) => {
    columns.push({ type: 'data', header: h, realIndex: selectedColumns[vi] });
  });
  if (hasImages) {
    columns.splice(imgPos, 0, { type: 'image' });
  }
  const colCount = columns.length;

  const tableStyle = {
    fontFamily: ds.fontFamily,
    fontSize: ds.fontSize ? `${ds.fontSize}px` : undefined,
    borderColor: ds.borderColor,
    backgroundColor: ds.catalogBgColor || '#ffffff',
  };
  const thStyle = {
    fontFamily: ds.headerFontFamily,
    fontSize: ds.headerFontSize ? `${ds.headerFontSize}px` : undefined,
    fontWeight: ds.headerBold === false ? 'normal' : 'bold',
    backgroundColor: ds.headerBg || '#f3f4f6',
    color: ds.headerColor || '#374151',
    borderColor: ds.borderColor,
  };
  const tdStyle = {
    color: ds.cellColor,
    borderColor: ds.borderColor,
    backgroundColor: ds.cellBg || ds.catalogBgColor || '#ffffff',
  };
  const groupStyle = {
    backgroundColor: ds.groupHeaderBg,
    color: ds.groupHeaderColor,
    borderColor: ds.borderColor,
  };
  const productImgSize = ds.productImageSize ?? 40;
  const categoryImgSize = ds.categoryImageSize ?? 32;

  // Border style: 'cells' (all), 'rows' (horizontal only), 'none'
  const bs = ds.tableBorderStyle || 'cells';
  const tableBorderClass = bs === 'cells' ? 'border' : '';
  const cellBorderClass = bs === 'cells' ? 'border' : bs === 'rows' ? 'border-b' : '';

  return (
    <table
      ref={ref}
      className={`border-collapse ${tableBorderClass} w-full text-sm`}
      style={tableStyle}
      data-style-target="border" data-style-label="Border style & color"
    >
      {!ds.hideColumnHeaders && (
        <thead>
          <tr>
            {columns.map((col, ci) => {
              if (col.type === 'image') {
                return (
                  <th key="__img" className={`${cellBorderClass} px-2 py-2 text-left`} style={{ ...thStyle, width: productImgSize + 16 }}
                    data-style-target="image" data-style-label="Image size & style"
                  >
                    {''}
                  </th>
                );
              }
              const titleHidden = (ds.hiddenColumnTitles || []).includes(col.realIndex);
              return (
                <th
                  key={col.header.id}
                  className={`${cellBorderClass} px-3 py-2 text-left`}
                  style={thStyle}
                  data-style-target="header-bg" data-style-label="Header bg & color"
                >
                  {titleHidden ? '' : col.header.name}
                </th>
              );
            })}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row) => {
          // Group header row
          if (row._groupHeader) {
            const isSubGroup = row._groupLevel === 1;
            // Try to get category image from image library
            const libraryCategoryImage = imageLookup?.getCategoryImage(row.categoryName);
            const categoryImage = libraryCategoryImage || row.categoryImage;

            const subGroupStyle = isSubGroup ? {
              ...groupStyle,
              fontSize: (parseFloat(groupStyle?.fontSize) || 14) * 0.85,
              paddingLeft: '1.5rem',
              opacity: 0.9,
            } : groupStyle;

            return (
              <tr key={row.id}>
                <td
                  colSpan={colCount}
                  className={`${cellBorderClass} px-3 py-2`}
                  style={{ ...subGroupStyle, paddingTop: isSubGroup ? undefined : `${ds.sectionSpacing ?? 16}px` }}
                  data-style-target="group" data-style-label="Category header"
                >
                  <div className="flex items-center gap-3">
                    {categoryImage && (
                      <img
                        src={categoryImage}
                        alt={row.categoryName}
                        className="object-cover rounded"
                        style={{
                          width: isSubGroup ? Math.round(categoryImgSize * 0.75) : categoryImgSize,
                          height: isSubGroup ? Math.round(categoryImgSize * 0.75) : categoryImgSize,
                        }}
                      />
                    )}
                    <div>
                      <span className={isSubGroup ? 'font-medium' : 'font-semibold'}>
                        {row.categoryName}
                      </span>
                      {row.categoryDescription && (
                        <div style={{ fontWeight: 'normal', fontSize: '0.85em', opacity: 0.8, marginTop: 1 }}>
                          {row.categoryDescription}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            );
          }

          // Get product image from library via SKU
          const sku = skuColumnIndex >= 0 ? row.cells[skuColumnIndex] : null;
          const libraryProductImage = sku ? imageLookup?.getProductImage(sku) : null;

          // Regular data row
          return (
            <tr key={row.id}>
              {columns.map((col, ci) => {
                if (col.type === 'image') {
                  return (
                    <td key="__img" className={`${cellBorderClass} px-2 py-1 text-center`} style={tdStyle}
                      data-style-target="image" data-style-label="Image size & style"
                    >
                      {libraryProductImage ? (
                        <img
                          src={libraryProductImage}
                          alt=""
                          className="object-cover rounded"
                          style={{ width: productImgSize, height: productImgSize, backgroundColor: ds.productImageBg || '#f3f4f6' }}
                        />
                      ) : (
                        <div
                          className="rounded flex items-center justify-center"
                          style={{ width: productImgSize, height: productImgSize, backgroundColor: ds.productImageBg || '#f3f4f6' }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                          </svg>
                        </div>
                      )}
                    </td>
                  );
                }
                const header = col.header;
                if (!header) return null;
                const value = row.cells[col.realIndex] ?? '';
                return (
                  <td key={header.id} className={`${cellBorderClass} px-3 py-1`} style={tdStyle} data-style-target="body" data-style-label="Body text">
                    {(header.type === 'image' || header.type === 'image-library') && value ? (
                      <img src={value} alt="" className="object-cover rounded" style={{ width: productImgSize, height: productImgSize }} />
                    ) : (
                      value
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
        {rows.length === 0 && (
          <tr>
            <td
              colSpan={colCount}
              className={`${cellBorderClass} px-3 py-4 text-center text-gray-400`}
              style={{ borderColor: ds.borderColor }}
            >
              —
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
});

export default PreviewTable;
