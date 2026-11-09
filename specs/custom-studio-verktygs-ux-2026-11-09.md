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


## § Lagermodellen (Calle 2026-11-09, eftermiddag, Fable-dom)

**Frågan:** "Jag måste själv kunna välja vilken typ av objekt jag lägger på eller målar ut, så att allt oavsett format hanteras som lager, som kan ligga i varandra. Är ett alternativ att addera bilder fritt i stället för Areas som måste målas ut? Och hur gör jag en enkel color overlay på en PNG/SVG-logga snabbt? Från Bilder borde jag kunna placera ut uppladdade bilder."

**Mätt mot receptet (`compose.js` rad 1–20):** receptet ÄR en lagermodell med en nivå nästling. `zones[]` är former med mask (klick, kontur, pensel, AI), `layers[]` är fyllningar (färg, logga, mönster) som var och en hör till exakt en zon och klipps av dess mask, och `PRODUCT_ZONE` är produktens egen silhuett. Ritordningen är global (`layersInDrawOrder`), produktens färg och mönster först, loggor sist. En logga har x, y, bredd, vridning, böj, täckning, kontrast och `tint`/`tintMode` (Som filen · En färg · Behåll konturen), så "color overlay på en PNG/SVG" finns och färgar bara loggans egna pixlar. Att "+ Färg" på Hela produkten färgade skon beror på att Hela produkten är en zon som alla andra: en färgfyllning på den täcker dess mask, och dess mask är hela skon.

**Vad det motsvarar hos de tre.** Figma: en zon är en **frame** som klipper sina barn; fyllningarna är barnen; lagerpanelen är ett träd (Frame › barn) och inspektorn till höger visar det markerade barnets egenskaper. Photoshop: en zon är en **lagermask / clipping group**, fyllningarna är lagren som klipps av den, "Color Overlay" är en lagerstil ett klick bort på det markerade lagret. Canva: inga masker alls utom **frames** (bilder som fyller en form), elementen placeras fritt och verktygsraden ovanför byter med markeringen. Vår modell är Figmas, exakt. Det som skiljer är inte modellen utan tre saker i presentationen:

1. **Ordet.** Panelen heter Ytor och raderna heter zoner; en logga står som "· logo" på ytans rad. Det läser som "platser att måla", inte som lager. I Figma heter panelen Layers och frame och barn står i samma träd med indrag.
2. **Trädet är en accordion med kroppar.** Varje rad bär sin editor inuti, så trädet och inspektorn är hopblandade och trädet kollapsar när man öppnar något annat. Figma och Photoshop har trädet ALLTID synligt (bara rader) och egenskaperna på ett annat ställe (inspektorn). Det är exakt skiva 2 av `custom-inspector-follows-selection`.
3. **Bilder är en kvittorad, inte ett bibliotek.** I Figma (Assets) och Canva (Uploads) placerar man genom att klicka eller dra ut ur biblioteket. Hos oss kan man bara ladda upp. Det är `custom-images-library`.

Och en fjärde sak, den Calle egentligen frågade om: **färgen på det markerade objektet ska vara ett klick bort där handen är**, inte en rad i en panel. Photoshop: Color Overlay i lagerstilarna. Canva: färgrutan i verktygsraden ovanför det markerade elementet. Hos oss: dubbelklick, sedan en segmenterad rad i panelen. Två steg och en resa med musen.

**Dom.**
- **Modellen står.** Allt är redan lager, nästlat en nivå: produkten › yta › fyllning. Inget nytt objektslag, ingen ny datamodell (skyddsräcke 1). Djupare nästling (yta i yta) tillför inget: masker skär varandra ändå, och Photoshops clipping groups är också en nivå.
- **"Bilder placerade fritt i stället för ytor" finns redan och heter Hela produkten.** En logga på Hela produkten ligger fritt på hela skon, klipps bara av produktens silhuett, och följer med in i en ritad yta om man släpper den där. Ytor behövs bara för det som ska FYLLA en del (en färg på hälfliken, ett mönster på sidan). Att släppa en logga på bakgrunden nekas med avsikt: ett tryck sitter på produkten, inte i luften. Så Calles önskan uppfylls genom att det syns, inte genom att något byggs om.
- **Tre kort gör det synligt, i ordning:**
  1. `custom-layers-tree` (ersätter skiva 2 av `custom-inspector-follows-selection`): panelen Ytor blir **Lager**, ett träd av rader som alltid syns (Hela produkten › dess fyllningar · varje yta › dess fyllningar), med indrag, en färgprick eller miniatyr per rad, och inga kroppar i trädet. Det markerade objektets egenskaper visas i **inspektorn under trädet** (ett ställe, byts med markeringen; inget markerat = Produkten + Gör den riktig + Spara). Formverktygen (Kanten, AI dra kanten, pensel) hör till en markerad ytas inspektor. Brödsmulan från skiva 1 står kvar överst.
  2. `custom-images-library` (lyfts till P1): Bilder är ett bibliotek. Klick på en bild = lägg den på det markerade (yta eller Hela produkten), drag ut på bilden = lägg den där den släpps; raden visar var den används (chips, klick = markera lagret); "+ Lägg till › Logga" med fler än en bild öppnar valet ur Bilder. Hämta fler: uppladdning, URL, kontots bibliotek (kategori logo).
  3. `custom-selected-object-bar` (ny, P1, liten): en flytande rad ovanför det markerade objektet på bilden, som Canva: för en logga **färgrutan** (klick = En färg + palett, lång etikett "Loggans färg") · Behåll konturen · täckning · ⋯; för en yta: Kanten · Dölj. Ett klick från markering till färgad logga, musen lämnar inte bilden. Samma handlingar står kvar i inspektorn (regel 2: inget tas bort).
- **Inte nu:** fria lager utanför produkten; nästling djupare än en nivå; "typ av objekt" som ett val före man ritar (verktyget avgör typen: pensel/kontur/klick = yta, Bilder/⌘V = logga, + Lägg till = fyllning).

**Mått före done:** handtestet "logga in och färgad" = 2 handlingar (⌘V, klick på färgrutan) utan att lämna bilden; trädet visar varje lager som egen rad (inget "· logo" i en sammanfattning); Bilder-raden har minst en handling.


## § Putsen gör loggan till en dekal, och penseln ritar hackigt (Calle 2026-11-09 kl. 14:43, Fable-dom)

**Två fynd med skärmdumpar.** (1) Penseln runt tåhättan ger en hackig, pixlig kant; Calle vill ha en "räta ut linjen" som tillåter skarpa hörn men mjukar stora svängar, och tyckte inte Tryckt · Under söm · Mjuk var självklara för just en tåhätta. (2) "Gör den till en riktig produkt" verkar bara göra om grundbilden lite; loggan på hälen och loggmönstret på tåhättan ser lika platta ut i AI-versionen som i hans egen. Han vill att det han lagt på ska se inkorporerat ut: material, form, skuggning.

**Mätt i koden.** Fynd 2 är inte ett fel utan skyddsräcke v2 ordagrant: i `polishNow` är `isMark` = logga eller loggmönster, och allt sådant klistras tillbaka efter AI:n med `relight(ours, lit, inkA, { min: 0.8, max: 1.2, grain: 0.15 })`: vår geometri, AI:ns ljus inom ±20 %, lite korn. Prompten (`PROMPT_TWO`) säger dessutom till Gemini att varje logga och emblem ska ha "same shape, same colours, same position, same size", så AI:n lämnar dem platta också. Bara generiska mönster (rutor, ränder) får AI:ns geometri via `snapToPalette`. Resultatet är exakt det Calle ser: produkten blir riktig, märket förblir en dekal. Skyddsräcket skyddade pixlarna när det skulle skydda FORMEN och FÄRGERNA.

Fynd 1: en penselyta är bara penseldrag (`applyStrokes`), rasteriserade som cirkelstämplar i fotots upplösning utan utjämning, och konturen på överlägget ritas ur masken växt med `growMask`. Därför syns trappsteg både i den lila konturen och i kanten på det som fylls. Kantvalet ändrar hur fyllningen möter kanten (hård, skugga under söm, mjuk), inte hur hackig masken är.

**Dom 1: skyddsräcke v2 preciseras.** "Loggan är kundens" betyder att dess form, färger, plats och antal är kundens. Ljuset, materialets struktur och små böjningar är produktens, precis som för en färg. Putsen ska därför:
1. **Be AI:n rendera märket som tryck eller brodyr på materialet**: följ ytan, ta dess ljus och struktur, böj med den; behåll form, färger, plats och antal exakt. Prompten slutar säga "same shape" i betydelsen pixlar och säger i stället "samma märke, tryckt på materialet".
2. **Släppa igenom AI:ns version av märket när den håller formen**, mätt: masken av märket i AI-bilden (tröskel mot omgivningen) mot vår, IoU ≥ 0,85 och `logoDrift` under domarens tröskel 38 → ta AI:ns pixlar och snäpp dem till märkets egen palett med `snapToPalette` (samma väg som rutorna). Annars faller den tillbaka till dagens `relight`, men med bredare intervall (min 0,6, max 1,4, grain 0,3) så även fallbacken får materialets korn och skugga.
3. **Mätningen är domaren**: fallet Maja checks + ett nytt fall "Tour cap toe" (loggmönster på tåhättan, lejonet på hälen); AI-märket måste vinna parvis mot dekalen och klara drift < 38. Gästkvoten är slut, så mätningen görs inloggad.
Kort: `custom-polish-mark-as-print` (P1, arbetshäst, edgen driftsätts av Calle).

**Dom 2: penseln ska rita rent, och en knapp rätar ut.**
1. **Masken städas alltid** för penselytor: stäng/öppna med radie 2 px och en pixel utjämning + tröskel före kanten. Trappstegen från cirkelstämplarna försvinner utan att formen ändras. Penseldragen interpoleras tätare (Catmull-Rom mellan punkterna) så stämplarna inte syns vid snabba drag.
2. **"Jämna till kanten"** som handling i raden ovanför en markerad yta och i Formen: mask → kontur (`contour.js`) → hörnbevarande utjämning (Chaikin två varv på segment där riktningsbytet är under 60°, hörn över det står kvar) → ytan blir en kontur med punkter man kan dra. Det är "räta ut, men låt skarpa hörn vara", och den bygger på det som finns (`snapPolyOf` gör sömsnäppningen, detta är den rent geometriska systern).
3. **Kantvalet står kvar** men får sin förklaring där handen är: raden ovanför ytan visar Kanten med tooltip per val (finns: `edgeHints`), och förvalet för en penselyta följer verktyget: ritad med pensel eller kontur = Under söm (en panel), hittad med klick eller AI = Tryckt. Tåhättan är en panel.
Mått: taggighet = konturlängd / längden på den utjämnade konturen, före/efter på Calles tåhätta; mål under 1,05. Kort: `custom-brush-smooth-edge` (P1, arbetshäst).

**Inte nu:** att låta AI:n rita om själva märket (form eller färg); fler kantsorter.


## § Tre frågor om AI:n (Calle 2026-11-09 kl. 15:49, Fable-dom)

**Frågorna, med den rosa skon som underlag.** (1) Om AI:n ska plocka ut delar: kan den först förstå vilken sorts produkt det är, vinkeln, materialet, vilka delar som vore logiska, och först sedan titta på bilden? (2) Förvirring i "Gör den riktig": skillnaden mellan första AI-knappen, Material och "Prova igen" är inte självklar. (3) Skulle putsen bli bättre om AI:n i stället fick tolka skissen och göra en helt ny, icke lagerbaserad bild, så verklighetstrogen som möjligt, lika i form och grundstruktur men med det som lagts på? Går det att styra, eller blir hallucinationsrisken för stor?

**Mätt.** (1) "Hitta delarna" är SAM i webbläsaren: ett rutnät av punkter över produkten, tre masker per punkt, `pickParts` rensar på storlek och överlapp. Den vet inte att det är en sko; den vet var pixlar hänger ihop. Därför ser skärmdumpen ut som den gör: sulan två gånger, tungan, en del av snörningen, och allt heter "Yta N". (2) Sektionen har två AI-knappar med olika ord: "✨ Gör den till en riktig produkt (≈30 s)" = snäpp kanter → läs form → böj → finish, och "Baka in designen i materialet" som blir "Prova igen (ett nytt förslag, ≈15 s)" = bara finishen en gång till. Material står mellan dem som en egen rad. Tre saker som ser ut som tre val, men är ett arbete med två hastigheter och en inställning. (3) Dagens puts är ett redigeringsanrop med hårda ramar (två bilder, behåll allt utom ljus och struktur), och klienten klistrar tillbaka det AI:n ändrade för mycket. En "ny bild av skissen" är samma modell med fria ramar.

**Dom 1: ja, förstå produkten först, men SAM ritar fortfarande kanterna.** Ett steg 0 i "Hitta delarna": en vision-fråga till Gemini (edgen finns, servernyckel, ≈3 s): "Vad är det för produkt, från vilken vinkel, vilka synliga delar som går att färga eller trycka på, var ungefär (ruta i procent av bilden), och vilket material var och en har." Svaret är ord och rutor, aldrig pixlar. Rutornas mittpunkter blir SAM:s punkter i stället för rutnätet, varje yta får sitt NAMN ("Tåhätta", "Sidan", "Hälkappa", "Sula") och sitt kantförval (panel = Under söm, sula och ösor = Tryckt), och delar som inte går att trycka på (snören, ösor, kedjor, dragkedjor) föreslås inte. Rutnätet står kvar som reserv när svaret uteblir eller är tomt (gästkvoten, offline). Vinst mätbar: antal dubbletter (sulan ×2 i dag) och antal "Yta N" efter körningen, båda mot noll. Kort: `custom-parts-understand-product` (P1).

**Dom 2: en knapp med två lägen, materialet en tyst rad.** Knappen är "✨ Gör den till en riktig produkt (≈30 s)" tills en finish finns; sedan heter samma knapp "Gör om med AI (≈15 s)" och kör bara finishen igen (det är vad "Prova igen" gör i dag), och "Gör om allt (≈30 s)" ligger bakom ⋯ tillsammans med "Säg något eget till AI:n". Material blir en rad under knappen i `--fg-3`: "Material: låter AI:n se själv · ändra", där "ändra" öppnar valet; 90 % rör den aldrig (regel 5: standardvalet är rätt och minns). Raden "Du har ändrat designen sedan finishen" försvinner: i stället byter knappen själv tillbaka till "Gör den till en riktig produkt" när designen ändrats, och AI-versionen tonas ned i växeln. Mått: sektionen öppen = en knapp, en rad, ett ⋯. Kort: `custom-make-real-one-button` (P1, liten).

**Dom 3: ja som ett eget, märkt läge, aldrig som produktbilden.** Det Calle beskriver är en img2img-rendering med fria ramar. Den kan bli vackrare än allt vi bygger deterministiskt, och den kan lika gärna byta lejonet mot ett annat djur, flytta sömmen eller ändra skons proportioner; det är inte en bugg i modellen utan vad "fritt" betyder. För en klubbkund i ett däck är ett felritat vapen värre än en platt logga (skyddsräcke v2, Calle 2026-11-08). Därför: (a) den fria renderingen byggs som en tredje flik i växeln, "AI:ns tolkning", med raden "Fri tolkning: kan avvika i detaljer. Produktbilden är Min version." och den sparas aldrig som produktbild eller i receptet utan ett aktivt val; (b) den får samma kontroller som putsen, mätta: `logoDrift`, `markAgreement`, `inventedMarks`, och visar dem som en rad ("Loggan: 92 % lik") så kunden ser vad som gick snett; (c) den går in i domaren som variant "free" mot "print" och "decal" på två fall; vinner den parvis ≥ 4/6 OCH håller märket ≥ 0,85 på båda, lyfts den till ett riktigt alternativ; annars stannar den som inspiration. Styrningen som finns: båda bilderna (original + design) som referens, prompt "same product, same view, same construction, the design made as real print and embroidery", och klientens paste-back för märken som föll. Kort: `custom-polish-free-interpretation` (P2, bakom domaren).

**Inte nu:** att låta den fria tolkningen ersätta putsen; att be Gemini om masker (den ritar inte pixlar bra, SAM gör det); fler flikar än tre.
