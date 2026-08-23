# Template DNA — grind 2 i template-fabriken

Gör *"skiljer sig tillräckligt från de befintliga"* till en **siffra** i stället för en känsla.

En mall är 55 varierande style-fält, men en Art Director tänker i ett tiotal
dimensioner. DNA:t är den översättningen: 55 fält → **11 kategoriska axlar**
(papper, typsnittspar, hierarki, displayskala, layout, täthet, bildform,
bildbehandling, accentbruk, omslagsarketyp, namnbehandling).

## Kommandon

```bash
npm run template:dna                 # baseline: DNA, distinkthetsmatris, vita fläckar
npm run template:dna -- --verbose    # + varje malls fulla axelprofil
npm run template:dna -- --write      # skriv om dna.json (baseline-artefakten)
npm run template:dna -- --check luxury-noir            # grinda en BEFINTLIG mall
npm run template:gate evals/template-dna/candidates/swiss-index.json   # grinda en KANDIDAT
```

Grinden returnerar exit 1 när en kandidat inte håller — den är byggd för att
kunna kedjas in i ett bygg-/CI-steg när fabriken börjar producera på riktigt.

## De tre kraven en kandidat måste klara

1. **Axel-avstånd ≥ 3** mot *varenda* befintlig mall. En omfärgning skiljer sig
   på 1 axel och fälls. Felmeddelandet listar vilka axlar som delas, så man vet
   vad som måste ändras.
2. **Minst ett eget uttryck** — antingen ett strukturellt drag ingen annan mall
   bär (registreringsram, numrerad överrad, duotone…) eller ett axelvärde den är
   ensam om ("den enda med kallt papper", "den enda genomgående grotesken").
3. **Renderbart** — inga värden motorn saknar. Renderarna faller *tyst* tillbaka
   på default för okända värden, så en kandidat kan se distinkt ut på papperet
   och rendera som något helt annat.

   Två allvarlighetsgrader, för att grinden ska vara ärlig:
   - **Fäller**: okänd `coverLayout` / `productImageRatio` / `layout` /
     `coverAccent`, samt en roll-familj (`nameFontFamily`, `priceFontFamily`,
     `descFontFamily`) som skiljer sig från både `fontFamily` och `headingFont`
     — den begärs aldrig, eftersom `CatalogPage.fontsInUse` bara samlar de två.
   - **Varnar**: familj utanför `FONT_LIST`. Den *laddas* (useGoogleFonts bygger
     css2-URL:en av vilken Google-familj som helst — verifierat i nätverksloggen
     2026-08-23), men går inte att välja i FontPicker, så användaren kan inte
     byta tillbaka. Tre shippade mallar har detta i dag: Tokyo Precision
     (IBM Plex Serif), Luxury Noir (Cormorant, Jost).

## Arbetsordningen (fabrikens regel c: DNA-kortet före koden)

1. Välj en **verklig AD-referens** (de 19 referensbilderna / 7 arketyperna är
   råvaran) — aldrig interpolerade defaults.
2. Skriv ett DNA-kort i `candidates/` med `_reference`, `_whyThisOne`,
   `_signature` och `_buildCost` ifyllda. `styles` har samma form som en post i
   `CATALOG_TEMPLATES`, så en godkänd kandidat kan klistras rakt in.
3. Grinda den. Röd → justera kortet, inte grinden.
4. Grön → visa för Calle (**grind 4: smaken delegeras aldrig**). Först efter ok
   skrivs mallen in i `src/data/catalogTemplates.js`.
5. Efter inskrivning: lägg till en fixture i `evals/design-fixtures.json` och kör
   `npm run eval:design-lint` — då gäller polish- och selekterbarhets-grinden
   (grind 1) för den nya mallen också.

## Vita fläckar — var nästa mall är värd att bygga

Baseline-läget listar värden i varje axels domän som **ingen** mall använder.
Det är fabrikens riktningsgivare: en kandidat som fyller flera vita fläckar är
per konstruktion distinkt, och täcker en smak biblioteket i dag inte kan möta.

Vid baseline 2026-08-23 var den tydligaste fläcken att **hela biblioteket lutar
varmt**: ingen kall accent, inget kallt papper, ingen genomgående grotesk och
ingen tät sida. `candidates/swiss-index.json` är svaret på just den luckan
(förslag, inte inskrivet).

## Filer

| Fil | Roll |
|---|---|
| `schema.mjs` | Axeldefinitioner, typsnittsklassning, signatur- och renderbarhetslogik. Rent, I/O-fritt, importerbart. |
| `run.mjs` | CLI: baseline, grind, `--write`. |
| `dna.json` | Baseline-artefakt (genererad). Kör `--write` när mall-datan ändrats — baseline-läget varnar när den är inaktuell. |
| `candidates/` | DNA-kort för föreslagna mallar som ännu inte finns i koden. |
