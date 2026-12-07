# Vad som håller i en AI-värld, tabellen som eget värde, och order via delningslänken (2026-12-06)

Calles två frågor 6 dec: vilka features levererar riktigt värde till våra tänkta användare i dag, hur blir
tabellen mer än en sämre Google Sheets-kopia, och hur skulle orderhantering kunna ske smidigast via en
delad katalog som en lätt B2B-butik? Dömt på omdömesmodellen. Underlaget är specarna
(`lagesanalys-traction-2026-11-11.md`, `anvandarfeedback-gustav-goatlane-2026-09-11.md`,
`granskning-tabell-bibliotek-2026-11-01.md`) och koden för delningslänken. Inget nytt är mätt i dag, och
Gustavs svar efter 13 nov är inte lästa.

- **Action:** tre tabellhypoteser och ett orderflöde skrivs ner som frågor till samtalen, inte som byggkort.
- **Goal:** Calle kan i nästa samtal ställa tre frågor som avgör om tabellen och ordern ska byggas, och
  slipper bygga på en gissning.
- **Evidence:** sedd: Gustavs orderark (78 rader, "TBD" som artikelnummer, storlekar som inte stämmer med
  linesheeten). Resten är min bedömning.
- **Measure:** två märken som svarar med ett datum och en person som får ont, före läsdatumet 2026-12-27.
- **Plan B:** kommer inga sådana svar byggs inget av detta, och custom-däcket förblir huvudspåret mot
  mässan i januari.

## 1. Domen

En sak vi har i dag ser ut att bära riktigt värde, en öppnar dörrar, resten är vitamin. Tabellen kan bära
eget värde, men inte som ett bättre kalkylark. Ordern hör hemma i den delade katalogen, som en förfrågan
och inte som en butik. Inget av det byggs före samtalen, för att lägesdomen från 11 nov står kvar:
flaskhalsen är utskick och samtal (mätt då: 3 utskick, 0 svar).

## 2. Vad som håller i en AI-värld

AI gör "en snygg katalog ur en CSV" och "ett rutnät man redigerar" billigt för alla. Det som håller är det
en chatt inte har: en sanning om sortimentet som lever kvar, och många underlag ur den, ett per mottagare.

| Vad vi har | Etikett | Skäl |
|---|---|---|
| Custom-däcket per klubb | smärtstillare, obekräftad (n=1) | Gustav gav volym (cirka 100 däck), datum (mässan i januari) och flaskhals (designern) |
| Butiksimporten | dörröppnare | ger ett WOW på en minut, men ingen kommer tillbaka för den |
| Mallar, inspektorn, kapitel, editioner | vitamin | Gustav om editionerna: "tar ingen tid" |

## 3. Tabellen: hemmet för grossistdatat

Shopify kan bara konsumentsidan. Grossistpris, MOQ, storlekskurva och säsong bor i handunderhållna Google
Sheets. Tabellen kan bli deras hem, för att den vet tre saker Sheets inte vet: vad en kolumn är, varifrån
raden kommer och vart den ska. Mer arbete på själva rutnätet (formler, cellmenyer) lönar sig inte, för att
det loppet vinner Sheets.

Tre kandidater, starkast först:

| Action | Goal | Evidence | Measure |
|---|---|---|---|
| Orderarket ur tabellen: storlekskurva per rad, summor, ett ark per köpare | hon slipper hålla ark och butik i synk för hand, och artikelnumren blir rätt | sedd: Gustavs ark. Inte frågat om det gör ont | svaret på fråga 1 nedan |
| Fyll i återförsäljarens mall: kedjans Excel-mall laddas upp och fylls i ur tabellen | arbetet görs en gång, inte per återförsäljare | antagande, omätt | svaret på fråga 2 |
| Köparen fyller i antal på en länk, ordern landar i tabellen | hon får ett skäl att komma tillbaka | antagande | svaret på fråga 3 |

Plan B för gruppen: faller alla tre i samtalen lämnas tabellen som den är, som väg in till katalogen.

## 4. Order via delningslänken: en förfrågan, inte en butik

Halva vägen finns. En delningslänk kan visa grossistpriser och en tom antalskolumn
(`src/lib/shareCatalog.js`, `showOrderColumn`), men den går bara att skriva ut och fylla i för hand. Ingen
orderfångst, ingen export till fabrik.

**Köparen, utan inloggning:**
1. Öppnar sin länk, gjord för just henne: hennes priser, hennes valuta, hennes urval.
2. Skriver antal direkt vid produkten. Finns storlekar visas en rad små rutor, en per storlek.
3. Ser en rad längst ner som följer med: "14 stilar · 312 par · 31 400 EUR".
4. Trycker "Skicka förfrågan", fyller i namn och e-post och får en kopia som PDF.
5. Det ifyllda sparas i hennes webbläsare, så att hon kan fortsätta nästa dag.

**Säljaren:**
1. Får ett mejl och ser ordern i Produlog, per mottagare.
2. Justerar vid behov och bekräftar. Köparen får bekräftelsen.
3. Laddar ner ordern som Excel i sin egen arkform, så att fabriken får samma fil som i dag.

**Varför det kan hålla:**
- Mot JOOR, Faire och Shopify B2B: de kräver konto, onboarding och avgift av köparen. Här är det en länk.
  Min bedömning är att det räcker för små märken, inte mätt.
- Artikelnumren blir rätt av sig själva, för att de kommer ur butiken.
- Custom-däcket får ett slut: klubben ser sin sko och beställer sina 36 par på samma sida. Det knyter
  ordern till den enda mätta smärtstillaren.

**Det som kan gå fel:**
- Fel pris blir ett löfte. Därför "förfrågan" som säljaren bekräftar, aldrig en bindande order.
- Storlekskurvan kräver storlekar som data per produkt. Inte kontrollerat om butiksimporten sparar dem.
- Scope-glidning mot betalning, lager och faktura. Där slutar "lätt".

**Minsta steget, när ett samtal har sagt ja:** antalskolumnen som finns blir ifyllbar i läsrummet, ett
antal per rad, och "Skicka" ger säljaren ett mejl med Excel. Storlekar i steg två. Flödet ritas först som
förslag på Produlog-canvasen, för att det är en ny uppbyggnad av läsrummet.

## 5. Frågorna till samtalen

1. "Hur gör ni orderarket i dag, och vad kostar det när det blir fel?"
2. "Ber era återförsäljare om produktdata i sin egen mall? Hur lång tid tar en sådan?"
3. "Om klubben eller butiken kunde beställa direkt i däcket eller katalogen, vad slipper du då?"

Hypoteserna står som H8 till H10 i `specs/intervjukit-2026-08-28.md` §5. Korten: `ur-table-and-order-questions`
(frågorna, Calles uppgift) och `ur-goatlane-order-form-excel` (orderformen, mätt i september).

## 6. Vad som ändrar domen

- Två märken svarar på fråga 1 eller 3 med ett datum och en person som får ont: orderförfrågan byggs,
  minsta steget först.
- Gustav säger ja på fråga 3: ordern byggs in i custom-däcket före mässan.
- Inget svar före 2026-12-27: inget byggs, och frågan tas upp igen vid läsdatumet.
