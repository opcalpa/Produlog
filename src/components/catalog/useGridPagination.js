import { useMemo } from 'react';

export default function useGridPagination({
  headers,
  rows,
  selectedColumns,
  pageWidthPx,
  pageHeightPx,
  pagePadding,
  cardsPerRow,
  fontSize,
  headerFontSize,
  imageTextGap,
}) {
  const pages = useMemo(() => {
    if (rows.length === 0) return [[]];

    const gap = 24;
    const contentWidth = pageWidthPx - pagePadding * 2;
    const contentHeight = pageHeightPx - pagePadding * 2;

    // Card width determines the image height via 3:4 aspect ratio
    const cardWidth = (contentWidth - (cardsPerRow - 1) * gap) / cardsPerRow;
    const imageHeight = cardWidth * (4 / 3);

    // Text area: name line + fields + padding
    const nameFontSize = Math.round((headerFontSize || 13) * 1.2);
    const nameLineHeight = nameFontSize * 1.3;
    const priceLineHeight = (fontSize || 11) * 1.4;
    const textPaddingTop = imageTextGap ?? 10;
    const textGap = 2;
    const textHeight = textPaddingTop + nameLineHeight + textGap + priceLineHeight;

    const cardHeight = imageHeight + textHeight;
    const cardRowHeight = cardHeight + gap;

    // Group header height
    const groupHeaderHeight = 44 + gap; // padding + text + border + gap

    // Paginate with group headers breaking rows
    const chunks = [];
    let currentPage = [];
    let usedHeight = 0;
    let colPos = 0;

    for (const row of rows) {
      if (row._groupHeader) {
        // Close out current grid row
        if (colPos > 0) {
          usedHeight += cardRowHeight;
          colPos = 0;
        }

        // Check if group header fits
        if (usedHeight + groupHeaderHeight > contentHeight && currentPage.length > 0) {
          chunks.push(currentPage);
          currentPage = [];
          usedHeight = 0;
        }

        currentPage.push(row);
        usedHeight += groupHeaderHeight;
        colPos = 0;
      } else {
        if (colPos === 0) {
          if (usedHeight + cardRowHeight > contentHeight && currentPage.length > 0) {
            chunks.push(currentPage);
            currentPage = [];
            usedHeight = 0;
          }
        }

        currentPage.push(row);
        colPos++;

        if (colPos >= cardsPerRow) {
          usedHeight += cardRowHeight;
          colPos = 0;
        }
      }
    }

    if (currentPage.length > 0) {
      chunks.push(currentPage);
    }

    return chunks.length ? chunks : [[]];
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, cardsPerRow, fontSize, headerFontSize, imageTextGap]);

  return { pages, measuring: false };
}
