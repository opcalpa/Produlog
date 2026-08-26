# Kapitel som ankare, renderare per kapitel — arkitekturbeslutet

**Status:** beslutsunderlag, mätt 2026-08-26. Punkt (a)–(d) under "Öppna beslut" är Calles.
**Bakgrund:** `template-building-blocks-flip` ("Gör kapitlet mer →") och `page-scope-data-pages`
("gör kapitelöppnaren mörk") behöver båda ett stabilt ankare under produktsidorna. Sidan är det
inte (pagineringsfällan i `scope-vocabulary-per-anchor`). Det här dokumentet svarar på vad
kapitlet ÄR, var dess stil bor, och vad motorn måste kunna för att rendera kapitel olika.

## Det som mättes, och det som föll

| Fråga | Svar i koden | Konsekvens |
|---|---|---|
| Finns kapitel i dag? | Ja, som **gruppering**: `groupBy` sorterar raderna på kategorivärdet och skjuter in `_groupHeader`-rader (CatalogPage.jsx:836). | Ett kapitel = en sammanhängande radföljd med samma primära kategorivärde. Utan gruppering finns inga kapitel — bara ett flöde. |
| Överlever grupperingen? | **Nej.** `groupBy` är `useState` i CatalogPage (rad 198): ingen store, ingen moln-synk, ingen delningslänk. Mätt live: 2 kapitelrubriker → omladdning → 0. | PDF:en (`?bare=1` monterar CatalogPage fräsch) kan **aldrig** visa kapitel. Cowork-fyndet "Ingen (platt lista)" är symptomet: `buildCatalogPlan` räknar ut `groupBy` men ingenting applicerar den. Det här är en bugg oavsett kapitelarkitektur. |
| Hur väljs renderaren? | **En gång per dokument** (`pickRenderer(documentStyles)`, DocumentPreview.jsx:194). Tre paginatorhookar anropas alltid (rules of hooks), en hidden mätrendering av ALLA rader, `pages` = den valda hookens utdata, `allPages` expanderar EN `__data_pages__`-post. | Kapitel med egen layout kräver renderare + mätning per kapitel. Det är en motorändring, inte en patch. |
| Hur mäts sidbrytning? | `useCardPagination`/`useGridPagination`: hidden grid, `offsetTop`-vandring, bryt före den visuella rad som inte får plats, keep-with-next på `_groupHeader`. Ren logik på rad 87–131 — men inbäddad i hooken. | Vandringen kan lyftas ut som ren funktion och köras per kapitel utan att ändra ett enda mått. |
| Vad är nyckeln för per-kategori-data i dag? | **Kategorivärdet (basspråk).** `categoryImages`/`categoryDescriptions` nycklas så, `renameCategoryValue` kaskaderar (useTableStore.js:708), grupprubrikerna slår upp på basvärdet även när katalogen visar en översättning. | Kapitelstil nycklas på samma sätt. Ingen ny identitet, ingen ny kaskad. |
| Läcker en värde-nycklad stil in i sparade mallar? | **Nej.** `SaveAsTemplateModal` kopierar en explicit allow-lista av nycklar (rad 21–25). | `documentStyles.chapterStyles` är säkert där — och får då Ångra, moln-synk, delningslänk och bare-rendering gratis. Fable-rekommendationen från 24/8 (documentStyles, nycklad på värde) står. |

## Beslutet i fem punkter

### 1. Gruppering blir dokumentdata (förutsättning, och en bugg i dag)
`useCatalogPageStore.grouping = { primaryRole, secondaryRole, showPrimaryImage, showSecondaryImage }`
— nycklad på kolumnens **roll** (`category-1`/`category-2`), inte index (index flyttar när
kolumner dras om; roll är den moderna sanningen, se `categoryColumns.js`). Persisteras, synkas,
bärs i delningslänken, läses av bare. `LayoutPanel` skriver hit i stället för till lokal state;
`buildCatalogPlan` applicerar sin `groupBy` (då blir "Ingen (platt lista)" ärligt: planen gör
det den lovar). **Additivt:** `grouping === undefined` = av, exakt som i dag, så ingen befintlig
katalog får rubriker den inte bett om. Nya byggen via dirigenten får gruppering PÅ när
rollkolumner finns (öppet beslut a).

### 2. Ett kapitel = primärkategorins värde; stilen bor i `documentStyles.chapterStyles[värde]`
Nyckel = basspråkets kategorivärde (som `categoryImages`), kaskad via `renameCategoryValue`.
Underkategorier ärver i v1. Samlingar (`renameCollectionValue` finns) som andra ankare senare —
samma form, annan nyckelrymd. Innehållet i en kapitelstil är **avgränsat till två klasser av
nycklar**:
- **formnycklar:** `layout`, `cardsPerRow`, `rowGap`, `columnGap`, `sectionSpacing`,
  `productImageRatio`, `cardDensity`, `categoryHeaderStyle`, `imageStyle`, `imageShadow`;
- **sidmöbler:** `catalogBgColor`, `cellColor`-motsvarigheten för text, `pageMargin`,
  `lifestyle*` (miljöbild-zonen — se punkt 4).
**Aldrig:** typsnitt, accent, palett. De är identitet och bor på dokumentet (flip-kortets regel).

### 3. Renderare per kapitel — så här, och bara så här
1. `chapters = splitByGroupHeaders(decoratedRows)` — ett kapitel per `_groupHeader`-run; utan
   gruppering ett enda kapitel = dagens väg oförändrad (**nollregression**).
2. Per kapitel: `effective = { ...documentStyles, ...chapterStyles[key] }` → `pickRenderer(effective)`.
3. **Brytregeln:** ett kapitel vars effektiva form skiljer sig från föregående kapitels
   **börjar på ny sida.** Två renderare kan inte dela en sida, och två `cardsPerRow` kan inte
   dela ett CSS-grid. Kapitel med identisk form flyter ihop som i dag. (Öppet beslut b.)
4. Mätning: EN hook `useChapterPagination(chapters)` med en ref-karta; N hidden mätcontainrar
   (en per kapitel, rätt renderare, rätt `contentWidthPx`), och den befintliga
   `offsetTop`-vandringen lyft ur `useCardPagination` till en **ren, testad funktion**
   `chunkByVisualRows(items, contentHeight)` som cards och grid delar (i dag är den duplicerad).
   Sidorna konkateneras med `chapter`-tagg; `allPages` expanderar som förut.
5. Kostnad: varje rad mäts fortfarande **exakt en gång** (i sitt kapitels container) → mättiden
   är ± densamma; sidantalet ökar med högst en per kapitelgräns med formbyte. Grind: 5 kapitel
   × olika layout ska paginera inom ± 20 % av i dag, mätt, annars är skärningen fel.
6. **Utanför v1:** tabell- och editorial-kapitel behåller dokumentets layout (tabellen har egen
   paginator med kolumnlogik — eget kort om behovet mäts). Specialsidor MELLAN kapitel
   (kapitelöppnare som egen sida) blir möjliga när `pageOrder` får en post per kapitel — inte v1.

### 4. Bonus som faller ut: miljöbild-zonen per kapitel
`lifestyleBand.js` kräver **konstant fotavtryck på alla datasidor** för att pagineringen ska hålla.
Med brytregeln i punkt 3 börjar ett kapitel med egen `lifestyle*` på ny sida och håller sitt
fotavtryck kapitlet ut — då gäller invarianten per kapitel i stället för per dokument, och
Calles "en sådan funktion måste kunna aktiveras på en unik produktsida" (25/8) får ett ärligt
svar: per **kapitel**, inte per sida. Det löser `page-scope-data-pages` utan att röra sidankaret.

### 5. Det som INTE ändras
`categoryPageMap`/TOC (vandrar `allPages`), overrides (nycklade på rad-id), sidnummer,
`?bare=1` (samma komponent, samma store → PDF = editor), delningslänk (documentStyles + store),
Ångra (documentStyles ligger på snapshot-spåret). Allt detta är skälet att lägga kapitelstilen i
documentStyles och grupperingen i sidstoren — inte i en ny skiva.

## Ordning och storlek
0. `grouping-is-document-data` — bugg + förutsättning. Liten (store-fält, LayoutPanel skriver,
   bare läser, planen applicerar). **Mät:** PDF:ens kapitelrubriker = editorns.
1. Kapitelmodellen + `chunkByVisualRows` som ren funktion med tester (nollregression: en
   katalog utan `chapterStyles` ger byte-identiska `pages`).
2. Mätning per kapitel + brytregeln. Design-lint-fixture med två kapitel i olika layout.
3. `chapterStyles`-UI = flip-chipsen + Kaisa ("gör Sovrum mer lookbook"). Det är
   `template-building-blocks-flip`.
Uppskattning: 0 = ½ dag · 1–2 = 2–3 dagar · 3 = 1 dag. Steg 0 är värt att göra även om resten
aldrig byggs.

## Besluten — ✅ ALLA FYRA JA (Calle 2026-08-26)
- **(a) Gruppering PÅ som default för nya byggen när rollkolumner finns.** Befintliga kataloger
  orörda (`grouping === undefined` = av). Levererat i `applyCatalogPlan`.
- **(b) Brytregeln gäller:** ett kapitel med egen form börjar alltid på ny sida. Det är vad
  tryckta kataloger gör, och det enda som håller pagineringen ärlig.
- **(c) v1 utan tabell-/editorial-kapitel.** Mät behovet först.
- **(d) Underkategorier ärver primärkapitlets form i v1.**
