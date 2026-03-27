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
    const dataRows = rows.filter((row) => !row._groupHeader);
    if (dataRows.length === 0) return [[]];

    const gap = 24;
    const contentWidth = pageWidthPx - pagePadding * 2;
    const contentHeight = pageHeightPx - pagePadding * 2;

    // Card width determines the image height via 3:4 aspect ratio
    const cardWidth = (contentWidth - (cardsPerRow - 1) * gap) / cardsPerRow;
    const imageHeight = cardWidth * (4 / 3);

    // Text area: name line + price line + padding
    const nameFontSize = Math.round((headerFontSize || 13) * 1.2);
    const nameLineHeight = nameFontSize * 1.3;
    const priceLineHeight = (fontSize || 11) * 1.4;
    const textPaddingTop = imageTextGap ?? 10;
    const textGap = 2;
    const textHeight = textPaddingTop + nameLineHeight + textGap + priceLineHeight;

    const cardHeight = imageHeight + textHeight;

    // How many visual rows fit per page
    const visualRowsPerPage = Math.max(1, Math.floor((contentHeight + gap) / (cardHeight + gap)));
    const cardsPerPage = visualRowsPerPage * cardsPerRow;

    const chunks = [];
    for (let i = 0; i < dataRows.length; i += cardsPerPage) {
      chunks.push(dataRows.slice(i, i + cardsPerPage));
    }

    return chunks.length ? chunks : [[]];
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, cardsPerRow, fontSize, headerFontSize, imageTextGap]);

  return { pages, measuring: false };
}
