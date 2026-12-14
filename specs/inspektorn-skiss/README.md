# Inspektorns skisser (förslagsytan)

`gen_insp.py` skriver de tre ritningarna A, B och C för Design-canvasen "Produlog – förslag"
(https://claude.ai/artifact/5mp3jdCJqjK7QwdoYBzjGM, artboards `Inspektorn-A/B/C-2026-12-11`).

    python3 specs/inspektorn-skiss/gen_insp.py <utmapp>

Skriptet skriver `Inspektorn-A-2026-12-11.dc.html` och B, C i utmappen. Publicera bara de filer du ändrat, med
`publish_files` (mode patch, base_version = live-versionen). Läs om `project/canvas.json` ur artefakten precis innan
du ändrar en lapp eller placering, för att Calle kan ha flyttat saker.

A är vald (Calle 2026-12-11). B och C delar fragment med A, så kör deras logik efter varje ändring (inga hål saknas,
taggarna balanserade). Kortet är `insp-what-then-how` i BACKLOG.md, och inventeringen bor i
`specs/inspektorn-utseende-inventering-2026-12-11.md`.

## 2026-12-14: lugna studion med regi
`canvas/project/Inspektorn-studio-2026-12-14.dc.html` är artboarden med samma namn på canvasen (handskriven, inget
skript). Domen bakom den står på kortet `insp-what-then-how` (läge 2026-12-14), underlaget i `ord-2026-12-14/`.
