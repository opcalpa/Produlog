# Goatlane custom-design: skiss 2026-11-02

Skiss på Calles fråga 2026-11-02: *"låta kunder och/eller personalen själva göra custom designs och
därefter beställningar. Drop a logo, change pattern, color."* Bygger på samtalet med Gustav
2026-09-11 (`anvandarfeedback-gustav-goatlane-2026-09-11.md`) och kortet
`ur-goatlane-custom-proposal-deck` (P1). Siffrorna därifrån: ~75 % av USA-ordrarna är custom,
~100 förslagsdäck på kort varsel efter PGA Show (Orlando, slutet av januari 2027), en designer per
däck i Figma/Illustrator, flaskhalsen är loggan och färgsättningen, MOQ 36 par × 105–120 EUR.

Antagande: "via Renofine" i frågan läses som Produlog (Renofine är renoveringsprojektet). Stämmer
inte det, skrivs §6 om.

## 1. Domen först: det är tre produkter, inte en

| | Vem | Vad hen gör | Vad som kommer ut | När |
|---|---|---|---|---|
| **A. Däcket på en minut** | Fabian/Ellen, säljarna i 10 delstater | Klistrar in klubbens webbadress eller släpper loggan, väljer färg | 4-sidigt förslagsdäck som PDF + delningslänk | Före januari |
| **B. Klubben leker själv** | Klubbens pro-shop-chef | Öppnar säljarens länk, byter färg på panelerna, flyttar loggan mellan tunga/häl, ser live | Samma däck, men hen äger valen; "Skicka till Goatlane" | Efter att A gått i 100 däck |
| **C. Beställningen** | Klubben + säljaren | Storlekskurva på 36 par, leveransadress, godkänn | Orderrad i Goatlanes order-ark (det Google Sheet vi redan mätt) + bekräftelsemejl | Med B |

Gustavs dröm är B. Smärtan i januari är A. **A är B utan knapparna**: samma motor, samma mall,
samma zoner, men bara Goatlanes folk styr. Bygger vi A rätt (variabler i ett dokument, inte
pixlar i en fil) är B en behörighetsfråga och en delningslänk som får skrivrättigheter, inte ett
nytt bygge. C är ett formulär på sista sidan som skriver en rad. Ordningen är A → B → C, och A
ensam räcker för att vinna januari.

## 2. Vad som faktiskt varierar (mätt i två däck)

Variablerna är **tre**, inte fler: klubbens **logga**, klubbens **färg(er)**, klubbens **namn**.
Allt annat (produkterna, vinklarna, texterna, MOQ, prissidan) är Goatlanes och lika i båda däcken.
"Change pattern" i Calles fråga är inte något Gustav bett om; Goatlanes skor har fasta paneler, och
det som byts är panelernas färg. Mönster hålls därför utanför första versionen (§7 öppna frågor).

Zonerna där loggan sitter, från däcken:

| Zon | Yta | Behöver den vara fotorealistisk? |
|---|---|---|
| Innersula | platt, ovanifrån | Nej: platt logga på platt yta |
| Dustbag, silkespapper, skokartong | platt eller svagt böjd | Nej: platt + lätt perspektiv räcker |
| Strumpband | platt | Nej |
| **Tunga** på skon | böjd, i vinkel, med skuggor | **Ja**: det är här klubben avgör "det ser äkta ut" |
| **Häl** på skon | böjd, i vinkel | **Ja** |

Två av sju zoner kräver riktig mockup; fem är kompositering vi redan kan göra med fria bildobjekt
på specialsidor. Det är den viktigaste mätningen att bekräfta med Fabian innan en rad kod skrivs
(kortets fråga 3).

### Mätt 2026-11-06 i Goatlanes eget Trackman-däck (sida 2–3): ribban är PLATT

Tabellen ovan gissade att tunga och häl kräver fotorealism. Däcket Goatlane faktiskt skickar till
klubbarna visar något annat: Tour Design 1 har Trackmans logga som en **platt orange ruta på
sidan av skon, utan läderstruktur, skugga eller perspektiv**; Contour 1 har samma logga som ett
platt upprepat mönster på sidopanelen; närbilden på tungan har loggan platt på lädret. Det enda
som ser "äkta" ut är **panelernas omfärgning** (orange mocka och läder, med fotots ljus bevarat),
alltså lager 2. Slutsats: **lager 1 (platt logga, gärna med multiply så lädrets ljus syns igenom)
+ lager 2 (omfärgade paneler ur masker) ÄR nivån klubbarna redan får och säger ja till.** Lager 3
(displacement, generativ) är inte en förutsättning för januari; det är en förbättring att visa
Fabian senare, om alls. Det sänker bygget till ren canvas/CSS i webbläsaren, 0 kr per däck, och
gör frågan "ser det hyfsat verkligt ut?" besvarbar på en eftermiddag: återskapa Trackman-sidan
ur det vita Tour-fotot + Trackmans logga + hälfliken omfärgad, lägg vår bild bredvid Fabians.
Samma indata, två utfall, Gustav dömer. Det är också det starkaste nästa meddelandet till honom
("jag lät datorn göra Trackman-sidan, så här blev den"), starkare än någon fråga.

## 3. Motorn: ett dokument med variabler, inte en bild per klubb

Grundprincipen är densamma som Produlogs katalogmallar: **mallen är sparad en gång, klubben är
data.** Ett custom-däck är `{ mall: goatlane-custom-v1, klubb: { namn, logga, färger } }`, och
rendern är deterministisk och gratis (skyddsräcke 2: 0 credits per däck). Det ger tre saker som
Figma inte ger: 100 däck tar 100 sekunder, ett fel i mallen rättas på ett ställe för alla, och
varje däck har en länk som går att öppna, mäta och uppdatera.

Tre lager under mallen, i stigande svårighet:

**Lager 1: platta zoner (fem av sju).** Loggan läggs som fritt bildobjekt i en förplacerad ruta per
zon, med perspektivtransform (`matrix3d`) där ytan är vinklad (kartongens lock, dustbagens veck).
Färg på kartong/band/påse är ren CSS-färg på en maskad form. Finns i Produlog i dag: fria objekt på
specialsidor, bildobjekt med rotation och storlek. Saknas: perspektiv och **en zon som ankare**
(loggan "snäpper" in i rutan och skalas till den, i stället för att placeras fritt).

**Lager 2: omfärgning av skon (panelerna).** Skon fotograferas EN gång per modell i neutral färg
(vit eller ljusgrå), med en **maskbild per panel** (overlay, mesh, häl, sula, snören). Omfärgning =
multiplicera panelens pixlar med klubbfärgen och behåll ljus/skugga ur originalet. Det är ett
canvas-filter på ~20 rader, körs i webbläsaren, och ger "Trump fick vitt/navy, Trackman orange" på
en millisekund. Kräver att Goatlane levererar maskerna (Fabian gör dem en gång i Illustrator, ~en
timme per skomodell) eller att vi gör dem med AI-segmentering (§4).

**Lager 3: loggan på tunga och häl (de två fotorealistiska zonerna).** Två vägar, i ordning:
- *3a, deterministisk:* en **displacement map** per zon ur samma neutrala foto (tungans form som
  gråskala), loggan "wrappas" längs kurvan och multipliceras med fotots skuggor. Så gör
  mockup-generatorerna (Placeit, Smartmockups). Resultatet är trovärdigt för broderi/tryck på en
  tunga, kräver en mesh per zon (Fabian igen, eller AI-estimerad djupkarta).
- *3b, generativ:* skicka neutralt foto + logga + mask till en bildmodell med inpainting och be om
  "broderad logga på tungan". Snyggare på svåra vinklar, men icke-deterministiskt (två körningar
  ger två tungor), kostar per bild och kan stava fel i loggan. Används bara om 3a inte räcker för
  Fabians öga, och då som **förhandsvisning**, inte som produktionsunderlag.

Rekommendation: lager 1 + 2 + 3a i första versionen. Allt körs i webbläsaren, 0 kr per däck, och
PDF:en (CF Browser Rendering, finns) blir identisk med skärmen.

## 4. Var AI behövs, och var den inte behövs

Frågan var "vilka externa AI-verktyg". Ärligt svar: **för A behövs nästan ingen.** Flaskhalsen
Gustav beskriver (få in loggan, prova färger) är ett datamodells- och renderingsproblem; det som
gör ont i Figma är att loggan är en pixelfil och färgen ett handgrepp per lager. Där AI gör
skillnad:

| Steg | Behov | Verktyg | Finns i Produlog? |
|---|---|---|---|
| **Hitta loggan** ur klubbens webbadress | Klubben har sällan en fil till hands | Vår egen sajtskörd (`brandLogo`, skipVlm) | **Ja**, mätt mot 12 butiker |
| **Tvätta loggan** (ta bort vit bakgrund, JPEG-kant) | Klubbloggor kommer som JPEG med vit platta | `@imgly/background-removal` i webbläsaren (vi har den, ej headless) eller **remove.bg**/**Clipdrop API** server-side (~0,2 USD/bild) | Delvis |
| **Vektorisera loggan** så den håller på en kartong i tryck | PNG på 300 px räcker inte för produktion, bara för förslag | **Vectorizer.AI** API (~0,1 USD/bild) eller Adobe Illustrator Image Trace hos Fabian | Nej, och behövs bara i C (produktion), inte i A |
| **Färger ur loggan** (klubbens 2–3 färger) | "alla klubbar har en egen färg" | k-means på loggans pixlar, 30 rader, ingen modell. Vår `paletteMapping` mappar sedan till mallens roller | **Ja** (palettlogik), saknar logg-till-palett |
| **Namn på färgen** för däckets text ("Trackman Orange") | Kosmetiskt | `colorNames.js` finns | Ja |
| **Maskera skons paneler** en gång per modell | Fabian gör det i dag för hand | **SAM 2** (Meta, segment-anything) via Replicate eller fal.ai, ~0,01 USD/bild, körs EN gång per skomodell, inte per klubb | Nej, men engångsjobb |
| **Fotorealistisk tunga/häl** (3b, bara om 3a faller) | Snygg broderad logga i vinkel | **Flux Fill / Kontext** (fal.ai) eller **Stability inpaint**; ~0,05 USD/bild, 5–10 s | Nej |
| **Säljarens språk** ("gör ett däck till Pine Valley, navy och guld") | Bekvämlighet för 10 delstaters säljare | Kaisa (Haiku, finns) tolkar till `{ klubb, färger }`, motorn gör resten | **Ja** (routern finns) |
| **Textförslag** per klubb ("Designed for Pine Valley's members") | Däckets sida 1 har en rad | batch-rewrite (finns) | Ja |

Slutsats: **ett externt AI-köp är motiverat i A: logg-tvätt server-side** (så att även säljarens
mobil klarar det), och ett **engångsjobb** med segmentering per skomodell. Allt annat är vår egen
kod eller sådant vi redan betalar för. Generativa mockups är lager 3b och väntar på Fabians dom.

## 5. Flödet för A, skärm för skärm

1. **Dörren:** i Goatlanes varumärke i Produlog finns "Nytt custom-däck". En rad: *"Klistra in
   klubbens webbadress eller släpp loggan här."*
2. **Vi hämtar:** loggan från sajten, tvättar den, plockar 2–3 färger, föreslår klubbnamn ur
   sidtiteln. Allt syns på en rad: logga · tre färgrutor · namn. Varje del går att byta.
3. **Däcket renderas direkt** (fyra sidor, alla zoner, skon omfärgad i färg 1 och färg 2). Det här
   är WOW-ögonblicket: säljaren ser Pine Valleys sko innan hen hunnit sätta sig.
4. **Leka:** klicka en panel på skon → färgväljare låst till klubbens färger + vit/svart/navy.
   Dra loggan mellan tunga och häl. Allt är dokumentdata, ångerbart (Cmd+Z finns).
5. **Ut:** "Skicka till klubben" ger delningslänk (finns) + PDF (finns). Däcket hamnar i en lista:
   *100 däck · 62 öppnade · 9 svarade.* Det är listan Gustav vill se efter mässan.

Tid per däck med alla fem steg: under en minut. I dag: en designereftermiddag.

## 6. B och C: klubben leker, klubben beställer

**B** är A:s steg 4 bakom en delningslänk med skrivrättighet. Klubbens pro-shop-chef får bara
röra det Goatlane tillåter: panelfärger ur en vald palett, loggans zon, inte priser eller text. Det
är samma spärr som Produlogs "Edit lock" fast inverterad: låst som default, öppnat per objekt.
Varje ändring sparas som en egen version så Fabian ser vad klubben valde.

**C** är sista sidan i däcket: storlekskurva (vi har mätt Goatlanes order-ark: 78 rader, storlek
per rad, MOQ 36), leveransadress, "Beställ". Det skriver **en rad i det befintliga order-arket**
(Google Sheets API, enkel) och mejlar Gustav + klubben en bekräftelse med däcket bifogat. Ingen
betalning i första versionen; Goatlane fakturerar som i dag. Produktionsunderlaget (vektorlogga,
Pantone-kod ur klubbfärgen) genereras samtidigt till Fabian: det är här Vectorizer.AI och en
HEX→Pantone-tabell kommer in, och först här.

Varför inte bygga C först (det är "beställningen" Calle frågade om)? För att 100 däck utan C
ändå ger 100 varma leads som Goatlane stänger som i dag, medan C utan A är ett formulär ingen når.

## 7. Öppna frågor till Gustav och Fabian, innan bygge

1. **Mallen.** Be om Figma-/Illustrator-filen för custom-däcket. Den ÄR specen (zoner, typografi,
   sidordning). Utan den gissar vi mått.
2. **Klockan.** Hur lång tid tar ETT däck i dag, från logga i inkorgen till PDF skickad?
3. **Fotorealismen.** Räcker platt logga på tunga/häl med skuggor ur fotot (3a), eller måste det
   se broderat ut (3b)? Fabians öga avgör, inte vårt.
4. **Maskerna.** Kan Fabian leverera neutrala foton + panelmasker för de tre skomodellerna
   (två Contour, en Tour)? Det är en timme per modell och gör att vi slipper AI-segmentering helt.
5. **Mönster.** Finns det alls? Frågan nämnde "pattern"; däcken har inga. Om Goatlane har
   mönstrade sulor/band är det en textur per panel i lager 2, inte svårt, men bygg inte för det
   som inte finns.
6. **Vem trycker på Beställ.** Klubben själv (C) eller alltid säljaren? Avgör om C behöver inloggning
   för klubben eller bara en signerad länk.

## 8. Vad detta betyder för Produlog

- Det är **första gången Produlogs mallmotor möter en variabel som inte är en produktrad:** klubben.
  Det är samma idé som "varumärket är värdeenheten" (`kommersiell-modell`): ett däck per klubb är
  ett varumärke per kund, och Goatlane betalar för 100 av dem. Prissätt inte nu (läsdatumet står),
  men mät: antal däck, öppnade länkar, svar.
- **Skyddsräcke 1 håller:** en ny mall + tre variabler + två nya objekttyper (zon-ankare,
  omfärgningsbar bild). Ingen ny renderare. Zonerna är fria objekt på specialsidor; omfärgningen är
  ett filter på ett bildobjekt, och den filterkontrollen passerar Handarbetsgrinden (en synlig
  kontroll på objektet).
- **Byggordning:** (1) frågorna i §7, (2) lager 1 + logg-tvätt + palett ur logga = ett platt däck på
  en minut (räcker för att visa Gustav), (3) lager 2 med Fabians masker, (4) lager 3a, (5) listan
  över däck, (6) B, (7) C. Steg 2 är ett Opus-jobb på en vecka när mallen finns. Steg 3–4 går inte
  att tidsätta förrän §7 fråga 3 och 4 är svarade.
- Backlog: kortet `ur-goatlane-custom-proposal-deck` behåller P1 och får en pekare hit. Inga
  byggkort förrän Gustav skickat mallen; det är kortets egen regel och Thors.

## 9. Byggt 2026-11-06 (skiva 1): Custom-studion

`/custom` och `/demo/custom`. Motorn (`src/lib/customizer/`) följer §3 men en nivå enklare än planerat: lager 1 och 2 är SAMMA operation (albedo × fotots ljus per zon), så omfärgning, logga och mönster delar en blandfunktion och en zonmask. Zoner är recept (klick + tolerans, eller kontur), inte pixlar. Mätt mot Fabians Trackman-Tour: `Goatlane Assets/custom-studio-2026-11-06/jamforelse-trackman-tour.png`. Lärdom: trollstaven räcker inte på vit sko med ljusgrå mocka (för lika i ljus), därav konturen och kortet `custom-auto-zones`. Ingen generativ AI behövdes för att nå Fabians nivå; finputsen är kort `custom-ai-polish`.

## 10. Domen om AI-knappen (2026-11-06, omdömesmodellen)

Mätt mot Trump-däcket, Trackman-däcket och Calles mapp med riktiga Goatlane-customs
(`Goatlane Assets/custom-studio-2026-11-06/`): **strukturen gör bilden verklig, AI gör den ibland
vackrare.** Det som får ett tryck att se äkta ut är kanten och placeringen (hård kant, under söm,
längs panelen), och det är vår egen rendering, 0 kr. Bildmodellen ritar om just kanterna (mätt:
hela loggor av vår klippta rad), så generering hör hemma sist, som tillval på hjältebilden med
logg- och mönsterzonerna tillbakaklistrade ur vår bild, aldrig i loopen. AI i loopen = perception
(SAM-zoner, djupkarta), gratis och lokal. Inga krediter eller mätare (kommersiell modell §3, §5);
cache per recept-hash. Vinklar = fler foton per modell med samma recept, inte genererade vinklar.
Korten: `custom-edge-treatment`, `custom-polish-paste-back`, `custom-pattern-follow-panel`,
`custom-polish-cache`, `custom-whole-default-by-density`, `custom-recipe-per-angle`; hela domen
står på `custom-strategy-ai-finish-loop`. Det ändrar inte §1–§4: A (däcket på en minut) vinner
januari utan en enda generativ bild.
