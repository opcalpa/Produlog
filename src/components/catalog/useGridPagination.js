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
  categoryHeaderStyle,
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

    // Group header height depends on style
    const style = categoryHeaderStyle || 'inline';
    const groupHeaderBaseHeight = style === 'banner' ? 260 : style === 'editorial' ? 180 : style === 'overlay' ? 200 : 44;
    const groupHeaderHeight = groupHeaderBaseHeight + gap;

    // Paginate with group headers breaking rows
    const chunks = [];
    let currentPage = [];
    let usedHeight = 0;
    let colPos = 0;

    const isFullPage = style === 'full-page';

    for (const row of rows) {
      if (row._groupHeader) {
        if (colPos > 0) {
          usedHeight += cardRowHeight;
          colPos = 0;
        }

        if (isFullPage && row._groupLevel !== 1) {
          if (currentPage.length > 0) {
            chunks.push(currentPage);
          }
          chunks.push([row]);
          currentPage = [];
          usedHeight = 0;
        } else {
          if (usedHeight + groupHeaderHeight > contentHeight && currentPage.length > 0) {
            chunks.push(currentPage);
            currentPage = [];
            usedHeight = 0;
          }
          currentPage.push(row);
          usedHeight += groupHeaderHeight;
        }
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
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, cardsPerRow, fontSize, headerFontSize, imageTextGap, categoryHeaderStyle]);

  return { pages, measuring: false };
}
