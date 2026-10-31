# Granskning 2026-10-31: getprodulog.com mot den gemensamma briefen

Granskad LIVE på omdömesmodellen 2026-10-31, i 1280 px och 390 px (headless Chrome på :9003,
alla skärmdumpar lästa i sin helhet), mot briefen i `~/PA/Documents/Projekt/_GRANSKNING-LANDNINGSSIDA.md`
och skillarna ui-proffs, copywriter, tvatta-text (inkl. logg.md). Källkod: `src/components/auth/LandingPage.jsx`,
`KaisaHero.jsx`, `LiveMiniDemo.jsx`, `PricingPage.jsx`. Jämförd mot Produlog-kortet i
`~/Developer/carlpalmquistdotcom/src/pages/index.astro`. **Ingenting ändrat.** Fixarna körs på arbetshästen efter "kör".

**Exekverat samma dag på arbetshästen (2026-10-31):** Fix 1, 2 och 3 hela, plus D (kontaktformulärets
kvitto ärligt, specifikationstabellen bort) och E (träffytor 40 px+, kortare samtyckesrad, mobilens
"pick one below ↓"). Språkmixen: väg A (panelen låst till engelska). Kortet `landing-primary-cta-never-filled`
klart. Stavningen enhetlig på amerikansk "colors" (sidan säger "catalog"). Verifierat på byggd sida i 1280 och
390 px: 0 tankstreck, 0 krulliga citattecken, ingen horisontell scroll, inget svenskt, en fylld knapp per
sektion. Enhetstester 946/946, e2e 123/123. Kvar: F rättas i carlpalmquistdotcom-repot, väg B (översätt sidan).

Två fynd är redan kort i BACKLOG.md och bekräftades live i dag: `wow-landing-language-split` (P1, todo)
och `landing-primary-cta-never-filled` (P2, todo). De upprepas nedan där de slår, med hänvisning.

## 1. Dom: SLIPA

Skelettet håller: en rubrik som säger vad man får ("Your shop in. Catalog out."), ett fält och EN fylld knapp,
produkten bredvid löftet, ingen horisontell scroll på mobil, inga scrollfällor, inget bakom hover. Men sidan
ljuger på fyra ställen en köpare kontrollerar (påhittade kundlogotyper med en dev-not "replace with real ones"
rullande i prod, ett påhittat versions- och driftsstatusband, rubriken "Not a mockup. The real editor." ovanför
en mockup, "public beta" och "private beta" på samma skärm), och copyn bär 16 tankstreck, en vägg av 12
funktionskort och sex olika namn på samma demo-dörr. Det är en slipning, inte en ombyggnad: strukturen och
hjälten är rätt, orden och sanningen är fel.

## 2. Topp-3 fixar (i ordning)

### Fix 1. Sanningen (30 min, gör först)
Allt som inte tål "visa mig" bort eller rättat:
- **Logotypbandet under hjälten** ("(your logo here) · Atelier Nord · Maja Linen · Studio Argile · Nordbrenn ·
  Soft Goods Co · Halland Press · demo logos · replace with real ones"). Sex påhittade varumärken plus en
  utvecklarnot rullar i prod. Ta bort hela marquee-raden (`Hero`, raden under gridet). Inga riktiga kunder att visa
  än, alltså ingen rad. När Goatlane säger ja: en rad, ett namn.
- **Statusbandet överst** ("produlog v2.4.0 · status all systems operational · render engine v2 · streaming pdf ·
  cloud-synced … 09:44 UTC"). Versionen är påhittad (package.json säger 1.0.0), det finns ingen statussida, och
  klockan visar lokal tid med etiketten UTC (`toLocaleTimeString('en-GB')`, en timme fel i Stockholm). Sidfotens
  "status all-good" samma sak. Ta bort `StatusBar` helt och sidfotens statusrad. Det är det första en läsare ser,
  och det är en kuliss.
- **"public beta" (statusband, hjälte-etikett) mot "Free during private beta"** (hjältens prisrad, §05, login-modalen,
  /pricing). Demon är öppen och signup har ingen grind, så det är en publik beta. Skriv "beta" överallt:
  "Free during beta. No credit card." Gäller också `PricingPage.jsx` rad 17, 99, 102.
- **§03 "Not a mockup. The real editor." + "This is the actual tool, sandboxed."** `LiveMiniDemo.jsx` är en fristående
  React-komponent med tre hårdkodade varumärken som byter var nionde sekund. Den är en mockup, och en bra sådan.
  Före: "Not a mockup. / The real editor." Efter: **"Edit a price. Watch the page redraw."** Brödtext: "A small copy of
  the editor, with sample data. The full editor opens with the demo, no signup."
- **§02 "Four templates: Cards, Editorial, Grid, Table. Each tuned by a designer."** `catalogTemplates.js` har elva mallar
  (Nordic Minimal, Tokyo Precision, Editorial Bold, Luxury Noir, Warm Sand, Aesop Clean, Rayon Pro, Swiss Index,
  Nordic Grid, Monochrome Lookbook, Japanese Margin). Efter: "Eleven templates, from Nordic Minimal to Luxury Noir.
  Apply your fonts and colours and every page updates."
- **"$240/year per seat"** (InDesign-raden i §01). Adobe tar 22,99 USD/mån för ett program, alltså cirka 276 USD/år.
  Efter: "About $20 a month per seat." eller stryk siffran.
- **"elapsed: ~30 seconds / ~10 seconds / Instant"** (§02). Omätta tal. Mät en gång i /demo och skriv det som mättes,
  annars stryk raden; stegen bär sig utan stoppur.

### Fix 2. Hjälten: en dörr, produkten synlig utan klick (1 h)
- **Stryk första brödtextstycket** ("Produlog is the product database, image library, and catalog designer fused
  into one tool, built for brands tired of stitching together Excel, PowerPoint, Keynote, Slides and InDesign
  every season."). Det beskriver mekanismen och om oss. Andra stycket säger vad som händer och räcker: "Paste your shop
  URL and watch a catalog build itself: your products, prices and images, in your fonts, colours and logo. Straight
  from Shopify, WooCommerce or most shops. A spreadsheet works too." Fältet flyttar då upp från y=632 till cirka
  y=520 på 1280×800, med luft under sig i stället för vid veckets kant.
- **Kör första chipet automatiskt vid sidladdning** (scriptat, noll kostnad, ligger redan i `KaisaHero`). I dag är
  stageytan tom ("Kaisa builds it here / pick a prompt on the left →") tills någon klickar. Briefen säger visa
  produkten före att beskriva den. Efter ett klick finns i dag riktiga foton och en färdig sida i panelen (mätt);
  den bilden ska vara där från sekund tre. Chipsen förblir "try another".
- **Ett namn per dörr.** Demon heter i dag "demo" (nav), "or run the live demo", "open full demo →" (panel),
  "open the full demo →" (§03), "open the live demo" (§05), "or run it on your own shop →" (panel-fot) och
  "Try it with your real shop — no account →" (chip-CTA). Sju etiketter, två URL:er. Efter: **"Try the demo"** för /demo
  och **"Try it on your shop"** för /demo/onboarding, överallt. Kontot heter "start free →", "or start free account →",
  "↵ start free account", "Start free", "create your free account →". Efter: **"Start free"** överallt.
- **Efter chip-klick dyker en andra fylld CTA upp** i panelen ("Prova med din riktiga butik — utan konto →") bredvid
  "Build my catalog →". Två primära på samma skärm. Gör panelens CTA till en textlänk (samma stil som
  "or run the live demo").
- **Språkmixen (kort `wow-landing-language-split`, bekräftad live i dag):** med svensk webbläsare är Kaisa-panelen
  helsvensk ("Hej — jag är Kaisa …", "KLISTRA IN DIN BUTIKS-ADRESS", "Klart — jag ser warm · editorial · linen")
  inuti en engelsk sida. Kortet ber om ditt val: A (lås hjälten till en, en rad) eller B (översätt hela sidan).
  Rekommendation: A nu, B som eget kort. Oavsett val: "välj en prompt till vänster →" / "pick a prompt on the
  left →" pekar på mobil mot ingenting, chipsen ligger UNDER stageytan där. Efter: "pick one below ↓" på mobil,
  eller låt autokörningen (ovan) göra raden onödig.
- **`landing-primary-cta-never-filled` (P2) bekräftat:** nav-knappen "START FREE →" renderas ofylld, §05 "open the live
  demo" likaså. Bara hjältens "BUILD MY CATALOG →" är fylld (inline-stil). Det råkar ge exakt en primär knapp, vilket
  är rätt utfall av fel orsak. Fixa klassen enligt kortet OCH bestäm då medvetet att nav-knappen är ghost.

### Fix 3. Tvätta och fäll ihop (1 h)
- **16 tankstreck i renderad text, 31 i `LandingPage.jsx`, 38 i `KaisaHero.jsx`, 4 i `LiveMiniDemo.jsx`, 8 i
  `PricingPage.jsx`** (plus 11 krulliga apostrofer i PricingPage där resten av sajten är rak). Byt mot komma, kolon
  eller punkt. Exempel: "Image columns are first-class — drag a photo in, every layout uses it." → "Drag a photo in
  and every layout uses it." "Say it in plain words — she restyles pages …" → "Say it in plain words. She restyles
  pages, fills the gaps in your data and shows you what she changed." "Hi — I'm Kaisa." → "Hi, I'm Kaisa."
- **§04: 12 funktionskort är en vägg** (coach-grammatik: max tre synliga). Visa "Paste your shop URL",
  "Kaisa, on hand" och "Wholesale linesheets" (den enda mätta smärtstillaren, Goatlane 2026-09-11) och fäll de nio
  andra under "Nine more" (`<details>` med antalet i summaryn). Rubriken "More than a template tool." definierar
  produkten genom vad den inte är; efter: **"What's inside."** (etiketten finns redan som § 04, så rubriken kan också
  strykas helt).
- **Negationsramar och staccato:** "Four tools. One workflow. None of them made for this." → "Four tools for one
  catalog." "Edit the data. The catalog updates. Share a link. Done." → "Edit the data and the catalog updates. Share
  it as a link." "Manual paste. Manual resize. Manual color match. Hours per page." → "Paste, resize and colour-match
  by hand. Hours per page." "Naming chaos. No tagging. No relationship to the spreadsheet." → "Folder names instead
  of tags, and no link to the spreadsheet." "Live preview … Confidence by feedback." → stryk sista fragmentet.
  "Single-source-of-truth: ❌." → "Four copies of the truth."
- **Jargong som inte klarar mamma-testet:** "artifact" ("building your artifact…", "bygger din artefakt…") → "building
  your page…"; "prompt" → "one of these"; "sandboxed" (två gånger) → "nothing saved"; "first-class" → stryk;
  "render preset" → "layout"; "render engine v2 / streaming pdf / cloud-synced" försvinner med statusbandet.

## 3. Fynd per punkt A till F (bara de som slog)

### A. Fem sekunder
- **Rubriken: PASS.** "Your shop in. Catalog out." säger vad man får, konkret, utan adjektiv. Mobil visar rubrik,
  fält och knapp på första skärmen (fältet på y=472, knappen y=530 av 844).
- **För vem: svagt.** "for brands & studios" i 10 px mono caps och "built for: Fashion, home, accessories" i en
  specifikationstabell under knapparna. En som ögnar ser inte för vem. Efter: lägg vertikalen i etikettraden över
  rubriken: "/ beta · for fashion and home brands".
- **En primär handling: PASS på fyllnad, FALL på antal.** 19 interaktiva element ovanför vecket på 1280×800 (nav 7,
  fält + knapp, "or start free account", "or run the live demo", fyra chips, "öppna full demo", samtyckesbanner 3).
  11 på mobil. WOW-grinden mätte 12 → 4 handlingar 2026-09-03; chipsen och de två "or …"-raderna har växt tillbaka till 9
  bara i hjälten. Fix 2 skär det till fält + knapp + "Try the demo" + "Start free" + fyra chips som visuellt är exempel.
- **Första raden på skärmen är en kuliss** (statusbandet). Det första en läsare läser ska vara rubriken. Se Fix 1.
- **Stageytan är tom tills klick** (desktop), och på mobil ligger panelen på skärm 2 och är tom där också. Se Fix 2.

### B. Sanning
- Påhittade kundlogotyper med "demo logos · replace with real ones" i prod. **Allvarligast.** Se Fix 1.
- Påhittad version (v2.4.0), påhittad driftsstatus, klocka med fel etikett. Se Fix 1.
- "public beta" mot "private beta" på samma skärm. Se Fix 1.
- "Not a mockup. The real editor." över en mockup. Se Fix 1.
- "Four templates" när det finns elva. Se Fix 1.
- "$240/year per seat" (InDesign), "~30 seconds", "~10 seconds": siffror utan täckning. Se Fix 1.
- "Each tuned by a designer": mallarna är byggda av Calle och Claude mot referensbilder och evals. Skriv
  "tuned against real catalogs" eller stryk.
- **Håller:** "Shopify, WooCommerce and most shops" (12 av 16 riktiga butiker mätta 2026-08-25), "Multi-language:
  Swedish, English and French" (översättningskolumner finns), "Wholesale linesheets", "Column doctor", "Smart links"
  (delningslänk), "Master elements: page numbers, footers", "the roadmap is shaped by brands using it" (Goatlane,
  Håkan). "scripted preview" står ärligt i panelen.

### C. AI-tecken
- Tankstreck: 16 renderade på förstaladdning, fler efter chip-klick ("Got it — I'm seeing", "Here it is — your
  products", "EN, SV, FR — one source", "try another — same chip"). Källfilerna: 31 + 38 + 4 + 8. Se Fix 3.
- Negationsramar: "Not a mockup. The real editor." (h2), "More than a template tool." (h2), "None of them made for
  this." Se Fix 1 och 3.
- Iscensatta avslut och fragment: "Done.", "Watch.", "Confidence by feedback.", "Multiply that by your whole list.",
  "Then you do it again next season." (den sista är konkret och får stå).
- Tretal för rytmens skull: "Four tools. One workflow. None of them …", "Manual paste. Manual resize. Manual
  color match.", "Naming chaos. No tagging. No relationship …", "Questions, feedback, partnerships." (h2 §06; efter:
  "Say hi." eller "Questions and partnerships.").
- Lyxord: inga av listans ord. "properly" ("Image library, properly") och "nice" ("When you want it nice") är
  kvicka och får stå.
- Typografi: PricingPage blandar krulliga (’) och raka apostrofer. Rakt överallt.

### D. Avskalat men genomarbetat
- Inget är hopfällt på hela sidan; §04 har 12 lika tunga kort. Se Fix 3.
- Sju etiketter för demo-dörren, fem för kontot. Se Fix 2.
- Hjälten har två brödtextstycken + en mono-rad + en fyrradig specifikationstabell före och efter fältet.
  Max en rad under rubriken. Se Fix 2. Specifikationstabellen (replaces / built for / price / demo) upprepar
  det §01 och §05 redan säger; behåll bara "price: Free during beta · see pricing →" som en rad under knappen.
- Visa före beskriv: panelen finns på rätt plats men är tom tills klick. Se Fix 2.
- Sektionsmekanismen (§ 01 … § 06 med samma etikettform) är konsekvent: PASS.
- Kontaktformuläret är en `mailto:` plus en Supabase-insert som sväljs tyst vid fel; "Message sent." visas även om
  inget skickades. Säg konsekvensen: "Opens your mail app with the message filled in." under knappen, och visa
  "sent" bara när inserten lyckats.

### E. Mobil (390 px)
- Horisontell scroll: ingen (scrollWidth 390). PASS.
- Inner scrollers: inga, inget inbäddat som fångar sidscrollen. PASS.
- Hover: bara färgskiften, inget döljs. PASS.
- Tumhöjd: nav "DEMO" 15 px, "START FREE →" 31 px, "see pricing →" 14 px, "öppna full demo →" 15 px, sidfotens fyra
  länkar 15 px. Ge textknapparna 40 px träffyta (padding), inte större text.
- "välj en prompt till vänster →" pekar mot ingenting på mobil (chipsen ligger under). Se Fix 2.
- Samtyckesbannern täcker nedersta 130 px av första skärmen, över "or start free account". En rad räcker:
  "Analytics stay off until you say yes. Privacy policy" + två knappar i samma rad.
- §04 på två kolumner: "Paste your shop URL", "Drag-to-rearrange pages", "Wholesale linesheets" bryts över två
  till tre rader. Löser sig med tre synliga kort (Fix 3).
- Sidan är 7 504 px hög (nio skärmar). Med Fix 1 till 3 försvinner statusband, logotypband, ett stycke, nio kort.

### F. Konsekvens med carlpalmquist.com
Kortet på sajten säger: "Turns product photos and raw data into ready-to-publish catalogs for beauty, fashion, and
consumer goods. The work that used to take a small team a week, sorting images, writing descriptions and formatting
for every sales channel, runs in minutes." Highlights: "AI handles the boring 80% …", "One source, many channels …
a webshop entry, a spec sheet, a wholesale PDF."
- **Vad som går in:** sajten säger foton + rådata, landningssidan säger butiksadress (eller kalkylark). Landningssidan
  har rätt: URL-dörren är hjälten sedan 2026-09-04 och det mätta WOW:et. Sajten är inaktuell.
- **För vem:** sajten säger beauty, fashion, consumer goods; landningssidan säger fashion, home, accessories;
  CLAUDE.md säger beauty/fashion/FMCG. Den enda mätta kunden (Goatlane) är mode/wholesale, demoseedarna är hem
  (linne, lampor, keramik). Landningssidan har rätt. Sajten och CLAUDE.md bör byta till "fashion and home".
- **Vad som kommer ut:** sajten lovar "a webshop entry" och "every sales channel". Produlog skriver inte till en webshop.
  Utflödena är PDF, delningslänk och grossist-linesheet. Sajten övertrasserar.
- **Siffror utan täckning på sajten:** "a small team a week … runs in minutes", "the boring 80%". Rättas i
  carlpalmquistdotcom-repot, inte här.
- Namn och stavning (Produlog, Kaisa, getprodulog.com): stämmer.

## 4. En rad till carlpalmquist.com

"Paste a shop address or a spreadsheet and Produlog builds the catalog: products, prices and images in the brand's
own fonts and colours, out as a PDF, a live link or a wholesale linesheet. Built for fashion and home brands."

## Mätunderlag
Skärmdumpar och mätfil: `/private/tmp/claude-501/-Users-calpa-Developer-Produlog/f76668da-1639-4801-a4d2-24b9bcae6904/scratchpad/shots/`
(d-00 till d-06, m-00 till m-08, d-hero-after-chip, report.json, page-text.txt). Mätt i headless Chrome 156 med
sv-SE som webbläsarspråk, vilket är varför hjälten föll på svenska; en en-US-besökare ser engelsk hjälte.
