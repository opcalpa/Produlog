---
name: mallparitet
description: Handarbetsgrinden (grind 0 i mallfabriken) för Produlog. Kör INNAN en ny eller ändrad katalogmall skrivs in i catalogTemplates.js, och när Claude Design/Code föreslår en mall. En mall är ett sparat handarbete — varje nyckel den sätter måste kunna skrivas av en synlig kontroll på rätt objekt, annars byggs kontrollen först eller värdet stryks. Trigga på "ny mall", "template", "mallkandidat", "DNA-kort", "kan användaren bygga det här själv", "paritet", eller när ett kort med tags template/cover/design stängs.
---

# Handarbetsgrinden — "en mall är ett sparat handarbete"

Bevis bakom regeln (2026-08-28, `specs/mall-verktyg-paritet-2026-08-28.md`): sex av elva
mallar skrev användarens produktnamn i versaler utan att någon kontroll kunde ta bort det;
omslagskompositionen i åtta av elva gick inte att välja; fem nycklar per mall nådde aldrig
katalogen men syntes i galleri-kortet, så kortet lovade något sidan aldrig levererade. Samma
defektklass som kryssrutan som ljög (`card-fields-checkbox-truth`). Mönstret: mallen fick en
privat vokabulär, panelen fick gissa.

## Regeln

En mall innehåller ingenting annat än inställningar en användare kunde ha gjort själv, i
synliga paneler, i rätt omfattning. Behöver mallen ett värde ingen kontroll kan skriva finns
två utvägar, aldrig en tredje:

- **Bygg kontrollen** — på objektet den ändrar, bland syskonen som redan står där, i den
  omfattning mallen skriver (dokument / sida / kort / roll). Ingen ny panel.
- **Stryk värdet** — mallen får inte det uttrycket förrän kontrollen finns.

Kända luckor får registreras bara med Calles uttryckliga ja, med backlog-id, och testet
faller den dag kortet är klart och luckan står kvar.

## De fyra frågorna (alla måste ha svar innan mallen skrivs in)

1. **Vilken klass har varje nyckel?** METADATA (galleri: `id`, `name`, `coverLine`,
   `personality`, `previewImage`, `paletteStrategy`), KONTROLLERAD (yta · gest · fil:rad),
   eller KÄND LUCKA (backlog-id). Registret: `src/data/templateKeyRegistry.js`
   (kort `tpl-parity-gate`). Ny nyckel utan klass = grinden faller.
2. **Ryms varje värde i sin kontroll?** Enum-värde ∈ kontrollens alternativ, importerade från
   kontrollen (`PAGE_LAYOUTS`, `DIVIDER_VARIANTS`), aldrig avskrivna. Tal ∈ reglagets
   [min, max] — `<input type="range">` klämmer HÅRT: ett värde utanför förstörs vid första
   beröring. Ingen nyckel får dö i `mapTemplateToDocumentStyles`.
3. **Läser den aktiva renderaren nyckeln?** Omvändningen av regeln: en kontroll får bara visas
   när renderaren som är vald läser det den skriver (`cardEyebrow` läses bara av grid →
   togglen visas bara i grid). Tyst kontroll = samma lögn som tyst mall.
4. **Kan hon ta sig tillbaka?** Om mallen ändrar något som är HENNES (produktnamn, hennes
   färger, hennes ordning — identitet, inte form) måste vägen tillbaka finnas i samma panel.
   En mall som skriver om identitet utan återväg är en bugg, inte en stil.
5. **Går kontrollen att NÅ med en mus?** Registret bevisar att nyckeln HAR en kontroll. Det
   bevisar inte att någon kommer åt den. Bevis (2026-08-31, `tpl-card-anatomy-toggles`):
   växlarna för kickern och linjen lades i `CardBody` — grinden blev grön, koden var rätt, och
   kontrollen gick ändå inte att öppna, för **kortnoden är helt täckt av sina barn** (mätt
   2026-08-27: noll punkter inne i ett kort träffar `productCard`). Den ligger nu på kortets
   TEXT, samma väg som `CardTextGroup` och `CardFeaturedControl`. Regeln: **varje ny kontroll
   får ett e2e-test som markerar den via objektet den hör till** (`tests/e2e/tpl-controls.spec.js`).
   Hittar inte testet kontrollen genom att klicka på saken, gör inte användaren det heller.

## Arbetsordning för en ny mall

DNA-kort (`evals/template-dna/candidates/`) → `npm run template:gate <kandidat>` (grind 2,
distinkthet) → **paritetsgrinden mot kandidaten** (`tests/unit/templateParity.test.js`) →
varje lucka blir ett kontroll-kort som byggs FÖRE mallen skrivs in → mallen skrivs in sist, i
registrets vokabulär → fixture i `design-fixtures.json` så grind 1 (objektkontraktet) gäller.

Kommer mallen från Claude Design: handoffens vokabulär är inte vår. Mät varje värde mot
motorn (`spacing 'airy'` fanns inte, `imageBgMode 'white'` fanns inte — 2026-08-26), översätt
med kommentar, och kör grinden på det ÖVERSATTA kortet. Ett värde som inte finns i motorn är
antingen ett kontroll-kort eller struket, aldrig en tyst fallback.

## Bugg eller bekvämlighet — skiljelinjen

Bugg om **panelen ljuger** (visar ett tillstånd renderingen inte producerar) eller **mallen
tar något ifrån användaren utan väg tillbaka**. Allt annat där panelen bara är tyst är en
saknad bekvämlighet: fortfarande en skuld under regeln, men den får vänta. Domen per hål i
dag: `specs/mall-verktyg-paritet-2026-08-28.md` §9.

## Var regeln sitter

- Skillen här (checklistan), `CLAUDE.md` SIL-regel 5 (pekaren), registret + testet (tänderna),
  och minnet `project_template_factory` (grind 0 i fabriken).
- Grinden ersätter inte grind 1–4. Den kommer FÖRE dem: en mall som inte kan byggas för hand
  är inte en kandidat.
