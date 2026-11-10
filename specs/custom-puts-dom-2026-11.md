# Putsens dom: ser det ut som en riktig produkt? (2026-11)

Kort `custom-real-product-judge`. Domare: `claude-opus-5-5`, blind parvis, båda ordningarna × 2, majoritet. En variant med loggdrift > 38 diskas. Bilderna: `evals/custom-real/shots/<fall>/`. Kör om: `node evals/custom-real/run.mjs`.

Tröskel för att AI:n får äga mönstrets geometri helt (väg 3): vinner i ≥ 4 av 6 fall mot bästa deterministiska varianten. Calle dömer samma par själv; domaren kalibreras mot honom.

## tour-demo

| Variant | Vunna par |
|---|---|
| nano-banana-45 | 3 |
| nano-banana | 2 |
| nano-banana-pro-strict | 1 |
| sketch | 0 |

- **nano-banana-45 mot nano-banana-pro-strict:** 4–0, vinnare nano-banana-45.
  - nano-banana-45 som A: A — Both flag badges look flat and pasted on, but A's navy heel tab sits cleanly within the real heel-counter seam, while B's blue spills down the back edge as a stray painted strip that ignores the shoe's construction.
  - nano-banana-pro-strict som A: B — In B the navy colour stays within the heel tab's actual seam, while in A it runs down the heel to the sole as a flat strip that ignores the shoe's construction and looks pasted on.
- **nano-banana-45 mot nano-banana:** 3–0, vinnare nano-banana-45.
  - nano-banana-45 som A: A — Both share the same flat, evenly lit circular logo, but A's navy heel tab sits cleanly on its own panel, while B's navy colour runs down the rear heel edge like a recolour spilling past the seam.
  - nano-banana som A: B — In A the navy colour bleeds down the back edge of the heel counter past the real tab seam, which looks like a careless colour fill, whereas B keeps the navy confined to the heel tab panel, so it reads as a real finished shoe even though both logos look similarly flat.
- **nano-banana-45 mot sketch:** 4–0, vinnare nano-banana-45.
  - nano-banana-45 som A: A — A's navy heel tab stays within its real stitched panel, while B adds a flat blue band running down the heel edge that ignores the seams and looks painted on; the flag logo looks equally flat in both.
  - sketch som A: B — In A the navy colour runs down the heel as a flat vertical strip that ignores the shoe's seams and curvature, whereas in B the navy is confined to the heel tab along its real stitched edges and the flag badge sits more naturally in the leather's lighting.
- **nano-banana-pro-strict mot nano-banana:** 0–4, vinnare nano-banana.
  - nano-banana-pro-strict som A: B — In A the blue heel colour runs down the back as a flat, hard-edged strip with an odd notch that ignores the heel counter's seams, while B's blue tab stays on the real heel panel and its shading looks natural.
  - nano-banana som A: A — In A the navy heel tab ends cleanly on the counter seam and keeps a natural suede-like shading, while in B the blue runs down the heel edge to the sole as a flat painted strip; the flat circular badge looks equally pasted-on in both.
- **nano-banana-pro-strict mot sketch:** 4–0, vinnare nano-banana-pro-strict.
  - nano-banana-pro-strict som A: A — In A the flag badge and blue heel are slightly softer and blend more naturally into the leather grain and lighting, whereas in B the badge looks crisp, flat and vector-like, as if it were pasted on top of the surface.
  - sketch som A: B — In B the circular flag badge and blue heel tab are slightly softened and blend with the leather's grain and lighting, while in A the badge has razor-sharp, perfectly flat edges with no texture or shading, so it looks pasted on.
- **nano-banana mot sketch:** 4–0, vinnare nano-banana.
  - nano-banana som A: A — In A the navy heel tab and roundel sit more naturally on the leather with consistent shading, while in B the navy heel colour runs down the back as a flat, hard-edged block that looks pasted on rather than following the counter's curvature and seams.
  - sketch som A: B — In A the blue heel tab runs down the back as a flat, hard-edged strip that ignores the heel seam and shading, while in B the blue area sits more naturally on the heel counter and blends better with the surrounding light and grain, even though both logos look somewhat flat.
