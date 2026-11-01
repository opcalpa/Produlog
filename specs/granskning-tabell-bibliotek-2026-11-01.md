# Granskning: tabellsidorna och bildbiblioteket (2026-11-01)

Beställd av Calle: "håller den här delen för produktion i verkligheten, givet vilka vi riktar oss
till, och är den tillräckligt bra i AI-eran? Känns det Apple 2027?" Omdömesmodellen (Fable 5.1)
granskade. Två kodkartor (tabell: 14 filer, bibliotek: 30 filer) plus live-mätning i prod på
getprodulog.com med demovarumärket Maja OCH en riktig butiksimport (goatlane.com, 24 produkter)
i gästläge, i mörkt och ljust läge, 1440 px och 390 px. Allt nedan är mätt, inte härlett.
Inga ändringar gjordes; korten heter `tbl-*` och `lib-*` i BACKLOG.md.

## 0. Domen i fem rader

1. **Med snäll data (demovarumärket, 7 korta kolumner) håller tabellen.** Snabb, Sheets-lik,
   tangentbord, markering, kolumnmeny. Det är en bra grund.
2. **Med riktig data (en butiksimport) faller förstavyn.** En produkt per skärm, eller en
   beskrivningskolumn som trycker ut bild och pris utanför skärmen. Bildkolumnen "Fler bilder"
   visar ett tomt plus trots fem bilder. Det är exakt den vägen riktiga användare kommer in.
3. **Bildbiblioteket är en ö.** Butiksimporten (den dörr nästan alla använder) lämnar biblioteket
   tomt efter omladdning. Det som finns där är byggt för den som laddar upp mappar från disk, med
   tolv roller, mappar först, och webbläsarens egna `prompt()`-rutor.
4. **Två dörrar, två sanningar:** butiksimporten inne i appen (CSV-menyn) går en annan väg än
   startsidans, och skrev i dag över Majas demo i stället för att bli ett eget varumärke. Det jag
   bad Calle testa manuellt i förra svaret faller alltså.
5. **Apple 2027? Nej.** Det ser ut som ett utvecklarverktyg (monospace, versaler, "UNLOCKED",
   "TOOLS", "NOTHING SELECTED"), blandar svenska och engelska på samma rad, och visar noll
   intelligens i själva tabellen. Intelligensen finns (Kaisa: fyll luckor, översätt, extrahera,
   kolumnanalys) men bor bakom en flytande knapp som inte säger vad den kan.

## 1. Vem sidan är till för, och vad hon ska göra där

Vanessa (icke-teknisk grundare) och Ellen hos Goatlane (den som faktiskt gör katalogen) kommer
inte till tabellen för att bygga ett kalkylark. De kommer dit för att **granska och rätta det
agenten läste in**: är namnen rätt, saknas pris, vilken bild blir huvudbild, är beskrivningen
för lång för en katalogsida. Produktens strategi säger det redan ("agent bygger, människa
regisserar", CLAUDE.md) och Calles princip från i dag: varumärket är EN rik tabell som växer,
katalogerna är vyer av den.

Konsekvens för domen: tabellen ska dömas som **granskningsyta för importerad data**, inte som
Sheets-klon. En granskningsyta visar bilden först, klipper text, pekar ut luckor och erbjuder
att laga dem. Ingen av de fyra sakerna finns i dag.

## 2. Tabellsidan, mätt

### 2.1 Första vyn efter en riktig import (P1)
- Normal täthet: beskrivningscellen renderas i sin helhet. Första Goatlane-raden blev ~1000 px
  hög; EN produkt fyller skärmen (skärmbild tagen 14:40). `TableRow.jsx:328` klipper bara när
  kolumnen har satt bredd (`hasWidth ? 'truncate' : ''`); importerade kolumner har ingen.
- Kompakt täthet: samma kolumn blir ~800 px bred, så Pris, Bild och allt till höger hamnar
  utanför skärmen. Användaren ser SKU, namn och en textvägg.
- Kortet `column-text-display-settings` (Calles eget fynd 2026-09-07, P2, todo) beskriver ett
  VAL i kolumnmenyn. Det räcker inte: Calles regel från i dag är "ju mindre justeringar
  användaren behöver göra, desto bättre". Defaulten måste vara rätt utan att hon rör något.
  Domen: klipp långa textkolumner till 2 rader som standard, valet blir "visa allt".
- "Fler bilder" (en kommaseparerad lista med fem adresser) renderas som ett tomt plus.
  `ImageLibraryCell` tar en adress, inte en lista. Hon tror att bilderna saknas.
- Bildkolumnen ligger sjunde i ordningen, efter beskrivningen. En produkttabell utan bild som
  första visuella ankare är en lista, inte en katalogyta.

### 2.2 Två importvägar, två beteenden (P1, regression mot 9299b6d)
- Startsidans/demo-väljarens URL-dörr går via `brandIngest.js:631-660`: eget gästvarumärke,
  nollställning av logga/sidhuvud, ångra som går tillbaka till förra butiken.
- Appens CSV-meny → "Från butik / feed-adress" går via `ImportFromUrlDialog.jsx:100-115`
  (`feedImport.importProductsForReview` + `finishImport`). Den anropar ALDRIG
  `startOwnStoreBrand`. Mätt: efter import låg Goatlanes 24 rader i `produlog-data` (Majas
  basnyckel), registret `pl-guest-brands` var null, väljaren stod kvar på "Maja Linen Studio",
  claimen hade `workspaceId: null`. Majas demo är överskriven tills "Återställ demodata".
- Samma dörr har heller ingen ångra-kopia (`captureIngestSnapshot` anropas inte), så "ångra
  hela inläsningen" finns bara på den ena vägen.

### 2.3 Språk och ton (P2)
Uppmätt på en och samma skärm med UI-språk EN och svensk demo-banner: "DEMOLÄGE", "Sök bland
produkter", "Kolumnalternativ", "Formulärvy" på svenska; "PRODUCTS / 8 ROWS", "UNLOCKED",
"CSV", "TOOLS", "NORMAL/COMPACT", "NOTHING SELECTED", "Click a row or cell to inspect it",
"CATEGORIES", "Analyze columns", "SKU builder", "Import CSV", "Export CSV", "DUPLICATE ROW",
"DELETE ROW" hårdkodade på engelska. Dra-handtaget säger "Dra för att flytta" på svenska i
engelskt UI (`TableRow.jsx:~213`). Kortet `editor-i18n-slice-4` (todo) täcker inspektorn men
inte tabellens verktygsrad.

Mot Calles UI-textregel ("säg vad som händer, inte hur det funkar"): "UNLOCKED" säger inte att
man kan skriva direkt i cellerna, "CSV" är en meny som leder med butiksimport, "TOOLS" döljer
"Analysera kolumner" och "Generera SKU:er", "NORMAL" är en täthet. Ingen av raderna klarar
mamma-testet.

### 2.4 Intelligens som inte syns (P2)
- Tabellen visar ingen hälsa: inte "3 produkter saknar pris", inte "6 beskrivningar är längre än
  katalogsidan rymmer", inte "2 produkter saknar bild". Dubbel-SKU markeras (bra), inget annat.
- Kaisa kan fylla luckor, översätta, extrahera och skriva om (`AssistantWidget.jsx:567-720`),
  men från tabellen finns ingen ingång utom den flytande knappen. "Analysera kolumner" i TOOLS
  är heuristik utan AI (`inferColumnTypes.js:9`), rätt för sitt syfte men namnet lovar mer.
- Batch-gränsen: servern behåller tyst de första 60 raderna (`batch-rewrite/index.ts:224`),
  klienten delar inte upp och säger ingenting. Med 78 rader (Goatlanes orderark) tappas 18 utan
  ett ord.
- Formulärvyn och inspektorn visar samma fält som tabellen i samma ordning, utan bild (Maja) och
  utan katalogförhandsvisning. Två ytor, noll ny information.

### 2.5 Ångra (P2)
Tabellen har ingen ångra-historik. Enda undantaget är ett steg för klistra/fyll/klipp/rensa
(`DataTable.jsx:777`), borta vid nästa handling. Radera rad, radera kolumn, byt typ,
SKU-generatorn, CSV-import, massredigering: inget går att ångra. Katalogen har `undoBus`
(session 2026-08-27 slog ihop två stackar till en); tabellen är inte kopplad.

### 2.6 Tysta datatapp (P2)
`updateHeaderType` (`useTableStore.js:588`) bygger om headern som `{id, name, type}` plus
vald meta och tappar `hidden`, `color`, `groupOf`, `variantOf`, `lang`, `role`, `imageType`.
Kolumnmenyn använder den för valutabyte, decimaler, datumformat och bildroll. Byter hon valuta
på en grupperad, färgad eller dold kolumn försvinner gruppen, färgen och döljningen tyst.

### 2.7 Prestanda (P3, ingen mätning på stor tabell gjord)
Ingen virtualisering; alla rader renderas; `TableRow` är inte memo:ad och får nya closures varje
render, så en markering ritar om alla rader. Inspektorn, formulärvyn och radredigeringen kör
`updateCell` per tangenttryck, och varje store-anrop gör `JSON.stringify` av hela tabellen till
localStorage. Massradering = N persists. Räcker för 24–100 rader. Med Goatlanes fulla 50 och
flera bildkolumner bör det mätas innan någon lovar "stora kataloger".

### 2.8 Tester
Ingen enhetstest för `useTableStore`. Ingen e2e för kopiera/klistra/fyll, kolumnmenyn,
formulärvyn, SKU-generatorn, massradering eller tomvyn. Det som finns täcker tangentbordsscope,
CSV-menyns ordning och kategori-metadata.

## 3. Bildbiblioteket, mätt

### 3.1 Ön (P1)
- Efter butiksimporten inne i appen och en omladdning: biblioteket visar "Templates (example
  folders)" med 0 bilder. Importen speglar adresserna till biblioteket i minnet
  (`mirrorCsvImagesToLibrary`), men i gästläge är `persist()` en no-op
  (`useImageStore.js:162-166`), så allt försvinner vid omladdning. Tabellen fungerar ändå,
  eftersom cellen bär adressen själv. Biblioteket är alltså frånkopplat från den dörr som nästan
  alla kommer in genom. **Mät på egna-varumärkes-vägen också** (startsidans dörr), där
  `guestMode` kanske inte sätts.
- Den tomma mallstrukturen ("Templates (example folders)" med fyra tomma mappar) är det första
  en ny användare ser. Fyra tomma mappar är inte ett bibliotek, det är en filhanterare.

### 3.2 Papperskorgen läcker in i katalogen (P1)
`useImageLookup.collectFromFolder`, `imageResolve.collectFolderImages`, `LibraryPickerModal`,
`ImageReplaceDialog` och `CatalogAssetsPanel` filtrerar inte `deletedAt` (grep: 0 träffar).
En bild hon slängt kan fortfarande bli huvudbild i katalogen, synas i väljaren och räknas som
"täckt" i Täckning. Endast `FolderView` filtrerar.

### 3.3 Uppladdning utan tak (P2)
Fem uppladdningsvägar läser filen rå med `readAsDataURL` utan storleksgräns eller nedskalning
(`FolderView.jsx:446-466`, mappsläpp `:640-652`, `CatalogAssetsPanel.jsx:194-216`,
`ImageLibraryCell.jsx:41-62`, `PageImagePicker` utan `maxSize`). Allt lagras som base64 i EN
JSON som skrivs om i sin helhet vid varje ändring och synkas till en jsonb-rad utan storleksvakt.
Vanessas 200 iPhone-bilder à 3 MB blir ~800 MB JSON per skrivning. Bara `AddImageDialog` skalar
(1200 px). Två `resizeImage`-moduler med olika signaturer finns redan.

### 3.4 Formen (P2)
- Mapp först, bild sen. Roller: tolv stycken i en rullgardin ("Huvudbild, Detalj, Packshot,
  Variant, Vinkel, Miljöbild, Kampanj, Gruppbild, Logotyp, Banner, Övrigt" + egna). Vanessa har
  aldrig bett om en taxonomi; hon vill att rätt bild hamnar på rätt produkt.
- Webbläsarens egna rutor: ny mapp (`prompt`), byt namn (`prompt`), ta bort (`confirm`),
  auto-länkning rapporterar via `alert` på engelska, bakgrundsborttagning felar via `alert`.
  Tio ställen (`ImagesPage.jsx:29`, `FolderView.jsx:398-436, 679-697, 1264`,
  `FolderContextMenu.jsx:47-70`, `ImageContextMenu.jsx:84-96`).
- Hårdkodad engelska i svenskt UI: "Build catalog from folder", "Search Pixabay · mood & bg",
  "Auto-link SKUs", "Linked from a URL", "Expand all / Collapse all", "Sign in to search
  Pixabay".
- Täckningsvyn: "8/8 SKU FULLT TÄCKTA · Roller härledda från ditt bibliotek. Lägg till en
  bildkolumn i produkttabellen för att spåra specifika roller." Det är en utvecklarpanel.
- Trasiga länkade bilder: bibliotekets `<img>` saknar `onError`; en död Shopify-länk blir en
  grå ruta utan förklaring (katalogen har `useImageFailures`, biblioteket inte).
- Klistra in bild från urklipp: finns inte. Tangentbord: inget utöver Esc/Enter.

### 3.5 Intelligensen som finns och den som saknas
- AI-analysen (Sonnet 5, 200/dygn) är bra när hon laddar upp mappar: roll, SKU, kategori,
  beskrivning, med konfidens och ärlig fallback. Men den erbjuds även utloggade (`hasAiKey()`
  kollar bara att Supabase-URL finns, `aiImageAnalyzer.js:229`), som då får filnamnsheuristik
  efter att ha tackat ja till "AI".
- Auto-länkning är ren delsträngsmatch på filnamn; SKU:er på två tecken matchar nästan allt.
- Studio-bakgrund har tre bakgrunder och fyra format implementerade; UI:t skickar alltid
  `white, square`. Kvoten (3 gratis) kontrolleras en gång före en batch, så 50 bilder passerar
  med 3 kvar.
- Omslags-/miljöbildsval är ett filnamnsregex (`coverCandidates.js:47`), ingen bildförståelse.

### 3.6 Tester
Ingen enhetstest för `useImageStore`, `autoLinkImages`, `imageResolve`, `useImageLookup`.
E2E: bara "sidan laddar" plus två tester för bildväljaren och sajtbildsrutan. Uppladdning,
släpp, roller, papperskorg, täckning: otestat.

## 4. Vad "Apple 2027" hade varit här (riktningen, inte ett kort)

Inte mer polish på kalkylarket. En annan sida:
- **Produktraden leder med bilden**, sen namn, pris och en tyst hälsoprick. Text klipps till
  två rader. Allt annat bor i inspektorn, som visar hur produkten ser ut på sin katalogsida.
- **En hälsorad ovanför tabellen** som säger vad som saknas i ord och erbjuder att laga det:
  "3 produkter saknar pris · 6 beskrivningar är för långa för sidan · 2 saknar bild. Låt Kaisa
  föreslå." Ett klick, en diff att godkänna, ångra. Det är intelligensen som redan finns, flyttad
  dit hon tittar.
- **Bilder per produkt, inte mappar.** Biblioteket öppnar med produkterna och deras bilder (det
  Täckning försöker säga, fast som en bildvy), mappar och roller finns kvar som "avancerat".
  En bild hon släpper på en produkt hamnar där. Roller sätts av modellen, visas som en etikett
  hon kan ändra, aldrig som en meny hon måste välja i.
- **Ett språk per skärm, en ton.** Säg vad som händer. Inga versaler i monospace på knappar.
- **Ångra överallt.** Samma stack som katalogen.

Det är inte en omskrivning. Det är tre förstavys-beslut (bild först, klipp, hälsorad), en
koppling (undoBus), och att biblioteket vänds från mapp-först till produkt-först. Resten är
städning.

## 5. Rangordning

| Prio | Kort | Varför just nu |
|---|---|---|
| P1 | `tbl-import-first-view` | Förstavyn efter den dörr alla kommer in genom är oläsbar. Lyfter `column-text-display-settings` till en DEFAULT. |
| P1 | `tbl-in-app-store-import-own-brand` | Appens butiksimport skrev över demot, bryter löftet från 9299b6d. |
| P1 | `lib-store-images-survive-reload` | Biblioteket tomt efter omladdning på gästvägen. |
| P1 | `lib-trash-leaks-into-catalog` | Slängd bild kan bli huvudbild. Dataintegritet. |
| P2 | `tbl-health-strip` | Intelligensen till ytan där hon tittar. PLG-grinden. |
| P2 | `tbl-one-language-say-what-happens` | 20+ hårdkodade engelska rader, "UNLOCKED/TOOLS/CSV". |
| P2 | `tbl-undo-via-undobus` | Noll ångra i tabellen. |
| P2 | `tbl-header-type-change-keeps-meta` | Tyst datatapp vid valutabyte. |
| P2 | `tbl-batch-cut-at-60-is-silent` | 18 av 78 rader tappas utan ord. |
| P2 | `lib-upload-resize-and-cap` | 800 MB JSON är inte en fråga om, utan när. |
| P2 | `lib-no-native-prompts` | Tio `prompt/confirm/alert`. |
| P2 | `lib-product-first` | Mapp-först → produkt-först. Riktningen i §4. |
| P3 | `tbl-perf-memo-and-persist` | Mät först på 50+ rader. |
| P3 | `lib-small-fixes` | hasAiKey-namnet, Haiku-kommentaren, två resizeImage, fem collectAll, död `handleAddSubfolder`, `__all__`-uppladdning som kanske inte landar. |
| P3 | `tbl-tests-store-and-grid` | Ingen enhetstest för tabellens store. |

Ovanför allt: retention-grinden (kommersiell modell §1) är oläst. Korten ovan är de som gör att
den som kommer in genom butiksimporten stannar kvar i tabellen i stället för att stänga fliken.
De kräver inte att grinden är läst; de är förutsättningen för att kunna läsa den.
