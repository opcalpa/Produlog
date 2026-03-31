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
  imageTextGap,
  hasImages,
  categoryHeaderStyle,
}) {
  const pages = useMemo(() => {
    if (rows.length === 0) return [[]];

    // Count text fields (non-image columns)
    let hasHero = false;
    let textFieldCount = 0;
    for (const ci of selectedColumns) {
      const header = headers[ci];
      if (!header) continue;
      if (!hasHero && (header.type === 'image' || header.type === 'image-library')) {
        hasHero = true;
      } else if (header.type !== 'image' && header.type !== 'image-library') {
        textFieldCount++;
      }
    }
    if (!hasHero && hasImages) hasHero = true;

    const gap = 12;
    const contentHeight = pageHeightPx - pagePadding * 2;

    // Card height calculation
    const heroHeight = hasHero ? (productImageSize || 140) : 0;
    const lineHeight = (fontSize || 12) * 1.4;
    const labelLineHeight = (headerFontSize || 13) * 1.4;
    const fieldHeight = Math.max(lineHeight, labelLineHeight);
    const fieldGap = 4;
    const fieldPadding = (imageTextGap ?? 10) + 8;
    const textHeight = fieldPadding + textFieldCount * fieldHeight + Math.max(0, textFieldCount - 1) * fieldGap;
    const borderWidth = 2;
    const cardHeight = heroHeight + textHeight + borderWidth;
    const cardRowHeight = cardHeight + gap;

    // Group header height depends on style
    const style = categoryHeaderStyle || 'inline';
    const groupHeaderBaseHeight = style === 'banner' ? 260 : style === 'editorial' ? 180 : style === 'overlay' ? 200 : 40;
    const groupHeaderHeight = groupHeaderBaseHeight + gap;

    // Paginate with group headers breaking rows
    const chunks = [];
    let currentPage = [];
    let usedHeight = 0;
    let colPos = 0; // position within current grid row (0..cardsPerRow-1)

    const isFullPage = style === 'full-page';

    for (const row of rows) {
      if (row._groupHeader) {
        // Close out current grid row
        if (colPos > 0) {
          usedHeight += cardRowHeight;
          colPos = 0;
        }

        if (isFullPage && row._groupLevel !== 1) {
          // Full-page: flush current, put header alone on its own page
          if (currentPage.length > 0) {
            chunks.push(currentPage);
          }
          chunks.push([row]);
          currentPage = [];
          usedHeight = 0;
          colPos = 0;
        } else {
          // Check if group header fits on current page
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
        // Start a new grid row if needed
        if (colPos === 0) {
          // Check if a new card row fits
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

    // Flush remaining
    if (currentPage.length > 0) {
      chunks.push(currentPage);
    }

    return chunks.length ? chunks : [[]];
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, cardsPerRow, fontSize, headerFontSize, productImageSize, imageTextGap, hasImages, categoryHeaderStyle]);

  return { pages, measuring: false };
}
