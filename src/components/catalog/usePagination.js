import { useState, useLayoutEffect, useCallback, useRef } from 'react';

export default function usePagination({
  headers,
  rows,
  selectedColumns,
  pageWidthPx,
  pageHeightPx,
  pagePadding,
  productImageSize,
  hasImages,
  reserveTop = 0,
  reserveBottom = 0,
  formatSig = "",
  // Kapitelbandets behandling ändrar dess HÖJD (ett `banner` är tjockare än en
  // `inline`-rad). Utan den här i beroendelistan mäts sidorna aldrig om, och
  // ett byte till en tjockare behandling hade tyst svämmat över sista raden på
  // varje sida. Samma skäl `formatSig` finns.
  categoryHeaderStyle = "",
}) {
  const [pages, setPages] = useState(rows.length ? [rows] : [[]]);
  const [oversizedPages, setOversizedPages] = useState([]);
  const [measuring, setMeasuring] = useState(true);
  const tableRef = useRef(null);

  const measureRef = useCallback((node) => {
    tableRef.current = node;
  }, []);

  useLayoutEffect(() => {
    setMeasuring(true);
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding, reserveTop, reserveBottom, formatSig, categoryHeaderStyle]);

  useLayoutEffect(() => {
    if (!measuring) return;

    // Wait a frame so the hidden table is rendered and measurable
    const raf = requestAnimationFrame(() => {
      const table = tableRef.current;
      if (!table) {
        setPages(rows.length ? [rows] : [[]]);
        setMeasuring(false);
        return;
      }

      const thead = table.querySelector('thead');
      const headerHeight = thead ? thead.getBoundingClientRect().height : 0;
      const tbodyRows = table.querySelectorAll('tbody tr');
      const contentHeight = pageHeightPx - pagePadding * 2 - reserveTop - reserveBottom;

      if (rows.length === 0) {
        setPages([[]]);
        setMeasuring(false);
        return;
      }

      const chunks = [];
      const oversized = [];
      let currentChunk = [];
      let currentOversized = false;
      let usedHeight = headerHeight;

      // Minimum row height accounts for product images that may not have loaded yet
      const minRowHeight = hasImages ? Math.max((productImageSize || 40) + 8, 30) : 30;

      // One height per DATA row. Nested accessory sub-rows (data-accessory-row)
      // are extra <tr>s that belong to the preceding parent — merge their
      // height into it so parent + accessories paginate as ONE unbreakable
      // unit and the tr↔rows[i] index mapping stays intact.
      const unitHeights = [];
      tbodyRows.forEach((tr) => {
        const h = tr.getBoundingClientRect().height;
        if (tr.hasAttribute('data-accessory-row') && unitHeights.length > 0) {
          unitHeights[unitHeights.length - 1] += h;
          return;
        }
        unitHeights.push(h);
      });

      unitHeights.forEach((measuredHeight, i) => {
        const rowHeight = Math.max(measuredHeight, minRowHeight);

        if (currentChunk.length > 0 && usedHeight + rowHeight > contentHeight) {
          // Keep-with-next: don't let a category/group header sit orphaned at
          // the bottom of a page with its products on the next. Pop any
          // trailing header rows off this chunk and carry them forward.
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
          usedHeight = headerHeight;
        }

        currentChunk.push(rows[i]);
        usedHeight += rowHeight;
        // A lone unit that already exceeds the usable page height can't be
        // split — flag its page so the render lifts the clip (full-bleed
        // continuation) instead of silently truncating it.
        if (currentChunk.length === 1 && usedHeight > contentHeight) {
          currentOversized = true;
        }
      });

      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
        oversized.push(currentOversized);
      }

      setOversizedPages(oversized);
      setPages(chunks.length ? chunks : [[]]);
      setMeasuring(false);
    });

    return () => cancelAnimationFrame(raf);
  }, [measuring, rows, pageHeightPx, pagePadding, productImageSize, hasImages, reserveTop, reserveBottom, formatSig, categoryHeaderStyle]);

  return { pages, oversizedPages, measuring, measureRef };
}
