import { useState, useLayoutEffect, useCallback, useRef } from 'react';
import { chunkByVisualRows, measureItems, productRowsPerPage } from '../../lib/chunkByVisualRows';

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
      const items = measureItems(grid, rows);
      if (!items) {
        // Barnantalet matchar inte raderna ("ska inte hända") — en sida hellre
        // än en felaktig brytning.
        //
        // 🔑 MEN EN SIDA MED ALLT ÄR INTE GRATIS. Utan oversized-flaggan klipper
        // renderaren tyst bort allt som inte får plats, och användaren ser en
        // katalog som SER komplett ut medan större delen av sortimentet är
        // borta — exakt det som hände i kapitel-hooken (Calles goatlane,
        // 2026-09-05). Flaggan gör att överskottet syns i stället för att
        // försvinna, och spåret gör det undersökningsbart.
        setPages([rows]);
        setOversizedPages([true]);
        setMeasuring(false);
        try {
          window.__produlogPagination = {
            stalled: true, reason: 'child-count-mismatch',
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
