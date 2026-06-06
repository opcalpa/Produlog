import { useState, useLayoutEffect, useCallback, useRef } from 'react';

/**
 * Grid (Lookbook) layout pagination using real DOM measurement.
 * Same strategy as useCardPagination: render all rows hidden, measure each
 * item's offsetTop/offsetHeight from the grid container, break before rows
 * that would overflow the content area.
 */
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
    cardsPerRow, fontSize, headerFontSize, imageTextGap, categoryHeaderStyle,
    reserveTop, reserveBottom, formatSig,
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
        setPages([rows]);
        setMeasuring(false);
        return;
      }

      const items = children.map((el, i) => ({
        idx: i,
        top: el.offsetTop,
        bottom: el.offsetTop + el.offsetHeight,
        row: rows[i],
      }));

      const chunks = [];
      const oversized = [];
      let currentChunk = [];
      let currentOversized = false;
      let pageTopOffset = items[0].top;

      for (let i = 0; i < items.length; ) {
        const rowTop = items[i].top;
        let rowBottom = items[i].bottom;
        let j = i + 1;
        while (j < items.length && Math.abs(items[j].top - rowTop) < 1) {
          rowBottom = Math.max(rowBottom, items[j].bottom);
          j += 1;
        }

        const heightIfIncluded = rowBottom - pageTopOffset;

        if (currentChunk.length > 0 && heightIfIncluded > contentHeight) {
          // Keep-with-next: carry trailing group-header rows forward so a
          // section header never orphans from its products.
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

        if (currentChunk.length === 0 && rowBottom - rowTop > contentHeight) {
          currentOversized = true;
        }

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
