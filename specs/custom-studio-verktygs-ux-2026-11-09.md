# Custom-studion som verktyg: Canva, Keynote och Photoshop mätta mot vår yta (2026-11-09)

**Fråga (Calle 2026-11-09):** "gör detta custom till ett bättre mer proffsigt Canva / Apple / Adobe-likt verktyg i hur de hade behandlat det i UI/UX."

**Mätt i prod 2026-11-09 (getprodulog.com/demo/custom, Maja-skon, 1440×900, skript `studio-audit.mjs`):**

| Vad | Mätt |
|---|---|
| Första vyn: synliga reglage i panelen | 10, varav 5 är ⓘ-knappar |
| Första vyn: ord i panelen | 24, fem rubriker i versaler ("PUTSA LJUS OCH MATERIAL MED AI (TILLVAL)" bryts på två rader) |
| Allt öppet + Hela produkten öppen | 36 reglage, 145 ord, ett hjälpstycke på 30 ord (21 %) |
| En yta öppen med Formen | 3 fyllningsknappar + 3 verktyg + AI-knapp + 3 kantval + kryssruta + Ångra/Klar/Ta bort = 14 reglage i ett ytkort |
| Canvasen | 590×738 px av en scen på 1120×750; skon fyller ≈17 % av canvasens pixlar (resten är fotots vita luft) |
| Verktygen (Måla grovt · Rita konturen · Klicka på ytan) | ligger i inspektorn, inne i ytans hopfällda "Formen", inte vid canvasen |
| Primära handlingar | tre: "Ladda ner bilden (PNG)" i toppraden, "Gör den till en riktig produkt" i panelen, "Spara som ny produkt" i Spara |
| Mobil 390 px | panelen tar hela skärmen, bilden är en klippt remsa högst upp (kort `custom-mobile-studio-sticky` finns) |
| Skräp | "Yta 4" utan form och utan fyllning ligger i exempelreceptet |

## Vad de tre gör lika, och vi inte

Canva, Keynote/Pages och Photoshop skiljer sig i allt utom tre saker, och det är de tre som gör att de känns som verktyg och inte som inställningssidor:

1. **Verktygen står vid canvasen, egenskaperna i inspektorn.** Photoshop: verktygsrad till vänster, Properties till höger. Canva: verktygsraden ovanför canvasen byter innehåll med markeringen. Procreate: verktyg i kanten, allt annat i popovers. Hos oss står verbet (måla, rita, klicka) tre nivåer ned i en accordion: Ytor › Hälflik › Formen. Det bryter vår egen regel 8 i Verktygs-UX (2026-11-08): ett verktyg i inspektorn är ett tecken på fel hem.
2. **Inspektorn visar det markerade, inte allt.** Keynote: markera en form, Format-panelen blir formens. Markera inget, panelen blir dokumentets. Canva: samma, i toppraden. Hos oss är panelen en lista över ALLT samtidigt (produkt, bilder, fem ytor, puts, spara) där det markerade är en upplyst rad bland de andra. Det är därför Calle tryckte på fel "Färg": knappen han såg hörde till en annan sak än den han hade markerat (kort `custom-pasted-logo-own-layer`).
3. **Canvasen är hjälten och fyller sin yta.** Canva zoomar till arbetsytan, Figma till markeringen, Keynote till sliden. Hos oss är 83 % av canvasen fotots vita luft; skon är en frimärksbild mitt i. Det är det första kisa-testet säger.

Resten är deras stil, inte deras struktur: rubriker i gemener med liten vikt, inget ⓘ på vilorad, en primär knapp uppe till höger (Share, Play, Export), allt annat sekundärt.

## Dom

Studion har rätt modell under huven (ytan är objektet, objektet bär sina egenskaper, verktygen bygger på varandra, enkelklick markerar) och fel skal: ett inställningsformulär i stället för canvas + verktygsrad + markeringsstyrd inspektor. Det byggs om i tre steg som vart och ett är additivt och mätbart, i ordning efter vinst per timme. Inget tas bort; allt flyttar.

### Steg 1: skalet (billigt, syns direkt)
- **Zooma till produkten** vid start och vid nytt foto: produktmaskens bbox + 8 % marginal. "100 %" betyder fortsatt fotots pixlar. Mål: skon fyller ≥ 60 % av canvasens bredd eller höjd.
- **Rubrikerna**: gemener, en rad, utan ⓘ i vila. ⓘ står i kroppen när sektionen är öppen. "Putsa ljus och material med AI (tillval)" heter "Gör den riktig"; knappen i kroppen är redan hjälten.
- **Hjälpstycket** på 30 ord under AI-knappen flyttar till ⓘ. Regel 16.
- **En "+ Lägg till" per yta** (meny: Färg · Logga · Mönster) i stället för tre knappar; raden före säger var det hamnar: "Lägg till på hela produkten". Tre knappar × varje öppen yta blir en.
- **Tom yta syns som tom**: "Yta 4 · ingen form än, rita den" i stället för en rad som ser ut som de andra.

### Steg 2: verktygsraden vid canvasen
- En rad ovanför canvasen, där statusraden redan står: **Markera (V) · Klicka på ytan (W) · Rita konturen (P) · Måla (B)**, plus "✨ Hitta delarna (≈20 s)". ⌥ suddar med penseln, mellanslag visar originalet (finns som Håll in). Tooltip "Handling (tangent)".
- Ett verktyg i handen med ingen yta öppen **skapar ytan vid första gesten** (Photoshop skapar lagret vid inklistring, Procreate vid första strecket). "+ Ny yta" står kvar i listan för den som vill namnge först.
- "Formen" i ytans kort behåller det som är egenskaper: sammanfattningen (kontur, 20 punkter), **Kanten** (Tryckt · Under söm · Mjuk), "Visa ytan i blått", Ångra/Klar/Ta bort. Verktygsvalet flyttar ut.
- Mått efter: ett öppet ytkort går från 14 till ≤ 8 reglage. Handtestet: rita en yta och ge den färg utan att musen lämnar canvasen mer än en gång.

### Steg 3: inspektorn följer markeringen
- **Inget markerat**: Produkten (foto, material, läs formen) · Ytor som kompakt lista (namn · fyllningar som prickar) · Gör den riktig · Spara. Det är dagens vy, hopdragen.
- **Yta markerad**: panelen blir ytans kort överst (namn, fyllningar, + Lägg till, Kanten), listan under som "andra ytor". Brödsmula högst upp: "Hela produkten › Hälflik".
- **Fyllning markerad** (logga, färg, mönster): fyllningens editor överst, med det folk oftast vill ha först (loggans färg, färgens färg, mönstrets motiv), handtagen på canvasen sköter storlek och vinkel.
- Markeringen syns på båda ställena samtidigt (regeln 2026-11-08), Esc går ett steg upp i brödsmulan.
- Det här steget granskas med skärmdump på omdömesmodellen innan det kallas klart: det är här skäms-testet avgörs.

### Steg 4: en primär handling
- Uppe till höger: **"Lägg i katalogen"** (dagens Spara som ny produkt) som enda fyllda knapp. Ladda ner PNG, Spara receptet, Öppna recept bakom ⋯ bredvid. Sektionen Spara i panelen blir en sammanfattningsrad ("sparad som Tour, Pine Hollow · 2 min sedan").
- "Gör den till en riktig produkt" förblir hjälten i panelen: det är arbetets primära handling, katalogen är resultatets.

### Redan skrivet, hör hit
`custom-mobile-studio-sticky` (bilden sticky, panelen rullar under) · `custom-images-library` (Bilder som riktig lista) · `custom-menu-selects-on-canvas` (byggt 2026-11-09) · `custom-pasted-logo-own-layer` (dömt 2026-11-09, ingår i steg 1 och 3).

## Vad som INTE görs
- Ingen vänsterrail med bibliotek (Canvas Elements): vi har en produkt och en handfull bilder, inte en mediebank. Bilder förblir en sektion (`custom-images-library`).
- Inga flytande paneler eller egen fönsterhantering: inspektorn står fast till höger, verktygsraden fast ovanför canvasen. Två hem, som Keynote.
- Ingen ny datamodell: receptet (zones, layers, logos) rör vi inte. Allt är presentation.

## Tester före "klart" per steg
- Kisa-testet på skärmdumpen: skon dominerar, ett verb står upplyst i verktygsraden.
- Knappbudgeten: första vyn ≤ 8 reglage i panelen, ett öppet ytkort ≤ 8.
- Hjälpandelen: < 15 % av orden med allt öppet.
- Handtestet: rita yta + färg = musen lämnar canvasen högst en gång.
- Kombinationstestet står kvar grönt (`custom-tools-add-up`).
- Hela e2e-sviten (`tests/e2e/custom-studio.spec.js` m.fl.) grön; fästena `data-custom-*` behålls, nya får namn från start.
