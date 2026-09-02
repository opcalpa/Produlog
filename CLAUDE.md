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
5. **Handarbetsgrinden (2026-08-28):** en mall är ett sparat handarbete. Varje nyckel en mall i `src/data/catalogTemplates.js` sätter måste kunna skrivas av en synlig kontroll på rätt objekt, med värdet inom kontrollens alternativ/intervall — annars byggs kontrollen FÖRST (på objektet, bland syskonen, aldrig en ny panel) eller värdet stryks. Gäller nya mallar från Claude Design lika mycket som från Code. Checklistan: `.claude/skills/mallparitet/SKILL.md`; registret + testet: kort `tpl-parity-gate`; domen per hål i dag: `specs/mall-verktyg-paritet-2026-08-28.md` §9.
6. **WOW-grinden (2026-09-02):** en yta som syns före första WOW:et måste förtjäna sin plats — djup är inte plotter, men djup som trängs med första intrycket är det. Varje kort som lägger till, flyttar eller ändrar något på en FÖRSTAVY (tom tabell, tomt varumärke, /demo-väljaren, landningssidan) passerar `.claude/skills/wow-grinden/SKILL.md` innan `done`: EN promotad handling · allt annat viskar · varje nytt element anger vad det ERSÄTTER. Grinden skär i synlighet och ordning, ALDRIG i existens (skyddsräcke 1 står över den). Den finns för att PLG-grinden granskar en förmåga och Handarbetsgrinden en mallnyckel — ingen granskade SUMMAN, och fyra korrekt lösta kort blev 12 CTA:er på tomvyn (mätt 2026-09-02).

On-demand Scout+Audit-workflow: `/Users/calpa/Developer/Produlog/.claude/sil-scout-audit-workflow.js` → skriver backlog-kort under `## SIL-förslag <datum>`; Calle triagerar i pappens Developer-flik. Agenter FÖRESLÅR alltid, applicerar aldrig auto på prod.

## Nodeversion — CI kör 20, och det ska kännas lokalt
`.nvmrc` är enda sanningen; alla fem workflows läser den via `node-version-file`, och `engines` i package.json deklarerar samma sak. En utvecklarmaskin kan ändå köra nyare Node, så `tests/unit/setup.js` **raderar globaler som tillkommit efter Node 20** (i dag: `navigator`) före sviten. Utan det blir kod som lutar sig mot en nyare global grön lokalt och röd i CI — det hände 2026-08-25 (`ReferenceError: navigator is not defined`, i18n läser `navigator.language`). Bumpas CI:s version: ändra `.nvmrc`, `engines` och krymp listan i setup.js.

## Kanoniska källor utöver BACKLOG.md
- `specs/anvandarfeedback-thor-2026-08-26.md` — rådgivningssamtal med en kommersiell grundare-VD: sluta bygga, tio användarsamtal i veckan, välj EN produkt och EN kund, vitamin/smärtstillande, vem som köper. Samma dom som launch-readiness nådde oberoende. Läs den före allt prioriteringsarbete; inga nya feature-kort ur den, bara `user-research`-kort.
- `specs/intervjukit-2026-08-28.md` — de fem frågorna som avgör om Vanessa finns, 20-minutersmanus, tio kandidater rankade efter närhet till ett samtal, loggmall (`specs/intervjuer/`), hypotestabell, och vitamin/smärtstillande-etikett per värdestund (alla vitamin i dag, mätt). Läs den före varje samtal och uppdatera §5 efter.
- `specs/integrations-strategi-2026-08.md` — integrations-rangordning (intag/distribution/öppna standarder), gatekeeper-status per plattform med källor, och Produlog-agentens kodgranskning av bärande antaganden. Läs den före allt integrationsarbete; korten den gav upphov till heter `integrations-*` i BACKLOG.md.
- `specs/kapitel-som-ankare-2026-08.md` — varför **kapitlet** (primärkategorins värde), inte sidan, är ankaret för allt som styr produktsidornas form; att grupperingen är UI-state i dag (mätt: 2 rubriker → reload → 0, PDF:en kan aldrig visa kapitel) och måste bli dokumentdata först; hur renderare-per-kapitel skärs i motorn (ren `chunkByVisualRows`, brytregel på ny sida, nollregression utan `chapterStyles`). Läs den före allt arbete på gruppering, kapitel, sid-scope eller "Gör kapitlet mer →"; korten heter `grouping-is-document-data`, `chapter-scoped-layout`, `template-building-blocks-flip`.
- `specs/mall-verktyg-paritet-2026-08-28.md` — mätningen (63 nycklar: 8 metadata · 34 med kontroll · 12 hål · 5 som aldrig når katalogen, sju namnbyten på vägen) och domen (4 buggar, 6 bekvämligheter med form och plats bestämda) + Handarbetsgrinden. Läs den före allt mallarbete och före varje ny kontroll i inspektorn; korten heter `tpl-*` i BACKLOG.md.
- `specs/omslagsmodell-2026-08.md` — hur design-handoffens mallmodell möter vårt objektkontrakt: vilka kompositioner som är rena förinställningar och vilka som kräver ett nytt objektslag (mätt i `templates.json`, inte läst), varför **slots går före former**, och de två av handoffens regler som föll när de mättes mot riktiga sajter. Läs den före allt omslags-/mallarbete; korten heter `cover-*` i BACKLOG.md.
