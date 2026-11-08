# Putsens dom: ser det ut som en riktig produkt? (2026-11)

Kort `custom-real-product-judge`. Domare: `claude-opus-5-5`, blind parvis, båda ordningarna × 3, majoritet. En variant med loggdrift > 38 diskas. Bilderna: `evals/custom-real/shots/<fall>/`. Kör om: `node evals/custom-real/run.mjs`.

Tröskel för att AI:n får äga mönstrets geometri helt (väg 3): vinner i ≥ 4 av 6 fall mot bästa deterministiska varianten. Calle dömer samma par själv; domaren kalibreras mot honom.

## maja-checks

| Variant | Vunna par |
|---|---|
| real-deterministic | 1 |
| sketch | 0 |

- **real-deterministic mot sketch:** 6–0, vinnare real-deterministic.
  - real-deterministic som A: A — In A the checkerboard roughly follows the quarter panel's seams and shape, while in B it is a flat rectangle pasted across seams, stitching and the vamp, ignoring the shoe's construction and contours.
  - sketch som A: B — B's checkered print roughly follows the quarter panel and stops at the real vamp seam, while A's pattern is a flat rectangle pasted across the shoe that ignores the seams and eyestay, despite B's somewhat jagged lower edge.
