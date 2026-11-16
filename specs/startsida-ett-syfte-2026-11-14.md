# Startsidan: ett syfte, och en rubrik som säger vad Produlog är (2026-11-14)

Calles fråga: göra om startsidan för nya besökare, med minimal text och inga distraktioner, ett
motiverat syfte per sida och sektion, och en presentation som får folk att fatta snabbare vad
Produlog är än "Butiken in. Katalogen ut.". Hur gör Canva, Figma, Miro och 2026 års verktyg?
Dömt på omdömesmodellen. Allt under "Mätt" är läst live samma dag, inget är härlett.

## Domen

1. **Sidan visar inte produkten.** Produlog gör vackra kataloger, och ingen katalog syns förrän i
   tredje sektionen. Innan man scrollar syns en rubrik, ett fält och en chattruta bredvid en tom
   svart yta med texten "bygger din sida…".
2. **Rubriken säger hur, inte vad.** "Butiken in. Katalogen ut." beskriver en mekanism. En okänd
   produkt måste först säga vilken sorts sak den är. 10 av 13 mätta startsidor nämner sin kategori
   som ett substantiv i rubriken eller raden under; de tre som låter bli (Canva, Notion, v0) är
   redan kända.
3. **Sidan har sju syften.** Sju sektioner, 20 klickbara saker och 208 ord före första scrollen.
   Fältet (det enda som leder till ett resultat) tävlar med sex menyval, två "eller"-länkar, fyra
   chattförslag och en kakruta.
4. **Dräkten talar till fel person.** Svart rutnät, terminaltypsnitt och "§ 01 /" säger
   utvecklarverktyg. Köparen är en varumärkesgrundare inom mode och inredning.
5. **Fältet i hjälten är rätt och ska stå kvar.** Det är samma grepp som v0 (frågan är sidan) och
   Flipsnack (ladda upp i hjälten): besökaren gör saken i stället för att läsa om den.

Arbetet är till största delen att flytta och stryka synlighet, plus en ny hjältebild. Det är ett
pass för arbetshästen, inte en ny designvecka. Startsidan är en av de tre dörrarna i
`lagesanalys-traction-2026-11-11.md`, så passet ryms i den domen, men det går inte före utskicken.

## Mätt 2026-11-14 (getprodulog.com, ny besökare, svensk webbläsare)

| Mått | Dator 1440×900 | Mobil 390×844 | Mål |
|---|---|---|---|
| Klickbara saker före scroll | 20 | 11 | högst 5 |
| Ord före scroll | 208 | 127 | högst 40 |
| Sektioner under hjälten | 6 + sidfot | 6 + sidfot | 2 + sidfot |
| Sidans längd i skärmar | 5,0 | 7,6 | högst 2,5 / 3,5 |
| Ord totalt | 892 | 860 | högst 250 |
| Första katalogbilden | sektion 3, cirka 2,4 skärmar ner | cirka 4 skärmar ner | före scroll |
| Menyval i toppen | 6 | 2 | 1 (Logga in) |

Skriptet: Playwright över CDP mot :9003, räknar synliga `a, button, input, textarea, select` och
ord via TreeWalker ovanför `innerHeight`. Kör om det före done.

De 20 på datorn: logga, Prova demon, Så funkar det, Funktioner, Kontakt, Logga in, Kom igång,
fältet, Bygg min katalog, Eller kom igång kostnadsfritt, Eller prova demon, Se priser, fyra
chattförslag, Prova demon (igen), Integritetspolicy, Avböj, Godkänn.

## Så presenterar de andra sig (ordagrant, hämtat 2026-11-14)

| Verktyg | Rubrik | Raden under | Knapp | Mönster |
|---|---|---|---|---|
| Granola | The AI notepad for back-to-back meetings | Notes, actions and memory. Without a meeting bot. | Download for free | sorten + för vilket ögonblick |
| Framer | Framer is the pro website builder with a world-class design agent | Build your website with agents and make it your own on a fully editable design canvas. | Get started for free | "X är" + sorten |
| Cursor | Cursor is your coding agent for building ambitious software. | (ingen) | Download for macOS | "X är" + sorten |
| Linear | The product development system for teams and agents | (ej verifierad) | (ej verifierad) | sorten + för vem |
| Figma | The full-stack creative canvas | Your built-in creative collaborator | Get started | sorten |
| Gamma | Visual storytelling without limits. | Gamma is the visual communication platform for presentations, documents, and more… | Start for free | slogan, sorten i raden under |
| Miro | Human collaboration at the speed of AI | Where your team and AI think, plan, and build together… | (ej verifierad) | slogan, sorten i raden under |
| Canva | What will you design today? | Create anything you can imagine: presentations, social posts, videos, documents, and more. | Start designing | fråga (känd, behöver inte förklara sig) |
| v0 | What do you want to create? | (ingen) | fältet är knappen | fråga + fält (känd) |
| Notion | Where teams and agents Think together. | Capture context, find answers, and automate tasks with AI built for your team. | Get Notion free | slogan (känd) |
| Catalog Machine | Need a professional catalog in a few minutes? | (ingen) | Start creating now | fråga + sorten |
| Flipsnack | Make flipbooks. Engage. Convert. | Flipsnack is where PDFs become revenue… | Start free | sorten + uppladdning i hjälten |

Räknat på 13 (Lovable gick inte att hämta): rubriken är 4 till 11 ord, median 6. Tio nämner
sorten. Fem har exakt en knapp i hjälten. Två har ett fält i hjälten. Sektioner under hjälten:
median 6, v0 har 3. Granola, Framer och Cursor (de som växt fram senast) är de som säger rakast
vad de är; de stora sloganerna tillhör dem som alla redan känner.

Källor:
https://www.granola.ai/
https://www.framer.com/
https://cursor.com/
https://linear.app/
https://www.figma.com/
https://miro.com/
https://www.notion.com/
https://v0.app/
https://www.catalogmachine.com/
https://www.flipsnack.com/
https://web.archive.org/web/20261114075241/https://www.canva.com/
https://web.archive.org/web/20261110014740/https://gamma.app/

## Sidans syfte, i en mening

**Få en varumärkesägare att klistra in sin butiksadress.** Allt som inte hjälper den handlingen
hör till en annan sida.

Varje sektion får finnas bara om den svarar på en fråga som annars stoppar handen:

| Sektion | Frågan den svarar på | Innehåll |
|---|---|---|
| Hjälten | Vad är det här, och vad gör jag? | Rubrik, en rad, fältet, en katalog |
| Exemplen | Vad får jag mer än den första katalogen? | En produktlista, tre saker ur den: katalog, linesheet, custom-linje |
| Avslutet | Vad kostar det, och var börjar jag? | Fältet igen, "Kostnadsfritt under betan" |

## Hierarkin (uppifrån ned)

1. **Toppen:** logga till vänster, "Logga in" till höger. Inget mer.
2. **Hjälten (domen):** rubrik som säger sorten. En rad under. Fältet och EN knapp. En viskning:
   "Se ett exempel" (för den som inte har adressen till hands, till exempel på telefonen).
   Bredvid, på datorn: en riktig katalog på ljust papper, den enda ljusa ytan på sidan, så att
   blicken landar där. På telefonen: rubrik, rad, fält, knapp, och katalogen sticker upp i
   nederkanten.
3. **Exemplen:** en produktlista och tre saker ur den (katalog, linesheet, custom-linje), var och en öppnar läsrummet. Ingen rubrik
   med versaler och paragraftecken; högst en rad text.
4. **Avslutet:** fältet en gång till och en rad om priset.
5. **Sidfoten:** Funktioner, Priser, Kontakt, Integritet, Villkor.

Dräkten: den mörka grunden och den gula accenten är appens identitet och står kvar.
Terminalsignalerna går bort från startsidan (rutnätet, "§ 01 /", "scriptad förhandsvisning",
versalt enkeltypsnitt på knapparna).

## Inget tas bort, allt får en plats (inventering)

| Finns i dag | Frågan | Ny plats |
|---|---|---|
| Kaisa-chatten i hjälten | Kan jag prata med den? | Sidan Funktioner, och demon där hon är på riktigt |
| "Fyra verktyg för en katalog" | Varför inte Excel och InDesign? | Sidan Funktioner, överst |
| "I tre steg" | Hur går det till? | Ryms i hjältens rad (klistra in, välj, skicka); hela texten på Funktioner |
| Mini-editorn "Ändra ett pris" | Går den att ändra i? | Sidan Funktioner; demon är den riktiga |
| Tolv funktioner | Vad ingår? | Sidan Funktioner |
| "Redo att släppa din nästa kollektion?" | Var börjar jag? | Avslutet, med fältet i stället för två knappar |
| Kontaktformuläret | Hur når jag er? | Egen sida, länk i sidfoten |
| Menyvalen Demo, Så funkar det, Funktioner, Kontakt | Var finns mer? | Sidfoten; "Se ett exempel" i hjälten ersätter Prova demon |
| "Kom igång" i menyn och "Eller kom igång kostnadsfritt" | Kan jag skapa konto direkt? | Bakom Logga in (rutan har redan "inget konto? skapa ett") |
| Kakrutan över nederkanten | Får ni mäta? | En liten rad i hörnet som inte täcker fältet på telefonen |
| Varianterna för ägarlänk och delad katalog (`ownerTitle`, `shareTitle`) | Jag kom hit från en katalog | Står kvar oförändrade; de är redan det bästa på sidan |

## Rubriken: produkten, inte dörren (rättad samma dag efter Calles invändning)

**Calle 2026-11-14:** butiksimporten byggdes sent, för att få folk att fatta vad Produlog handlar
om: att hushålla sin produkttabell och med den plus bilder göra säljbara kataloger på nolltid.
"Webbutik-URL var bara en metod, en väg in. Med din nya copy är den bi-funktionen nästan hela
produkten."

**Dom:** han har rätt. Första förslaget ("Gör din webbutik till en produktkatalog.") gjorde dörren
till produkten: det lovar en engångsomvandling, stänger ute den utan webbutik (Goatlanes
custom-däck), och säger emot lägesanalysen ("butiksimporten är dörröppnaren, inte beviset").
Rubriken namnger produkten, fältet namnger sig som en väg in.

**Tredje vändan (Calle 2026-11-16):** "ur hela ditt sortiment" låter som att sortimentet är det
häftiga. Kärnan är skräddarsydda kataloger, utan förkunskaper i designverktyg, på nolltid. Det är
samma sak som lägesanalysens hypotes ("ett säljunderlag gjort för EN mottagare på några minuter")
och den enda smärtstillaren vi mätt (Gustavs däck per klubb). Löftet leder, tabellen är hur.

| Del | Svenska | Engelska |
|---|---|---|
| Rubrik | En produktkatalog för varje kund. | A product catalog for every customer. |
| Raden under | Välj produkterna, så sätter Produlog sidorna i dina färger och typsnitt. Klar att skicka på några minuter, utan designprogram. | Pick the products and Produlog lays out the pages in your colors and fonts. Ready to send in minutes, no design software. |
| Fältets etikett | Prova med din butik: | Try it with your shop: |
| Knapp | Bygg min katalog | Build my catalog |
| Viskning | eller släpp ett kalkylark · se ett exempel | or drop a spreadsheet · see an example |

"För varje kund", inte "skräddarsydd": ordet står på copywriterns lyxordslista, och det konkreta
(en katalog per kund) säger samma sak. Varför skräddarsyddheten leder och inte "utan designprogram":
snabbt och utan förkunskaper lovar Canva också; en katalog per kund ur samma produkter kan bara
ett verktyg som bär produkterna. Tabellen ("allt på ett ställe i stället för i Excel") flyttar
till sektion två som förklaringen. "På några minuter" mäts (tom tabell → delbar katalog) eller
stryks före done. Copywritern skriver tio varianter inom ramen: sorten + för varje kund i
rubriken, hur + tid + utan designprogram i raden under, dörren i fältet.

**Fjärde vändan (Calle 2026-11-16): sekunder, och de enklaste ändringarna.** "Vi ska utgå från att
det gäller sekunder. Man har en standard grossistkatalog men behöver bara byta valuta, då gör man
det på några sekunder via menyn, eller lägga till att storlek ska med. Vi måste utgå från de
enklaste ändringsexemplen."

Dom: det gör "för varje kund" trovärdigt. Löftet är inte att den första katalogen går fort, utan
att NÄSTA gör det. Raden under blir de konkreta ändringarna, och sidan visar dem i stället för
att påstå dem.

| Del | Svenska | Engelska |
|---|---|---|
| Rubrik | En produktkatalog för varje kund. | A product catalog for every customer. |
| Raden under | Byt valuta, lägg till storlekar eller välj andra produkter. Den nya katalogen är klar på några sekunder, utan designprogram. | Switch currency, add sizes or pick other products. The new catalog is ready in seconds, no design software. |

- **Hjältebilden** är en katalog som byter mellan två tre varianter av sig själv (SEK → EUR,
  + storlekar), utan att besökaren behöver klicka. Fältet är fortfarande den enda handlingen.
- **Sektion två** är samma sak klickbar: "Samma produkter. Ny katalog på några sekunder." med tre
  ändringar att trycka på. `LiveMiniDemo` ("Ändra ett pris. Se sidan ritas om.") är redan den
  tanken och flyttar alltså INTE till Funktioner; den byggs om till de tre ändringarna.
- **Löftet prövar produkten först.** Mät i den riktiga editorn, med en färdig grossistkatalog:
  klick och sekunder för (1) byt valuta, (2) lägg till storlek, (3) ta bort eller välj produkter
  för en kund, (4) få en länk att skicka. Mål: högst tre klick och tio sekunder per ändring. En
  ändring som inte klarar det får ett eget kort och står inte på startsidan förrän den gör det.

Ovisst, och inget startsidan ska avgöra: om "kund" ska läsas som återförsäljare (grossist) eller
bredare (säsong, marknad, språk). Rubriken håller för båda.

**Sektionen Exemplen ändras av samma skäl:** samma produkter, tre kataloger för tre kunder (till exempel hela kollektionen, ett urval för en butik, en custom-linje för en klubb), i stället för tre
kataloger från tre varumärken. Frågan den svarar på blir "hur kan det bli en per kund?": en rad
om att produkterna ligger på ett ställe i stället för i Excel.

"Butiken in. Katalogen ut." pensioneras som rubrik. Den kan leva som rad i ett utskick, där
mottagaren redan vet vad Produlog är.

Påståenden som ska mätas eller strykas före done: "på under en minut" (står i `leadOwner` och
`leadShare`), "Shopify, WooCommerce och de flesta butiker" (mätt 12 av 16 den 25 aug).

## Vad som ändrar domen

- En mottagare av ett utskick säger att hon inte förstod vad Produlog var efter startsidan:
  rubriken skrivs om inom samma ram.
- Fler än hälften av besökarna är på telefon och ingen klistrar in en adress där: "Se ett
  exempel" blir telefonens promotade handling och fältet viskar.
- Trafiken är fortfarande 2 till 22 besök i veckan när passet är klart: då var sidan aldrig
  flaskhalsen, och inget mer byggs på den före läsdatumet 2026-12-27.

## Korten

`landing-says-what-it-is` (P1) · `landing-one-purpose-three-sections` (P2) i BACKLOG.md.
Skillreglerna: `ui-proffs/logg.md` och `copywriter/logg.md`, 2026-11-14.

## Beslutat av Calle 2026-11-16

Rubrik "En produktkatalog för varje kund." med raden om valuta, storlekar och sekunder (inte den
alternativa raden). Butiksimporten är fortsatt sidans huvudhandling; fältets etikett är "Prova med
din butik:" (platshållaren `dittvarumärke.se` säger att det är en adress), knappen "Bygg min katalog".

**Justerat 2026-11-16 (Calle):** "klar på några sekunder" lät som att en AI-agent tar fram katalogen.
Det är en bock i eller ur och sidan är redan omritad. Raden under: "Byt valuta, lägg till storlekar
eller välj andra produkter. Bocka i eller ur, så är katalogen klar direkt. Inget designprogram."
Samma dag, Calles vidareutveckling ("Click and choose, your client's catalog is already ready to
share"): "Bocka i, och kundens katalog är klar att dela." / "Tick a box, and your client's catalog is
ready to share." Klar att dela = nästa steg; kundens = knyter till rubriken.
