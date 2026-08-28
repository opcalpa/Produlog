# Produlog — CLAUDE.md

Produlog: B2B SaaS som auto-genererar **premium produktkataloger** från CSV + en "vibe" (beauty/fashion/FMCG). Live i prod på getprodulog.com. Läses/skrivs av pappens Developer-flik via BACKLOG.md.

## Strategisk riktning (2026-06-26): agent bygger, människa regisserar
Från "verktyg du opererar" → "agent du regisserar". Användaren ger produktdata + en vibe, en dirigent producerar en färdig katalog, UI:t blir en gransknings-/kurationsyta. **Smak är vallgraven.** Sekundärt spår: paketera "generera katalog" som MCP/Shopify-app.

## HÅRDA SKYDDSRÄCKEN (gäller alla agent-kort — se BACKLOG.md för fullständig text)
1. **Additivt, aldrig destruktivt.** Det manuella läget lämnas 100% intakt. Dirigenten skriver BARA via befintliga publika store-actions (loadCatalogState/setDocumentStyle/setBrandColors osv), ingen parallell renderare, ingen ny datamodell. Manuellt läge ÄR kurationsytan.
2. Se BACKLOG.md för det andra skyddsräcket (BACKLOG.md är sanningskällan för skyddsräcken + strategi).

## Självförbättrings-loop (SIL)
Produlog kör Calles portfölj-loop (full modell: `~/.claude/skills/starta-projekt/self-improvement-loop.md`). Tre regler:
1. **Instrumentera** AI-anrop till aidev-admin (`lab:produlog:…`) — observe-lagret.
2. **Alla förslag → BACKLOG.md** (format: /Users/calpa/Developer/PA/BACKLOG_FORMAT.md), aldrig tysta refaktorer.
3. **Shippa bakom eval-gate** (bygg + klara eval-tröskel → deploy, annars block).
4. **PLG-grinden (2026-08-25):** en förmåga utan upptäckt finns inte. Varje kort som ger användaren en ny förmåga passerar `.claude/skills/plg/SKILL.md` (yta · gest · tillstånd · mätning) innan `done`. Registret är `src/lib/capabilities.js` (kort `plg-feature-discovery`) — inga nya lokala localStorage-hjälpare.

On-demand Scout+Audit-workflow: `/Users/calpa/Developer/Produlog/.claude/sil-scout-audit-workflow.js` → skriver backlog-kort under `## SIL-förslag <datum>`; Calle triagerar i pappens Developer-flik. Agenter FÖRESLÅR alltid, applicerar aldrig auto på prod.

## Nodeversion — CI kör 20, och det ska kännas lokalt
`.nvmrc` är enda sanningen; alla fem workflows läser den via `node-version-file`, och `engines` i package.json deklarerar samma sak. En utvecklarmaskin kan ändå köra nyare Node, så `tests/unit/setup.js` **raderar globaler som tillkommit efter Node 20** (i dag: `navigator`) före sviten. Utan det blir kod som lutar sig mot en nyare global grön lokalt och röd i CI — det hände 2026-08-25 (`ReferenceError: navigator is not defined`, i18n läser `navigator.language`). Bumpas CI:s version: ändra `.nvmrc`, `engines` och krymp listan i setup.js.

## Kanoniska källor utöver BACKLOG.md
- `specs/anvandarfeedback-thor-2026-08-26.md` — rådgivningssamtal med en kommersiell grundare-VD: sluta bygga, tio användarsamtal i veckan, välj EN produkt och EN kund, vitamin/smärtstillande, vem som köper. Samma dom som launch-readiness nådde oberoende. Läs den före allt prioriteringsarbete; inga nya feature-kort ur den, bara `user-research`-kort.
- `specs/intervjukit-2026-08-28.md` — de fem frågorna som avgör om Vanessa finns, 20-minutersmanus, tio kandidater rankade efter närhet till ett samtal, loggmall (`specs/intervjuer/`), hypotestabell, och vitamin/smärtstillande-etikett per värdestund (alla vitamin i dag, mätt). Läs den före varje samtal och uppdatera §5 efter.
- `specs/integrations-strategi-2026-08.md` — integrations-rangordning (intag/distribution/öppna standarder), gatekeeper-status per plattform med källor, och Produlog-agentens kodgranskning av bärande antaganden. Läs den före allt integrationsarbete; korten den gav upphov till heter `integrations-*` i BACKLOG.md.
- `specs/kapitel-som-ankare-2026-08.md` — varför **kapitlet** (primärkategorins värde), inte sidan, är ankaret för allt som styr produktsidornas form; att grupperingen är UI-state i dag (mätt: 2 rubriker → reload → 0, PDF:en kan aldrig visa kapitel) och måste bli dokumentdata först; hur renderare-per-kapitel skärs i motorn (ren `chunkByVisualRows`, brytregel på ny sida, nollregression utan `chapterStyles`). Läs den före allt arbete på gruppering, kapitel, sid-scope eller "Gör kapitlet mer →"; korten heter `grouping-is-document-data`, `chapter-scoped-layout`, `template-building-blocks-flip`.
- `specs/omslagsmodell-2026-08.md` — hur design-handoffens mallmodell möter vårt objektkontrakt: vilka kompositioner som är rena förinställningar och vilka som kräver ett nytt objektslag (mätt i `templates.json`, inte läst), varför **slots går före former**, och de två av handoffens regler som föll när de mättes mot riktiga sajter. Läs den före allt omslags-/mallarbete; korten heter `cover-*` i BACKLOG.md.
