import { useState, useLayoutEffect, useCallback, useRef } from 'react';

/**
 * Card layout pagination using real DOM measurement.
 *
 * Strategy:
 *  - During measurement phase a hidden PreviewCards renders ALL rows.
 *  - We read each child's offsetTop + offsetHeight from the grid container.
 *  - Walk through elements, grouping by offsetTop (visual rows in CSS Grid).
 *  - Whenever the next visual row would extend beyond the content area,
 *    break *before* it — the entire row (including featured 2×2 cards) moves
 *    to the next page.
 */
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
  reserveTop = 0,
  reserveBottom = 0,
  formatSig = "",
}) {
  const [pages, setPages] = useState(rows.length ? [rows] : [[]]);
  const [oversizedPages, setOversizedPages] = useState([]);
  const [measuring, setMeasuring] = useState(true);
  const gridRef = useRef(null);

  const measureRef = useCallback((node) => {
    gridRef.current = node;
  }, []);

  useLayoutEffect(() => {
    setMeasuring(true);
  }, [
    headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding,
    cardsPerRow, fontSize, headerFontSize, productImageSize, imageTextGap,
    hasImages, categoryHeaderStyle, reserveTop, reserveBottom, formatSig,
  ]);

  useLayoutEffect(() => {
    if (!measuring) return;

    const raf = requestAnimationFrame(() => {
      const grid = gridRef.current;
      if (!grid || rows.length === 0) {
        setPages(rows.length ? [rows] : [[]]);
        setMeasuring(false);
        return;
      }

      const contentHeight = pageHeightPx - pagePadding * 2 - reserveTop - reserveBottom;
      const children = Array.from(grid.children);

      if (children.length !== rows.length) {
        // Child count mismatch (shouldn't happen) — fall back to single page
        setPages([rows]);
        setMeasuring(false);
        return;
      }

      // Compute each child's top (relative to grid) and bottom
      const items = children.map((el, i) => {
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        return { idx: i, top, bottom, row: rows[i] };
      });

      // Walk through items. A "visual row" is defined by top coordinate —
      // items sharing top (within tolerance) belong to the same grid row.
      // For a row to fit, its bottom must be within contentHeight from the
      // current page's "top offset".
      const chunks = [];
      const oversized = [];
      let currentChunk = [];
      let currentOversized = false;
      let pageTopOffset = items[0].top;

      for (let i = 0; i < items.length; ) {
        // Gather all items that belong to this visual row (same top)
        const rowTop = items[i].top;
        let rowBottom = items[i].bottom;
        let j = i + 1;
        while (j < items.length && Math.abs(items[j].top - rowTop) < 1) {
          rowBottom = Math.max(rowBottom, items[j].bottom);
          j += 1;
        }

        // Height from current page's top to the bottom of this row
        const heightIfIncluded = rowBottom - pageTopOffset;

        if (currentChunk.length > 0 && heightIfIncluded > contentHeight) {
          // Keep-with-next: carry any trailing group-header rows to the next
          // page so a section header is never orphaned from its products.
          const carried = [];
          while (
            currentChunk.length > 0 &&
            currentChunk[currentChunk.length - 1]?._groupHeader
          ) {
            carried.unshift(currentChunk.pop());
          }
          if (currentChunk.length > 0) {
            chunks.push(currentChunk);
            oversized.push(currentOversized);
          }
          currentChunk = carried;
          currentOversized = false;
          pageTopOffset = rowTop;
        }

        // A single visual row taller than the usable page height can't be
        // split — flag its page so render lifts the clip instead of
        // silently truncating it.
        if (currentChunk.length === 0 && rowBottom - rowTop > contentHeight) {
          currentOversized = true;
        }

        // Add all items of this row to current chunk
        for (let k = i; k < j; k += 1) {
          currentChunk.push(items[k].row);
        }
        i = j;
      }

      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
        oversized.push(currentOversized);
      }

      setOversizedPages(oversized);
      setPages(chunks.length ? chunks : [[]]);
      setMeasuring(false);
    });

    return () => cancelAnimationFrame(raf);
  }, [measuring, rows, pageHeightPx, pagePadding, reserveTop, reserveBottom, formatSig]);

  return { pages, oversizedPages, measuring, measureRef };
}
