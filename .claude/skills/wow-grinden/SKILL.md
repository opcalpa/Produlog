---
name: wow-grinden
description: Förstavy-grinden (grind 6 i SIL) för Produlog. Kör INNAN ett kort som lägger till, flyttar eller ändrar något på en FÖRSTAVY markeras klart — en yta en färsk oguidad användare kan landa på (tom tabell, tomt varumärke, /demo-väljaren, landningssidan, första katalogvyn). PLG-grinden granskar varje förmåga för sig; ingen annan grind granskar ytan som SUMMA. Trigga på "förstavy", "tomvy", "empty state", "onboarding-yta", "landningssida", "wow", "första intryck", "för många knappar", eller när ett kort med tags growth/onboarding/plg/ui rör en yta före första resultatet.
---

# WOW-grinden — "en yta som syns före första WOW:et måste förtjäna sin plats"

Bevis bakom regeln (2026-09-02, mätt på Tables-tomvyn för ett nytt varumärke): **12
konkurrerande handlingar** på den första skärm en betalande användare möter. Kalkylark-
importen syntes på TRE ställen samtidigt. Fyra separata system låg staplade i
`TablePage:670-693` — `EmptyTableOnramp` · `SampleStarterCard` · `ActivationChecklist` ·
`TryThisCard` — var och en byggd i sin egen session, var och en med en **individuellt
korrekt** visningsvakt. Två röster motsade varandra: "Everything here is optional" ovanför
"0 of 3 done — Do it ×3". Ramen var ett tiokolumners tomt kalkylark ("Scent", "SKU") som sa
*datainmatning* när löftet är *färdig katalog*.

Ingen grind fångade det, och det är hela poängen: **fyra sessioner löste var sitt
upptäcktsproblem korrekt och skapade tillsammans röran.** PLG-grinden granskar en FÖRMÅGA,
Handarbetsgrinden en MALLNYCKEL. Ingen ägde SUMMAN.

## Regeln

Linsen skär i **synlighet och ordning, aldrig i existens**.

> Djup är inte plotter. Djup som trängs med första intrycket är plotter.

Funktionsminimalism hade skurit sönder kurationsytan, och kurationsytan är vallgraven
(CLAUDE.md, skyddsräcke 1: manuella läget lämnas 100 % intakt). Grinden får därför aldrig
användas som argument för att ta bort en förmåga — bara för att flytta den bakom ett
tillstånd, en textlänk eller en meny.

Den är dessutom redan husets egen regel, bara aldrig tillämpad på en hel yta:
`src/lib/capabilities.js` säger *"Only ONE card is ever visible — a column of tips is
noise, not help."*

## De tre kraven (alla måste ha svar innan `status: done`)

1. **EN promotad handling.** Ytan har exakt en visuellt primär handling, och det är den som
   leder till WOW:et — det första resultatet användaren skulle vilja visa någon. Är den
   handlingen ett fält, ska fältet ligga på ytan; en knapp som öppnar en dialog med samma
   fråga är ett steg för mycket.
2. **Allt annat viskar.** Övriga vägar finns kvar som textlänkar, i en meny, eller dolda
   bakom ett tillstånd (`rows > 0`, `!designTouched`, `firstExportAt == null`). Inget andra
   kort, ingen andra knapprad, ingen progress-bar som räknar läxor användaren inte bett om.
3. **Ersätter eller samexisterar — sagt högt.** Varje nytt kort, banner eller ruta på en
   förstayta måste i kortet ange **vilket befintligt element det ersätter**, eller varför
   det får samexistera. Utan den raden faller grinden. Det är den enda meningen som hade
   stoppat 12-CTA-röran.

## Två fällor att inte gå i

- **Läxor före arbete.** En checklista utan radvakt ber en tom yta om saker maskinen redan
  gör (`wow-checklist-reads-the-import`, mätt: alla tre punkterna skrivs numera av
  `afterImport.js`). En lista på en förstavy ska LÄSA tillståndet, aldrig anta att inget
  hänt — och en punkt vars villkor är uppfyllt renderas aldrig, den bockas inte av.
- **Demo-ware — det motsatta diket.** Allt wow, inget golv. WOW:et måste förbli riktigt
  arbetsresultat: katalogen är genuint hennes, redigerbar, exporterbar. En förstavy som
  imponerar och sedan inte bär vikt är värre än tolv knappar.

## Mätning, inte smak

Med noll trafik finns inget A/B att luta sig mot — linsen är **metodik, inte estetik**.
Förstavyn måste klara granskning i stället för mätning. Räkna därför alltid, i browsern, på
riktig state:

```
handlingar = antal klickbara element som startar ett nytt flöde, ovanför first fold
```

Skriv siffran i kortet före och efter. "Det känns renare" är inte ett svar.

## Kortmall (klistra in i BACKLOG-kortet under rubriken "Förstavy")

```
**Förstavy (wow-grind):**
- Yta: …
- Promotad handling: … (leder till WOW: …)
- Viskar: … · … · …
- Ersätter: … (eller: samexisterar för att …)
- Mätt: N handlingar före → M efter
```

## Varning som följer med regeln

"Perfektionera WOW:et" får aldrig bli ursäkten att inte ringa kunden. Samma dom som
Thor-briefen och launch-readiness nådde oberoende: Produlog har ett **bevisproblem**, inte
ett funktionsproblem. Grinden är billig och ska köras på minuter — blir den en dagslång
designövning har den blivit precis det den varnar för.
