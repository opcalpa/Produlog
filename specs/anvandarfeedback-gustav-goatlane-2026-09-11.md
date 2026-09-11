# Användarfeedback: Gustav Schauman, Goatlane, 2026-09-11 (brief till Produlog-agenten)

*Källa: chatt med Calle 12:17–12:25 (Gustav på mobil, "ska kika sen vid dator"), plus fem PDF:er
han skickade samma dag. Vem: grundare av Goatlane (golfsneakers och apparel, handgjort i
Portugal, ambassadörer Henrik Stenson och Henrik Norlander, 30+ elitklubbar som partners från
Cypress Point till Wentworth). Team med namn i katalogen: Gustav (inquiries), Jason (sales USA),
Jamie (sales UK), Ellen (design & marketing), Fabian. Butiken kör Shopify. Detta är det första
samtalet i intervjukitets mening, och det första med RIKTIGA leverabler i handen.*

*Materialet ligger i `~/PA/Documents/Projekt/Produlog/Goatlane Assets/`: tre linesheets 26/27
(USD 43 sidor, GBP 41, SEK 41, Letter-format) och två "Sneaker design proposal" (Trackman,
Trump International Scotland, 4 sidor var). Den Excel som följer linesheeten skickade han inte.*

## Vad han sa (ordagrant där det går)

1. **"Ser bra ut"** (körde /demo via mobil). Direkt efter: **"jag skulle försöka få in något
   stycke där man kan få in mer om branded."** Wow-ögonblicket finns, och nästa andetag är
   "var är vår värld?".
2. **"Vi har vår line sheet, detta för UK, men sen försöker vi sälja 'vår värld' med lite
   lifestyle osv. Vet inte hur man kan få in det, eller så får man lägga in manuellt efter."**
3. **"Vi gör mycket sånt här manuellt. Custom skor, skulle vilja bygga så slutkund direkt kan
   gå in på sida och skicka in sin logo så får dem snabbt hur det kan se ut."** Och: **"I USA
   älskar man custom delen. Så tänk en polo, t-shirt, keps osv med klubblogos, företag."**
4. **"Vi har våra SEK, EUR, GBP, USD. Wholesale (inköp), RRP som recommended. Tror inte detta
   är våra senaste priser men det spelar ingen roll för dig."**
5. **"Det är så vi skapar och sen har vi en Excel som följer med som ÅF/inköp fyller i som
   skickas till fabrik."**
6. Vidarebefordrade en pitch för Emfas (Shopify-app för produktfeeds till Google/Meta) med
   kommentaren att brands ska "kunna växa utan att anställa någon som ska hantera admin i
   Shopify + produktfeeds". Ramen han tänker i: automatisera bort administratören.

## Vad katalogerna säger (mätt, inte läst)

### Linesheeten är EN bok i fyra handunderhållna kopior, och kopiorna har glidit isär

De tre editionerna är samma dokument med priser och storlekssystem utbytta för hand. Diffen
mellan dem är inte bara siffror:

| Mätning | Fynd |
|---|---|
| Omslaget på SEK-editionen (s. 1) | Står **"EURO"**. Fel valuta på omslaget till den svenska prislistan. |
| Contour Orange/Green/Beige i SEK-editionen | **"Wholesale price: 100 EUR · RRP: 2395 SEK"**, två valutor på samma rad. Rester av en fjärde edition (EUR) som han nämner men inte skickade. |
| Sidantal | USD 43, GBP 41, SEK 41. GBP har två sidor "Embossed Monogram" där USD har Suede + Crocs; "Goat Technology" ligger före lifestylesidan i USD och efter i GBP. Editionerna skiljer sig i **innehåll och ordning**, inte bara pris. |
| Storlekssystem | USD leder med US 6–15, GBP med UK 4.5–14, SEK med EU 36–48. En edition är alltså (valuta + storlekssystem + produkturval + säljkontakt), det vill säga en **marknad**, inte en valuta. |
| Handskrivna fel | "RRP: 55 USD USD" (kepsar), "BIEGE" (shorts), "offerting" (Members), "comitting" och "DEISGN" i båda custom-däcken. Fel som en datadriven rendering inte kan göra. |
| Gustavs egen kommentar | "Tror inte detta är våra senaste priser." Han vet inte vilken av fyra PDF:er som bär rätt pris. |

Detta är det ögonblick intervjukitet §6 letade efter: **inte "göra en katalog" utan "hålla fyra
kopior i synk varje säsong"**. Alternativet i dag är en designer (Ellen) som uppdaterar fyra
InDesign-dokument för hand, och resultatet är att fel valuta står på omslaget. Det gör ont, det
är mätt, och det har ett datum: säsongssläppet 26/27.

### Linesheetens atomer sitter på TVÅ nivåer, och Produlog har bara den ena

Varje produktsida (s. 7, 9, 13, 14, 18–20, 22–24, 26–28, 30, 33, 34, 37) följer samma mall:

- **Familjenivå** (en per sida): namn ("Tour Classics"), beskrivning, materialrad ("62% Polyester,
  31% Pima Cotton, 7% Spandex / Made in Peru"), **storlekstabell** (US/EU/KR/UK eller S–XXL),
  **MOQ** ("TOTAL MOQ: 24 · MOQ 8 PER COLOR"), **förpackning** ("Each ordered hat style is sold
  in packs of six"), prisvillkor ("EXW PRICING"), säsongsmärkning ("FW26/SS27", "SS27").
- **Variantnivå** (2–3 kolumner i rutnät): färgnamn, färgprick, material, storleksintervall,
  **Wholesale price fetstilt + RRP litet på samma rad**, och för förpackade varor
  "Sold in 6-pack: 54 USD".

Familjerna är **kollektioner** i hans Shopify (the-contour-collection, tour-classic-collection,
suede...), inte `product_type` (Sneakers). Kapitlet i en linesheet är alltså kollektionen;
produkttypen är innehållsförteckningens nivå. Det svarar på den öppna frågan i
`ur-chapter-order-is-publish-date`: katalogen ska öppna med den kollektion butiken själv lyfter,
inte med nyaste produkten, och vi hämtar redan kollektionerna (`collection-page-from-shop-collection`).

Vad Produlog har i dag: variantnivån via kolumner, kapitlets beskrivning och bild, grossistpris
per delningslänk (`fable-4-linesheet-mode`, ETT prisläge åt gången) och en tom orderkolumn.
Vad som saknas: storlekstabell, MOQ, förpackning och prisvillkor på kapitlet; **båda priserna på
samma rad**; och att kapitlet är kollektionen.

### "Vår värld" är åtta helsidesbilder med bildtext, insprängda mellan kapitlen

Sidorna 6, 21, 25, 29, 31, 32, 35, 36 är lifestylefoton i helsida med en bildtext i hörnet:
kampanj · månad · plats ("CLUBHOUSE ESSENTIALS · JULY '24 · BRO HOF, STOCKHOLM") och nere till
vänster produkterna i bild ("TOUR WHITE CLASSIC · THE JACQUARD GOLF TOWEL"). Det är "shop the
look" i tryckt form. Dessutom: ambassadörssidor med citat (s. 3–4), en sprängskiss av skon
(s. 6 i GBP, en färdig grafik), "Coming Soon"-avdelare (s. 11, 17), partnerlista (s. 39) och
kontaktsida med namngiven säljare per marknad (s. 40).

Produlog skördar i dag 8 miljöbilder från sajten och använder EN på omslaget och EN på
kollektionssidan. De sex andra ligger i bildväljaren utan plats i katalogen. Det Gustav "inte
vet hur man får in" är alltså redan hämtat; det saknas en sidtyp att lägga det på.

### Custom-däcken är en mall med två variabler

Båda "Sneaker design proposal" har identisk struktur: sida 1 = klubbens logga placerad på
innersula, dustbag, silkespapper, skokartong + MOQ (36 par), landed cost, retail-benchmark;
sida 2–3 = två Contour-designer och en Tour-design med loggan på tunga/häl, storlekstabell;
sida 4 = strumpor med förpackning. Variablerna är **klubbens logga och klubbens färg**; allt
annat är Goatlanes. Trackman fick orange, Trump Scotland fick vitt/navy. Ellen gör dessa för
hand i dag, ett per klubb, och partnerlistan har 30+ klubbar.

Gustavs dröm är en självbetjäningssida där slutkunden laddar upp loggan och ser resultatet.
Den Produlog-formade versionen är mindre och närmare: **generera förslags-däcket** ur en logga
och en färg, på en minut i stället för en designereftermiddag. Konfiguratorn för slutkund är en
annan produkt.

## Vad detta betyder för Produlog-agenten, konkret

1. **Första mätta smärtstillaren.** Marknadseditionerna. Pitchen till Gustav är en mening:
   *en källa, fyra editioner (USD/GBP/SEK/EUR), alltid aktuella priser, aldrig "EURO" på det
   svenska omslaget.* Allt annat i det här dokumentet är sekundärt till den.
2. **Bygg inte kundens katalog en gång till, bygg hans arbetsflöde.** Han har redan en vacker
   linesheet. Det Produlog ska ta över är underhållet: säsong × marknad × prisändring. Det
   kräver editioner som dokumentdata, inte som exporterade filer.
3. **Kapitlet är kollektionen.** Familjenivåns fält (storlek, MOQ, förpackning, villkor) bor på
   kapitlet, enligt `specs/kapitel-som-ankare-2026-08.md`. Ingen ny datamodell för varianterna.
4. **"Vår värld" är en sidtyp, inte en funktion.** Lookbook-sidor mellan kapitlen, seedade ur de
   sex bilder vi redan har, med bildtextens tre rader. Låg kostnad, direkt efterfrågat.
5. **Custom och order-Excel: fråga först.** Två user-research-kort, noll byggkort, tills Gustav
   svarat på volym och tid.
6. **Thors frågor, besvarade för första gången på riktigt:** användaren är Ellen (designern),
   köparen är Gustav (grundaren), mottagarna är Jason, Jamie, återförsäljare och klubbar.
   Grundaren är INTE användare, köpare och beslutare i en person här. Hypotestabellen i
   intervjukitet är uppdaterad (n=1).

## Korten (BACKLOG.md)

| Kort | Prio | Slag |
|---|---|---|
| `ur-goatlane-market-editions` | P1 | Smärtstillaren. Mät tid/säsong med Gustav, bygg edition = (valuta, storlekssystem, kontakt, urval) ur en källa. |
| `ur-goatlane-family-page-atoms` | P2 | Kapitel = kollektion. Storlekstabell, MOQ, förpackning, villkor på kapitlet; wholesale + RRP på samma rad. |
| `ur-goatlane-lookbook-interstitials` | P2 | Lookbook-sidor mellan kapitlen med bildtext (kampanj · datum · plats · produkter i bild), ur de skördade bilderna. |
| `ur-goatlane-custom-proposal-deck` | P3 | Bara frågor: hur många däck/månad, vem, hur länge. Byggs inte förrän svaret finns. |
| `ur-goatlane-order-form-excel` | P3 | Be om Excelen. Linesheet-länkens orderkolumn kan vara ersättaren. |

## Öppet, för Calle att besluta (inte agenten)

- **Vilket verktyg gör Ellen linesheeten i?** PDF-metadatan saknar Creator. Frågan avgör H3 och
  hur stort bytet är för henne. Fråga vid nästa kontakt.
- **Är Goatlane Vanessa?** Nej, inte som personan är skriven (ensam grundare). Goatlane är ett
  litet varumärke med säljteam i tre marknader och en designer. Det kan vara en BÄTTRE kund än
  Vanessa: mer smärta (fyra editioner), fler mottagare, en som betalar (Gustav) och en som
  använder dagligen (Ellen). Thors kilfråga får sitt första datapunkt: uppåt, inte nedåt.
- **Emfas:** partner eller brus? Gustav delade den som ett exempel på ramen "slipp anställa
  admin", inte som konkurrent. Notera, gör inget.
- **Nästa steg med Gustav:** visa honom SEK-omslaget som säger "EURO" och Contour-raden med två
  valutor, och fråga: "hur många timmar tog de fyra editionerna, och när nådde senast ett fel
  pris en återförsäljare?" Svaret är hela pitchen.
