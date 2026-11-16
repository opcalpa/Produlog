# Kaisas roll: peka rätt, göra varianten, bygga serien (2026-11-16)

Calles frågor: är Kaisa uppdaterad efter hur katalogsidan ändrats, och kan hon hjälpa till med
custom-produkter? Och tidigare samma dag: Kaisa ska vara en bredare agent, men hjälpa bara när
man ber om det. Dömt på omdömesmodellen. "Mätt" är läst i koden samma dag.

## Mätt 2026-11-16

| Vad | Värde |
|---|---|
| AI-routerns instruktioner (`supabase/functions/agent-route/prompt.js`) | v10, senast ändrad 2026-07-10 |
| Regelroutern, `applyProposals`, `agentContext` | senast ändrade 2026-08-24 |
| Ändringar i katalog- och custom-koden sedan dess | 225 commits |
| Saker hon kan göra | 11 (mall, stil, ändra/lägg till/dölj produkt, kolumnnamn, gruppera, export, visa var, svara, okänt) |
| Stilinställningar hon når | 17 (mallmätningen 28 aug räknade 63) |
| Ställen hon kan peka på | 7, handskrivna i prompten |
| Träffar på custom/studio/skiss i prompt, regler, tips, hjälptexter | 0 |
| Vad hon ser | kolumner, max 60 produktnamn, stilar, mallar. Inte sida, kapitel, kataloger, filter, kunder, skisser |
| Eval-set (`evals/agent-route/golden.json`) | senast ändrat 2026-07-10 |

## Domen

**Kaisa har inte blivit sämre, appen har vuxit ifrån henne, och det kommer att hända igen.**
Hennes kunskap är handskriven på tre ställen (prompten, regelroutern, hjälptexterna) och ingen
grind kräver att den följer med när en yta ändras. Att "träna om" henne en gång löser i dag och
är fel igen om en månad. Felet är strukturellt: det hon vet måste läsas ur samma register som
ytan själv, inte skrivas av.

Hon har tre roller, och de byggs i den här ordningen:

### 1. Peka rätt (först, billigast, gäller alla sidor inklusive studion)
Den som frågar "var ändrar jag textstorleken?" eller "hur delar jag en skiss?" ska få ett svar
som stämmer med skärmen. I dag pekar hon på Mall när svaret är Format, och vet inte att studion
finns.
- Listan över ställen och förmågor flyttar ur prompten till ETT register som både ytan och Kaisa
  läser (`capabilities.js` finns redan för upptäckt, `tourTargets.js` för ankare). Registret
  skickas med frågan, filtrerat på sidan hon står på. Prompten säger bara hur listan används.
- Hon får veta vilken sida användaren är på (tabell, katalog, bilder, varumärke, studio).
- Grinden som hindrar nästa glapp: ett test som faller när ett ankare i registret inte finns i
  sidan, och PLG-grinden får en femte fråga: "vad svarar Kaisa när någon frågar efter det här?".

### 2. Göra varianten (katalogen: de enklaste ändringarna, på sekunder)
Det är samma lista som startsidan lovar (`startsida-ett-syfte-2026-11-14.md`): byt valuta, lägg
till storlekar, välj produkter för en kund, få en länk. Kaisa ska kunna göra exakt de fyra, och
helst i en mening: "gör en EUR-version för Pine Hollow utan kepsarna". Då är löftet på
startsidan, mätningen av klick och sekunder, och Kaisas nya förmågor EN lista i stället för tre.
- Varje ny handling går genom en befintlig publik store-action och kommer som ett förslag med
  Ångra (skyddsräcke 1 och 2, mönstret i `project_agentic_legible_architecture`).
- Inga nya stilnycklar läggs till för sakens skull. De 46 hon inte når är hantverk för handen;
  hon får de som en kund faktiskt ber om i ord.

### 3. Bygga serien (studion: skisser per klubb, först när Gustav bekräftat)
I studion ska hon INTE hjälpa till att rita. Rita är handens jobb och verktygen ligger vid
canvasen (`custom-studio-verktygs-ux-2026-11-09.md`); en chatt som flyttar en yta är långsammare
än musen. Det hon kan göra som ingen hand vill göra är upprepningen: Gustavs cirka 100 däck
efter mässan, där flaskhalsen är logga och klubbfärg.
- En mening: "gör skisser för de här klubbarna" + en lista med namn eller adresser. Hon hämtar
  logga och färger per klubb (det studion redan gör för en klubb i taget), lägger dem på
  produktens standarddesign och ställer upp utkasten som en rad att godkänna, justera eller kasta.
- Beror på `custom-default-design-per-product` (utan standarddesign finns inget att upprepa) och
  på att Gustav säger att studion räcker. Till dess gäller roll 1 i studion: hon pekar och förklarar.

## Vad hon inte ska vara
- Ingen som tipsar oombedd (Calle 2026-11-16): luckor syns i cellen, listan kommer när man frågar.
- Ingen smakdomare som gissar design utan underlag. "Gör den lyxigare" byter mall eller palett
  genom de namngivna strategierna, inte genom fria stiländringar.
- Ingen ersättare för kontroller. Finns en knapp för saken pekar hon på den första gången och gör
  det åt användaren när hon blir ombedd.

## Det som ändrar domen
- Gustav svarar att studion räcker för däcken: roll 3 går före roll 2.
- Mätningen av de fyra enkla ändringarna visar att de redan tar under tio sekunder för hand:
  roll 2 krymper till "en mening för alla fyra", de enskilda handlingarna behövs inte.
- Ingen frågar Kaisa något (mät `agent_events` före bygge av roll 2): då är roll 1 allt som behövs
  tills någon gör det.

## Korten
`kaisa-knowledge-from-registry` (P2, först) · `kaisa-variant-for-a-customer` (P2, efter
startsidans mätning) · `kaisa-custom-batch-per-club` (P3, väntar på Gustav). Mätkortet
`kaisa-knows-the-app-today` stängs av dem.
