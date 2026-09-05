import { useState, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { measureItems, planRunPages } from '../../lib/chunkByVisualRows';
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

    // 🔑 "VÄNTA PÅ NÄSTA MÄTNING" VAR ETT LÖFTE UTAN AVSÄNDARE.
    //
    // Här stod `if (!items) return;` med kommentaren att containern inte var
    // redo och att nästa mätning skulle ta det. Någon nästa mätning fanns
    // aldrig: effekten kör bara om när dess beroenden ändras, och `measuring`
    // var redan `true`. Missades den FÖRSTA bildrutan låstes pagineringen för
    // gott, `pages` behöll sitt startvärde `[rows]` — hela sortimentet på EN
    // sida — och sidräknaren fastnade på "…". Mätt 2026-09-05 på Calles
    // goatlane-katalog: fem kapitel i innehållsförteckningen, alla med samma
    // sidnummer, och 18 av 24 produkter osynliga.
    //
    // Racet är verkligt: mätcontainrarna renderas bara MEDAN `measuring` är
    // sant (DocumentPreview), så första bildrutan efter att flaggan slagits på
    // kan komma före deras refs är satta.
    //
    // Nu görs ett nytt försök per bildruta tills containrarna finns. Taket är
    // en sekund — därefter läggs sidorna ut ändå (planRunPages låter en
    // omätbar körning bidra med sina rader, flaggad oversized) och `measuring`
    // släpps ALLTID. En utebliven sidbrytning är ett formfel; arton tappade
    // produkter är ett datafel.
    const MAX_FRAMES = 60; // ~1 s vid 60 fps
    let frame = 0;
    let attempts = 0;

    const tick = () => {
      if (!runs.length) {
        setPages([[]]);
        setOversizedPages([]);
        setPageRuns([]);
        setMeasuring(false);
        return;
      }

      const contentHeight = pageHeightPx - pagePadding * 2 - reserveTop - reserveBottom;
      const measured = runs.map((run, i) => {
        if (!run.rows.length) return null;
        const node = refs.current.get(i);
        return node ? measureItems(node, run.rows) : null;
      });

      const missing = runs.some((run, i) => run.rows.length && !measured[i]);
      if (missing && attempts < MAX_FRAMES) {
        attempts += 1;
        frame = requestAnimationFrame(tick);
        return;
      }

      const plan = planRunPages(runs, measured, contentHeight);
      setPages(plan.pages.length ? plan.pages : [[]]);
      setOversizedPages(plan.oversized);
      setPageRuns(plan.pageRuns);
      setMeasuring(false);

      // Diagnostik, aldrig ett villkor: en paginering som gav upp ska gå att
      // undersöka i efterhand i stället för att bara se konstig ut.
      // Samma mönster som `window.__produlogLogoRead`.
      if (plan.unmeasured.length) {
        try {
          window.__produlogPagination = {
            stalled: true, unmeasuredRuns: plan.unmeasured,
            runs: runs.length, frames: attempts, at: new Date().toISOString(),
          };
        } catch { /* diagnostik får aldrig fälla en rendering */ }
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [enabled, measuring, runs, pageHeightPx, pagePadding, reserveTop, reserveBottom]);

  return { runs, pages, oversizedPages, pageRuns, measuring, measureRefFor };
}
