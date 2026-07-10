# Inkorg för Cowork-testrapporter

Cowork lägger rapporter här som `report-YYYYMMDD-HHMM-<slug>.md` med
`status: new` i frontmattern (mall i ../MISSION.md).

Claude Code:s vakt bevakar mappen: `status: new` → rapporten behandlas
autonomt (fixar → commit → deploy → verifiering), sedan sätts
`status: processed` här och ett svar skrivs i ../FEEDBACK.md.

Starta vakten i Claude Code med: `/loop bevaka cowork/reports`
(eller be Code "starta cowork-vakten").
