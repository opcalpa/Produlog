import { useState, useLayoutEffect, useCallback, useRef } from 'react';
import { chunkByVisualRows, measureItems, productRowsPerPage } from '../../lib/chunkByVisualRows';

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
  // Produktrader per sida, MÄTT (kort `fit-three-rows`). null = inte mätt.
  const [rowsPerPage, setRowsPerPage] = useState(null);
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
      const items = measureItems(grid, rows);
      if (!items) {
        // Barnantalet matchar inte raderna ("ska inte hända") — en sida hellre
        // än en felaktig brytning. Men flaggad oversized och spårad: utan det
        // klipps överskottet tyst och katalogen SER komplett ut medan större
        // delen av sortimentet är borta (Calles goatlane 2026-09-05).
        // Samma behandling som kort-hooken.
        setPages([rows]);
        setOversizedPages([true]);
        setMeasuring(false);
        try {
          window.__produlogPagination = {
            stalled: true, reason: 'child-count-mismatch:grid',
            children: grid.children.length, rows: rows.length,
            at: new Date().toISOString(),
          };
        } catch { /* diagnostik får aldrig fälla en rendering */ }
        return;
      }

      // Vandringen bor i src/lib/chunkByVisualRows.js — delad med grid-hooken
      // och körbar per kapitel (chapter-scoped-layout).
      const { chunks, oversized } = chunkByVisualRows(items, contentHeight);

      setOversizedPages(oversized);
      setPages(chunks.length ? chunks : [[]]);
      setRowsPerPage(productRowsPerPage(items, contentHeight));
      setMeasuring(false);
    });

    return () => cancelAnimationFrame(raf);
  }, [measuring, rows, pageHeightPx, pagePadding, reserveTop, reserveBottom, formatSig]);

  return { pages, oversizedPages, measuring, measureRef, rowsPerPage };
}
