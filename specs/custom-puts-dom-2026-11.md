# Putsens dom: ser det ut som en riktig produkt? (2026-11)

Kort `custom-real-product-judge`. Domare: `claude-opus-5-5`, blind parvis, båda ordningarna × 1, majoritet. En variant med loggdrift > 38 diskas. Bilderna: `evals/custom-real/shots/<fall>/`. Kör om: `node evals/custom-real/run.mjs`.

Tröskel för att AI:n får äga mönstrets geometri helt (väg 3): vinner i ≥ 4 av 6 fall mot bästa deterministiska varianten. Calle dömer samma par själv; domaren kalibreras mot honom.

## tour-demo

| Variant | Vunna par |
|---|---|
| nano-banana-45 | 2 |
| nano-banana | 1 |
| sketch | 0 |

- **nano-banana-45 mot nano-banana:** 2–0, vinnare nano-banana-45.
  - nano-banana-45 som A: A — Both share the same flat, evenly lit circular logo, but A's navy heel tab sits cleanly on its own panel, while B's navy colour runs down the rear heel edge like a recolour spilling past the seam.
  - nano-banana som A: B — In A the navy colour bleeds down the back edge of the heel counter past the real tab seam, which looks like a careless colour fill, whereas B keeps the navy confined to the heel tab panel, so it reads as a real finished shoe even though both logos look similarly flat.
- **nano-banana-45 mot sketch:** 2–0, vinnare nano-banana-45.
  - nano-banana-45 som A: A — A's navy heel tab stays within its real stitched panel, while B adds a flat blue band running down the heel edge that ignores the seams and looks painted on; the flag logo looks equally flat in both.
  - sketch som A: B — In A the navy colour runs down the heel as a flat vertical strip that ignores the shoe's seams and curvature, whereas in B the navy is confined to the heel tab along its real stitched edges and the flag badge sits more naturally in the leather's lighting.
- **nano-banana mot sketch:** 2–0, vinnare nano-banana.
  - nano-banana som A: A — In A the navy heel tab and roundel sit more naturally on the leather with consistent shading, while in B the navy heel colour runs down the back as a flat, hard-edged block that looks pasted on rather than following the counter's curvature and seams.
  - sketch som A: B — In A the blue heel tab runs down the back as a flat, hard-edged strip that ignores the heel seam and shading, while in B the blue area sits more naturally on the heel counter and blends better with the surrounding light and grain, even though both logos look somewhat flat.
