import { useState, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { chunkByVisualRows, measureItems } from '../../lib/chunkByVisualRows';
import { buildFormRuns } from '../../lib/chapters';

/**
 * Paginering PER FORM-KÖRNING (kort `chapter-scoped-layout`).
 *
 * Dagens hookar mäter hela produktflödet i EN dold container med EN uppsättning
 * stilar. Ett kapitel med egen form (grid i stället för kort, 16:9 i stället för
 * 3:4) kan inte mätas där — måtten skulle bli en annan layouts mått.
 *
 * 🔑 ENHETEN ÄR INTE KAPITLET UTAN KÖRNINGEN. Första utkastet mätte varje
 * kapitel för sig och lät kapitelgränsen bli sidgräns. Det hade ändrat
 * pagineringen för VARJE grupperad katalog som finns i dag: kapitel som nu
 * flyter ihop på samma sida hade fått var sin. En körning = intilliggande
 * kapitel med IDENTISK form, mätta tillsammans i en container. Utan
 * `chapterStyles` blir hela flödet en enda körning → byte-identiskt med i dag.
 * Nollregressionen är därmed strukturell, inte en förhoppning.
 *
 * Brytning sker bara MELLAN körningar (beslut (b), Calle 2026-08-26): två
 * renderare kan inte dela en sida, och två `cardsPerRow` kan inte dela ett grid.
 *
 * Hooken äger inte renderingen av mätcontainrarna — den lämnar ut `runs` och
 * `measureRefFor(index)` så anroparen renderar rätt förhandsvisning per körning
 * (samma mönster som dagens `measureRef`).
 */
export default function useChapterPagination({
  rows,
  documentStyles,
  pageHeightPx,
  pagePadding,
  reserveTop = 0,
  reserveBottom = 0,
  deps = '',
  enabled = true,
}) {
  const [pages, setPages] = useState(() => (rows?.length ? [rows] : [[]]));
  const [oversizedPages, setOversizedPages] = useState([]);
  const [pageRuns, setPageRuns] = useState([]);
  const [measuring, setMeasuring] = useState(true);
  const refs = useRef(new Map());

  const runs = useMemo(
    () => buildFormRuns(rows || [], documentStyles),
    [rows, documentStyles],
  );

  const measureRefFor = useCallback((index) => (node) => {
    if (node) refs.current.set(index, node);
    else refs.current.delete(index);
  }, []);

  const sig = useMemo(
    () => runs.map((r) => `${r.signature}#${r.rows.length}`).join(','),
    [runs],
  );

  useLayoutEffect(() => {
    if (!enabled) return;
    setMeasuring(true);
  }, [enabled, sig, pageHeightPx, pagePadding, reserveTop, reserveBottom, deps]);

  useLayoutEffect(() => {
    if (!enabled || !measuring) return;

    const raf = requestAnimationFrame(() => {
      if (!runs.length) {
        setPages([[]]);
        setOversizedPages([]);
        setPageRuns([]);
        setMeasuring(false);
        return;
      }

      const contentHeight = pageHeightPx - pagePadding * 2 - reserveTop - reserveBottom;
      const nextPages = [];
      const nextOversized = [];
      const nextRunOfPage = [];

      for (let i = 0; i < runs.length; i += 1) {
        const run = runs[i];
        if (!run.rows.length) continue;
        const node = refs.current.get(i);
        const items = node ? measureItems(node, run.rows) : null;
        if (!items) return; // containern inte redo — vänta på nästa mätning

        const { chunks, oversized } = chunkByVisualRows(items, contentHeight);
        for (let k = 0; k < chunks.length; k += 1) {
          nextPages.push(chunks[k]);
          nextOversized.push(oversized[k]);
          nextRunOfPage.push(i); // vilken körnings stil sidan ska renderas med
        }
      }

      setPages(nextPages.length ? nextPages : [[]]);
      setOversizedPages(nextOversized);
      setPageRuns(nextRunOfPage);
      setMeasuring(false);
    });

    return () => cancelAnimationFrame(raf);
  }, [enabled, measuring, runs, pageHeightPx, pagePadding, reserveTop, reserveBottom]);

  return { runs, pages, oversizedPages, pageRuns, measuring, measureRefFor };
}
