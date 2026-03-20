import { useMemo } from 'react';

export default function useCardPagination({
  headers,
  rows,
  selectedColumns,
  pageWidthPx,
  pageHeightPx,
  pagePadding,
  cardsPerRow,
  fontSize,
  headerFontSize,
  productImageSize,
}) {
  const pages = useMemo(() => {
    // Filter out group header rows
    const dataRows = rows.filter((row) => !row._groupHeader);
    if (dataRows.length === 0) return [[]];

    // Count text fields (non-hero columns)
    let hasHero = false;
    let textFieldCount = 0;
    for (const ci of selectedColumns) {
      const header = headers[ci];
      if (!header) continue;
      if (!hasHero && header.type === 'image') {
        hasHero = true;
      } else {
        textFieldCount++;
      }
    }

    const gap = 12;
    const contentWidth = pageWidthPx - pagePadding * 2;
    const contentHeight = pageHeightPx - pagePadding * 2;

    // Card dimensions
    const heroHeight = hasHero ? (productImageSize || 140) : 0;
    const lineHeight = (fontSize || 12) * 1.4;
    const labelLineHeight = (headerFontSize || 13) * 1.4;
    const fieldHeight = Math.max(lineHeight, labelLineHeight);
    const fieldGap = 4;
    const fieldPadding = 8 * 2; // top+bottom padding (8px each)
    const textHeight = fieldPadding + textFieldCount * fieldHeight + Math.max(0, textFieldCount - 1) * fieldGap;
    const borderWidth = 2; // 1px top + 1px bottom
    const cardHeight = heroHeight + textHeight + borderWidth;

    // Cards per page
    const rowsPerPage = Math.max(1, Math.floor((contentHeight + gap) / (cardHeight + gap)));
    const cardsPerPage = rowsPerPage * cardsPerRow;

    // Split rows into pages
    const chunks = [];
    for (let i = 0; i < dataRows.length; i += cardsPerPage) {
      chunks.push(dataRows.slice(i, i + cardsPerPage));
    }

    return chunks.length ? chunks : [[]];
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, cardsPerRow, fontSize, headerFontSize, productImageSize]);

  return { pages, measuring: false };
}
