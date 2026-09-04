# Oberoende plattformstest 2026-09-04 — vad en butiks-URL faktiskt ger oss

**Calles krav (2026-09-04):** *"allt vi gör för goatlane vill jag ju helst ska funka på en klar
majoritet av andra brands därute, som kanske inte heller kör shopify… gedigna oberoende
plattformstest, så att vi hittar rätt i så när 10 fall av 10 — och där vi faller, döljer det så
gott det går och visar upp snyggt det som går."*

Den här filen är mätningen, inte en plan. Harnessen som producerar den:
`tools/harvest-probe.py` (ren `fetch` + parse, ingen browser, ingen modell, noll kostnad).
Rådata: `specs/plattformstest-2026-09-04-rådata.json`.

    python3 tools/harvest-probe.py goatlane.com teklafabrics.com …

## 1. Matrisen — 12 butiker, 5 plattformar, 9 svarade

| butik | prod | källa | bilder | miljö | logga | about | text | ab-bild | soc | adr | mejl |
|---|---|---|---|---|---|---|---|---|---|---|---|
| goatlane.com | 76 | shopify-json | 423 | 28 | jsonld | ✅ | 1443 | 2 | 4 | – | ✅ |
| teklafabrics.com | 0 | – | 0 | 0 | favicon | ✅ | 839 | 4 | 4 | ✅ | ✅ |
| stutterheim.com | 0 | – | 0 | 0 | favicon | ✅ | 0 | 1 | 5 | – | ✅ |
| sandqvist.com | 0 | – | 0 | 0 | favicon | ✅ | 894 | 1 | 4 | – | – |
| asket.com | 0 | – | 0 | 0 | favicon | ✅ | 698 | 0 | 2 | ✅ | ✅ |
| houdinisportswear.com | 250 | shopify-json | 3260 | 4 | jsonld | ✅ | 764 | 5 | 4 | – | – |
| rains.com | 225 | shopify-json | 3607 | 142 | jsonld | ✅ | 889 | 5 | 5 | ✅ | ✅ |
| eytys.com | 54 | shopify-json | 392 | 24 | jsonld | ✅ | 630 | 1 | 0 | ✅ | – |
| arkivet.com | 0 | – | 0 | 0 | favicon | nej | 0 | 0 | 3 | ✅ | – |
| nudiejeans.com | — | **HTTPError** (bot-block) |
| ourlegacy.com | — | **HTTPError** (bot-block) |
| holzweiler.com | — | **timeout** |

**Träffkvot av de 9 som svarade:**

| komponent | träff | kommentar |
|---|---|---|
| logga | **9/9** | men bara **4/9** är en RIKTIG logga (JSON-LD); 5 är favicon-fallback |
| sociala medier | **8/9** | ≥2 kanaler; instagram träffar i stort sett alltid |
| om-sidan hittad | **8/9** | bara arkivet.com saknar länk i navigationen |
| om-texten läst | **7/9** | ≥200 tecken |
| bild på om-sidan | **7/9** | 1–5 kandidater |
| adress | **5/9** | JSON-LD `PostalAddress` eller sidfotsregex |
| kontakt-mejl | **5/9** | `mailto:` + rankning (hello@/order@/info@ först) |
| produkter | **4/9** | ⚠️ se §2 — siffran är INTE produktens förmåga |

## 2. Tre saker matrisen INTE säger — läs dem innan någon drar en slutsats

**a) Produktsiffran 4/9 mäter harnessen, inte Produlog.** Harnessen kan en enda produktväg
(Shopify `/products.json`). Den riktiga importen (`supabase/functions/ingest-store`) har flera —
JSON-LD på produktsidor, feeds, sitemap. En rättvis siffra kräver att matrisen körs mot VÅRA
endpoints, inte mot en förenklad kopia. **Det är nästa mätning, och den ska göras innan något
byggs på produktsidan.**

**b) "Logga 9/9" är en glädjesiffra.** Fem av nio är `<link rel=icon>` — en 32×32 favicon, inte en
logotyp som håller på ett omslag. Vår riktiga väg (`/api/capture-site`, browser-renderad) hittar
ordmärket: goatlane ger 136 638 tecken med `logoFrom: 'named'`. Matrisen visar alltså vad den
BILLIGA vägen klarar; den dyra vägen är fortfarande den som ska köras för loggan.

**c) Tre butiker svarade inte alls** — två bot-block (403) och en timeout, alla på ren `fetch` med
en vanlig UA. Det är 25 % av urvalet. Browser-rendering kommer förbi det, vilket är ett argument
för att låta den vägen vara kvar som fallback, inte ersättas.

## 3. Två premisser som föll under mätningen (båda värda att minnas)

1. **En Shopify-regel räcker inte.** Första textextraktionen läste `div.rte` (Shopify-standard) och
   gav 1/5. Tekla kör Next.js/RSC, Sandqvist Crystallize, Stutterheim WordPress. Regeln som
   fungerar är plattformsoberoende: all text mellan taggar ≥120 tecken och ≥15 ord, efter att
   `script/style/nav/header/footer/form` strippats, med brus- och kodfilter.
2. **En naiv `<p>`-skörd tar FEL text.** På goatlane gav den fraktvillkor och åldersgränser ur en
   dold sidfotslåda, med rubrikerna "Shipping" och "Taxes & Duties". Goatlanes riktiga text ligger
   dessutom i `<h5>`/`<h6>` — inte ett enda `<p>`. Brusfiltret är inte finputsning; det är det som
   skiljer en varumärkesberättelse från ett köpvillkor.

## 4. Kända hål att stänga i nästa runda

* **Stutterheim föll från 1240 → 0 tecken** när länkvalet ändrades till "föredra grundaste
  träff" (fixen för Asket). Två sajter drar åt olika håll: Asket vill ha `/about` framför
  `/about/undersida`, Stutterheim har sin berättelse PÅ en undersida. Regeln måste välja på
  innehåll (mest brödtext vinner), inte på sökvägens djup — mät båda kandidaterna, ta den bästa.
* **Bot-blocken** (nudiejeans, ourlegacy): prova `Accept`/`Referer`-huvuden innan browser-vägen.
* **Person i bilden** går inte att avgöra ur HTML. Filnamnsheuristik (`team`, `founder`, `story`,
  `portrait`) som gratis förfilter; VLM först om någon ber om det.

## 5. Calles regel för hela ytan

> *"där vi faller, döljer det så gott det går och visar upp snyggt det som går"*

Översatt till kod: varje komponent är **oberoende** och tomt är ett giltigt svar. Ingen
platshållare, ingen avstängd knapp, ingen tom sida — sidan tänds bara när den har innehåll
(`page_brand` bara med text, kontaktblocket bara med fält). Det är samma regel som
`cover-logo-door` lärde oss, och den gäller nu hela skörden.

---

# DEL 2 — KÄRNAN MÄTT MOT VÅR EGEN DÖRRLOGIK (samma dag, efter §2a)

**Calles prioordning 2026-09-04:** kärna = produktdata + produktbilder · nära kärna = loggan ·
bonus = brand story, kontaktuppgifter, miljöbilder. Plus regeln:
*"när vi bygger nytt för nya brands, förstör inget för dem vi lyckats förfina tidigare."*

§2a sa att produktsiffran 4/9 mätte harnessen, inte produkten. Den är nu omtagen med
`tools/ingest-doors-probe.mjs`, som importerar hjälparna RAKT UR
`supabase/functions/_shared/storeCrawl.js` och kör de tre dörrarna i samma ordning som
`ingest-store/index.ts`. Butikerna kontaktas direkt, aldrig vår egen endpoint (gästkvoten är
5/dygn per IP och delas av curl och Chrome).

| butik | dörr | produkter | bilder | bilder/produkt | miljö |
|---|---|---|---|---|---|
| goatlane.com | shopify | 24/76 | 140 | 5.8 | 0 |
| houdinisportswear.com | shopify | 24/250 | 200 | 8.3 | 0 |
| rains.com | shopify | 24/225 | 546 | 22.8 | 55 |
| eytys.com | shopify | 24/54 | 176 | 7.3 | 22 |
| teklafabrics.com | jsonld | 24/354 | 24 | 1.0 | 0 |
| nudiejeans.com | jsonld | 24/364 | 24 | 1.0 | 0 |
| byredo.com | jsonld | 24/262 | 20 | 0.8 | 0 |
| sandqvist.com | jsonld | 11/11 | 2 | 0.2 | 0 |
| stutterheim.com | — | 0 | 0 | – | 0 |
| asket.com | — | 0 | 0 | – | 0 |
| arkivet.com | — | 0 | 0 | – | 0 |
| ourlegacy.com | — | 0 | 0 | – | 0 |
| holzweiler.com | — | 0 | 0 | – | 0 |

**PRODUKTER: 8/13** (shopify 4 · jsonld 4) — inte 4/9. Och nudiejeans, som bot-blockade den
enkla harnessen, går igenom vår riktiga väg.

## D2.1 Det stora kvalitetsgapet: 11,1 mot 0,8 bilder per produkt

Shopify-dörren ger **11,1** bilder per produkt. JSON-LD-dörren ger **0,8**. Produktbilder är enligt
Calles egen ordning halva kärnan — alltså får en icke-Shopify-butik i dag en katalog med i snitt
mindre än en bild per produkt. Det är inte en bonus som fattas, det är kärnan som är tunn.
Sandqvist är ytterlighetsfallet: 11 produkter, 2 bilder.
JSON-LD-noden bär ofta EN `image`. Sidan bär fler (gallerier, varianter, `og:image`) — vi läser dem
bara aldrig. `pageFallbacks` finns redan och plockar `ogImage`; ingen plockar galleriet.

## D2.2 Roten till de fem nollorna — och den står i vår egen kommentar

De fem butikerna utan dörr HITTAR produktsidor (fyra av dem har `via:sitemap`). De läser dem bara
aldrig. Mätt URL för URL:

* stutterheim.com valde **`/site-status`**
* asket.com valde **`/en-se/journal/products/the-story-of-the-hoodie`** (en artikel)
* ourlegacy.com valde **`/work-shop-cp-company-magazine`** (ett magasin)

Källan är `pickProductUrls` i `storeCrawl.js:171`, och kommentaren ovanför den säger rakt ut vad
den gör: *"Matchar inga URL:er mönstret returneras listan orörd — hellre några fel sidor än inga
sidor alls."* Mönstret är `/(products?|produkt(er)?|p|item|shop|artikel)/…`. Stutterheims
produktsidor heter `/en-se/men/jackets/raincoats/stockholm-lightweight-black` och matchar det
aldrig. Alltså faller urvalet tillbaka på HELA sitemapen, och de 24 första sidorna är statussidor
och artiklar.

**Att läsningen är hel bevisades separat:** en riktig Stutterheim-produktsida ger
`extractJsonLdProducts` = 1 Product-nod med namn, URL och varumärke, och `pageFallbacks` ger
`h1: "Stockholm Lightweight Raincoat Black"` + `ogImage`. Vi kan läsa sidan. Vi öppnar bara fel sida.

**(En egen premiss föll på vägen:** jag trodde först att `pageFallbacks` var bortkopplad, för den
gav tomt. Den returnerar `{ogImage, ogTitle, h1}` och mitt testskript läste `title`/`image` — fält
som inte finns. Koden var oskyldig; mätningen var fel. [reference_measure_dont_derive] gäller även
den som mäter.)

## D2.3 Förslaget, mätdrivet — och det rör inte Shopify-vägen

Båda hålen sitter i JSON-LD-dörren, alltså dörr 3. Shopify-dörren körs först och ändras inte i
någon av punkterna — Calles regressionsregel är uppfylld av konstruktion, inte av försiktighet.

1. **Lär dig butikens produktmönster ur ett stickprov** (löser D2.2). När inget matchar
   `productPathRe`: hämta 3–5 spridda kandidater, se vilka som bär en Product-nod, härled deras
   gemensamma sökvägsform och filtrera resten på den. Plattformsoberoende, kostar 3–5 hämtningar,
   och ersätter en gissning med en mätning. Uteslut samtidigt det som aldrig är en produkt
   (`/blogs/`, `/journal/`, `/pages/`, `/policies/`, `/account`, `/site-status`).
2. **Läs sidans galleri, inte bara JSON-LD:ns enda `image`** (löser D2.1). Bilderna finns i
   samma HTML vi redan hämtat: `og:image`, `<picture>`/`<img>` i produktsektionen, och varianternas
   miniatyrer. Noll extra hämtningar.
3. **Miljöbilderna är gisslan under produkttaket** — mätt igen här: rains ger 55 och eytys 22 i
   Shopify-feeden (som läser 250 produkter), medan goatlane ger 0 av de 24 vi behåller. Exakt det
   `ur-lifestyle-cut-by-product-cap` beskriver, nu bekräftat på tre butiker till.

## D2.4 Rättelser efter Fable-dom (samma dag)

* **0,8 bilder/produkt underskattar.** Probens räknare läste bara JSON-LD:ns `images`-fält och
  aldrig `__page`-räddningen — men `storeProducts.js:165` räddar redan `og:image` när JSON-LD
  saknar bild. Golvet "≥1 bild per produkt" finns alltså i praktiken; det verkliga gapet är
  DJUPET (bild 2–6, kolumnen "Fler bilder" står tom). Samma defektklass som §2a varnade för:
  harnessen mätte sig själv. Rangordningen ändras: de fem nollorna (D2.2) är det enda kärnhålet,
  bildgapet (D2.1) är ett kvalitetsgap.
* **"miljö 0" för goatlane i Del 2-matrisen gäller den BEHÅLLNA 24-slicen.** Shopify-dörren
  skördar `coverCandidates` ur HELA feeden före slicen (byggt 2026-09-03), så pipelinen har dem.
  Dörr 3 saknar motsvarigheten — det är kort `ingest-jsonld-image-gallery`.

## D2.5 Fable-domen i kort (2026-09-04)

Prioordning och exakta fixar ligger som kort i BACKLOG.md under
"▶ IMPORTMODELLEN 2026-09-04": `ingest-fixture-regression-suite` (grinden — goatlane-skyddet som
test) → `ingest-learn-product-path` (de fem nollorna) → `ingest-jsonld-image-gallery` (bilddjupet)
→ `import-disposition-by-data-shape` (formen väljs av skörden). Bonuslagret bor i det utvidgade
`ingest-brand-story-from-about` (story + kontakt i samma svep).

---

# DEL 3 — KORT 1 OCH 2 BYGGDA (2026-09-04, Opus)

## D3.1 Fixturgrinden (`ingest-fixture-regression-suite`) — KLAR

`tests/fixtures/stores/` (132 kB, trimmat av `tools/fetch-store-fixtures.mjs`) +
`tests/unit/ingestDoors.fixtures.test.js`, 15 fall, noll nätverkstrafik.
Låser goatlanes Shopify-väg hela vägen till tabellrad: namn, pris, bild per rad, och att
"Fler bilder" fortfarande bär djupet. Calles regel är nu en röd CI-rad i stället för en ambition.

Två egna fel fångades av att fixturerna byggdes:
* Testet läste `rows[i][kolumn]` — raderna är `{id, cells[]}`. Formen mättes fram.
* Fixturen saknade `h1` (Stutterheims produktnamn ligger efter 60 kB tema-markup). Hämtaren
  plockar nu h1 separat när den hamnar utanför budgeten. **En fixtur som tappar det fält testet
  mäter är värre än ingen fixtur** — den hade friat en trasig `pageFallbacks`.

## D3.2 Produktvägen (`ingest-learn-product-path`) — KLAR, men bara halva vinsten

**Lager 1, negativfilter** (`nonProductPathRe`): stryker `/site-status`, `/journal/`,
`/stories/`, `/pages/`, `/lookbooks/` m.fl. — även när de matchar produktmönstret (Askets
`/journal/products/the-story-of-the-hoodie` såg ut som en produkt för regexen).
**MÄTT MOT NÄTET: räckte inte.** Asket valde i stället `/sourcing`,
`/support/returns-exchanges`, `/garment-care`. Ingen lista kan förutse dem — och det var
själva beviset för att lager 2 behövdes.

**Lager 2, stickprovet:** gruppera kandidaterna på avdelning (första segmentet efter
språkprefix), hämta EN sida ur mitten av de fem största avdelningarna, behåll de avdelningar
vars prov bar en Product-nod. Tak: 5 hämtningar, en gång, bara när `pickProductUrls` säger
`matched: false`. En tom inlärning lämnar gissningen orörd — den får aldrig göra resultatet sämre.

**Frekvens duger inte som signal**, mätt: hos asket.com är `/journal/` den största gruppen
(71 sidor) medan produkterna ligger i `/mens/` (38) och `/womens/` (18). Grupperna sprider bara
provet; vad som är en produkt avgörs av att en sida faktiskt bär en Product-nod.

**Resultat mot nätet:**

| butik | före | efter |
|---|---|---|
| stutterheim.com | 0 | **24/527** (`learned:women+accessories+men`) |
| goatlane.com | 24/76 | 24/76 (oförändrad) |
| teklafabrics.com | 24/354 | 24/353 (oförändrad) |
| asket.com | 0 | 0 — **strukturellt nej**, se nedan |
| ourlegacy · arkivet · holzweiler | 0 | 0 |

**Askets nej är ärligt, inte en bugg.** Deras sitemap innehåller bara KATEGORIsidor
(`/en-se/mens/t-shirts`, 37 st) — inga produktsidor alls, och de kategorisidorna bär 3
JSON-LD-block men **0** Product-noder. Ingen dörrlogik kan hämta produkter som inte finns i
det vi får läsa. Där gäller Fable-domens andra halva: gissa en runda, sedan fråga ärligt efter
en feed-URL — vilket koden redan gör (422 med feed-uppmaningen).

**Kärnan står nu på 9/13** (från 8/13). Kvar är fyra butiker där den billiga vägen är slut:
en strukturell (asket) och tre som blockerar eller inte svarar.

## D3.3 Prod sa något annat än min maskin — och det är dagens viktigaste fynd

Fixen deployades (`ingest-store` v8 → v9, verifierad byte-identisk mot de lokala filerna) och
provades mot prod-endpointen med en riktig import.

| miljö | stutterheim.com | noter |
|---|---|---|
| lokalt (svensk hemmaanslutning, `tools/ingest-doors-probe.mjs`) | **24/527 produkter** | `learned:women+accessories+men` |
| PROD (Supabase edge, samma kod byte för byte) | **0 produkter** | `learn:none`, `pages:24` |

Samma kod. Olika svar. Det utesluter kodlogiken och pekar på MILJÖN: prod hämtar från en
datacenter-IP med en egen UA-signatur, och Stutterheim ligger bakom ett skydd som uppenbart
behandlar de två anropen olika. Att alla 24 valda sidor OCKSÅ gav noll produktdata (`pages:24`)
säger samma sak: det är inte urvalet som fallerar i prod, det är åtkomsten.

**En hypotes prövades och föll på vägen.** Först antog jag ett lotteri: ett enda prov per
avdelning underkänner hela avdelningen om just den adressen råkar vara en 404 — och
`stutterheim.com/women/raincoats` svarar mycket riktigt 404. Två spridda prov per avdelning
byggdes, testades och deployades. Prod svarade `learn:none` igen. Robusthetsvinsten är verklig
och står kvar, men den var inte roten.

**Nästa mätning är förberedd i stället för gissad.** `learn:none` var lika tyst som
`adoptSiteLogo` var i morse — samma defektklass, samma dag. Noten bär nu utfallet per prov:
`learn:none:http403x10` är ett botskydd mot vår server, `learn:none:no-ldx10` är en butik utan
strukturerad data. En import räcker då för att avgöra vilket, i stället för en förmiddag.

**Vad som gäller tills den mätningen är gjord:** fixen är bevisad för butiker vi KOMMER ÅT
(stutterheim lokalt: 0 → 24/527) och kan inte ha gjort något sämre — goatlane och tekla är
oförändrade, och en tom inlärning lämnar alltid det tidigare urvalet orört. Men **kärnsiffran
9/13 gäller från vår sida av nätet, inte från prod.** Den siffran ska tas om mot prod-endpointen
när kvoten tillåter (gästtaket är 5 importer per IP och dygn — det tog slut under den här
mätningen).

## D3.4 Svaret: `learn:none:no-ldx10` — inte ett botskydd, utan olika innehåll

Diagnostiken deployades och en import kördes från ett inloggat konto (gästkvoten var slut).
**Noten: `learn:none:no-ldx10`.** Alla tio stickprov hämtades UTAN fel — noll `http403` — och
inget av dem bar en Product-nod. `logFailure` säger dessutom `engine: "centra"`, vilket bara kan
sättas ur en sidas HTML: prod läste alltså sidorna.

**Slutsats, mätt:** åtkomsten är hel. Stutterheim serverar HTML **utan JSON-LD Product** till
vår server, medan samma adresser bär en komplett Product-nod från en svensk anslutning
(verifierat i fixturen: `tests/fixtures/stores/stutterheim/product.html`, hämtad härifrån, ger
1 Product-nod + `h1` + `og:image`). Det är regionberoende innehåll, inte ett skydd mot robotar.

**Två hypoteser föll längs vägen, båda mina:**
1. *"Ett prov per avdelning är ett lotteri"* — två spridda prov byggdes, deployades, samma svar.
2. *"Det är ett botskydd mot datacenter-IP"* — `no-ldx10` säger raka motsatsen: tio lyckade
   hämtningar.

**Nästa steg är därmed något helt annat än mer urvalslogik.** Kandidater, i den ordning de bör
mätas: (a) prods hämtning landar troligen på en annan språk-/regionvariant efter redirect —
logga `finalUrl` för ett prov och jämför med den lokala; (b) skicka en region-hint
(`accept-language` matchar redan `sv-SE`, men IP väger tyngre); (c) för butiker som svarar utan
strukturerad data: läs `og:*` + `h1` som produkt när sidan ser ut som en produktsida — vi har
redan `pageFallbacks`, den används bara när en Product-nod hittats.

Alternativ (c) är det som skalar bortom Stutterheim och bör byggas först — men mät (a) på ett
prov innan, det kan visa sig vara en enda redirect som förklarar allt.

---

# DEL 4 — SKÖRDEN BYGGD (2026-09-04, Opus): story · kontakt · miljöbild · sidor

Calles två frågor: *"tar vi med sannolikhet in alla komponenter nu?"* och *"säkerställer vi att
dessa specialsidor är aktiverade efter URL-import, så att allt vi lyckas hämta visas by default?"*
Svaret var **nej på båda**, och den andra halvan var den värre.

## D4.1 Vad som saknades — mätt i koden, inte antaget

* `specialPagesForImport` tände **två** av fem sidor (`page_front`, `page_toc`).
  `page_brand`, `page_season` och `page_back` tändes **aldrig** vid import.
* `defaultCoverFields()` föder **varje** kontaktfält som `false` — ett perfekt skördat
  Instagram-konto hade alltså varit osynligt på omslaget.
* Brand story och kontaktuppgifter skrevs **ingenstans**: `grep` på `instagram|companyAddress|
  brandStory` i `afterImport.js` gav noll träffar. De var mätta, inte byggda.
* `coverCandidates` (miljöbilder) skickades bara av Shopify- och Woo-dörrarna. Dörr 3 skickade
  inget alls — varje icke-Shopify-butik fick ett omslag utan miljöbild.

Samma defektklass som hela dagen: **vi hämtar saker som aldrig når fram.**

## D4.2 Byggt: tre steg, aldrig ett

`adoptSiteStoryAndContact()` gör alla tre — och det tredje var det som saknades överallt:
**1) skriv fältet** (gardat av källboken) · **2) tänd kontrollen som visar det** · **3) tänd sidan
som bär det.** Ny endpoint `functions/api/site-story.js`: två vanliga `fetch`, ingen browser,
ingen kostnad — medvetet, eftersom Browser Rendering-kön tog logotypen samma morgon.

Källbokens vokabulär utökades med läsbara ord (`story`, `website`, `address`, `instagram` …) i
stället för att profilnycklar läckte in i `brandSources.js`. Kartan mellan de två bor på ETT
ställe (`STORY_VOCAB`).

## D4.3 Mätt på 12 butiker, med den riktiga endpointkoden

| butik | berättelse | rubrik (blir tagline) | bilder | sociala | adress | mejl |
|---|---|---|---|---|---|---|
| goatlane.com | 1200 | "For the Golf Course and Beyond" | 1 | 4 | – | – |
| teklafabrics.com | 839 | "About Tekla" | 4 | 4 | ✅ | ✅ |
| stutterheim.com | 1200 | "Our Production" | 6 | 5 | – | ✅ |
| sandqvist.com | 894 | "ABOUT US" | 1 | 4 | – | – |
| asket.com | 698 | "Permanent designs, obsessively refined" | 0 | 2 | – | – |
| rains.com | 889 | "Rains World" | 6 | 5 | ✅ | ✅ |
| eytys.com | 630 | "ABOUT" | 1 | 0 | – | – |
| houdinisportswear.com | 764 | "Progressiv funktionsdesign från Sverige" | 6 | 4 | – | – |
| nudiejeans.com | 296 | "This is Nudie Jeans - About" | 2 | 3 | – | – |
| byredo · holzweiler · ourlegacy | – | – | 0 | 5/0/0 | – | – |

**Berättelse 9/12 · sociala konton 9/12 · bilder 8/12 · adress 2/12 · mejl 3/12.**

**En kvalitetsbugg fångades av mätningen och fixades:** "första h-taggen i body" gav rubriken
`Scroll to top` (asket) och `Din Varukorg 0` (houdini) — och rubriken blir **tagline på omslaget**,
alltså hade butikens motto blivit en knapptext. Rubriken tas nu INTILL texten (närmaste h-tagg
före första stycket) plus ett UI-filter. Efter fixen: "Permanent designs, obsessively refined"
och "Progressiv funktionsdesign från Sverige".

**Adress och mejl är svaga (2/12, 3/12)** och det är ärligt så: de flesta butiker publicerar dem
inte i JSON-LD eller som `mailto:`. Calles regel gäller — fältet fylls inte, rutan tänds inte,
ingen tom platshållare syns.
