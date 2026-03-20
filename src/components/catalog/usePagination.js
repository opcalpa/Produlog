import { useState, useLayoutEffect, useCallback, useRef } from 'react';

export default function usePagination({
  headers,
  rows,
  selectedColumns,
  pageWidthPx,
  pageHeightPx,
  pagePadding,
}) {
  const [pages, setPages] = useState(rows.length ? [rows] : [[]]);
  const [measuring, setMeasuring] = useState(true);
  const tableRef = useRef(null);

  const measureRef = useCallback((node) => {
    tableRef.current = node;
  }, []);

  useLayoutEffect(() => {
    setMeasuring(true);
  }, [headers, rows, selectedColumns, pageWidthPx, pageHeightPx, pagePadding]);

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
      const contentHeight = pageHeightPx - pagePadding * 2;

      if (rows.length === 0) {
        setPages([[]]);
        setMeasuring(false);
        return;
      }

      const chunks = [];
      let currentChunk = [];
      let usedHeight = headerHeight;

      tbodyRows.forEach((tr, i) => {
        const rowHeight = tr.getBoundingClientRect().height;

        if (currentChunk.length > 0 && usedHeight + rowHeight > contentHeight) {
          chunks.push(currentChunk);
          currentChunk = [];
          usedHeight = headerHeight;
        }

        currentChunk.push(rows[i]);
        usedHeight += rowHeight;
      });

      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
      }

      setPages(chunks.length ? chunks : [[]]);
      setMeasuring(false);
    });

    return () => cancelAnimationFrame(raf);
  }, [measuring, rows, pageHeightPx, pagePadding]);

  return { pages, measuring, measureRef };
}
