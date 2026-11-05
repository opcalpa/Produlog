# Produlog Backlog

Live backlog för Produlog. Läses och skrivs av pappens Developer-flik.
Format: se /Users/calpa/Developer/PA/BACKLOG_FORMAT.md

## Goals
- Produkten ska kännas "premium" nog att Vanessa-personan betalar utan tvekan
- Hela full-rebuild Direction B körs nu live i prod på getprodulog.com
- Pappen Developer-flik dogfoodas via denna fil

## Strategisk riktning (beslutad 2026-06-26): vänd produkten — agent bygger, människa regisserar
Från "verktyg du opererar" → "agent du regisserar". Användaren ger produktdata (CSV) + en vibe, en dirigent producerar en färdig katalog, UI:t blir en gransknings-/kurationsyta. Smak är vallgraven. Sekundärt spår: paketera "generera katalog" som MCP/Shopify-app.
TVÅ HÅRDA SKYDDSRÄCKEN (gäller alla agent-kort nedan):
1. ADDITIVT, ALDRIG DESTRUKTIVT. Det manuella läget (dagens editor) lämnas 100% intakt. Dirigenten skriver BARA via befintliga publika store-actions (loadCatalogState/setDocumentStyle/setBrandColors osv) — ingen parallell renderare, ingen ny datamodell. "Börja tomt (manuellt)" finns kvar som likvärdigt val. Manuellt läge ÄR kurationsytan.
2. DETERMINISTISK FÖRST, LLM VALFRI, SERVER-NYCKEL, MÄTT. Grundgenerering = ren kod = 0 credits (CSV-parse, infer, mall, paginering, auto-bildval, brand). Vibe→mall via nyckelords-regeltabell, ingen LLM i grundläget. AI = opt-in "Förfina med AI", EN liten bounded Haiku-call (inte agent-loop), server-side på Calles nyckel (betatestare matar aldrig nycklar), med cache + rate-limit + meter. Budget-skydd är ett krav, inte en eftertanke.

## ▶ OUTREACHENS IMPORT 2026-11-05 — en kollektionslänk ska ge kollektionen

---
id: ingest-collection-url-scope
status: done
priority: P2
tags: [ingest, outreach, wow]
created: 2026-11-05
---
## Butiksimporten ignorerar /collections-adressen och tar de 24 senast publicerade
**Mätt 2026-11-05 (Björk-piloten):** `storeOriginFromUrl` behåller bara origin, så `bjorkandberries.com/collections/eau-de-parfums` gav samma 24 som startsidan (julhängen, presentpåse), och 10 av 24 fick väljas bort för hand. Shopify svarar på `<origin>/collections/<handle>/products.json`: Eau de Parfums gav 21 av 21, i kollektionens egen ordning (handlarens kuratering, inte publiceringsdatum). Okänd kollektion → 200 med tom lista. Språkprefix (`/sv/collections/…`) → 404, så handtaget hämtas alltid utan prefix.
**Fix:** (1) `storeCollectionFromUrl` i storeCrawl.js (rent, testat; `all` = hela butiken). (2) Kaskadens Shopify-dörr hämtar kollektionen först, också vid valuta-omhämtningen; tom → hela butiken + not `collection:empty:<h>`. Svaret bär `collection`. (3) Collection-sidan väljer den importerade kollektionen om butiken har den (`pickShopCollection(…, { prefer })`).
**Utanför:** vad som ska öppna katalogen utan kollektionslänk är den öppna designfrågan i `ur-chapter-order-is-publish-date` (Fable).
**End user:** klistrar man in länken till en kollektion får man den kollektionen, i butikens egen ordning, i stället för det som råkar vara nyast.
**✅ KLART 2026-11-05 (Opus, 305b2b6 + edge `ingest-store:v12-collection-scope`, deployad av Calle).** Prodprov som Calle: `bjorkandberries.com/collections/eau-de-parfums` → 200, `collection: eau-de-parfums`, 21 av 21, SEK (Nomad 1 400 kr), notes `collection:eau-de-parfums, currency:refetched:SE`. Lokalt mot riktiga butiker: okänd kollektion och Drakenbergs tomma `core-collection` (0 produkter hos dem) → hela butiken med not. Ej provat i prod: att Collection-sidan väljer den importerade kollektionen (kräver en riktig import till ett nytt varumärke; enhetstestat). Edge-deploy i agentläge kräver `--remote=<ref> --yes`.

## ▶ URL-FORMER 2026-11-05 — Calles fråga: bygger vi för fler sorters adresser än Björks?

---
id: ingest-pasted-path-all-doors
status: done
priority: P1
tags: [ingest, parity, test]
created: 2026-11-05
---
## En inklistrad undersida lyds av två dörrar av fyra: Woo och sitemap-dörren kastar sökvägen tyst
**Calle 2026-11-05:** "säkerställer vi att vi gör ett flexibelt verktyg som funkar för fler olika sorters URL-inputs, så vi inte skräddarsyr hela produkten efter Björks URL?"
**Mätt:** Shopify-dörren lyder `/collections/<handle>` (`storeCollectionFromUrl`, i dag), golvet lyder varje inklistrad undersida (`capture-site.js:901`, 11-03). WooCommerce-dörren (`wooStoreProductsUrl(origin)`) och sitemap/JSON-LD-dörren (`sitemapsFromRobots(origin)`, startsidan) läser bara origin: en Woo-butik som klistrar in `/product-category/lampor/` får hela sortimentet, utan ett ord om varför. Centra/Magento-butiker går via dörr 3 eller golvet; dörr 3 tappar sökvägen, golvet tar den.
**Exakt fix:**
1. **En regel, alla dörrar:** `storeScopeFromUrl(raw)` i storeCrawl.js ersätter `storeCollectionFromUrl` och ger `{ origin, path, kind: 'collection'|'page'|'root', handle }`. Shopify: handle som i dag. Woo: `/product-category/<slug>/` → slå upp id i `/wp-json/wc/store/v1/products/categories?slug=<slug>` → `products?category=<id>`; okänd slug → hela butiken + not `scope:unknown:<slug>`. Dörr 3: är `kind !== 'root'` skördas den inklistrade sidans produktlänkar FÖRST (`productLinksFromHtml(pageHtml)`), sitemapen bara som påfyllning; räcker sidan (≥ MIN) tas bara den.
2. **Svaret säger vad som lyddes:** `scope` i svaret ('' = hela butiken), och tolkningspanelen visar "Läste kollektionen Eau de Parfums (21)" / "Hittade ingen kollektion lampor, läste hela butiken" (kort `ingest-store-shell-honest-answer`-mönstret). Tyst fallback är förbjuden.
3. **URL-FORMTESTET** (`tests/unit/urlShapes.test.js`): en tabell av adressformer × dörrar som måste ge samma tolkning: startsida, `www`/utan, trailing slash, språkprefix (`/sv/`, `/en-us/`), kollektion/kategori, `all`, enskild produktsida (`/products/x`, `/product/x`, `/p/x` → origin, not `scope:product-page`), query-strängar (`?page=2`, `?sort=`), hash, `http://`, procentkodade handtag. Varje ny dörr eller läsare lägger en rad; en form som bara en dörr förstår är röd.
4. Skalbutikspanelen får ett scope-fall per butik där fixturen har en kollektionssida (goatlane `/collections/the-contour-collection`, asket, vanbruun).
**End user:** oavsett butiksplattform ger den sida hon klistrar in just den sidans produkter, och katalogen säger vad den läste.
**CTO:** Shopify är den vanligaste måltavlan men inte den enda (vanbruun, asket, ourlegacy läses redan via golvet). En regel som bara en dörr följer är en bugg som dyker upp i första samtalet med en Woo-butik.
**Byggt 2026-11-05 (Opus):** `storeScopeFromUrl` (root · collection · category · product · page) i storeCrawl.js, en tolkning för alla dörrar; `storeCollectionFromUrl` är nu en tunn wrapper. Kaskaden: Shopify-kollektion som förut; Woo slår upp sluggen i `/products/categories` och hämtar `?category=<id>`; ny dörr 2a läser den inklistrade sidan (inbäddat tillstånd, sedan produktlänkar ≥ 3) FÖRE startsidan och sitemapen. Svaret bär `scope: {kind, handle, applied}`, granskningssteget visar "Från eau de parfums" / "Inga produkter på sidan du klistrade in, så vi läste hela butiken" / "Det var en enskild produkts sida …" (`src/lib/importScope.js`). `tests/unit/urlShapes.test.js`: 21 adressformer + Woo-kategori + sidan-före-sitemapen + kvittoraden (36). Skalbutikspanelen oförändrad. Lokalt mot riktiga butiker: Björks kollektion 21/21, Björks produktsida → hela butiken + not, asket `/en/women/knitwear` → sidan är klientrenderad (inga länkar i HTML) → hela butiken, ärligt sagt.
**✅ LIVE 2026-11-05 (edge `ingest-store:v13-scope-all-doors`, deployad av Calle), prodprov:** Björks kollektion → `{collection, eau-de-parfums, applied:true}` 21 st; Björks produktsida → `{product, applied:false}` + `scope:product-page`, hela butiken; asket `/en/women/knitwear` → `{page, applied:false}` + `scope:empty:page`, hela butiken (16 via inbäddat). Woo-kategorin är bara bevisad mot låtsasbutik (ingen Woo-butik i panelen).
**Kvar (eget kort vid behov):** (2) En sida som inte lyddes (`kind: page`, `applied: false`) borde gå till GOLVET (riktig webbläsare, lyder undersidor sedan 11-03) i stället för att nöja sig med hela butiken: `importWithFloor` i brandIngest.js kör golvet bara på FLOOR_REASONS-fel; lägg till "scope ej lytt" som skäl. Kostar en rendering, bara när hon pekat på en undersida. (3) Shopify-butikens `/pages/…` med produkter lyds inte (Shopify-dörren svarar med hela butiken innan 2a); ovanligt, mät först.

## ▶ BJÖRK-PDF:EN I PREVIEW 2026-11-05 — Calles fyra fynd, mätta på Fable, Opus kör korten

### Läge 2026-11-05
Kod live 1f0f17c. Kvar: edge-deploy ingest-store v13 (Calle), prodprov, golvet för en undersida som inte lyddes.


---
id: pdf-text-shadow-rasters-as-plate
status: done
priority: P1
tags: [bugfix, pdf, cover, parity]
created: 2026-11-05
---
## Omslagets titel och kontaktrad får en mörk kantig platta bakom sig i PDF:en: textskuggan rastreras
**Calle 2026-11-05 (macOS Preview):** "varför har titeln och contact handles mörk transparent kantig bakgrund runt texterna?"
**Mätt:** `pdfimages -list` på Björks katalog.pdf, sidan 1: gråskaliga JPEG-bitmappar i exakt textradernas storlek (1752×185 och 1317×165 = titelns två rader, 371×95 = överraden, 366×97/536×97/327×97/517×97 = kontaktradens poster). Samma på Collection-sidan (1046×165, 1224×64) och kapitelbanden (806×88 …). DOM: titeln har `text-shadow: 0 2px 8px rgba(0,0,0,.35)`. Chrome kan inte skriva en suddig textskugga som vektor; den rastreras per textrad, och Preview ritar bitmappens ruta. Samma defektklass som box-shadow 2026-11-03 (`utils/vectorShadow.js`), som bara täckte BOX-skuggan.
**Källor (alla med blur):** `FrontCoverContent.jsx:132` (eyebrow, titel, och `shadow`-propen till `CoverContactBlock.jsx:98`), `BackCoverContent.jsx:71`, `BrandIntroContent.jsx:123`, `SeasonContent.jsx:206/232/280`, `CategoryHeader.jsx:641/656/734/748`.
**Exakt fix (parity-regeln: PDF = förhandsvisning, så skärmen ändras lika):** (1) ta bort alla text-shadow med blur på `[data-page]`; läsbarheten bär scrimmen redan (`autoScrim` mäts ur fotot, `scrimDefault` per layout). Blir kontrasten mätbart sämre på någon fixture: höj `scrimDefault` 0,05, aldrig skugga tillbaka. (2) Design-lint-regel: ingen `text-shadow` med blur > 0 på en katalogsida (så ingen mall tar den tillbaka). (3) Bevis: `pdfimages -list` på Björk-omslaget ger 0 gråskaliga bitmappar; Calle öppnar i Preview.
**End user:** omslaget i PDF:en ser ut som på skärmen, utan plattor bakom texten, oavsett vilken läsare mottagaren öppnar den i.
**✅ KLART 2026-11-05 (Opus, f234ff3), prodverifierat:** Björks PDF från prod: 0 gråskaliga text-bitmappar (var 19), 47 bilder (var 66), 4,35 MB (var 4,42). Omslaget renderat ur PDF:en: titel och kontaktrad utan platta. Design-lint-regel 7 `blurTextShadows` röd 13/13 före, grön 13/13 efter.

---
id: grid-partial-row-top-left
status: done
priority: P2
tags: [bugfix, catalog, layout]
created: 2026-11-05
---
## Ett ensamt produktkort hamnar mitt på sidan: den "balanserade sista sidan" centrerar
**Calle 2026-11-05:** "när det bara är 1 produkt, ska inte den visas längst upp till vänster då? som första utskriven text på ett A4?"
**Mätt:** `orphanColumnStart` (`src/lib/pageBalance.js:25`, används i `PreviewGrid.jsx:176` och `PreviewCards.jsx:221`) flyttar startspalten när sidan har färre kort än en rad: 1 kort av 4 per rad → `grid-column-start: 2`, mätt i DOM:en (kolumn 2 på Scented Candles och Eau de Parfums). Regeln skrevs för KATALOGENS sista sida, men den slår på varje sida med en underfull rad, alltså varje tunt kapitel. Ingen användare har bett om centreringen; Calle har nu sagt emot den.
**Exakt fix:** ta bort `orphanColumnStart` ur båda renderarna och `pageBalance.js` (kortens flöde är vänster-upp, som tryck). Det ensamma kortets rot (ett kapitel med en produkt på en egen sida) löses av `chapters-thin-pack-rules`, inte av centrering. Uppdatera testet för pageBalance till att bevisa vänsterstart. Vill Calle behålla balansen på just katalogens SISTA sida utan kapitelrubrik: det är ett eget beslut, säg till.
**End user:** katalogen läser som tryck: första produkten står uppe till vänster, aldrig svävande mitt på sidan.
**✅ KLART 2026-11-05 (Opus, a50f71f), prodverifierat:** Scented Candles och Eau de Parfums har första kortet i `grid-column-start: auto` (var 2), både i editorn och i PDF:en. `lib/pageBalance.js` borttagen; e2e `page-balance.spec.js` bevisar nu vänsterstart även på underfull sista sida (hade fallit på gammal kod).

---
id: page-header-default-quiet
status: done
priority: P2
tags: [bugfix, catalog, pageheader, import]
created: 2026-11-05
---
## Sidhuvudet efter import: indigo linje och en logga som nuddar sidkanten
**Calle 2026-11-05:** "tror vi som default inte ska ha en nedre header-linje. Den är blå här dessutom, och ifall den ens ska synas ska den vara svart eller mörkgrå … marginalen till loggan måste vara centrerad mot övertill, lite större … ta bort hela linjen som default, snarare ett edit-val användaren får göra själv."
**Mätt (Björk, DOM + PDF):** `MasterPageHeader` (`DocumentPreview.jsx:184`) ritar linjen när `headerRule !== false`, i `headerRuleColor || chapterInk(ds)`; `chapterInk` = `groupHeaderColor || headerColor` och `catalogDefaults.js:45` sätter `groupHeaderColor: '#3730a3'` (indigo) för varje katalog utan mall-override. Linjen mätt: `1px solid rgb(55,48,163)`. Bandet: `headerOffset` 4 px, höjd 24, loggan 20 px (2 px över, 3 under) 4 px från papperskanten. `seedPageHeader` (`afterImport.js:302`) tänder sidhuvudet för färska importer med logga + adress men sätter varken linje, offset eller loggstorlek.
**Exakt fix:** (1) `seedPageHeader` sätter `headerRule: false` (linjen är ett val i sidinspektorn, redan byggt: på/av + färg). (2) När linjen ÄR på och ingen `headerRuleColor` valts: neutralt bläck, `ds.pageHeaderColor || '#1a1a1a'`, aldrig `groupHeaderColor` (09-03-tanken "samma linje som kapitlet" faller: kapitelbläcket är en mallfärg, indigo som default). (3) `seedPageHeader` sätter `headerOffset: 12` (hälften av pageMargin 24) och loggan tar högst `headerHeight - 8` = 16 px; `headerReserve` (`DocumentPreview.jsx:323-328`) räknar redan in offset, verifiera att produktsidans innehåll flyttar ner lika mycket. (4) Befintliga kataloger rörs inte (ingen default-flip): bara nya importer och defaulten för linjens färg. (5) Chrome-verifiera Björk: ingen linje, loggan 12 px från kanten och vertikalt mitt i bandet, i editor och i `?bare=1`.
**End user:** sidhuvudet med logga och webbadress är tyst och snyggt från start; linjen är ett klick bort för den som vill ha den, i en färg som passar allt.
**✅ KLART 2026-11-05 (Opus, d900354), prodverifierat:** inspektorn visar linjefärg #1a1a1a (var kapitelbläckets indigo). Björk ställd via inspektorn (linje av, förskjutning 12): bandet 12 px från kanten, loggan 0 px från bandets mitt, ingen linje i PDF:en. `seedPageHeader` sätter `headerRule:false, headerOffset:12` för nya importer (enhetstest). Loggan behölls 20 px (Calle bad om luft, inte mindre logga).

---
id: chapters-thin-pack-rules
status: doing
priority: P1
tags: [design-decision, grouping, pagination, import, wow]
created: 2026-11-05
owner: produlog-a1 [d31dd5]
claimed: 2026-11-05 15:15
---
## Kapitel med en produkt får en hel sida var: regler för hur tunna kapitel packas
Rör: src/components/catalog/DocumentPreview.jsx, src/lib/fitRows*.js, src/agent/generateCatalog.js, src/lib/afterImport.js
**Calle 2026-11-05:** "väldigt många Product Categories som bara har 1 produkt under sig … 1 hel egen sida per kategori känns inte optimalt. Ifall vi tillåter fler kategorier per sida vill jag fortfarande ha några slags regler som säkerställer att det pagineras bra även när det finns kanske 4–6 produkter under varje."
**Mätt (Björk, grid, 4 per rad, overlay-band):** det finns INGEN regel "en sida per kapitel". `buildFormRuns` ger EN körning (ingen `chapterStyles`), och `chunkByVisualRows` packar. Det är aritmetik: band 16+180+8 + mellanrum 24 + kort 304 = **532 px per enproduktskapitel**, och två (1 088) ryms inte på 1 063 px innehåll. Resultat: 7 kapitel med 14 produkter → 7 sidor, fyra av dem med ett kort. Ett kapitel med 4–6 produkter = 204 + 304 + 24 + 304 = 836 px → ett per sida, vilket är rätt.
**Rot i två lager:** (a) dispositionen: 14 produkter på 7 typer är inte ett kapitelsortiment, det är ett grid med etiketter (kortet `import-disposition-by-data-shape`, "formen väljs av skörden"); (b) bandet: overlay-bandet (180 px) är förtjänat av volym, inte av en rubrik.
**Beslut (Fable 2026-11-05, Calle bekräftar):**
- **R0 Disposition vid färsk import** (`seedChapters`, bara när tabellen var tom): kapitel bara om kapitlen bär dem. Tröskel som mäts fram på fixturbutikerna (`tests/unit/shellStorePanel`, goatlane, björk, vanbruun) innan den sätts, startgissning: median produkter per kapitel ≥ `cardsPerRow` ELLER ≥ 60 % av kapitlen fyller en rad → gruppera; annars ingen gruppering, kategorin visas som meta-rad på kortet. Skrivs i `decisions[]` med skälet ("7 kapitel, median 1 produkt → grid utan kapitel"). Hennes egen gruppering rörs aldrig (grinden finns: `documentStyles.grouping`).
- **R1 Tunt kapitel = tunn rubrik:** ett kapitel vars produkter ryms på EN rad får `inline`-rubriken (44 px) i stället för bandet, så två–tre tunna kapitel delar sida (44+24+304 = 372 px → 2 per sida på 4 per rad). `categoryHeaderStyle` är inte en geometrinyckel (`chapters.js:106`), så det bryter ingen form-körning. Handarbetsgrinden: värdet skrivs som `chapterStyles[kapitel].categoryHeaderStyle` av dirigenten vid färsk import och är ändringsbart i kapitelinspektorn (`inspector-chapter-and-dividers`); mät först att CategoryHeader läser nyckeln per kapitel, annars byggs den läsningen först.
- **R2 Rubriken sitter ihop med sin första rad:** keep-with-next finns (`chunkByVisualRows.js:54`) för rubriken; utöka till rubrik + första visuella rad, så ett band aldrig står ensamt nederst.
- **R3 Fulla kapitel bryter som i dag:** ett kapitel med ≥ två rader börjar där flödet står; bandet behålls. Ingen tvingad sidbrytning per kapitel (spec `kapitel-som-ankare`: brytning bara mellan form-körningar).
- **R4 Sista raden vänster** (kortet `grid-partial-row-top-left`).
**✅ Calle ok 2026-11-05 på R0–R4 och att orphan-centreringen tas bort helt — med villkoret: "så länge vi också tar hänsyn till att olika layout-options gör att bilderna tar olika storlek".** Alltså: inga px i reglerna. "Ryms på en rad" = antal produkter ≤ kapitlets EFFEKTIVA `cardsPerRow` (per layout: grid/cards/visual/lookbook/table har olika, och `chapterStyles` kan sätta eget); bandets och kortets höjd MÄTS i pagineringens DOM (reference_measure_dont_derive), aldrig ur `getCategoryHeaderHeight`-tabellen. R0:s tröskel uttrycks i rader, inte produkter. Tabell-layouten (en produkt = en rad) undantas från R1 (rubriken är redan tunn). Testmatris: varje layout × {1, 3, 5, cardsPerRow+1} produkter per kapitel.
**Bevis innan done:** Björk (14/7) → ≤ 3 produktsidor i stället för 7; goatlane (24 produkter, kapitel 1–6) → inga enproduktssidor; en katalog med 4–6 per kapitel paginerar oförändrat (golden-snapshot på `pages[]`, se reference_pagination_engine). WOW-grinden för R0 (förstavyn efter import ändras).
**Utanför:** vad som ska ÖPPNA katalogen (`ur-chapter-order-is-publish-date`) står kvar som egen fråga. Kollektionsimporten (`ingest-collection-url-scope`, live) tar bort det värsta fallet för outreachen: 21 parfymer i ett kapitel.
**End user:** en butik med få produkter per kategori får en tät, läsbar katalog på några sidor i stället för en sida per produkt, och en butik med fylliga kategorier får sina kapitel som förut.
**Byggt 2026-11-05 (Opus, 09acc09 + remeasure-fix):** R1 live som `chapterHeaderStyle(row, ds)` i chapters.js, avgjord när sidan ritas mot kapitlets EGNA kort per rad (chapterStyles vinner, hjältekortet `first-in-category` räknas), med hela kapitlets storlek (`_chapterSize`, satt i CatalogPage där rubrikraden byggs). Hennes egen rubrikstil för ett kapitel vinner alltid. Textfärgen räknas mot den stil som ritas. Växel i kapitelinspektorn ("Kapitel som ryms på en rad får en enkel rubrik (sparar sidor)"), på för nya importer + generate (klient och planToSnapshot i paritet), av för befintliga kataloger. R2 fanns redan (`chunkByVisualRows` keep-with-next). R4 = `grid-partial-row-top-left` (klar).
**Prodmätt på Björk:** växeln på → **7 produktsidor blev 4** (Scented Candles + Artefacts, Eau de Parfums, Body Treatments + Perfume Oils, Discovery set + Collab). 🔑 Första prodprovet stod kvar på 7 tills omladdning: `thinChapterHeader` saknades i pagineringens omätningssignatur (`formatSig` i DocumentPreview). Fixat; e2e `thin-chapters.spec.js` röd utan fixen (6 sidor kvar), grön med. Testet bevisar också Calles villkor: samma kapitel med 3 produkter får bandet tillbaka vid 2 per rad.
**Efter prodprovet (fyra varv, 2026-11-05):** (a) den tunna rubrikens 32 px-miniatyr bäddade in källans PNG (2,9 MB, PDF:en växte till 7,0 MB) → en tunn rubrik är bara text (4b08371); (b) `inline` målade catalogDefaults ljusindigo band + indigo text → den tunna formen är `rule` med #1a1a1a (872269b); (c) hårlinjen överst på en sida läste som sidhuvudslinje → ingen linje när ett tunt kapitel börjar sidan (fb4fa16). Björks PDF: **11 sidor/4,42 MB → 8 sidor/2,64 MB**, 0 plattor, utan att en enda bild skalats ner.
**Kvar:** R0 (gruppera inte alls när kapitlen är tunna) är INTE byggd: tröskeln ska mätas på fixturbutikerna och den ändrar förstavyn efter import (WOW-grinden). Med R1 är behovet mindre (Björk 4 sidor); mät om R0 behövs. Känd lucka utanför kortet: en kapitelegen rubrikstil (`chapterStyles[k].categoryHeaderStyle`) är inte heller i omätningssignaturen i icke-kapitel-läget; mät före fix.

## ▶ PARKERAT TILL FABLE 2026-11-05 — två grundfrågor från Calle (tas i nästa session, på omdömesmodellen)

### Läge 2026-11-05
Kod live (305b2b6). Kvar: edge-deploy av ingest-store (Calle), sedan prodprov med bjorkandberries.com/collections/eau-de-parfums


### Läge 2026-11-05
R1+R2+R4 live och prodverifierade (Björk 11 sidor → 8). Kvar: R0 (ingen gruppering alls när kapitlen är tunna), tröskeln mäts på fixturbutikerna först, WOW-grinden.

**R0 byggd 2026-11-05 (Opus, f9a8042 + d62eb05):** `chaptersCarry(headers, rows, { perRow, layout })` i grouping.js: kapitel bara när minst 50 % av produkterna står i kapitel som fyller en rad i katalogens egen layout (tabell undantagen). EN regel för tre vägar: `seedChapters` (butiksdörren, returnerar `'thin'`), `buildCatalogPlan` (groupBy tom + `thinChapters` + skälet i `decisions[]`), och därmed generate + planToSnapshot. Utan kapitel tänds ingen innehållsförteckning och inga kapitelbilder seedas. Hennes gruppering rörs aldrig; Gruppera efter är kvar.
**Mätt på de frusna butikerna (4 per rad):** asket 8,8 → 100 %; eytys 1,1,9,13 → 92 %; goatlane 1,2,3,4,6,8 → 75 %; toteme 11 kapitel på 24 → 17 %; Björk 7 på 14 → under. Glappet 17→75 gav tröskeln 50 %. 🔑 Kortets startgissning (median per kapitel) föll: eytys har median 1 men 22 av 24 produkter i två fylliga kapitel. Låst i `tests/unit/chaptersCarry.test.js` (matris perRow 2–6 × {1,3,5,perRow+1} + de fyra butikerna). Eval: `plan/thin-chapters-are-a-flat-grid` nytt; `single-category-groups-one-level` fick 5+5 rader.
**Förstavy (wow-grind):** Yta: första katalogvyn efter en färsk import. Promotad handling: oförändrad. Viskar: oförändrat. Ersätter: kapitelbanden och innehållsförteckningen, när kapitlen inte bär sig (bara borttag, inget nytt element). Mätt: se prodprovet nedan.
**Prodprov 2026-11-05 (startsidans dörr → GENERERA, Nordic Minimal = cards, 3 per rad):**
- Björk-roten (24 av 50): Collab 10 + Artefacts 7 = 71 % → kapitel behålls (rätt enligt regeln), 7 produktsidor.
- toteme LIVE: 2,4,3,4,1,1,4,1,1,2,1 → 62,5 % vid 3 per rad → kapitel behålls, **10 produktsidor för 24 produkter** (Jacket 1 st och Coat 2 st på varsin sida). Den frusna toteme-kopian gav 54 % och fällde 50 %-tröskeln (→ 60 %, 23da4d2); live-datan går över 60 % också.
- 🔑 **Andelsregeln räcker inte.** Roten är RADER PER SIDA: Nordic Minimal ryms 2 rader på en sida, så varje kapitel med ≥ 1 rad äter i praktiken en halv till hel sida, och flat hade gett 8 rader = 4 sidor. toteme (62 %) och Björk-roten (71 %) går inte att skilja stabilt med en andel. 
- **Fråga till Fable/Calle (inte gissa vidare):** ska R0 mäta SIDOR i stället, dvs. gruppera bara när de grupperade sidorna ≤ k × de platta (t.ex. 1,25)? Det kräver rader per sida ur pagineringens DOM (reference_measure_dont_derive), alltså ett beslut EFTER första renderingen i stället för i planen. Alternativ: dirigenten väljer en tätare form (4 per rad / grid) när kapitlen är tunna, i stället för att ta bort kapitlen. Och: är 7 sidor för Björk-roten okej (två fylliga kapitel + sex småkapitel)?
**Calle 2026-11-05: alternativ 2, tätare layout, "så länge det inte blir för litet".** Regeln: minsta förminskning som ger minst 3 produktrader per sida; tomrum ok bara vid kapitel-/kollektionsbyte.
**Byggt (Opus, e57a835 + b7bb97d + 93bbd65), prodverifierat:** `productRowsPerPage` (chunkByVisualRows.js) mäter produktrader per sida UR sidbrytningens egna mått, med kapitelrubriken inräknad (ett kapitel börjar med en). `fitRows.js`: `fitLadder` (bildformat × kort per rad, minsta förminskning först, golv ≤ 4 per rad och bild ≥ 60 % av mallens höjd) + `nextFitStep`. Färsk import/generate/planToSnapshot sätter `fitRows: 'pending'`; DocumentPreview (bara redigeraren) tar ett steg i taget och mäter om. Når inget steg 3 rader: mallens layout tillbaka. Fynd: `productImageRatio` saknades i `formatSig` (formatbyte mättes inte om). 🔑 Väntan på ommätning måste bära sitt MÅL: en boolesk flagga fastnade på 'pending' i prod när redigeraren skrev tillbaka den sparade katalogen före ommätningen (e2e `överskriven mitt i`: röd utan fixen).
**Prodmätt Björk-roten (24 st, Nordic Minimal):** 2:3 @ 3 → 1:1 @ 3 (bild 343 → 229 px, 67 %), 2 → 3 rader per sida, **7 → 6 produktsidor**, COLLAB-sidan = rubrik + 9 produkter. Kvar att döma (Calle): Collabs 10:e produkt står ensam överst på nästa sida, följd av POSMA och ett tomrum till sidslut (vid kapitelbyte = tillåtet). Möjligt nästa kort: "ensam sista produkt" (änka) — dra med en rad till eller håll ihop kapitlets sista rad.
**Inte byggt:** "kategorin som meta-rad på kortet" när grupperingen uteblir. Kategorin står kvar i tabellen; om kortet ska visa den är ett eget beslut.


### Läge 2026-11-05
R0 live som andelsregel (60 %). Prodprov: toteme live 62,5 % vid 3/rad → 10 sidor för 24. Roten = rader per sida (Nordic Minimal 2). Beslut för Fable: mät sidor i stället, eller tätare form vid tunna kapitel.


---
id: design-pdf-export-quality-choice
status: todo
priority: P2
tags: [design-question, pdf, export, fable]
created: 2026-11-05
---
## Kvalitetsval vid export: Hög (standard, = förhandsvisningen) · Mellan · Liten fil
**Calle 2026-11-05:** "en fråga vid Export-läget som i sig kan komprimera bilderna, eller ge en quality L M eller H … erbjuda komprimering men utan att bilderna hamnar på konstigt sätt." Står på beslutet i `pdf-export-size-regressed`: STANDARDEN tummar aldrig på kvaliteten. Komprimering är hennes val, aldrig vårt.
**Mätt 2026-11-05 (Björk, 11 s, 4,42 MB, prod):**
- Upplösning är INTE vikten: i molnrenderingen var 17 av 32 bilder redan under 3 × visad bredd, 10 är redan JPEG (data:). Nedskalning till ~290 ppi gav bara −6 % (4,17 MB). Kod finns i git: f6519d7 + 416e4a3 + d710934 (`shopifySizedUrl` via CDN:ens `width=`, `__name`-shim för page.evaluate, lata bilder).
- Vikten är FÖRLUSTFRIA PNG med alfa (Shopify-packshots): 1,8 MB av 4,2 MB bilddata. Shopify CDN gör inte om PNG→JPEG (`format=` ignoreras).
- Uppskattat för "Liten fil": PNG→JPEG + ~200 ppi ≈ −1,5–2 MB (mät innan löfte).
**Frågor till Fable:** (1) Nivåer och namn: tre nivåer, två, eller en kryssruta "Mindre fil för mejl"? Säg utfallet: "Hög · ~4 MB · exakt som förhandsvisningen" / "Mejl · ~2 MB · bilderna något mjukare i tryck". (2) "Inte konstigt": platta ut en PNG bara när det som ligger bakom är EN enfärgad yta (läs närmaste förälders bakgrundsfärg); gradient, bild eller skugga bakom → PNG står kvar. Räcker det som garanti? (3) Ska förhandsvisningen kunna visa den valda nivån, så pariteten gäller även Liten fil? (4) Var: i Exportera-dialogen intill LADDA NER PDF, förvalt Hög. WOW-grinden: ersätter ingenting; är det ett andra steg eller en rad under knappen? (5) Mätning: vilken nivå väljs, och storlek per nivå.
**End user:** den som ska mejla katalogen kan få en lättare fil med ett klick och vet vad hon byter bort; den som ska trycka får alltid full kvalitet.
---
id: design-multi-currency-prices
status: todo
priority: P1
tags: [design-question, table, prices, ingest, fable]
created: 2026-11-05
---
## Priser i flera valutor: grundmodellen för tabellen, sedan importen
**Calles ord (2026-11-05):** "för en ny produlog användare som skapar allt från scratch i produlog, så vill vi kanske att denne skapar en priskolumn per valuta dom har? och börjar vi tillåta Parent kolumn nivåer, alltså grupperade kolumner (vilket diskuterats tidigare) så kan man ju enkelt Dölja låt säga en större grupp valuta kolumner? eller har vi smartare sätt att växla ifall det bara ska skrivas in växelkurser och avrundningsregler? det måste vara lika smidigt som för en erfaren excel användare som snabbt skapar olika priser i olika valutor, men samtidigt kunna både styras av växlings + avrundningsregler + manuella styrningar på cell nivå? ... när det är löst så låter vi detta även styra hur vår URL import hanteras med denna pris i olika valutor sparas i tabellen? ... ifall brands har egna excel/csv filer som dom laddar upp, så ska ju vårt system skapa identisk kopia, och kunna identifiera på smart sätt vad varje kolumn är för Typ osv"
**Underlag:** Goatlane-specen (tre handunderhållna valutaeditioner som glidit isär, "EURO" på SEK-omslaget; korten `ur-goatlane-*`), kolumngrupper (session 2026-08-18), kolumntyper/kolumndoktorn, och mätningen 2026-11-05 att Shopify Markets ger priserna per land via cookien `localization=<land>` (`ingest-price-currency-presentment`) — importen KAN alltså skörda flera valutor ur samma butik.
**Frågan till Fable:** kolumn per valuta vs baspris + regler (kurs, avrundning, manuella undantag per cell); grupperade kolumner; hur importen och CSV/Excel-uppladdning fyller modellen; Excel-paritet. Leverera en dom + kort, inget bygge.

---
id: design-name-products-vs-items
status: todo
priority: P3
tags: [design-question, copy, catalog, fable]
created: 2026-11-05
---
## Design → "Produkter / Produktinfo" eller "Items / Item info"?
**Calles ord:** "borde vi döpa om detta till Items istället? är det bredare universellt ... där produkter ju är vilka rader man vill inkludera i katalogen och Info är vilka kolumner man vill inkludera.. men detta är kanske för Nördigt och då är Items bättre, och Item info, eller Products som nu är?" Kör copywriter-skillen. Relaterat: filterlistan i samma panel är på engelska ("All Products", "Select All", "Search...") i en svensk app.

---

## ▶ OUTREACH-PILOTEN 2026-11-05 — fynd när Opus byggde Björk & Berries katalog åt Calle (mätt i prod)

---
id: ingest-price-currency-presentment
status: done
priority: P1
tags: [bugfix, ingest, prices, trust]
created: 2026-11-05
---
## Priserna i en importerad katalog är euro märkta som kronor — fel med en faktor tio
**Mätt 2026-11-05:** bjorkandberries.com (Shopify, `meta.json` currency SEK). Katalogen: Nomad Eau de Parfum 140 kr, Nostalgi-ljuset 69,98 kr, Candle Snuffer 165 kr. Butiken hämtad härifrån (Sverige): 1400, 750, 1600 SEK. Kvoten ≈ 1:9,7 på varje produkt = EUR. Hypotes: edge-funktionen `ingest-store` hämtar `/products.json` från en EU-region, Shopify Markets svarar med presentationsvalutan för besökarens land (EUR), medan valutaetiketten tas ur `meta.json` (butikens basvaluta). Två källor, två sanningar.
**Exakt fix (hypotes, mät först):** (1) mät vad edge-funktionen faktiskt får (logga en variants pris + ev. `Content-Language`/cookies) för en SEK-butik; (2) begär basvalutan explicit (Shopify: `?currency=SEK` eller cookie `cart_currency`/`localization`, alternativt `/products/<handle>.js` med `?country=SE`), eller (3) om priset inte går att få i basvalutan: märk med den valuta svaret är i, aldrig med meta.json:s. Paritetstest: frusen fixtur med EUR-svar + SEK-meta → katalogen säger EUR eller räknar inte om tyst.
**End user:** en grundare som ser sin egen katalog med 140 kr på en parfym för 1400 kr slutar lita på verktyget på första sidan.
**CTO:** blockerar varje utskick till nordiska Shopify-butiker; gäller sannolikt alla tidigare importer från Markets-butiker.
**✅ KLART OCH PRODVERIFIERAT 2026-11-05 (Opus, a56c4e6, edge deployad av Calle):** kaskaden hämtar `cart.js` parallellt med products/meta; säger kundvagnen en annan valuta än `meta.json` hämtas produkterna om med cookien `localization=<land>` (bara en landskod, valideras). Hjälper det inte märks priserna med den valuta de faktiskt är i. Prod: ingest-store på bjorkandberries.com gav `currency: SEK`, `notes: ["currency:refetched:SE"]`, Nomad 1400.00 (var 140). Omläst i Björk-varumärket med Ersätt: tabellen 1 400 kr, PDF:en 1 400 kr, och katalogens urval överlevde (radernas id:n behölls). Enhetstester `storeCurrency.test.js`. Kvar: gamla importer från Markets-butiker rättas först när butiken läses in igen.

---
id: catalog-exclude-product-is-document-data
status: done
priority: P1
tags: [bugfix, catalog, pdf, curation]
created: 2026-11-05
---
## Det finns inget sätt att varaktigt ta bort en produkt ur katalogen utan att radera raden
**Mätt 2026-11-05:** tabellens "Dölj markerade" (setRowsHidden, byggd 2026-06-03 för att städa TABELLvyn) påverkar inte katalogen alls: de tio dolda Björk-produkterna låg kvar i editorn och i PDF:en (sida 4 "COLLAB"). Katalogens eget filter "All Products" (`CatalogSidebar.jsx:713`) finns men är `useState` i `CatalogPage.jsx:274` (samma för kategorifiltren, rad 268): det överlever ingen omladdning och PDF-renderaren (färsk webbläsare) ser det aldrig. Samma klass som `grouping-is-document-data`: ett val som ser ut att gälla katalogen men bara lever i skärmen.
**Calles ord:** "du kan ju enkelt filtrera bort enstaka produkter vilket är hela syftet med verktyget också, det är ett sorts ICP use case."
**Formen avgjord av Calle 2026-11-05:** tabellen ska innehålla ALLT; vad som är med i katalogen väljs i Design → vänsterpanelen → Produkter (kategori eller enskild produkt). Tabellens "Dölj" är och förblir en tabellvy-funktion. Fixen: `documentStyles.productFilter` ({categories, collections, excluded}) via setDocumentStyle i CatalogPage, så editorn, delningslänken, PDF:en och ångra läser samma sak. Mallar sparar inte filtret och nollställer det inte. Ett filter vars värden inte finns i tabellen (rest från en tidigare import) ignoreras hellre än att tömma katalogen. e2e `catalog-exclude-persists.spec.js` (röd på gammal kod).
**✅ PRODVERIFIERAT 2026-11-05 (c7679a3):** Björk & Berries på Calles konto, tio produkter bortvalda i Design → Produkter → All Products: borta ur förhandsvisningen direkt, borta efter omladdning, och PDF:en (11 sidor, 4,4 MB) har 0 träffar på Formbart/Ornament/Gift Bag. **Kvar (nytt fynd):** filterlistans text är engelska i en svensk app ("All Products", "Select All", "Search...", "No matches" i FilterDropdown.jsx).
**End user:** den som rensar bort julhängen och presentpåsar ur sin katalog ser dem inte dyka upp igen i PDF:en hon skickar.

---
id: pdf-export-size-regressed
status: done
priority: P2
tags: [pdf, export]
created: 2026-11-05
---
## PDF:en blev 5,0 MB för 12 sidor (var 0,9 MB efter 2026-11-03)
**Mätt:** Björk & Berries, 12 sidor A4, 5 046 005 byte, Shopify-bilder i full upplösning. Som bilaga i ett kallt mejl är det tungt. Mät om kompressionen från 11-03 gäller alla bildvägar (omslag, kapitelbilder) eller bara produktkort.
**Mätt 2026-11-05 (Opus, katalog.pdf 4,4 MB, `pdfimages -list`):** JPEG-vägen från 11-03 håller (JPEG bäddas in som den är), men 1,8 MB av 4,2 MB bilddata är FÖRLUSTFRIA PNG:er (Shopify-packshots med alfa: 768–1 600 px, 382 ppi i ett kort som visas 171 px brett), och JPEG:er bäddas in i källstorlek (omslaget 4 000 px, Smudge 2 250 px). Shopifys CDN gör inte om PNG till JPEG (`format=` ignoreras) men skalar efter `width=` både på cdn.shopify.com och butikens /cdn/shop/ (2 250 → 600 px: 221 → 35 kB).
**Byggt:** `render-pdf` kör `shrinkShopifyImages` före utskrift: varje Shopify-bild > 1,25 × (3 × visad bredd) hämtas om i 3 × visad bredd (~290 ppi), original kvar vid fel. Provat i Björk-katalogen i debug-Chrome: 16 bilder omhämtade, 0 trasiga. Enhetstester `pdfShopifyImages.test.js`. Andra bildvärdar än Shopify är orörda (ingen generell resizer utan CF Image Resizing, se `pdf-print-image-quality`).
### Läge 2026-11-05 (prodmätt, 9d832cd)
Nedskalningen är live men gav bara **4,42 → 4,17 MB**. `X-Produlog-Shrunk` på Björk: `5 {small:17, host:10 (data:-JPEG), hidden:0}`. I molnrenderingen är korten bredare än i editorn, så 768 px-PNG:erna ligger UNDER taket (3 × visad bredd); de är inte överstora, de är FÖRLUSTFRIA. Min ppi-läsning ur `pdfimages` överskattade.
**🔑 Fällor på vägen:** (1) wranglers keepNames lägger in `__name(...)` i källtext som skickas till `page.evaluate` → ReferenceError i sidan, tyst svald; shim i uttrycket. (2) eslint IGNORERAR `functions/`, så en nästlad template literal gick genom pre-commit och fällde Pages-bygget (1d1d514, prod stod kvar). Kör `node --check` + `npx wrangler pages functions build` före push av functions/.
**⛔ BESLUT Calle 2026-11-05: kvaliteten tummas inte på, och exporten ska vara i paritet med förhandsvisningen.** Ingen nedskalning, ingen PNG→JPEG-utplattning, ingen omkodning som ger PDF:en färre pixlar eller annan bild än /preview. Nedskalningen (f6519d7…9d832cd) är REVERTERAD. ~4 MB för en bildtung katalog accepteras (Gmail-gräns 25 MB). Storleksarbete framåt får bara vara FÖRLUSTFRITT (t.ex. samma bild inbäddad en gång, inte en gång per sida). JPEG-Accept från 11-03 står kvar: den ger källans egen JPEG i stället för WebP, alltså samma bild.

---
id: pdf-filename-strips-nordic-letters
status: todo
priority: P3
tags: [pdf, i18n]
created: 2026-11-05
---
## Filnamnet blir "bj-rk-and-berries-….pdf"
`buildFilename` i `ExportDialog.jsx` ersätter allt utanför a-z0-9 med bindestreck. Translitterera å/ä/ö/ø/æ (→ a/a/o/o/ae) före. En nordisk grundare ser sitt namn stympat i filen hon vidarebefordrar.

---

**Övriga observationer (inga egna kort, hör till befintliga):**
- Importen tar butikens 24 NYASTE produkter (julhängen, presentpåse) och ignorerar sökvägen: `bjorkandberries.com/collections/eau-de-parfums` ger samma 24 som startsidan (`storeOriginFromUrl` behåller bara origin). Hör till kortet "Katalogen öppnar med butikens NYASTE produkt". Butiken har 21 Eau de Parfums; katalogen fick en.
- Kapitel per produkttyp med 14 produkter gav 8 kapitelsidor, flera med EN produkt på en hel sida (Eau de Parfums). Tunn data borde landa i en form som smickrar den (kortet "Formen väljs av skörden").
- Kontaktraden på omslaget upprepar samma handtag tre gånger (@bjorkandberries på instagram, tiktok, pinterest).

## ▶ MEDLEMMENS BUTIKSIMPORT SKRIVER ÖVER UTAN ATT FRÅGA 2026-11-05 — hände på Calles konto

---
id: tbl-member-url-import-asks-target
status: done
priority: P1
tags: [bugfix, ingest, dataloss, member]
created: 2026-11-05
updated: 2026-11-05
---
## Tabellmenyns butiksimport ersatte Goatlanes 24 rader utan fråga, och medlemmen har ingen ångra-knapp
**Hände i prod 2026-11-05 (Opus, outreach-piloten):** inloggad som Calle, aktivt varumärke GOATLANE (24 rader). LÄS IN / SPARA → "Från butik / feed-adress…" → bjorkandberries.com → Tillämpa. Ingen fråga om var importen skulle landa: `ImportFromUrlDialog.jsx:124` kör `importData` rakt i det aktiva varumärket och cloud-synken sparade det. Valrutan `ingestTarget.needsTargetChoice/targetOptions` (Lägg till · Ersätt · Nytt varumärke) är bara inkopplad i `BrandIngestOverlay` — samma "två dörrar, två sanningar" som `tbl-in-app-store-import-own-brand`, som bara stängdes för gästen.
**Andra hålet:** `IngestUndoBar` monteras bara i `DemoBanner`. En medlem har ångra-kopian på disk (`pl-ingest-undo`) men ingen knapp.
**Räddat:** ångra-kopian kördes med `restoreIngestSnapshot` från lokala dev-servern (samma Supabase), efter att appen laddat klart (första försöket skrevs över av molnets hydrering). `user_data` för teamet bär åter "Tour Edition Navy" (08:12 UTC), prod-fliken verifierad efter att dess lokala ws-nycklar rensats.
**Exakt fix (hypotes, mät först):** (1) ImportFromUrlDialog: `needsTargetChoice({token:'ingestProducts', rowCount: rows.length, isGuest})` före `importData`, samma val och samma `NEW_BRAND`-väg som overlayn; förval Lägg till. (2) Montera `IngestUndoBar` i appens verktygsrad för medlemmar. (3) e2e: medlem med rader → importen frågar, Ersätt kräver radantalet, Nytt varumärke lämnar källvarumärket orört.
**End user:** den som läser in en ny butik på sitt konto förlorar inte längre sin befintliga katalog utan förvarning, och kan ångra.
**CTO:** dataförlust på den yta som betalar, och den är tyst. Blockerar outreach-pilotens import från Calles konto.
**✅ KLART 2026-11-05 (Opus, afd2c99), prodverifierat på Calles konto:** samma gest (Goatlane aktivt, 24 rader, bjorkandberries.com) gav nu frågan med "Ett nytt varumärke" förvalt (annan butik än varumärkets sajt), bytet laddade om, `PendingImportRunner` körde importen efter `synced`, ångra-raden syntes. `user_data`: "Björk and Berries" 24 rader, Goatlane-teamet orört (08:12). Utbrutet: `src/lib/applyStoreImport.js` (en skrivväg för dialogen och efter-omladdningen). Enhetstester `applyStoreImport.test.js`; e2e saknar medlemsinloggning, därav prodprovet. Kvar, ej gjort: overlayn har fortfarande `canCreateBrand: false`.

---

## ▶ DEMOVARUMÄRKENA EFTER EN BUTIKSIMPORT 2026-11-03 — Calles fynd, Fable-dom, mätt i prod

---
id: demo-pick-after-import-skips-the-seed
status: done
priority: P1
tags: [bugfix, demo, ingest, wow, guest]
created: 2026-11-03
updated: 2026-11-03
---
## Demovarumärkena visar bokstavscirklar och fel produkter efter en butiksimport: gäst-claimen från importen stoppar demoseeden

### ✅ KLART 2026-11-03, live 18a62c8, verifierat i prod med en riktig import

**Två rötter, inte en.** Receptet nedan höll för den första (d3d80c9, `claimGuardsActiveSpace()` i
`guestClaim.js`). Prodverifieringen efter deploy hittade den andra: Maja seedades med alla bilder,
men sidhuvudet sa "byredo.com". Butiksimporten skriver sin design i demots OPREFIXADE utrymme innan
den får eget prefix, och `buildSeedDocAndPages` byggde demots stilar ovanpå `cps.documentStyles`.
Fix 18a62c8: gästens demoval startar från `defaultDocumentStyles` och nollar källboken
(`brandSources`). Medlemsvägen `loadSampleIntoWorkspace` är orörd.

**Test:** `tests/unit/demoPickAfterImport.test.js` kör riktiga stores mot hela diskläget efter en
import. Fäller 4b5288f och halvfixen d3d80c9, grön på 18a62c8. Ett första utkast av testet var
grönt även på halvfixen: diskdatat saknade `specialPages`/`pageOrder`, så storen läste aldrig
disken. Bevisa alltid att testet fäller den gamla koden.

**Prod, isolerad kontext:** byredo.com via gästdörren (24 produkter, claim skriven) → bannern →
Maja 4 sidor 8/8 produktbilder · Nordbrenn 6 sidor 8/8 · Argile 3 sidor 8/8, ingen byredo-rest i
text eller bild → tillbaka till "Din butik · byredo.com": 7 sidor, 25 bilder, inga demobilder.

**Nytt fynd, separat:** 2 av byredos bilder är `https://www.byredo.com/cdn-cgi/image/format=auto`
utan bildsökväg, alltså trasiga. Importens bildskörd tar Cloudflare-bildproxyns prefix utan själva
filen. Inte demot. Värt ett eget `ingest-*`-kort när någon tittar på byredo nästa gång. **→ Fixat 2026-11-04 under `chapter-image-broken-vanbruun` (`splitUrlList`).**

**Symptom (Calle 2026-11-03, inkognito som gäst):** "mina demo projekt visar inga produktbilder" och
följer inte sin mall. Han hade kört URL-importer i samma inkognitofönster först.

**Mätt i prod (4b5288f) 2026-11-03:**
- Färsk isolerad kontext utan import: alla tre (Maja 4 sidor, Nordbrenn 6, Argile 3) renderar omslag,
  kapitel och alla 8 produktbilder ur `/demo-assets/<brand>/`. Alla filer svarar 200 image/jpeg. Felet
  finns alltså inte i seedarna, bilderna eller CDN:et.
- Samma kontext med en gäst-claim på disk (`pl-guest-claim` med `workspaceId: guest-…` och rader under
  `ws-guest-…-produlog-data`, exakt vad en butiksimport lämnar), sessionStorage `produlog-demo-brand=maja`,
  ladda `/demo/catalog`: bannern säger "Maja Linen Studio" men katalogen är **8 sidor bokstavscirklar**
  med "Green Pepper Hand Wash" m.fl. (det gamla `sampleData`-fallbacket ur `useTableStore.js:2`),
  titeln "Namnge din katalog", ingen mall, inget omslag, 0 bilder. Rensa claimen och ladda om: Maja är
  tillbaka med 4 sidor och 11 bilder.

**Roten, fil:rad:**
1. En butiksimport skriver claimen: `useTableStore.js:922` → `markGuestWork('import')`
   (`guestClaim.js:68`) med `workspaceId` = det egna varumärkets prefix. Sedan 2026-11-01 lever den
   **30 dagar** (var 24 h), så ett enda importförsök gör felet "permanent" i den webbläsaren.
2. Att välja ett demovarumärke i bannern (`DemoBanner.jsx:73`) kör `leaveGuestBrand()` + sessionStorage
   + reload. Claimen rensas BARA på "Återställ demodata" (`DemoBanner.jsx:64-65`), inte vid demobyte.
3. Reloaden går via RESTORE-vägen `enterGuestMode(saved, { keepExistingWork: true })`
   (`DemoPage.jsx:165`), och vakten `useWorkspaceStore.js:105`
   `if (opts.keepExistingWork && (getGuestWorkspaceId() || hasClaimableGuestWork()))` returnerar tidigt:
   `hasClaimableGuestWork()` (`guestClaim.js:116`) hittar claimen OCH raderna, fast under det EGNA
   varumärkets prefix, medan vi nu står i demots oprefixade utrymme. Inget seedas: tabell, profil,
   bilder och katalog blir vad modul-init hydrerade ur tomma basnycklar = sample-fallbacket.
   Demons `/demo`-väljare (`DemoPage.jsx:307`) tar PICK-vägen utan flaggan och går därför bra; det är
   bara bannerns dropdown efter en import som faller. Vakten skrevs när importer låg oprefixat
   (`demo-save-loses-the-work`); sedan `ingest-url-into-own-brand-not-over-demo` skyddar den fel utrymme.

**Fix (minsta steget, en rad + test):** claimen skyddar det utrymme den ligger i, inte alla.
I `useWorkspaceStore.js:105`, byt villkoret till

    const claim = readGuestClaim();
    const claimGuardsThisSpace = hasClaimableGuestWork()
      && (claim?.workspaceId || null) === (getGuestWorkspaceId() || null);
    if (opts.keepExistingWork && (getGuestWorkspaceId() || claimGuardsThisSpace)) {

(`readGuestClaim` finns redan, `guestClaim.js:96`; importen på rad 96 i storen är dynamisk, lägg till
namnet där). Då: eget varumärke aktivt → oförändrat (id:t räcker). Demo efter import → claimen pekar på
`guest-…`, vi står på `null` → ingen match → seed-vägen, som också kör `clearGuestClaim()`
(`useWorkspaceStore.js:116`). ⚠️ Det sista betyder att en gäst som bytt till ett demo och SEDAN
registrerar sig inte adopterar sin import. Det är dagens beteende också (claimen rensas vid varje
PICK), så ingen regression, men säg det i kortets utfall. Legacy-claim utan `workspaceId`
(CSV i demots eget utrymme) matchar `null === null` och skyddas som förut.

**Test:** `tests/unit/guestClaim.test.js` / `guestClaimNamespace.test.js` får ett fall: claim med
`workspaceId: 'guest-x'` + rader under prefixet, `getGuestWorkspaceId()` = null,
`enterGuestMode('maja', { keepExistingWork: true })` → tabellen är Majas 8 rader, folders = seedens.

**Verifiera i prod efter deploy:** inkognito → `/demo` → butiks-URL (gästkvoten räcker, 10/dygn) →
bannerns dropdown → Maja → produktbilder + Warm Sand-mallen; sedan Nordbrenn, Argile. Sedan dropdown →
det egna varumärket → importen står kvar med sina bilder.

**Lindring för Calle nu, utan deploy:** dropdownen "Demovarumärke" → "↺ Återställ demodata" (rensar
claimen). Eller ett nytt inkognitofönster utan import.

**Grinden:** rör inte förstavyn, PLG ej tillämplig. Skyddsräcke 1: additivt, ingen ny mekanism.

## ▶ GÄSTENS KATALOG SKA TAPPA HAKAN 2026-09-07 natt — Calles beslut

Calle: *"Jag visar hellre en uber snygg katalog från start även för guests, som får dom att tappa
hakan lite, med Brand Story, Collection page, Fonts osv. vi klipper ju ändå på antal produkter,
och kommer alltid vara andra justeringar som användare/gäster vill göra, som ska kräva inloggat
konto ändå, så är inte orolig där."*

**Beslutet upphäver frågan om gästen ska få mindre.** Taket på 24 produkter är grinden; skörden är
det inte. Korten nedan är vad som faktiskt återstod, mätt.

---
id: back-page-shows-harvested-contact
status: done
priority: P1
tags: [bugfix, ingest, wow, plg]
created: 2026-09-11
---
## Baksidan visar inte kontaktuppgifterna vi redan skördat — flaggorna tänds bara på framsidan
**Calle 2026-09-11** (goatlane, baksidan tänd för hand): *"en default Backpage måste väl ha
contact info också? … vi kanske inte har det bara."* Vi HAR det. Efter skörden ligger websiteUrl,
instagram, facebook, tiktok och linkedin i profilen. `adoptSiteStoryAndContact` slår på
`coverFields` bara för `page_front`; `page_back` har samma flaggsystem (`CoverContactBlock`,
`coverContactGroups`) men flaggorna föds `false` och ingen tänder dem. Samma defektklass som
2026-09-04/07: hämtat, aldrig visat.

Dessutom tänder ingen kodväg baksidan efter import. `specialPagesForImport` säger "en färsk
profil har inga kontaktuppgifter", vilket var sant före 2026-09-07 och inte längre är det.

**Dom (Fable 2026-09-11):** riktigt före påhittat, och påhittat ALDRIG i dokumentet. Goatlane
är ett riktigt varumärke och katalogen går till inköpare; ett låtsat telefonnummer under hans
logga är det enda här som kan bli pinsamt. Saknade fält (telefon, adress) visas inte, och
kontrollerna för att fylla dem finns redan i Varumärke. Demovarumärkena är påhittade och får
fortsätta bära påhittade uppgifter.

**Bygg:** (1) tänd samma flaggor på `page_back` som på `page_front` i steg 2 av
`adoptSiteStoryAndContact`; (2) tänd `page_back` i steg 3 när `fresh` och minst ett kontaktfält
skrevs (samma grind som Brand story-sidan); (3) uppdatera kommentaren i `specialPagesForImport`.
Aldrig destruktivt: bara tomma flaggor slås på, en släckt sida tänds bara vid `fresh`.
PLG: ytan är baksidan i SIDOR; gesten är befintliga flaggor i Varumärke → Kontakt.
Test: unit på `adoptSiteStoryAndContact` som kräver flaggor på BÅDA omslagen + tänd baksida.

done: 2026-09-11 — steg 2 tänder flaggorna på `page_front` OCH `page_back`; steg 3 tänder baksidan vid
`fresh` när minst ett kontaktfält skrevs. Inga nya kontaktuppgifter eller `fresh: false` → baksidan
rörs inte. Testets `resetPages` nollar nu även flaggorna (de läckte mellan testerna). 904 unit.

---
id: profile-email-field
status: done
priority: P2
tags: [ingest, plg, mallparitet]
created: 2026-09-11
---
## Butikens e-post når aldrig katalogen — profilen saknar fältet, omslaget objektet, servern texten
**Mätt 2026-09-11:** goatlane skriver `begoat@goatlane.com` som REN TEXT i sidfoten på varje
sida. `functions/api/site-story.js` letar JSON-LD `email` och sedan `mailto:` — hittar inget och
svarar `email: ""`. Även om den hittat den: `useProfileStore` har inget e-postfält och
`COVER_SOCIAL_OBJECTS` inget e-postobjekt, så `adoptSiteStoryAndContact` har ingenstans att
skriva den. Tre hål i rad, och Calles ursprungliga önskan 2026-09-04 var uttryckligen
"contact/order-mejl".

🔑 **Fälla, mätt:** goatlanes `/policies/contact-information` innehåller
`mailto:customercare@net-a-porter.com` (kopierad policymall). Vi läser inte policysidor i dag,
men regeln måste rangordna e-post på SAJTENS EGEN domän först och främmande domän sist, annars
skriver vi en annan butiks kundtjänst på hans baksida den dag vi läser en sida till.

**Bygg:** profilfält `email`; kontaktobjekt `{ source: 'email', label: 'E-mail', icon: 'email' }`
i `COVER_SOCIAL_OBJECTS` (eller egen företagsrad; avgör på plats så `socialDisplay` inte ljuger);
synlig kontroll i Varumärke → Kontakt (Handarbetsgrinden: ingen ny panel, bland syskonen);
servern matchar även bar text `user@domain`, filtrerar junk, rankar samma domän → hello/order →
contact/support → övrigt; klienten skriver via `writeIfEmpty('email', …)` och tänder flaggan på
båda omslagen. Delningslänk + PDF-parity: fältet ska följa `shareCatalog`-payloaden som övriga
kontaktfält. Test: server-unit med goatlanes sidfot (ren text) och policysidan (främmande domän).

done: 2026-09-11 — profilfält `email` (persist, init, reset, seed-listan), kontaktobjekt bland kanalerna
(ikon, `socialDisplay` skriver adressen rakt av), rad i omslagets inspektor via `COVER_SOCIAL_OBJECTS`
(Handarbetsgrinden: på objektet, bland syskonen) och i Profil → Kanaler. Servern: `pickEmail` läser
mailto, ren text och Cloudflares `data-cfemail`, skript bort, egen domän före främmande, hello/order
före contact/support. Kört mot goatlanes riktiga HTML: `begoat@goatlane.com`, även från policysidan
där net-a-porter står.

🔑 FYND PÅ VÄGEN, fixat i samma commit: delningslänkens profil bar INGA kontaktfält (varken webb,
kanaler eller adress). `ShareViewer` slår ihop snapshoten med mottagarens lokala profil, så en
mottagare utan Produlog såg inget kontaktblock, och en mottagare MED profil såg sin egen webbadress
på någon annans katalog. Ägaren märkte inget: hennes lokala profil fyllde luckan.
`sharedContactProfile` (coverObjects.js) bär nu varje kontaktnyckel, värdet bara när ett tänt
omslag visar fältet. Samma i `planToSnapshot`, paritetstestet grönt. 930 unit.

---
id: collection-page-from-shop-collection
status: done
priority: P2
tags: [ingest, wow, grouping, plg]
created: 2026-09-11
---
## Collection-sidan fylls av butikens egen mest framhävda kollektion — handlarens ord, inte våra
**Calle 2026-09-11:** *"Collection Page funkade inte förresten på Goatlane.com … måste bara vara
någon slags relevant miljöbild väl på sådan sida."* Sidan släcks korrekt av
`pruneEmptySpecialPages` eftersom importen aldrig fyller `seasonTitle/seasonImage`
(`ur-goatlane-empty-collection-page`). Men butiken HAR innehållet:

**Mätt:** `goatlane.com/collections.json` ger 50 kollektioner med handlarens egna beskrivningar
(alfabetiskt sorterade, ingen kurateringsordning). Startsidans navigation länkar
`/collections/the-contour-collection` 11 gånger, `golf-sneakers` 7, `bestsellers` 5 — det är
butikens egen rangordning. The Contour Collection: 21 produkter, beskrivning "Inspired by the
natural contours of the golf course…". Ingen kollektion har egen bild, men sajtavläsningen ger
redan 8 miljöbilder (lookbook-serien) och `dedupeSiteImages` finns för att inte ta omslagets.
Ungefär hälften av kollektionerna är interna (`Siblings *`, 2–3 produkter, tom beskrivning).

**Dom (Fable 2026-09-11):** deterministiskt urval, 0 credits, aldrig påhittad text. Rangordning:
navigationsfrekvens på "/" → har beskrivning (≥ 60 tecken) → produktantal i [3, 60]. Uteslut
generiska handles (`all`, `all-products`, `new-arrivals`, `bestsellers`, `best-sellers`, `sale`,
`*-sale-*`, `black-week`, `gift-cards`, `latest-news`). Skriv `seasonTitle` = kollektionens
titel, `seasonDescription` = första två meningarna (HTML strippad via `stripHtml`),
`seasonSubtitle` tom (ingen gissad säsong), `seasonImage` = bästa miljöbild som omslaget inte
tog. Tänd `page_season` bara vid `fresh`. Finns ingen kvalificerad kollektion: sidan förblir
släckt, exakt som i dag. En Kaisa-skriven rubrik i demoseedens stil ("Long days, slow cloth.")
är en opt-in-förfining SENARE (skyddsräcke 2), inte grundläget.

**Var:** `supabase/functions/ingest-store` hämtar redan `products.json` + `meta.json`; lägg
`collections.json` + navräkning på "/" i samma Shopify-gren och returnera `collections[]`
(WooCommerce: `wc/store/v1/products/categories` i en senare vändning). Urvalet bor på klienten
(`src/agent/sourceAdapters/storeProducts.js` eller nytt `siteCollections.js`), rent och testat
mot goatlanes riktiga svar som fixture. Skrivningen via `afterImport` med `writeIfEmpty`-vakten.
PLG: ytan är Collection-sidan i SIDOR; gesten är befintliga fält i Varumärke → Kollektion.

done: 2026-09-11 — 🔑 PLATSEN BYTTES mot kortets förslag: `functions/api/site-story.js`, inte
`ingest-store`. Site-story har redan startsidans HTML (navräkningen är gratis), deployas med en vanlig
push (ingest-store kräver en separat Supabase-deploy), och dess svar skrivs av
`adoptSiteStoryAndContact` i BÅDA dörrarna med `fresh`-grinden redan på plats. Servern:
`shopCollections` parar `/collections.json` med `collectionNavCounts` (fulla adresser och språkprefix
räknas), `collectionDescriptionText` skalar beskrivningens egen `<h5>`-rubrik och sätter tillbaka
mellanslaget i "heritage.Engineered". Klienten: `pickShopCollection` (src/lib/siteCollections.js).
Kört på goatlanes riktiga data → Contour Collection, två meningar ur handlarens egen text.
Bilden: kollektionens egen, annars en av sajtens miljöbilder som omslaget inte bär. Landar bilderna
EFTER texten fyller `rememberSiteImages` i den, men bara på en titel vi skrev (källboken:
`collection` ≠ user/seed). Källboken fick orden `collection`, `collectionText`, `collectionImage`.
WooCommerce (`wc/store/v1/products/categories`) återstår. 946 unit.

---
id: chapter-image-from-chapter-products
status: done
priority: P2
tags: [ingest, wow, grouping, plg]
created: 2026-09-11
---
## Overlay/Editorial/Full page blir en helsvart ruta efter URL-import — kapitlet har ingen bild, och panelen säger ON ändå
**Calle 2026-09-11** (goatlane, Main category style → Overlay): *"den blir då bara helfärgad
svart … Editorial, Full page också bara hel svart … saknar Overlay tonade känslan. Bugg eller
intentional?"*

**Mätt:** avsiktlig fallback, dålig upplevelse. `CategoryHeader.jsx` ritar gradienten BARA över
`categoryImage`; utan bild målar overlay/editorial/full-page `backgroundColor: headerBg`
(nordic-minimal: #1a1a1a). Bilden kommer från kategoritabellen (`categoryImages[catKey]`,
CatalogPage:1322) eller bildbiblioteket (`imageLookup.getCategoryImage`), och en URL-import
fyller inget av dem. Demovarumärkena har Pexels-kategoribilder i seeden, därför ser Overlay
tonad ut där. Inspektorn visar SHOW IMAGE: ON utan bild att visa — samma klass som
"kryssrutan som ljuger" (2026-08-27).

**Dom (Fable 2026-09-11):** två saker, båda additiva.
1. **Seeda kapitelbilden ur kapitlets egna produkter vid import**, deterministiskt: samma regel
   som omslaget (`pickCoverImage`: miljöbild via mood-hint före packshot), men begränsad till
   kapitlets rader; `lifestyleBand.js:94` gör redan kapitel→bild-uppslag med rollen `lifestyle`.
   Skriv till kategoritabellen via befintlig store-action, bara där fältet är tomt. Då kommer
   tonen tillbaka i alla tre stilar utan ny renderarkod. Hon byter bilden i Data som förut.
2. **Panelen säger sanningen:** när kapitlet saknar bild visas SHOW IMAGE som "ingen bild"
   med länken till Data, inte som ON. Ingen ny panel, samma rad.
Inte i domen: en ny fallback-tonning utan bild. Helfärg utan bild är ett ärligt läge; problemet
är att bilden saknas, inte att fallbacken är fel.
PLG: ytan är GRUPPERA EFTER/kapitelstil-panelen; gesten finns (SHOW IMAGE + Data-länken).
Test: unit på seedningen (miljöbild vinner, packshot annars, tomt kapitel rör inget, befintlig
bild skrivs aldrig över). Design-lint-fixturen `nordbrenn-nordic-minimal-chapters` kan få
overlay som variant när seedningen finns.

done: 2026-09-11 — 🔑 ROTEN VAR SMALARE ÄN KORTET: direkt efter en gästimport HAR kapitlen bild,
ur bildbiblioteket (`mirrorCsvImagesToLibrary` + auto-detect av kategorimappen). Efter en OMLADDNING
är biblioteket borta (bara "Templates (example folders)" kvar, mätt lokalt), och varje kapitel faller
på bandfärgen. Produktkorten överlever för att de faller tillbaka på tabellens URL:er; kapitlen hade
ingen sådan fallback. Calles import 08:54, svart Overlay 12:37 — samma mönster.
Fix: `pickChapterImages` (coverCandidates.js, ren) skriver till KATEGORITABELLEN, som persisterar.
Rangordning mätt visuellt på goatlane: miljöbild → bild ur annan kolumn än hjältens (detaljbilden,
upprepar inget kort) → hjältebild → omslagets bild sist. Samma plan i alla tre dörrar:
`buildCatalogPlan.chapterImages` → `applyCatalogPlan` (gäst) · `planToSnapshot` (MCP, paritetstestet
kräver nu icke-tomma kapitelbilder) · `seedChapterImages` i `finishImport` (inloggad). Biblioteket
vinner fortfarande när det finns (CategoryHeader-ordningen orörd). Panelen: `elChapterNoImage`
under VISA BILD när kapitlet saknar bild i båda källorna; tiger när etiketten inte matchar ett
rått värde (översatt variant) hellre än att gissa. 914 unit · 30/30 conductor · 13/13 design-lint.

---
id: guest-claim-drops-harvested-contact
status: todo
priority: P2
tags: [bugfix, growth, ingest]
created: 2026-09-11
---
## En gäst som sparar sin katalog tappar skördens story, kanaler, e-post och adress
**Mätt 2026-09-11 (kodläsning, inte körning):** `guestClaim.js` flyttar bara
`CLAIMABLE_PROFILE_FIELDS = ['brandName', 'companyName', 'websiteUrl', 'seasonTitle']` in i det nya
kontot. Smalheten är avsiktlig: demovarumärkenas påhittade identitet (Majas Instagram) får inte
följa med in i ett riktigt konto. Men sedan 2026-09-07 skördar gästdörren butikens riktiga story,
kanaler, e-post och adress, och de följer inte med. Baksidan som `back-page-shows-harvested-contact`
nyss fyllde blir alltså tom igen i samma ögonblick som gästen konverterar.

**Fix-riktning:** källboken finns redan. `brandFieldSources` vet vilka fält som kom från en `url`-källa
och `isSeedOwned` vilka som är demots. Flytta fält vars källa är `url` (eller `user`), aldrig seedens.
Mät först i en riktig claim-körning vad som finns i gästnyckeln.

---
id: ur-goatlane-market-editions
status: todo
priority: P3
tags: [user-research, wholesale, ingest, strategy]
created: 2026-09-11
---
## Fyra handunderhållna valutaeditioner som glidit isär (föll som smärtstillare 16:48 samma dag)
**Källa:** `specs/anvandarfeedback-gustav-goatlane-2026-09-11.md`. Gustav (Goatlane) skickade sin
linesheet 26/27 i USD, GBP och SEK; en EUR-edition finns också. Samma bok, fyra kopior, uppdaterade
för hand av designern.

**Mätt i filerna, inte läst:** SEK-omslaget säger **"EURO"**. Contour Orange/Green/Beige i SEK säger
**"Wholesale price: 100 EUR · RRP: 2395 SEK"**, två valutor på samma rad. USD har 43 sidor, GBP 41:
GBP har "Embossed Monogram" där USD har Suede + Crocs, och "Goat Technology" ligger på olika plats.
Storlekssystemet byter med editionen (US 6–15 / UK 4.5–14 / EU 36–48). Gustav själv: *"Tror inte
detta är våra senaste priser."* Han vet inte vilken av fyra PDF:er som bär rätt pris.

**Domen (Fable 2026-09-11):** en edition är en MARKNAD, inte en valuta: (valuta, storlekssystem
som leder, produkturval, säljkontakt). Smärtan är inte att göra katalogen utan att hålla fyra kopior
i synk vid varje säsong och prisändring. Det har ett datum (säsongssläppet) och ett mätt utfall (fel
valuta på omslaget). Detta är det ögonblick intervjukitet §6 letade efter.

**SVAR 16:48 (Gustav):** *"Kille som heter Fabian som gör det. Nu när mallen är satt tar det ingen tid
skulle jag säga om inte priserna ändras hos leverantör. Ofta är det lite uppdaterade brand looks som
läggs in. Alla ÅF är rätt förstående om något fel skickas."* Felen är verkliga, ingen får ont.
**P1 → P3, vitamin.** Mätningen sparas; bygg-riktningen nedan står kvar som riktning, inte som plan.
Det som ändras varje säsong är bilderna, inte priserna → `ur-goatlane-lookbook-interstitials`.

~~**Fråga först (Gustav/Ellen):** hur många timmar tog de fyra editionerna? Vem? När nådde senast ett
fel pris en återförsäljare, och vad hände? Svaren skrivs in i `specs/intervjuer/2026-09-11-goatlane.md`
INNAN något byggs.~~

**Bygg-riktning (om det någonsin blir aktuellt):** editioner som dokumentdata ur EN källa. Datat bär flera prispar
(Shopify Markets / prislistor per valuta, eller kolumner "Wholesale USD", "RRP USD", "Wholesale GBP"…);
katalogen har en aktiv edition som styr vilka priskolumner som renderas, vilket storlekssystem som
leder, kontaktblocket (Jason för USA, Jamie för UK) och omslagets valutarad. Export/delningslänk per
edition. `fable-4-linesheet-mode` (priceMode per länk) är fröet: editionen generaliserar det från
"retail eller wholesale" till "vilken marknad". Skyddsräcke 1: manuellt läge orört, en katalog utan
edition renderar exakt som i dag.

**End user:** Ellen byter pris EN gång; fyra PDF:er är rätt samtidigt. Gustav vet vilket pris som
gäller.

---
id: ur-goatlane-family-page-atoms
status: todo
priority: P2
tags: [user-research, wholesale, grouping, catalog]
created: 2026-09-11
---
## Linesheetens atomer sitter på två nivåer: familjen (kollektionen) och varianten
**Mätt (Goatlane linesheet, 17 produktsidor):** varje sida är EN familj med gemensam beskrivning,
materialrad ("62% Polyester, 31% Pima Cotton / Made in Peru"), **storlekstabell** (US/EU/KR/UK eller
S–XXL), **MOQ** ("TOTAL MOQ: 24 · MOQ 8 PER COLOR"), **förpackning** ("sold in packs of six"),
prisvillkor ("EXW PRICING") och säsong ("FW26/SS27"). Under den 2–3 kolumner varianter: färg,
färgprick, material, storleksintervall, **Wholesale fetstilt + RRP litet på SAMMA rad**, och
"Sold in 6-pack: 54 USD" för förpackade varor.

**Familjerna är hans Shopify-KOLLEKTIONER** (the-contour-collection, tour-classic-collection, suede),
inte `product_type` (Sneakers). Kapitlet i en linesheet är kollektionen; produkttypen är
innehållsförteckningens nivå. Det besvarar `ur-chapter-order-is-publish-date`: katalogen ska öppna
med den kollektion butiken själv lyfter (navräkningen i `collection-page-from-shop-collection`
har redan signalen), inte med nyast publicerade produkt.

**Vad Produlog har:** variantnivån (kolumner), kapitlets beskrivning + bild, grossistpris per
delningslänk (ETT prisläge åt gången), tom orderkolumn. **Saknas:** familjefält på kapitlet
(storlekstabell, MOQ, förpackning, villkor, säsong), dubbelpris på raden, kapitel = kollektion.

**Dom:** familjefälten bor på KAPITLET (`specs/kapitel-som-ankare-2026-08.md`), som beskrivningen
redan gör; ingen ny datamodell för varianterna. Dubbelpriset är en visningsregel i kortet/raden
(grossist fet, RRP liten) när båda kolumnerna finns och länken är i linesheet-läge. Kollektion som
kapitelnyckel: Shopify-intaget bär `collections` sedan 2026-09-11; en "Kollektion"-kolumn per rad
(produkt→kollektion via `/collections/<handle>/products.json`) gör den grupperbar med befintlig
gruppering. Mät med Gustav vilket som är hans kapitel: kollektionen eller produkttypen. Bygg
ingenting förrän `ur-goatlane-market-editions` har sina svar; det kortet avgör formen på priserna.

---
id: ur-goatlane-lookbook-interstitials
status: todo
priority: P2
tags: [user-research, wow, pages, images]
created: 2026-09-11
---
## "Sälja vår värld": lookbook-sidor mellan kapitlen, ur de bilder vi redan skördar
**Gustav 2026-09-11:** *"sen försöker vi sälja 'vår värld' med lite lifestyle osv. Vet inte hur man
kan få in det, eller så får man lägga in manuellt efter."*

**Mätt (linesheet USD):** 8 av 43 sidor (6, 21, 25, 29, 31, 32, 35, 36) är helsidesfoton med en
bildtext i tre rader uppe till höger, **kampanj · månad · plats** ("CLUBHOUSE ESSENTIALS · JULY '24 ·
BRO HOF, STOCKHOLM"), och produkterna i bild nere till vänster ("TOUR WHITE CLASSIC · THE JACQUARD
GOLF TOWEL"). Shop-the-look i tryck. Dessutom ambassadörssidor med citat (s. 3–4), en sprängskiss
(färdig grafik, s. 6 GBP), "Coming Soon"-avdelare (s. 11, 17), partnerlista (s. 39), kontaktsida
med säljare per marknad (s. 40).

**Vad vi har:** sajtavläsningen skördar 8 miljöbilder; omslaget tar en, Collection-sidan en. De sex
andra ligger i bildväljaren (`mood-image-chooser`) utan sida att hamna på. Specialsidorna är
singletons (front/toc/brand/season/back); det finns ingen sidtyp som kan förekomma N gånger mellan
kapitlen. `lifestyleBand.js` lägger en bild i kapitlet, inte en helsida.

**Dom:** en sidtyp, inte en funktion. "Lookbook-sida": helsidesbild + tre bildtextfält (kampanj,
datum, plats) + valfri produktlista, placerbar N gånger i sidordningen, seedad vid import ur de
skördade bilderna som omslaget och kollektionen inte tog (en per kapitel som saknar egen miljöbild,
lagd FÖRE kapitlet). Bildtexten lämnas tom om vi inte vet; aldrig påhittad. Samma sidtyp bär
ambassadör (bild + citat + namn), avdelare (rubrik på papper) och partnerlista (textsida): det är
komposition, inte nya typer. WOW-grinden gäller inte (inte en förstavy), men Handarbetsgrinden gör
det: varje fält måste ha en synlig kontroll på sidan.

**Gustav 16:48:** det som ändras varje säsong är *"lite uppdaterade brand looks som läggs in"*, inte
priserna. Lookbook-sidorna är alltså den återkommande redigeringen; editionerna är det inte.

**Fråga Gustav:** vilka av de åtta bilderna är "kampanj" och vilka är "produkt i miljö"? Vill han
välja dem själv (troligen ja, med förslag)?

---
id: ur-goatlane-custom-proposal-deck
status: todo
priority: P1
tags: [user-research, custom, strategy]
created: 2026-09-11
---
## Första mätta smärtstillaren: 100 custom-däck efter mässan i januari, ur logga + klubbfärg
**Gustav 2026-09-11:** *"Custom skor, skulle vilja bygga så slutkund direkt kan gå in på sida och
skicka in sin logo så får dem snabbt hur det kan se ut. I USA älskar man custom delen."*

**Mätt (Trackman + Trump International Scotland, 4 sidor var):** identisk struktur. Sida 1: klubbens
logga på innersula, dustbag, silkespapper, skokartong + MOQ 36 par, landed cost, retail-benchmark.
Sida 2–3: två Contour-designer och en Tour-design med loggan på tunga/häl, storlekstabell. Sida 4:
strumpor med förpackning. **Variablerna är klubbens logga och klubbens färg**; allt annat är
Goatlanes. Trackman = orange, Trump Scotland = vitt/navy. Partnerlistan har 30+ elitklubbar.
Sidorna är 5637×7972 pt (rå designfil), "DEISGN" felstavat i båda.

**SVAR 16:48 (Gustav), ordagrant:** *"custom är typ 75% av alla orders nu i USA. Men som det ser ut nu
tar vi in säljare på 10 stater så vi kommer göra fler och fler pdf med custom."* · *"efter mässan i
januari kommer vi säkert göra 100 stycken på ganska kort varsel. Vi har en mall idag som görs i
antingen Figma eller Illustrator. Det som är lite pilligt är att få in logorna och leka runt med
färgsättningar då alla klubbar ofta har en egen färg."* De tre frågorna nedan är besvarade: ~100
däck/månad-ish efter januari, en designer (Fabian/Ellen), mallen i Figma/Illustrator, och MOQ 36 ×
105–120 EUR per ja. **P3 → P1.** Datum: PGA Show, Orlando, slutet av januari 2027. Byggfönster
oktober–december.

**Dom:** Gustavs dröm (konfigurator för slutkund) är en annan produkt. Den Produlog-formade versionen
är **generera förslags-däcket ur en logga och en färg** på en minut, med förplacerade mockup-zoner
per produkt (innersula, tunga, häl, dustbag, kartong, strumpa). Det är en katalogmall med variabler,
inte bildkompositering i realtid. Volymen är bekräftad. **Nästa mätning innan bygge:** (1) be om Figma-/Illustrator-mallen (den ÄR
specen: zonerna, typografin, sidordningen); (2) klocka ETT däck hos Fabian från logga till PDF;
(3) vilka zoner måste vara fotorealistiska (tunga och häl på skon, i vinkel) och vilka räcker platta
(innersula, kartong, dustbag, silkespapper, strumpband)? Svaret avgör om första versionen är ren
CSS/canvas-kompositering (platta zoner + perspektivtransform per fotomockup) eller kräver riktiga
mockup-filer per produkt. (4) Färgsättningen: ur klubbens logga eller vald för hand? Trackman fick
orange (loggans färg), Trump vitt/navy.

**Skiss 2026-11-02:** `specs/goatlane-custom-design-2026-11-02.md` (tre produkter A→B→C, tre lager i motorn, var AI behövs och inte, sex frågor till Gustav/Fabian före bygge).

**Produlog-formen:** en katalogmall med variabler {klubbnamn, logga, klubbfärg}: sida 1 zoner + MOQ/
landed cost, sida 2–3 skor med logga på tunga/häl i två färgsättningar, sida 4 strumpor. Deterministiskt,
0 credits (skyddsräcke 2). Ut: PDF + delningslänk per klubb, och en lista över alla däck (100 länkar
efter mässan, vilka som öppnats). Skyddsräcke 1: en ny mall + variabler, ingen ny renderare;
mockup-zonerna är bildobjekt på specialsidor. PLG: dörren är "Custom-däck" i generate-ytan för ett
varumärke som har mallen; WOW-grinden gäller inte (inte en förstavy för gästen).

---
id: ur-goatlane-order-form-excel
status: todo
priority: P3
tags: [user-research, wholesale, export]
created: 2026-09-11
---
## Excelen som följer linesheeten: ÅF fyller i, skickas till fabrik (be om filen)
**Gustav 2026-09-11:** *"sen har vi en Excel som följer med som ÅF/inköp fyller i som skickas till
fabrik."* Delad 16:51 som Google Sheet (EUR); kopia i `~/PA/Documents/Projekt/Produlog/Goatlane Assets/`.

**MÄTT:** sex produktflikar (Shoes, New Gen, Custom Shoes, Apparel, Gloves, Accessories) + summering,
köparinfo, villkor, signaturer. **78 rader**, en per stil × färg: #, ursprungsland, STYLE #, namn, färg,
COST EUR, RRP EUR, MOQ/pack-not, **en kolumn per storlek** (EU 35–48 med halvor / 39–48 / S–XXL /
S-M-M/L-L-XL / OS), TOTAL UNITS, WHOLESALE VALUE (formler). Villkor: landed cost inkl. frakt och tull.
Fynd: STYLE # är "TBD" på nästan alla rader (Shopify har SKU:er för allt); storlekarna skiljer sig från
PDF:en (36–48 mot 35–48 med halvor); "100 EUR" i SEK-PDF:en kom härifrån. Formen är alltså (a).

**Vad vi har:** `fable-4-linesheet-mode` gav delningslänken en tom Antal-kolumn ("länken/PDF:en blir
orderformulär") och sköt upp "begär prislista"-knappen. Ingen orderfångst, ingen export till fabrik.

**Dom (efter mätningen):** orderformuläret är en STORLEKSKURVA per rad, inte en antal-kolumn. Produlogs
`showOrderColumn` är långt ifrån. Byggs inte nu; custom-däcken går före. ~~be om Excelen innan något byggs. Den avgör om orderformuläret är (a) en kolumn per storlek
per variant (storlekskurva, troligt för skor: US 6–15 = 10 kolumner), (b) en rad per SKU med antal,
eller (c) något fabriken dikterar. Först när formen är känd går det att säga om linesheet-länken kan
ERSÄTTA Excelen (ÅF fyller i på länken, Goatlane exporterar till fabrikens format) eller bara
producera den.~~ Potentialen är stor (det är där ordern föds), men det är en annan produkt än
katalogen. När den byggs: raderna ur tabellen (med SKU:er, som arket saknar), storlekskurvan per
kategori ur en "Storlekar"-kolumn, summering per flik, köparinfo + villkor ur profilen.

---
id: ur-chapter-order-is-publish-date
status: todo
priority: P2
tags: [user-research, ingest, grouping, wow]
created: 2026-09-11
---
## Katalogen öppnar med butikens NYASTE produkt, inte dess viktigaste — products.json är publiceringsdatum
**Calle 2026-09-11** (goatlane.com från startsidan): *"första produktsidan innehåller 1 produkt,
mitt på sidan … lite trist start efter att story och fin front page funkade."*

**Mätt:** första kapitlet blev BUNDLE med EN produkt (The Orange Set), ensam på en egen sida. Den
är goatlanes enda `product_type: Bundle` och publicerades 2026-09-09. `products.json` är sorterad
på `published_at` fallande (verifierat över alla 50: sant; `id`/`created_at`: falskt). Premissen i
`ur-goatlane-chapter-order` ("products.json-ordningen ÄR handlarens kuratering") håller alltså
inte för Shopify: `chapterOrder: 'source'` betyder "nyast publicerad först". För två dagar sedan
öppnade samma katalog med SNEAKERS; butiken har inte ändrat sin prioritering, den har lagt till
en produkt.

**Uppdatering 2026-09-11 (Goatlanes egen linesheet, se `ur-goatlane-family-page-atoms`):** hans kapitel är
KOLLEKTIONERNA (Tour Classics, Contour, Suede…), inte produkttypen, och katalogen öppnar med den
kollektion butiken lyfter. Navräkningen i `collection-page-from-shop-collection` bär redan signalen.

**Öppen designfråga (inte beslutad):** vad ska öppna katalogen? Kandidatsignaler: kapitlets
storlek (Sneakers 6 av 24), butikens egen kollektions-/menyordning (finns i sajten, läses inte i dag),
och ett golv för enprodukts-kapitel (slås ihop, läggs sist, eller får ingen egen sida). Mät innan
något byggs; `grouping.js#chapterComparator` är platsen.

**I samma import, fixat 2026-09-11:** kapitelrubrikerna var VITT PÅ VITT. nordic-minimal sätter
`groupHeaderBg #1a1a1a` och härleder vit rubrik ur den, men stilen `rule` målar aldrig bandet.
`categoryHeaderTextBg` i CategoryHeader.jsx mäter nu mot det som faktiskt ligger bakom texten;
ny design-lint-fixture `nordbrenn-nordic-minimal-chapters` (röd utan fixen: kontrast 1:1).

---
id: guest-generate-harvests-story-and-contact
status: done
priority: P1
tags: [ingest, wow, onboarding, growth]
created: 2026-09-07
---
## Gästens dörr skördar nu butikens ord och uppgifter — samma katalog som den inloggade får
**Roten (mätt 2026-09-07):** `adoptSiteIdentity` — den som skriver brand story, kontaktuppgifter
och TÄNDER sidorna — hade exakt EN anropare i hela repot: `finishImport`, bara från
`ImportFromUrlDialog`. Generate-dörren (gästens startsida, /demo, onboardingen) hämtade logga och
färger själv men aldrig det här. Tre symptom, en rot: ingen story → Brand story-sidan släcktes som
tom av `pruneEmptySpecialPages`, inga kontaktfält → inget kontaktblock på omslaget.

**Byggt:**
1. Hämtningen är utlyft till `fetchSiteStory(url)` i `afterImport.js` — EN källa, delad av båda
   dörrarna (den inloggade vägen använder den nu i stället för sin inline-kopia, oförändrat beteende).
2. Wizarden startar den parallellt med designavläsningen när feeden lyckats — eget endpoint, ingen
   browser-rendering, kan därför aldrig fastna i kön som tar logotypen.
3. **🔑 Barnet HÅLLER svaret, föräldern SKRIVER det.** Skrivningen sker i `runGenerate`, EFTER
   `generateCatalog` och FÖRE `pruneEmptySpecialPages`. Båda gränserna är fällor, och båda är
   mätta: `resetForGuest()` nollar profilen mitt i genereringen (allt skrivet före är borta), och
   prune släcker Brand story-sidan som "tom" tills texten finns. Hann klicket före hämtningen
   hämtar föräldern själv, efter genereringen — så en snabb besökare aldrig förlorar berättelsen.
4. Kvittot på generate-ytan visar den nu: *"din brand story, med dina egna ord ✓"* — skörden syns
   innan hon trycker.

**Test:** `tests/unit/afterImport.test.js` — nytt fall som pinnar invarianten som gör ordningen
säker oavsett vem som hinner först: adoptionen tänder Brand story-sidan SJÄLV, även efter att
prune redan släckt den. Hela sviten grön (882), e2e på generate-ytan grön.

⚠️ **Verifieras i prod efter deploy** — dev-servern har ingen `/api`.

---
id: wrong-image-column-active-after-import
status: done
priority: P1
tags: [bugfix, ingest, images, table]
created: 2026-09-07
---
## Fel bildkolumn var aktiv efter URL-import — TVÅ defekter, ingen av dem i renderaren
**Calles rapport:** *"det verkade vara fel sorts bildkolumn som var aktiverad som start efter
URL-importen, behövde aktivera en annan bildkolumn och då funkade bilderna i katalogen, vi måste ju
kunna ha rätt kolumner aktiverade direkt efter URL import väl."*

Kortets hjältebild tas ur den FÖRSTA VALDA bildkolumnen (`PreviewCards:113`, hård regel: en
hjälte per kort). Renderaren gjorde alltså rätt på fel indata. Felet låg i vad som VALDES, och det
var två oberoende saker:

**1. Standardvalet läste position i stället för roll.** `CatalogPage:211` tog
`allIndices.find(h.type === 'image-library')` — första bildkolumnen efter POSITION. Men rollen är
känd sedan importen: feed-adaptern sätter `Bild → main` och `Fler bilder → angle` (KNOWN_TYPES i
googleFeed.js, med en egen kommentar om varför just det paret måste skiljas åt). Vann `Fler bilder`
blev hjälten en cell som ofta bär FLERA URL:er eller är tom — alltså en trasig bild, alltså
bokstavscirkel. Svaret fanns i datat; ingen läste det. **Fixat:** kolumnen med rollen `main` vinner,
med första bildkolumnen som fallback (hellre en bild än ingen).

**2. Kolumnvalet överlevde från förra varumärket — som INDEX.** `catalogSelectedColumns` är en
lista med kolumnindex och nollställs ingenstans: inte vid varumärkesbyte, inte vid gästens
generering. Index 5 i Majas tabell är en helt annan kolumn än index 5 i goatlanes, så valet pekade
på godtyckliga kolumner i den nya tabellen. Samma klass som `catalogProductImageType`-buggen samma
kväll, och samma fix: `null` = auto-valt = "välj åt mig ur den här tabellen". **Fixat** i gästens
generering, där det inte finns någon kuratering att skydda.

**Test:** `tests/unit/heroImageColumn.test.js` (5 fall) — extrabilder först vinner INTE, normalfallet
oförändrat, kolumn utan roll räknas som main (gamla tabeller ändrar sig inte), och utan main-kolumn
tas första bildkolumnen.

⚠️ **Kvar:** den INLOGGADE importdörren nollar inte `catalogSelectedColumns` — där finns en riktig
kuratering att skydda, och att kasta den vid varje omimport vore ett värre fel. Men efter en import
som byter ut hela tabellen är stale-men-giltiga index samma fälla. Sync-effekten
(`CatalogPage:238`) tar bara bort OGILTIGA index. Behöver ett eget beslut: nolla vid
`REPLACE`-import, behåll vid `MERGE`.

---
id: collection-page-has-no-harvest
status: todo
priority: P2
tags: [ingest, wow]
created: 2026-09-07
---
## Collection-sidan har ingen skörd — den kan inte tändas för att ingen fyller den
**Mätt 2026-09-07:** `seasonTitle` / `seasonSubtitle` / `seasonImage` skrivs av INGEN
importväg. `/api/site-story` returnerar `{ story, images, website, social, address, email }` —
ingen kollektion. De enda som sätter fälten är demo-seedarna (och `adoptShopIdentityForGuest`
som RADERAR dem, så en importerad katalog inte påstår saker om fel sortiment).

Därför släcker `pruneEmptySpecialPages` Collection-sidan för varje riktig import, gäst som
inloggad — helt korrekt beteende på tom indata. Calles "Collection page" i gästkatalogen kräver
alltså ett nytt skördeben, inte en inkoppling.

**Två vägar, i stigande ambition:**
1. **Ur datat vi redan har:** en kollektion ÄR ofta primärkategorin med flest produkter, och
   `deriveCategories` kan redan den. "Sneakers — 24 styles" är sant och skrivet ur hennes egen
   tabell. Ingen ny hämtning, inget påhitt.
2. **Ur sajten:** en kollektionssida (`/collections/<slug>`) har rubrik + ingress + hero-bild.
   `capture-site` når dem redan (`url-harvest-any-page` är kortet som bygger den generella vägen).
**Regeln som gäller oavsett väg:** tomt är ärligt, påhittat är det inte. En rubrik som ljuger om
sortimentet under sig är värre än ingen rubrik (samma lärdom som `GUEST_COPY_ABOUT_PRODUCTS`).

---
id: column-text-display-settings
status: todo
priority: P2
tags: [ui, table, ingest]
created: 2026-09-07
---
## Beskrivningskolumnen sprängs av sin egen text — cellen behöver ett visningsval
**Calles fynd (skärmbild, goatlane-import):** `Beskrivning` renderade hela produkttexten i cellen,
~950 px hög för EN rad. *"borde finnas i kolumninställningarna om man högerklickar eller trycker
fram 3-prickar-menyn, ett val om att ställa in hur text visas i cellerna, att dom klipps av,
justeras och dom vanligaste populäraste sådana alternativen, kanske även om man högerklickar på
celler i den kolumnen så kan man styra för alla celler i kolumnen?"*

Och det är inte ett kantfall: en butiksimport ger nästan alltid en beskrivningskolumn på
300–1500 tecken. Tabellen blir oläsbar exakt när importen lyckats bäst.

**Form (Calles två ytor, båda ska gå):**
· `ColumnHeaderMenu` (⋯ i kolumnhuvudet) — där sortering, filter, pin och färg redan bor.
· Högerklick på en CELL i kolumnen → samma val, med texten "gäller hela kolumnen" så det aldrig
  är oklart att det inte bara är den cellen.

**Val (de vanligaste, inte alla tänkbara):**
· **Klipp av** (en rad, ellips) — default för långa textkolumner vid import?
· **Klipp av efter N rader** (2 / 3 / 5) — `-webkit-line-clamp`, den vanligaste kompromissen.
· **Visa allt** (dagens beteende, kvar som val).
· Justering vänster / center / höger.

**Vakter:** värdet är per kolumn och hör till kolumnens header (samma ställe som `type`, `width`,
`imageRole`), inte till en ny parallell modell. Ändringen får ALDRIG röra cellernas innehåll —
bara visningen i tabellen; katalogens renderare har sin egen typografi och ska inte ärva det här.
PLG-grinden: valet måste vara upptäckbart för den som just importerat, inte bara för den som
letar i en meny — överväg en engångsviskning på kolumnen när en textkolumn överstiger N tecken.

## ▶ GÄSTIMPORTEN 2026-09-07 natt — tre symptom, tre olika rötter, alla mätta

Calle körde en goatlane-import från GÄSTENS STARTSIDA (prod) och fick tre fel i samma katalog:
kapitelrubriken vit på vitt · inga produktbilder · ingen kontakt, ingen Brand story, ingen
Collection. De ser ut som ett fel. De är tre, och bara det tredje var känt sedan tidigare.

---
id: chapter-title-white-on-white
status: done
priority: P1
tags: [bugfix, rendering, contrast]
created: 2026-09-07
---
## Kapitelrubriken renderades vit på vitt — vakten fanns, men bara för band med färg
**Mätt:** `CategoryHeader.jsx:69` körde kontrastvakten BARA när bandet hade en färg:
`grpBg && grpBg !== 'transparent' ? ensureReadable(raw, grpBg) : raw`.

Men `groupHeaderColor` HÄRLEDS för att vara läsbar mot bandet
(`mapTemplateToDocumentStyles`: `groupHeaderColor: groupTextColor`, uträknad ur accentfärgen). Är
accenten mörk blir rubriken vit — och renderas bandet genomskinligt är det inte bandet man läser
mot, det är PAPPRET. Färgen bar alltså ett mått som inte gällde, och "SNEAKERS" blev osynlig.

Det är SPEGELBILDEN av buggen som fixades 2026-09-01 (band #181616 + rubrik #1a1a1a = svart på
svart), lämnad öppen av exakt samma `if`. Och tio rader längre ned i samma funktion gjorde
BESKRIVNINGEN redan rätt: `descBandBg` faller tillbaka på `catalogBgColor` innan den mäter. Titeln
hade inte fått samma behandling.

**Fixat:** vakten mäter mot det som faktiskt ligger bakom texten — bandet om det har färg, annars
`catalogBgColor || bgColor || #ffffff`. Tröskeln är oförändrad (2.5:1), så en medvetet dämpad
rubrik på ljust papper rörs inte. Test: `tests/unit/categoryHeaderContrast.test.js` (5 fall, båda
de mätta fallen står kvar som vakter).

---
id: guest-generate-points-at-a-dead-image-folder
status: done
priority: P1
tags: [bugfix, ingest, images, wow]
created: 2026-09-07
---
## Inga produktbilder i gästens katalog — pekaren stod kvar på det raderade demo-varumärkets mapp
**Symptom:** varje produktkort visade bokstavscirkel + kategorinamn i stället för bilden, trots att
importen hämtat bilderna.

**Roten, och den är exakt beskriven i en kommentar som redan fanns:** katalogen slår upp
produktbilder i de mappar `catalogProductImageType` PEKAR UT (`useImageLookup:104` — en folder-id,
inte "alla bilder i biblioteket"). Ett demo-varumärke sätter den till sin egen seed-mapp
(`useWorkspaceStore:118`, vars kommentar beskriver precis det här felet, fast för varumärkesbyten:
*"without resetting it a brand switch keeps the previous brand's folder → product images never
resolve (letter-circle fallbacks)"*).

`runGenerate` gör i demoläge rätt sak med SJÄLVA bilderna — `useImageStore.setState({ folders: [] })`
— men lät pekaren stå kvar på det raderade demo-varumärkets mapp-id. De nyss speglade
goatlane-bilderna hamnade i en ny mapp som ingen tittade i. Auto-detekteringen i `CatalogPage:545`
räddade ingenting: den kör bara när pekaren är `null` ("aldrig satt"), och den VAR satt — till en
död id.

**Fixat:** samma rad som kastar mapparna nollar nu pekaren
(`catalogProductImageType: null` = "hitta rätt mapp åt mig"), så auto-detekteringen får göra sitt
jobb på en färsk gästgenerering.

⚠️ **Att verifiera i prod efter deploy** (kan inte reproduceras lokalt: dev-servern har ingen
`/api`, och en riktig import kräver edge-funktionerna). Goatlane från gästens startsida → korten
ska bära foton, inte bokstavscirklar.

---
id: guest-catalog-missing-story-contact-collection
status: todo
priority: P1
tags: [ingest, wow, onboarding]
created: 2026-09-07
---
## "Ingen kontakt, ingen Brand story, ingen Collection — byggde vi dessa saker?"
**Svaret: ja, allt är byggt — men bara inkopplat i den INLOGGADE dörren.** Calles tre saknade
saker har EN gemensam rot, och den mättes samma eftermiddag:
`adoptSiteIdentity` (logga · färger · omslag · **story** · **kontakt** · tänder sidorna) har exakt
en anropare i hela repot — `finishImport`, som bara anropas från `ImportFromUrlDialog`.

Gästens startsida leder till generate-dörren, som bara konsumerar logga + tre färger. Därför:
ingen story-text → `pruneEmptySpecialPages` släcker Brand story-sidan (den skulle bli tom, så det
är rätt beteende på fel indata); ingen säsongstext → Collection-sidan släcks av samma skäl; inga
kontaktfält → inget kontaktblock på omslaget. Tre symptom, ett hål.

**Det här kortet är samma arbete som `generate-door-misses-story-and-contact`** — det står kvar där
med planen (undvik dubbelhämtning, och akta ordningen: `resetForGuest()` kör MITT i `runGenerate`
och raderar allt som skrivits före). Det här kortet finns för att pinna att felet nu är BEKRÄFTAT
i prod av en riktig körning, inte bara härlett ur koden. Stäng båda tillsammans.

## ▶ CALLES TRE FYND 2026-09-07 kväll — namnet, den tomma importen, bleeden

Tre rapporter från ett riktigt inloggat konto. Alla tre mätta i koden samma kväll; ett är fixat,
två har kort nedan.

---
id: brand-name-two-fields
status: done
priority: P1
tags: [bugfix, ui, workspace]
created: 2026-09-07
---
## Varumärkesmenyn och MANAGE BRANDS sa olika namn om samma varumärke
**Calles mätning (två skärmbilder, samma sekund):** sidhuvudets meny sa **GOATLANE** med *Majas*
logga; MANAGE BRANDS sa **Test** med en annan logga.

**Roten:** de läste olika fält ur samma objekt.
· `BrandSwitcher` → `displayName` (profilens `brandName`, härledd i `useWorkspaceStore.load()`
  ur varje varumärkes profilrad i molnet) + live-loggan ur profilstoren.
· `ManageBrandsModal` → `team.name` och `team.logo` rakt av — etiketten som skrevs när utrymmet
  SKAPADES, alltså namnet på en mapp, inte på ett varumärke.
Ingen synk fanns mellan fälten, så de kunde aldrig bli annat än olika så fort en import satt ett
`brandName` (vilket varje import gör).

**Fixat 2026-09-07:** upplösningen bor i EN fil, `src/components/workspace/brandDisplay.js`, med
ordningen live-profil (bara för det aktiva varumärket) → molnprofilens namn → utrymmets etikett
som sista utväg. Båda ytorna använder den. `renameTeam` skriver dessutom det VISADE namnet: för
det aktiva varumärket hela vägen ned i profilen (det är namnet på omslaget), för övriga
`displayName` lokalt. Test: `tests/unit/brandDisplay.test.js` (5 fall, inkl. att ett annat
varumärkes live-värde aldrig läcker in i listan).

⚠️ **Kvar (litet, medvetet):** ett namnbyte på ett ICKE-aktivt varumärke skriver inte dess
molnprofil — det kräver en skrivning i en annan `team_id`:s `user_data`-rad. Listan säger rätt
direkt, men nästa inloggning härleder om `displayName` ur den orörda profilen och namnet studsar
tillbaka. Fixen är en upsert i `renameTeam` mot den radens `produlog-profile`; den rör en annan
brands molndata och väntar på Calles ok.

---
id: import-guards-fire-on-the-previous-brand
status: todo
priority: P1
tags: [bugfix, ingest, wow]
created: 2026-09-07
---
## Ny import gav ingen logga och ingen Brand story — vakterna skyddade FÖRRA varumärkets värden
**Calles rapport:** raderade ett Goatlane-varumärke, gjorde om URL-importen från ett inloggat
konto — ingen logga kom med, ingen Brand story-sida. Och frågan: *"har vi olika URL
import-tekniker på olika ställen?"*

**Svaret på frågan: JA, två dörrar — men det var troligen inte det som bet här.**
· Inloggade Tables-dörren (`ImportFromUrlDialog` → `finishImport` → `adoptSiteIdentity`) hämtar
  logga, färger, omslag, story, kontakt och tänder sidorna.
· Generate-dörren (/demo + onboarding) hämtar bara logga + tre färger — eget kort
  (`generate-door-misses-story-and-contact`).

**Den troliga roten här, och den är mätbar i koden:** varje skrivning i `afterImport.js` är gardad
för att skydda HENNES egna värden:
· `adoptSiteLogo`: `existing && !isSeedOwned(...)` → returnerar `'already-set'`.
· `adoptSiteStoryAndContact.writeIfEmpty`: ett fält som redan har text skrivs aldrig över.
· Brand story-SIDAN tänds bara när `fresh` (tabellen var tom före importen) OCH en story skrevs.
Att radera ett varumärke tar bort det utrymmet — men importen gjordes i ett ANNAT varumärke som
redan bar en identitet (Calles egen skärmbild visar Majas logga i sidhuvudet, alltså en kvarleva
från demo-seeden). Vakterna gjorde då exakt vad de är byggda för, och sa det till ingen.
Samma klass som `ur-goatlane-logo-guard` ("vakten som skyddar HENNES val fyrar på VÅRT eget seed").

**Bekräfta först (en sekund, kräver ingen ny kod):** direkt efter en import, i konsolen:
`window.__produlogLogoRead` — den bär `reason` (`already-set` · `owned-by-user` · `storage-failed`
· `empty:named:http403` …) och `logoFrom`. Den raden avgör om hypotesen ovan stämmer innan något
byggs.

**Att göra:**
1. **Kvitto i importdörren** (kortet `logo-adopt-receipt` finns redan): säg vad som skrevs och vad
   som INTE skrevs, med skälet. "Din logga finns redan — behåll / ersätt med sajtens" är ett val,
   tystnad är ingen.
2. **Ett seedat demo-varumärke ska räknas som VÅRT, inte hennes.** Majas logga i ett tomt
   arbetsutrymme får inte blockera hennes egen import. `isSeedOwned` finns — den måste täcka
   demo-seedade identiteter också.
3. **`fresh` är för trubbig för sidtändningen:** en Brand story-sida som aldrig tänds för att
   tabellen inte var tom är fel regel när storyn FAKTISKT skrevs. Tänd på "story skrevs", inte på
   "tabellen var tom".

---
id: card-bleed-on-image-size-drag
status: todo
priority: P2
tags: [bugfix, layout, rendering]
created: 2026-09-07
---
## Kort blöder ut under sidkanten när bildstorleken dras — sidbrytningen mätte en äldre layout
**Calles rapport + skärmbild:** drar man Size på produktbilderna upp/ned hamnar en kortrad utanför
sidans nederkant. *"funkar oftast senare ok, men detta kan ändå uppstå."*

**Mätt utgångsläge (kod, 2026-09-07):** sidbrytningen mäter en DOLD full rendering
(`DocumentPreview:626`, `visibility:hidden` vid `left:-9999px`) och läser `offsetTop/offsetHeight`
(`measureItems`). Mätningen sker i EN `requestAnimationFrame` efter att `measuring` satts
(`useCardPagination:52`). Det finns **ingen vakt mot att mätningen är för tidig** — inget
`img.decode()`, ingen `document.fonts.ready`, ingen `ResizeObserver`, ingen kontroll efteråt av
att det som renderades faktiskt fick plats. Blir måtten för små admitteras en rad för mycket, och
sidan har ingen `overflow:hidden` — så överskottet syns UTANFÖR pappret i stället för att klippas.
Att det "oftast blir bra senare" passar en tidig mätning som en senare ommätning råkar rätta.

**Två kandidater kvar att skilja på (kräver repro i browsern, inte gissning):**
a) för tidig mätning (typsnitt/bild/asynkron layout hinner inte),
b) en ändring som inte finns i hookens dep-lista och alltså aldrig utlöser ommätning.
Kortet ska INTE stängas på en teori — reproducera med dragningen och läs
`window.__produlogPagination`.

**Föreslagen fix, som dödar hela klassen i stället för en orsak:** en självläkande vakt — efter
att sidorna renderats, jämför varje sidas verkliga innehållshöjd med dess innehållsruta; överstiger
den med > 1 px, mät om EN gång (räknare som vakt mot loop). Då spelar det ingen roll VILKEN orsak
som gjorde mätningen för tidig. Kompletteras med `document.fonts.ready` före första mätningen.

## ▶ GENERATE-FORMULÄRET 2026-09-07 — Calles fråga, Fable-dom: en dörr, och den tomma viben fylls av sajten

Calles fråga (med skärmbild av /demo §00 GENERATE efter goatlane.com): *"är inte detta ganska
mycket input att be om innan användaren får sitt WOW? … kanske ska det räcka [med URL], och så
visas dom övriga valen som alternativa inputmöjligheter för att skjutsa katalogen … Största wow:et
är ju alla assets vi plockar automatiskt."*

**Domen: rätt, och värre än "mycket input" — inget av det KRÄVS.** `GenerateFlow`
(`OnboardingWizard.jsx:1110`) har `disabled={!hasData || busy}`: en giltig URL räcker redan för
Generate. Ändå står fem `(optional)`-block i en kolumn med samma vikt mellan kvittot ("24 av 50 ·
loggan följde med ✓") och knappen, så formuläret läses som en enkät och fylls i som en enkät
(skärmbilden: vibe skriven, stil vald, namn ifyllt — namnet var dessutom redan förifyllt från
feeden, rad 736). Det är samma yta-klass som `wow-empty-state-single-door` städade 2026-09-02
(Tables-tomvyn 12 → 4); formuläret byggdes före grinden fanns och fick aldrig behandlingen.

**Mätt (2026-09-07, /demo, ovanför fold):** 13 handlingar som startar ett flöde — sample-knapp ·
URL/byt källa · kalkylark · bildmapp · 6 stilkort · vibe · namn · Generate. TVÅ i acid: "Try it
with sample data" ÖVER dörren och "Generate" under. Två promotade handlingar, och den första
leder bort från hennes egen data.

**🔑 Fyndet som avgör frågan:** tom vibe → `resolveVibe` faller till `DEFAULT_TEMPLATE_ID`
(`nordic-minimal`) med motiveringen *"ingen tydlig vibe-träff i '(tom)'"* (`vibeRules.js:128–149`).
URL-only ger i dag samma standardmall för goatlane som för en apotekare. **Stilfrågan står i
formuläret för att maskinen frågar människan om något den redan mätt och slänger:**
`capture-site.js:439` returnerar sajtens råa formsignaler (fonter, färger, radius, skugga,
ink-share, hero-share) och `coverSignals.js` har hela kedjan `readSite → character/intensity/tier
→ familyScores → matchCompositions` — med NOLL konsumenter utanför sin egen fil och testerna.
`siteIdentity.spec` matas vidare som logga + tre färger, inget mer. Samma defektklass som loggan,
story-sidan och kontakten hade: vi hämtar det, det når aldrig fram ([reference_disconnected_control]).
Utan bryggan blir en-dörr en snyggare väg till en sämre katalog — därför två kort, och det andra
är det som gör det första meningsfullt.

**Spakarna EFTERÅT finns redan** — det är tesen "agent bygger, människa regisserar":
`GenerationSummaryRail` visar mall + skäl (hover), Design-panelen har stilkorten, Kaisa tar "gör
den mer editorial", rälsen bär "Refine with AI". Bygg INGEN ny efteråt-yta (grinden: vad ersätter
den?). Den som vet att hon vill ha Editorial före bygget ska kunna säga det i en fälld länk — det
är billigare än att bygga om. Grinden skär i ordning och synlighet, aldrig i existens.

**Sekvens:** två Opus-kvällar med befintligt recept, och det ligger på Gustavs väg in — första
riktiga användaren träffar exakt den här skärmen. Skäl att göra det FÖRE utskicket, inte skäl att
skjuta på samtalen (grindens varning gäller).

---
id: wow-generate-single-door
status: done
priority: P1
tags: [growth, onboarding, plg, ui, wow]
created: 2026-09-07
---
## Generate-formuläret: EN dörr (butiks-URL), kvittot bär knappen, allt annat viskar
**Yta:** `GenerateFlow` i `src/components/onboarding/OnboardingWizard.jsx` (§00 GENERATE — /demo
och inloggad onboarding via ModeFork). Receptet är `wow-empty-state-single-door` (byggt, 12 → 4),
samma gest som landningssidans hero-fält och Tables-onrampen.

**Exakt fix (skär i synlighet och ordning, aldrig i existens — skyddsräcke 1):**
1. **Första skärmen är URL-fältet + "Generate my catalog →".** Inget annat block renderas
   uppfällt före en källa finns.
2. **Kvittot blir WOW-förhandsvisningen och bär knappen.** Success-rutan (rad ~905, den som redan
   visar produkträkning + loggkvitto) listar det skörden faktiskt gav — *"50 produkter · logga ·
   8 miljöbilder · brand story · kontakt"* — och Generate-knappen ligger I rutan, där blicken redan
   vilar. Bara det som FINNS listas (radvakt per post, aldrig en punkt som säger "saknas").
3. **Två dämpade textrader under fältet**, samma stil som Tables-onrampens
   *importera ett kalkylark · börja från ett exempel · lägg till för hand*:
   · *Ingen butik? kalkylark · bildmapp · exempeldata* — fäller upp dagens CSV-drop, bildmapps-drop
     resp. kör `loadDemoSample` (demo).
   · *Styr känslan: stil · vibe · namn* — fäller upp dagens stilkort, vibe-fält och namnfält på
     plats, oförändrade. Har hon fyllt något förblir raden uppfälld.
4. **Sample-knappen (`obDemoTrySample`) slutar vara acid-knapp över dörren** — den blir textlänken
   "exempeldata" i rad 3. Komponentlogiken (`loadDemoSample`) orörd.
5. **Hero-texten (`obGenerateBody`, sv+en) slutar be om looken.** I dag: *"Describe the look and we
   build the layout"*. Ny riktning: säg vad maskinen HÄMTAR (produkter, priser, bilder, logga, look)
   — looken är skördad, inte efterfrågad (förutsätter systerkortet `signals-fill-empty-vibe`;
   landar det senare skrivs texten neutralt: "we build the layout").
6. Namnfältet är redan förifyllt från feeden (rad 736) — det bor kvar i "Styr känslan"-raden.

**Rör INTE:** `runGenerate`, `applyStylePreset`, presets ↔ vibe-samspelet (rad 846–863),
`FolderFlow`, `UnifiedDoor`, ModeFork. E2E-specs som träffar CSV-drop/stilkort: uppdatera fästen
(fäll upp raden först), inte beteende.

**Upptäckt (plg-grind):**
- Yta: §00 GENERATE (demo + onboarding). Ny förmåga: ingen — samma dörrar, tystare.
- Gest: klistra in adressen → kvitto med knapp. Övriga dörrar: textlänk → uppfällt block på plats.
- Tänds när: alltid (ytan ÄR förstavyn); "Styr känslan" förblir uppfälld om något är ifyllt.
- Mäts: `FUNNEL.GUEST_IMPORT` per `source` oförändrad + PostHog-property `door` på
  generate-eventet (`url` · `csv` · `folder` · `sample`) och `steered` (bool: stil/vibe/namn rört
  före Generate). Det svarar på Calles hypotes — hur många skjutsar alls, före första resultatet.

**Förstavy (wow-grind):**
- Yta: §00 GENERATE, /demo och inloggad onboarding.
- Promotad handling: butiks-URL-fältet → kvitto → Generate (leder till WOW: katalog med omslag,
  kapitel, logga, miljöbilder, story, kontakt på under en minut).
- Viskar: kalkylark · bildmapp · exempeldata · stil · vibe · namn (två textrader).
- Ersätter: acid-knappen "Try it with sample data" över dörren; de fem uppfällda blocken; den
  fristående Generate-knappen längst ner (flyttar in i kvittot).
- Mätt: 13 handlingar före → 1 promotad + 6 viskningar efter (räkna om i Chrome på riktig state
  efter bygget, skriv siffran här).

**End user:** hon klistrar in sin adress, ser vad vi hittade, trycker en knapp — och katalogen ser
ut som hennes butik. Vill hon skjutsa känslan står spakarna kvar, en rad bort, före eller efter.

**BYGGT 2026-09-07 (Opus), mätt i Chrome på :9003 mot dev-servern — före OCH efter, samma yta.**

| | före (HEAD, återställd för mätningen) | efter |
|---|---|---|
| handlingar före första resultatet | 13 knappar/fält **+ 2 klickbara släppzoner** | **9** (fält · hämta · 6 viskningar · knappen) |
| promotade (acid) handlingar | 2 — "prova med exempeldata" ÖVER dörren, "generera" under | **0 utan data · 1 med data** |
| synliga stilkort / släppzoner innan de kallas fram | 6 kort, 2 zoner | 0 |
| efter importen | samma 13 | **5** (knappen i kvittot · byt källa · 3 viskningar) |

Ytan nu: rubrik → adressfältet → *Ingen butik? kalkylark · bildmapp · exempeldata* → *Styr
känslan: stil · vibe · namn* → knappen. Kvittot bär knappen så fort en källa finns, med skörden
listad rad för rad (miljöbilder, färger, **stilen läst ur din sajt: Apotek** — den sista är
`signals-fill-empty-vibe` som blir SYNLIG, alltså PLG-grindens "upptäckt" gratis).

**TVÅ FEL SOM FIXEN SJÄLV INFÖRDE, båda fångade i browsern och inte i koden:**
1. **Textlänken öppnade en OS-filruta.** Första versionen lät "kalkylark" både fälla upp rutan och
   klicka den. En systemdialog som hoppar upp ur en liten textlänk är abrupt, och den stjäl
   drag-and-drop-målet från den som hellre släpper filen. Länken fäller nu bara upp rutan.
2. **🔑 "Hon har rört det" läste VÅR egen förifyllning.** Vakten som håller ett block uppfällt
   räknade `brandName` som bevis — men det fältet förifylls ur feeden (rad ~736), så varenda
   butiksimport fällde upp hela stilblocket av sig självt och ytan var tillbaka där den började.
   Bara hennes egna tangenttryck och klick räknas nu (`steerTouched`). Regressionen är pinnad i
   e2e-testet, för den syns inte i koden — bara på skärmen efter en riktig import.

**Test:** `tests/e2e/generate-single-door.spec.js` (3 fall) — antalet handlingar har ett tak (9),
inga stilkort eller släppzoner före viskningen, viskningen fäller upp dem på plats, kvittot bär
knappen, och exakt EN promotad handling finns när det finns data. Samma form som hjältens
grind-test. Hela sviten grön: 871 unit + 123 e2e, bygge och lint rena.

**Hero-texten** säger inte längre "describe the look" (sv+en) utan vad maskinen HÄMTAR: produkter,
priser, bilder, logga, färger och formen på sajten. Looken är skördad, inte efterfrågad.

⚠️ **Det receptet INTE kunde lova:** kortet ville lista "brand story · kontakt" i kvittot. Den här
dörren hämtar dem inte — se nya kortet `generate-door-misses-story-and-contact`. Kvittot listar
bara det som faktiskt kom med, vilket är hela poängen med ett kvitto.

---
id: generate-door-misses-story-and-contact
status: todo
priority: P1
tags: [ingest, growth, wow, onboarding]
created: 2026-09-07
---
## Generate-dörren hämtar aldrig brand story eller kontaktuppgifter — bara den inloggade gör det
**Mätt 2026-09-07 (grep över hela repot, inte en gissning):** `adoptSiteIdentity` — funktionen som
skördar logga, färger, omslagsbild, **brand story**, **kontaktuppgifter** och som TÄNDER sidorna
som bär dem — har exakt EN anropare: `finishImport` (`afterImport.js:662`), som i sin tur bara
anropas från `ImportFromUrlDialog.jsx:105`. Alltså den INLOGGADE URL-dörren i Tables.

`GenerateFlow` (/demo/onboarding och onboardingens generate-gren) gör något annat: den anropar
`captureSiteDesign` direkt och konsumerar **bara logga + tre färger**. Brand story-sidan och
kontaktblocket på omslaget fylls aldrig i den vägen.

**Varför det är ett P1:** Calle 2026-09-07: *"Största wow:et är ju alla assets vi plockar
automatiskt med product data + images, Brand Story, Logo, Mood images, Contact details."* Det är
sant — i den dörr som kräver konto. Den dörr en FÄRSK besökare möter (och den i Calles skärmbild)
levererar en delmängd. Kvittot i `wow-generate-single-door` listar därför bara det som faktiskt
kom med, och det är kortare än löftet.

**Att göra (ordning, och ingen genväg förbi punkt 3):**
1. Låt generate-vägen skörda samma stoff som verktygsdörren — `adoptSiteStoryAndContact` finns
   redan och är ren nog att anropas därifrån; det som saknas är `/api/site-story`-anropet.
2. **Dubbelhämtning är den uppenbara fällan:** wizarden kör redan `captureSiteDesign` med sen
   bindning för loggan. `adoptSiteIdentity` gör BÅDA i ett anrop — antingen används den (och den
   befintliga logo-avläsningen tas bort), eller så återanvänds svaret. Inte två capture-anrop.
3. **🔑 ORDNINGEN ÄR EN RIKTIG FÄLLA, inte en detalj:** `runGenerate` kör
   `resetForGuest()` + `resetPagesForGuest()` i demoläge INNAN den genererar. Allt som skrivs till
   profilen före det ögonblicket raderas. Skörden måste alltså landa EFTER återställningen — eller
   bäras som data in i genereringen i stället för att skrivas i förväg.
4. När det är på plats: lägg tillbaka `brand story ✓` och `kontaktuppgifter ✓` som rader i
   kvittot (`harvestLine`, radvakt per post — se `wow-generate-single-door`).

**Vakt:** gästkvoten. Ett extra endpoint-anrop per besökare måste räknas som det är, och får aldrig
fördröja produktkvittot (samma fire-and-forget-regel som loggans avläsning redan följer).

---
id: signals-fill-empty-vibe
status: done
priority: P1
tags: [ingest, design, conductor, wow]
created: 2026-09-07
---
## Tom vibe fylls av sajtens egna signaler — URL-only slutar ge standardmallen
**Mätt gap:** `capture-site.js:439` mäter sajtens form (`signals`: radius, skugga, ink-share,
hero-share, textmängd + `domStyles` fonter/färger). `src/lib/coverSignals.js` väger dem
(`readSite` → `character`, `intensity`, `intensityTier` = material/editorial/poster, `familyScores`,
`matchCompositions`, med `confident`-vakt). **Ingen konsument** utanför filen + tester.
Samtidigt: `resolveVibe('')` → `nordic-minimal` "som standard" (`vibeRules.js:128`). Goatlane och
en apotekare får samma mall. Det är därför stilfrågan står i formuläret.

**Bryggan — additiv, sex rader, ingen ny modell:** `STYLE_PRESETS` (`onboardingStyle.js:14–19`)
bär redan `vibe`-text + `templateId` + `paletteId` per stil. Så:
1. I `runGenerate` (rad ~1606), när `!vibe && !stylePreset && siteIdentity?.spec`: kör
   `readSite(spec)`. Bara om `confident` → välj preset ur (tier, character, mörk bakgrund, värme):
   · `poster`/`editorial` + hög kontrast → `editorial`
   · mörk bakgrund (`bgColor` låg luminans) → `noir`
   · `material` + varm accent/papper → `warm`; `material` + sval, låg intensitet, sans → `scandi`
   · `material` + låg chroma + hög whitespace + serif → `apothecary`; teknisk sans, tät → `tokyo`
   Mappningen skrivs REN i `coverSignals.js` (`presetForSite(site) → presetId|null`) så den är
   enhetstestbar utan store.
2. Skicka presetens `vibe` in som vibe (så `resolveVibe` väljer mallen med skäl) OCH presetet som
   `stylePreset` (så paletten följer med, samma väg som ett klick på kortet). Ingen ny skrivväg.
3. **Skälet i rälsen** (`GenerationSummaryRail`, `d.reason`) ska säga varifrån: *"Valde Editorial
   ur din sajt: serif, hög kontrast, mörk accent"* — inte "som standard". Redan hover-text; rör
   inte ytan mer än strängen (WOW-grinden).
4. Hon har alltid sista ordet: skriven vibe eller valt kort vinner precis som i dag (vakten i
   punkt 1 gör bryggan inert så fort hon rört något).

**Verifiera först (Opus):** att `signals`/`domStyles` överlever hela vägen till `design.spec`
(wizarden får `design.spec` på rad 770) — hittills har bara `logo`/`bgColor`/`textColor`/
`accentColor` lästs därifrån, så vägen är inte bevisad. Faller det: bär dem med genom samma svar,
ingen ny request.

**Test:** unit på `presetForSite` med de frysta butiksfixturerna (kortet "Frysta butiksfixturer")
— goatlane ska INTE ge `nordic-minimal`; en icke-`confident` avläsning ska ge `null` (då gäller
dagens default, oförändrad). Paritetstest: samma preset som ett manuellt klick på kortet ger samma
`documentStyles`.

**Vakter:** deterministiskt, 0 credits (skyddsräcke 2). Additivt: tom vibe utan sajt beter sig
exakt som i dag. Ingen LLM.

**End user:** hon klistrar in adressen och katalogen har hennes butiks karaktär utan att hon sagt
ett ord om stil — och rälsen berättar varför, så första regi-gesten är ett klick bort.

**BYGGT 2026-09-07 (Opus) — och TRE saker föll ut annorlunda än kortet trodde.**

1. **Kortets föreslagna beslutsträd höll inte mot verkligheten.** Det lutade mot `site.tier` och
   täthet. Mätt genom prods `/api/capture-site` på goatlane.com, tekla.com och stutterheim.com:
   ALLA TRE hamnade i `intensityTier`s breda mellanband ("editorial" = allt med intensitet ≥ 0.2),
   och alla tre hade mättad bläckandel (luft 0.18 / 0.05 / 0.00) eftersom varje butik möter
   besökaren med en helskärms-hero. Första trädet gav därför `tokyo` på alla tre — ett träd som
   mäter något varje butik har lika mycket av väljer ingenting. Omskrivet på det som faktiskt
   varierar: papperets mörker och värme, färgstyrkan, rubrikens typsnittsfamilj. Tier används bara
   för sitt yttersta läge (poster). Utfall nu: goatlane → `apothecary` (antikva, omålad),
   stutterheim → `tokyo` (svartvit sans, stor bild), tekla → `scandi` (sval kulör i sans).
2. **Bevisen kastades av en grind som har rätt i sitt eget ärende.** `cleanCapturedFont`
   (`brandIngest.js:311`) släpper bara typsnitt vi kan RITA, så goatlanes `minion-3-subhead` (en
   riktig antikva) blev `Inter` — och bryggan läste sajten som sans. Renderbarhet och avläsning är
   olika frågor: råa namn (`headingFontRaw`/`bodyFontRaw`) rider nu med i `signals`, som ingen
   ritar med, och `normalizeSignals` läser dem först. Utan det hade hela kortet gett fel svar
   precis där det syns mest.
3. **`SERIF`-listan kunde inte sina egna typsnitt.** Minion, Sabon, Chronicle, Publico, Recoleta,
   Domaine, Utopia, IvyPresto tillagda — mätt behov, inte gissning (goatlane).

Kedjan som byggdes: `capture-site` (oförändrad) → `captureSiteDesign` bär `signals` + råa
typsnittsnamn in i `spec` (BÅDA grenarna; generate-vägen kör `skipVlm` och landar i DOM-grenen) →
`presetForSite(readSite(spec))` i `coverSignals.js` (ren, ingen import) → `runGenerate` skickar
presetens vibe till motorn och presetets id till `applyStylePreset` — exakt de två värdena ett
klick på stilkortet skickar. Beslutsraden skrivs om till *"Valde X ur din sajt: antikva, tät
sida"* (`siteStyleTraits`, max tre drag).

**Test:** `tests/unit/presetForSite.test.js` (19 fall). Frysta `domStyles.json` för de tre
butikerna ligger i `tests/fixtures/stores/*/` — kortet antog att de frusna fixturerna redan bar
dem, det gjorde de inte (de är produkt-/sitemap-fixturer), så de hämtades och trimmades till de
fält `normalizeSignals` läser. Vakter i testet: de tre butikerna måste ge TRE OLIKA mallar (annars
har diskrimineringen gått förlorad igen), varje returnerat id måste finnas i `STYLE_PRESETS`,
varje presets vibe-text måste lösa till presetets EGEN mall (annars väljer motorn mall A och
presetet skriver över med B, och beslutsraden ljuger), och `spec` måste bära signalerna hela vägen
— den sista är regressionsvakten mot precis det hål kortet öppnade med. Hela sviten grön (65 filer,
871 tester), bygge + lint rena.

⚠️ **Calles smakdom kvarstår på ETT val:** goatlane → `apothecary` (aesop-clean: antikva, lugn).
Formen är korrekt avläst (deras rubriker ÄR Minion), men "apotek" för en golfsneaker är ett ord,
inte en look — titta på katalogen och säg om mallen känns rätt. Ingen av de tre mätta butikerna
fyrade `noir`-grenen: proben läser BODYNS bakgrund, som är vit även på sajter vars förstaskärm är
kolsvart av en hero-bild. Grenen är kvar (den är korrekt när den fyrar), men mörka varumärken nås
i praktiken inte av den i dag — ett eget kort om det visar sig spela roll.

---
## ▶ DE NÄSTA 30 BESÖKARNA 2026-09-04 — Calles ram, Fable-dom, EN lins

Calles fråga: *"av allt som upptäckts och kvar i backloggen, vad skulle du prioritera sett till
att vi endast vill leverera ett bra intryck och en bra upplevelse till kommande 30 nya besökare,
likt Gustav på Goatlane?"* Linsen är alltså en FRÄMLING som klistrar in sin butiks-URL, oguidad,
EN gång. Allt som inte träffar den vägen är utanför ramen — inte dött, bara inte nu.

**Vad Gustav faktiskt mötte 2026-09-03 (mätt, inte antaget):** ~16 s till 7 sidor — den delen är
redan bra. Fyra saker skar sig: språket bytte mitt i flödet · omslaget saknade hans logga · 24 av
50 produkter utan förklaring · och när han ville visa någon: en vägg precis i wow-ögonblicket.
Två av fyra är åtgärdade sedan dess (loggan 2026-09-03 kväll, "24 av 50"-kvittot samma dag).

**Ordningen. Kör uppifrån och ned — och notera att 0 är en grind, inte en uppgift.**

0. **DEPLOYEN.** Prod stod på `ca23adb` i över en timme med grön CI och tre opublicerade commits
   (2026-09-04, 00:20–01:30). Ingen CF-token i sessionen → kunde varken se kön eller trigga om.
   Så länge den står stilla får besökare 1–30 den GAMLA upplevelsen, utan sin logga på omslaget,
   oavsett vad vi bygger. **Skicka inte Gustav-utkastet förrän hashen bytt** — han är besökare #1
   och får bara ett första intryck. Åtgärd: Calle öppnar CF Pages-dashboarden.
1. `wow-landing-language-split` — språkmixen på landningssidan. 100 % exponering.
2. `wow-guest-share-dead-end` — gästens delning var en mening utan dörr. **Lager 1 byggt
   2026-09-04** (den befintliga `createShare`-grinden inkopplad); lager 2 — låt gästen faktiskt
   dela — väntar på Calles beslut, för det ger bort ett av kontots få verkliga skäl.
3. **Verifiera loggfixen mot en riktig butik på PROD** när deployen landat. Fixen är bevisad med
   12 enhetstester lokalt, men hela kortets historia är att kedjan föll i verkligheten — tre
   gånger visade bara prod sanningen ([reference_tests_prove_parts]).
4. `ur-product-cap-is-silent`s nästa steg: **mät** varför taket är 24 och vad 48 kostar i
   importtid och lagring, innan någon rör siffran. Kvittot har tagit bort tystnaden; kvar är
   halva sortimentet. Inte före 1–3.
5. `wow-cover-blur-lifestyle` — omslaget som kampanj. Äkta wow-delta, men det är polish ovanpå
   något som fungerar; 1–4 är trasigt-eller-osynligt.

**Medvetet UTANFÖR ramen:** MCP-spåret (redan beslutat: efter Håkan), kapitelmotorn,
mallvokabulären, import-på-befintligt-konto (de 30 är nya gäster), editorns breda i18n-glapp
(se `wow-landing-language-split` §Avgränsning — det är en pågående skiv-serie, inte en kvällsfix).

⚠️ **Och en rad utanför Calles egen ram, som ändå måste sägas:** `user-research-hakan-cathy` väger
tyngre än alla fem punkterna ovan. Trettio anonyma besökare är mindre värda än två varma leads som
väntat sedan 10 juli. Ramen sa "de 30", så ordningen ovan svarar på den frågan — men den som
prioriterar för intäkt börjar med Håkan.

## ▶ CALLES SMÅFYND 2026-09-04 — loggan igen, menytypografin, startläget 4/rad

Tre fynd ur Calles egen goatlane-session (Gustav-testet). Två är byggda och mätta samma dag;
det tredje är det som betyder något och det är INTE löst — det är bara mätt en bit till.

---
id: ur-logo-absent-in-calles-session
status: done
priority: P1
tags: [user-research, cover, bug, trust]
created: 2026-09-04
---
## Loggan föll på en TYST utgång — 503 "upptagen" tog hela logotypen med sig
**Calle 2026-09-04, skärmdump:** goatlane-omslaget bär ingen logotyp, och inspektorns
ELEMENT ▸ LOGO säger "Lägg till en logotyp" — alltså **tom** `brandLogo`, inte en blockerad
skrivning (en blockerad hade visat "Byt / ta bort").

**Fyra kandidater. Tre föll på mätning samma dag:**
 1. ~~Gammal kod (deployfönstret)~~ — prod stod på `40ffc06` från **07:51 UTC**, hans profil
    skrevs **07:53 UTC**. Han körde den fixade koden.
 2. ~~Lagringstaket~~ — hela hans workspace i molnet är **44 kB** (`produlog-data` 29 k,
    `images` 9,7 k, `catalog-pages` 3,7 k, `profile` 617). Inget tak i närheten.
 3. ~~Avläsningen/servern~~ — `curl` mot prod `/api/capture-site` med **exakt appens body**
    ({url}, inget skipVlm) ger 200 på 20,8 s med `domStyles.logo` = **136 638 tecken**,
    `logoFrom: 'named'`. Klientens mappning i `brandIngest.js:406-445` läser just det fältet.
    Dessutom: gästvägen på prod bär loggan hela vägen (profil 137 342 tecken, överlever
    omladdning, renderas på omslaget — verifierat i Chrome).
 4. **KVAR — en tyst utgång.** Hans molnprofil skrevs **EN gång, 07:53:11.458**, två millisekunder
    efter produktdatan, och ALDRIG DÄREFTER. En lyckad avläsning skriver 20–40 s senare.
    `brandSources: []`, `brandFieldSources: {}`, `websiteUrl: ""` — inget spår. `finishImport`
    KÖRDE (namnet "GOATLANE" är dess `seedBrandName`), men `adoptSiteIdentity` returnerade utan
    att skriva. Den enda utgången som gör det utan att lämna spår i datat är
    **503 "Browser Rendering är upptagen"** — svarets andra utgång, ett övergående
    kapacitetsfel som `captureSiteDesign` rapporterar som `{ busy: true }` och som
    `adoptSiteIdentity` svalde helt.
**Byggt 2026-09-04 (`b04e895`):** (a) **ett** återförsök efter 5 s, bara vid `busy` — ett riktigt
nej ("sajten bär sitt namn som text") hämtas aldrig två gånger; (b) varje utgång skriver sitt
utfall till `window.__produlogLogoRead` (`no-url` · `busy` · `capture-failed` · `threw` · plus
`adoptSiteLogo`s fem orsaker). Funktionen är fire-and-forget — fyra tysta `return` såg likadana ut
för användaren OCH för oss, och halva felsökningen ovan gick åt till att utesluta det som en rad
hade svarat på. Diagnostik, aldrig dokumentdata: `window`, aldrig en store som persisteras.
**Vakt:** 3 fall i `tests/unit/afterImport.test.js`.
**KVAR — kvittot till användaren** (`logo-adopt-receipt`): ett återförsök täcker ett övergående
fel, men när också det andra försöket faller står hon fortfarande utan logotyp och utan ett ord.
Dörren att peka på finns redan (loggrutans "Hämta från min webbplats…").
**End user:** hennes logotyp överlever en sekund av otur i Cloudflares renderingskö. Och nästa
gång den ändå uteblir går det att svara på VARFÖR, på en sekund i stället för en förmiddag.

---
id: picker-menu-chrome-type
status: done
priority: P2
tags: [ui, chrome, bug]
created: 2026-09-04
---
## Bildväljarens meny stod i brödtextens font — och hade ALDRIG haft någon sidmarginal
**Calle 2026-09-04:** "kan vi köra samma Font på denna Bild upload modul samt ha lite mindre font
så vi har lite mer marginal ut mot box kanten?"
**MÄTT i DOM:en (localhost:5003, svenska strängar) — halva orsaken var osynlig:** raderna bar
`className="… px-3 py-1.5 text-xs"`, men computed style gav **`padding-left: 0px`** och
**`font-family: Inter Tight`**. `produlog-system.css:162-163` sätter `font: inherit` och
`padding: 0` på `.pl-root button:not([class*="pl-btn"])` — specificitet (0,2,1) mot Tailwind-
klassens (0,1,0). Menyn hade alltså aldrig haft den marginal som stått i koden sedan den skrevs.
**Tredje gången samma regel biter i samma fil** (den tog färgen två gånger tidigare) —
[reference_disconnected_control]: kontrollen finns, effekten når aldrig fram.
**Byggt:** typografi och padding sätts INLINE (`var(--mono)` · 11 px · 0.01em · 8/16 px), där de
inte kan förlora. `MENU_W` ommätt på de riktiga strängarna: mono 11 px ger 168 px text för
"Klistra in en bildadress…" → 221 px rad → **240** (var 216). Verifierat efter ändringen:
JetBrains Mono, 11 px, `padding-left: 16px`, noll radbrytningar på svenskan.
**End user:** menyn ser ut som resten av appen i stället för en främmande popover, och texten
andas ut mot kanten.

---
id: default-four-per-row
status: done
priority: P2
tags: [catalog, defaults, wow]
created: 2026-09-04
---
## Ett nytt varumärke startar på fyra produkter per rad
**Calle 2026-09-04:** startläget för nytt varumärke och katalog-från-scratch ska vara 4/rad.
**Byggt i `defaultDocumentStyles`** (`src/data/catalogDefaults.js`) — INTE i lookbook-
dispositionen: dess `cardsPerRow: 3` är mätt (två produktrader per sida) och står orört, så den
som väljer Lookbook i menyn får fortfarande 3. Befintliga kataloger rörs aldrig; deras värde
ligger i `stored.documentStyles` och vinner över basen.
**En följdeffekt som mätningen fångade:** `closestDispositionId` kräver exakt träff på fem axlar,
så 4/rad gör startläget omatchbart — utan åtgärd hade uppläggsmenyn stått UTAN markering på varje
ny katalog. Defaulten bär därför ett explicit `dispositionId: 'lookbook'`, samma mekanism som när
man justerar en spak efter att ha valt ett upplägg (`LayoutModeToggle.jsx:27`).
**Vakt:** `tests/unit/defaultDisposition.test.js` — de två medvetna avvikelserna från lookbook-
formen står nu i EN lista (`DELIBERATE_OVERRIDES`), så en tredje måste skrivas in medvetet i
stället för att smyga in. 805 unit-tester gröna.
**End user:** hennes första katalog visar fyra produkter per rad direkt — tätare uppslag, färre
sidor, och det hon ändå brukade ställa in för hand.

## ▶ SÄKERHETEN PER KOMPONENT 2026-09-04 — Calles fråga, mätt jämförbart

**Calles fråga:** *"är About och Contact details lika säkert nu som logga och övrigt?"*
Svaret krävde en mätning som aldrig gjorts: **loggans träffsäkerhet över flera butiker.** Den var
bara verifierad på goatlane. Mätt mot prod `/api/capture-site`, samma butiker som story-mätningen:

| komponent | träff | väg | infrastrukturrisk |
|---|---|---|---|
| berättelse (about) | **9/12** | `/api/site-story`, ren fetch | ingen kö, ingen kostnad |
| sociala konton | **9/12** | samma | samma |
| bilder till berättelsen | 8/12 | samma | samma |
| **logotyp** | **4/6** | `/api/capture-site`, browser | 503-kö (tog loggan 2026-09-04) |
| adress | 2/12 | `/api/site-story` | – |
| kontaktmejl | 3/12 | samma | – |

**Domen: about + sociala är minst lika säkra som loggan — troligen säkrare.** Högre träffprocent
(75 % mot 67 %) OCH en väg som inte kan fastna i Browser Rendering-kön. Adress och mejl är klart
svagare och ska behandlas som bonus i bonusen.

---
id: logo-embed-silent-failure
status: done
priority: P2
tags: [ingest, logo, bug, trust]
created: 2026-09-04
---
## `logoFrom: "named"` utan logotyp — tredje tysta utgången samma dag
**MÄTT 2026-09-04 mot prod:** stutterheim.com svarar `logoFrom: 'named'` och `logo: ''` (noll
tecken). DOM-vägen HITTADE alltså en logotyp i den renderade sidan, men `embedLogo()`
(`capture-site.js:492`) returnerade `null` — och den har fyra `return null` som alla ser likadana
ut: icke-ok svar, fel content-type, större än `LOGO_MAX_BYTES` (250 kB), eller ett kastat fel.
Svaret påstår därmed att loggan hittades medan fältet är tomt.
**Exakt samma defektklass som `adoptSiteLogo` (löst i morse) och `learn:none` (löst i eftermiddag)
— tredje gången på ett dygn.** Fixen är densamma: returnera en ORSAK, inte `null`, och låt
`logoFrom` bära den (`named:too-big`, `named:http403`, `named:not-an-image`).
**Vakt:** unit-test på `embedLogo` med fyra fejkade svar → fyra olika orsaker.
**End user:** när logotypen uteblir kan vi säga varför i stället för att visa ett tomt omslag —
och vid `too-big` kan vi skala om i stället för att ge upp.

### ✅ BYGGT 2026-09-04 kväll — orsaken går hela vägen från servern till fönstret
`embedLogo` returnerar nu `{ dataUrl, reason }` och kan aldrig svara `null` ensam. Åtta namngivna
utgångar: `no-logo` · `bad-url` · `bad-protocol` · `http<status>` · `not-an-image:<typ>` · `empty` ·
`too-big:<n>kb` · `threw:<namn>`. `logoFrom` bär orsaken (`named:too-big:412kb`), och den slutar
INTE på servern: `brandIngest` skickar `logoFrom` vidare in i specen och `adoptSiteIdentity` lägger
den på `window.__produlogLogoRead` — annars hade förklaringen funnits på ett ställe där ingen kan
läsa den (`reference_harvest_needs_three_steps`, samma lärdom en nivå upp).
**Vakt:** `tests/unit/embedLogo.test.js` — fyra fejkade svar måste ge fyra SKILDA orsaker
(`new Set(reasons).size === 4`); ett test som bara kollat `dataUrl === null` hade varit grönt
genom hela buggen.
**Storleken står MED i orsaken med flit:** skillnaden mellan 260 kB (som en omskalning hade räddat)
och 4 MB (en hero-bild som råkat matcha) avgör om omskalningsgrenen är värd att bygga.
**Omskalningen är alltså INTE byggd** — den var en hypotes i kortet, och mätningen får avgöra.
Uppföljning: `logo-embed-rescale-if-measured`.

---
id: logo-quality-apple-touch-icon
status: open
priority: P2
tags: [ingest, logo, quality]
created: 2026-09-04
---
## En app-ikon är inte en logotyp — sandqvist får en kvadrat på omslaget
**MÄTT 2026-09-04:** sandqvist.com ger `logoFrom: 'apple-touch-icon'`, 5 382 tecken. Det är
sajtens **app-ikon** — kvadratisk, ofta bara en symbol eller en bokstav på färgad platta, gjord
för en hemskärm. På ett omslag läser den som en favicon, inte som ett ordmärke. Kedjan i
`capture-site.js:213-257` faller igenom fem steg och tar app-ikonen som SISTA utväg, vilket är
rätt tänkt — men användaren får inte veta att det är den sämsta kandidaten.
**Exakt fix, litet:** behåll fallbacken men märk den. `adoptSiteLogo` skriver loggan som i dag,
och tolkningspanelens kvitto säger "vi tog din app-ikon — byt gärna till din riktiga logotyp"
med en direktlänk till loggrutan (fjärde dörren finns redan). Alternativt: skriv den INTE
automatiskt utan erbjud den, samma mönster som `mood-image-chooser`.
**Grind:** Calles smak på vilket av de två som är rätt — automatiskt med kvitto, eller erbjudande.
**✅ CALLES BESLUT 2026-09-04:** *"ifall inte vanlig logga finns så är app ikon bättre än inget."*
Alltså **automatiskt med kvitto** — fallbacken skrivs som i dag, erbjudande-varianten är död.
Kvar att bygga: kvittot i tolkningspanelen ("vi tog din app-ikon — byt gärna till din riktiga
logotyp") med direktlänk till loggrutan. Ett tomt omslag är alltid sämre än en app-ikon; det enda
felet vore att inte SÄGA att det är en app-ikon.
**End user:** hon slipper upptäcka själv att omslaget bär en app-ikon i stället för hennes märke.

## ▶ IMPORTMODELLEN 2026-09-04 — Fable-dom på Calles prioordning (Opus exekverar korten)

**Calles ram:** kärna = produktdata + produktbilder · nära kärna = loggan · bonus = story,
kontakt, miljöbilder. Mål: träffa nära 10 av 10 oavsett plattform; där vi faller, dölj snyggt.
Hård regel: **förstör aldrig det som redan fungerar (goatlane/Shopify).**
Underlag: `specs/plattformstest-2026-09-04.md` (Del 1 + Del 2, allt mätt samma dag).

**Domen på de tre omdömesfrågorna:**
1. **Tunn katalog slår ingen katalog — ovanför ETT golv: varje kort bär en bild.** Golvet finns
   i praktiken redan (`storeProducts.js:165` räddar `og:image` när JSON-LD saknar bild — min egen
   0,8-mätning missade den räddningen, rättelse i specen §D2.4). Dispositionerna är byggda för en
   bild per produkt: lookbook, rutnät och uppslag visar ETT foto per kort. Så en 1-bilds-katalog
   är inte pinsam — den är en lookbook. Det som saknas under 1,0 är inte rendering utan URVAL
   (omslag, miljö, varianter) — och det är per Calles egen ordning bonuslagret.
2. **Fallback-lagret håller för 1 bild — inte för 0.** En butik där många kort blir grå rutor ska
   inte tvingas in i lookbook-defaulten: formen ska väljas av datat (kort 4). Det ÄR "starka
   fallbacks genom starka templates" översatt till kod — dispositionerna är redan data.
3. **Gissa exakt EN adaptiv runda, sedan fråga ärligt.** Stickprovs-inlärningen (kort 2) är
   begränsad till ~5 hämtningar. Faller den står dagens feed-URL-fråga kvar. Ingen
   browser-rendering för produkter — den kön kostade oss loggan i morse.

**Ordningen är 1 → 2 → 3 → 4, och kort 1 är en grind, inte en uppgift bland andra:** utan
frysta fixturer är varje förbättring för nya plattformar ett vågspel mot goatlane.

---
id: ingest-fixture-regression-suite
status: open
priority: P1
tags: [ingest, test, infra]
created: 2026-09-04
---
## Frysta butiksfixturer — regeln "förstör aldrig goatlane" blir ett test i stället for en ambition
**Varför först:** varje fix i dörrlogiken (kort 2–3) rör `storeCrawl.js`, som Shopify-vägen delar.
Calles regel går inte att hålla med försiktighet — bara med ett test som faller när goatlane faller.
**Exakt fix:** `tests/fixtures/stores/<sajt>/` med NEDSKURNA snapshotar från dagens mätning:
goatlane `products.json` trimmad till 3 produkter + `meta.json`; per jsonld-butik (tekla,
nudiejeans, byredo, sandqvist) 2 produktsidors HTML (bara `<head>` + produktsektionen),
robots.txt-fragment och sitemap-fragment; stutterheim/asket som DAGENS kända nollor.
Nytt `tests/unit/ingestDoors.fixtures.test.js` som kör dörrarna (importera ur `storeCrawl.js`,
ingen nätverkstrafik) och låser per butik: vald dörr · ≥N produkter · varje produkt namn + ≥1 bild
EFTER `__page`-räddningen · goatlane får `coverCandidates` ≥1. Stutterheim-fixturen är dessutom
kort 2:s facit: när det kortet byggs vänds förväntan från "ingen dörr" till "jsonld, ≥10 produkter"
i SAMMA svit. `tools/ingest-doors-probe.mjs` förblir det levande verktyget mot nätet; fixturerna är
frysta kopior, inte färskvara.
**End user:** Gustav märker ingenting — och det är hela poängen: hans import kan inte tyst bli
sämre av att vi bygger för Teklas plattform.

---
id: ingest-learn-product-path
status: open
priority: P1
tags: [ingest, core, bug]
created: 2026-09-04
---
## Fem butiker öppnar fel sidor — lär mönstret ur ett stickprov i stället för att gissa
**Mätt (spec §D2.2):** stutterheim valde `/site-status`, asket en journalartikel, ourlegacy ett
magasin. Läsningen är HEL (Stutterheims produktsida ger Product-nod + h1 + og:image); urvalet är
trasigt. Roten: `pickProductUrls` faller tillbaka på HELA listan när `productPathRe` inte matchar
("hellre några fel sidor än inga alls") — och Stutterheims produktsidor heter
`/en-se/men/jackets/raincoats/…`.
**Exakt fix, två lager, båda i dörr 3 — Shopify-vägen rörs inte:**
1. **Negativfilter i `storeCrawl.js`** (ren funktion, testbar): stryk det som ALDRIG är en produkt
   — `/blogs?/`, `/journal/`, `/pages/`, `/policies/`, `/account`, `/site-status`, `/cart`,
   `/search`, `/collections$`. Räcker ensamt en bit: journal- och statusträffarna ovan dör här.
2. **Stickprovs-inlärning i `ingest-store/index.ts`** när regexen gav noll: hämta 5 SPRIDDA
   kandidater ur listan (jämnt fördelade, inte de 5 första), behåll de vars HTML bär en Product-nod,
   härled deras gemensamma sökvägsform (`derivePathPattern(goodUrls)` i storeCrawl — längsta
   gemensamma prefix-segment + djup), filtrera hela listan på den. <2 träffar i stickprovet →
   dagens beteende + dagens ärliga feed-fråga. Kostnadstak: 5 extra hämtningar, hårt.
**Vakt:** kort 1:s fixturer — stutterheim vänds till "jsonld, ≥10 produkter"; goatlane/tekla
oförändrade i samma körning.
**BYGGT OCH DEPLOYAT 2026-09-04 (v8 → v9), MEN BARA HALVT BEVISAT.** Lokalt: stutterheim
0 → 24/527 (`learned:women+accessories+men`), goatlane/tekla oförändrade. I PROD, samma kod byte
för byte: `learn:none`. Miljöskillnad, inte kodfel — datacenter-IP + egen UA mot ett botskydd
(alla 24 valda sidor gav också noll, alltså åtkomst och inte urval). En hypotes föll på vägen:
"ett prov per avdelning är ett lotteri när adressen är en 404" — två spridda prov byggdes och
prod svarade likadant. Noten bär nu utfallet per prov (`learn:none:http403x10` = botskydd,
`:no-ldx10` = ingen strukturerad data), så NÄSTA import avgör saken i stället för en förmiddag.
**MÄTNINGEN GJORD samma dag (inloggat konto, gästkvoten var slut): `learn:none:no-ldx10`.**
Tio lyckade hämtningar, noll 403, och ingen Product-nod i någon av dem. Plus `engine: "centra"`,
som bara kan sättas ur en sidas HTML. **Åtkomsten är alltså hel — Stutterheim serverar HTML utan
JSON-LD till vår server**, medan samma adresser bär en komplett Product-nod från en svensk
anslutning (fixturen bevisar det). Regionberoende innehåll, inte robotskydd. Båda mina hypoteser
föll: varken lotteriet eller botskyddet stämde.
**Kvar — och det är INTE mer urvalslogik.** Nytt kort `ingest-page-as-product-fallback`: läs
`og:*` + `h1` som produkt när sidan ser ut som en produktsida men saknar Product-nod
(`pageFallbacks` finns redan, men används bara när en Product-nod hittats — räddningen kan aldrig
rädda den som saknar allt). Mät först `finalUrl` för ett prov mot den lokala: en enda
språk-redirect kan förklara hela skillnaden.
**End user:** hon med butiken som inte heter `/products/` klistrar in sin adress och får sina
produkter — i stället för dagens "vi hittade inga produkter" fast sortimentet ligger i sitemapen.

---
id: ingest-jsonld-image-gallery
status: open
priority: P2
tags: [ingest, core, images]
created: 2026-09-04
---
## JSON-LD-dörren läser en bild där sidan bär sex — galleriet ligger i HTML vi redan hämtat
**Mätt (spec §D2.1 + rättelsen §D2.4):** golvet ≥1 bild/produkt finns redan (`og:image`-räddningen,
`storeProducts.js:165`). Gapet är DJUPET: Shopify ger 11,1 bilder/produkt, jsonld ~1. Kolumnen
"Fler bilder" (`slice(1,6)`) finns redan och står tom för varje icke-Shopify-butik — och utan djup
har omslagsvalet, miljöbild-rankningen och variantprickarna inget att välja på.
**Exakt fix:** `pageFallbacks` (eller en syskonfunktion `pageGalleryImages`) plockar ur SAMMA
redan-hämtade HTML: alla `<img>`/`<source>` i produktsektionen (main/[itemprop]/galleri-klasser),
absoluta URL:er, `SIZE_VARIANT_RE`-dedupe (finns redan som medveten dubblett), stryk ikoner/svg/
under ~200 px, tak 6/produkt. `storeProducts.js` fyller `images` med JSON-LD:ns + galleriets union.
Noll extra hämtningar. Mata samma skörd till en `coverCandidates`-motsvarighet för dörr 3 med
`MOOD_HINT_RE` — miljöbilds-vägen som Shopify-dörren fick 2026-09-03.
**Vakt:** tekla-fixturen kräver ≥3 bilder på minst en produkt; en fixtur med lazy-load-platshållare
(20px-fällan från 2026-09-03) får INTE räknas.
**End user:** Teklas katalog får bläddringsbara produktbilder och ett omslag med en riktig
kampanjbild — samma upplevelse som en Shopify-butik får i dag, utan att hon gör något extra.

---
id: import-disposition-by-data-shape
status: open
priority: P2
tags: [import, wow, templates]
created: 2026-09-04
---
## Formen väljs av skörden — tunn data ska landa i en form som smickrar den
**Domen bakom (fråga 2):** lookbook-defaulten är rätt när bilderna finns. En butik där bildtäckningen
är gles ska inte mötas av grå rutor i 2:3 — tabellen/linesheet ÄR den snygga formen för datatäta,
bildfattiga sortiment (wholesale-swappen finns redan). Det här är "dölj det som faller, visa snyggt
det som går" som REGEL i stället för tur.
**Exakt fix:** i `afterImport.finishImport` (bara `fresh`, aldrig befintliga kataloger): mät
skörden — bildtäckning (andel rader med bild), antal rader, kategorinärvaro. Täckning ≥0,8 →
dagens lookbook-default står. Täckning <0,5 → `classic-grid` eller `table` via SAMMA
`dispositionId`-mekanism som defaulten fick i dag. Skriv beslutet i `decisions[]` med skälet
("38 av 50 produkter saknar bild → tabellform"), så tolkningspanelen kan visa det och Kaisa tala
om det. Trösklarna MÄTS fram på fixturbutikerna innan de sätts — inte härleds.
**Grind:** WOW-grinden (förstavy!) + Calles smak på trösklarna innan `done`. Skyddsräcke 1 gäller:
bara befintliga store-actions.
**End user:** hennes första katalog ser avsiktlig ut oavsett vad sajten lämnade ifrån sig — aldrig
en sida med tomma grå rutor som ser trasig ut fast importen "lyckades".

## ▶ OM-SIDAN 2026-09-04 — Calles idé, mätt på fem riktiga butiker samma timme

**Calles fråga:** "vore grymt om about-texten kunde plockas till vår Brand story, samt en miljöbild
från den sidan till Brand story image (with human/person in it, if not any mood image) — då kan vi
aktivera vår sida Brand Story så den visas direkt, och finns ingen sådan sida vid importen så
skippar vi bara tyst den sidan."

---
id: ingest-brand-story-from-about
status: open
priority: P1
tags: [ingest, wow, cover, brand]
created: 2026-09-04
---
## Om-sidan är gratis råmaterial — 5 av 5 butiker gav en färdig varumärkesberättelse
**MÄTT 2026-09-04 mot fem riktiga butiker, ren `fetch` + regex, ingen browser-rendering:**

| Butik | Om-sidan hittad | Text extraherad | Rubrik |
|---|---|---|---|
| goatlane.com | ✅ `/pages/about` | ✅ 1 443 tecken | "For the Golf Course and Beyond" |
| teklafabrics.com | ✅ `/about-tekla` | ✅ 839 | "About Tekla" |
| stutterheim.com | ✅ `/stutterheim-stories/our-production` | ✅ 1 240 | "Our Production" |
| sandqvist.com | ✅ `/us/about-us` | ✅ 894 | "ABOUT US" |
| asket.com | ✅ men fel undersida | ⚠️ 584 | "The Capsule Wardrobe" |

**Två premisser föll på vägen, båda värda att ha skrivna:**
 1. **En Shopify-regel räcker inte.** Första försöket läste `div.rte` (Shopify-standard) och gav
    1/5: Tekla kör Next.js/RSC, Sandqvist Crystallize, Stutterheim WordPress. Regeln som fungerar
    är PLATTFORMSOBEROENDE — all text mellan taggar ≥120 tecken och ≥15 ord, efter att
    `script/style/nav/header/footer/form` strippats, med ett brusfilter (frakt · retur · cookies ·
    villkor · moms · betalning · nyhetsbrev) och ett kodfilter (`{};`, `=>`, `self.__`).
 2. **En naiv `<p>`-skörd tar FEL text.** På goatlane gav den fraktvillkor och åldersgränser ur
    en dold sidfotslåda — och rubrikerna "Shipping" och "Taxes & Duties". Goatlanes riktiga text
    ligger dessutom i `<h5>`/`<h6>`, inte i ett enda `<p>`. Brusfiltret är alltså inte en
    finputsning, det är det som skiljer en varumärkesberättelse från ett köpvillkor.
**Ingen browser-rendering, ingen modell, ingen kostnad, ingen 503-risk** — det är samma
kapacitetskö som just tog Calles logotyp (`ur-logo-absent-in-calles-session`), och den här vägen
rör den inte. Två extra HTTP-anrop: startsidan (för länken) och om-sidan.
**Exakt fix, tre delar:**
 1. **Serversidan** (`functions/api/capture-site.js` returnerar redan sidans DOM — men om-sidan är
    en ANNAN sida). Enklast och billigast: ett eget litet ändpunktsanrop `/api/site-story` som gör
    de två hämtningarna ovan och svarar `{ storyHeading, storyText, images[], social{}, address,
    email }`. UTVIDGAT 2026-09-04 (Fable-dom, Calles addering): kontaktfälten åker med i SAMMA
    svep — de kommer ur samma två HTML-dokument (JSON-LD Organization/PostalAddress, mailto: med
    hello@/order@-rankning, sociala länkar ur sidfoten; mätt 8/9 social, 5/9 adress, 5/9 mejl i
    spec Del 1). Varje fält är OBEROENDE och tomt är ett giltigt svar: kontaktblocket på omslaget
    fyller bara fält som finns, `page_brand` tänds bara med text — ingen platshållare någonstans.
    Om-kandidatvalet väljer på INNEHÅLL, inte sökvägsdjup (spec §4: Asket vill ha `/about`,
    Stutterheim har berättelsen på en undersida — hämta båda kandidaterna, mest brödtext vinner).
 2. **Klienten:** `adoptSiteStory(story, ref)` i `afterImport.js`, byggd som tvillingen till
    `adoptSiteLogo` — samma källbok (`canWrite`/`recordBrandSource`), samma regel att hennes egen
    text aldrig skrivs över, samma `reason`-retur så utgången aldrig blir tyst. Skriver
    `brandStory` (+ `tagline` ur rubriken om den är kort).
 3. **Sidan:** `specialPagesForImport` tänder `page_brand` BARA när det finns text. Calles regel
    ordagrant: finns ingen om-sida hoppas sidan tyst över — ingen tom platshållare, ingen
    avstängd knapp som pekar någon annanstans (det var hela `cover-logo-door`s läxa).
**INTE löst av mätningen — bilden.** Calle vill ha "en miljöbild med en människa i, annars vilken
miljöbild som helst". Om-sidorna BÄR bilder (4/5 gav 1–4 kandidater), men "finns en människa i
bilden" går inte att avgöra ur HTML. Tre vägar, i stigande kostnad: (a) ta största bilden på
om-sidan utan personbedömning — noll kostnad, ofta rätt eftersom om-sidor leder med miljöbilder;
(b) återanvänd `analyze-image` (Sonnet) på EN kandidat — en modell per import; (c) filnamns-
heuristik (`team`, `founder`, `story`, `portrait`) som gratis förfilter före (a). **Rekommendation:
bygg (a) + (c) nu och lämna (b) som ett eget kort** — en modell per import för att välja mellan
1–4 bilder är fel växel innan någon bett om det.
**Vakt:** unit-test med sparad HTML från alla fem butikerna (fixturer, inga nätanrop i sviten):
≥120 tecken text på var och en, INGEN träff på frakt/villkor, och en sjätte fixtur utan om-sida →
tom retur och `page_brand` förblir släckt. Plus asket-fallet som känt gap: länkvalet ska föredra
exakt `/about` framför `/about/<undersida>`.
**PLG-grinden:** yta = katalogens Brand Story-sida, som nu FÖDS ifylld · gest = ingen (den bara
finns där efter importen) · tillstånd = `brandStory` satt med källa `url` · mätning = andel
importer där sidan tänds. Upptäckten är alltså kvittot "Din berättelse följde med" i
tolkningspanelen, inte en ny knapp.
**End user:** hon klistrar in sin adress och får tillbaka sin egen berättelse, med sina egna ord,
på en färdig sida i katalogen. Det är den sida hon annars hade suttit och skrivit själv — och
texten finns redan, hon har bara aldrig fått den hit.

## ▶ URL-STEGEN 2026-09-04 — Calles riktning, Fable-dom: EN gest som skalar

**Calles fråga:** är URL-importen en lockare mot CSV/mappar, eller slutmålet i inloggad, mer
fullständig form? Plus visionen: "2–3 olika URL-importer, och voilà — ett helt bildbibliotek
mappat mot deras Dropbox / Shopify / Google Drive; vår import hämtar allt och kategoriserar och
taggar och skapar tabellerna."

**DOMEN: ingen antingen-eller. Lockaren och slutmålet är SAMMA DÖRR på olika trappsteg.**
Gesten "klistra in en URL" är produktens identitet. Gästen får den nedklippt (24 produkter, en
sajts bilder). Medlemmen får samma gest fullt utväxlad. CSV/mappar förblir alternativ för den som
har filer lokalt — inte fortsättningen. Den "lata" användaren är designmålet, inte ett problemfall.
Och taket på 24 slutar vara en brist och blir KROKEN: kvittot "24 av 50" ska bära inbjudan
"registrera dig så hämtar vi alla" — den ärligaste signup-anledningen vi kan ge, mer av det hon
redan sett fungera med sin egen data.

**Mätt utgångsläge (2026-09-04, inget av detta är gissning):**
 · `MAX_PRODUCTS = 24` hårdkodat i `ingest-store`; anropare får bara SÄNKA (rad 126–128). Shopifys
   `products.json` ger redan allt i full upplösning — taket är vårt, inte deras.
 · Källboken (`brandSources.js`) deklarerar redan `SOURCE_KINDS = [url, folder, drive, dropbox,
   csv, pdf, image, user]` — men den styr IDENTITETSFÄLT, inte bild-/tabellinnehåll. Fler källor
   för innehåll behöver inte en ny modell: biblioteket är naturligt additivt, tabellen är den
   svåra biten (→ `ur-goatlane-import-existing-account`).
 · `ingestFolder.js`/`buildIngestPlan` gör redan kategorier ur mappträd, taggning, bild↔SKU —
   REN och källneutral. Fjärrkällor ska producera SAMMA manifest, inte en egen pipeline.
 · Miljöbildsväljaren (`mood-image-chooser`) är byggd och prod-verifierad på goatlane: samma
   hämtning ger produkter + logga + 8 miljöbildskandidater, alla förvalda, bocka av.
 · 🔑 Premiss som FÖLL under research: Dropbox går INTE som ren klistra-in-länk — att lista en
   delad mapp kräver OAuth. Google Drive GÅR: en "alla med länken"-mapp listas server-side med
   bara en API-nyckel. Därför Drive före Dropbox, oavsett vad som känns vanligare.

**Ordning:** `url-full-import-for-members` → `url-harvest-any-page` → `url-drive-folder-import`
→ tabellsammanslagningen (bor i `ur-goatlane-import-existing-account`) → `url-dropbox-oauth`.
**Mätning i stället för gissning om lata spåret:** ett PostHog-event på nya kontons FAKTISKA
andrasteg (full omimport · CSV · mapp) — `plg_card`-familjens disciplin, ett namn, varianter i
properties. Utfallet styr investeringen efter steg 1.
**Sekvens mot allt annat:** korten körs EFTER Gustav-utskicket och Håkan/Cathy — de är bygge,
inte samtal, och samtalen är fortfarande viktigast.

**🔑 NYCKELREGELN (Calle 2026-09-04, gäller ALLT källarbete framåt):** *Vanessa ser aldrig en
API-nyckel.* Hon vet inte hur man hämtar ut ett API och ska aldrig behöva veta det. Hennes hela
tekniska vokabulär är: klistra in en adress · släppa en mapp · klicka en länk · (som absolut tak)
en "Anslut X"-knapp. Allt som kräver "inställningar → utvecklare → skapa token" är fel design för
henne per definition — det hör hemma i agentens värld, bakom MCP.

**Och konvergensen som gör att URL-stegen och MCP-spåret är SAMMA bygge, inte konkurrenter:**
Vanessa-i-dag når oss genom sina händer (gesterna ovan); Vanessa-i-morgon når oss genom sin
agent — och det är AGENTEN som pratar MCP, aldrig hon. Gest-vokabulären ÄR verktygs-vokabulären:
varje dörr som byggs Vanessa-enkel blir ett MCP-verktyg gratis, eftersom den redan är server-side
och manifest-baserad (butiks-URL → `ingest-store` · skörda-sida → `capture-site` · Drive-mapp →
manifest → `buildIngestPlan` · rendering → `planToSnapshot`, redan byggd med paritetstest).
Stabiliteten i MCP-erbjudandet kommer ur exakt det mönstret: verktygen wrappar SAMMA motorer som
UI:t med paritetstest som hindrar drift — erbjudandet kan inte glida ifrån appen, för det ÄR
appen. Se `specs/mcp-server-2026-09.md`; korten `mcp-*` körs oförändrat efter Håkan/Cathy.

---
id: url-full-import-for-members
status: todo
priority: P1
tags: [ingest, growth, plg, url-ladder]
created: 2026-09-04
---
## Hela katalogen för inloggade — och gästens kvitto blir kroken

**I dag:** `MAX_PRODUCTS = 24` för ALLA. Goatlane (50 produkter) blir 24; kvittot säger det ärligt
men erbjuder ingen väg till resten. En medlem som importerar sin butik får en halv produkt utan
skäl — kostnadsskyddet dimensionerades för gäster men träffar betalande.
**Exakt fix (hypotes tills mätgrindarna passerats):**
1. `ingest-store` paginerar `products.json` (250/sida) upp till ett SERVERTAK (~500) när anroparen
   är autentiserad; gästen behåller 24. Taket förblir en server-konstant — anropare kan aldrig
   höja över det (samma princip som i dag).
2. Gästkvittot uppgraderas: "24 av 50 importerade — registrera dig så hämtar vi alla 50." Byggs
   EFTER punkt 1, aldrig före: ett löfte utan leverans är en kvitto-lögn av klassen vi redan
   betalat för fyra gånger.
3. Medlemskvittot säger alltid vad som hämtades och varför ett ev. servertak klipper.
**⚠️ TVÅ MÄTGRINDAR FÖRE FÖRSTA KODRADEN:**
 · Edge-körtid för paginerad hämtning (250–500 produkter, flera sidhämtningar + bildmeta).
 · RENDERINGEN: 250 produkter i lookbook (3/rad, 2 rader/sida) ≈ 40+ sidor, och
   pagineringsmotorn mäter DOM. Mät katalogbyggtid vid 100/250/500 rader i dev-fixturen.
   Viker kurvan: sätt medlemstaket där den viker och deklarera det, i stället för att skeppa
   en katalog som fryser i wow-ögonblicket.
**PLG-grind:** yta = gästkvittot + importkvittot; gest = "registrera dig så hämtar vi alla";
tänds när `imported < total && isGuest`; mäts som `plg_card {capability:'full-import'}`.
**End user:** hon registrerar sig och samma knapp ger HELA hennes butik — inte en halv. Och som
gäst fick hon veta exakt vad ett konto ger, i stället för en generisk uppmaning.

---
id: url-harvest-any-page
status: todo
priority: P2
tags: [ingest, images, plg, url-ladder]
created: 2026-09-04
---
## Skörda VILKEN sida som helst — lookbooken, pressidan, kampanjsidan

**I dag:** bildskörden kör bara mot butikens startsida (via `capture-site` i importflödet), max 8
kandidater, och landar i väljaren "N bilder från <värd>". Handlarens lookbook-sida och pressida —
där de BÄSTA bilderna bor — går inte att peka på.
**Exakt fix:** en ingång i bildpanelen ("Hämta bilder från en sida…") som tar valfri URL, kör
SAMMA `capture-site`-skörd (den är redan sidneutral — DOM-baserad, plattformsoberoende, med
lazy-load-, storleks- och dedup-hanteringen från `ur-site-images-never-harvested` +
`mood-image-chooser`), höjer kandidattaket för den explicita gesten (8 → ~24; hon BAD om sidan,
då är fler kandidater hjälp, inte brus) och landar i SAMMA `SiteImagePicker` + mapp per värd
under Catalog Assets. Ingen ny renderare, ingen ny väljare — skalet är byggt och har redan
kostat oss två färgbuggar; det återanvänds, punkt.
**Gästkvot:** samma IP-kvot som butiksimporten (skörden kör en headless-browser och kostar).
**Vakt:** e2e som skördar en fixture-sida med kända bilder och verifierar att de ikryssade landar
i rätt mapp; unit på att taket 24 respekteras.
**PLG-grind:** yta = bildpanelen + SiteImagePickerns tomläge; gest = "Hämta bilder från en sida";
tänds när biblioteket saknar lifestyle-bilder; mäts `plg_card {capability:'harvest-page'}`.
**End user:** två-tre inklistrade adresser — butiken, lookbooken, pressidan — och hennes
bildbibliotek är befolkat med bilderna hon redan valt, utan en enda uppladdning.

---
id: url-drive-folder-import
status: todo
priority: P2
tags: [ingest, images, integrations, url-ladder]
created: 2026-09-04
---
## Google Drive-mapp via delningslänk — mappmotorn får sin första fjärrkran

**Varför Drive först och inte Dropbox:** mätt 2026-09-04 — Dropbox kräver OAuth för att LISTA en
delad mapp (ingen ren klistra-in-upplevelse finns), medan en Drive-mapp med "alla med länken" kan
listas server-side med bara en API-nyckel. Drive levererar alltså Calles "voilà" med exakt den
gest produkten redan lärt användaren: klistra in en länk.
**Arkitekturen är hela kortet:** en edge-funktion `ingest-drive` som listar mappen (Drive API
`files.list`, mappträd + filnamn + typer) och returnerar **SAMMA manifest som en släppt OS-mapp**
— sedan gör `buildIngestPlan` allt den redan gör: kategorier ur mappträdet, taggning, bild↔SKU
via filnamn, luckor + beslut. EN motor, ny kran. Ingen parallell pipeline (skyddsräcke 1), och
tolkningspanelen + källboken funkar utan ändring eftersom de sitter efter planen, inte i kranen.
**⚠️ MÄTGRIND FÖRE BYGGET:** hotlink-stabiliteten. Drive-bilder via `uc?export=view` kan
cookie-vägra eller rate-limita; alternativet `lh3.googleusercontent.com/d/<id>` har andra
begränsningar. Bevisa mot en riktig delad mapp (20+ bilder, olika storlekar) att bilderna
renderar stabilt i katalogen som länkade — annars är hela kortet en annan design (server-proxy
eller nedladdning), och DET beslutet ska fattas på mätning, inte upptäckas i prod.
**Kräver:** `GOOGLE_API_KEY` som server-hemlighet; felcopy som förklarar delningskravet
("mappen måste vara delad med 'alla med länken'") i stället för ett tyst nollresultat.
**End user:** hon delar sin bildmapp med en länk och klistrar in den — biblioteket byggs mappat
mot hennes egen mappstruktur, taggat och SKU-länkat, utan att hon laddar upp en enda fil.

---
id: url-dropbox-oauth
status: todo
priority: P3
tags: [ingest, integrations, url-ladder, parkerad]
created: 2026-09-04
---
## Dropbox — bara via OAuth, och bara efter att Drive bevisat mönstret

Mätt 2026-09-04: att lista en delad Dropbox-mapp kräver app-OAuth — det finns ingen ärlig
klistra-in-länk-version. OAuth betyder tokenlagring, refresh-flöde och en "Anslut Dropbox"-yta:
ett eget bygge, inte en kran. Parkerad tills `url-drive-folder-import` bevisat manifest-mönstret
och någon FAKTISK användare bett om Dropbox (mät efterfrågan innan bygget — kortet
`user-research`-spåret äger frågan). Adaptern återanvänder då exakt samma manifestkontrakt.
**End user (när den byggs):** samma voilà som Drive, för den vars bilder bor i Dropbox.

## ✅ LÖST 2026-08-25 — `ingest-feed` v3 deployad, gästlanan bevisad i prod
Deployen som klassificeraren blockerade gick igenom när Calle bytte behörighetsläge.
Verifieringen efteråt hittade att **gästtaket var tyst avstängt** (FK mot auth.users
gav 409 på bokföringen, swald av fire-and-forget) — fixat med egen `guest_key`-kolumn,
migrering applicerad, taket bevisat bita (10/10 → HTTP 429 + signup:true). Se 888e649.
Kvar valfritt: sätt hemligheten `GUEST_ID_SALT` så en nyckelrotation inte nollställer gästtaken.

---
id: wow-landing-language-split
status: done
priority: P1
tags: [wow, i18n, landing, growth, user-research]
created: 2026-09-04
---
## Landningssidan talar två språk samtidigt — och hjälten är den som byter

**Hittat av nattloopen 2026-09-04** (klassen `language-mix`, byggd samma natt för exakt det här):
`SV: "Klistra in din butiks-adress" · "Alla språk"` bredvid
`EN: "/ public beta · for brands & studios" · "or start free account →" · "built for"`.
Samma sak mättes på en riktig kund 2026-09-03 (Gustav, goatlane.com): *"appen BYTER SPRÅK mitt i
flödet"*. Två oberoende mätningar, samma yta.

**🔑 ROTEN ÄR MÄTT — och min första hypotes föll.** Jag antog en i18n-krock mellan två regimer.
Fel. Sanningen är enklare och värre:
 · `LandingPage.jsx` är **736 rader med NOLL `useT`-import**. Den är inte översatt alls — all
   synlig copy är hårdkodad engelska (50 strängar, mätta med en extraktion, plus attribut och
   ticker som inte räknades).
 · `KaisaHero.jsx` — hjälten, sidans mest framträdande element — har ett **komplett `COPY.en` OCH
   `COPY.sv`** och väljer med `useLang()` (rad 422), som autodetekterar `navigator.language`.
Alltså: en TVÅSPRÅKIG komponent mitt på en ENSPRÅKIGT ENGELSK sida. En svensk besökare får svensk
hjälte i en engelsk ram. En engelsk besökare ser ingenting fel — vilket är precis varför det
kunnat leva.

**Vägvalet är SMAK, inte teknik — därför byggs ingenting förrän Calle valt.** Två vägar, båda
ärliga, och den ena får inte smygas in som "en fix":
 A. **Lås hjälten till sidans språk** (`<KaisaHero lang="en" />`, prop som defaultar till
    `useLang()`). Kostar en rad, reversibel, sidan blir koherent direkt. MEN: den tar bort
    svenskan för en svensk besökare — och den svenska copyn är SKRIVEN, med avsikt, i Calles röst.
    Att radera den tyst vore att köra över ett medvetet val.
 B. **Översätt landningssidan** så hela sidan följer `useLang()`. 50+ strängar marknadscopy i
    Calles röst — ett smakjobb, inte ett mekaniskt. Ger en svensk besökare en helsvensk sida,
    vilket är BÄTTRE än A för Gustav, och sämre för ingen.
**Rekommendation:** B är rätt slutmål, A är rätt i natt om deployen brådskar. Fråga Calle innan
någondera; det är hans röst i båda ändarna.

**Avgränsning — editorn är ETT ANNAT problem med samma symptom.** Nattloopen såg också
`SV: "Sidor · Katalog" | EN: "Add image column" · "Add"` i editorn. Där är appen svensk och
strängarna är GLÖMDA (hårdkodad engelska i `ColumnFilter.jsx:510`, `CollectionsTable.jsx:231`,
plus fler i `CatalogSwitcher`, `DocumentStylePanel`, `FontPicker`, `TableStylePresets`,
`SaveAsTemplateModal`, `TemplatePickerPanel`). Det är nästa skiva i den pågående editor-i18n-serien
(skiva 1–3 gjordes i augusti, ~350 nycklar), inte en kvällsfix — och det träffar besökaren FÖRST
efter importen, inte på förstaytan. **Mätt 2026-09-04: 182 synliga hårdkodade strängar i 41 filer**
under `src/components/catalog/` och `src/components/table/`. Eget kort: `editor-i18n-slice-4`.
**De tre som låg på gästens FAKTISKA väg fixades 2026-09-04** (se det kortet) — resten väntar.

**Vakt:** nattloopens `language-mix`-klass mäter redan ytan varje varv och fäller den igen om den
återuppstår. Ingen ny vakt behövs.
**2026-10-31: VÄG A BYGGD** (granskningen, Calle sa "kör" utan att välja, rekommendationen togs):
`<KaisaHero lang="en" />` på landningssidan. Den svenska copyn är kvar och tvättad (inga tankstreck)
och används fortfarande av /embed/kaisa?lang=sv. Väg B (översätt hela landningssidan) står kvar,
därför `todo`.
**End user:** hon möts av två språk på samma skärm i sin första minut. Det läser som halvfärdigt —
exakt fel signal från en produkt som säljer premium-känsla, och det enda hon hunnit bedöma oss på.

**✅ VÄG B KLAR 2026-11-03.** Hela landningssidan följer `useLang()`: `src/components/auth/landingCopy.js`
(en + sv, samma form som KaisaHero:s COPY), LandingPage + LiveMiniDemo + kontoformuläret, Kaisa-panelen
får `lang={lang}` i stället för låst "en". Svenskan skriven med copywriter-skillen (du-tilltal, inga
tankstreck, "kostnadsfritt"). Cookie-bannern översatt (den var engelsk i hela appen). Verifierat i Chrome:
ingen engelsk text kvar på svensk sida; 19/19 landnings-e2e gröna på engelska.
**Calle, läs den svenska copyn** — särskilt hjälten "Butiken in. / Katalogen ut." och CTA "Redo att släppa
din nästa kollektion?". Ändringar skrivs i landingCopy.js.

---
id: editor-i18n-slice-4
status: todo
priority: P2
tags: [i18n, editor, ux]
created: 2026-09-04
---
## 182 hårdkodade strängar kvar i editorn — skiva 4 av en serie som stannade i augusti

**Mätt 2026-09-04** (extraktion av synlig text mellan taggar, `src/components/catalog/` +
`src/components/table/`): **182 strängar i 41 filer**. Tyngst: `PreviewToolbar` (12),
`CategoryTable` (12 — och den blandar redan svenska och engelska I SAMMA FIL: "Alla mappar",
"Bildbibliotek", "Cancel", "Category Name"), `TemplateDetailModal` (11), `TemplatesGallery` (11),
`SaveAsTemplateModal` (10), `ShapeInspector` (9), `UploadAndCreateColumnModal` (9), `BrandKit` (8).

Serien gjorde skiva 1–3 i augusti (~350 nycklar: ram, inspektor, element-selektion) och stannade.
Kvarvarande strängar sitter i ytor man når EFTER importen — därför P2 och inte P1, trots antalet.

**✅ TRE FIXADE 2026-09-04**, de som låg på gästens faktiskt uppmätta väg (nattloopens
`language-mix` på `demo-catalog`):
 · `ColumnFilter.jsx:510` "Add image column" → `t('addImageColumn')` (ny nyckel, båda språken).
 · `CollectionsTable.jsx` "Add" · "Upload file" · "Cancel" → befintliga `add` · `uploadFile` ·
   `cancel`. 🔑 `CollectionImageCell` (rad 167) saknade `const t = useT()` — utan den hade
   ändringen kraschat komponenten. Mät scopet, anta det inte.
 · `demoBrandLabel` sv var **"Demo-brand"** — ett engelskt ord med svenskt bindestreck, alltså en
   halvöversättning som såg översatt ut. Nu "Demovarumärke". Verifierat live i appen.

**Arbetssätt för resten:** en fil i taget, återanvänd befintliga nycklar (`cancel`, `add`,
`uploadFile` fanns redan — leta FÖRE du skapar), och kör `language-mix`-klassen i nattloopen efter
varje skiva; den mäter ytan som SUMMA och säger när blandningen är borta.
**End user:** hon slipper möta halva appen på ett språk hon inte valde. En produkt som byter språk
mitt i en mening läser som halvfärdig, oavsett hur bra katalogen blev.

---
id: wow-guest-share-dead-end
status: doing
priority: P1
tags: [wow, share, growth, guest, bug]
created: 2026-09-04
---
## Gästens delning var en återvändsgränd — dörren fanns men var aldrig inkopplad

**Mätt på Gustav 2026-09-03:** en gäst kan inte dela, och grinden står *precis* i wow-ögonblicket.

## ⚠️ KORTET HETTE `wow-guest-share-throws` OCH DESS HUVUDPÅSTÅENDE VAR FEL

Jag skrev att gästen får den råa strängen `not-authenticated` på skärmen, utifrån tre korrekta men
ofullständiga observationer: `shareCatalog.js:97` kastar den, `SharePanel.jsx:185` gör
`setError(e.message)`, och ingen av filerna nämner `isGuest`. **Nästa mätning fällde slutsatsen:**
`SharePanel.jsx:138` håller ett eget `authed`-tillstånd och raderna 255–261 returnerar en egen
gäst-gren FÖRE publiceringsknappen. Felkoden var alltså oåtkomlig — grinden fanns, jag hade bara
inte läst tillräckligt långt. Det är fjärde premissen som faller på mätning det här dygnet, och
tredje gången det är MIN egen. [reference_cards_are_hypotheses] gäller mina kort lika hårt.

**Vad som VERKLIGEN var fel, och det är fortfarande värt ett P1:** gäst-grenen visade en enda rad
text — *"Logga in för att publicera en delningslänk."* — **utan knapp, utan väg vidare.** En mening,
inte en dörr, i det ögonblick hon är mest imponerad och vill visa någon. Och delningen är vår ENDA
virala loop (OG-taggar serveras sedan 2026-09-03, badgen bär `?ref=share` och mäter).

**🔑 OCH DÖRREN FANNS HELA TIDEN.** `useGuestModal` dokumenterar `'createShare'` som en av sina
anledningar, `GuestSignupModal.jsx:15` har uppslaget, och copyn finns på båda språken
(`guestGateTitleCreateShare`). **Ingen rad i kodbasen anropade `show({ reason: 'createShare' })`** —
grep gav bara `'save'`, `'upload'` och `'styleMatch'`. Byggd, korrekt, urkopplad: exakt
[reference_disconnected_control]. Att uppfinna en ny knapp här hade varit att bygga dörren en
andra gång.

## ✅ LAGER 1 BYGGT 2026-09-04 — dörren inkopplad
Gäst-grenen bär nu en knapp som anropar den befintliga `createShare`-anledningen. Verifierat live i
Chrome: modalen säger "Registrera dig för att skapa en delningslänk" med "Skapa gratiskonto →" och
"Fortsätt utforska" — alltså grenen om DELNING, inte den generiska om att spara.
**Vakt:** `tests/e2e/share-guest-door.spec.js` — dörren finns, den öppnar rätt gren, och strängen
`not-authenticated` når aldrig skärmen.

## KVAR — LAGER 2: låt gästen faktiskt dela (kräver Calles ok, inte bara kod)
Mönstret behöver inte uppfinnas: gästkvot per IP, precis som `ingest-feed` (10/dygn) och
butiks-URL (5/dygn) — se [reference_guest_quota_measurement]. `create_share_link` blir en RPC med
gästnyckel i stället för `auth.uid()`, med kvot och utgång. Claim-gesten finns redan
(`guest-claim-on-signup`): länken hon skapade som gäst ska följa med in i kontot, inte dö.
**Sekvensen är hela poängen:** hon delar → mottagaren ser katalogen → mottagaren är besökare 31.
Att kräva konto FÖRE delning byter bort tre gratis besökare mot en formulärifyllnad. Men det är
också att ge bort en av de få sakerna som gör ett konto värt att skapa — därför Calles beslut.
**PLG-grinden fylls i innan lager 2 stängs.**
**End user (lager 1, levererat):** hennes bästa ögonblick slutar i en väg framåt i stället för i en
mening som säger nej utan att erbjuda något.

---
## ▶ MALL ↔ VERKTYG-PARITET 2026-08-28 — Opus mätte, Fable dömde (korten `tpl-*`)

Källa: `specs/mall-verktyg-paritet-2026-08-28.md`. 63 nycklar i mallfilen: 8 metadata,
34 med kontroll, **12 äkta hål**, 5 som aldrig når katalogen (utgångssiffran "46 hål" var ett
tak med 34 falska träffar). Domen: **4 buggar** (panelen ljuger, eller mallen tar något ifrån
användaren utan väg tillbaka) och **6 saknade bekvämligheter** med form och plats bestämda.
Regeln som ska hindra att det händer igen: **Handarbetsgrinden** (CLAUDE.md SIL-regel 5,
`.claude/skills/mallparitet/SKILL.md`).

**✅ KLARA 2026-08-29 (Calles ja till de tre tier-1-undantagen):** `tpl-thumbnail-truth`,
`tpl-parity-gate`, `tpl-slider-ranges`. De sex övriga är PARKERADE under Thor-regimen.
Det som bevakas i samtalen: frågar någon "varför är mina namn i versaler?" är
`tpl-name-transform-control` inte längre parkerat.

---
id: tpl-thumbnail-truth
status: done
priority: P1
tags: [template, trust, bug]
created: 2026-08-28
---
## Galleri-kortet visar färger katalogen aldrig producerar — miniatyren läser råa mallvärden
**Mätt:** `bgColor`, `headingColor`, `imageStyle`, `tableStripeBg` sätts av alla 11 mallar och
mappas ALDRIG av `mapTemplateToDocumentStyles`; `tableHeaderColor` mappas via
`isLight(tableHeaderBg) ? s.color : s.tableHeaderColor` och **kastas i 10 av 11** (tabell i
spec §4). Galleri-miniatyren läser dem rått (`src/components/catalog/templatePreview.jsx:109`,
`:117`, `:148`) — så kortet visar rubrikfärg, papper och zebrarad som sidan aldrig får.
**Fix (nollregression i katalogen):**
1. `TemplatesGallery`/`TemplatePickerPanel`/`TemplateDetailModal` renderar miniatyren ur
   `dsToPreviewStyles(mapTemplateToDocumentStyles(t))` — exakt den väg sparade användarmallar
   redan går (`templatePreview.jsx:27`). En källa för både kort och katalog.
2. Radera `bgColor`, `headingColor`, `imageStyle`, `tableStripeBg` ur alla 11 mallar, och
   `tableHeaderColor` ur de 10 där den kastas (luxury-noir behåller: mörk header-bg). Härledningen
   är regeln — den skyddar kontrast (nordic-minimals `#999999` på vitt = 2,85:1) och behålls.
3. `OnboardingWizard.jsx:130` läser `s.imageStyle` — byt till en nyckel som finns eller ta bort
   grenen. `chapters.js:24` och `dispositions.js` nämner `imageStyle` — mät om de gör något.
**Verifiera:** design-lint grön (ingen katalogpixel ändras), och ett unit-test som säger att
varje nyckel i varje mall överlever mappningen (blir grindens regel 2).
**End user:** kortet i galleriet ser ut som katalogen du får. **CTO:** demons första
smakögonblick slutar ljuga; kostnad en förmiddag.

---
id: tpl-parity-gate
status: done
priority: P1
tags: [template, tests, guardrail]
created: 2026-08-28
---
## Handarbetsgrindens tänder — register + unit-test som fäller varje mallnyckel utan kontroll
**2026-08-31:** `KNOWN_GAPS` och `PARTIAL_GAPS` är TOMMA — de fem sista `tpl`-korten stängde alla tio
luckorna. Listorna står kvar tomma med flit: nästa mall som sätter en nyckel utan kontroll ska landa
där med sitt backlog-id, inte smygas in bland kontrollerna med en `where` som pekar på tomma luften.
A/B-provet för undantags-mekanismen kördes om mot ett SYNTETISKT register, så beviset inte försvann
när sista luckan stängdes.
Regeln står i CLAUDE.md (SIL 5) och `.claude/skills/mallparitet/SKILL.md`; det här är det
som gör den mekanisk. **Bara test + register, ingen produktkod.**
**Register** `src/data/templateKeyRegistry.js`, tre klasser:
- `META`: `id name description coverLine personality previewImage styles paletteStrategy`.
- `CONTROLLED`: `{ key: { where: 'DocumentStylePanel.jsx:216 · DESIGN ▸ Format ▸ Sidbakgrund',
  options?: [...] | () => import, min?, max?, mapsTo?: 'headerFontFamily' } }`. Enum-listor
  IMPORTERAS från kontrollen där den finns (`PAGE_LAYOUTS.front.options`, `DIVIDER_VARIANTS`),
  skrivs aldrig av. Utgångslistan = spec §2 (34 nycklar).
- `KNOWN_GAPS`: `{ key: 'tpl-<kort-id>' }`. Utgångslistan = spec §3 (12 hål) minus det som
  byggts.
**Test** `tests/unit/templateParity.test.js`:
1. Varje nyckel i varje `CATALOG_TEMPLATES[i].styles` ∈ META ∪ CONTROLLED ∪ KNOWN_GAPS. Annars:
   `"nordic-grid.styles.foo: ny nyckel utan klass — registrera i templateKeyRegistry.js"`.
2. Varje enum-värde ∈ `options`; varje tal ∈ [min, max]. Fäller i dag `sectionSpacing: 48`
   (luxury-noir) och `coverLayout: type-led|band-bottom|frame` tills deras kort är klara —
   de står i KNOWN_GAPS med id, så testet är grönt men VET.
3. Varje nyckel i `styles` (utom META) finns i `mapTemplateToDocumentStyles(t)` — direkt eller
   via `mapsTo`. Hög 4 kan inte återuppstå.
4. Varje `KNOWN_GAPS`-id finns i BACKLOG.md med `status: todo|doing`; är kortet `done` faller
   testet: `"tpl-slider-ranges är klart — ta bort sectionSpacing ur KNOWN_GAPS"`.
**Verifiera:** testet rött på en påhittad nyckel, rött på `sectionSpacing: 99`, rött på
`coverLayout: 'foo'`, grönt på dagens 11 mallar. Körs i CI:s unit-jobb.
**End user:** ingen direkt — men varje framtida mall går att bygga för hand. **CTO:** en
timmes test som gör att Claude Design-mallar inte kan smuggla in privat vokabulär.

---
id: tpl-slider-ranges
status: done
priority: P2
tags: [template, ui, bug]
created: 2026-08-28
---
## Sektionsavståndets reglage klämmer bort luxury-noirs värde — och två sifferfält ska mätas
**Mätt:** `sectionSpacing` är en `<input type="range">` 0–40 (`DocumentStylePanel.jsx:194`);
luxury-noir sätter 48. Range klämmer hårt: första beröringen snäpper till 40, ingen väg
tillbaka till mallens värde. **Fix:** `max={60}`, samma som rad-/kolumngap.
**Mät i webbläsaren (odömt):** `fontSize` min 8 (`:58`) mot japanese-margins 7, och
`headerFontSize` max 24 (`:68`) mot 26/32/34/36 i fyra mallar — `type="number"` klämmer mjukt
(spinnern stannar, inskrivning går igenom `onChange`?). Går inskrivning igenom: bara ett
missvisande `min`, låt vara. Går den inte: `min={6}` (textinspektorns golv, `elementBodies.jsx:813`)
och `max={48}`.
**End user:** drar du i "Section" på Luxury Noir förstörs inte mallens luft. **CTO:** en siffra.

---
id: tpl-name-transform-control
status: done
priority: P2
tags: [template, inspector, bug]
created: 2026-08-28
---
## Sex mallar skriver produktnamnen i VERSALER och det går inte att stänga av — namnen är hennes
**Mätt:** `productNameTransform: 'uppercase'` i tokyo-precision, luxury-noir, warm-sand,
swiss-index, nordic-grid, monochrome-lookbook. Renderas av `roleTypography.js:75`. Ingen
kontroll skriver nyckeln. Dispositionsmodellen: produktnamn är IDENTITET (hennes), inte form
(mallens) — mallen skriver om hennes data utan återväg. Bugg, inte stil.
**Fix — i textinspektorn, scope "Alla produktnamn", samma rad som familj/vikt/färg:**
1. `src/lib/inspectorTextStyle.js:36`: `GLOBAL_KEYS.productName.transform = 'productNameTransform'`,
   `.spacing = 'productNameSpacing'`; `GLOBAL_KEYS.productPrice.spacing = 'priceLetterSpacing'`;
   `GLOBAL_KEYS.productDesc.opacity = 'descOpacity'`.
2. `supportedFields(role, 'global')` lägger till `'transform'` / `'spacing'` / `'opacity'` BARA
   för roller som har nyckeln (priset har ingen transform → visas inte; ärlig panel).
3. `globalPatch`: `transform` → `{ [keys.transform]: value }` (`none|uppercase|capitalize`);
   `spacing` → em×100 som heltal 0–20; `opacity` → 30–100.
4. TextBody (`elementBodies.jsx` ~813): seg **Aa / AA / Aa-Versal** för transform, slider
   "Spärr" med enheten synlig (override-scopet skriver px via `overridePatch:132` — global
   är em/100; visa enheten, konvertera inte tyst), slider "Opacitet".
5. `effectiveControls` läser tillbaka rätt värde så seg/slider visar mallens läge.
**Verifiera:** välj ett namn på nordic-grid → "Alla" → Aa → alla namn i normal skrift; Ångra
ett steg → versaler igen. Unit-test på `globalPatch` för de tre nya fälten.
Täcker hål A + S1 + S2 i spec §9.
**End user:** dina produktnamn ser ut som du skrev dem, om du vill. **CTO:** bevaka i
samtalen — frågar någon om versalerna är detta inte längre parkerat.

done: 2026-08-31 — `GLOBAL_KEYS` bär nu `transform`/`spacing`/`opacity`, och `supportedFields`
HÄRLEDS ur nyckelkartan i stället för att räkna upp roller (två beskrivningar av samma sak hinner
glida isär). Priset får därför ingen skiftlägesruta — `priceStyle` har ingen `textTransform`.
Spärren skrivs som em×100 och px-enheten i "Bara detta" konverteras aldrig tyst; båda står
utskrivna. 22 unit-test i `tests/unit/inspectorTextGlobals.test.js`, inkl. att `'none'` skrivs UT
(det är så versalerna tas bort) och att reglagen klämmer. Fyra luckor ur registret.
**Upptäckt (plg-grind):** Yta: Try this i katalogen · Gest: "Klicka ett produktnamn, välj Alla,
sedan Skiftläge" · Tänds när: `documentStyles.productNameTransform === 'uppercase'` (smalt med
flit — är namnen redan hennes finns inget att erbjuda) · Mäts: `plg_card {capability:'name-case'}`.

---
id: tpl-cover-archetypes-selectable
status: done
priority: P2
tags: [template, cover, inspector]
created: 2026-08-28
---
## Åtta av elva mallars omslag går inte att välja — type-led, band-bottom och frame saknas i väljaren
**Mätt:** `PAGE_LAYOUTS.front.options` (`src/lib/pageLayouts.js:33`) har `center-low,
bottom-left, top-left, panel, split-left`. Mallarna använder `type-led` (5), `band-bottom` (2),
`frame` (1). "Följ mallen" renderar rätt, så väljaren ljuger inte — men hon kan inte välja åtta
mallars omslag, och inte ge en mall en annan malls omslag. Mallen gör något panelen inte kan
uttrycka = definitionen av bugg (spec §9 B4).
**Fix:**
1. Tre rader i `PAGE_LAYOUTS.front.options`: `type-led` (i18n `elLayoutTypeLed` finns redan
   för säsong), `band-bottom`, `frame`.
2. Tre wireframes i `LayoutThumb.jsx` (`front:type-led` kan återanvända `season:type-led`,
   `:119`; `band-bottom` = bild upptill + solitt band med två linjer nedtill; `frame` =
   streckad ram + centrerad text).
3. **Åker med (S3 i spec §9):** `coverFrame` som toggle "Ram" i CoverBodys Element-sektion
   (`elementBodies.jsx:263`), per sida via `setPageColors` — kräver att `FrontCoverContent.jsx:258-259`
   läser `pageColors.coverFrame ?? ds.coverFrame` (i dag bara `ds`). `coverAlign` som seg ◧ ▣
   under upplägget, DOKUMENTBRETT (`setDocumentStyle`) eftersom TOC/baksida/säsong/brand läser
   samma nyckel (`TocAutoContent.jsx:24`, `BackCoverContent.jsx:48`, `SeasonContent.jsx:78`).
**Verifiera:** på luxury-noir välj type-led → omslaget byter; välj "Följ mallen" → center-low
igen; paritetstestets enum-kontroll grön utan KNOWN_GAPS-post. e2e: väljaren har 9 alternativ.
**End user:** du kan välja vilket omslag som helst ur biblioteket till vilken mall som helst.

done: 2026-08-31 — `type-led`, `band-bottom` och `frame` in i `PAGE_LAYOUTS.front.options` +
tre wireframes (`front:type-led` återanvänder Collections teckning). Ramen blev PER SIDA med
mallen som fallback (`pageColors.coverFrame ?? ds.coverFrame`) och visas BARA på type-led — enda
grenen som ritar den. `coverAlign` dokumentbrett med utskriven hint om att Innehåll, Collection
och baksidan läser samma nyckel; en kontroll som såg ut att gälla framsidan men flyttade fyra
sidor hade ljugit. Väljaren har nu 9 alternativ.

---
id: tpl-card-anatomy-toggles
status: done
priority: P3
tags: [template, inspector]
created: 2026-08-28
---
## Kicker och linjen under namnet går inte att tända eller släcka — kortets delar saknar på/av
**Mätt:** `cardEyebrow` och `cardRule` sätts bara av luxury-noir, renderas bara av grid
(`PreviewGrid.jsx:397`, `:443`). Linjens färg/tjocklek/längd/opacitet HAR kontroller
(`pageBodies.jsx:297-318`) — men bara när linjen redan finns. Bekvämlighet (S4).
**Fix:** CardBody ("Alla kort", `elementBodies.jsx`), ny grupp "Kortets delar": toggles
**Kicker** → `cardEyebrow`, **Linje under namnet** → `cardRule`. Visas **bara** när
`pickRenderer(ds) === 'grid'` — regel 3 i Handarbetsgrinden: en kontroll vars nyckel den
aktiva renderaren ignorerar får inte visas. Byter hon till cards försvinner gruppen, med
en hint "finns i rutnätsläget".
**End user:** vill du ha kategorinamnet som liten rad ovanför produkten, eller inte, är det
ditt val — på alla mallar, inte bara Luxury Noir.

done: 2026-08-31 — Gruppen "Kortets delar" i CardBody, synlig bara när `pickRenderer(ds) === 'grid'`
(PreviewGrid är enda läsaren). I övriga lägen står en rad som säger var de bor i stället för två
döda reglage. Skrivs dokumentbrett även i "Bara detta"-läge — delarna är kortmallens anatomi, inte
ett enskilt korts undantag, och hinten säger det.

---
id: tpl-accent-swatch
status: done
priority: P3
tags: [template, design, color]
created: 2026-08-28
---
## Accentfärgen går bara att ändra paketerad — en egen ruta under Sidbakgrund
**Mätt:** `accentColor` driver omslagets band (`FrontCoverContent.jsx:344`), motiven fram/bak
(`:256`, `BackCoverContent.jsx:73`), kickerns färg (`roleTypography.js:152`) och kortlinjens
standard (`PreviewGrid.jsx:454`). Enda skrivvägen är Palette Library / "Använd varumärkesfärger"
som byter hela paletten (`PaletteLibrary.jsx:22` → `paletteMapping.js:168`). Kategorirubrikens
Bg-fält skriver `groupHeaderBg`, en annan nyckel. `CustomThemeEditor` har ett fält som HETER
accentColor men skriver appens tema (`uiPrefs`), inte katalogen. Bekvämlighet (S5).
**Fix:** `ChromeColor` "Accent" i DESIGN ▸ Format, raden under Sidbakgrund
(`DocumentStylePanel.jsx:216`), skriver bara `accentColor`. Rör inte `groupHeaderBg` (bandet
har egen kontroll på kategorirubriken).
**End user:** en ruta för "den där färgen" som återkommer på omslaget och i detaljerna.

done: 2026-08-31 — `ChromeColor` "Accent" i DESIGN ▸ Format, raden under Sidbakgrund, skriver bara
`accentColor`. `groupHeaderBg` lämnad orörd: kategoribandet har egen kontroll på rubriken.
Registerposten pekade fel förut (`mapsTo: 'groupHeaderBg'`) — mappningen skriver båda, så den
beskrev kontrollen och inte mappningen.

---
id: tpl-treatment-all-pages
status: done
priority: P3
tags: [template, cover, images]
created: 2026-08-28
---
## Bildbehandlingen (mono/warm/noir) finns per bild men inte "alla sidor"
**Mätt:** `coverImageTreatment` sätts av 7 mallar och läses katalogbrett (`coverTreatments.js:18`).
Color-popupen på ett omslag (`elementBodies.jsx:205`, `ImageColorControl`) skriver per bild.
Bekvämlighet (S6): mallens värde renderas, per-bild-vägen finns; det som saknas är att byta
för alla specialsidor på en gång.
**Fix:** "Alla sidor"-scope i `ImageColorControl` (samma Alla/Just this-mönster som text):
preset→treatment `bw→mono`, `warm→warm-duotone`, `noir→noir-duotone`, `true→''`. Sepia/Cool
har inget katalogbrett värde: dölj dem i alla-scopet, eller lägg till dem i `COVER_TREATMENTS`
(då får de även mallvokabulär).
**End user:** gör alla omslagsfoton svartvita med ett klick, inte fyra.

done: 2026-08-31 — "This image / All pages"-växel i Color-popupen. I alla-läget skrivs
`coverImageTreatment` och BARA de fyra presets som har ett katalogbrett värde visas; sepia och cool
finns inte som mallbehandling och göms hellre än uppfinns (de hade blivit två nya mallvärden som
`tpl-one-vocabulary` sedan fått städa). Finreglagen göms också — de är per bild. "True" skriver
`'none'`, ordet mallarna redan använder, så tillståndet har EN stavning.

---
id: tpl-one-vocabulary
status: todo
priority: P4
tags: [template, architecture]
created: 2026-08-28
---
## EN mallvokabulär — inbyggda mallar i samma form som sparade användarmallar
**Mätt:** sparade användarmallar lagras redan som `documentStyles`-nycklar
(`useUserTemplatesStore`, adaptern `dsToPreviewStyles` i `templatePreview.jsx:27`). Inbyggda
mallar har en egen vokabulär som `mapTemplateToDocumentStyles` översätter med **sju namnbyten**
och två härledningar (spec §5). Två vokabulärer för samma sak är roten till hög 4 och till att
paritet inte kunde mätas på nyckelnamn. PARKERAT: refaktor av 11 mallar + mappning + evals-
fixtures; mät `src/lib/applyTemplate.js` och `evals/template-dna` (55 style-fält) först —
DNA-axlarna läser mallens vokabulär.
**Riktning:** `CATALOG_TEMPLATES[i].styles` blir ett rent `documentStyles`-patch; mappningen
försvinner; grinden mäter mot en enda vokabulär. Görs efter att `tpl-parity-gate` finns, så
refaktorn har ett nät.
**CTO:** ingen kundnytta i sig — tar bort en hel defektklass.

**MÄTT 2026-08-31 (förutsättningen kortet krävde), rekommendation: stå kvar.** 21 filer rör en
malls `.styles`; 20 anropsställen för `mapTemplateToDocumentStyles`; 48 `if (s.X)`-rader i
mappningen; 8 namnbyten; **39 distinkta `s.*`-referenser i `evals/template-dna/schema.mjs`**.
Nätet finns nu (grinden, och lucklistan är tom — bästa möjliga utgångsläge). Blockeraren är att
refaktorn skriver om BÅDE mallarna och det instrument som mäter om de är distinkta; görs båda i
samma svep finns ingen oberoende mätning kvar. Ordning om den görs: (1) frys DNA-utfallet för de
elva mallarna som fixtur, (2) byt vokabulär + ta bort mappningen, (3) kräv identiskt DNA-utfall.
Utan (1) och (3) är det en refaktor utan bevis. Detalj: `specs/mall-verktyg-paritet-2026-08-28.md` §9d.

## ▶ WOW-LINSEN 2026-09-02 — Fable-dom på Calles filosofifråga (kort nedan, Opus exekverar)

Calles fråga: "skala ned till nästan enbart WOW + det mest nödvändiga som möjliggör WOW:et …
har vi för mycket plotter som förhindrar en helt färsk oguidad användare att snabbt upptäcka WOW?"

**Domen:** ja som lins — men den skär i YTOR, inte i funktioner. Formuleringen som gäller:
*en yta som syns före första WOW:et måste förtjäna sin plats; djup är inte plotter — djup som
trängs med första intrycket är plotter.* Linsen dömer synlighet och ordning, aldrig existens
(funktionsminimalism hade skurit sönder kurationsytan = vallgraven). Den är dessutom redan husets
egen regel: `capabilities.js` säger "Only ONE card is ever visible — a column of tips is noise".
PLG-grinden granskar varje förmåga för sig; ingen grind granskar förstavyn som SUMMA. Det är hålet
korten nedan täpper. Samma diagnos som Thor/launch-readiness ("bevisproblem"), annan skalpell —
och varningen som följer med: "perfektionera WOW:et" får aldrig bli ursäkten att inte ringa Håkan.

**Mätt på Tables-tomvyn (nytt varumärke, 2026-09-02):** 12 konkurrerande handlingar; kalkylark-
importen syns på TRE ställen samtidigt; fyra separata system staplade i TablePage:670-693
(EmptyTableOnramp · SampleStarterCard · ActivationChecklist · TryThisCard), var och en med egen,
individuellt korrekt visningsvakt — checklistan HELT utan radvakt. Två motsägande röster
("Everything here is optional" ↑ mot "0 of 3 done — Do it ×3" ↓). Ramen är ett tiokolumners tomt
kalkylark ("Scent", "SKU") — säger datainmatning, löftet är färdig katalog.

---
id: wow-empty-state-single-door
status: done
priority: P1
tags: [growth, plg, ui]
created: 2026-09-02
---
## Förstavyn för ett tomt varumärke: EN dörr (butiks-URL), allt annat viskar
**Svaret på "vad är viktigast?":** Paste your shop URL — enda handlingen som levererar hela
WOW:et (< 1 min, sedan 2026-09-01 med omslag+kapitel+logga+namn). I dag är den 1 av 12.
**Exakt fix (skär i synlighet, inte existens):**
1. `EmptyTableOnramp` blir mono-fokal: URL-FÄLTET inline (samma gest som /demo-väljaren nu leder
   med — fältet, inte en knapp som öppnar en dialog) + "Build my catalog →". Under, EN dämpad
   textrad: "Ingen butik? Importera ett kalkylark · börja från ett exempel · lägg till för hand"
   — tre textlänkar som öppnar dagens befintliga vägar (CSV-dialogen, sample-flödet, ny rad).
2. `SampleStarterCard` slutar vara ett eget kort på tomvyn — dess innehåll nås via textlänken
   ovan. Komponenten finns kvar (andra ytor kan behöva den).
3. `ActivationChecklist` får radvakt `rows > 0` (i dag INGEN — mätt) och visas alltså aldrig på
   en tom tabell. Se systerkortet för dess innehåll.
4. Tabellens eget tomläge ("No products yet" + IMPORT CSV + ADD FIRST PRODUCT) tas bort när
   onrampen syns — två tomlägen på samma skärm säger överlappande saker. Kolumnskelettet döljs
   vid 0 rader; tabellen förtjänar sin komplexitet när det finns data.
5. `TryThisCard slot="after-import"` är redan rätt gated (kräver produkter) — rörs inte.
**Vakter:** manuella läget 100% intakt (skyddsräcke 1) — alla dörrar finns kvar, bara tystare.
PLG-grinden körs på kortet före done (yta/gest/tillstånd/mätning; mätningen finns redan:
GUEST_IMPORT/DATA_IMPORTED per source). E2E: befintliga specs träffar CSV-dörren via knappen —
uppdatera fästen, inte beteende.
**End user:** hon skapar ett varumärke och skärmen ställer EN fråga — "var bor din butik?" —
i stället för tolv knappar och ett tomt kalkylark.

**BYGGT 2026-09-02 (Opus).** `EmptyTableOnramp` är mono-fokal: fältet ligger på ytan (samma gest
som /demo-väljaren och landningssidan), knappen heter "Bygg min katalog →", och adressen skickas
vidare till `ImportFromUrlDialog` via nya `initialUrl` — dialogen hämtar direkt i stället för att
be om samma sak en andra gång (ref-vakt mot StrictMode:s dubbelkörning, annars brann gästkvoten
på en klistring). Under fältet EN dämpad rad: *importera ett kalkylark · börja från ett exempel ·
lägg till för hand*, tre textlänkar till dagens befintliga vägar. "Add product images" ströks som
dörr här (den bor kvar i /images). `SampleStarterCard` fick `suppressed` och fälls upp av
textlänken — brand-chipsen i behåll, komponenten orörd för andra ytor. `ActivationChecklist` har
radvakt (se systerkortet). DataTable + ProductFormView ritas INTE medan onrampen syns, så
tabellens eget tomläge och det tiokolumners skelettet är borta; avfärdas onrampen kommer de
tillbaka precis som förr. Synlighetsregeln är utflyttad till `src/lib/firstViewRules.js`
(`emptyOnrampVisible`) — den styr tre komponenter, så den får inte bo i en av dem, och en regel i
en komponentfil går inte att unit-testa (i18n läser `navigator`, Node-20-fällan i CLAUDE.md).

**Upptäckt (plg-grind):**
- Yta: tomvyn för ett varumärke utan rader (`slot: EMPTY_TABLE` i `capabilities.js` — onrampen ÄR
  numera den ytan `paste-shop-url` alltid pekat på, tidigare utan renderad hemvist).
- Gest: "Klistra in adressen till din butik" → ETT fält + "Bygg min katalog →".
- Tänds när: `emptyOnrampVisible({isGuest:false, synced:true, dismissed:false, rowCount:0})`.
- Mäts: `FUNNEL.GUEST_IMPORT` per `source` (oförändrad, fyras på RESULTATET i
  `importProductsFromUrl`) + `DATA_IMPORTED`.

**Förstavy (wow-grind):**
- Yta: Tables-tomvyn, nytt varumärke, inloggad.
- Promotad handling: butiks-URL-fältet (leder till WOW: färdig katalog med omslag, kapitel,
  logga och namn på under en minut).
- Viskar: kalkylark · exempel · för hand (textlänkar, samma rad).
- Ersätter: `SampleStarterCard` som eget kort, tabellens tomläge ("No products yet" + IMPORT CSV
  + ADD FIRST PRODUCT), kolumnskelettet, och de två sekundärknapparna i den gamla onrampen.
- Mätt: 12 handlingar i tomvyns yta före → 4 efter (1 promotad + 3 viskningar; ✕ oräknad).
  Verktygsraden ovanför är oförändrad.

⚠️ **Ej självverifierad i Chrome.** Tomvyn är inloggad-bara (`isGuest`-vakten), och debug-Chrome
på :9003 har ingen session — /tables kastar tillbaka till landningssidan. Unit-testad
(`tests/unit/wowEmptyState.test.js`, 11 fall) + hela e2e-sviten grön. Calle får ta det sista
ögat: nytt varumärke → Tables.

---
id: wow-checklist-reads-the-import
status: done
priority: P2
tags: [growth, onboarding, ui]
created: 2026-09-02
---
## Checklistan ber henne göra för hand det importen numera gör automatiskt
**Mätt:** "Make your catalog demo-ready" = Name your brand · Upload product photos · Set up your
collection page — alla tre skrivs numera av URL-importen (afterImport.js, 2026-09-01). Listan
visas dessutom FÖRE någon import (ingen radvakt) och säger "verktyg du opererar" på en produkt
vars riktning är "agent bygger, människa regisserar". Rösterna krockar: "optional" ↑, "Do it ×3" ↓.
**Exakt fix:** checklistan blir en LUCKLISTA som LÄSER tillståndet efter import i stället för att
anta att inget gjorts: visas först vid rows > 0, och punkterna härleds — "N produkter saknar
bild" (samma mått som countMissingImages i feedImport), "omslaget saknar bild" (page_front.heroImage
tom), "varumärkesnamn saknas" (brandName tom). Punkter vars villkor redan är uppfyllt renderas
aldrig (i dag bockas de av — men en läxa som aldrig fanns är bättre än en avbockad).
**End user:** efter importen säger listan vad som FAKTISKT återstår för hennes data — inte en
generisk skolgång genom saker maskinen redan gjort.

**BYGGT 2026-09-02 (Opus).** `ActivationChecklist` är en LUCKLISTA. Regeln är ren och unit-testad:
`catalogGapList` i `src/lib/firstViewRules.js`, som läser `readinessFromState` — samma motor som
ReadinessGauge, ingen andra bedömning av samma sak. Radvakt: 0 rader → tom lista, alltid. Tre
luckor, härledda: *N produkter saknar foto* (samma mått som gaugen), *omslaget saknar bild* (bara
när `page_front.enabled` — en släckt framsida saknar ingenting; medvetet UTANFÖR readiness-poängen
så ett typografiskt omslag inte sänker siffran), *varumärkesnamn saknas*. En uppfylld punkt
renderas ALDRIG — inga ✓-rader, ingen progress-bar, ingen "0 of 3". Rösten som sa "Do it" är
nedtonad till "Åtgärda" (`readinessFix`, befintlig nyckel), och rutan som sa "Everything here is
optional" finns inte längre på samma skärm. Mätningen behålls men vänds: `CHECKLIST_STEP` fyras
på luckans FRÅNVARO, och bara när det finns rader.

---
id: wow-gate-portfolio
status: done
priority: P2
tags: [process, growth]
created: 2026-09-02
---
## WOW-grinden som processregel — förstavyn granskas som SUMMA, inte per kort
**Hålet:** PLG-grinden (grind per FÖRMÅGA) och Handarbetsgrinden (grind per MALLNYCKEL) har ingen
syster som äger FÖRSTAVYN. Fyra sessioner löste var sitt upptäcktsproblem korrekt och skapade
tillsammans 12 CTA:er — ingen grind fångade det, för ingen granskar summan.
**Förslag (Calle beslutar räckvidd):** regel i stil med PLG:ns, för varje yta en färsk oguidad
användare kan landa på: (1) EN promotad handling — den som leder till WOW; (2) allt annat på ytan
är textlänkar eller dolt bakom tillstånd; (3) varje nytt kort/banner på en förstayta måste ange
vilket befintligt det ERSÄTTER eller varför det får samexistera. Kandidat för portföljen: skriv in
i `~/.claude/skills/starta-projekt` + som grind 6 i SIL-listan här. Med noll trafik är linsen
metodik, inte estetik: inget A/B finns att luta sig mot, så förstavyn måste klara granskning i
stället för mätning.
**Vakt mot filosofins egen fälla:** linsen dömer aldrig en funktions existens — bara dess plats i
de första 60 sekunderna. Demo-ware (allt wow, inget golv) är motsatt diket: WOW:et måste förbli
riktigt arbetsresultat, vilket Produlogs är (katalogen är genuint hennes).

**BESLUTAT + BYGGT 2026-09-02 (Opus, Calle sa kör).** Grinden finns som
`.claude/skills/wow-grinden/SKILL.md` och som **grind 6** i SIL-listan i CLAUDE.md. Tre krav:
EN promotad handling · allt annat viskar · varje nytt element anger vad det ERSÄTTER (den sista
är den enda mening som hade stoppat 12-CTA-röran). Skillen bär de två fällorna — läxor före
arbete, och demo-ware som motsatt dike — plus mätformeln (*antal klickbara element som startar
ett nytt flöde, ovanför first fold*, skrivet i kortet före och efter; "det känns renare" är inte
ett svar) och kortmallen. Reglerna för dagens förstavy bor i `src/lib/firstViewRules.js` så att
summan går att läsa på ETT ställe. Kandidaturen till portföljen (`~/.claude/skills/starta-projekt`)
lämnas till Calle — den är hans, inte Produlogs.

## ▶ DELBAR URL SOM GTM-MOTOR 2026-09-03 — Fable-dom på Calles PLG-riktning

Calles riktning: delningsbar URL som alternativ till PDF, "smart likt Canvas delningsbara
presentationer", diskret Powered by som inloopande trafikkälla — "får ej kännas för
plottriga eller reklamiga, då används dom inte". Steg 2 (kommentarer/frågor/ordrar) parkerat
som riktning.

**Mätningen som vänder bilden: steg 1 är redan till 80 % BYGGD.** `shareCatalog.js` +
`SharePanel` + `ShareViewer` finns i prod med lösenord, utgångsdatum, view_count,
"Prepared for {namn}"-remsa, linesheet-läge, OG-fält i databasen — och en "Powered by
Produlog"-rad finns REDAN, diskret, med opt-out. Snyggheten är gratis: vyn renderar samma
katalogmotor som appen (`CatalogPage forceBare`), ingen andra renderare.

**Men PLG-loopen läcker i båda ändar, mätt:**
1. **Länkförhandsvisningen är DÖD.** `/share/:id` serveras som ren SPA — ingen middleware,
   och index.html bär inte ens statiska og:-taggar. `og_title/og_description/og_image`
   lagras i databasen men SERVERAS ALDRIG. När hon klistrar sin länk i WhatsApp/LinkedIn/
   mejl visas ett tomt kort — och förhandsvisningskortet i mottagarens chatt ÄR
   PR-ögonblicket, viktigare än någon footer. Canva-jämförelsens hela magi bor där.
2. **Badge-klicket är omätbart och länken oaddresserad.** "Powered by Produlog" pekar på
   getprodulog.com utan ref/UTM och utan event. Även när loopen fungerar kan vi aldrig SE
   den — och `show_powered_by` är en fri kryssruta, så gratiskontot kan stänga av
   growth-loopens enda motor.

Domen: bygg INTE en ny delningsupplevelse. Laga de två läckorna i den som finns.

---
id: share-og-preview
status: done
priority: P1
tags: [growth, share, plg]
created: 2026-09-03
---
## Länkförhandsvisningen — PR-ögonblicket som aldrig serveras
**Mätt:** OG-fälten lagras (`p_og_title/description/image` i shareCatalog.js) men ingen
kod serverar dem; `functions/` har bara capture-site + render-pdf, ingen `_middleware`.
En delad katalog ser ut som ingenting i varje chatt och feed.
**Exakt fix:** CF Pages Function för `/share/:id` (eller `_middleware.js` med path-vakt)
som hämtar `get_shared_catalog_meta` (RPC:n finns, respekterar expiry) och injicerar
og:title = katalogens titel, og:description, og:image = og_image eller omslagsbilden ur
snapshotten, twitter:card = summary_large_image — och därefter serverar SPA:n orörd.
Crawlers kör inte JS; människan märker ingen skillnad.
**Vakt:** curl -A WhatsApp/Slackbot mot en riktig share-URL visar taggarna; expirerad länk
ger generiska taggar (aldrig läcka titel efter utgång). Lösenordsskyddad länk: og_title
men ALDRIG og_image (bilden är innehåll).
**End user:** hon klistrar in länken till en kund och det som dyker upp är hennes omslag
och hennes varumärkesnamn — inte en tom ruta. Katalogen ser ut som något innan någon
ens klickat.

---
id: share-powered-by-loop
status: done
priority: P1
tags: [growth, share, plg]
created: 2026-09-03
---
## Powered by-raden — från artighet till mätbar loop
**Mätt:** raden finns och är rätt diskret (en tunn rad under katalogen, opt-out i
SharePanel). Men länken är naken (ingen ref/UTM), klicket fyras aldrig som event, och
landningen är generiska startsidan.
**Exakt fix (skär inget, mäter allt):**
1. Länken blir `getprodulog.com/?ref=share&sid=<share-id>` + eventet `share_badge_click`
   i share_events-mönstret (tabellen finns i prod). Utan mätning finns ingen loop, bara
   en förhoppning.
2. Copy: "Made with Produlog — create yours" (EN rad, samma typsnitt/ton som i dag;
   "create yours" är den enda tillagda gesten). Ingen bar, ingen banner, inga färger —
   Calles egen regel: känns det reklamigt används det inte.
3. Landningen för ?ref=share möter MOTTAGAREN, inte handlaren: hero-varianten leder med
   "Gör en sån här för din butik" + butiks-URL-fältet (dörren finns). Mottagaren av en
   katalog är per definition i branschen — det är den varmaste trafik vi någonsin får.
4. **Badge-policyn är Calles beslut, kortet ändrar den INTE:** i dag kan alla stänga av.
   Klassisk PLG låter gratis = badge på, av = betald förmån. Skriv beslutet i
   pricing-kortet när det tas — här bara mätningen som gör beslutet informerat.
**End user (mottagaren):** en stilla rad längst ned som säger var katalogen är gjord —
klickar hon är hon ett URL-fält från sin egen.

**⚠️ RÄTTELSE 2026-11-04 (Fable, mätt i prod):** mätningen i punkt 1 har aldrig registrerats. Prod-tabellen `share_events` har `CHECK (kind IN ('open','page_view'))` (läst med `supabase db query --linked`), så varje `badge_click` faller på villkoret inne i `log_share_event`, och klienten sväljer felet (`.then(() => {}, () => {})`). Prod har 8 `open` + 7 `page_view`, senaste 2026-07-24, noll `badge_click`. Kortet stängdes med en mätning som inte fanns: samma klass som [reference_disconnected_control]. Fixen är kortet `share-badge-click-never-recorded`.

---
id: share-badge-click-never-recorded
status: done
priority: P1
tags: [growth, share, plg, bug, supabase]
created: 2026-11-04
---
## Loopens enda mätning är död: `badge_click` faller på tabellens CHECK-villkor
**✅ LIVE OCH PRODVERIFIERAT 2026-11-04:** migreringen körd, prod läst (villkoret + femargumentsfunktionen + tre nya statistikkolumner), och den första `badge_click` någonsin registrerades från gästlänken ovan.

**Byggt 2026-11-04 (Opus).** Mätningen föll på TVÅ spärrar, inte en: prod-funktionen `log_share_event` returnerar själv tyst för allt utom open/page_view (`if p_kind not in ('open','page_view') then return;`, läst ur prod med `pg_get_functiondef`), så kortets "rörs inte" var fel. Migrering `supabase/migrations/20261104120000_share_events_clicks.sql`: villkoret + funktionen släpper badge_click och product_click, kolumn `target`, `log_share_event` med femte argumentet `p_target` (gamla fyrargumentsversionen borttagen), `get_share_stats` + `badge_clicks`, `product_clicks`, `top_products`. Klienten: `logShareEvent` varnar i dev, skickar `p_target` bara när det finns (open/page_view fungerar mot båda funktionsversionerna, deploy-ordningen kan inte fälla dem). SharePanel visar klicken bara när de är > 0. Agentens prod-skrivning stoppades av behörighetsgrinden: Calle kör `! supabase db query --linked --yes < supabase/migrations/20261104120000_share_events_clicks.sql`. **Kvar efter det:** beviset i punkt 3 (öppna en delad katalog, klicka badgen, räkna raderna i prod).

**Mätt i prod 2026-11-04 (Fable):** `share_events.kind` har `CHECK (kind IN ('open','page_view'))`. `ShareViewer` loggar `badge_click` sedan 2026-09-03 (kortet `share-powered-by-loop`); varje anrop faller i `log_share_event`, och `logShareEvent` sväljer felet tyst. Resultat: noll rader av den enda händelse som visar att loopen leder någonstans.
**Exakt fix (en migrering + ett bevis):**
1. Migrering `supabase/migrations/2026110400_share_events_badge_click.sql`: `alter table public.share_events drop constraint share_events_kind_check; alter table public.share_events add constraint share_events_kind_check check (kind in ('open','page_view','badge_click'));` (namnet på villkoret läses först: `select conname from pg_constraint where conrelid='public.share_events'::regclass and contype='c'`). `log_share_event` validerar inte `kind` själv, så den rörs inte.
2. `get_share_stats` får en fjärde kolumn `badge_clicks` (count där kind='badge_click'), och SharePanels statistikrad visar den som "{n} klickade vidare till Produlog" bara när n > 0. Det är ägarens bevis på att hens länk drog in någon, och det är steget som gör länkens statistik värd ett konto (se `adopt-guest-share-link`).
3. **Beviset:** efter deploy, öppna en delad katalog, klicka badgen, och kör `select kind, count(*) from share_events group by kind` i prod. Ett testsvit kan inte se ett CHECK-villkor i prod; `reference_tests_prove_parts` gäller.
4. Klienten slutar svälja: `logShareEvent` loggar felet till konsolen i dev (`import.meta.env.DEV`), aldrig i prod, så nästa döda mätning syns lokalt.
**End user (ägaren):** hen ser inte bara att katalogen öppnades, utan att någon gick vidare för att göra en egen.
**CTO:** utan den raden finns ingen siffra på loopen alls; allt annat i delningen vilar på en förhoppning.

---
id: share-product-links-to-shop
status: done
priority: P2
tags: [growth, share, plg, ingest]
created: 2026-11-04
---
## Delad katalog: varje produkt leder till sin sida i varumärkets butik
**✅ LIVE 2026-11-04** (räknaren live med migreringen). Klicket mot en riktig butik är bara e2e-provat: demovarumärkena saknar Produktlänk, så prod-provet öppnade inget, som det ska.

**Byggt (Opus).** Receptavvikelse som gör det mindre: INGEN renderare rörs och ingen prop trådas. Alla mallar ger sina element id:t `row-<radens id>::…`, så `useProductLinks` i ShareViewer är EN delegerad lyssnare (click + mittenklick) som slår upp raden i `src/lib/productLinks.js` (`buildProductLinkMap`, `rowIdFromElementId`, `shouldLinkProducts`, `clickTarget`). Markören sätts med en genererad stilregel för exakt de rader som har giltig adress. Ägarens val bor i länkens ögonblicksbild (`documentStyles.shareLinkProducts`, via `applyLinesheetPatch` som grossistflaggorna), så `shared_catalogs` och `get_shared_catalog` rörs inte. Standard: på, av i grossistläget. Raden i SharePanel ("Varje produkt öppnar sin sida i din butik (ny flik)") visas bara när tabellen har minst en giltig Produktlänk. Statistiken sparar host + sökväg, aldrig frågesträngen. PDF:en påverkas inte: exportdialogen finns inte i /share. Tester: `tests/unit/productLinks.test.js`, `tests/e2e/share-product-links.spec.js` (riktig Maja-ögonblicksbild, ersatta RPC:er: klick öppnar butikssidan, product_click loggas med rätt mål, grossistläget länkar inte). Tangentbordsnavigering till produkten finns inte (inga riktiga `<a>`), medvetet för v1.

**Fable-dom 2026-11-04, svaret på "ska man kunna shoppa direkt i länkkatalogen?":** ingen kassa (varje varumärke vi mött har en, och en andra kassa konkurrerar med deras egen om ordern), ingen B2B-order (parkerad i `share-review-loop` tills ett samtal ber om det), men **ja till att katalogen leder till kassan som redan finns**.
**Mätt i koden (Explore 2026-11-04):** kolumnen `Produktlänk` fylls av ALLA importvägar: Shopify `${origin}/products/${handle}` (`src/agent/sourceAdapters/storeProducts.js:48`), WooCommerce `permalink` (`:69`), JSON-LD `url`/`offers.url` med sidans adress som reserv (`:181`, `storeCascade.js:380-391`), feed `link` (`googleFeed.js:31`). Typen tvingas till `text` (`googleFeed.js:73-77`). Ingen renderare i `src/components/catalog/` har ett enda `<a href>`; den enda länken i delningsvyn är badgen (`ShareViewer.jsx:261`). Kolumntyperna (`ColumnHeaderMenu.jsx:108-117`) saknar `url`/`link`. Så: datan finns i varje importerad katalog, och ingen kan klicka på den.
**Exakt fix (additivt, bara i delningsvyn):**
1. `CatalogPage` får en prop `productHref(row) → string|null` (default null = inget ändras). Bara `ShareViewer` skickar den: `(row) => validHttp(row.cells[produktlänkIdx])`. Redigeringen, PDF:en och `forceBare` utan prop renderas exakt som i dag. MÄT FÖRST att PDF-rendreringen (`render-pdf`) inte går via ShareViewer; om den gör det måste propen stängas på print-vägen.
2. De tre renderarna (PreviewGrid, PreviewCards, PreviewEditorial) sveper produktbilden + namnet i `<a href target="_blank" rel="noopener noreferrer" data-product-link>` när `productHref(row)` finns. Ingen ny stil utom `cursor: pointer`; inga understrykningar, inga ikoner. Hela kortet är länken, som i en webbutik.
3. Mätning i `share_events`: ny kind `product_click` i samma migrering som `badge_click` (`share-badge-click-never-recorded`), plus kolumn `target text` (länkens host+path, max 200 tecken; per LÄNK, aldrig per person). `get_share_stats` får `top_products: [{target, clicks}]` (topp 5). SharePanel visar "{n} klick vidare till butiken" och de fem mest klickade.
4. Ägarens val i SharePanel: en rad "Varje produkt leder till din butik (öppnas i ny flik)", på som standard när katalogen visar konsumentpriser, **av som standard i grossistläget** (`wholesalePriceColumnIndex`: en återförsäljare ska inte landa på konsumentpriset). Sparas som `link_products boolean` på `shared_catalogs` (migrering), läses av `get_share`. Raden visas bara när minst en rad bär en giltig Produktlänk; gäst ser raden låst med kontokroken från `adopt-guest-share-link`.
5. Kolumndoktorn: `Produktlänk` förblir `text`; ingen ny kolumntyp byggs för detta (den skulle kräva kontroller i inspektorn enligt handarbetsgrinden utan att någon bett om dem). Härledningen sker på kolumnNAMNET + giltig http-adress i cellen, samma regel som `imageUrlsOf`.
**Upptäckt (plg-grind):**
- Yta: SharePanels inställningar när länken skapas, och statistikraden efteråt.
- Gest: "Varje produkt leder till din butik (öppnas i ny flik)".
- Tänds när: `rows.some(r => isHttp(r.cells[produktlänkIdx]))`.
- Mäts: `share_events {kind:'product_click', target}` → `top_products` i get_share_stats; `plg_card` behövs inte, raden ÄR ytan.
**WOW-grinden:** inget på en förstavy; delningsvyn får ett beteende (klick), inget nytt element.
**End user (mottagaren):** "fin tröja" → klick → varumärkets vanliga butik, där kassan redan finns.
**End user (ägaren):** ser vilka produkter mottagarna klickade på: första siffran som säger om katalogen säljer.
**CTO:** noll ny infrastruktur, ingen betalning, inga returer; mätningen bygger på samma migrering som den döda badge-räknaren. Ordning: efter `share-badge-click-never-recorded`, oberoende av gästlänksbeslutet.

---
id: guest-quota-exempt-calle
status: done
priority: P2
tags: [ops, guest, supabase]
created: 2026-11-04
---
## Calles IP räknas inte mot gästkvoterna
Calle 2026-11-04: "kan vi inte filtrera bort mitt IP från både delningsbara URL samt URL import funktionerna". Hemligheten `GUEST_QUOTA_EXEMPT` (kommaseparerade HASHAR från `guestIdFromRequest`, aldrig råa IP:n) läses i `checkGuestUsage` och `recordGuestUsage` (`_shared/usage.ts`): undantagen nyckel = inget tak och ingen bokföring, så testerna varken äter månadstaket eller syns som gästtrafik. Gäller alla funktioner med gästkvot: ingest-store, ingest-feed, create-guest-share. Den delade bucketen kan aldrig undantas. Test i `tests/edge-guards.test.mjs`. Calles hash 2026-11-04: `5ebadc0f-9b4f-e5c6-d994-51751a5a6458` (läst ur edge_fn_usage: samma nyckel på gårdagens butiksimporter och dagens gästlänk). **Byter Calles IP** (ny router, mobilt nät) blir hashen en annan: läs den nya ur `select guest_key, max(created_at) from edge_fn_usage where guest_key is not null group by 1 order by 2 desc limit 3` och lägg till den i listan. Capture-sites minutspärr (8/min per IP, i minnet) rörs inte: den stoppar bara rusningar.

---
id: share-review-loop
status: todo
priority: P3
tags: [growth, share, idea]
created: 2026-09-03
---
## Steg 2, parkerad: katalogen som samtalsyta — kommentarer, frågor, ordrar
Calles riktning 2026-09-03: mottagaren ska kunna kommentera taggade produkter, ställa
frågor, lägga ordrar; kontoägaren ser och besvarar från sitt konto; åtkomst via inbjudan
eller öppen URL. **Parkerad med flit:** det är en andra produkt ovanpå den första, och
Thor-domen gäller — inga nya ytor före tio användarsamtal. När den väcks: bygg på
share_events-mönstret (append-only händelser per share-id) + linesheet-läget som redan
finns (grossist-flödet ÄR order-flödets förälder). Väck kortet först när ett riktigt
samtal (Håkan?) uttryckligen ber om det — då finns beviset, inte bara idén.

## ▶ MCP-SERVERN 2026-09-03 — Fable-arkitektur, Opus exekverar (EFTER Håkan)

Domen: `specs/mcp-server-2026-09.md`. En mening: MCP-servern är en tunn orkestrering av
fyra bitar som redan kör server-side (intag · plan-motor · share-rendering · PDF) plus EN
saknad — ren `planToSnapshot()`. Sekvensen är framtvingad: 1 utan 2–3 är värdefull ändå
(Shopify-appen behöver samma bit); 2 utan 3 vore demo-ware. INTE FÖRE Håkan/Cathy — specen
bär varningen själv.

---
id: mcp-plan-to-snapshot
status: done
priority: P2
tags: [integration, mcp, engine]
created: 2026-09-03
---
## `planToSnapshot()` — den enda biten som saknas för server-side katalog
**Mätt:** snapshot-formatet (`buildCatalogSnapshot`) är rent JSON, fem skivor, `v: 1`.
`buildCatalogPlan` är ren. Gapet är kompositionen: `applyCatalogPlan` + `afterImport`
skriver via zustand-actions och finns bara i klienten.
**Exakt fix:** en ren funktion `planToSnapshot({ plan, headers, rows, brand })` →
share-snapshot, som IMPORTERAR samma regler klientvägen använder
(`mapTemplateToDocumentStyles`, `specialPagesForImport`, `seedChapters`-regeln,
`pickCoverImage`) — aldrig avskrivna kopior. Bilder förblir URL:er (regel 2 i specen):
servern hämtar/bäddar ALDRIG in — annars blir en 200-produkterskatalog en flera MB-rad
och servern en bildproxy med SSRF-yta.
**Vakt (testet ÄR kortet):** paritetstest — samma input genom klientvägen
(applyCatalogPlan→buildCatalogSnapshot) och genom planToSnapshot() ger samma snapshot
modulo id:n/tidsstämplar. Två producenter av samma form utan paritetstest är exakt
defektklassen bakom labelStyle-läckan (2026-09-03) och kvartetten "två bilder av datat".
**End user:** ingenting syns ännu — det här är biten som gör att en katalog kan födas
utan webbläsare alls.

---
id: mcp-endpoint-v1
status: todo
priority: P2
tags: [integration, mcp, growth]
created: 2026-09-03
---
## `/api/mcp` — två verktyg bakom gästkvoten, Streamable HTTP på CF
**Form:** CF Pages Function (samma origin som /share/:id, återanvänder `_shared`-guards).
Verktyg 1 `preview_products(source)` = dry-run-kvitto (kolumner, antal, bilder-saknas,
varumärkesgissning — tolkningspanelens filosofi). Verktyg 2 `generate_catalog(source,
vibe?, brand_hints?)` = intag → typeTable → buildCatalogPlan → planToSnapshot → INSERT
shared_catalogs → { view_url, pdf_url, claim_url, stats }. INGA fler verktyg i v1.
**Auth:** ingen — MCP-anroparen ÄR en gäst, samma kvot per IP som intaget redan bär.
**Mätning:** `GUEST_IMPORT {source:'mcp'}` — samma tratt som alla andra dörrar, ingen ny
event-familj. PDF präglas lat (genereras vid hämtning, inte vid skapandet).
**Vakter:** skipVlm överallt; kräver `mcp-plan-to-snapshot` done; e2e mot endpointen med
sample-feeden (0 nät, 0 credits).
**End user (agentens människa):** hon ber sin assistent "gör en katalog av tekla.com" och
får tillbaka en länk som öppnas i mobilen — utan konto, utan att veta vad Produlog är.

---
id: mcp-claim-gesture
status: todo
priority: P2
tags: [integration, mcp, growth, plg]
created: 2026-09-03
---
## `claim_url` — MCP-katalogen blir hennes, inte en utskrift
**Varför kortet finns:** utan claim-gesten är MCP-servern demo-ware (allt wow, ingen väg
in). Med den är den bokstavligen strategin: agent bygger → människa klickar → landar i
EDITORN som ägare → kurationsytan (vallgraven) tar över.
**Exakt fix:** `generate_catalog` returnerar en claim_url som leder in i befintliga
gäst-claim-flödet (guestClaim finns, namespace-testad) med share-snapshotten som källa:
skapa konto/logga in → snapshotten skrivs in som ett eget varumärke → editorn öppnas.
**Upptäckt (plg-grind):** yta = agentens svar (view_url + "Gör den till din →" i
MCP-verktygets result-text); gest = ett klick; tänds när = alltid i verktygssvaret;
mäts = guest-claim-eventet med source 'mcp'.
**Vakt:** WOW-grinden gäller share-vyn — claim-uppmaningen är EN länk i vyn som redan
finns, inget nytt kort på ytan.
**End user:** katalogen agenten byggde åt henne är ETT klick från att vara hennes egen,
redigerbar och exporterbar.

## ▶ FABLE-DOM 2026-09-02b — loggan som inte landar, katalogens default, brand story-sidan

Calles tre frågor efter tomvy-bygget, mätta i kod + prod (Fable dömer, Opus exekverar korten).
Loggdetektorn SJÄLV friades först: `curl` mot prod-`/api/capture-site` för goatlane.com ger en
136 kB PNG via `logoFrom: 'named'` — sajten Calle såg felet på LEVERERAR sin logga. Hålet är
nedströms, och det är ett KAPPLÖPNINGSHÅL, inte ett detektorhål.

---
id: logo-race-wizard
status: done
priority: P1
tags: [ingest, onboarding, bug]
created: 2026-09-02
---
## Loggan hämtas — och slängs: wizarden läser den vid KLICKET, aldrig efteråt
**Mätt (OnboardingWizard.jsx):** capture startar EFTER feed-svaret (rad 741) och landar i
React-state `siteIdentity`; `runGenerate` läser state:n i klick-ögonblicket (rad 1551–1555).
Capture tar 10–40 s — den kör dessutom VLM-halvan i onödan (brandProfile använder bara
logo + tre färger, allihop DOM-fält). Klickar hon Generate innan capture löst är loggan TYST
borta, och en SEN upplösning appliceras aldrig: `.then` sätter bara state som ingen läser igen,
och vid navigeringen till katalogen avmonteras wizarden. Snabb användare = ingen logga, alltid.
Det är exakt Calles observation: omslaget bär varumärkesnamnet i FONT-text (FrontCoverContent
faller tillbaka på namnet när `brandLogo` är tom), inte logotypen.
**Exakt fix:**
1. `captureSiteDesign(cap, { skipVlm: true })` i wizarden — snabbare OCH gratis; inget fält som
   konsumeras kommer ur VLM-halvan.
2. **Sen-bindning:** i `.then()`, utöver state: skriv loggan via samma gardade dörr som
   `adoptSiteIdentity` använder (setBrandLogo BARA om tom + källbok `recordBrandSource`).
   Då spelar klick-tidpunkten ingen roll: löser capture före klicket åker loggan med
   brandProfile som i dag; löser den efter landar den ändå — aldrig över en satt logga.
3. **Kvitto i tolkningspanelen** ("Vi läste av", kort `ingest-interpretation-panel`): raden
   *Logga: hittad ✓ / hämtas fortfarande… / sajten bär sitt namn som text*. I dag går det inte
   att skilja "hittade ingen" från "hann inte" från "föll" — alla tre ser ut som ingenting.
**Unit:** resolve-efter-generate → brandLogo satt; resolve-före → via brandProfile; satt logga
skrivs aldrig över.
**End user:** hon klistrar in sin adress och loggan följer med — oavsett hur snabbt hon klickar.

**BYGGT 2026-09-03 (Opus).** `adoptSiteLogo(logo, ref)` är nu EN gardad dörr i `afterImport.js`,
delad av importvägen och wizarden: satt logga skrivs aldrig över, källboken förs, en andra
avläsning är en no-op. Wizarden kör `skipVlm: true` och sen-binder i `.then()` — klick-tidpunkten
spelar ingen roll längre. Kvittoraden finns som TILLSTÅND (`data-logo-read`:
loading/found/none), så "hittade ingen", "hann inte" och "föll" inte längre ser identiska ut.
`adoptSiteIdentity` fick också `skipVlm: true` (den läste bara DOM-fält — mätt) vilket stänger
halva `logo-adopt-receipt`; kvittot för verktygsdörren återstår i det kortet.
5 unit-fall i `tests/unit/logoLateBind.test.js`.
⚠️ Detektorn friades mot PROD innan något byggdes: `/api/capture-site` för goatlane.com ger en
136 kB PNG via `logoFrom: 'named'`. Buggen var aldrig avläsningen.

---
id: logo-adopt-receipt
status: done
priority: P2
tags: [ingest, plg]
created: 2026-09-02
---
## Verktygsdörrens identitetshämtning: betalar för ett svar den inte använder, och tiger vid fel
**Mätt (afterImport.js):** `adoptSiteIdentity` kör `captureSiteDesign(target)` UTAN `skipVlm`
— ett modellanrop vars svar funktionen inte läser (den konsumerar logo/bg/text/accent, alla
DOM-burna), 2–3× långsammare. Och HELT tyst: `finishImport` fire-and-forgettar med
`.catch(() => {})`, så kvot, 503-busy och "sajten har ingen logga" ser identiska ut = som
ingenting. Hon hinner döma omslaget innan loggan ens landat.
**Exakt fix:** `{ skipVlm: true }` + kvitto när den landar ("Din logga följde med från sajten")
respektive ett ärligt icke-fel ("Sajten bär sitt namn som text — ladda upp en logga under
Varumärke"). Kvittots yta: plg-registrets AFTER_IMPORT-slot eller Kaisa — INTE en ny ruta
(WOW-grinden: vad ersätter den?). Ingen retry-loop.
**End user:** hon får veta VAD som hände med loggan, i stället för att undra om hon gjort fel.

---
id: default-lookbook-overlay
status: done
priority: P1
tags: [design, defaults]
created: 2026-09-02
---
## Katalogens default: Visual + Lookbook, huvudkategorin Overlay (Calles beslut 2026-09-02)
**Mätt:** `defaultDocumentStyles.layout = 'table'` (useCatalogPageStore.js:87) — en färsk
katalog ser ut som ett kalkylark, vilket är anti-WOW för personan. Lookbook-formen finns
färdig i `dispositions.js` (id `lookbook`: grid, 2/rad, caps, 2:3, minimal, rowGap 36).
Overlay utan kategoribild degraderar mätt till ett färgband (CategoryHeader.jsx:540 —
minHeight 80, headerBg-fyllning), vilket 3 av 6 riktiga kataloger använder som avdelare — OK.
**Exakt fix:** `defaultDocumentStyles = { …basen, …dispositionById('lookbook').form,
categoryHeaderStyle: 'overlay' }` — formen IMPORTERAS ur registret, handkopieras aldrig
(mallparitets-läxan), och overlay är Calles medvetna override av lookbookens `inline`.
**Unit:** `closestDispositionId(defaultDocumentStyles)` → `'lookbook'` (pickern visar rätt
aktivt upplägg) + `categoryHeaderStyle === 'overlay'`.
**Blast radius, mätt:** lagrade `documentStyles` persisteras i sin HELHET → befintliga
kataloger orörda. Demo-seeds och mallar sätter egna värden → orörda. Generate-dörren väljer
MALL (mapPaletteToTemplate) → mallens layout vinner DÄR — medvetet (mall = sparat handarbete);
vill Calle att generate-vägen också alltid landar i lookbook+overlay är det mallarnas nycklar
som ska ändras, eget beslut. Träffas: nya varumärken, gäst-blank-sandlådan, verktygsdörrens
URL-import (finishImport rör inte documentStyles → defaulten gäller).
**Vakt:** HELA e2e-sviten före push (fixturer som antar table-default uppdateras i fästen,
inte i mening). Grid utan bilder ger bokstavsplattor — acceptabelt: förstavyn leder numera
till URL-importen som bär bilder, och Table är ett klick bort i LayoutModeToggle.
**End user:** en ny katalog ser ut som en LOOKBOOK från första sekunden — stora bilder,
kapitel med bildband — inte som en tabell hon måste designa sig ur.

**BYGGT 2026-09-03 (Opus) — och kortets EGEN premiss föll på mätning.**
Kortet påstod: "Demo-seeds och mallar sätter egna värden → orörda." FEL, och e2e fällde det:
fyra tester föll på fält som inte gick att hitta. Roten låg två lager bort — mallarna satte
`layout` men INGEN mall satte någonsin `labelStyle`; alla lutade sig på fallbacken inne i
`normalizeLayout` (`raw === 'cards' ? 'inline' : 'caps'`), som bara gäller när nyckeln är OSATT
i documentStyles. Lookbook-formen bär `labelStyle: 'caps'` → varje `layout: 'cards'`-mall ärvde
caps och bytte TYST renderare från cards till grid. Warm Sand/Maja mätt.
**Fixen är inte ett fäste utan en härdning:** `mapTemplateToDocumentStyles` sätter nu
`labelStyle` explicit när mallen sätter `layout` (`s.labelStyle || layout === 'cards' ? inline :
caps`). En mall är därmed självförsörjande och kan aldrig mer ärva en främmande etikettstil,
oavsett vad dokumentets default bär i framtiden. Alla fyra e2e blev gröna UTAN att ett enda
test-fäste ändrades — beviset för att det var en regression, inte fixturer.
Defaulten komponeras som `{...bas, ...dispositionById('lookbook').form, categoryHeaderStyle:
'overlay'}` (egen sats, inte spread i literalen — `no-dupe-keys`).
6 unit-fall i `tests/unit/defaultDisposition.test.js`, varav två vaktar just läckan.

---
id: grid-field-label-object
status: todo
priority: P2
tags: [design, inspector, bug]
created: 2026-09-03
---
## Fältets etikett går inte att styla i grid och editorial — kontrollen fanns, renderaren läste den aldrig
**Mätt 2026-09-03:** `fieldLabelStyle` (roleTypography.js) importeras av EN fil — `PreviewCards`.
Grid och Editorial skriver etiketten som vanlig text i `metaStyle`, utan egen nod. Hela
Inspektor-blocket "Fältets etikett" (läge Rubrik/Som värdet/Egen · storlek · vikt · färg ·
skiftläge) var alltså DÖTT i två av tre renderare — en latent kontroll som ljuger, samma familj
som de sex som hittades 2026-09-02.
**Blev akut samma dag** som lookbook (grid) blev default: en latent lögn på en yta ingen såg är
en sak, samma lögn på den yta VARJE NY KATALOG öppnar i är en annan.
**Gjort nu (blockera synligt):** blocket visas bara när `pickRenderer(documentStyles) === 'cards'`
— samma precedens som `cardEyebrow`, som bara visas i grid. Husets regel: bygg grenen ELLER
blockera synligt, aldrig tyst.
**Kvar (bygg grenen):** ge grid en styleable etikettnod (`data-field-label` + `fieldLabelStyle`)
i `renderGridMetaLine`, och samma i editorial. Då kan kontrollen visas överallt igen.
**Vakt:** e2e som mäter att etiketten faktiskt BÄR stilen i grid — inte att kontrollen syns.
**End user:** i dag ser hon inte ett val som ändå inte hade gjort något. När grenen är byggd kan
hon styla etiketten i lookbook-läget också.

---
id: pages-whisper-discovery
status: todo
priority: P3
tags: [plg, special-pages]
created: 2026-09-02
---
## Släckta specialsidor VISKAR varför — i SIDOR-panelen, aldrig som platshållarsida
**Fable-domen på Calles brand story-fråga (2026-09-02), tre delar:**
1. **About-skörden: JA** — kortet finns redan (`wow-brand-story-hunting`) och är den ärliga
   versionen: hennes EGNA ord på Brand story-sidan är wow på riktigt. Shopify-butiker bär
   nästan alltid /pages/about-mönstret; risken är extraktionskvaliteten (nav-skräp), så
   skörden behöver readability-skärning. Bilden: återanvänd miljöbild-rankningen (2026-09-01)
   + en faktisk About-bild när skörden ger en. Samma regel för Collection som för TOC: tänds
   när DATAT bär stoff (samlingar finns som data, `deriveCollections`), bilder följer med.
2. **Modellgenererad "snabb overifierad" text: NEJ.** Bryter AI-ärligheten (2026-08-25b) och
   riskerar uppdiktade påståenden i en PDF hon skickar till KUNDER — identitetsläckans
   defektklass, i text. En släckt sida är ärligare än en påhittad.
3. **Färdigskriven placeholder (vår): NEJ som tänd sida** — 2026-09-01-regeln säger redan
   "sidorna AVMARKERAS (inte tomma platshållare)", och en tänd platshållarsida kan följa med
   i en export. Behovet bakom Calles idé ("så användaren fattar vilka sidor man kan ha") är
   ett UPPTÄCKTS-problem, inte ett innehållsproblem — och det löses där sidorna redan bor:
**Exakt fix (detta kort):** i SIDOR-panelen får en släckt specialsida EN dämpad rad under
namnet: *"Av — sajten gav ingen text · skriv egen"* (Brand story) resp. *"Av — inga samlingar
i datat"* (Collection). Raden är ett TILLSTÅND, ingen ruta (WOW-grinden: den ersätter inget,
den bor i befintlig yta). Klick på "skriv egen" tänder sidan tom — hennes val, hennes ord.
**End user:** hon ser att sidorna FINNS och varför de är av — utan att en låtsastext någonsin
kan hamna i hennes PDF.

## ▶ WOW-IMPORTEN — Calles riktning 2026-09-01 (beslutad, delvis byggd)

Calles ord: "Jag vill bara skapa WOW med URLen, folk ska fatta att aha, detta vill vi testa mer
ingående med riktig CSV och vår riktiga bildmapp." URL-importen är alltså en TEASER vars jobb är
att öppna nästa dörr (CSV + bildmapp), inte att vara komplett. Två regler ur riktningen:

1. **Bara WOW-sidor.** Framsida, innehåll, kapitel — och Brand story/Collection BARA om URL:en
   faktiskt gav stoff till dem. Hittar tolken inget: sidorna AVMARKERAS (inte tomma platshållare).
   ✅ Byggd 2026-09-01: `pruneEmptySpecialPages` + omslagsbild + källordnade kapitel + ingen tom
   Collection-sida.
2. **Identiteten skördas och SPENDERAS.** Logga, färger, miljöbilder in — och använda där blicken
   landar. ✅ Delvis byggd: loggan + färgerna går nu in i gäst-URL-vägen via capture-site
   (DOM-vägen, gäst-öppen, 0 modellkostnad) → dirigentens befintliga brandProfile-dörr.
   ⚠️ Går EJ att ögonverifiera lokalt (CF Pages-funktion) — verifieras på prod efter deploy.

---
id: wow-cover-blur-lifestyle
status: todo
priority: P2
tags: [ingest, cover, design]
created: 2026-09-01
---
## Miljöbild + oskarp bakgrund bakom loggan — omslaget som kampanj, inte lagerhylla
Calles ord: "kan till och med blurra dom lite mot en snygg logga". Ersätter/uppgraderar
`ur-cover-prefer-lifestyle`. Tre delar, i ordning:
1. **Bär fram og:image** från butikens framsida till klienten (capture-site returnerar redan
   DOM-data; og:image är en rad till) → in i `coverCandidates` FÖRE första produktbilden.
   og:image är oftare kampanj än packshot.
2. **Ny omslagsbehandling "blur-behind"**: hjältebilden lätt oskarp (CSS blur 4–8px + scrim),
   loggan/ordmärket skarpt ovanpå. Handarbetsgrinden: byggs som ETT väljbart värde i
   befintliga behandlings-/uppläggskontrollerna (aldrig en specialväg bara importen kan nå).
3. Dirigenten väljer blur-behind när kandidaten är en miljöbild och loggan finns.
**End user:** omslaget ser ut som deras kampanj — det ögonblick som säljer "testa med er
riktiga data". **CTO:** detta ÄR konverteringsytan i tratten URL-teaser → riktigt test.

**MÄTT 2026-09-01 mot goatlane.com i prod — tre fynd som ändrar bygget:**
1. **Sajten är JS-renderad.** Rå HTML ger **0 bilder**, `og:image` saknas HELT. Steg 1 i kortet
   (bär fram og:image) är alltså delvis dött för den här sortens butik — og:image kan inte vara
   enda källan.
2. **VI HÅLLER REDAN BILDERNA.** `capture-site` kör en riktig webbläsare, går igenom
   `document.querySelectorAll('img, picture, video')`, mäter varje synlig bilds yta — och slänger
   URL:erna. Vi behåller ETT tal: `heroImageShare`. För goatlane är det **1,0** — deras framsida
   är till 100 % bild ovanför vikningen. Vi mäter alltså exakt det Calle vill ha och kastar det.
3. **VI HÅLLER OCKSÅ EN SKÄRMDUMP.** `capture-site` returnerar `screenshotBase64` av den
   renderade framsidan — inklusive videohjältens frame som webbläsaren såg den. Den skickas i dag
   BARA till VLM:en för stilanalys och slängs sedan. Calles idé "screenshota något från videon"
   kräver alltså ingen ny hämtning: bilden ligger redan i handen.

**Reviderad riktning:** (a) returnera de synliga bild-URL:erna (störst yta först) ur samma
DOM-genomgång som redan räknar ytan — några rader, ingen ny kostnad; (b) beskuren skärmdump som
FALLBACK när sajten inte ger användbara bildfiler (videohjältar, canvas, CSS-bakgrunder);
(c) blur-behind som väljbar behandling. Urvalsreglerna (vad som är värt att ta, hur
navigationsikoner och betal-loggor sållas bort) = Fable.

---
id: wow-brand-story-hunting
status: todo
priority: P3
tags: [ingest, special-pages, ai]
created: 2026-09-01
---
## Tolken letar Brand story- och Collection-stoff på sajten — hittar den, fylls sidorna; annars av
Calles regel: "grymt om den hittar, och om inte, skippa dom sidorna helt". Av-delen är byggd
(`pruneEmptySpecialPages`). Hitta-delen: crawla /about, /our-story, /pages/* (samma
sitemap-maskineri som storeCrawl) + og:description, och låt en modell koka en kort brandStory +
ev. kollektionsrubrik. Kostar LLM-anrop → inloggningsgrindad som analyze-design; gästen får
av-sidorna (ärligt), inloggad får fyllda. Sätts via befintliga profilfält (brandStory,
seasonTitle…), aldrig en ny datamodell. Mät FÖRST: hur ofta har nordiska småbrands en
about-sida värd att skörda? (stickprov på våg 2-listans 9 sajter).
**End user:** en Brand story-sida med DERAS egna ord — eller ingen alls. Aldrig en tom.

### ✅ HALVAN MED BERÄTTELSEN ÄR BYGGD (2026-09-04) — collection-halvan är MÄTT, se nedan
Brand story-delen löstes av `adoptSiteStoryAndContact`. Collection-delen mättes 2026-09-04 på
samma 13 butiker: **7/13 har en egen kampanjsida, 6/13 är publiceringsbar.** Hela matrisen,
fältstyrkan och de FYRA premisser som föll står i
`specs/collection-sida-matning-2026-09-04.md`. Kortet nedan är det som ska byggas.
**Ingen modell behövs** — mätningen visade att `og:title`/`og:image` + längsta stycket räcker,
alltså samma gratis fetch-väg som berättelsen, inte den inloggningsgrindade LLM-vägen kortet
ovan förutsatte.

---
id: season-page-harvest
status: todo
priority: P2
tags: [ingest, special-pages, wow]
created: 2026-09-04
---
## Kampanjsidan skördas — den sista av fem specialsidor som aldrig tänds
**MÄTT FÖRE BYGGE 2026-09-04** (`specs/collection-sida-matning-2026-09-04.md`, 13 butiker):
7/13 har en egen kampanj-/kollektionssida, 6/13 bär nog för att publicera. Svagare än om-sidan
(9/12) och loggan (4/6), men gratis: samma fetch-väg som berättelsen.
**Exakt fix:** i `functions/api/site-story.js`, samma svar, nya fält. Rankning: **årtal eller
kampanjsubstantiv i sökvägen** (`autumn-winter-2026`, `lookbook-aw26`, `summer-campaign`) — INTE
säsongsordet ensamt, som matchar `/winter-coats`. Plaggord i sökvägen sätter tak. `/about/*`
diskvalificeras (skördas redan → dubbeltryck). **Högst rankad vinner, aldrig flest ifyllda fält**
(SEO-kategorisidor har alltid fler).
**Fälten:** `seasonTitle` (`og:title`, kapa `| Butiksnamn`), `seasonDescription` (längsta stycket),
`seasonImage` (`og:image` — 6/7, och pålitligare än `<img src>` på lazy-load-sajter).
`seasonSubtitle` **gissas aldrig** — bara 3/7 sidor har en andra rubrik.
**Tändningen:** `togglePage('page_season')` bara vid `fresh` OCH när titel + (text eller bild)
finns. Tre steg, aldrig ett (`reference_harvest_needs_three_steps`).
**Bygg INTE hjältebanner-fallbacken:** 2/6 träff, och två av missarna är butikens tagline som
`site-story` redan skriver — samma mening två gånger i samma katalog.
**End user:** butikens säsong/kollektion får en egen sida i katalogen med deras egna ord och bild
— eller ingen sida alls. Aldrig en tom platshållare.

---
id: campaign-means-price-in-swedish
status: parked
priority: P3
tags: [pricing, ingest, language]
created: 2026-09-04
---
## "Kampanj" bär en PRIS-betydelse på svenska — rabatt via filtret hon redan kan
**Calles språkobservation 2026-09-04, parkerad av honom själv:** *"kampanj anspelar lite mer på
att det kanske också är speciella priser, iallafall ordet på svenska eller? Bra ifall produkten
har stöd för att exempelvis ge rabatt på utvalda produktkategorier, enskilda, samma sorts
filtrering som man gör för att inkludera produkter i katalogen. Men till en början bara det
collection-sida som vi har stöd för, resten sparar vi."*
Observationen är språkligt riktig: en kampanjsida i en svensk butik är ofta en REA-sida, medan
engelskans "campaign" inte bär priset. Två skilda spår följer:
· **kampanj som BILD/berättelse** (säsongens lookbook) → `season-page-harvest`, byggs först;
· **kampanj som PRIS** (rabatt på utvalda produkter) → det här kortet, parkerat.
**Kroken som redan finns:** samma filtrering som väljer vilka produkter som ingår i katalogen kan
välja vilka som får rabatt — kategori, urval eller enskild produkt. Återanvändning av en gest hon
redan kan, inte en ny mekanik. `compare_at_price` läses redan i `storeProducts.js`.
**Mät först:** bär butikernas feeds ens `compare_at_price` med ett värde? (Shopify har fältet —
frågan är hur ofta det är ifyllt.) Parkerat, inte dött. Calles beslut: bygg collection-sidan först.
**End user:** en katalogsida som kan visa vad något kostade och vad det kostar nu.

---
id: logo-embed-rescale-if-measured
status: todo
priority: P3
tags: [ingest, logo]
created: 2026-09-04
---
## Skala om loggan i stället för att kasta den — men bara om mätningen säger att det händer
`logo-embed-silent-failure` gav orsaken en storlek (`too-big:412kb`). **Grinden: bygg grenen först
när en riktig butik faktiskt faller på `too-big`.** Två prod-mätningar 2026-09-04 gav
`apple-touch-icon` (sandqvist, 5 382 tecken) och `none` (stutterheim — DOM-kedjan hittade ingen
kandidat alls), alltså noll `too-big` hittills.
**Om den fyrar:** omskalningen måste ske i browsern som ändå är öppen (canvas i `page.evaluate`,
före `browser.close()`) — Workers-runtimen har ingen bilddekodning. Kostar en CORS-gren: en logga
på en CDN utan `access-control-allow-origin` gör canvasen otillåten, och DEN utgången ska också
bära en orsak.
**End user:** en stor logga blir en mindre logga i stället för inget alls.

**Calles fråga 2026-09-01: "kan tolkningsagenten hoppa runt på menyns flikar, crawla, scrapea?"**
Ja — och halva maskineriet finns: `storeCrawl.js` läser redan robots.txt → sitemap → undersidor
för att hitta produkter. Att peka om den mot `/about`, `/our-story`, `/pages/*` och
kollektionssidor är samma väg, inte en ny. **Skörda BÅDE text och bilder i samma svep** — då
faller det ihop med `wow-cover-blur-lifestyle`: undersidorna är där miljöbilderna och
grundarbilden faktiskt bor, inte i produktfeeden.

**Var de landar (Calles egen observation: de hör inte hemma i produkt-CSV:n).** Modellen har
REDAN rätt hinkar — `IMAGE_ROLES` i `imageAnalyzer.js` har tre grupper:
`product` (main/detail/packshot/variant/angle, SKU-knutna) · `marketing` (**lifestyle, campaign,
group**) · `brand` (**logo, banner**). Exakt Calles uppdelning, redan byggd. Det som saknas är
skörden: ingenting fyller marketing- och brand-hinkarna från en URL — loggan är enda undantaget
(byggt 2026-09-01). Sajtbilder in där → de kan sedan spendera sig själva på omslag,
miljöbands-zonen (`lifestyleSource` finns), kapitelöppnare och Brand story.

## ▶ GOATLANE-TESTET 2026-09-01 — Calles eget fältprov mot en riktig kandidatbutik

Calle importerade goatlane.com (kompisens golfmärke, 76 produkter, Shopify) som gäst på prod.
Fyra fynd. Opus mätte samma dag: körde EXAKT samma flöde två gånger (lokal + prod onboarding)
och läste feeden rått. Grundarens märke är dessutom en intervjukandidat (kitet §3) med varm ingång.

**DOM 2026-09-01 (Fable, Calles ja till bygge):** korten byggs — de faller under undantaget
"skyddar det vi visar i samtalen" (det här ÄR demot samtalen lutar sig mot). Smakdomen bakom:
vitheten behålls som MARK men katalogen ska vara FOTOGRAFI-LEDD med typografiskt självförtroende —
en webshop är en hylla, en katalog är varumärkets röst i redigerad form, och tomt ≠ minimalt
(lyxminimalism är få element precist placerade, inte frånvaro). Importen skördar bildbevis;
dirigenten SPENDERAR dem (omslag, kapitelordning, behandling) i stället för att lämna tomrum.

**FLEXIBILITETS-PRINCIPEN (bindande för alla import-kort):** inga plattforms-specialfall i
dirigenten. Varje dörr (butik/feed/CSV/mapp/framtida källor) avger samma KÄLLNEUTRALA bevis
efter förmåga: (1) `coverCandidates` — og:image, första produktbilder; (2) källordning = radernas
ordning som handlarens egen kuratering; (3) kategorivikt = härledd ur radantal. Dirigenten läser
bara bevisen, aldrig plattformen. En ny källa = en adapter som fyller i vad den kan.

**Byggordning (Opus):** 1) `ingest-url-type-inference-any-url` (minst, skyddar alla källor) →
2) `ur-goatlane-empty-collection-page` → 3) `ur-goatlane-chapter-order` (MÄT var sorteringen bor
först) → 4) `ur-goatlane-cover-void` (huvudnumret) → 5) `ur-goatlane-image-fail-placeholder`.

## ▶ BILDSKÖRDENS URVAL 2026-09-03c — Calles fråga om en "Pick mood images"-ruta

Calle, efter att skörden gick live: "ifall den hittar lite andra random icke produktbilder …
dessa kan ju vara helt tokiga … ska vi försöka samla upp ett gäng upp till 5-10 sådana exempel
och ha en liten 'Pick mood images' popupruta där man får kryssa i passande?"

**MÄTT INNAN SVARET (goatlane.com, de 8 kandidater prod faktiskt returnerade — nedladdade och
OKULÄRT GRANSKADE 2026-09-03):** 7 unika bilder, och INGEN av dem är tokig. En man med skorna på
klubbordet, en modell utomhus, tre lookbook-bilder, två golfbilder. Alla är kampanjbilder
handlaren själv valt att möta besökare med. Premissen "helt tokiga" höll alltså inte på den här
sajten — men Calles instinkt är ändå rätt, av två andra skäl som mätningen visade:

1. **Dubbletter slinker igenom.** `Frame-36_2669x1454_crop_center.jpg` och `Frame-36.jpg` är
   BYTE-IDENTISKA (md5 60b42228…) men har olika adresser, så URL-dedupen missade dem. 8 skördade
   = 7 unika. På en sajt med fler storleksvarianter blir slöseriet större.
2. **Goatlane är ett gynnsamt fall.** En Wordpress-/Woo-sajt kan lika gärna ge en bloggbild, ett
   personalporträtt eller ett band av betalmärken. Skörden är DOM-baserad och plattformsneutral
   (det var svaret på Calles andra fråga — den fungerar likadant på Shopify, Woo och allt annat),
   och priset för den neutraliteten är att vi inte kan veta vad bilden FÖRESTÄLLER.

**DOMEN: bygg rutan — men aldrig som en grind.** En obligatorisk ruta mellan "klistra in adress"
och "se din katalog" beskattar det VANLIGA fallet (7 av 7 rätt) för att skydda mot undantaget, och
den landar exakt i wow-ögonblicket. WOW-grinden säger nej till det. Auto-valet står kvar precis
som i dag; rutan är en ÅNGERBAR andra chans, inte en tullstation.

---
id: mood-image-chooser
status: done
priority: P2
tags: [ui, ingest, images, plg]
created: 2026-09-03
---
## "Bilder från din sajt" — en tyst ruta där hon bockar av det som ska in
**Vad som redan finns:** `capture-site` returnerar upp till 8 kandidater med `src`, intrinsic
`w`/`h`, renderad `area` och `alt`. `adoptSiteCoverImage` tar den första och sätter omslaget.
Ingenting visar de övriga sju för användaren, och de når aldrig bildbiblioteket.
**Exakt fix:**
1. **Dedup på INNEHÅLL, inte adress** (buggen ovan). Normalisera bort CDN:ernas storleksvarianter
   ur filnamnet innan jämförelsen (`_1500x_crop_center`, `_2669x1454_crop_center`, `_20x` …) —
   ett generellt CDN-mönster, inget plattformsspecialfall. Fäll det med ett test som matar de två
   riktiga Frame-36-adresserna och kräver EN kandidat.
2. **Rutan** öppnas ur en enda tyst ingång efter att katalogen finns — aldrig före första
   resultatet (WOW-grinden skär i synlighet och ordning, aldrig i existens). Rubrik som säger vad
   det är: "7 bilder från goatlane.com". Rutnät av tumnaglar, kryss i hörnet, alla FÖRVALDA
   (skörden har redan gallrat; hon bockar AV det som inte passar, hon ska inte behöva bocka i sju
   gånger för det vanliga fallet). En knapp: "Lägg till i biblioteket".
3. **Vad ett kryss betyder:** bilden hamnar i bildbiblioteket i en egen mapp ("Från din sajt") och
   blir därmed valbar överallt där en bild väljs — omslag, kapitelbild, miljöbildszon. Ingen ny
   datamodell, ingen ny renderare; biblioteket ÄR den befintliga vägen (skyddsräcke 1).
4. **UI:t är inte förhandlingsbart** (Calle: "viktigt att den håller samma ui stil som resten av
   appen"). Samma skal som `LibraryPickerModal` och samma tokens som `PageImagePicker` fick i
   `image-picker-one-shell` — inga nya färger, ingen ljus modal i det mörka chromet. Den buggen
   har redan kostat oss två gånger.
**Vakt:** e2e som importerar en butik, öppnar rutan, bockar av en bild, bekräftar — och verifierar
att exakt de ikryssade ligger i biblioteket. Plus unit-testet på dedupen.
**End user:** hennes egna kampanjbilder — de hon redan valt för sin sajt — ligger ett kryss bort
från att finnas i katalogen. Och råkar en fel bild följa med tar hon bort den på två sekunder i
stället för att undra var den kom ifrån.

**Upptäckt (plg-grind):**
- Yta: TVÅ, och båda krävs. (1) En tyst rad överst i katalogens bildpanel — där bilderna sedan
  hamnar. (2) Tips-kortet på `catalog-idle`, för att panelen bor bakom en dragspelssektion och
  raden annars bara är upptäckbar för den som redan vet att den finns.
- Gest: "Se bilderna från din sajt" → rutan, alla förvalda, bocka av, en knapp.
- Tänds när: `s.onCatalog && s.siteImageCandidates > 0` — obesvarade kandidater ur avläsningen.
  Svarar hon (lägg till ELLER hoppa över) nollas `siteImageCandidates` och båda ytorna tystnar.
  Tillståndet ÄR svaret; ingen egen localStorage-flagga, inget minne att hålla synkat.
- Mäts: `plg_card {capability:'site-images', action: shown|tried|dismissed}` + `picked`,
  `offered`, `created` på `tried`. Ett event-namn, varianter i properties.

## ✅ BYGGT 2026-09-03 kväll — och tre saker föll ut annorlunda än kortet trodde

1. **Dedupen bor på TVÅ ställen, med paritetstest.** Kortet sa "normalisera bort
   storleksvarianter" utan att säga var. Skörden själv måste göra det (annars slösas en av
   åtta platser på en dubblett), men sidskriptet i `capture-site` är en STRÄNG som körs i en
   headless sida — den kan varken importera eller testas. Alltså samma medvetna dubblett som
   `MOOD_HINT_RE`: `SIZE_VARIANT_RE` i `src/lib/siteImageCandidates.js` (testbar) + en kopia
   i sidskriptet, hållna ihop av `tests/unit/siteImageVariantParity.test.js`.
2. **Mappen blev en UNDERMAPP, inte en egen toppmapp.** Mätt: `CatalogAssetsPanel` samlar
   mappar vars `types` innehåller `'catalog'` och plockar bilderna ur hela trädet under dem,
   medan chip-filtret läser kategorin ur `tags.tags`. En toppmapp med `types: ['mood']` hade
   alltså inte synts någonstans. Nu: `Catalog Assets ▸ Från din sajt`, kategori `mood`,
   roll `lifestyle` — synlig i bildpanelen OCH i `LibraryPickerModal` (som tar alla mappar),
   alltså valbar på omslag, kapitelbild och miljöbildszon via den befintliga vägen.
3. **Rutan monteras i `CatalogPage`, inte i panelen som äger raden.** Panelen finns bara medan
   dragspelssektionen är öppen, så ett tips-kort hade inte kunnat öppna rutan. Ett event
   (`produlog:open-site-images`), en mount-punkt, två ingångar — ingen andra kopia.

**Vakt:** `tests/e2e/site-image-picker.spec.js` (raden öppnar rutan, alla tre förvalda, en
avbockad utesluts, exakt de ikryssade syns i bildpanelen, raden tystnar) + "Inte nu" lägger
inte till något. Plus `tests/unit/siteImageLibrary.test.js` (kandidaterna överlever, ny sajt
ersätter gammal, ingen dubblett vid andra klick, ingen tom mapp) och dedup-/paritetstestet.
🔑 E2E:t läser panelens DOM, inte localStorage: i gästläge skriver bildstoren INGENTING till
disk (`persist()` returnerar direkt när `guestMode` är satt), så en lagringsavläsning hade
varit tom oavsett om funktionen fungerade — ett test som alltid faller av fel skäl.

---
## ▶ CALLES FEM FYND 2026-09-03b — kapitelnamnet, lookbook-tätheten, sidhuvudet, bildväljarna

Calle satt i goatlane-katalogen och lämnade fem punkter. Fable mätte varje i kod. **Två av fem var
inte det de såg ut som:** sidhuvudet med logga och URL är REDAN byggt (och avstängt), och
omslagets logga-kryss är REDAN ibockat som default. Båda är alltså upptäcktsproblem, inte
byggproblem, och de får kort som skär i synlighet — aldrig i existens (skyddsräcke 1).

---
id: cat-rename-uncategorized-noop
status: done
priority: P1
tags: [bug, catalog, data, trust]
created: 2026-09-03
---
## Att döpa om (Uncategorized) gör ingenting — och rutan säger det utan att någon förstår det
**Calle 2026-09-03, skärmdump:** skrev "Caps" i DATA ▸ NAME på kapitlet `(UNCATEGORIZED)`.
Rubriken i katalogen ändrades inte. Under fältet stod `Renames 0 product rows on save.`
**Mätt — TVÅ oberoende rötter, båda tysta:**
1. `(Uncategorized)` är en SYNTETISK etikett, inte ett värde. `CatalogPage.jsx:1295` skriver
   `categoryName: label || '(Uncategorized)'` — raderna bär en TOM cell. `productsInCategory`
   (deriveCategories.js:74) jämför `cell.trim() === cat.name`, alltså `'' === '(Uncategorized)'`
   → 0 träffar. Därav nollan i hjälptexten. Även om allt annat fungerat hade den bytt namn på
   noll rader.
2. Kolumnen går inte att hitta. `selectionBodies.jsx:38` faller tillbaka på ett påhittat objekt
   `{ key: info.name, count: 0 }` UTAN `colIndex`, eftersom `deriveCategories` aldrig producerar
   en kategori med det namnet. Rad 52 läser då `headers[undefined]` och faller tillbaka på
   `cat.key.split('::')[0]` = `'(Uncategorized)'` — ett kolumnnamn som inte finns.
   `renameCategoryValue` (useTableStore.js:713) gör `if (colIdx < 0) return;` — **tyst retur,
   inget kastat fel, ingen notis.** Samma defektklass som [reference_disconnected_control]:
   kontrollen finns, den är bortkopplad, och den säger det inte.
**Exakt fix — namnge tomrummet i stället för att låtsas att det är ett värde:**
 · Den syntetiska bucketen får bära sin sanning: `{ key: '<colName>::', name: '', display:
   '(Uncategorized)', colIndex }` — `colIndex` MÅSTE med, den är känd på anropsstället
   (`categoryFromElementId` vet vilken kolumn raden hör till).
 · `renameCategoryValue` accepterar tom sträng som `oldValue` (fyller alltså tomma celler).
   Vakten `if (!v || v === oldValue) return` står kvar för det NYA värdet — man får fortfarande
   inte döpa något till tomt.
 · Hjälptexten räknar rätt: "Renames 14 product rows on save" för de faktiskt tomma cellerna.
 · **Ingen tyst retur kvar i den vägen.** Kan omdöpningen inte utföras ska rutan säga varför,
   inte se ut att lyckas.
**Vakt:** e2e — importera data med tomma kategoriceller, markera `(Uncategorized)`-bandet i
katalogen, skriv "Caps", tryck Enter; rubriken på canvas OCH cellerna i tabellen ska visa Caps.
Plus unit-test som fäller varje `colIdx < 0`-retur som inte returnerar en orsak.
**End user:** hon ser "(Uncategorized)" mitt i sin fina katalog, gör det enda rimliga — döper om
det — och ingenting händer. Hon vet inte om hon gjorde fel eller om produkten är trasig.
Det är den sortens tystnad som får någon att stänga fliken.

---
id: lookbook-min-two-rows
status: done
priority: P2
tags: [design, template, taste]
created: 2026-09-03
---
## Lookbook-defaulten ska rymma minst TVÅ produktrader per sida (Calles smakbeslut)
**Calle 2026-09-03:** "skulle vilja ändra default style lookbook till att visa åtminstone
2 produktrader per sida".
**Mätt (`src/data/dispositions.js:39-51`):** lookbook-formen är
`cardsPerRow: 2, productImageRatio: '2:3', rowGap: 36, cardDensity: 'minimal'`. Kommentaren i
filen säger rakt ut vad avsikten var: *"Två stora bilder per sida"* — alltså EN rad, två
produkter, per sida. Det är ett medvetet val från modelookbok-referensen (Acne, COS, A.PRESSE),
inte ett förbiseende, och nu ändrar Calle det.
**🔑 MÄT, HÄRLED INTE ([reference_measure_dont_derive]).** Hur många rader som ryms är resultatet
av paginerarens DOM-mätning, inte av en formel över `productImageRatio`. Räkna INTE fram ett
nytt ratio-värde på papper — ändra, rendera, och räkna raderna i `[data-page]`.
**Exakt fix (i den ordningen, sluta vid första som ger 2 rader):**
1. `productImageRatio: '2:3'` → `'3:4'`. Bilden är fortfarande stående och lookbook-lik;
   2:3 är det som äter höjden.
2. Räcker inte det: `rowGap: 36` → 24.
3. Sist och bara om det behövs: `cardsPerRow` 2 → 3 (ändrar karaktären mest — 3 breda kolumner
   är inte längre "modelookbook", det är Classic grid, och då har vi tappat varför spaken finns).
**Vakt:** e2e som renderar en katalog med ≥8 produkter i lookbook-default och räknar renderade
kortrader på sida 1 — `>= 2`. Plus: mät de andra dispositionerna i samma svep och skriv siffran
i testet, så nästa ändring av `productImageRatio` inte tyst tar bort raden igen.
**Handarbetsgrinden:** alla tre nycklar (`productImageRatio`, `rowGap`, `cardsPerRow`) har redan
synliga kontroller i inspektorn (PER ROW-reglaget, SPACING, IMAGES) — ingen ny kontroll behövs,
grinden passeras.
**End user:** hennes katalog blir hälften så många sidor och känns som en katalog i stället för
en bildbanksrulle. Två produkter per sida på 24 produkter = 12 sidor att bläddra igenom.

---
id: page-header-off-by-default
status: done
priority: P2
tags: [plg, discovery, catalog]
created: 2026-09-03
---
## Sidhuvudet med logga och URL finns redan — färdigbyggt, avstängt, och ingen hittar det
**Calle 2026-09-03:** "många kataloger brukar väl ha sidhuvud (Ej specialsidor) med logga och
kanske URL, fixar vi det?"
**Mätt: JA, det är redan byggt — inget saknas.** `PageHeaderBody` (pageBodies.jsx:60) har
på/av, logga på/av, fritext, justering (inkl. space-between), textfärg, linje på/av med egen
färg, höjd och offset. `DocumentPreview.jsx:761` renderar det på `entry.type === 'data'` —
alltså exakt produktsidorna och INTE specialsidorna, precis som Calle vill ha det. Paginerarens
`headerReserve` (rad 232) drar av höjden, så texten kolliderar inte med innehållet. Sidfot och
sidnummer finns i samma familj.
**Roten är alltså inte kod utan default + upptäckt:** `showHeader: false` och
`headerLogoEnabled: false` (catalogDefaults.js:116-129), och kontrollen bor i sidinspektorn dit
man bara når genom att markera rätt sak. Calle — som byggt produkten — trodde den inte fanns.
Det är det starkast tänkbara upptäcktsbeviset.
**Exakt fix:**
1. **Ingen tyst default-flip.** Att slå på `showHeader` för alla vore att ändra varje befintlig
   katalog bakom ryggen på ägaren. I stället: `finishImport` sätter sidhuvudet PÅ för en FÄRSK
   katalog (samma `fresh`-grind som redan tänder framsida och innehållsförteckning), med
   `headerLogoEnabled: true` och `headerContent` = webbadressen importen kom från. Butiken gav
   oss både loggan och adressen — det är dem sidhuvudet är till för.
2. `headerLogoPosition` (catalogDefaults.js:118) är en **DÖD NYCKEL** — den sätts men läses
   ingenstans i hela src/ (mätt). Antingen bygg kontrollen bredvid `headerLayout`, eller stryk
   nyckeln. Handarbetsgrindens regel, ordagrant.
3. PLG-grinden: yta · gest · tillstånd · mätning måste fyllas i kortet innan det stängs — en
   förmåga utan upptäckt finns inte, och den här har levt osedd tillräckligt länge.
**WOW-grinden:** rör INTE en förstavy, sidhuvudet syns först när det finns produktsidor.
Ingen ny CTA tillkommer.
**End user:** varje uppslag bär hennes logga och hennes adress — så en utskriven sida som
hamnar på en inköpares skrivbord fortfarande säger vem den kommer från och var man hittar henne.
I dag går den möjligheten att missa helt.

---
id: image-picker-one-shell
status: done
priority: P3
tags: [design, ui, consistency]
created: 2026-09-03
---
## Bildväljarna är sjutton ytor i minst tre olika skal — och samma färgbugg har bitit två gånger
**Calle 2026-09-03 (skärmdump på logga-popovern):** "skulle vilja förbättra UI på dessa add image
popups som finns här o var … så att stilen blir mer app enhetlig och designad".
**Mätt:** 17 komponenter under `src/components/` läser bildfiler (`FileReader`/`readAsDataURL`).
De bär minst tre olika skal: den mörka inline-blocket i `CategoryRowInspector` (UPLOAD-knapp +
"Paste image URL"-fält), den VITA Tailwind-popovern i `PageImagePicker` (Calles skärmdump), och
modalen i `UploadAndCreateColumnModal`. Alla tre erbjuder i praktiken samma tre handlingar:
bibliotek · uppladdning · adress.
**🔑 Det är redan bevisat dyrt, inte bara fult.** Kommentaren i `PageImagePicker.jsx:115-127`
dokumenterar att en vit popover inne i den mörka editorn ärvde `--fg` och blev nästan osynlig —
och säger uttryckligen *"AddImageDialogs `light`-flikar bär redan samma lärdom, det här är andra
gången samma regel biter"*. Två färgbuggar ur samma inkonsekvens.
**Exakt fix:** EN komponent (`<ImageSourcePicker>`) med tre gester och ett skal som följer
app-chromet, som de andra ytorna renderar. Varianter styrs av props (`compact` för inspektorn,
`popover` för canvas), aldrig av att skalet byggs om lokalt. Den bär också den fjärde gesten som
i dag bara finns på ett ställe: "Fetch from my website".
**Ordning:** detta är ett P3-städkort och ska INTE tränga före de tre P1:orna
(`ur-site-images-never-harvested`, `ur-lifestyle-cut-by-product-cap`, `cat-rename-uncategorized-noop`).
Skriv det när en av dem ändå rör en bildväljare, så refaktorn betalar sig direkt.
**Underlag krävs:** ingen ny bildväljare designas utan referensbilder ([feedback_catalog_design]).
UI-KÄNSLAN (hittar hon den, känns den lätt att ta i) verifieras av Cowork, inte av DOM-mätning
härifrån ([feedback_cowork_for_ux_feel]).
**End user:** samma handling ser likadan ut var hon än står, så hon lär sig den EN gång.
I dag ser "lägg till en bild" olika ut beroende på var i produkten hon råkar befinna sig.

---
## ▶ GOATLANE-OMTAGET 2026-09-03 — Calle importerade igen, omslaget bar packshot och ingen logga

Calle körde om importen (skärmdump: framsida = dimmad packshot på grått, "GOATLANE" i mallens
font, ingen logotyp) och ställde två frågor: **var är loggan?** och **finns det inga miljöbilder
på sajten vi kan använda?** Fable mätte båda mot prod och mot goatlane.com samma dag.

**Svaret på fråga 2 är JA, det finns gott om dem — vi ser dem bara aldrig.** Två oberoende hål,
ett i varje källa: produktfeedens miljöbilder klipps bort av produkttaket, och sajtens EGNA
lookbook-bilder samlas aldrig in över huvud taget. Korten nedan tar ett hål var.
Fråga 1 är HALVT mätt och kortet säger uttryckligen var mätningen tar slut.

---
id: ur-lifestyle-cut-by-product-cap
status: done
priority: P1
tags: [user-research, ingest, cover, bug]
created: 2026-09-03
---
## Alla 28 miljöbilder ligger bortom produkt 24 — taket klipper bort exakt det omslaget behöver
**Mätt 2026-09-03 mot goatlane.com/products.json (76 produkter, 423 bilder):**
`MOOD_HINT_RE` i `coverCandidates.js` fungerar — den matchar **28** bilder i feeden
(`*_Lifestyle_1.png` osv). Men `MAX_PRODUCTS = 24` i `supabase/functions/ingest-store/index.ts:32`
skär tabellen vid produkt 24, och **den första miljöbilden sitter på produkt 29 av 76**
("Goat Signature Socks"). Antal miljöbilder som överlever in i den importerade tabellen: **0**.
Slice-gränsen `imgs.slice(1, 6)` i storeProducts.js är oskyldig — miljöbilderna sitter på plats
1–5 i sina produkters bildserier (mätt: {1:7, 2:10, 3:1, 4:1, 5:4, 10:4, 11:1}); det är
uteslutande produkttaket som fäller dem. Fem produkter till hade räckt.
Miljöbild-före-packshot-regeln är alltså inte trasig, den får aldrig något att välja på.
**Exakt fix — höj inte taket blint, det är där för budgeten (dörr 3 hämtar en sida PER produkt):**
1. Taket gäller hur många produkter som IMPORTERAS. Låt bild-skörden gå bredare än raderna:
   Shopify-vägen läser redan `products.json?limit=250` i ETT anrop — plocka ut
   miljöbildskandidater ur HELA svaret (regexen finns) och skicka dem som ett eget fält
   (`coverCandidates: string[]`, max ~8) vid sidan av produkterna. Noll extra hämtningar,
   noll extra budget, källneutralt: JSON-LD-vägen fyller i vad den kan, tomt är ett giltigt svar.
2. `seedCoverImage` föredrar det fältet före `pickCoverImage(headers, rows)`. Tabellen förblir
   24 produkter — det är bara omslagets urval som slutar vara gisslan under produkttaket.
3. Rör INTE `MAX_PRODUCTS` i det här kortet. Att 24 av 76 produkter är ett tyst tak är ett eget,
   större problem (`ur-product-cap-is-silent`) och de ska inte lösas i samma commit.
**Vakt:** unit-test som matar hela goatlane-`products.json` (fixtur) genom skörden och kräver
≥1 kandidat med `Lifestyle` i namnet, samt att kandidaterna INTE påverkas av `limit`. Plus ett
test på en butik helt utan miljöbilder → tom lista, aldrig en packshot smugglad in som "mood".
**End user:** hennes omslag blir bilden där någon BÄR skon i verkligheten, inte produktkortet
mot vitt — samma bild hon själv skulle ha valt. I dag ser omslaget ut som en lagerhylla trots att
butiken är full av kampanjbilder.

---
id: ur-site-images-never-harvested
status: done
priority: P1
tags: [user-research, ingest, cover, wow]
created: 2026-09-03
---
## Sajtens egna lookbook-bilder samlas aldrig in — `capture-site` returnerar noll bildkandidater
**Mätt 2026-09-03, curl mot prod `/api/capture-site` för goatlane.com:** svaret bär `logo`,
`screenshotBase64`, typsnitt, fyra färger och `signals` — och **ingen enda bild-URL**.
`heroImageShare: 1` och `hasOgImage: false` beräknas som METRIK och kastas; funktionen tittar
bokstavligen på bilderna, mäter deras yta, och lämnar dem sedan kvar.
**Vad vi går miste om (mätt i sidans HTML, 33 unika basbilder):**
`SJD_WARDROBE_LOOKBOOK_NAVY_EDIT_2/3/5.jpg` (butikens egen lookbook — miljöbilder, exakt det
Calle frågar efter), `Frame-36.jpg` (serveras i 2669×1454, alltså en liggande hjältebanner),
`Frame_78433.jpg` (1080×1778, stående hjälte), `Group_5672/5674/5679/5680.jpg`.
Sajten leder alltså med miljöbilder på förstasidan medan vår framsida visar en packshot.
**Exakt fix:** `capture-site` returnerar `images: [{src, w, h, area, role}]` — de N största
`<img>/<picture>/video-poster` i DOM:en som redan mäts på rad 297–304 (ytan beräknas ju där),
absoluta https-URL:er, sorterade på renderad yta. Ingen ny hämtning, ingen ny sidladdning:
uppgifterna finns redan i samma `evaluate`-svep.
**Tre uteslutningar, alla mätta på just den här sidan:**
 · loggan själv (samma URL som `logo`) — annars blir omslagsbilden ordmärket;
 · press-emblem: `Forbes*.png`, `Golf_Monthly.png`, `My_Golf_Spy.png`, `Skratch*.png` — de bor i
   ett "som setts i"-band och är någon ANNANS varumärke. Grinden är inte en namnlista utan
   renderad yta + att de sitter i ett vågrätt band av likstora bilder;
 · allt under ~600 px bredd (ikoner, betalmärken, tumnaglar).
**Vakt:** curl mot goatlane.com måste ge ≥3 kandidater där minst en heter `LOOKBOOK`, och noll
press-emblem. Plus en sajt utan stora bilder → tom lista (tomt är ett svar, aldrig en gissning).
Bilderna returneras som URL:er, aldrig base64: `embedLogo`-vägen finns för loggan för att den ska
in i localStorage, en omslagsbild ska inte det.
**Kopplar till** `wow-cover-blur-lifestyle` (som redan äger blur-bakom-loggan) — det kortet får
äntligen något att lägga bakom. Bygg det här FÖRST, annars har det inget råmaterial.
**End user:** hon klistrar in sin adress och får tillbaka sin EGEN kampanjbild på omslaget — den
hon redan valt att möta kunder med på sajten. Ingen uppladdning, inget bildval, inget arbete.

---
id: ur-cover-logo-missing-goatlane
status: done
priority: P1
tags: [user-research, cover, bug, trust]
created: 2026-09-03
---
## Loggan hämtas korrekt av prod — men står inte på omslaget. Roten ÄNNU INTE mätt
**Calle 2026-09-03, skärmdump:** framsidan visar "GOATLANE" i mallens font, ingen logotyp.
**Vad som ÄR mätt (och alltså kan avfärdas):**
 · Avläsningen fungerar. `curl` mot prod `/api/capture-site` ger `logo` = 136 638 tecken base64,
   `logoFrom: 'named'`. Avkodad och OKULÄRT VERIFIERAD: rätt logotyp (bocken + ordmärket
   GOATLANE), 4899×2549 px, 102 kB — väl under `LOGO_MAX_BYTES` (250 kB). Storleksgrinden fäller
   den alltså inte.
 · Renderingen fungerar. `FrontCoverContent.jsx:85` `showLogo = pageColors.includeLogo !== false
   && Boolean(logoSrc)` — `includeLogo` har ingen default som är `false` (bara `elementBodies`
   sätter den). Loggan är svart på transparent, men alla fyra renderingsgrenar bär
   `filter: onDark ? 'brightness(0) invert(1)'`, så svart-på-mörkt inverteras till vitt.
   Det här är alltså INTE svart-på-svart-defekten igen.
 · Båda dörrarna anropar skrivningen: `OnboardingWizard.jsx:763` och `afterImport.js:279`
   (`finishImport` → `adoptSiteIdentity`) går genom samma gardade `adoptSiteLogo`.
**Vad som ÅTERSTÅR — två kandidater, ingen av dem avgjord:**
 A. `adoptSiteLogo` returnerar false i tysthet. Tre tysta `return false`: redan satt `brandLogo`,
    `canWrite('logo', brandFieldSources, src)` nekar, eller tom sträng. Ingen av dem loggar.
 B. Skrivningen sker men överlever inte. `persist()` lägger hela 136 kB-data-URL:en i
    `localStorage['produlog-profile']` — nära kvoten tillsammans med katalogen, och ett kastat
    `setItem` skulle ta med sig HELA profilskrivningen. Samma klass som
    `enterGuestMode`-reseedningen (2026-08-28).
## ✅ ROTEN HITTAD 2026-09-03 kväll — vakten som skyddar HENNES val fyrar på VÅRT eget seed

Calle körde konsolraden. Tre workspaces:
```
ws-8835472e-…-produlog-profile → logga: 0 tecken,  källa: undefined
ws-39723dc0-…-produlog-profile → logga: 0 tecken,  källa: undefined
ws-ec780317-…-produlog-profile → logga: 26 tecken, källa: undefined
```
**26 tecken = `/demo-assets/maja/logo.svg`, på tecknet** (mätt: nordbrenn 31, argile 28,
maja 26). Alltså demo-seedens egen logga — inte den avlästa, som är 136 638 tecken.

**Hypotes B (localStorage-kvoten) är därmed AVSKRIVEN.** Och hypotes A är bekräftad, men inte i
den gren jag misstänkte. `adoptSiteLogo` har två vakter:
```js
if (String(profile.brandLogo || '').trim()) return false;   // ← den som fyrar
if (!canWrite('logo', profile.brandFieldSources, src)) return false;
```
Den FÖRSTA blockerar för att demo-seeden redan lagt en logga där. Men `källa: undefined` bevisar
att användaren ALDRIG valt den: källboken — mekanismen som byggdes för att svara på exakt frågan
"är det här hennes?" — säger nej, och vakten frågar den aldrig.

🔑 **En vakt som ska skydda ett användarval får inte fyra på ett värde vi själva seedat.** Det är
samma klass som sample-starterns identitetsläcka, fast spegelvänd: där skrev vi över hennes data,
här vägrar vi skriva för att vi tror att vår egen data är hennes.

**Exakt fix (2 rader + test):** stryk den första vakten och låt `canWrite` ensam avgöra — den
konsulterar källboken. För att inte tappa skyddet för en logga som laddades upp INNAN källboken
fanns (`fieldSources.logo === undefined` men bilden är hennes): behåll ett nej när det befintliga
värdet varken är USER-ägt eller ett känt seed. Enklast och ärligast: demo-seedarna skriver
`brandFieldSources.logo = 'seed'` när de sätter sin logga, och vakten blir en enda rad —
"vägra bara när källan är USER".
**Vakt:** unit-test som sätter Majas seed-logga, kör `adoptSiteLogo` med en avläst logga och
kräver att den avlästa vinner; plus ett test där `fieldSources.logo = 'user'` och den avlästa
FÖRLORAR. Båda dörrarna (onboarding + finishImport) delar funktionen, så testet räcker för båda.
**KVAR ATT MÄTA (en rad):** de två workspaces som visar 0 tecken. Var goatlane-katalogen i en av
dem är seed-blockeringen bevisad som mekanism men inte som orsak just där, och då finns ett andra
hål. Kör i konsolen på den katalogen:
`JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.endsWith('produlog-profile'))]).brandName`
**Exakt fix oavsett utfall (den bär båda grenarna):** `adoptSiteLogo` returnerar en ORSAK
(`'written' | 'already-set' | 'owned-by-user' | 'empty' | 'storage-failed'`) i stället för en
boolean, och `persist()` fångar `QuotaExceededError` explicit. Kvittoraden i onboardingen
(`logoRead`) finns redan — den ska kunna säga "loggan hittades men kunde inte sparas" i stället
för att visa `found` medan omslaget står tomt. Samma regel som
[reference_disconnected_control]: bygg grenen ELLER blockera synligt, aldrig tyst.
**End user:** hon ser sitt eget märke på omslaget i stället för sitt namn i vår font — och om
något går fel får hon veta det, i stället för att tro att vi inte hittade hennes logga.

## ✅ BYGGT 2026-09-03 kväll — och receptet höll, med EN tillagd gren

Fixen blev den som kortet beskrev, plus det skydd kortet självt flaggade för:

1. **`SEED`-markören** (`brandSources.js`). Seedarna märker sin logga som VÅR, och
   `isSeedOwned()` känner dessutom igen `/^\/demo-assets\//` på VÄRDET. Den andra vägen är
   inte bältesbrus: profiler som redan ligger på disk saknar markören, och utan
   värdemönstret hade fixen krävt en datamigrering för exakt de användare som sitter fast
   just nu — Calles tre workspaces inkluderade.
2. **Vakten frågar källboken.** `canWrite` först (hennes val vinner alltid), sedan
   "redan satt" — men ett satt värde stoppar oss BARA om det inte är vårt eget seed.
3. **🔑 DEN GREN KORTET RÄDDADE:** en logga hon laddade upp INNAN källboken fanns har
   `fieldSources.logo === undefined`. Den enkla varianten ("vägra bara när källan är USER")
   hade skrivit över den. Mätt i koden: INGEN av de tre uppladdningsdörrarna
   (BrandLogoPanel, ProfilePage, elementBodies) anropar `claimBrandField`, så det fallet är
   verkligt och inte teoretiskt. Vakten säger därför nej till allt satt som inte är seed.
4. **Tystnaden borta.** `adoptSiteLogo` returnerar en ORSAK
   (`written | already-set | owned-by-user | empty | storage-failed`), `persist()` fångar
   `QuotaExceededError` i stället för att kasta, och onboardingens kvittorad kan säga
   "Vi hittade din logga men kunde inte spara den" i stället för "hittad ✓" ovanför ett
   tomt omslag.

**Vakt:** `tests/unit/logoLateBind.test.js` — 12 fall, bl.a. seed-logga utan markör förlorar,
seed-logga MED markör förlorar, hennes uppladdning utan markör vinner, seed-logga hon
uttryckligen ägt vinner, och kvotfallet (localStorage kastar → `storage-failed`, värdet
kvar i minnet).

**Den kvarvarande mätningen står kvar men blockerar inte:** de två workspaces som visade 0
tecken. Fixen bär båda utfallen — är det ett andra hål syns det nu som en ORSAK i stället
för tystnad.

---
id: ur-product-cap-is-silent
status: done
priority: P1
tags: [user-research, ingest, trust]
created: 2026-09-03
---
## 24 av 76 produkter importeras — och ingenting säger det
**Mätt:** `MAX_PRODUCTS = 24` (ingest-store:32) är ett hårt tak för ALLA, gäst som inloggad.
goatlane.com har 76 produkter i `products.json`; katalogen får 24. Inget kvitto nämner det.
Taket är rimligt (dörr 3 hämtar en sida per produkt, 40 s budget) — TYSTNADEN är defekten.
**Exakt fix:** svaret bär redan `total` (rad 286). Låt importkvittot säga
"24 av 76 produkter — importera resten" och gör resten till en synlig, upprepbar handling
(nästa 24), i stället för ett tak hon aldrig får veta om. Sänk inte taket, dölj det inte.
**End user:** hon får inte en katalog som tyst saknar två tredjedelar av sortimentet och som hon
upptäcker först när en kund frågar efter en produkt som inte finns med.

---
id: ur-goatlane-cover-void
status: done
priority: P2
tags: [user-research, ingest, cover]
created: 2026-09-01
---
## URL-importens framsida är ett vitt tomrum — trots att butiken har hundratals bilder
**Reproducerat 1:1 på prod:** goatlane-importen ger omslag = ordmärke + liten avdelare + vitt.
Importen hämtar typsnitt, färger och logga — men seedar ALDRIG en hjältebild, fast feeden har
76 produkter × upp till 10 bilder var, plus og:image. Butikens egen sajt leder med video och
modellbilder; vår katalog leder med tomhet. Calle: "frågan är ifall det verkligen är korrekt
att deras skräddarsydda kataloger också ska vara så."
**DOM (Fable 2026-09-01), exakt fix:** `coverCandidates` in i käll-bevisen (adapter-nivå,
källneutralt: og:image → första produktens första bild → inget). Dirigenten sätter
`heroImage` på framsidan via BEFINTLIGA `setPageColors` (skyddsräcke 1 — ingen ny skrivväg),
mallens `coverImageTreatment` drar bilden i vibens ton, och valet blir en rad i decisions[]
("Omslag: hämtat från din butik") så "Vi läste av"-panelen visar det och hon byter med ett
klick. generateCatalog.js sätter i dag namn/story/färger/logga men rör aldrig heroImage —
tomrummet är konstruerat, inte en hämtningsbugg (mätt: :95-100).
**End user:** första sidan hon ser av SIN katalog ser färdig ut, inte halvbyggd.
**CTO:** det här ÄR wow-ögonblicket i varje framtida intervju — i dag visar det ingenting.

done: 2026-09-01 — `src/agent/coverCandidates.js` (rent, källneutralt) + `plan.coverImage` +
skrivning via BEFINTLIGA `setPageColors` i applyCatalogPlan. Skriver aldrig över ett omslag
användaren redan valt. Beslutet syns som chippet "OMSLAG · Bild från din data" i beslutsraden.
Verifierat mot riktiga goatlane.com: omslaget bär deras sko, naturalWidth 2000.
**Kvar (ärligt):** kandidaten är en packshot på vitt, inte en miljöbild — bättre än tomt, men
inte den lifestyle-känsla deras egen sajt leder med. Uppföljning: `ur-cover-prefer-lifestyle`.

---
id: ur-goatlane-empty-collection-page
status: done
priority: P2
tags: [user-research, ingest, special-pages]
created: 2026-09-01
---
## Collection-sidan renderas TOM med instruktionstext — mitt i den genererade katalogen
**Reproducerat:** sida 2 i goatlane-katalogen är en tom sida med den redaktionella hjälptexten
"Add a collection title and image in the sidebar to populate this page" — inne i katalogen som
ska imponera. Calles egen hypotes i testet: "kanske borde en importerad testkatalog skippa
sådana specialsidor?" Det är rätt dom: en specialsida utan innehåll ska inte ligga i
sidordningen efter en URL-import (eller fyllas ur butikens metadata om vi HAR något).
**Fix-riktning:** gäst-URL-vägens seed utelämnar Collection ur `pageOrder` när varken titel
eller bild finns; sidan finns kvar att lägga till via SIDOR (+). Rör inte inloggade vägen.
**End user:** ingen halvfärdig sida hon inte bett om mitt i katalogen.

done: 2026-09-01 — `pruneEmptySpecialPages(hasContent)` i katalogstoren, anropad efter
generateCatalog (profilen måste vara skriven först). SLÄCKER, raderar aldrig: sidan ligger kvar
i SIDOR. Frågar sidan om innehåll, aldrig var datat kom ifrån. Framsidan undantas alltid.

---
id: ur-goatlane-chapter-order
status: done
priority: P2
tags: [user-research, ingest, grouping]
created: 2026-09-01
---
## Huvudprodukten hamnar SIST och "(UNCATEGORIZED)" FÖRST — kapitelordningen är alfabetisk
**Mätt:** goatlanes feed leder med Sneakers (huvudprodukt, 24 av 76, först i butikens egen
sortering) — vår katalog visar (UNCATEGORIZED) först och Sneakers sist, dvs. alfabetiskt.
Butikens products.json-ordning ÄR handlarens egen kuratering; Shopify visar den ordningen.
Två gratis-signaler för "huvudprodukt": först-sedd-i-feeden och störst antal rader.
**Fix-riktning:** kapitelordning = first-seen i källdatat i stället för alfabetisk vid
URL-import; kategorilösa rader ("(UNCATEGORIZED)") ALLTID sist, aldrig först. Mät var
grupperingens sortering bor (grouping-is-document-data-spåret) innan något byggs.
**End user:** hennes viktigaste produkter öppnar katalogen, precis som i hennes egen butik.

done: 2026-09-01 — MÄTT först: sorteringen bodde i CatalogPage.jsx:1246 som rå `localeCompare`,
och tom sträng sorterar före allt — EN rot för båda fynden. `chapterComparator` i grouping.js
(ren, testad), `documentStyles.chapterOrder` = 'source'|'alpha' med kontroll i GRUPPERA EFTER.
Saknad nyckel = 'alpha' → nollregression, ingens kapitel kastas om. Dirigenten sätter 'source'
på nya importer. Namnlöst kapitel sist i BÅDA lägena. Verifierat: SNEAKERS öppnar, (UNCATEGORIZED) sist.

---
id: ur-goatlane-image-fail-placeholder
status: done
priority: P3
tags: [user-research, images, trust]
created: 2026-09-01
---
## Calles kort visade bokstavs-platshållare fast alla 76 produkter har bilder — ej reproducerat
**Mätt:** feeden har bilder på 76/76 produkter; två fulla omkörningar (lokal + prod, samma
butik, samma dörr) renderar alla bilder (naturalWidth 1600–4000, noll nätverksfel). Datavägen
är verifierad hel: `Bild` typas image-library/main, `Produktlänk` rättas till text av
KNOWN_TYPES, cellens URL vinner i alla fyra renderare. Calles platshållare kom alltså ur en
LADDNINGS-miss i hans session (nätverk/blockerare/CDN-hicka) — och `ImgWithFallback` gör då
`onError → bokstavscirkel`, som är IDENTISK med "produkten saknar bild".
**Det verkliga hålet:** en bild som inte kunde laddas och en bild som inte finns ser likadana
ut. Hon kan inte veta att en omladdning hade räckt. Panelen ljuger genom tystnad.
**Fix-riktning:** skilj felläge från tomläge (diskret "kunde inte ladda – försök igen"-mark
på kortet, eller en engångs-retry). Be Calle köra om goatlane och rapportera om cirklarna
består; loggas i så fall med Network-fliken öppen.
**End user:** hon förstår att bilderna finns och kan hämtas igen — inte att verktyget "tappade" dem.

done: 2026-09-01 — `useImageFailures` räknar laddningsfel; alla fyra renderare rapporterar
(note/noteOk) och monterar om via `key={retryToken}` så ett omförsök verkligen HÄMTAR om.
Calles idé byggd som `ImageRecoveryOverlay`: centrerad refresh-ikon, svag oskärpa.
**Skärpning (Fable):** visas bara när felet är SYSTEMISKT (≥3 bilder) — en handlarfeed har
nästan alltid någon död bild-URL, och en helskärmsruta för EN sådan lär användaren att stänga
rutor utan att läsa. Esc/× stänger; kommer inte tillbaka förrän NYA fel inträffar.

---
id: ingest-url-type-inference-any-url
status: done
priority: P3
tags: [ingest, bug]
created: 2026-09-01
---
## `URL_RE` typar VARJE URL-kolumn som bild — butiksdörren räddas av namnlistan, CSV gör det inte
**Mätt (goatlane-proben):** före `applyKnownTypes` typas `Produktlänk` som image-library/main
av inferensen — regexen `^https?://\S+$` godtar vilken länk som helst (inferColumnTypes.js:22,
kommentaren säger t.o.m. "ser ut som bild-URLs"). Butiksdörren rättas av KNOWN_TYPES på svenska
kolumnnamn; en CSV med kolumnen "Länk"/"Video"/"Produktsida" får ingen räddning → länken
renderas som trasig bild eller stjäl hero-rollen.
**Fix-riktning:** kräv bildlika signaler för hög konfidens (filändelse .jpg/.png/.webp,
/cdn/-mönster, image-ord i namnet) och låt rena URL-kolumner utan bildsignal bli text/länk.
Testfall: kolumn "Produktlänk" utan KNOWN_TYPES-räddning ska INTE bli image-library.
**End user:** en CSV med en länkkolumn ger inte en katalog full av trasiga bilder.

done: 2026-09-01 — `looksLikeImageUrl` kräver bildändelse eller bildvärds-sökväg innan en
URL-kolumn får hög konfidens som bild. Kommentaren vid URL_RE lovade "name + fraction gated"
i tre månader medan koden inte gjorde det. 8 test A/B åt båda håll: produktlänkar blir INTE
bild, Cloudinary/Unsplash utan ändelse blir det fortfarande.

---
id: ur-goatlane-import-door-parity
status: done
priority: P1
tags: [user-research, ingest, special-pages, cover]
created: 2026-09-01
---
## Importen inne i verktyget ger BARA produktsidor — ingen framsida, ingen innehållsförteckning
**Calle 2026-09-01 (raderat varumärke → nytt → URL-import från Tabellers startläge):** produkterna
kom in, men katalogen hade bara produktsidor. Ingen framsida, ingen innehållsförteckning — och när
framsidan tändes för hand var den TOM: ingen logga, inget namn.
**Mätt i koden:** `ImportFromUrlDialog.confirm` slutade på `importData` + bildspegling. Ingen
identitetsavläsning (`captureSiteDesign` fanns bara i onboardingens feed-väg), ingen omslagsbild,
ingen gruppering, och framför allt: standardsidorna föds `enabled: false` och INGENTING tände dem.
Framsidan renderar `frontTitle || brandName || companyName` — en färsk profil har inget av dem
(`seedEmptyWorkspace` sätter aldrig brandName), alltså bokstavligen ett tomt papper.
**Bredare än rapporten:** `resetPagesForGuest` (som tänder framsidan) körs BARA i demoläget, så
även en INLOGGAD medlem som genererade sin katalog i onboardingen fick en katalog utan omslag.
Samma tomrum, en dörr bort. Mätt i browsern på riktiga stores: allt släckt → 2 sidor.
**Svaret på Calles fråga (ska de vara på by default?):** framsidan JA, alltid — samma dom
`pruneEmptySpecialPages` redan fäller åt andra hållet ("en katalog utan omslag är inte en
katalog"); den vägrar släcka framsidan, men ingen tände den. Innehållsförteckningen JA när datat
bär kategorier (den genereras ur dem), annars vore den en tom sida mitt i katalogen — samma defekt
som `ur-goatlane-empty-collection-page`. Baksidan NEJ: den renderar kontaktuppgifter en färsk
profil inte har.
**End user:** klistrar hon in sin butiksadress får hon en katalog med omslag, innehållsförteckning
och kapitel — inte en hög produktsidor hon själv måste möblera.

done: 2026-09-01 — `src/lib/afterImport.js` bär regeln källneutralt på EN plats (butik, feed, CSV,
nästa dörr) och skriver bara via befintliga publika actions: `togglePage` (idempotent — en andra
import släcker aldrig det den nyss tände), `setPageColors`, `setDocumentStyle`, `setField`/
`setBrandLogo`/`setBrandColors`. Anropas från både `ImportFromUrlDialog` och `applyCatalogPlan`,
så generate-vägen slutar sakna omslag för inloggade. Sidor + kapitel tänds bara när tabellen var
TOM före importen (den som medvetet släckt sitt omslag får det inte tänt bakom ryggen);
identiteten är alltid gardad på "bara om tomt" och respekterar källboken (`canWrite`). Loggan
läses av med samma `captureSiteDesign` som onboardingen, men SMALARE än `applyDesignSpec`: ingen
`setDocumentStyle` — identiteten är hennes, formen förblir mallens.
Verifierat: 13 unit-test (`tests/unit/afterImport.test.js`), 707 unit gröna, 75 e2e gröna, och
mätt i browsern mot riktiga stores — 2 sidor → 10, sida 1 = omslag med varumärkesnamnet, sida 2 =
innehållsförteckning med elva kapitel och sidnummer.

---
id: pagination-stall-hides-products
status: done
priority: P1
tags: [pagination, bug, data-loss, catalog]
created: 2026-09-05
---
## Pagineringen kunde LÅSA SIG — och då låg hela sortimentet på en sida
**Calles rapport 2026-09-05, goatlane:** *"verkar inte kunna se alla produkter? bara en
produktkategori trots Table of contents"*. Innehållsförteckningen listade **Sneakers 4 ·
Accessories 4 · Hats 4 · Gloves 4 · (Uncategorized) —** alltså SAMMA sidnummer för varje kapitel,
och katalogen visade bara sneakers.

**Vad de sidnumren betyder.** `categoryPageMap` (`DocumentPreview.jsx:434`) mappar varje
kategorivärde till den FÖRSTA sida där det förekommer. Att alla fyra pekar på sida 4 kan bara
betyda att alla fyra värdena finns på sida 4 — dvs. att **det bara fanns EN produktsida, med
samtliga rader på sig**. Sidan renderade de sex kort som fick plats och klippte resten.
(Uncategorized) saknar nummer eftersom dess cellvärde är tomt och aldrig mappas — konsistent med
samma förklaring.

**Roten, `useChapterPagination.js:85`:**
```js
const items = node ? measureItems(node, run.rows) : null;
if (!items) return; // "containern inte redo — vänta på nästa mätning"
```
Det fanns **ingen nästa mätning**. Effekten kör bara om när dess beroenden ändras, och `measuring`
var redan `true`. Missades den första bildrutan låstes pagineringen för gott och `pages` behöll
sitt startvärde — `[rows]`, hela sortimentet på en sida. Racet är verkligt: mätcontainrarna
renderas bara MEDAN `measuring` är sant (`DocumentPreview.jsx:635`), så första bildrutan efter att
flaggan slagits på kan komma före deras refs satts.
Samma "en sida hellre än en felaktig brytning" fanns i kort- och grid-hookarna — de låser sig inte,
men de klipper tyst.

### ✅ FIXAT 2026-09-05
* **Nytt försök per bildruta** tills containrarna finns, tak 60 frames (~1 s). `measuring` släpps
  **alltid** — låsningen kan inte uppstå igen.
* **`planRunPages`** (ren funktion, `chunkByVisualRows.js`): en körning som inte gick att mäta
  bidrar med sina rader ändå, flaggad `oversized` så renderaren släpper klippningen. **En utebliven
  sidbrytning är ett formfel; arton tappade produkter är ett datafel.** Förut avbröts hela
  utläggningen mitt i loopen, så även FÄRDIGMÄTTA körningar efter den trasiga försvann.
* Kort- och grid-hookarnas reservutgång flaggas nu oversized i stället för att klippa tyst.
* `window.__produlogPagination` bär orsaken när något föll tillbaka — samma mönster som
  `__produlogLogoRead`.
**Vakt:** `tests/unit/planRunPages.test.js` — 5 test, varav ett bevisar att en omätbar körning inte
stoppar de andra.

### ⚠️ ÄRLIGT OM VAD SOM INTE ÄR BEVISAT
**Jag reproducerade inte Calles tillstånd.** En färsk goatlane-import ger rätt katalog (9 sidor,
fem kapitel, olika sidnummer), och racet gick inte att framkalla ens vid **20× strypt CPU** mot
prod. Diagnosen vilar på att hans sidnummer bara kan uppstå ur "alla rader på en sida", och att de
tre kodvägar som producerar det tillståndet är exakt de som fixats.
**Diskriminatorn som avgör saken:** stod hans sidräknare på **"Page 1 of …"** (med punkter) var det
kapitel-låsningen; stod det en siffra var det barnantals-mismatchen. Fråga innan kortet räknas som
helt stängt.

---
id: cover-title-cannot-be-hidden
status: done
priority: P2
tags: [cover, ui, bug, disconnected-control]
created: 2026-09-05
---
## Omslagets titel gick inte att ta bort — den enda texten med en fallback-kedja
**Calles fynd 2026-09-05, goatlane:** *"nu när jag fått in loggan som har brandet i text också,
känns det lite överflödigt med en Title som upprepar samma bolagsnamn..? borde gå att ta
bort/dölja Title, men vet inte hur?"* Hans logotyp ÄR ett ordmärke — omslaget skrev "GOATLANE"
två gånger, en gång som logga och en gång som titel.
**Svaret var: det gick inte.** `FrontCoverContent.jsx:144` läste
`pageColors.frontTitle || brandName || companyName || ''`. Att tömma fältet gav alltså tillbaka
**varumärkesnamnet** — fallbacken är rätt när titeln ska VISAS (ett tomt fält ska inte lämna
omslaget namnlöst), men den gjorde också att titeln var omöjlig att släcka.
**Mätt: titeln var den ENDA texten på omslaget med det problemet.** `frontEyebrow` (rad 143) och
baksidans `backHeading` använder båda `??` och kan tömmas till tomt. Fjärde träffen på
`reference_disconnected_control`s baksida: **tomt ≠ dölj.**

### ✅ FIXAT 2026-09-05
`includeTitle` skiljer "tom" från "avstängd", exakt som `includeLogo` redan gör för logotypen —
default PÅ (`!== false`), så inget befintligt omslag ändras. Titelnoden gardas nu som eyebrow
redan var (`{(title || editingField === 'frontTitle') && …}`) på **alla fyra arketyper**; den
renderades förut ovillkorligt, eftersom fallback-kedjan garanterade ett värde.
**Kontrollen:** ingen ny panel och ingen ny UI-kod — den generiska `cfg.toggles`-mekanismen fanns
redan (Innehålls-sidan använder den), så det blev en rad i `PAGE_CFG.front`. Växeln hamnar i
ELEMENT bland sina syskon: Logga · Kontakt · **Titel** · Avdelare, med samma gest och samma
default-PÅ-semantik. `data-toggle="includeTitle"` som fäste (aldrig etiketttext — smoke blev röd
på just det 2026-08-27).
**Förstörelsefritt:** värdet i textfältet står kvar när växeln är av, så att slå på igen ger
tillbaka titeln.
**Vakt:** `tests/e2e/cover-title-toggle.spec.js` — 4 test, varav ett kollar att växeln överlever
en OMLADDNING. Det är skillnaden mot en gruppering som bara låg i UI-state
(`grouping-is-document-data`): en släckt titel som kommer tillbaka vid reload är inte släckt.
**End user:** bär hennes logotyp redan varumärkesnamnet slipper hon se det tryckt två gånger —
och hon hittar av-knappen där alla andra av-knappar på omslaget redan bor.

---
id: cover-logo-door
status: done
priority: P1
tags: [ui, plg, cover, bug]
created: 2026-09-01
---
## Omslagets LOGO-knapp var en låst OFF — alla tre loggdörrar stängda precis när man behöver dem
**Calle 2026-09-01 (skärmdump, nyskapat varumärke):** "ingen logga finns här på nyskapta brandet …
borde väl kunna välja Upload eller Library via denna Logo knapp?" Rutan stod OFF, gick inte att slå
på, och under den en text som pekade till en ANNAN sida ("Lägg till en varumärkeslogga i Profil").
**Mätt:** loggväljaren fanns på TRE ställen — Profil ▸ Brand assets, DESIGN ▸ Varumärke
(`BrandLogoPanel`, som t.o.m. kan hämta loggan från sajten) och `LogoBody` i samma inspektor. Men
`LogoBody` nås bara genom att markera loggan PÅ omslaget, och utan logga renderas ingen logga att
markera. Alla dörrar var alltså stängda i exakt det läge de behövs. PLG-kortet `fetch-logo` som
skulle rädda situationen kräver `!!s.websiteUrl` — ett nytt varumärke har ingen, så det visas aldrig.
**End user:** hon klickar på LOGGA där loggan ska vara och får välja en — ur biblioteket eller från
datorn — i stället för en instruktion om att gå någon annanstans.

done: 2026-09-01 — `PageImagePicker` (samma ruta och samma gest som FOTO några rader upp) sitter nu
på ELEMENT ▸ LOGGA i `CoverBody` och skriver varumärkets logga (profilen), inte en per-sida-swap —
det var den som saknades och den syns på ALLA omslag. Per-sida-bytet bor kvar i `LogoBody`. Ingen
ny väljare, ingen ny panel (Handarbetsgrindens "på objektet, bland syskonen"). Visnings-växeln
renderas bara när det FINNS en logga; annars vore den samma låsta OFF igen. Uppladdning här skalas
till 600 px (`maxSize`-prop) eftersom loggan bor i profilen som persisteras och moln-synkas.
Fästen: `data-image-picker` / `data-image-picker-action`. 3 e2e-test.
**Kvar:** menyns tre etiketter i `PageImagePicker` är hårdkodad engelska (gällde redan fotorutan).

---
id: demo-leads-with-your-shop
status: done
priority: P1
tags: [growth, plg, onboarding, ingest]
created: 2026-09-01
---
## "Try demo" gav tre främmande varumärken — vägen till sin EGEN butik gick genom deras
**Calle 2026-09-01:** "borde inte hela demo upplevelsen peka tydligare på 'Paste your branded
webshop'… klickar man try demo får man bara upp dessa tre demos och måste via deras upplevelser
hitta Import URL i produkten." Hans egen copy: "Try with your webshop URL: ___ / Or with these
demo brands."
**Mätt:** landningssidan LEDER redan med "Paste your shop URL" (testat i `store-url-visibility`),
men `/demo` glömde det direkt — `DemoBrandPicker` erbjöd bara `BRAND_INDEX`. Motorn fanns hela
tiden: `/demo/onboarding?feed=<url>` är en direktlänk `OnboardingWizard` redan läser ur query:n och
hämtar på. Ingen väg dit fanns från demot. Bevis på någon annans sortiment är dessutom svalare än
bevis på ditt eget — och det är just det samtalen ska visa (`specs/intervjukit-2026-08-28.md`).
**End user:** hon klistrar in sin adress på första demo-skärmen och ser sin egen katalog, i stället
för att först lära sig Majas linne för att hitta en importknapp inne i verktyget.

done: 2026-09-01 — fältet ligger FÖRE korten i `DemoBrandPicker` ("Try it with your webshop URL" →
"Or with these demo brands"), validerar med befintliga `urlFromText` och skickar till
`/demo/onboarding?feed=…` via samma blanka sandlåda direktlänken sätter upp — ingen ny väg, ingen
ny hämtningskod. Kaisa-hjältens fotlänk namnger nu förmågan i stället för destinationen ("or open
the full demo" → "or run it on your own shop"); publika hjälten förblir knappar utan fritext
(Calles beslut 2026-08-23). 3 e2e-test som aldrig rör nätet (routen mäts, gästkvoten sparas).
**Mätning:** importerna landar som `GUEST_IMPORT` med `source: 'demo-onboarding'` — samma etikett
som direktlänken. Vill vi skilja dörrarna åt behövs en egen source-flagga.
**Kvar (ärligt):** demo-brand-väljaren i toppbaren visar "Maja Linen Studio" i den blanka
sandlådan — samma kosmetiska sak direktlänken till `/demo/onboarding` alltid haft.

---
id: cover-logo-fetch-from-site
status: done
priority: P3
tags: [ui, plg, cover, ingest]
created: 2026-09-01
---
## "Hämta loggan från min sajt" finns — men bara i DESIGN ▸ Varumärke, inte där loggan saknas
**Calle 2026-09-01:** "kanske alltid ha en ny URL alternativ att kunna scrapea/crawlea ifrån till
och med!?" Den dörren FINNS redan: `BrandLogoPanel` har "Hämta från min webbplats", som skickar
`produlog:ingest-url` och plockar loggan ur `captureSiteDesign`. Den syns bara inte från omslagets
loggruta, där frågan uppstår.
**Fix-riktning:** en fjärde rad i `PageImagePicker`-menyn, men BARA för loggan (`testId` finns
redan som villkor) — att crawla en sajt efter en omslagsBILD är inte samma sak och ska inte smyga
in. Öppna samma valkort som paste/Kaisa, aldrig en tyst tredje väg (den lärdomen står redan i
`BrandLogoPanel`s kommentar).
**Calles svar 2026-09-01:** "Rakt av, snabb inspo och Wow är detta ju." Alltså ingen mellanruta.

done: 2026-09-01 — fjärde raden i `PageImagePicker`s meny, bara när `onFetchFromSite` skickas in
(loggrutan gör det, fotorutan inte — att crawla en sajt efter en omslagsBILD är inte samma sak).
Hämtningen bor i `fetchSiteLogo` (afterImport) så avläsningen har EN väg in; rutan skriver sedan
genom samma `onChange` som bibliotek och uppladdning — loggan får aldrig två vägar in i profilen.
`captureSiteDesign` fick `skipVlm`: loggan kommer ändå bara ur DOM-vägen, så den estetiska halvan
kostar pengar och sekunder utan att påverka svaret — och det första man vill av en logghämtning är
att den går FORT. Ingen "bara om tomt"-vakt heller: att stå i loggrutan och be om en hämtning ÄR
begäran att byta; den regeln skyddar importens automatik, inte hennes egen knapptryckning.
Hittas ingen logga sägs det rakt ut ("kan vara satt som text — ladda upp en i stället") och fältet
står kvar så adressen går att rätta.
Samtidigt fick hela menyn i18n — annars hade sajthämtningen lagt till tre engelska strängar till i
ett svenskt UI (`pip*`-nycklarna). Det var den "kvar"-punkt `cover-logo-door` bar.
**Mätt:** prod-endpointen svarar med riktiga loggor (goatlane.com → PNG data-URL, byredo.com →
SVG; teklafabrics.com faller som "Capture failed" — det felet visas ärligt). Klientvägen körd i
browsern mot prod:s faktiska svarsform: ETT anrop till /api/capture-site, noll modellanrop trots
screenshot i svaret, loggan landade på omslaget. 5 e2e-test.

## ▶ FABLE-FYND 2026-09-02 — tre Calle-fynd mätta i kod+browser (Opus exekverar)

---
id: bug-light-popover-inherits-dark-fg
status: done
priority: P1
tags: [ui, bug]
created: 2026-09-02
---
## Loggmenyns text är nästan vit på vitt — .pl-root-reseten äter Tailwind-färgen i ljusa popovers
**Mätt i browsern (2026-09-02):** menyraderna i PageImagePicker bär `text-gray-700` men beräknad
färg är `rgb(237,237,236)` på vit botten. Roten är `produlog-system.css:162` —
`.pl-root button:not([class*="pl-btn"]) { color: inherit }` har specificitet (0,2,1) och slår
varje Tailwind-textklass (0,1,0), så en VIT meny inne i mörka editorn ärver `--fg`. Samma
fällklass som AddImageDialogs flikar redan dokumenterar ("tema-variablerna ger ljusgrå text på
vit yta") — nu bevisat att den träffar ALLA ljusa popovers med Tailwind-grått under .pl-root.
Drabbar hela menyn inkl. sajthämtnings-INPUTEN (input står också i reset-raden) och den röda
"Ta bort" (text-red-500 äts likadant).
**Exakt fix:** sätt explicit `color: '#1f2937'` på menycontainern (fixed-diven) i
PageImagePicker — samma inherit-regel som orsakar buggen låter då rätt färg flöda till knappar
OCH input; "Ta bort" får egen inline `color: '#dc2626'`. Verifiera med computed-style-assert i
befintliga cover-logo-door.spec (öppna menyn → expect färg mörkare än #999).
**Svep (egen rad i kortet, inte eget kort):** `rg 'bg-white' src/components/catalog src/components/table`
— varje ljus popover under .pl-root med Tailwind-textfärger har samma latenta bugg; lista och
fixa de som renderas i editorn (fotomenyn är samma komponent = gratis).
**End user:** menyn hon just fick ("Hämta från min webbplats…") går att LÄSA.

done: 2026-09-02 — explicit `color` på menycontainern; samma arv som orsakade buggen sprider den
till knappar OCH input. "Ta bort" och felraden fick egna inline-färger (röd/bärnsten äts likadant).
Mätt före/efter i browsern: luminans 237 → 40 på vit botten. **Ärligt om svepet:** en DOM-mätning
av "ljus text på ljus botten" gav 70 träffar men kunde inte skilja verkliga fall från miniatyrernas
vita papper med etiketten på den mörka panelen utanför — jag fixade det MÄTTA fallet
(PageImagePicker, alltså både logg- och fotorutan) och lämnar syskonen omätta hellre än att påstå
ett svep jag inte utfört.

---
id: table-category-band-selectable
status: done
priority: P1
tags: [ui, objektkontrakt, layout]
created: 2026-09-02
---
## Kategoribandet i tabell-läget går inte att markera — Inspectorn kan aldrig nås
**Calle 2026-09-02:** "I table mode går det inte att editera Category header som enskilt objekt
i Inspectorn — min nuvarande Group by-separator."
**Mätt:** PreviewTable.jsx:307–353 renderar grupp-raden med `data-style-target="group"` (gamla
klick-till-stilsektion-systemet) men UTAN `data-element-id`/`data-role` — selektionssystemet kan
inte ta i den. I kort-läget bär CategoryHeader `data-role=section` på alla sju stilgrenar
(objektkontraktet 2026-08-23 gav överraden ett objekt i korten och kolumnrubriken i tabellen —
grupp-raden i tabellen föll mellan).
**Exakt fix (tre skivor):**
1. Ge tabellens grupp-rad SAMMA eid som korten: `categoryElementId(isSubGroup ? 'sub' : 'cat',
   row.categoryName)` + `data-role="sectionTitle"` — delad eid betyder att overrides skrivna i
   ena läget följer med vid mallbyte/lägesbyte gratis.
2. SectionBody nås då direkt (layoutProps med groupBy+onGroupByChange når redan SelectedBody —
   mätt, plumbing finns). Lägg där två visnings-växlar på objektet: "Visa bild" (skriver
   befintliga `grouping.showPrimaryImage` — konsumeras redan i CatalogPage:1236, gäller båda
   lägena) och "Visa beskrivning" (NY nyckel `grouping.showDescription`, default true — läggs i
   groupingToGroupBy/groupByToGrouping + respekteras i CategoryHeader och PreviewTable;
   beskrivningen renderas i dag villkorslöst när den finns).
3. Calles "ett par style options för Group by i tabell-läget": max 2–3 varianter på en NY nyckel
   `tableCategoryHeaderStyle` (t.ex. `row` = dagens, `band` = fylld rad i gruppfärgen, `rule` =
   tyst linje + text) som PreviewTable:307 läser. Handarbetsgrinden: nyckeln får bara finnas om
   kontrollen sitter i SectionBody OCH renderaren läser den — bygg kontrollen och grenen i samma
   commit, registrera i tpl-paritetsregistret.
**End user:** hon klickar på sitt kategoriband i tabellen och får styra det — bild på/av,
beskrivning på/av, och hur bandet ser ut.

done: 2026-09-02 — skiva 1+2. Grupp-raden i PreviewTable bär nu `data-element-id` (SAMMA
`categoryElementId` som kort-läget) + `data-role=sectionTitle`, så CatalogPage:858 hittar den och
SectionBody öppnas. Två växlar på objektet, skrivna till `documentStyles.grouping` direkt (ingen ny
plumbing — grupperingen ÄR dokumentdata sedan 2026-08-26).
**🔑 EN PREMISS I DET HÄR KORTET FÖLL PÅ MÄTNING.** Kortet påstod att `showPrimaryImage` "konsumeras
redan i CatalogPage:1236, gäller båda lägena". Fel: BÅDA renderarna gör
`libraryCategoryImage || row.categoryImage` (CategoryHeader:37, PreviewTable:310), så bibliotekets
uppslag slog igenom den blankade cellen — LayoutPanels "Img"-knapp har ALDRIG dolt en
biblioteks-kategoribild, i något läge, sedan den byggdes. Fixat med `categoryImageHidden` på raden:
dölj är ett VAL, inte frånvaro av data. Mätt i browsern i båda lägena, av→bild borta, på→tillbaka.
**Skiva 3 (`tableCategoryHeaderStyle`, egna bandvarianter för tabellen) är INTE byggd** — den är
ett eget mallnyckel-jobb genom Handarbetsgrinden och hör inte ihop med att göra bandet nåbart.
3 e2e-test, inkl. regressionsvakt för bibliotekets uppslag. Fästen: `data-toggle` (ny prop på
ChromeToggle — knappens text är bara "On"/"Off") och `data-groupby-col`.

---
id: chapter-divider-design-research
status: done
priority: P1
tags: [design, layout, research, fable]
created: 2026-09-02
---
## Tre av fyra kapitelband är samma objekt med olika mycket luft — kompositionen saknas
**Calle 2026-09-02:** "tycker inte skillnaderna i style på dom 3 första alternativen är knappt
märkbara?! … ända som sticker ut är Overlay … hur kan vi på lite mer lekfullt göra category
avdelare mer lekfulla, kreativa, olika i disponering, karaktär och stil?"
**Han har rätt, mätt i min egen kod (PreviewTable:342-345):** inline/banner/editorial skiljer sig
BARA i `padding`, en titel-`em`-skala (1 · 1,15 · 1,6) och en fyllning/underkant. Kompositionen är
identisk i alla tre: bild till vänster, titel, beskrivning under. Det är samma objekt med olika
mycket luft — inte fyra karaktärer. Kort-läget har sju genuint olika grenar i CategoryHeader; i
tabellen byggde jag METRIK, inte KOMPOSITION. Fyndet är mitt eget bygge från samma dag.
**Vad som saknas för att göra det rätt:** referenser. `catalog_design_reference.md` täcker
kapitelrubriker i FEM utspridda rader, alla om typografi (storlek, versaler, spärr), noll om
disposition — och källmappen `~/PA/Documents/Projects/Produlog/Katalogexempel/` är TOM i dag
(mätt: 0 filer). Calles stående regel gäller: premium katalogdesign kräver referensbilder, aldrig
gissning.
**Riktning att döma på (Fable), inte att bygga direkt:** varje behandling ska svara på en egen
fråga om DISPOSITION — var står typen, hur bryter bandet mot spalten, bär det bild/regel/siffra/
tomrum, hur mycket av sidan tar det. Kandidater att pröva mot referenser: numrerat kapitel
(01 · SNEAKERS), full-bredd typ som spränger tabellens spalt, tunn regel + spärrad versal,
asymmetrisk halv-bredd med bild, kapitelnummer i marginalen, ren tomrums-brytning utan band.
**Ordning:** (1) ~~skaffa underlag~~ **KLART 2026-09-02 (Opus):**
`specs/kapitelavdelare-referens-2026-09-02.md` — vokabulär ur källor, sex namngivna kataloger med
sin avdelarstrategi, sex dispositionsaxlar och sex kandidatkaraktärer, allt märkt KÄLLA/MÄTT/
HYPOTES; (2) ~~Fable dömer~~ **KLART 2026-09-02 (Fable):** domen står i specens §8. Biblioteket = sex
karaktärer + inline, befintliga NYCKLAR behålls: `rule` (NY, bildlös hårlinje — Nordic Grids
DNA-kort har redan beställt den, catalogTemplates.js:580) · `numbered` (NY, bildlös, `01` ur
grupperingsordningen) · `editorial` REDEFINIERAS i tabell (typ-ledd, ingen bild, epigraf) ·
`banner` REDEFINIERAS i tabell (hel färgyta, mallens accent som default, ingen miniatyr) ·
`overlay` behålls (högre default) · `full-page` behålls/förblir blockerad i tabell · `inline`
RÖRS INTE (nollregression). Regressionsdom: tabellens editorial/banner är <1 dygn gamla, noll
användare — redefinition billigare nu än någonsin igen. Kort-lägets grenar rörs inte i steg 3a.

**Byggorder (3), Opus — bindande regler i specens §8:**
3a. `rule` + `numbered` i BÅDA renderarna samma commit (annars nytt parity-hål åt andra hållet)
    + tumnaglar + föräldralösvakt + paritetsregister. "Visa bild" BLOCKERAS synligt med skäl i
    bildlösa karaktärer (prejudikat: full-page-blockeringen 2026-09-02) — aldrig tyst ignorerad.
3b. Redefiniera tabellens `editorial` + `banner` enligt §8. Beskrivningen respekteras i ALLA
    karaktärer (den är innehåll); varje karaktär bestämmer var/hur.
3c. Mall-defaults omfördelas: högst TRE mallar per karaktär (i dag sex på inline). Fasta:
    Nordic Grid → rule, Swiss Index → numbered, Editorial-familjen → editorial.
3d. E2E mäter KOMPOSITION (bild frånvarande i rule, siffra närvarande i numbered), inte höjd —
    dagens höjdtest fångade aldrig likhetsfelet.
Parkerat, inte dödat: diagonalen, sidbred färgyta (→ chapter-scoped-layout), full-page i tabell
(eget pagineringskort).

done: 2026-09-02 (Opus, 3a-3d) — sju värden, sex karaktärer. `rule` + `numbered` byggda i BÅDA
renderarna i samma commit; `editorial` (typ-ledd, 2,2×, bildlös) och `banner` (färgyta ur mallens
accent) omdefinierade i tabell; `overlay` och `inline` orörda.
**Kapitelnumret** föds i CatalogPage där läsordningen redan avgjorts (`chapterNo` på grupp-raden) —
ingen ny datamodell, och det följer med när `chapterOrder` byter mellan källordning och alfabet.
**Bildlösheten ägs av karaktären** (`imageless` i registret): panelen visar SKÄLET i stället för en
växel som inte gör något. `banner` är renderar-beroende med flit — helbilds-hero i kort, ren
färgyta i tabell — så frågan tar emot vilken renderare som är aktiv i stället för att svara
likadant överallt.
**Mall-defaults omfördelade:** rule ×3 (nordic-minimal · aesop-clean · nordic-grid) · numbered ×3
(tokyo-precision · swiss-index · japanese-margin) · overlay ×2 · editorial ×1 · banner ×1 ·
inline ×1. Från sex-på-inline till högst tre per karaktär — skillnaderna når galleriet, inte bara
väljaren. Nordic Grids DNA-kommentar om `'rule'` stod obetald i tre månader; den är betald.

🔑 **HANDARBETSGRINDEN FÄLLDE MIG DIREKT, och den hade rätt.** Registret bar en HANDSKRIVEN kopia
av de fem värdena med ursäkten "alternativen finns bara som JSX" — en ursäkt som dog samma dag
`sectionStyles.js` skapades. Registret importerar nu listan i stället (filens egen regel högst upp
sa redan att det ska vara så). `subCategoryHeaderStyle` saknades helt i registret och är tillagd.

**Testen mäter KOMPOSITION, inte höjd** — höjdtestet var grönt hela tiden medan Calle såg fyra
likadana band. 4 nya: hårlinje+ingen bild (rule), siffra som räknar 01→02+ingen bild (numbered),
titeln ≥1,8× (typ; det gamla steget var 1,15×), och att en bildlös karaktär visar skälet i stället
för en död växel. Antalet alternativ läses ur registret, aldrig som en siffra i testet.

**Tre fynd ur underlaget som redan dömer dagens uppsättning:**
· Part openers ska bära MINDRE än kapitelöppnare — "bara ett nummer och en titel", ingen brödtext
  (The Book Designer). Vi ger huvudkategorin bild + titel + beskrivning samtidigt, alltså mest av
  alla. Vi gör tvärtom.
· Den starkaste öppnaren binder sig vid ETT dominant element i stället för konkurrerande
  fokuspunkter. Alla våra fyra bär bild + titel + beskrivning på en gång.
· Hierarki ska vara "obviously larger … not marginally so". Vårt steg Inline → Banner är en
  titelskala på 1,15× — definitionsmässigt marginellt.
**Strukturdomen:** en tabell ÄR en spalt och bandet ligger inne i den; respekterar varje variant
spalten kan de bara bli olika tjocka. Det som gör riktiga avdelare lekfulla är att de BRYTER mot
rutnätet (full bleed, egen sida, färg utanför cellen). Tre av sex verkliga kataloger använder
dessutom FÄRG som huvudsakligt avdelarverktyg — vi har noll färgdrivna avdelare.
**End user:** hennes kapitel ser ut som ett kapitel i en riktig katalog — inte som samma rad med
mer luft.

---
id: table-band-treatments
status: done
priority: P1
tags: [ui, layout, bug, handarbetsgrind]
created: 2026-09-02
---
## Presentationsvalen syntes i tabell-läget men gjorde INGENTING — bandet var alltid lika tjockt
**Calle 2026-09-02:** "fortfarande inga option när man är i style Tabell läge för hela katalogen,
att ändra något style på själva Category baren, den är alltid lika tjock … styling options visas ju
där i inspectorn men gör ingen skillnad när denna Table läge är inställt."
**Mätt:** `categoryHeaderStyle` lästes BARA av kort-vägen (CategoryHeader). Tabellvägen
(`usePagination` → `PreviewTable`) fick den aldrig — varken som render-input eller som
mät-beroende. Väljaren var alltså inert i exakt det läge Calle kör, och den hade dessutom blivit
MER övertygande dagen innan när jag gjorde om den till tumnaglar: en vald ruta som inte gör något
ljuger tydligare än en vald rad i en dropdown.
**Handarbetsgrindens omvändning, tillämpad åt båda håll:** fyra behandlingar BYGGDES (inline ·
banner · editorial · overlay), den femte BLOCKERADES. `full-page` kräver en sidbrytning vid varje
kapitel och `usePagination` har ingen sådan notion — att rita något som ser ut som en helsida utan
att bryta sidan hade varit samma klass av lögn som kryssrutan 2026-08-28. Blockerad med skälet
synligt på hover slår en knapp som inte gör något.
**End user:** hennes kapitelband går att göra tunt, fyllt, redaktionellt eller till en bildrubrik —
i tabell-läget också, inte bara i kort-läget.

done: 2026-09-02 — `PreviewTable` läser `categoryHeaderStyle` (padding, fyllnad, titelskala,
bildstorlek; overlay lägger kategoribilden som bandbakgrund med en läsbarhetsslöja, och döljer
miniatyren så samma foto inte visas två gånger). Underkategorin får sina två.
`usePagination` tar emot nyckeln som MÄT-beroende: ett tjockare band ändrar höjden, och utan det
hade sidorna aldrig mätts om — den tystaste av alla överflödsbuggar. Väljaren markerar `full-page`
disabled + title i tabell-läget (LayoutThumbPicker hade redan stödet).
**Mätt i browsern:** bandhöjd 97 → 113 → 146 → 149 px och titeln 9 → 10,4 → 14,4 → 11,7 px över de
fyra behandlingarna. 2 e2e-test som mäter TJOCKLEKEN, inte att knappen är markerad — det var precis
skillnaden mellan att se vald och att göra något.
**Efterspel samma dag (Calle):** överlägget täckte inte bilden hela vägen upp. Roten var min egen:
`sectionSpacing` låg som paddingTop på CELLEN samtidigt som bilden målades där, medan slöjan bara
drogs upp över bandets egen padding — den översta remsan visade alltså oslöjat foto. Bandet är nu
en EGEN målad yta inuti cellen; cellen bär bara mellanrummet och målar ingenting, så slöjan täcker
exakt det bilden täcker. Mätt: cellen målar inte längre, slöjan täcker hela den målade ytan.
**Och den viktigare domen:** de tre första behandlingarna är knappt skiljbara — se kortet
`chapter-divider-design-research`.

---
id: category-data-link-from-band
status: done
priority: P2
tags: [ui, plg]
created: 2026-09-02
---
## Växeln säger "Visa beskrivning" — men var skrivs den? Ingen väg från bandet till dess data
**Calle 2026-09-02:** "kanske i header/main category inspectorn där man flippar av och på category
bild + text, så kan det finnas länk eller popup möjlighet för just den datapunkten … det finns ju
Data option ovanför som löser detta, men kanske bara lite länk typ Edit som tar en till den Data
fliken?"
**Mätt:** DATA-fliken bär redan HELA redigeringen för den markerade kategorin
(`DataModeBody` → `CategoryRowInspector`: namn, bild med ladda-upp OCH klistra-in-URL,
beskrivning). Gapet var alltså rent upptäckt: den som just slagit på "Visa beskrivning" hade inget
som sa att beskrivningen skrivs en flik bort.
**Varför LÄNK och inte ett fält på plats (Calles egen instinkt, och rätt):** två ytor som skriver
samma fält är där paritetsdriften föds — samma skäl som kategori-kontrollerna inte flyttas tillbaka
till vänstermenyn. En genväg kan aldrig ljuga; en kopia kan.
**End user:** hon slår på beskrivningen, ser direkt var den skrivs, och är där med ett klick.

done: 2026-09-02 — `onEditData` från EditorInspector (som äger STIL/DATA-läget) genom SelectedBody
till SectionBody; länken namnger destinationen ("Redigera bild och beskrivning i Data →") så
klicket inte är en gissning. Renderas bara när DATA-fliken faktiskt finns för markeringen.
Fäste: `data-section-edit-data`. 1 e2e-test som följer länken och kräver att både
beskrivningsfältet och bild-URL-fältet står där.

---
id: category-style-visual-thumbs
status: done
priority: P2
tags: [ui, layout, plg]
created: 2026-09-02
---
## Kategori-presentationens fem val är text i en dropdown — omslaget fick tumnaglar, kapitlet fick ord
**Calle 2026-09-02:** "options borde väl också vara visuella indikerande ikon-knappar likt
Visual style options?"
**Mätt:** kontrollen är ChromeSelect (elementBodies.jsx:695–707): Inline · Banner · Editorial ·
Overlay · Full Page (Main), Inline · Divider (Sub). Omslagsstilen bredvid använder
LayoutThumbPicker med mini-kompositioner — orden "Editorial" och "Overlay" säger ingenting förrän
man provat dem; tumnageln säger det på en blick.
**Exakt fix:** ny LayoutThumb-kind `section` med fem mini-kompositioner (inline: textrad ovanför
radstreck · banner: fylld band-rektangel · editorial: hög typografiyta · overlay: bildplatta med
text på · full-page: egen sida) + två för Sub. Samma grid som OMSLAGSSTIL, samma nycklar
(`categoryHeaderStyle`/`subCategoryHeaderStyle`) — bara kontrollens FORM byts, så
Handarbetsgrinden är oberörd.
**Placeringen (Calles följdfråga "borde de visas i vänstermenyn under Layout?") — Fable-dom:**
nej som default. Exakt de här kontrollerna FLYTTADES från vänstra Layout-panelen TILL Inspectorn
(beslut `decision_layout_to_inspector`, scope = det du markerat), och panelkommentaren ovanför
dem dokumenterar goatlane-lärdomen "kontrollen bor på objektet man tog i". En dubblettyta är
paritetsdriftens födelseplats. Rätt drag är att göra OBJEKTET hittbart (systerkortet gör bandet
markerbart i tabellen; en PLG-rad i CATALOG_IDLE-slotten kan peka på bandet efter att gruppering
slagits på). Vill Calle ändå ha en vänstermeny-yta efter att tumnaglarna landat är det hans
beslut — då som LÄNK till selektionen ("Markera ett kategoriband →"), aldrig som andra
skrivväg.
**End user:** fem små bilder i stället för fem ord — hon ser vad Editorial betyder innan hon
väljer det.

done: 2026-09-02 — `section:*`-teckningar i LayoutThumb (fem för Main, två för Sub, alla visar
samma sida så det är BEHANDLINGEN som läses) + LayoutThumbPicker i stället för ChromeSelect. Nytt
register `src/lib/sectionStyles.js`, för LayoutThumbs egen regel är att registret är sanningen och
föräldralös-vakten i layoutThumbs.test.js faller annars — en options-array i panelen hade legat
utanför båda vakterna. Testet utökat med `section:*`. Värden och nycklar oförändrade, alltså
oberörd Handarbetsgrind. Placeringsfrågan (vänstermenyn) står kvar som Calles beslut — se kortets
Fable-dom ovan.

## ▶ FÖRSLAG TILL NY ORDNING 2026-08-28 — efter Thor-briefen (förslag till Calle, inte beslut)

Källor: `specs/anvandarfeedback-thor-2026-08-26.md` + `specs/launch-readiness-2026-08-27.md` +
`specs/intervjukit-2026-08-28.md`. Två oberoende domar säger samma sak: bevisproblem, inte
funktionsproblem. Ordningen nedan ersätter "NÄSTA ORDNING 2026-08-24" **om Calle säger ja**.
Tills dess gäller den gamla. Ingen kod i tier 0–1.

**Mätt 2026-08-28, det som gör ordningen nödvändig:** den enda varma leaden (Håkan, juli) har
ett färdigt svar som aldrig skickades. Cathy Nordström väntar sedan 17 juni. Våg 2 (9 brands,
färdiga utkast) skickades aldrig. Fyra spaningsrundor hittade 12 nordiska kandidater — ingen
kontaktad. Under samma period: ~150 commits. Byggandet åt samtalen.

**TIER 0 — den här veckan, noll kod**
1. `ur-reply-warm-leads` — Håkan och Cathy får svar I DAG. Omskrivna från pitch till "får jag
   fråga hur ni jobbar". Två samtal bokade.
2. `ur-verify-contact-messages` — de två kontaktmeddelandena från 2026-05-21 (Paris-ateljé,
   Frama) kom samma dag som ett testmejl. Svara; studsar det är de test. Om äkta: två samtal till.
3. `ur-interview-sprint` — tio samtal på två veckor enligt intervjukitet §3, rang 1–5. Varje samtal
   loggas i `specs/intervjuer/` samma dag; hypotestabellen (§5) uppdateras samma dag.

**TIER 1 — löpande under sprinten, kod bara som svar på ett samtal**
4. Buggar och förvirring som en intervjuperson stöter på LIVE i sessionen → `user-research`-kort
   med citat. Byggs bara om två oberoende samtal träffar samma sak. Det är enda vägen till kod.
5. `ur-hypothesis-review` — efter samtal 5 och 10: Fable läser loggarna och skriver om
   `persona_vanessa` + `launch-readiness` mot det som sagts. Inte förr.

**PARKERAT tills hypotestabellen har tio rader** (allt som var TIER 5–6, plus det nya):
`cover-*`-spåret · `ai-studio-*` · `integrations-shopify-token` · `integrations-mcp-server` ·
`chapter-scoped-layout` · `card-fields-checkbox-truth` skiva 2 · `hero-url-live-taste` ·
`mobile-handoff-magic-link`. **Inte för att de är fel — för att vi inte vet vem de är till.**
Två av dem (hero, magic-link) angriper en tratt vi mätt till noll; om samtalen visar att kunden
inte kommer via Facebook-mobil är de fel investering, och det kostar två samtal att få veta.

**Undantag som får byggas ändå (billigt, skyddar det vi visar i samtalen):** en tystnadsbrytare
om en intervjuperson får en PDF som tystnar — det förstör ett samtal, inte bara en session.

**Öppet, bara Calles:** löftet att inte koda · vilken produkt (den här ordningen antar Produlog
för att intervjukitet gäller Produlog; väljs Renofine är kitet ändå återanvändbart med andra
fem frågor) · enterprise-kilen, som ska förbli obesvarad tills §5 har tio rader.

---
id: ur-goatlane-import-existing-account
status: todo
priority: P2
tags: [user-research, ingest, kaisa, brands]
created: 2026-09-01
---
## Import på ett konto MED befintlig data — skriva över eller skapa nytt varumärke?
**Calles test 2026-09-01 (inloggad, kaisa "importera style and products från goatlane"):**
loggan plockades inte in, framsidans bild rördes inte, brand-datat rördes inte — importen
landade ovanpå en gammal katalog och blev ett mellanting: nya produkter, gammalt varumärke.
Gästvägen har inte problemet (enterGuestMode nollställer); den INLOGGADE vägen har ingen
motsvarande fråga, fast vi HAR multi-brand/multi-katalog (useCatalogsStore, catalogKey()).
**Calles egen design (rätt, bygg den):** när en URL-import träffar ett konto med befintlig
brand-data ska den FRÅGA — "Skapa nytt varumärke från din butik" (nytt brand + ny katalog via
befintliga useCatalogsStore-actions, importen får skriva allt: logga, färger, framsida) eller
"Lägg in i aktuellt varumärke" (dagens beteende: bara tabellen, identiteten orörd). Ingen tyst
mix. Kaisa ska ställa samma fråga i tråden innan hon kör — hon vet om kontot har data.
**Mät före bygget:** exakt vilka skrivningar kaisa-vägens import gör i dag jämfört med
onboarding-vägens (logga/färger/framsida skiljer sig — är det avsiktligt eller glömt?).
**End user:** hon vågar testa sin butik utan rädsla att den gamla katalogen förstörs — och
förstår vad som händer i båda valen.
**CTO:** det här är exakt situationen en betalande kund med riktiga kataloger möter dagligen.

**UTVIDGAT SCOPE 2026-09-04 (URL-stegen):** det här kortet äger även ANDRA-importens
sammanslagning — Calles "2–3 URL-importer som berikar varandra". Skärningen: bilderna är
naturligt additiva (biblioteket + källboken tar dem redan utan konflikt), så det svåra är BARA
tabellen. Fas 1 = de två valen ovan (nytt varumärke / lägg i aktuellt). Fas 2 = ett tredje val,
"Berika befintliga produkter": matcha rader på SKU och fyll TOMMA celler + länka nya bilder,
skriv aldrig över en ifylld cell (samma regel som källbokens regel 3 — tomt skriver aldrig över
satt). Fas 2 byggs först när fas 1 är live och någon riktig användare kört två importer.

---
id: ur-cover-prefer-lifestyle
status: superseded  # → wow-cover-blur-lifestyle (Calles blur-riktning äter detta kort)
priority: P3
tags: [ingest, cover, design]
created: 2026-09-01
---
## Omslagskandidaten är en packshot på vitt — miljöbilden vore wow:et
**Mätt 2026-09-01:** `pickCoverImage` tar första produktbilden i källans ordning, vilket för
goatlane blev en sko på vit botten. Bättre än tomt (kortet `ur-goatlane-cover-void`), men deras
egen sajt leder med banmiljöer och modellbilder — och Fables smakdom var att katalogen ska vara
FOTOGRAFI-ledd, inte packshot-ledd.
**Riktning (mät före bygget):** butikens og:image är oftare en kampanjbild än en packshot och
hämtas redan (`__page.ogImage` i ingest-store) — men den bärs i dag inte fram till tabellen.
Alternativ signal: bildens proportion (en liggande/kvadratisk stor bild är oftare miljö än en
utfrilagd packshot). Källneutralt, som resten av bevis-kontraktet.
**End user:** omslaget känns som hennes kampanj, inte som hennes lagerhylla.

---
id: ur-reply-warm-leads
status: todo
priority: P1
tags: [user-research, outreach]
created: 2026-08-28
---
## Svara Håkan och Cathy — de två varma leadsen som aldrig fick svar
Håkans svar (`~/PA/Documents/Projekt/Produlog/hakan-svar-2026-07-10.txt`) står som "ej skickat"
sedan 10 juli; tillbehörsfunktionen byggdes på hans fråga samma dag och han fick aldrig veta det.
Cathy Nordström: LinkedIn-tråd 2026-06-17, "väntar svar". Båda skrivs om från pitch till
intervjuförfrågan (kitet §2). Utfallet loggas i `outreach-intro-ask.md` + `specs/intervjuer/`.
**End user:** ingen. **CTO:** två samtal för priset av två mejl; de enda med bevisad avsikt.

---
id: ur-verify-contact-messages
status: todo
priority: P2
tags: [user-research, trust]
created: 2026-08-28
---
## Är de två kontaktmeddelandena från 2026-05-21 äkta?
`contact_messages` har två rader (Paris-ateljé som gör kataloger i InDesign; inköpare på Frama
som vill boka demo för SS27) — daterade SAMMA dag som Claudes testmejl genom samma pipeline.
Ingen har svarat dem. Svara båda; ett studs eller ett "va?" avgör. Är de äkta är de två samtal
till och ett mycket dyrt tystnadsfel (tre månader utan svar på en demoförfrågan).
**CTO:** om Frama-raden är äkta är det den enda inkommande köpsignalen i projektets historia.

---
id: ur-interview-sprint
status: todo
priority: P1
tags: [user-research]
created: 2026-08-28
---
## Tio samtal på två veckor — enligt intervjukitet
Manus, kandidater (rankade), loggmall och hypotestabell: `specs/intervjukit-2026-08-28.md`.
Klart när `specs/intervjuer/` har tio filer och §5 har tio rader per hypotes. Ingen kod under
sprinten utom TIER 1-regeln. Efter samtal 5 och 10: `ur-hypothesis-review`.
**End user:** ingen än — det är poängen. **CTO:** det här är det Creandum frågar efter.

---
id: ur-hypothesis-review
status: todo
priority: P1
tags: [user-research, fable]
created: 2026-08-28
---
## Fable läser loggarna efter samtal 5 och 10 — och skriver om personan
Inte förr. Uppdaterar `persona_vanessa`, `launch-readiness-2026-08-27.md` och etiketterna i
kitet §6 mot det som faktiskt sagts. Avgör om "NÄSTA ORDNING" ska skrivas om igen. Här, och
först här, får enterprise-kilen ställas som fråga.

## ▶ NÄSTA ORDNING — beslutad av Calle 2026-08-24 (kör uppifrån och ned)

Calles ord: "vill ta dom i denna ordning". Ordningen är REKOMMENDERAD, inte samma som
P-etiketterna: två P2:or lyfts till P1 och den enda P1:an skjuts till plats tre.
Skälet: `ai-studio-product-polish` gör produkten mer VÄRD, medan de två andra SKADAR
användaren just nu. Värde kan vänta en vecka; skada kan det inte.

**TIER 0 — väntar på Calles beslut (blockerar mig, kostar minuter)**
1. `small-text-contrast-editorial-red` — smakbeslut: mörka accent+pris, höj px, eller bekräfta som varumärkesuttryck.
2. ~~**swiss-index**~~ — ✅ **JA av Calle 2026-08-25, inskriven som mall 8.** Grind 4 passerad. Avvikelser från kandidatfilen: descColor #4a545e → #3c444c (kandidatens värde gav 4.12:1 vid opacity 80 — samma fälla som Editorial Bold just åtgärdats för) och previewImage tillagd. Fixture `nordbrenn-swiss-index` inlagd i design-fixtures + golden (endast pageNumber allow-listad, samma som alla andra mallar). Bygget att komma dit avslöjade `price-not-own-object-on-normal-cards` — priset saknade egen roll på ALLA cardDensity-normal-mallar.
3. `readiness-imgly-agpl-license` — affärsbeslut: köp kommersiell licens, byt bibliotek, eller acceptera medvetet.

**TIER 1 — två hål som läcker NU (små fixar, hög skada)**
4. `readiness-pdf-endpoint-hardening` — P2 men i praktiken P1: endpointen är oautentiserad och publik i dag, vem som helst kan starta Calles betalda rendering + SSRF via `//attacker.com/x`.
5. ~~`cowork-grid-keystrokes-while-panel-open`~~ — ✅ **FIXAD REDAN 2026-08-25** (pointerdown-vakt + `data-keyboard-scope`), och **REGRESSIONSTESTAD 2026-08-26**: `tests/e2e/grid-keyboard-scope.spec.js`. ⚠️ Den här raden stod kvar som öppen i tre dagar efter att buggen var löst och fick Calle att prioritera om den 2026-08-26 — listan skrevs 24/8 och uppdaterades aldrig när kortet stängdes. Lärdom: när ett kort får `status: done`, uppdatera ORDNINGEN här samtidigt, annars styr en inaktuell lista arbetet.

**TIER 2 — avsluta det halvfärdiga**
6. `ai-studio-product-polish` — ✅ VERIFIERAD 2026-08-25, och premissen var fel: cutouten KÖR headless. Det som failade var en relativ sökväg som källa (kom tillbaka som index.html). Fixat + dörren körd i UI:t. Kvarvarande slices (backdrop-val, dörr 3, web-worker, premium-gate) står kvar på kortet.
7. ~~`role-based-category-detection` lager 2+3~~ — ✅ KLART 2026-08-25. Nycklar roll-baserade + migrering på disk/moln/delningslänk, namnlåset borta på alla fyra ställen. Kolumnnamn ÄR fria.

**TIER 3 — trovärdighet**
8. `i18n-inspector-svenska` — ⚠️ INAKTUELLT KORT, mät före du kör: i18n-skivorna i augusti stängde det. Inspektorn har 237 t()-anrop och en/sv är i PARITET (1430 nycklar vardera, noll saknade); strängarna kortet nämner (LAYOUT, PER ROW, DENSITY, ACCESSORIES) finns inte kvar. Kvar: ETT hårdkodat "Data" i elementBodies.jsx + en lint-vakt mot nya hårdkodade strängar. Skriv om kortet till den städningen.
9. ~~`fontsinuse-role-families` + `template-fonts-outside-fontlist`~~ — ✅ KLART 2026-08-25. Roll-familjer härleds nu ur nyckelformen; tre saknade typsnitt tillagda i väljaren. Vakt: tests/e2e/fonts-load.spec.js.
10. `pagenumber-contrast-fas-c` ✅ KLART 2026-08-25 (datasidor 4.79–7.6, noll under; rest = omslagets siffra, eget kort) + `sista-sidan-balans` ✅ KLART 2026-08-25 (horisontell centrering via delad helper; pagineringen orörd).

**TIER 4 — innan första betalningen — ✅ AVKLARAD 2026-08-25**
11. ~~`readiness-paid-endpoints-metering`~~ ✅ · 12. ~~`readiness-account-deletion`~~ ✅ (rest: samtyckesrutan — ✅ KLAR 2026-08-25) · 13. ~~`readiness-tests-ci`~~ ✅ 2026-08-25 — 143 unit-test + lint/unit-grind på varje PR; hittade och fixade två riktiga buggar (pris som produkttitel, osynligt osparat arbete). Två nya kort ur arbetet: `cloud-store-key-uuid-mangling` (P2, kräver migrering) och `syncfromcloud-dead-code` (P3).
14. `readiness-dev-prod-db-split` — ⬇️ NEDFLYTTAD 2026-08-25 (låg plats 11). Kortets motivering var ett faktafel: juni-avbrottet var en kodregression (`b02ae26` → `ReferenceError: r is not defined`), inte databasen. Den destruktiva vektorn kortet antydde finns inte i koden. Kvar är schemaslarv + smutsiga rader — verkligt men inte akut, och Renofine kör samma uppsättning med 307 migrationer utan att brinna.

**TIER 5 — nya förmågor**
15. `master-free-objects` · 16. `page-scope-data-pages` (bygg efter `scope-vocabulary-per-anchor`s tabell)
17. `onboarding-verifying-dialog` + `onboarding-visual-style-presets` — störst effekt på om en NY användare någonsin når en färdig katalog.
18. `inspector-freetext-values` (kan återanvända `solveItemsPerRow` från 0645e83) · 19. `template-factory-pipeline` grind 3+4

**TIER 6 — tillväxt & senare (~35 kort):** publik launch, outreach, MCP/Shopify, shoppable+QR, röst för iOS, N-nivå-kategorier, team-invites, P3/P4-skav ur Cowork.

## ▶ FABLE-PASS 2026-08-25 — funnel · PLG · omslag (MÄTT, sedan beslutat)

**Siffrorna (PostHog, 90 dagar, bara samtyckande besökare, projektet delas med Renofine → allt splittat på `$host`):**
getprodulog.com: **294** landar → **58** når /demo (20 %, median 26 s) → **26** når /demo/catalog (9 %) → **0** registrerar sig den vägen. Totalt 5 signups (alla `$direct`, 156 ms efter sidladdning = Google-OAuth-retur, attributionen tappas i redirecten) → **1** data_imported (juli) → **0** first_export (juli). Augusti: 3 landningar, 2 importer, 2 exporter = sannolikt Calle själv (inget testkontofilter finns).
Trafiken: **85 % från Facebook** (m./lm./l.facebook = mobil-appen), **77 % mobil**. Mobil: 226 → 41 demo → 19 demo/catalog → 0. Hjältens `kaisa_hero_*` har noll rader — inte en bugg: hjälten shippade 20/8 och augusti har 3 samtyckande besökare.

**Slutsats:** flaskhalsen är inte "för få features". Det är att (1) en mobil Facebook-besökare möter en desktop-editor med någon annans varumärke, (2) gästen som ändå går vidare möter en grind som kastar arbetet, (3) den som importerar aldrig når en export, och (4) mitten av tratten är omätt så vi inte ens ser var. Ordningen nedan är ordningen att bygga i.

1. `funnel-measure-the-middle` — P1, 1 dag. Innan något annat: mät smakprov/grind/wizard, filtrera Calle, rädda attributionen, titta på 10 mobilinspelningar.
2. `hero-url-live-taste` — P1. Smakprovet i hjälten (egen URL → 3 produkter + färger + logga på < 15 s). **Beslut inskrivet i kortet; IP-tak-frågan väntar på Calle.**
3. `mobile-handoff-magic-link` — P1. Brygga 1: "Skicka till min dator" = magic link som skapar kontot OCH bär gästarbetet. Mobilbesökarens CTA är inte "registrera dig".
4. `guest-claim-on-signup` — P1. Brygga 2: gästens arbetsyta överlever registreringen. Utan den är grinden en fälla.
5. `first-share-as-activation` — P2. Brygga 3: efter första import → dirigenten bygger → landa i katalogen → DELA-länk som primär (gratis, mobilvänlig, viral). PDF blir milstolpe två.
6. `plg-feature-discovery` — P1. Upptäckt som SYSTEM: förmågeregister + en renderare + ett event + Kaisa läser samma register. **Skill skriven:** `.claude/skills/plg/SKILL.md` — varje förmågekort passerar fyra frågor innan `done`.
7. `cover-from-url-identity` — P1. ~~⏸ VÄNTAR på Claude Design runda 2~~ → **runda 2 KOM 2026-08-25 kväll** (Design/2026/08/25 → `handoff/cover-templates/`, 11 kompositioner) och är mätt i `specs/omslagsmodell-2026-08.md`; kvar är Calles grind 4 + slot-lagrets skiva 2. **Runda 3 = den kalla mallfamiljen** (`template-neutral-family`), prompt: `~/PA/Documents/Projekt/Produlog/Design/claude-design-prompt-kall-familj-r3.txt`. Omformulerat 22:40: tre familjer (typledd/fotoledd/materialledd), komposition = förinställning av befintliga cover-objekt. Opus kan förbereda EN sak utan att vänta: objektslaget `kind:'shape'` (svg + färgplats + opacitet) i coverObjects.js, så förinställningarna har något att landa i.
8. `catalog-direct-manipulation` — P1. ⬆️ UPPFLYTTAD 2026-08-25: direktmanipulation är själv en PLG-krok (att ta i katalogen gör den till MIN). Går direkt efter mätdagen, före Cowork-allvarliga. Exekveringsnoter i kortet (grepp-vid-hover, katalogregel, tredje form).

**EXEKVERINGSORDNING (Fable planerade, Opus 5 körde 2026-08-25 kväll):**
✅ 1 `funnel-measure-the-middle` · ✅ 8 `catalog-direct-manipulation` (skiva 1 + grid) ·
✅ 4 `guest-claim-on-signup` · ✅ 6 `plg-feature-discovery` (skiva 1) ·
⏳ 5 `first-share-as-activation` (upptäckten klar; auto-bygget medvetet ej gjort — bryter
mot "agenter föreslår, applicerar aldrig auto").

**⛔ STOPPADE PÅ SERVER-ÄNDRINGAR — kräver Calles beslut, inte mer planering:**
- **2 `hero-url-live-taste`** behöver `limit`-parametern i edge-funktionen `ingest-store`
  (ett smakprov ska hämta 3 produkter, inte 24) → en **prod-deploy av en edge-funktion**.
- **3 `mobile-handoff-magic-link`** behöver Supabase **mejlmall** (`{{ .TokenHash }}` eller
  `{{ .Token }}`) + en `handoff_drafts`-tabell → **prod-konfiguration + migration**.
Båda är specificerade i sina kort. Säg till så kör jag dem — jag deployar inte till prod
oombedd.

**SEDAN:** Cowork-allvarliga ×7 + de två nya blockers (PDF renderar fel katalog, Ångra i
TABLES). Kort 7 (omslaget) väntar på Claude Design + Calles grind 4.

**✅ CALLE-BESLUT 2026-08-25 (alla tre tagna, samma kväll):**
1. **IP-tak: (a)+(c) — "ja vi kör".** Sessionstak 2 försök som primär grind, IP-tak högt (30/h) som ren missbruksbroms, generös grindtext. Turnstile (b) förbereds bakom feature-flag och slås på först om loggarna visar missbruk. Inskrivet i `hero-url-live-taste`.
2. **Anonym trattmätning: JA — "vi trackar det vi kan".** Cookieless/aggregerad mätning av tratt-events före samtycke, inom det ePrivacy tillåter: inga cookies, ingen `identify`, ingen persistens per person. Inskrivet i `funnel-measure-the-middle` med den tekniska formen (`persistence: 'memory'` + `person_profiles: 'identified_only'`).
3. **Kontaktarket (grind 4): JA — "ja tack".** Första skivan `field` · `bar` · `wash` · `blob` renderas som kontaktark för Calles smakbeslut INNAN något shippas. Inskrivet i `cover-from-url-identity`.

**Rättelse samma kväll:** de två sista punkterna i min lista (`small-text-contrast-editorial-red`, `readiness-imgly-agpl-license`) var INTE öppna — båda avgjordes 2026-08-25 tidigare på dagen (a: färgerna mörkade till 5.09/5.16; c: AGPL-skulden accepterad med tröskel). Jag bar dem vidare från NASTA-UPP.md utan att läsa korten. Samma klass som ratchet-faktafelet 08-23 och `readiness-dev-prod-db-split`-motiveringen: en formulering ärvd och upprepad utan kontroll. **Läs kortet, inte överlämningen.**

## ▶ VISION 2026-08-26 (Calle) — ren katalog, snygga bilder, många DISTINKTA mallar, källor som kombineras

Calles ord, kondenserade: "en katalog ska kännas som en **printad webbutik**, inte som att en
produktbilds alla färger smetas ut över hela katalogen. Stilrena enkla bakgrundsfärger, fokus på
så snygga produktbilder som möjligt." Moderna varumärken går mot sterila uttryck (svart/vit,
nordiskt, japanskt sparsmakat); **färgerna lever i klädesbilderna och modellerna**, inte i sajtens
CSS. Det gör bildhjälpen — frilägg, byt bakgrund, gör iPhone-bilder från köket till studiobilder,
"snygg katalog av handskisser" — till ett **huvudfokus**, med lekfulla men rena designverktyg
runtom. Mallantalet ska INTE skruvas ned: folk älskar att bläddra mallar (Canva). Kravet är att
mallarna är **igenkännbart olika** i stil, disposition och karaktär — grinden för det finns redan
(template-DNA, ≥3 axlars avstånd mot varje befintlig, kort `template-factory-pipeline`).

Mätt mot koden 2026-08-26 (så vi inte bygger om): mapp-dörren finns (`src/agent/ingestFolder.js`,
UnifiedDoor), betallogo-/sociala-ikon-filtret finns (`functions/api/capture-site.js:188`, första
träffen VAR `visa.svg`), länkblå + vit accent filtreras (`src/lib/brandIngest.js:244`), osäker
avläsning föreslår ingenting (`coverSignals.confident`), "Undo style match" finns, Studio Tier 1
(cutout + studiobakgrund) är live. Det som SAKNAS är fyra saker, och de är korten nedan:

1. `ingest-interpretation-panel` — tolkningen är osynlig. Användaren ser aldrig "det här läste vi av".
2. `ingest-source-provenance` — källorna skriver över varandra; URL + mapp + moln kan inte kombineras.
3. `template-neutral-family` — "stilren/neutral" är i dag ett tomt svar vi gissar färg åt; ska vara ett giltigt svar med egna mallar (bibliotekets vita fläck: allt lutar varmt).
4. Studio-korten `ai-studio-product-in-scene` + `ai-studio-brand-backgrounds` lyfta till P1 — bildhjälpen är produkten, inte ett tillbehör.
5. `ingest-cloud-folders` — Drive/Dropbox = samma manifest som mapp-dörren; kostnaden är OAuth-admin, inte kod.

Ordning: 1 → 2 → 3 → 4 → 5. Ett är billigast och gör tolkningen ärlig; två är förutsättningen för
att kombinera; tre och fyra är positioneringen; fem väntar tills manifestet har en källbok att landa i.

---
id: ingest-interpretation-panel
status: doing
priority: P1
tags: [ingest, brand-ingest, plg, ui, growth]
created: 2026-08-26
---
## "Vi läste av" — tolkningspanelen som visar vad URL:en/mappen gav och låter en rätta det
I dag frågar `BrandIngestOverlay` "vad vill du göra?" men visar aldrig VAD vi såg. Användaren får ett
kvitto ("Din logotyp följde med") och ett Ångra, men aldrig en bild av tolkningen — så en fel accent
(en CTA-knapp i stället för varumärkets färg) upptäcks först på omslaget, och en rätt tolkning får
inget förtroende. Panelen är EN yta med raderna **bakgrund · text · accent** (tre färgrutor), **logga**,
**rubrik-/brödtypsnitt**, var och en med (a) värdet, (b) källan ("från getnordbrenn.com", "från
mappen /brand/logo.svg") och (c) klick-för-att-byta. Allt finns redan i resultatet från
`applyDesignSpec`/`captureSiteDesign` (`src/lib/brandIngest.js:77–136`): panelen är en RENDERING av
det, inte en ny modell. Skrivningar går via `setBrandColors`/`setBrandLogo`/`setDocumentStyle`
(`src/store/useProfileStore.js:137,160`) — samma publika actions som ingest själv använder.

Regler:
- **Explicit rättning vinner alltid** över nästa automatiska tolkning (samma princip som `resolveFill`
  i `src/lib/colorSlots.js`: explicit slår härlett). En rättad accent skrivs som `source: 'user'` och
  får inte skrivas över av en senare URL/mapp — se `ingest-source-provenance`.
- **Osäker rad visas som osäker**, inte som gissning: när `coverSignals.confident` är falskt eller
  accenten föll i tvätten (länkblå/vit) visar raden "Ingen tydlig accent hittad — välj en" med tre
  förslag, varav ETT får vara **dominant ton ur produktbilderna** (medianfärg över de importerade
  bildernas mättade pixlar). Det är den enda vägen bildfärg når katalogen: som ett FÖRSLAG i
  panelen, aldrig auto-applicerat (Calles regel: "inte en produktbilds färger utsmetade över hela
  katalogen").
- Panelen är samma komponent i alla tre dörrar (onboarding, Kaisa, DESIGN → Varumärke) — EN
  implementation, som Studio-hooken.
- Ingen VLM. Allt panelen visar är deterministiskt avläst; den ärliga formuleringen är "vi läste av",
  inte "vi förstod".

Skivor: (1) ✅ **KLAR 2026-08-26** panelen som read-only kvitto i overlayn efter ingest, tre färger +
logga + typsnitt med källa; (2) klick-för-att-byta på färgraderna (ColorField, kanon) och byt-logga;
(3) bildfärgs-förslaget när accent saknas; (4) samma panel nåbar i efterhand under DESIGN → Varumärke
("Vad vi läste av").

**SKIVA 1 LEVERERAD 2026-08-26.** `applyDesignSpec` returnerar nu `read` (papper/text/accent,
typsnitt, logga) + `dropped` — de fall där avläsningen fanns men INTE kunde användas. Ny komponent
`src/components/ingest/InterpretationPanel.jsx` renderar den, monterad på BÅDA URL-dörrarna: ovanför
paste-overlayns kvittotoast och som ett kort i Kaisa-tråden (samma komponent, en implementation).
Rubriken är "Vi läste av {host}" — aldrig "vi förstod": allt panelen visar är deterministiskt avläst.
`read` persistas i tråden (utan logo-dataURL:en, som inte hör hemma i sessionStorage) så panelen
överlever en omladdning; logga-raden säger då "hämtad från din sajt" i stället för att ljuga om att
inget hittades.

🔑 **MÄTNINGEN FÄLLDE MIN EGEN PANEL.** Etiketterna sattes i `--fg-3` som resten av
sekundärtexten — mätt i DOM:en gav det **3,25:1** vid 9,5 px, under AA. Tredje gången samma fälla i
repot (descColor 4,12 · Editorial Bold). `--fg-2` ger 7,81:1 i mörkt tema och 7,75:1 i ljust, och
hierarkin mot värdet (15,8:1) håller ändå. Båda teman mätta, inte antagna.

VERIFIERAT LIVE (lokal dev :5003, gäst, capture-site mockad — CF-funktionen kör inte lokalt):
Kaisa-vägen ger panelen under kvittot; overlay-vägen ger den ovanför toasten med "Ångra
stilmatchning" kvar; reload behåller panelen; logga-raden sa korrekt "behöll din" på ett demo-brand
som redan hade en logga. Vakt: `tests/unit/interpretationRead.test.js` (4 test — värdena, det
oladdbara typsnittet, loggan vi inte rörde, loggan vi la till). 359 unit-test gröna, bygget grönt.
KVAR: skiva 2–4 + deploy.

**Upptäckt (plg-grind):**
- Yta: overlayn direkt efter en URL-/mapp-import (ingen väntan) + DESIGN → Varumärke i efterhand.
- Gest: "Så här läste vi din butik — rätta det som inte stämmer."
- Tänds när: `brand.sources.length > 0 && !brand.interpretationReviewed`
- Mäts: `plg_card {capability:'interpretation-panel', action:'shown'|'tried'}` + `brand_interpretation_corrected {field}` i `src/lib/activation.js`. Andel importer där MINST en rad rättas är kvalitetsmåttet på tolkningen (hög andel = tolkningen är dålig, inte att panelen är bra).

---
id: ingest-source-provenance
status: doing
priority: P1
tags: [ingest, brand, architecture, agentic-legible]
created: 2026-08-26
---
## Källbok på varumärket — URL, mapp och moln kombineras i stället för att skriva över varandra
Varje dörr är i dag en engångshändelse: mapp först, sedan URL → URL:en skriver över färgerna mappen
gav; logga från URL:en försvinner om man importerar en CSV med logga-kolumn. Calle vill kunna
kombinera kanaler: **EN URL + en mapp + Google Drive + Dropbox** som tillsammans matar allt Produlog
behöver. Det kräver att varumärket vet varifrån varje fält kom.

Modell (additiv, inga nya renderare): `brand.sources[]` = `{ id, kind: 'url'|'folder'|'drive'|
'dropbox'|'csv'|'user', ref, at, gave: ['logo','accent','products',…] }` och per fält en
`provenance` (`brand.colors.accent.source = sourceId`). Samma `decisions[]`-mönster som redan är
beslutad riktning ([[project_agentic_legible_architecture]]), applicerat på ingest. Regeln vem som
vinner, i ordning: (1) `user` vinner alltid (rättat i tolkningspanelen), (2) senaste källan vinner för
fält den faktiskt GAV (en mapp utan logga rör inte loggan), (3) en källa som gav ett tomt/osäkert
värde skriver aldrig över ett säkert. Ingest-motorerna (`applyDesignSpec`, `applyIngestPlan`) får
en `sourceId` och skriver proveniens i samma anrop som de skriver värdet — ingen efterhandsbokföring.

Vad det ger: tolkningspanelen kan visa källa per rad; "Ångra URL-import" kan bli "ta bort källa X"
(fälten den gav faller tillbaka på nästa källa, inte på blankt); Kaisa kan svara "loggan kom från
din sajt, priserna från arket". Delningslänk/moln-sync bär `sources[]` med (det är data, inte UI).

Gräns: produkter KOMBINERAS inte automatiskt mellan källor i denna skiva (två tabeller = två
kataloger eller ett explicit "lägg till rader", som i dag). Källboken gäller identiteten (färger,
logga, typsnitt, bilder) först; tabellsammanslagning är ett eget kort när behovet är mätt.

**SKIVA 1 LEVERERAD 2026-08-26 — modellen + de tre reglerna, ingen UI-yta än.**
`src/lib/brandSources.js` (rent lager, 0 stores/DOM): `sources[] {id,kind,ref,at,gave[]}` +
`fieldSources {fält → källa|'user'}` över vokabulären papper·text·heading·accent·headingFont·
bodyFont·logo — samma ord som tolkningspanelen, så Kaisa kan tala om dem. `useProfileStore` bär och
persistar boken (`recordBrandSource` · `claimBrandField` · `forgetBrandSource`); `applyDesignSpec`
filtrerar spec:en FÖRE något skrivs och skriver in källan efteråt med bara de fält den gav.
Att ta bort en källa gör fälten HERRELÖSA, inte nollställda: värdet står kvar, nästa import får
skriva det igen.

🔑 **TVÅ LÄCKOR SOM BARA MÄTNINGEN HITTADE — båda i min egen fix.**
1. **Att skydda ett värde och sedan tappa det är värre än att skriva över det.** `setBrandColors`
   ERSÄTTER paletten, så den skyddade accenten respekterades men FÖRSVANN ur Brand Kit. Blockerade
   fält bärs nu vidare.
2. **Reservvärdet fick inte hämtas ur paletten.** Första försöket slog upp gammal färg på NAMN
   ('Accent') — men paletten är en fri lista och demo-brandets namn är andra, så uppslaget missade
   och färgen föll bort ändå. Rätt källa är `documentStyles` (det som FAKTISKT renderas), inversen
   av `specToDocumentStyles`. Samma lärdom som [[reference_measure_dont_derive]].
   Bonusfynd på vägen: `borderColor: (accentColor || '#000000') + '44'` — en blockerad accent
   läckte som SVART ram genom ett härlett fält. Ägda fält städas nu ur allt de härleder.

VERIFIERAT LIVE (lokal dev :5003, tre importer i rad, capture-site mockad): källa 1 (teklafabrics)
gav sex fält; accenten låstes som `user`; källa 2 (nordbrenn) skrev papper/text/typsnitt men gjorde
INGET anspråk på accenten (`gave` saknar den); källa 3 (byredo) likaså, och panelen säger nu
**"ACCENT — behöll ditt val"** i stället för "inget tydligt" (att kalla det vi såg för "inget" vore
en lögn om precis det vi såg). Paletten behöll accenten hela vägen. Vakt:
`tests/unit/brandSources.test.js` (7 test för de tre reglerna) + två integrationstest i
`interpretationRead.test.js`. 368 unit-test gröna, bygget grönt.

KVAR: (a) UI för boken — "ta bort källa X" och källa per rad i tolkningspanelen (kommer med
panelens skiva 2, som också blir den enda skrivaren av `user`); (b) mapp-/CSV-dörren skickar ännu
ingen `origin` till `applyIngestPlan`; (c) delningslänk/moln bär boken redan (det är profil-data).

---
id: template-neutral-family
status: doing
priority: P1
tags: [templates, cover, design, template-factory]
created: 2026-08-26
---
## "Stilren/neutral" som giltigt tolkningssvar + en kall/nordisk mallfamilj (bibliotekets vita fläck)
Mätningen mot riktiga sajter (2026-08-26, `coverSignals`) gav låg chroma på nästan alla mode-/
livsstilssajter: svart typsnitt på vitt, färgen bor i bilderna. I dag är det ett TOMT svar — ingen
accent → vi gissar eller lämnar blankt — och template-DNA-galleriet (`evals/template-dna/README.md:67`)
säger att hela biblioteket lutar varmt: ingen kall accent, inget kallt papper, ingen genomgående
grotesk. Så den vanligaste sortens varumärke möter det mallbibliotek som passar den sämst.

Två delar:
1. **Tredje utgången i `coverSignals`:** utöver `ranked[]`/`confident` ett explicit
   `character: 'neutral'` när chroma < tröskel MEN avläsningen är säker (mycket text, hero-bild
   finns). Neutral är ett SVAR, inte en tom accent. Det styr (a) tolkningspanelens accentrad
   ("Din sajt är svart/vit — vill du ha en accent eller behålla det rent?"), (b) mallförslaget:
   neutral → föreslå ur den kalla familjen, aldrig Warm Sand/Editorial-varmt.
2. **Två–tre kalla mallar** via mallfabriken (DNA-kort FÖRST, grind 2 + Calles grind 4): t.ex.
   "Nordic Grid" (kallt papper, genomgående grotesk, tunn linjal, mycket luft, bild bär allt),
   "Monochrome Lookbook" (svart/vit, stor bild per uppslag, pris som enda typografiska accent) och
   "Japanese Margin" (asymmetrisk marginal, vertikal kicker, minimal text). Swiss Index (mall 8)
   är första steget i familjen — de nya måste ha ≥3 axlars avstånd även mot den.

Canva-principen (Calle 2026-08-26): antalet mallar hålls INTE nere, bredden är en upplevelse; kravet
är att varje mall är igenkännbart olika. Grinden `npm run template:gate` är det som skiljer "ny
mall" från "variant man knappt ser skillnad på" — en kandidat som fälls där blir en preset, inte
en mall. Familjen renderas som kontaktark för Calles smakbeslut innan något shippas.

Mäts: andel importer med `character:'neutral'` (förväntat > 50 % för mode) och vilken mall de
landar i efter förslaget. Om neutrala importer fortsätter landa i varma mallar är kortet inte klart.

**DEL 2 LEVERERAD 2026-08-26 — Claude Design runda 3 kom tillbaka samma förmiddag och är inskriven.**
Handoff: `~/PA/Documents/Projekt/Produlog/Design/2026/08/26/Produlog.zip` → `handoff/cold-family/`
(det ENDA nya i zip:en mot 25/8; resten är ackumulerat). DNA-korten ligger som produktionsdata i
`evals/template-dna/candidates/cold-family/`. Mallarna 9–11 i `src/data/catalogTemplates.js`:
**Nordic Grid** (Tekla/HAY, cards-2up 3:4, Helvetica), **Monochrome Lookbook** (Acne/COS, grid-2up
16:9, accent = bläck, mono-omslag, pris i IBM Plex Mono), **Japanese Margin** (Muji/Nendo, cards-4up
1:1, Jost, tinted-neutral). Baseline: 11 mallar, 0 under axelkravet. Fixtures + golden inlagda.

🔑 **FEM PREMISSER FÖLL PÅ VÄGEN — tre var mina egna.**
1. **Grinden fällde Monochrome på en motor som inte längre finns.** Regeln "roll-familjer laddas
   aldrig" stängdes 25/8 (`fontsInUse` samlar alla `*FontFamily`) men låg kvar i `schema.mjs`. En
   grind mot en gammal motor är värre än ingen grind: den ser ut att bevisa något. Borttagen;
   Plex Mono laddas, mätt i `document.fonts`.
2. **Min prompt-vokabulär lovade tre värden motorn inte har:** `spacing:'airy'` (motorn:
   compact|normal|relaxed), `imageBgMode:'white'` (solid|transparent), `categoryHeaderStyle:'rule'`
   (inline|banner|editorial|overlay|full-page). Handoffen följde min lista exakt — felet var mitt.
   Översatta med kommentar i mallfilen, inte tyst fallback.
3. **DNA-kortets kapacitet "4/sida" gav 2/sida — och min första rättning höll bara på ett
   seed.** Kortet 523 px, innerhöjd 1067, två rader = 1070, tre pixlar för mycket (handoffen
   räknade i mm, motorn i px). Gap 14/32 gav 4/sida på Maja (17 px tillgodo) — men på prod med
   Nordbrenn åter 2/sida: **färgprickarna** lägger 21 px → 538+14+538 = 1090. Kapaciteten är
   DATABEROENDE, och marginalen måste täcka det värsta vanliga kortet, inte det enklaste. Gap
   14/56: bild 341×455, kort 522 med prickar → 1058, 9 px tillgodo; verifierat 4/sida på både
   Maja och Nordbrenn. Täthetsaxeln blev 'expansive' (fortfarande 6 axlar från Nordic Minimal).
   Härledd formel hade sagt "får plats" båda gångerna; DOM:en sa nej båda gångerna.
4. **`layout:'editorial'` renderar inte 16:9.** PreviewEditorial läser varken ratio eller
   fullbleed; Monochromes signatur hade renderats som något annat. → grid-2up (7–9 axlar från de
   andra grid-2up-mallarna). `heroFullBleed` konsumeras bara av kortrenderaren → false.
5. **Japanese Margins signatur finns inte i motorn** (52 mm tom vänstermarginal + vertikal
   överrad + spine-omslag). Handoffen sa det ärligt (`_buildCost`). Mallen renderar som ett
   symmetriskt tyst rutnät tills `template-asymmetric-margin` är byggt — inskriven ändå, för
   resten (papper, typ, 4-upp, kontrast) är rätt och grinden klarar den på 6 axlar.

VERIFIERAT (lokal dev :5003, `/__preview/catalog?seed=…&template=…`, mätt i DOM eftersom
skärmdumpar timear ut på förhandsvisningen): Nordic Grid papper #fbfbfa, Helvetica 9 px 500 versaler,
3:4 (357×476), 4 kort/sida; Monochrome Inter + Plex Mono laddade, 1,78 (16:9), omslaget
`grayscale(1)`, 6/sida; design-lint: Monochrome ren, de två andra bara omslagets sidnummer (samma
klass som fyra befintliga typletta mallar, allow-listat med hänvisning till
`pagenumber-cover-and-per-page-allow`). Kontaktark för grind 4 (Design's egna artboards):
`~/PA/Documents/Projekt/Produlog/Design/2026/08/26/handoff/cold-family/Cold Family.html` — men
grinden är på VÅR rendering, inte deras: öppna mallarna i galleriet. Calle sa "väldigt snygg nivå"
på handoffen 2026-08-26; det räknas som grind 4 för inskrivning, inte som slutbetyg på renderingen.

KVAR: del 1 (neutral som tolkningssvar + matcherns förslag) · `template-asymmetric-margin` ·
`template-category-header-rule` (hårlinje över kategorinamn) · Inspektorns fontSize-golv 8 stoppar
Japanese Margins 7 pt från att kunna återställas.

---
id: ingest-toast-login-dead-end
status: done
priority: P1
tags: [bugfix, ingest, plg, guest, growth]
created: 2026-08-26
updated: 2026-08-26
---
## Gästgrindens knapp överlevde inte en omladdning — uppmaningen blev död text
Calle-fynd 2026-08-26 (skärmdump): gäst ser "Log in to use AI design matching." utan något att
klicka på.

🔑 **KORTETS EGEN HYPOTES VAR FEL, och mätningen visade var felet satt.** Kortet skrevs
(Fable-passet) med premissen "toasten saknar knappen Kaisa-tråden har". Båda ytorna HADE knappen —
`BrandIngestOverlay.jsx:286` sedan 48bc14a (25/8) och `AssistantWidget.jsx:970` sedan c822779 (19/8),
och prod-bundlen innehöll dem (`loginCta:!0` × 2). Reproducerat live på prod: knappen syns direkt
efter stilmatchningen. **Men efter en omladdning är den borta.** Rotorsak: `slimForStorage`
(`src/store/useAssistantStore.js:25`) speglade tråden till sessionStorage med `text`, `showTarget`
och kvitto-status — men INTE `loginCta`. Meddelandet hydrerades som ren text, uppmaningen stod kvar
och vägen dit var borta. Mätt sida vid sida: prod efter reload `ctaCount: 0` (exakt skärmdumpen),
lokal fix efter reload `ctaCount: 1`. Klassen är känd — "läs kortet, inte överlämningen" — och
den här gången var det MITT eget kort som bar den ärvda gissningen.

LEVERERAT 2026-08-26:
1. `loginCta` persistas (och bär nu sin anledning som strängvärde, inte bara `true`).
2. Copy: gästen har inget konto att logga in på. `ingestNeedLogin` → "Skapa ett gratiskonto så
   matchar jag designen mot din sajt." · `ingestLogin` → "Skapa konto →" · `ingestStyleNeedsLogin`
   → "Skapa ett gratiskonto så matchar jag stilen också." (en/sv).
3. Ny gästgrindsanledning `styleMatch` → modalen säger "Registrera dig för att matcha din sajts
   design" i stället för "spara dina ändringar" (som gästen inte bad om). Båda ytorna skickar den.
4. Vakt: `tests/unit/assistantThreadPersist.test.js` (3 test) — flaggan skrivs, hydreras, och den
   tunga kvitto-snapshoten strippas fortfarande. Befintligt copy-test skrevs om till att vakta att
   hinten pekar mot samma dörr som knappen (registrering), inte mot ordet "logga in".

VERIFIERAT LIVE (lokal dev :5003, gäst, capture-site-svaret mockat eftersom CF-funktionen inte kör
lokalt): stilmatchning → "Skapa ett gratiskonto så matchar jag designen mot din sajt." + "Skapa
konto →" → **reload → knappen finns kvar** → klick → modal "Registrera dig för att matcha din sajts
design". 355 unit-test gröna, lint rent. KVAR: deploy till prod (buntas med nästa push).

**Upptäckt (plg-grind):** Yta: Kaisa-tråden + paste-toasten i intent-ögonblicket. Gest: "Skapa
konto →". Tänds när: `result.needLogin` (gäst + stilmatchning). Mäts: `GUEST_GATE
{reason:'styleMatch', action:'shown'|'signup'|'dismiss'}` — den nya anledningen gör att just den
här grinden går att skilja från spara/exportera i tratten.

---
id: template-building-blocks-flip
status: doing
priority: P1
tags: [templates, design, kaisa, plg, architecture, key]
created: 2026-08-26
---
## "Gör sidan mer →" / "Vänd den här till…" — mallarna som byggstenar, inte bara helheter
Calles vision 2026-08-26: välj ett snyggt helhetstemplate, men styr sedan på sid-/detaljnivå med
mallarnas smarta byggstenar — "Make this page more →", "Flip this into". Det är INTE en ny
motor. Det är en konsekvens av det som redan är mätbart: template-DNA:ts elva axlar delar sig
i två sorter, och de har olika ägare.

**IDENTITETSAXLAR** (papper · typsnittspar · accentbruk · namnbehandling · bildbehandling) ägs av
**varumärket** — de kommer från URL-/mappimporten via källboken (`ingest-source-provenance`) och
följer med oavsett mall. **FORMAXLAR** (layout · täthet · bildform · hierarki · displayskala ·
omslagsarketyp) ägs av **mallen** — och kan bytas per sida utan att identiteten rubbas.

Så: en mall = en förinställning av formaxlar (+ en förslagen identitet för den som inte har
någon). "Vänd det här kapitlet till lookbook" = applicera Monochrome Lookbooks FORMAXLAR på det
kapitlet (grid-2up, 16:9, airy, flat) och behåll varumärkets papper/typ/accent. "Gör kapitlet
mer luftigt" = flytta EN axel (täthet) ett steg. Kaisas layout-vokabulär finns redan
(`commandRules.js`: perRow · perPage · layoutTable/Visual · density, via
`layoutNormalize.applyLayoutChoice`) — en flip är samma patch med ett ankare. Ingen ny
datamodell (skyddsräcke 1).

**GRANSKNING 2026-08-26 (mätt mot koden; fyra fel i kortets första version, alla mina):**

1. **"Sidan" är fel ankare — och det stod redan i backloggen.** `scope-vocabulary-per-anchor`
   har pagineringsfällan i klartext: produktsidorna är HÄRLEDDA (`__data_pages__` expanderas
   av det paginatorerna mäter), så ett sid-scope får aldrig bära produktinnehåll. Layout,
   täthet och bildform är exakt det som paginerar om — en flip på "sida 3" byter innehållet på
   sida 3 medan man tittar. Ankaret är **kapitlet** (kategori-start, roll-taggad kolumn — samma
   rekommendation som `page-scope-data-pages`), med samling som andra ankare. Gesten heter
   därför "Gör kapitlet mer →", aldrig "sidan". Ett kapitel som paginerar om är väntat; en sida
   som byter innehåll är en bugg.
2. **Motorn väljer renderare EN gång per dokument** (`pickRenderer` i DocumentPreview.jsx:190),
   och pagineringshookarna är per renderare. Kapitel med olika layout = renderare per kapitel +
   paginering som syr ihop kapitel med olika innehållsmått. Det är den riktiga motorkostnaden,
   och den är inte liten — eget kort `chapter-scoped-layout` FÖRE detta. Kortets första version
   påstod "ingen ny motor"; det stämde för patchen men inte för renderingen.
3. **Mallbyte raderar identiteten i dag.** `TemplatesGallery.jsx:76` gör
   `setDocumentStyle(mapTemplateToDocumentStyles(t))` — papper, accent och typsnitt skrivs
   över. "Identitetsaxlar rörs aldrig" var alltså inte ett skydd som finns utan ett som måste
   byggas: när källboken har fält (`brandFieldSources` icke-tom) applicerar galleriet mallens
   form + kör `mapPaletteToTemplate(brandColors, mall)` (finns, med `paletteStrategy` per mall)
   + brandets typsnitt tillbaka, med kvitto i decisions[]. Det ÄR Calles "helhetstemplate men
   min identitet" — och maskineriet finns redan, det är bara inte kopplat till mallbytet.
4. **"De tre NÄRMASTE formerna" var bakvänt.** Närmast i DNA-avstånd = mest lika = knappt
   synlig skillnad, precis det Calle inte vill ha ("snarlika templates man knappt känner skillnad
   på"). Chipsen ska vara de tre formerna som skiljer ≥ 3 FORMAXLAR från kapitlets nuvarande —
   olika nog att märkas, samma identitet så de känns som "mina". Tumnaglarna kommer ur
   `templatePreview.jsx` (galleriets miniatyr) applicerad på kapitlets första produkter, inte ur
   tre skarpa pagineringar.

**PUNKT 3 LEVERERAD 2026-08-26 — identiteten överlever mallbytet.**
`src/lib/applyTemplate.js` (`templateApplyPatch`, 8 test): mallen ger FORMEN, källboken avgör
vad varumärket äger. Färger går genom `mapPaletteToTemplate` (mallens egen `paletteStrategy`,
kontrast-säkrad) i stället för mallens hexar; typsnitten byts på mallens platser via
`swapFontFamilies` — den bevarar PARFORMEN: Luxury Noir sätter produktnamn i sin sans, så
varumärkets brödtypsnitt hamnar där och rubrikfonten på rubrikerna. Inkopplad på båda vägarna
(`TemplatesGallery.use`, `TemplatePickerPanel.applyBuiltIn`). **Nollregression:** tom källbok →
`patch` är byte-identisk med `mapTemplateToDocumentStyles` (vaktat i test).

🔑 **MÄTNINGEN HITTADE ETT SYSTEMISKT KONTRASTHÅL.** Applicerat live gav priset **3,29:1** mot
Luxury Noirs duk — under AA. Orsak: `ensureReadable` byter färg först under **2,5**, alltså långt
under AA, och på mörk botten fick den dessutom `{ lightColor: accent }`, dvs accenten som sin egen
"garanti". Ny `readableAccent` i `utils/contrast.js` behåller varumärkets KULÖR och flyttar bara
ljusheten tills 4,5 nås (`quietReadable` hade räddat läsbarheten men gjort accenten grå — och då
är "din färg följde med" en tom formulering). Redan läsbar accent lämnas orörd, samma regel som
`furnitureColor`. Mätt live efter fixen: **5,74:1**, kulören kvar. Detta är samma familj som de
två mallar som shippade på 4,1 — hålet fanns före mitt kort, men mitt kort gör vägen vanlig.

VERIFIERAT (lokal dev :5003): URL-import → källboken äger sex fält → applicera Luxury Noir →
formen är mallens (grid, 2-upp, templateId luxury-noir), papperet varumärkets mörkaste (#1b2a41
via noir-strategin), typsnitten Playfair/Karla kvar, namn 16,5:1, pris 5,74:1. 391 unit-test
gröna, **design-lint 11/11 gröna** (hela mallbiblioteket).

**UI:T LEVERERAT 2026-08-26 — OCH CALLE HADE RÄTT OM ATT DET BLEV TUNT.** Chippen finns
(`ChapterFlips` i elementBodies.jsx, verifierat live: Indoor 4-upp 1:1, Outdoor orört,
identitet orörd, återställning funkar). Men kandidaterna byggs ur MALLARNAS form, och mallarna
skiljer sig nästan bara på identitet plus tre tal — så när identiteten skalas bort återstår
"per rad · bildformat". Det är inte ett UI-fel utan en sanning om biblioteket: elva identiteter,
fyra sätt att disponera en produktsida. **Kandidatkällan var fel, mekanismen är rätt.**
Papperet rörs redan aldrig (`formPatchOf` utesluter catalogBgColor) — Calles krav "enhetligt
papper genom hela katalogen" var uppfyllt från start. Pivot: byt källa till
`presentation-dispositions` (nytt kort) — samma chip, samma motor, riktiga dispositioner.
Beslutssidan `Design/chapter-flip-decisions.html` kvarstår för namn/miniatyr; fråga 02
(papper) är avgjord: aldrig.

Ytor (efter granskningen): (1) Inspektorn när ett kapitel (kategorirubrik) är valt: chip-raden
"Gör kapitlet mer →"; (2) Kaisa: "gör Sovrum mer lookbook" → förslag med kvitto + Ångra; (3)
mallgalleriet visar per mall vilka formaxlar den bär, så Canva-bredden blir läsbar som "det här
ger den". Ordning: `chapter-scoped-layout` (motor) → identitetsbevarande mallbyte (punkt 3, kan
gå FÖRST, är fristående och billig) → chips + Kaisa.

Grindar: en flip får aldrig bryta pagineringen tyst (mät efter, som `nordic-grid`-kapaciteten);
en flip som ger < 3 formaxlars skillnad är ingen flip; identitetsaxlar rörs aldrig av en
form-flip — och nu finns det en mekanism som gör det sant. Mät först hur många användare rör
mallen efter val (i dag: okänt).

**Upptäckt (plg-grind):** Yta: Inspektorn när en kategorirubrik är vald + efter-import-ytan
("Vill du se Sovrum som lookbook?"). Gest: "Gör kapitlet mer →". Tänds när:
`categories.length >= 2 && !chapterStyleTouched`. Mäts: `plg_card {capability:'template-flip',
action:'shown'|'tried'}` + `template_flip {from, to, axes, anchor:'chapter'|'collection'}`.

**BESLUT Calle 2026-08-27 (`Design/chapter-flip-decisions.html`):**
01 Chippets namn: **dispositionens namn som titel** ("Lookbook", "Provark" — identitetsneutralt, lovar
   inget typsnitt/papper) + **B som underrad** (vad som händer: "2 per rad · 4:5"). A (mallnamn) föll:
   lovar look som inte följer med. C (karaktär) hör hemma i Kaisas språk, inte i chippet.
02 Papper: **bara form.** Papper = identitet (varumärkets), upplägg = form; ett kapitel med eget papper
   bryter "en katalog"-känslan (Calle: "för att katalogen fortfarande ska kännas enhetlig"). Kapitelöppnare
   med eget papper är en FRI SIDA — eget kort när specialsidor mellan kapitel byggs.
03 **A — med miniatyr.** Formen är hela poängen; "4-upp 1:1" ska inte behöva tolkas. 250 px för tre chip
   är ok i en Inspektor som är kollapsad som default.
04 Kontrastsiffrorna godkända (15,81:1 / 7,81:1).

---
id: grouping-is-document-data
status: done
priority: P1
tags: [bugfix, pagination, pdf, architecture, conductor]
created: 2026-08-26
---
## Grupperingen försvinner vid omladdning och når aldrig PDF:en — den är UI-state, inte dokument
MÄTT 2026-08-26 (lokal dev, Nordbrenn): GRUPPERA EFTER → Main ger 2 kapitelrubriker (INDOOR,
OUTDOOR) → omladdning → **0**. `groupBy` är `useState` i `CatalogPage.jsx:198`: ingen store,
ingen moln-synk, ingen delningslänk — och `?bare=1` monterar CatalogPage fräsch, så **PDF:en kan
aldrig visa kapitel** oavsett vad editorn visar. Cowork-fyndet "Erbjudandet lovar gruppering men
landar 'Ingen (platt lista)'" är symptomet: `buildCatalogPlan.js:114` räknar ut `groupBy` och
skriver det i sammanfattningen, men ingenting applicerar det.
→ *Användaren grupperar sin katalog i kapitel, exporterar, och PDF:en är en platt lista.*

Fix (specen `specs/kapitel-som-ankare-2026-08.md`, punkt 1): `useCatalogPageStore.grouping =
{ primaryRole, secondaryRole, showPrimaryImage, showSecondaryImage }` — nycklad på kolumnens
ROLL (`category-1`/`-2`, se `categoryColumns.js`), inte index. Persisteras, synkas, bärs i
delningslänken, läses av bare. `LayoutPanel.jsx:228–257` skriver dit; CatalogPage härleder
`groupBy` (index) ur rollerna. `buildCatalogPlan` applicerar sin `groupBy` så planen gör det
den lovar. **Additivt:** `grouping === undefined` = av, exakt som i dag — ingen befintlig
katalog får rubriker den inte bett om. Vakt: unit-test på roll→index-härledningen +
Playwright: gruppera → reload → rubriker kvar → `?bare=1` → samma rubriker.
Förutsättning för `chapter-scoped-layout` och `template-building-blocks-flip`; värd att göra
även om de aldrig byggs.

**LÖST 2026-08-26.** `src/lib/grouping.js` (rent lager, 10 test): `groupingToGroupBy` /
`groupByToGrouping` / `groupingFromHeaders`. CatalogPage är ETT seam — panelen och renderaren
talar fortfarande index, översättningen sker i en `useMemo` + en `useCallback`, LayoutPanel är
orörd. `applyCatalogPlan` skriver grupperingen när planen fann kategorikolumner, så dirigentens
löfte blir sant i katalogen och inte bara i kvittotexten.

🔑 **AVVIKELSE FRÅN SPECEN, och mätningen vände den.** Specen sa eget store-fält
(`useCatalogPageStore.grouping`). Men payload-vägarna är FYRA nycklar — specialPages, pageOrder,
documentStyles, overrides — och persist, loadCatalogState, delningslänken, moln-synken,
gäst-claimet, agent-snapshoten OCH `readActivePointers` (PDF-seeden) bär exakt dem. Ett femte
fält hade krävt ändring i var och en; den som glömdes hade blivit samma tysta tapp igen.
`documentStyles.grouping` rider med gratis. Mall-läckage är ingen risk: SaveAsTemplate kopierar
en allow-lista och `grouping` står inte i den (kapitelindelning är katalogens data, inte mallens
smak). Nyckeln är ROLLEN; en borttagen roll ger AV, aldrig en gissad ersättare.

VERIFIERAT (lokal dev :5003): gruppera → **2 kapitel** → omladdning → **2 kvar** (var 0);
sparad form `{primary:{role:'category-1'}}`. PDF-vägen simulerad som workern gör den (fräsch
localStorage, seedad med `produlog-catalog-pages` + `produlog-data`, `?bare=1`): **INOMHUS /
UTOMHUS renderas som kapitel — tidigare noll.** 378 unit-test gröna, bygget grönt.

SIDOFYND (eget kort värt att skriva): demo-rutten håller sin tabell BARA i minnet —
`produlog-data` på disk var en gammal Shopify-import medan skärmen visade Nordbrenn. En
PDF-export från demoläget seedar därför fel tabell. Samma familj som gästimport-fyndet 26/8,
men i seed-vägen.

---
id: chapter-scoped-layout
status: doing
priority: P2
tags: [engine, pagination, templates, architecture]
created: 2026-08-26
---
## Kapitel med egen layout — renderare och paginering per kategori, inte per dokument
Förutsättningen för `template-building-blocks-flip`. **Beslutet är skrivet och mätt i
`specs/kapitel-som-ankare-2026-08.md`** (kanonisk källa, 2026-08-26) — läs den före kod. Kort:

- **Kapitel = primärkategorins basvärde** (samma nyckel som `categoryImages`, kaskad via
  `renameCategoryValue`). Finns bara när gruppering är på → `grouping-is-document-data` först.
- **Stilen bor i `documentStyles.chapterStyles[värde]`**: formnycklar + sidmöbler (bg, marginal,
  `lifestyle*`), aldrig typsnitt/accent. Säkert från mall-läckage — `SaveAsTemplateModal`
  kopierar en allow-lista. Får Ångra, synk, delningslänk och bare gratis.
- **Motorn:** `splitByGroupHeaders` → per kapitel `effective = documentStyles ⊕ chapterStyles`
  → `pickRenderer(effective)`; EN `useChapterPagination` med ref-karta och N hidden
  mätcontainrar; `offsetTop`-vandringen lyfts ur `useCardPagination.js:87–131` till en ren,
  testad `chunkByVisualRows` (cards och grid delar den — i dag duplicerad).
- **Brytregeln:** ett kapitel vars form skiljer sig från föregående börjar på ny sida. Identisk
  form flyter ihop = dagens väg = nollregression (en katalog utan `chapterStyles` ska ge
  byte-identiska `pages`, vaktat med test).
- **Bonus:** miljöbild-zonens "konstant fotavtryck"-invariant gäller då per kapitel → Calles
  per-sida-önskan får svaret "per kapitel", och `page-scope-data-pages` löses utan sidankare.
- **Utanför v1:** tabell/editorial-kapitel, specialsidor mellan kapitel.

Grindar: design-lint-fixture med två kapitel i olika layout; 5 kapitel × olika layout paginerar
inom ± 20 % av i dag (mätt); TOC:ens sidkarta oförändrad. **Besluten (a)–(d): ✅ ALLA JA
(Calle 2026-08-26).**

**MOTORN LEVERERAD 2026-08-26** (steg 1–2; steg 3 = UI:t är flip-kortet).
- `src/lib/chunkByVisualRows.js` — sidbrytningen lyft ORDAGRANT ur
  `useCardPagination` (den låg duplicerad i grid-hooken, samma 45 rader i två
  filer). Nu ren, testbar med siffror, och körbar per körning. Båda hookarna
  använder den; design-lint 11/11 grön efter refaktorn = beteendet oförändrat.
- `src/lib/chapters.js` — kapitelmodellen. Nyckeln är `_chapterKey` som
  CatalogPage sätter till `categoryMetaKey(kolumn, basvärde)`: **samma nyckel som
  kategoribilder/-beskrivningar**, roll-baserad (`@category-1::Outdoor`) och
  kaskaderad av `renameCategoryValue`. Aldrig `categoryName` — den är den
  ÖVERSATTA etiketten, och en kapitelstil får inte försvinna för att katalogen
  visas på ett annat språk. `CHAPTER_STYLE_KEYS` är en allow-lista: form +
  sid-möbler, aldrig typsnitt/accent (testat att identitet inte kan smyga in).
- `useChapterPagination` — mäter per körning, aktiveras bara när
  `chapterStyles` finns och renderaren är cards/grid (beslut (c)).

🔑 **ENHETEN ÄR KÖRNINGEN, INTE KAPITLET — mitt första utkast var en regression.**
Att mäta varje kapitel för sig gör kapitelgränsen till en sidgräns, och då hade
VARJE grupperad katalog som finns i dag paginerat om sig: kapitel som nu flyter
ihop på en sida hade fått var sin, med halvtomma sidor som följd. En körning =
intilliggande kapitel med identisk form, mätta tillsammans. Utan `chapterStyles`
har alla kapitel samma form → EN körning → exakt dagens sidor. Nollregressionen
blev därmed strukturell i stället för en förhoppning.

VERIFIERAT LIVE (lokal dev :5003, Nordbrenn, gruppering på): kapitelstil
`{layout:'grid', cardsPerRow:3, productImageRatio:'1:1'}` på Outdoor →
Outdoor-sidan renderar **1:1** medan Indoor-sidorna är **2:3**, i samma dokument,
och kapitlet börjar på ny sida (brytregeln). Nyckelformen bevisad genom
uteslutning: bara den roll-baserade `@category-1::Outdoor` slår igenom. Borttagen
`chapterStyles` → sidorna **byte-identiska** med utgångsläget (4 datasidor,
2 kort, 0.67). 413 unit-test gröna (15 nya), bygget grönt, design-lint 11/11.

**GRINDARNA TAGNA 2026-08-26.** Ny fixture `nordbrenn-two-chapters` (fixturen kör
`?chapters=<json>` mot `DevCatalogFixture`, som seedar gruppering + kapitelstilar;
utan parametern beter den sig exakt som förut). Kostnadsmätning: **+11 %**
paginering med kapitelstilar mot utan (grinden var ± 20 %), snitt av tre körningar
efter uppvärmning.

🔑 **FIXTUREN HITTADE TVÅ KONTRASTFEL SOM VARIT OSYNLIGA SEDAN GRUPPERINGEN FANNS.**
Ingen fixture hade någonsin renderat en kapitelrubrik — grupperingen var UI-state,
så evals såg den aldrig. När den blev dokumentdata i dag exponerades:
1. **Kapitelrubrikens text valdes ur mallens rubrikfärg, inte mot sitt band.**
   `isLight(accent) ? headingColor : '#ffffff'` ger LJUS text på en MÖRK mall — och
   Luxury Noirs band är ljust: 2,72:1. Nu härledd mot bandet med `furnitureColor`.
2. **Beskrivningen dämpades med opacitet 0,7** och föll till 3,18:1 medan titeln i
   samma färg klarade sig. Samma "pigment, inte transparens"-fälla som `descOpacity`
   i mallarna. Dämpningen är nu pigment (`fadeToward` + kontrollerad mot bandet).
3. Och under dem: **`quietReadable` gav upp på en mellanton.** Bandet #c4814f
   (luminans 0,28) sa "mörk botten → gå mot vitt", men vitt når bara 3,18 där — så
   loopen tog slut och returnerade **vitt ändå**, alltså en färg som inte klarar
   kravet, från funktionen vars hela syfte är att klara det. Den provar nu andra
   polen (svart mot samma band = 6,6). Tre nya test vaktar polvalet.

🔑 **OCH EN FJÄRDE, HITTAD PÅ PROD MED RIKTIGA BILDER: keep-with-next var ett
löfte som inte gick att hålla.** Mätt live: editorial-kapitelrubrik MED
kategoribild = 589 px, kort = 555 px, användbar sidhöjd 1067. De kan alltså
aldrig samsas — men keep-with-next bar rubriken framåt till nästa sida, packade
den med samma omöjliga kort igen, och gjorde så varje varv: resultatet blev en
sida där korten stack ut **107 px utanför papperet**, utan att oversized-flaggan
tändes. Design-lint kunde inte se det: den blockerar alla icke-localhost-bilder
(hermetisk), så kategoribilden var aldrig med och rubriken blev kort. Nu får en
rubrik som inte ryms MED sin första produktrad en **egen öppningssida**, precis
som `full-page`-arketypen redan gör. Verifierat: rubriken ensam på sida 2, korten
följer, noll överspill; Outdoor-kapitlets lägre 1:1-kort ryms fortfarande med sin
rubrik. Tre nya test, varav ett som räknar om varje sidas höjd ur måtten.

KVAR: (a) sammanfogning av gränssidor — i dag börjar en ny körning alltid på ny
sida även om föregående sida hade plats (det ÄR brytregeln, men mät om en
halvtom sida vid gränsen stör i en riktig katalog); (b) tabell/editorial-kapitel
(beslut (c): mät behovet först); (c) UI:t = flip-chipsen i
`template-building-blocks-flip`; (d) **design-lint är blind för bild-höjder** —
den hermetiska bild-blockeringen gör att allt som beror på en laddad bilds
storlek (kategoribilder, hero-bilder i rubriker) mäts fel. Eget kort värt att
skriva: en fixture med en LOKAL bild i rätt proportioner.

---
id: ingest-identity-factors
status: todo
priority: P2
tags: [ingest, brand-ingest, cover, templates, design]
created: 2026-08-26
---
## URL-importen ska läsa av FLER identitetsfaktorer än färger och typsnitt
Calle 2026-08-26: "URL och brand-importer ska kunna anpassa alla färgval, marginaler mellan
items, fonter — mera identitetsfaktorer du kan komma på". I dag applicerar `applyDesignSpec` fyra
färger, två typsnitt och en logga. Men `coverSignals` MÄTER redan mer ur sajten (täthet,
whitespace, chroma, hörnradie, serif-andel) — signalerna finns, de landar bara inte i
katalogen. Faktorerna, i ordning efter hur säkert de går att läsa av:

1. **Täthet/marginaler** — whitespace-andelen i viewporten → `spacing` + rowGap/columnGap
   (identitetsaxeln "täthet" är i dag en formaxel; en luftig sajt ska ge en luftig katalog).
2. **Karaktär c** (handoffens formel: radie + serif + skuggmjukhet) → `imageStyle` rounded/square,
   `coverAccent` rule/tapered, mjuka vs skarpa omslagsobjekt. Redan definierad i runda 2.
3. **Bildbehandling** — chroma ≈ 0 på sajten OCH gråskaliga hero-bilder → `coverImageTreatment:
   'mono'` (Monochrome Lookbook-signalen). Färgglada produktbilder på vit sajt → 'none'.
4. **Namnbehandling** — sajten sätter rubriker i versaler + spärrning → `productNameTransform:
   'uppercase'` + `productNameSpacing`. Mätbart i DOM-proben (text-transform, letter-spacing).
5. **Typsnittspar** — inte bara "vilket" utan "vilken sort": grotesk+grotesk vs serif+sans styr
   vilken mallfamilj som föreslås (kall vs varm).
6. **Hierarki** — rubrik/brödtext-kvot på sajten → `typeHierarchy` flat/dramatic.

**GRANSKNING 2026-08-26 — de sex är inte samma sorts sak, och det ändrar var de landar.**
Faktor 1 (täthet) och 6 (hierarki) är FORMAXLAR — mallen äger dem, och `template-building-
blocks-flip` säger att en form-flip aldrig rör identiteten men också att identiteten inte får
skriva över formen. En luftig sajt ska därför inte skriva `rowGap` in i katalogen (då ligger
URL:en och mallen och slåss om samma nyckel), utan påverka **vilken mall matchern föreslår**:
luftig + låg chroma + grotesk → den kalla familjen; tät + hög kontrast → Swiss Index. Det är
runda 2:s matcher (`coverSignals.matchCompositions`) utökad från omslag till hela mallen.
Faktorerna 2–5 (karaktär c, mono, versaler, typsnittspar) är IDENTITET och landar i
documentStyles som i dag — och blir fält i källboken (`BRAND_FIELDS` utökas) så användaren
äger dem efter rättning. Panelen visar alla sex ("Vi läste av: luftigt · versaler · svartvitt"),
men bara fyra av dem är rättningsbara värden; de två andra är ett förslag ("passar den kalla
familjen — se mallar →"). Ingen VLM: DOM-proben i `capture-site` mäter dem. Regeln från
`template-neutral-family` gäller: neutral är ett svar. Gräns: en faktor som inte går att läsa
säkert föreslår inget (`confident`-grinden). Beror på: `ingest-interpretation-panel` skiva 2
(rättning) och identitetsbevarande mallbyte (punkt 3 i flip-kortet). Mäts: andel importer där
≥ 4 av 6 faktorer läses `confident`, andel av de fyra värdena användaren rättar (hög = dålig
avläsning), och andel som tar mallförslaget.

---
id: template-asymmetric-margin
status: todo
priority: P2
tags: [templates, cover, engine, design]
created: 2026-08-26
---
## Asymmetrisk marginal + vertikal text — Japanese Margins signatur (och spine-omslaget)
Japanese Margin är inskriven (mall 11) men renderar som ett symmetriskt tyst rutnät: signaturen —
en 52 mm tom vänstermarginal på varje sida med en vertikal överrad som enda invånare — kräver det
enda motortillägget i den kalla familjen (handoffens `_buildCost`, ärligt flaggat). Billigaste
vägen är INTE en ny marginalmodell: `LifestyleBand` (`src/lib/lifestyleBand.js`) reserverar redan
en kant med konstant fotavtryck på varje datasida, smalnar innehållsbredden och drar en hårlinje
mot innehållet — exakt fotavtrycket som behövs, och pagineringen förstår det redan. Det som
saknas: (1) ett `lifestyleSource: 'blank'` som renderar bandet som TOMT papper (ingen bild, ingen
panelfärg); (2) ett vertikalt textobjekt (writing-mode) som cover-/sidobjekt med rotation —
`kind:'text'` med `vertical: true`, flyttbart som allt annat; (3) runda 2:s `spine`-komposition
för omslaget (namnet längs kanten), som `cover-from-url-identity` ändå behöver. Med (1) blir
signaturen data (`lifestyleEnabled:true, lifestyleEdge:'left', lifestyleSize:0.25,
lifestyleSource:'blank'`) i stället för kod. Grind: DNA-galleriet ska visa
"asymmetrisk marginal" som eget uttryck; design-lint ska mäta att bandet är tomt (0 element).

---
id: template-category-header-rule
status: todo
priority: P3
tags: [templates, design, cleanup]
created: 2026-08-26
---
## `categoryHeaderStyle: 'rule'` — en hårlinje över kategorinamnet
Runda 3:s DNA-kort för Nordic Grid bad om `'rule'` (hårlinje som enda ornament). Motorn har
inline · banner · editorial · overlay · full-page; värdet föll tyst tillbaka på inline och är
översatt i mallfilen. Tillägget är litet (`CategoryHeader.jsx`: inline + 0,35 mm-linje i
`--text` med 50 % opacitet ovanför, samma linje som omslagets `hairline`-objekt) men ska mätas i
pagineringen (`useCardPagination` reserverar höjd per header-stil). Samma svep: Inspektorns
`fontSize`-golv 8 stoppar Japanese Margins 7 pt från att kunna återställas efter en ändring —
sänk golvet till 6 med varning under 7 (handoffens "warn below 7").

---
id: presentation-dispositions
status: doing
priority: P1
tags: [templates, design, engine, key]
created: 2026-08-26
---
## Dispositioner — verklighetsbaserade sätt att disponera en produktsida, oberoende av identitet
Calle 2026-08-26, efter att ha sett flip-chippen: "min grundtanke var att man kunde flippa
mellan olika sätt att presentera produkterna på … verklighetsbaserade typiska
katalogpresentationsdisponeringar, som hålls ihop av genomgående fonts osv … en annan templates
sätt att disponera ytan/produktinfon, brandstory-infon, med dividers osv, utan att tappa
grundidentiteten." Det de gamla Visual-presetsen (Cards/Grid/Editorial + Featured) var på väg
mot innan de blev siffror (per rad · etiketter) i layout-omskrivningen.

En DISPOSITION är ett namngivet, identitetsneutralt upplägg av en produktsida: vilken
renderare, hur många per rad, bildformat, var texten sitter, avdelare, om det finns
hjältekort/miljöbild-zon/spec-tabell. Den bär ALDRIG typsnitt, papper eller accent — det är
identiteten, och den är katalogens. Varje mall väljer EN disposition som default; användaren
byter per kapitel via flip-chippen ("Gör kapitlet mer →"), som då får en riktig kandidatkälla.

Bibliotek att bygga (ur de 19 referenskatalogerna, DNA-först som mallarna):
1. **Klassiskt rutnät** — 3-upp, 3:4, namn/pris/SKU-rad, hårlinje mellan rader. (finns ≈ cards)
2. **Lookbook** — 2-upp stor bild, tunn bildtextremsa under, ingen beskrivning. (finns ≈ grid)
3. **Uppslag** — en produkt, bild vänster 55 % / text höger. (finns = editorial)
4. **Hjälte + rutnät** — första produkten 2×2, resten 3-upp. (finns = featuredMode)
5. **Specifikationsblad** — hjältebild + spec-TABELL under (attribut i rader). NY renderare.
6. **Tillbehörsblock** — huvudprodukt + tillbehören i en rad under. (tillbehörssystemet finns)
7. **Miljö-uppslag** — miljöbild-zon vänster, produkter höger. (lifestyle-zonen finns)
8. **Provark** — 4-upp 1:1, minimal text, kategorirubrik inline. (finns ≈ cards minimal)

Sex av åtta är förinställningar av det som redan renderas — dispositionen är då DATA
(`src/data/dispositions.js`: id, namn, formnycklar, `_reference`). Två (5, 6) kräver
renderarjobb. Ordning: (a) dispositionsfilen + de sex som är data → flip-chippen läser den
i stället för mallarna (en rad i `chapterFlips.js`); (b) mallarna får `dispositionId` som
default; (c) 5 och 6 som egna renderare, mätta i design-lint. Grind: två dispositioner ska
skilja på ≥ 3 formaxlar (samma regel som chippen), annars är det en variant. Mät: andel
kataloger där minst ett kapitel byter disposition — det är hela beviset för att biblioteket
bär mer än "per rad".

**STEG (a) LEVERERAT 2026-08-26.** `src/data/dispositions.js` med sju upplägg (fem motorklara,
två märkta `engine:false` — visas som "kommer" i menyn, erbjuds inte). Vänstermenyn: under
Visual i `LayoutModeToggle` (Calles placering: "child-val under Visuals, inte relevant för
Tabell") — väljer upplägg för HELA katalogen och skriver `dispositionId` + formnycklar.
Inspektorn: flip-chippen läser samma bibliotek och visar dispositionens NAMN + vad den gör.
Verifierat live: Provark från menyn → 4-upp 1:1 katalogbrett, `dispositionId: contact-sheet`,
identitet orörd (Jost, accent, papper).

🔑 **GRINDEN FÄLLDE TRE AV MINA ÅTTA — och den tredje fällningen var den viktiga.**
(1) "Hjälte + rutnät" skilde två axlar från Klassiskt rutnät → en variant, inte ett upplägg;
rättad mot förlagorna (Tekla/Frama sätter hjälten i porträtt med mer luft) → fyra axlar.
(2) "Miljöuppslag" skilde två från Klassiskt rutnät → rättad → skilde två från Provark.
(3) Då sa siffran vad Calle redan sagt: **miljöbilden är inget upplägg, den är något man
LÄGGER TILL i ett upplägg** ("oh här skulle jag vilja lägga in en fin miljöbild"). Borttagen
som disposition; ortogonal i stället. En flip rör aldrig `lifestyle*` (testat), och
`closestDispositionId` ignorerar den så en katalog med miljöbild ändå ser sitt upplägg
markerat. Keynote-modellen: "infoga bild", inte "byt slide-layout". Sju kvar, alla ≥ 3 axlar
från varandra, vaktat i test.

Kontaktark för Calles smak (namn, urval, vilken renderare först):
`~/PA/Documents/Projekt/Produlog/Design/dispositions-contact-sheet.html`.
KVAR: (b) mallarna får `dispositionId` som default; (c) Specifikationsblad + Tillbehörsblock
som renderare, i den ordning Calle väljer; (d) design-lint-fixture per motorklart upplägg.

**Upptäckt (plg-grind):** Yta: chippen i Inspektorn vid vald kapitelrubrik (finns) + mallens
detaljvy visar sin default-disposition med namn. Gest: "Gör kapitlet mer →". Tänds när:
`categories.length >= 2 && !chapterStyleTouched`. Mäts: `template_flip {to: dispositionId}`.

**BESLUT Calle 2026-08-27 (kontaktarket):** de sju uppläggen och namnen (Klassiskt rutnät · Lookbook ·
Uppslag · Hjälte + rutnät · Provark · Specifikationsblad · Tillbehörsblock) är rätt — "vi kör på dom".
Renderare först: **Tillbehörsblock** (rekommendation, Calle: "ta det du rekommenderar") — datamodellen
finns redan (tillbehörssystemet LIVE 2026-07-09, Håkan-leadet), och det är det upplägg ingen konkurrent
har; Specifikationsblad därefter.

---
id: page-type-dispositions
status: doing
done: 2026-08-27 — STEG 1 BYGGT (Opus). `src/lib/pageLayouts.js` = ETT register: varje sidtyp
  deklarerar sin nyckel (`coverLayout`/`backLayout`/`brandLayout`/`seasonLayout`/`tocLayout`) och sina
  arketyper; `layoutOf()` bär kaskaden sida → mall → renderarens egen regel. Inspektorn renderar nu EN
  datastyrd väljare i stället för två hårdkodade listor + en if-sats — det var den beskrivningen som
  gjorde att bara två av fem sidtyper hade upplägg alls. Fyra nya arketyper, en per sidtyp:
  Innehåll REGISTER (två spalter, sidnummer före rubriken, inga radlinjer), Brand Story PORTRÄTT
  (bild vänster 48%, text höger — Aesop), Collection TYPLEDD (typ på papper, bilden visas inte men
  raderas ALDRIG), Baksida TYST (bara logotypen).
  🔑 BAKSIDAN DELADE `coverLayout` MED FRAMSIDAN — att välja omslagets arketyp bytte form på
  baksidan med. Egen nyckel nu, med regressionsvakt i unit.
  Mätt live (Chrome :9003, alla fem sidtyper påslagna): toc column-count auto→2; brand bildbredd
  100%→48%; season 1 bild→0; back fyra objekt→ETT (`pageLogo` ensam i DOM:en). Väljaren finns på alla
  fyra sidtyperna med rätt svenska etiketter. 8 unit + 495 totalt, 26 e2e, lint rent.
  Kontaktark för Calles smak (4 frågor):
  /Users/calpa/PA/Documents/Projekt/Produlog/Design/page-type-dispositions-contact-sheet.html
kvar: (2) upplägg-chip i SIDOR-rälsen; (3) resten av arketyperna (Bildindex, Manifest, Kolofon,
  Mosaik, Kontakt+QR) efter Calles smakbeslut; mallarna sätter ännu inga egna defaults per sidtyp
  (kaskaden finns, ingen mall använder den).
priority: P1
tags: [templates, design, inspector, cover, key]
created: 2026-08-26
---
## Upplägg per sidtyp — Innehåll, Brand Story, Collection, Baksida får arketyper som framsidan
Calle 2026-08-26: "vore häftigt med liknande ändra malldisposition för alla enskilda sidtyper
(Front page, Innehållsförteckning, Brand Story, Collection Page, Backpage) … utan att hela
katalog-templaten behöver ändras. Har vi eller kan vi möjliggöra detta? Var ska alternativen
leva?"

**Mätt:** framsidan HAR det redan. `coverLayout` väljs per sida i Inspektorn
(`elementBodies.jsx:174`, nio arketyper) och per-sida-valet vinner över mallens default
(`FrontCoverContent.jsx:58`: `pageColors.coverLayout || ds.coverLayout`). De fyra andra
sidtyperna har EN renderare var utan varianter. Men mekanismen är byggd: `FrontCoverContent`
löser sin arketyp genom en layout-TABELL (`L`), inte en renderare per variant. Samma tabell i
`TocAutoContent`, `BrandIntroContent`, `SeasonContent`, `BackCoverContent` ger dem varianter
till samma kostnad — det är data, inte motor.

**Var det lever — Keynote-regeln "där sidan är, är dess upplägg":**
- Produktsidor är MÅNGA → upplägget är master-nivå → vänstermenyn under Visual (finns);
  avvikelse per kapitel i Inspektorn (finns).
- Specialsidor är EN sida var → det finns inget "alla vs denna" att välja; sidan ÄR scopet
  → upplägget bor i **Inspektorn när sidan är markerad**, exakt som framsidans `coverLayout`
  i dag. Upptäckt centralt: varje specialsida i SIDOR-rälsen får ett upplägg-chip som öppnar
  SAMMA väljare (en komponent, två ingångar — mönstret från LayoutModeToggle).
- Mallen sätter default per sidtyp (`ds.tocLayout` / `brandLayout` / `seasonLayout` /
  `backLayout`, som `coverLayout` i dag); per-sida-valet (`page.layout`) vinner. Identiteten
  rörs aldrig — samma regel som produktuppläggen. Sparade helhetsmallar bär sidornas val
  (de ligger i `specialPages`, som redan följer med).

**Arketyper att bygga (DNA-först ur de 19 referenserna; grinden ≥ 3 skiljande drag):**
- Innehåll: *Lista* (finns) · *Register* (kapitel + sidor i två kolumner, numrerat) ·
  *Bildindex* (kategoribilder i rutnät med sidnummer).
- Brand Story: *Manifest* (stort citat, liten brödtext) · *Porträtt* (bild vänster, text
  höger — Aesop) · *Bildsatt* (full-bleed bild, textband) · *Kolofon* (litet textblock, mycket
  papper).
- Collection: *Hjälte* (bild + titel, finns) · *Typledd* (eyebrow/titel/beskrivning på
  papper) · *Mosaik* (3–4 produktbilder som collage + titel).
- Baksida: *Kontakt* (finns) · *Tyst* (bara logga) · *Kontakt + QR/återförsäljare*.
Framsidan: runda 2:s kompositioner via `cover-from-url-identity` — samma väljare.

Ordning: (1) `page.layout` + väljaren i Inspektorn för alla fyra typer, med EN ny arketyp var
(den mest efterfrågade: Register, Porträtt, Typledd, Tyst) → kontaktark för Calle; (2) rälsens
chip; (3) resten av arketyperna efter smakbeslut. Mät: andel kataloger där minst en
specialsida avviker från mallens default.

**Upptäckt (plg-grind):** Yta: Inspektorn vid markerad specialsida + upplägg-chip i
SIDOR-rälsen. Gest: "Byt upplägg →". Tänds när: `specialPages.<id>.enabled && !page.layout`.
Mäts: `page_layout_flip {pageType, from, to}`.

---
id: lifestyle-scope-chapter
status: todo
priority: P2
tags: [editor, inspector, ux, lifestyle]
created: 2026-08-26
---
## Miljöbild per kapitel — "Alla produktsidor | Detta kapitel", inte "denna sida"
Calle 2026-08-26: miljöbilden hamnar på samma plats på alla produktsidor; "detta måste kunna
aktiveras för enskilda önskade sidor, eller alla sidor men olika positioner … hela den delen
är alltid inom 'Product Pages – All' vilket blir motsägande."

Ärligt svar på ankaret: **"just den här sidan (#3)" är pagineringsfällan** — sida 3 byter
innehåll så fort en produkt läggs till (`scope-vocabulary-per-anchor`). Det stabila ankaret
är KAPITLET, och motorn stödjer det redan sedan `chapter-scoped-layout`: `lifestyle*` står i
`CHAPTER_STYLE_KEYS` och i geometri-signaturen, så ett kapitel med egen miljöbild börjar på
ny sida och håller sitt fotavtryck kapitlet ut. BILDEN varierar redan per sida (auto =
dominerande kategori); det som blir per kapitel är PLACERING och STORLEK.

UI: i LayoutPanels miljöbild-grupp en scope-växel **"Alla produktsidor | Detta kapitel"** som
visas när en kapitelrubrik är vald (samma mönster som `ScopeToggle` för roller, men för
sid-möbler). "Detta kapitel" skriver `chapterStyles[nyckel].lifestyle*`; "Alla" skriver som i
dag. Rubriken i Inspektorn ska säga vilket scope som är aktivt ("Miljöbild · Utomhus"), så
"Product Pages – All" slutar ljuga. Vill man ha en miljöbild på en unik plats i flödet är det
en FRI SIDA (kapitelöppnare) — ärligt mot hur tryck fungerar, och det får ett eget kort när
specialsidor mellan kapitel byggs.

---
id: color-variants-display
status: done
priority: P2
tags: [catalog, inspector, data, ux, dispositions, plg]
created: 2026-08-26
done: 2026-08-26 — SKIVA 1–3 BYGGDA (Opus), 452 unit-test gröna, lint rent, verifierat live på
  localhost:5003. (1) `src/lib/colorNames.js`: ~160 kuraterade sv/en färgnamn → hex,
  `resolveSwatch`/`swatchPlan`/`resolvableShare`, kvalificerar-strippning ("Sand melange",
  "Ljus beige"). Datat skrivs ALDRIG om. (2) Auto-detekt i `inferColumnTypes` (namn OCH
  ≥60% ritbara värden) + `<option value="colors">` i ColumnReviewStep + Maja-seeden fick
  typen. (3) Tre lägen `colorVariantsDisplay` = dots|named|text i ny `ColorVariants.jsx`
  (data-role="colorVariants", syskon till AccessoryStrip) + `ColorVariantsPanel.jsx` i
  Inspektorn + "Visa som" i LayoutPanel + `colorVariantsDisplay` i CHAPTER_STYLE_KEYS.
  MÄTT LIVE: Maja renderar 8 swatchar ur NAMN (Sand/Oat/Wheat/Clay/Pebble/Ember/Bone);
  6 av 7 hade varit tomma cirklar före. Kontaktark:
  /Users/calpa/PA/Documents/Projekt/Produlog/Design/color-variants-contact-sheet.html
kvar: Calles smakbeslut (default-läge per mallfamilj? "Finns i:"-formuleringen? lexikonets
  toner?) + kortet `color-variant-images` nedan.
---
## Färgvarianter som TILLÄGG med visningslägen — syskon till tillbehörsblocket, och två datahål som går före
Calle 2026-08-26 (kontaktarks-reflektion): tillbehörsblocket är "superbra funktionalitet/backend …
snygg snabb presentation av tillbehörsprodukter"; "kanske har vi eller borde ha liknande
alternativa lösningar för att visa upp Färg-alternativ? Vi har väl dom mindre cirklarna."

**Mätt 2026-08-26 (Fable, ej härlett):**
- Cirklarna finns: `ColorChips.jsx` renderar från en kolumn av typ `colors` i Cards/Grid/Table;
  reglage i LayoutPanel: på/av, prick/kvadrat, storlek 7–20, plats under-text/under-bild.
  Dokumentbrett — INTE i `CHAPTER_STYLE_KEYS` (kan inte avvika per kapitel, till skillnad från
  `accessoriesDisplay` som står där).
- **Datahål 1 — förmågan finns inte för riktiga användare.** `inferColumnTypes` sätter ALDRIG
  typen `colors`; regexen `/color|colour|färg/` där sätter BILD-rollen `variant`, inte
  kolumntypen. Typen väljs bara manuellt i ColumnHeaderMenu. Maja-seeden har `Color` som
  `text` → inga prickar ens i demon; bara Nordbrenn visar dem, och den är handsatt. PLG-grinden:
  en förmåga utan upptäckt finns inte.
- **Datahål 2 — namn blir osynliga prickar.** `parseColors` skickar cellvärdet rakt in i
  `backgroundColor`. Mätt i Chrome (`CSS.supports('color', …)`): navy/beige/olive/ivory JA;
  **sand, oat, charcoal, sage, terracotta, moss, rust, camel, bone, ecru, graphite, stone,
  forest, cream = NEJ** → tom cirkel med kant. Nordbrenn-seeden skriver hex (`#c4814f`) och
  ljuger därför om hur det fungerar: riktiga varumärken skriver "Sand, Ecru", aldrig hex.
- Bildrollen `variant` samlas in (mappnamn "färger/varianter" → `variant`, AI-analysen kan sätta
  den) men INGEN katalogrenderare läser den. Per-färg-foton ligger i biblioteket och visas aldrig.
- Ingen "variant-som-rader"-modell finns; `variantOf` är KOLUMNER (språk). En produkt i fem
  färger är i dag antingen fem rader eller en rad + färgkolumn — kortet tar bara det senare.

**Modellbeslutet (dispositionsmodellen, `project_dispositions_model`):** färgvarianter är ett
**TILLÄGG på produktobjektet**, inte ett upplägg — exakt som tillbehörsblocket och miljöbilden.
Det komponeras ovanpå vilket upplägg som helst; en flip rör det aldrig; i Specifikationsbladet
blir det en rad i attribut-tabellen. Rätt form är därför `AccessoryDisplayPanel`-mönstret:
EN dokumentbred "visa som"-väljare + samma block klickbart på canvasen (`data-role="colorVariants"`).
Det ger produkten en uppsättning tilläggs-slots (tillbehör · färger · senare storlekar) med samma
panel, samma vokabulär för Kaisa, samma allow-lista i `chapters.js`.

**Ordning (data före form — annars renderar lägena tomma cirklar snyggare):**
1. **Färglexikon** `src/lib/colorNames.js`: kuraterad karta sv/en mode-/inredningsnamn →
   hex (~150: sand, ecru, oat, charcoal, terracotta, mossgrön, benvit …), `resolveSwatch(token)`
   → `{hex, label}` eller `{hex:null, label}`. Ärlig reserv: **kan namnet inte lösas visas
   NAMNET, aldrig en tom cirkel.** Cellvärdet skrivs aldrig om (datat förblir "Sand").
2. **Auto-detekt** i `inferColumnTypes`: kolumnnamn `färg|färger|color|colour|colours|kulör`
   + ≥ 60 % av cellerna löses av lexikonet eller är hex → `type: 'colors'` (confidence high).
   Maja-seeden får typen så demon visar förmågan. Kolumndoktorn (Kaisa) föreslår typen när
   namnet matchar men cellerna inte gör det.
3. **Visningslägen** `ds.colorVariantsDisplay`, kandidater att MÄTA mot de 19 referenserna
   innan de låses (DNA först, grinden ≥ 3 skiljande drag, `feedback_catalog_design`):
   `dots` (finns) · `named` (prick + namn: "● Sand ● Ecru" — HAY/Tekla-mönstret) ·
   `thumbs` (miniatyr per färg ur bildrollen `variant`, reserv = prick) · `text` ("Finns i:
   Sand, Ecru" — för kalla familjen där prickar bryter tystnaden) · `spec` (rad i
   Specifikationsbladets tabell — bara när den dispositionen finns). Rubrik-toggle som
   tillbehören ("Färger"/"Colours", i18n-default). Lägg `colorVariants*` i `CHAPTER_STYLE_KEYS`
   så ett kapitel kan avvika, samma som `accessoriesDisplay`.
4. Kontaktark för Calle med de fem lägena på Nordbrenn + Maja (riktiga namn, inte hex) →
   smakbeslut → sedan bygg. Tillbehörsblocket + färgerna i SAMMA kort på arket, så syskonskapet syns.

**Skyddsräcke:** additivt — ny kolumntyp-inferens rör inte befintliga kataloger (typen sätts vid
import/Kolumndoktor, aldrig retroaktivt tyst); `dots` förblir default så inget byter utseende.

**Upptäckt (plg-grind):** Yta: LayoutPanel-gruppen "Färgvarianter" + klick på blocket i canvasen
→ Inspektorn. Gest: "Visa som →" + "Vi läste av: 'Färg' är en färgkolumn" i tolkningspanelen
vid import. Tänds när: `headers.some(type==='colors') && !ds.colorVariantsDisplay`. Mäts:
`color_variants_display {from, to}` + andel importer där en färgkolumn auto-detekterades.
Framgång: andel kataloger med färgkolumn som visar varianter (i dag ≈ 0 utanför Nordbrenn).

**🔑 PREMISS SOM FÖLL (min egen, mätt 2026-08-26):** kortet lovade ett `thumbs`-läge
(miniatyr per färg ur bildrollen `variant`). `useImageLookup` är
`Map(roll → Map(sku → ETT src))` — det finns EN variantbild per produkt, inte en per färg.
Läget hade visat samma bild bredvid varje färgnamn. Struket ur v1, eget kort nedan.
Sidofynd i samma svep: `<select>` i ColumnReviewStep saknade `colors`-option, så en
auto-detekterad färgkolumn hade VISAT "Text" medan beslutet var `colors` — exakt samma
tysta lögn som valuta-väljaren hade (inferColumnTypes.js:36–44). Åtgärdat i samma commit.

---
id: field-drag-arms-ingest
status: done
priority: P1
tags: [catalog, dnd, ingest, bug]
created: 2026-08-26
done: 2026-08-26 — `src/lib/dragTypes.js` (`INTERNAL_DRAG_TYPE` + `isIngestableDrag`),
  märket sätts FÖRST i useFieldDrag:s onDragStart, BrandIngestOverlay delegerar sin
  `dragHasPayload` dit. 8 unit-test. Verifierat live: URL-drop tänder fortfarande
  tolkningen, fältdrag gör det inte.
---
## Att flytta ett fält tände URL-tolkningen — internt drag såg ut som en import
Calle 2026-08-26, som en farhåga: "viktigt att det inte tolkas som att man ska aktivera
tolknings drop (URL eller mapp) när man egentligen försöker flytta runt positionering av
aktiverade bilder/kolumner." **Farhågan var redan verklighet, mätt samma dag.**

`BrandIngestOverlay` lyssnar på `drop` för HELA fönstret (så att en CSV/mapp/butiks-URL kan
släppas var som helst). Dess `dragHasPayload` sa ja till allt som bar `text/plain` — och
`useFieldDrag` sätter `text/plain` med flit, för Firefox vägrar starta ett drag utan
textnyttolast (kommentaren stod i koden sedan den skrevs). Alltså: **så fort man tog tag i
fältgreppet tändes "släpp för att tolka"-läget**, och ett släpp som missade fältet gick till
overlayen → `classifyDrop({files: [], text: "3"})` → import-fel. Appen trodde att användaren
importerade en länk när hon möblerade om ett kort.

Mätt i Chrome: `dragenter` med bara `text/plain` → overlayens copy ("Släpp", "länk") tändes.
Ett interntdrag sätter exakt den typen.

**FÖLJDFIX 2026-08-26 (Calle rapporterade från LIVE att sidan FORTFARANDE blurrades):** märket räckte inte. Han drog i TEXTEN, inte i greppet — webbläsaren startar då sitt EGET text-drag (text/plain + text/html) som ingen av våra handlers hann märka. Bred spärr tillagd: BrandIngestOverlay lyssnar på dragstart/dragend i capture-fas och behandlar allt drag som BÖRJAT i dokumentet som internt. Ett yttre släpp (fil, mapp, länk) föregås aldrig av ett dragstart hos oss. 🔑 Lärdom: att märka de drag VI startar täcker bara de drag vi kommer på att märka; att fråga "började det här hos oss?" täcker alla. Verifierat: text-drag tyst, CSV från Finder tolkas fortfarande.

**Ursprunglig fix:** privat MIME-typ `application/x-produlog-internal` som varje internt drag sätter
FÖRST; `isIngestableDrag` kollar märket före nyttolasten och returnerar false för allt som
bär det. Bildbibliotekets `application/x-catalog-asset` var redan privat och gick fri —
fältdraget var den enda boven (mätt: bara två `setData`-anrop finns i hela src/).
Regeln bor i `lib/dragTypes` bredvid den som SÄTTER typerna, så de inte kan glida isär.
Nytt internt drag → sätt märket först.

---
id: table-column-drag
status: done
priority: P2
tags: [catalog, dnd, table, ux]
created: 2026-08-26
done: 2026-08-26 — kolumnrubrikerna i tabell-läget bär nu samma grepp som kortens fält
  (useFieldDrag i PreviewTable, onReorderColumn genom DocumentPreview). Ordningen skrivs till
  catalogSelectedColumns — tabellens egen sanning och samma väg som vänstermenyns kolumnlista.
  Vakt: andra testet i tests/e2e/field-grip-drag.spec.js (byter till Table via UI, riktigt
  musdrag på rubriken). A/B: med hooken inert faller testet.
---
## Kolumner gick inte att flytta i tabell-läget — det fanns inget drag alls på canvasen
Calle 2026-08-26, sekunden efter att kortens grepp börjat fungera: "däremot verkar jag inte
kunna flytta om kolumner i Table läge". Mätt: useFieldDrag satt bara i PreviewCards och
PreviewGrid; PreviewTable hade varken hook, draggable eller onDragStart. Enda vägen var att dra
i vänstermenyns kolumnlista. Tabellens ordning är dessutom en ANNAN källa än kortens
(catalogSelectedColumns vs cardFieldOrder), så flytten måste skriva dit — annars hade
vänstermenyn och katalogen sagt olika saker om samma kolumn.

---
id: field-grip-discoverability
status: done
priority: P2
tags: [catalog, dnd, plg, ux]
created: 2026-08-26
done: 2026-08-26 — TVÅ rotorsaker, ingen av dem den kortet gissade. (1) KLIPPT: fälten klampar
  texten med overflow:hidden + line-clamp, och greppet i marginalen UTANFÖR fältets box klipptes
  bort helt — fanns i DOM, räknades som synligt, gick inte att träffa (elementFromPoint vid dess
  egen mitt gav fältets förälder). Fix: useFieldDrag släpper klippningen på det HOVRADE fältet.
  Uppmätt säkert: boxhöjd identisk hidden/visible (13→13, 26→26), text spiller inte — klampningen
  sköts av -webkit-box, inte overflow; mätpasset är inert. (2) UNDER SCROLLSTARTEN: canvasen är
  flex-col items-center; är sidan bredare än utrymmet (1280 px: panel 348 + sida 794 + inspektor-
  reserv) spiller den lika åt båda håll och vänstra delen ligger FÖRE scrollstarten, klippt av
  overflow-auto — första kolumnens kant vid x=304 när canvasen börjar vid 348. Fix: align-items
  'safe center' i DocumentPreview. Dessutom: text-drag i fältet startade webbläsarens egen
  textmarkering (blå överstrykning i Calles skärmbild) — user-select:none + dragstart avbryts.
  Greppet: högerkant exakt på fältets vänsterkant, pill med kontrastbakgrund, hela radhöjden.
  VAKT: tests/e2e/field-grip-drag.spec.js — riktigt musdrag (page.mouse, koordinater ur sidan,
  aldrig boundingBox), ordningen ändras på ALLA kort, ingen import-overlay, ingen markering.
  A/B: med klippningen tillbaka faller testet på exakt fyndet.
  🔑 Fyra hypoteser föll på vägen: 3 px-glappet (verkligt men sekundärt), hover-racet,
  sidopanelen (Playwrights boundingBox var 70 px fel pga zoom/viewport — 1280 vs 1440), och
  "täckt" (det var klippt). Ingen syntes i koden; alla krävde hit-testing i DOM:en.
---
## Fältgreppet fungerar — men ingen hittar det (Calle hittade det inte)
Calle 2026-08-26: "jag verkar inte kunna dra n droppa kolumner eller enskilda data fält
direkt i katalogen? nu påstår vi det i en helper ruta, så viktigt att det faktiskt funkar
också..!"

**Mätt: förmågan FUNGERAR.** `useFieldDrag` är inkopplad hela vägen (CatalogPage →
DocumentPreview → PreviewCards/PreviewGrid), greppet renderas vid hover och är `draggable`
(verifierat i DOM: `⠿`, draggable=true). PLG-rutan lovar rätt sak: "Dra ett fält på ett kort
för att ändra ordningen på alla kort · Håll över ett fält och ta tag i greppet."

**Ändå misslyckades Calle.** Tre skäl, i fallande ordning:
1. ~~Tolkningen kapade draget~~ — ✅ löst av `field-drag-arms-ingest`. Detta var det som
   gjorde ett lyckat försök till ett *fel*, och räcker antagligen ensamt som förklaring.
2. **Greppet är 12×12 px och sitter `left: -15`, alltså UTANFÖR fältet.** Man måste hovra
   texten men sikta bredvid den. Ingen hover-yta binder ihop de två.
3. **Ingen vilo-affordans.** Inget säger att fält går att flytta förrän man råkar hovra rätt.

Förslag (ej byggt, kräver mätning mot pagineringen — greppet får ALDRIG ta layoutplats,
se useFieldDrag:s regel 2): större träffyta via `::before` (padding utan layoutpåverkan),
cursor:grab på hela fältet vid hover, och en engångs-coachmark på första katalogen.
Mät: andel sessioner där ett fältdrag PÅBÖRJAS (dragstart), inte bara fullföljs.

---
id: drag-column-into-catalog
status: todo
priority: P2
tags: [catalog, dnd, data, ux, idea]
created: 2026-08-26
---
## Dra en KOLUMN från datat in i katalogen — lägga till, inte bara ordna om
Det Calle beskrev 2026-08-26 ("dra n droppa kolumner … direkt i katalogen") finns INTE.
`useFieldDrag` ordnar om fält som redan är valda; att TILLFÖRA ett fält går bara via
Kolumner-väljaren i vänstermenyn. Skillnaden är hela gesten: han ville lägga till "Material"
på korten genom att dra den dit, inte leta upp en kryssruta.

Vad som krävs: en drag-källa på kolumnhuvudena (Data-ytan + Kolumner-listan) som bär
`{ headerId }` under en privat typ (`application/x-produlog-column`, se `dragTypes.js` —
märket gör att tolkningen håller sig undan gratis), och en drop-zon på kortet som infogar
kolumnen i `catalogSelectedColumns` på den position man släpper. Motorn finns:
`reorderCardFields` räknar redan om ordningen, och `onReorderField` är inkopplad.
Öppen fråga: vad händer när man drar en BILD-kolumn på ett kort som redan har hjältebild
(hård regel: en hjälte per kort) — troligen ska den bli miljöbild eller avvisas synligt.
Mät: andel kataloger där minst ett fält lagts till via drag i stället för via kryssrutan.

---
id: edit-column-title-from-catalog
status: todo
priority: P2
tags: [catalog, inspector, data, ux, idea]
created: 2026-08-26
---
## Byt kolumnnamn direkt i katalogen — som datavärden redan går att ändra
Calle 2026-08-26: "precis som man kan ändra Data värden direkt från inspectorn, kunna göra
det samma när man klickar på kolumn titlar i katalogen, ifall man inser att man vill ändra
en sådan, utan att gå till Data tabell sidan."

Bitarna finns redan: kolumnrubriken ÄR ett eget objekt sedan objektkontraktet
(`data-role="tableColumnHeader"`, kort `objektkontraktet`), Inspektorn har redan ett
Data-läge (`DataModeBody`, `dataModeAvailable`) som skriver produktvärden, och kolumnnamn är
FRIA sedan `role-based-category-detection` (namnlåset borta — nycklarna är roll-baserade, så
en omdöpning kaskaderar utan att något går sönder). Kortet är alltså att koppla ihop dem:
markerad `tableColumnHeader` → Data-fliken visar rubrikens text → skrivning går via
`useTableStore`s befintliga rename-action, inte en ny väg.

Skyddsräcke: samma som datavärdena — skriv bara via publika store-actions, och låt
omdöpningen kaskadera precis som den gör från Data-ytan (annars uppstår två sanningar om
vad kolumnen heter). Gäller kort-layouternas fältetiketter också, inte bara tabell-läget.

---
id: color-lexicon-user-overrides
status: todo
priority: P2
tags: [catalog, inspector, data, ux, brand]
created: 2026-08-26
---
## Användaren äger sina färger — eget namn och egen ton, inte vårt lexikon
Calle 2026-08-26 om lexikonets toner: "i slutändan ska väl användarna styra själva exakt hur
det ska vara? namn och kunna justera färgton."

Han har rätt, och det är hela vallgraven i miniatyr: vårt lexikon är en bra GISSNING, men
"Sand" hos Maja är inte "Sand" hos ett annat varumärke. I dag är `LEXICON` i
`src/lib/colorNames.js` hårdkodad — `resolveSwatch` konsulterar bara den.

**Modellen (samma som källboken):** en per-varumärke-karta `brandColorLexicon`
(normaliserat namn → hex) som slås upp FÖRE det inbyggda lexikonet. `resolveSwatch` tar
emot den som argument i stället för att läsa en global, så funktionen förblir ren och
testbar. Användarens värde vinner alltid; vårt lexikon är reserven; den ärliga texten är
sista utvägen. Datat i tabellen skrivs fortfarande aldrig om.

**Ytan:** klicka en färgprick i katalogen → Inspektorn visar just den färgen med namn +
ColorField (kanon sedan 2026-07-14) → ändringen gäller alla produkter som har det ordet.
Det gör pricken till ett eget markerbart objekt, inte bara en punkt i ett block — samma steg
objektkontraktet tog för överrad/avdelare/kolumnrubrik. Nås även från en lista "Färger i den
här katalogen" så man kan justera alla på ett ställe.

**Bonus som faller ut gratis:** listan visar vilka ord vi INTE kunde lösa (de som i dag
renderas som text), vilket gör den ärliga reserven till en uppmaning i stället för en brist
— "vi vet inte vad Regnbågsskimmer är, visa oss."
Mät: andel kataloger med minst en egen färgdefinition; andel oupplösta ord som får en.

---
id: color-variant-images
status: todo
priority: P3
tags: [catalog, images, data, idea]
created: 2026-08-26
---
## En bild per färg — kopplingen som `thumbs`-läget saknade
Ur `color-variants-display`: miniatyr-per-färg föll på att bildbiblioteket bara känner
`(sku, roll) → EN bild`. För att visa Sand-varianten bredvid ordet "Sand" krävs en koppling
färgnamn → bild. Tre vägar, i ökande kostnad:
1. **Filnamnskonvention** i mapp-intaget: `ML-101-sand.jpg` → suffixet matchas mot
   färgkolumnens tokens (`normalizeColorToken` finns redan i `colorNames.js`). Billigast,
   och mappdörren läser redan filnamn för SKU.
2. **Egen kolumn** `Färgbilder` med kommaseparerade URL:er i samma ordning som `Färg`.
   Ärligt men ömtåligt: två listor som måste hålla takten.
3. **Bildtagg per färg** i biblioteket (`tags.colors: ['sand']`), som SKU/kategori redan
   fungerar. Dyrast, men den enda som överlever att någon sorterar om färgkolumnen.
Först när kopplingen finns är `thumbs` ett ärligt läge — dessförinnan visar det samma bild
sju gånger. Mät: andel produkter med färgkolumn som har ≥ 1 matchad färgbild.

---
id: ingest-cloud-folders
status: todo
priority: P3
tags: [ingest, integrations, google-drive, dropbox, idea]
created: 2026-08-26
---
## Google Drive + Dropbox som mapp-källor — samma manifest som mapp-dörren
`ingestFolder.js` tar redan ett rent manifest (fil-lista + blobs via `readDroppedItems`/
`readDirectoryFileList`) och gör resten: klassar tabell/bilder, härleder kategorier ur mappträdet,
länkar bild↔SKU. En Google Drive Picker eller Dropbox Chooser som producerar SAMMA manifest kopplar
rakt in i `buildIngestPlan` → noll ny datamodell, noll ny motor. Kostnaden är administrationen:
OAuth-app hos Google (Picker API + drive.file-scope, verifieringsprocess för publik app) och en
Dropbox-app (Chooser är enklast, kräver bara app-key). Byggs EFTER `ingest-source-provenance` så
att en Drive-mapp blir en källa i källboken (`kind:'drive'`), inte ännu en överskrivare.

Öppet: (a) bara engångshämtning i skiva 1 — "synka när mappen ändras" är ett eget kort och kräver
server-side tokens; (b) stora bildmappar: hämta tumnaglar först, fulla bilder vid behov (Drive ger
`thumbnailLink`); (c) räkna mot samma gästkvot som URL-importen.

**Upptäckt (plg-grind):**
- Yta: UnifiedDoor (första skärmen) får två ikoner bredvid "släpp en mapp": Drive, Dropbox.
- Gest: "Välj mappen med dina produktbilder och ditt ark."
- Tänds när: `rows === 0 || images === 0`
- Mäts: `plg_card {capability:'cloud-folder', action:'tried', slot:'door'}` + befintligt `data_imported {source:'drive'|'dropbox'}`.

---
---
id: capture-site-domstyles-empty
status: todo
priority: P2
tags: [bug, brand-ingest, capture-site, cloudflare]
created: 2026-08-20
---
## ✅ LÖST 2026-08-20 (f6a8a07) — capture-site: DOM ground-truth (domStyles) returnerade {} i prod
ROTORSAK: inte closure/timing. CF:s Pages-build (esbuild `keepNames`) lindar varje namngiven funktions/arrow-expression i en `__name(...)`-wrapper. Den wrappern är en modul-scope-binding i Workern och finns INTE inne i webbläsarsidan. Den gamla `page.evaluate(fn)`-bodyn hade inre namngivna const-arrow-hjälpare (`toHex`/`firstFamily`/`cs`/`pick`) → hela evaluaten kastade `ReferenceError: __name` på VARJE sajt, och den tysta `.catch(() => ({}))` svalde det → `domStyles` alltid `{}`. Syster-fn `render-pdf.js` slapp för att dess evaluate-body är en enkel arrow utan inre hjälpare.
FIX: (1) skicka in-page-proben som en STRÄNG i stället för funktions-literal (ogenomtränglig för bundlern → ingen `__name`-injektion), (2) icke-tyst catch → returnerar `{ __error }` i stället för omöjligt-att-skilja tomt objekt, (3) inga backticks/`${}`/optional-chaining i strängen så yttre template-literalen inte interpolerar.
VERIFIERAT LIVE (prod f6a8a07): tailwindcss.com → `{headingFont:"inter", textColor:"#000000", accentColor:"#000000", bgColor:"#ffffff"}`; aesop.com → `{headingFont:"system-ui", headingColor:"#313131", textColor:"#313131", accentColor:"#0000ee"}`. Riktiga per-sajt-läsningar, `__error` (none). 0-token-ground-truth-vägen ("DOM ground-truth wins") är nu aktiv i prod. (Notis: CF Browser Rendering har låg samtidighets-rate-limit → 429 "Unable to create new browser" vid snabba upprepade anrop; sprid ut capture-anrop.)

## ✅ LÖST 2026-08-21 (verifierat live på lokal dev; ej deployad än) — URL-ingest: design-ändringar går inte att ångra (Cowork-fynd 2, allvarligt)
ROTORSAK (djupare än rapporten trodde): det finns TVÅ parallella undo-system. (1) Toolbar-knappen använder `useUndoRedo`-hooken (CatalogPage.jsx:67) vars `getState` FÅNGAR `documentStyles` — men matas bara av hookens egen `snapshot` (via `onSnapshot`-props till inspector). (2) Storens `_undoStack` (useCatalogPageStore.snapshot/undo) fångar INTE `documentStyles` och matas av `store.snapshot()` — som ingesten (`applyDesignSpec`) och usePageEditors Cmd+Z använder. De två stackarna är frånkopplade → ingesten pushade en store-snapshot som toolbar-knappen aldrig såg → knappen förblev disabled. Dessutom bor `brandColors` i useProfileStore, HELT utanför båda stackarna.
FIX (additiv, riktad): `applyDesignSpec` fångar nu ett komplett before-state (documentStyles + brandColors, båda stores) och returnerar det som `undo`; ny export `restoreDesignSnapshot(undo)` återställer båda i EN gest. `BrandIngestOverlay`:s ResultToast visar en **"Ångra stilmatchning"**-knapp för design-resultat (applyDesign/captureUrl/ingestBoth) som lever i 12 s (vs 6 s), + "Ångrat"-kvitto. Löser den läskigaste Vanessa-stunden ("släppte en URL och katalogen bytte skepnad utan väg tillbaka") utan att röra tvåstacks-röran. Bygg + lint grönt.
VERIFIERAT LIVE (lokal dev :5003, /demo/catalog, capture-site-svaret mockat via fetch-override): släpp URL → dialog → "Match my website's look" → cover-titel Lora→Playfair Display (ingest applicerad); "Undo style match"-knappen dök upp i toasten; klick → cover-titel Playfair→Lora (återställd). `ingestChangedFont:true`, `undoRevertedFont:true`. documentStyles-vägen bevisad end-to-end; brandColors använder identiskt capture-and-restore-mönster. KVAR: deploy till prod (buntas med nästa). Se separat kort om att förena de två undo-systemen. Släkt med [[brandIngest]].

## Förena de TVÅ parallella undo-systemen (upptäckt 2026-08-21, P2 arkitektur)
Under URL-ingest-undo-fixen hittades att appen har två frånkopplade undo-stackar: (1) `useUndoRedo`-hooken (CatalogPage.jsx:67) som driver toolbar-knappen + en global Cmd+Z-lyssnare, fångar `{specialPages, pageOrder, documentStyles, overrides}`, matas av `onSnapshot`-props; (2) storens `_undoStack` (useCatalogPageStore.snapshot/undo/redo) som fångar `{specialPages, pageOrder, _nextId, overrides}` UTAN documentStyles, matas av `store.snapshot()` och konsumeras av usePageEditors EGNA Cmd+Z-lyssnare (usePageEditor.js:185). Konsekvenser: (a) samma Cmd+Z hanteras av TVÅ keydown-lyssnare (hooken + usePageEditor) → risk för dubbel-undo/konflikt; (b) interna store-ops (CatalogPage.jsx:380/425/454/465…, applyProposals, brandIngest) pushar till stack 2 som toolbar-knappen aldrig ser; (c) inget av systemen når `brandColors` (useProfileStore). RISK: manuella stiländringar via kontroller som INTE råkar wire:a hookens `onSnapshot` blir icke-ångerbara (Cowork-rapportens "RUBRIK 32→30 inte ångerbar"). FÖRSLAG: EN historik-källa. Antingen (i) låt storens `_undoStack` bli kanon (lägg documentStyles + valfritt brandColors i snapshot/undo/redo, ta bort hooken, EN keydown-lyssnare, toolbar läser store-canUndo), eller (ii) låt hooken vara kanon och dirigera alla `store.snapshot()`-anrop dit via en registry. Alt (i) är renast men rör fler filer → planera + verifiera noga (additivt skyddsräcke).
## ✅ LÖST 2026-08-21 (verifierat live på lokal dev) — Kaisa-chatten fångar inte URL:er + ingen paste-lyssnare (Cowork-fynd 3, skav)
Cowork 2026-08-20: en URL i Kaisa-chatten fick svaret "inte relaterat till din produktkatalog"; vanlig Cmd+V var som helst triggade inget (bara en `drop`-lyssnare fanns).
FIX: (a) `AssistantWidget.send()` fångar nu en URL i chatt-text FÖRE routern → visar samma in-chatt-ingest-valskort (captureUrl). (b) Ny window `paste`-lyssnare i `BrandIngestOverlay` (bredvid `drop`) öppnar ingest-dialogen för en klistrad URL eller bild var som helst utom i textfält. Delad `urlFromText(text)`-helper (classifyDrop.js) normaliserar bara domäner MED känd TLD → förkortningar som "t.ex"/"bl.a"/"3.5" och meningar hijackas aldrig.
VERIFIERAT LIVE (lokal dev): klistra `https://aesop.com` på sidan → ingest-dialogen "aesop.com · want your catalog to match its look?" öppnas. urlFromText: `aesop.com`/`byredo.com/en`/`www.byredo.com` → normaliseras; `t.ex`/`bl.a`/`m.m`/`3.5`/meningar → null (triggar ej). Bygg + lint grönt.

## ✅ LÖST 2026-08-21 (verifierat live på lokal dev) — Brand-ingest färg-heuristik: nedprioritera länk-blå + white-on-white (Cowork-fynd 5, skav)
Cowork 2026-08-20: aesop-ingesten gav ACCENT = ren länk-blå `#0000EE` (DOM:ens default-länkfärg); byredo gav vit-på-vit accent (osynlig). DOM-färger vann ovillkorligt i `captureSiteDesign`.
FIX: ny `cleanCapturedAccent(hex)`-grind (speglar font-loadable-grinden) nollar en DOM-accent som är (1) ostylad-länk-blå (r<60, g<60, b>170 → #0000EE/#0000FF och nära) eller (2) (nära-)vit (alla kanaler ≥240) → VLM:ens tasteful accent vinner i stället. Gäller ENDAST accent (bg/text kan legitimt vara vit/blå); icke-hex (rgb()/namn) lämnas orört.
VERIFIERAT LIVE (funktionellt test av exporterad `captureSiteDesign` via import): `#0000EE` → droppad (→#333333-fallback), `#fefefe` → droppad, riktig brand `#8B0000` → bevarad. Bygg + lint grönt. (bg-vit-vs-VLM-off-white lämnades medvetet — ren vit bakgrund är extremt vanlig och korrekt; för hög regressionsrisk att gala.)

## ✅ LÖST 2026-08-21 (build+läs-verifierat; ej drivet live) — Design-panelen: småskav i typsnitts-dropdown + sifferfält (Cowork-fynd 6, skav)
Cowork 2026-08-20: (1) typsnitts-dropdownen öppnades alltid nedåt → hamnade under viewporten; (2) Escape stängde den inte; (3) sifferfälten markerade inte innehållet vid fokus → `32` blev `2232`.
FIX (alla i delade komponenter → gäller överallt): (1) `FontPicker.handleOpen` flippar upp när listan (max-h-96=384px) inte får plats nedåt och det finns mer plats ovanför — ankras via `bottom` ovanför triggern så den klistrar oavsett höjd; (2) keydown-Escape stänger dropdownen (i samma effekt som click-outside); (3) `onFocus={(e) => e.target.select()}` på RUBRIK/BRÖD/produkt-storlek-fälten (elementBodies.jsx ×3 + DocumentStylePanel.jsx ×2).
VERIFIERINGSSTATUS: bygg + lint grönt; select-all + Escape + flip-geometri är standardmönster, läs-verifierade. Ej drivet live (FontPicker-mounten i headless-demon var svårnådd) → exercas av Cowork-omkörning / kan spot-checkas i prod.

## Cowork-triage 2026-08-20
Triagerat av cowork-vakten ur två rapporter: `rapport-fasC-pdf.md` (Fas C, PDF-export av lyfta mallar) och `2026-08-20-rapport-sectionrail-katalogmeny-inloggad.md` (SectionRail katalog-meny inloggad mot prod). Båda kördes som Vanessa mot prod på testkontot `carl.palmquist+prodtest2` (workspace Maja Linen Studio). Ej triagerat av Calle.

## ✅ LÖST 2026-08-20 (632792c, verifierat live) — "LADDA NER PDF" exporterade FEL katalog — annat varumärke (Cowork-fynd, blocker)
ROTORSAK: molnrenderaren (`functions/api/render-pdf.js`) är en färsk headless-browser som bara fick auth-token. VILKET workspace + katalog som ska visas är localStorage-pekare (`produlog-active-team-id` + `ws-<team>-produlog-active-catalog-id`), som aldrig seedades → `loadTeams` föll tillbaka på `teams[0]` (Studio Argile, ff827b5b) oavsett vad användaren tittade på. Därav byte-identisk Argile-PDF från alla kataloger.
FIX: ExportDialog läser de två aktiva pekarna (`readActivePointers()`) → skickar som `seed[]`; render-pdf seedar `auth`+`seed[]` i localStorage FÖRE `/catalog`-navigeringen → headless-appen bootar in i samma workspace+katalog och hydrerar rätt katalog från cloud. (Default-katalog → ingen katalog-pekare, bara team seedas.)
VERIFIERAT LIVE (prod, prodtest2, clean-room-repro av render-pdf:s boot + riktigt endpoint-anrop):
- Bara auth, INGEN seed → bootar Studio Argile (AR-301…AR-308 keramik) = buggen reproducerad. teams[0] = Studio Argile bekräftat.
- auth + seed(team=7be85957 Maja Linen) → bootar Maja Linen Studio (ML-101…ML-108 linne, `maja/cover.jpg`) = fixen. Renderaren följer det aktiva workspace:t.
- Riktigt `POST /api/render-pdf` med Maja-seed → 200, `application/pdf`, `%PDF-1.4`, **7 219 777 byte** — giltig och SKILD från den gamla byte-identiska Argile-artefakten (3 841 330 byte).
Fas C-mätningen (Luxury Noir 2:3, Aesop Clean 16px, Editorial Bold 15px, PDF vs skärm) är avblockerad.

## ✅ LÖST 2026-08-20 (37f086f, verifierat live 2026-08-21) — Katalogoperationer uppdaterar inte vyn — kräver omladdning (Cowork-fynd, blocker)
ROTORSAK: operationerna kallar `persist()` (debounced saveStore av katalog-registret) direkt före `window.location.reload()`. Den köade sparningen armar `cloudStorage`:s `beforeunload`-vakt som `preventDefault()`:ar och **avbryter reloaden** → stale vy. Brand-switch funkade för att `setActive()` köar ingen molnspar (`hasPendingSaves()` false vid reload).
FIX: `await flushPendingSaves()` efter `persist()` och före reload i alla fyra ops (byt/ny/duplicera/ta bort) — återställer samma "inga pending vid reload"-invariant som BrandSwitcher förlitar sig på.
VERIFIERAT LIVE (prod, prodtest2 Maja Linen): **byt** (→ Catalog 4: header+pekare+canvas följde, 3 sidor→1), **duplicera** (→ "Catalog 4 kopia", ny pekare), **ta bort** (landade på default, kopian borta) — alla utan stale vy. Skapa-ny delar identisk kodväg.

## ✅ LÖST 2026-08-20 (5c53323 + c00ca0a + 37f086f, verifierat live 2026-08-21) — Falsk röd "KUNDE INTE SPARA" vid varje katalogoperation (Cowork-fynd, allvarligt)
ROTORSAK (två lager): (1) den avbrutna reloaden (se vy-sync-kortet) lämnade en blockerad spar som slog om till konflikt-läge; (2) exit-beaconen flyttade molnets version utan att avancera baslinjen den skrev → nästa spar såg "cloud har nyare version". FIX: 5c53323 visar konflikten som lugnt "Ladda om för att synka" i stället för rött SAVE FAILED; c00ca0a låter exit-beaconen avancera sin egen baslinje; 37f086f dränerar den köade sparningen före reload så konflikten aldrig uppstår.
VERIFIERAT LIVE: ingen SAVE FAILED / konflikt-banner vid byt, duplicera eller ta bort (prodtest2 Maja Linen).

## ✅ UTREDD 2026-08-21 — RÖD SILL: trunkerad `store_key` i Supabase-konfliktkollen (Cowork-fynd, allvarligt)
Cowork hade rätt i OBSERVATIONEN men fel i SLUTSATSEN. `stripWsPrefix(key) = key.replace(/^ws-[^-]+-/, '')` strippar bara `ws-` + första UUID-segmentet (team-id är ett UUID med bindestreck), så `cleanKey` blir `d70e-42d8-…-produlog-catalogs` — precis den trunkerade nyckeln i anropet. MEN samma `cleanKey` används för BÅDE skrivning (`upsert { store_key: cleanKey }`) OCH läsning/konfliktkoll (`.eq('store_key', cleanKey)`) i `cloudStorage.js` → självkonsekvent, matchar sina egna rader. `team_id` är dessutom den riktiga isolationsaxeln (separat kolumn med full UUID; `onConflict: 'team_id,store_key'`). Ingen falsk negativ. Demo-vägen (utan team) får `getActiveWorkspaceId()===null` → ostrippad basnyckel → också konsekvent.
Den falska sparbannern kom från den avbrutna reloaden (se falsk-SAVE-FAILED-kortet), inte från den här nyckeln. KVAR (kosmetiskt, låg pri): regexen strippar inte HELA `ws-<uuid>-`-prefixet som avsett — fungerar men fult. Rör ej utan skäl.

## ✅ LÖST 2026-08-20 (37f086f, verifierat live 2026-08-21) — Katalogval från Data-ytan/Bilder gör URL och vy osynkade (Cowork-fynd, allvarligt)
Samma rot som vy-sync-kortet (Cowork hade rätt): den avbrutna reloaden gjorde att URL:en repointades till `/catalog` men ytan aldrig laddades om → URL och innehåll sa olika saker. FIX: `flushPendingSaves()` före reload → katalogval från vilken yta som helst laddar nu faktiskt om och landar på `/catalog` med rätt innehåll. VERIFIERAT LIVE: byte landar korrekt på `/catalog` (ingen kvarhängande Data/Bilder-yta).

## "Ta bort katalog" använder native `window.confirm()` (Cowork-fynd, skav)
Texten är korrekt svensk (`Ta bort "Catalog 2 copy"? Detta går inte att ångra.`) och rätt katalog togs bort. Två problem: (a) en grå system-dialogruta är stilbrott i en annars genomdesignad produkt — Vanessa läser "billigt"; (b) den blockerar hela renderaren — fliken frös i >45 s tills dialogen släpptes och inget annat i appen gick att röra. Efter borttagning landar man dessutom på katalogen med tomt namn (`default`), inte på närmast kvarvarande — fungerar, men känns godtyckligt.
NÄSTA: byt `confirm()` mot appens egen dialog; bestäm en avsiktlig landningskatalog efter borttagning.

## Nya kataloger heter "Catalog N" på engelska även i svenskt UI (Cowork-fynd, skav)
Duplicering namnger begripligt (`Catalog 2 copy`, `Catalog 2 copy copy`), men grundnamnet är alltid engelskt `Catalog N` oavsett språkval. Katalogen med tomt namn faller dessutom tillbaka på `<Workspace> Catalog`, så listan innehåller ett namn användaren aldrig satt.
NÄSTA: lokalisera default-katalognamnet; överväg om tomt-namn-fallbacken ska visas som platshållare i stället för som ett riktigt namn. Släkt med [[cowork-editor-not-localized]].

## Luxury Noir på skärm: nedre ~35 % av varje produktsida är tom (Cowork-fynd, skav)
Positivt först: Luxury Noirs skärmversion höll måttet — mörk botten, 2 produkter/sida, höga 2:3-bilder som fyller kortet utan synlig felklippning, radetikett `01 · BEDROOM` + versal spärrad titel + pris under, inga radbrytningar eller kollisioner. Cowork skulle skickat den till kund. Skavet: nedre ~35 % av varje produktsida är tom svart yta — kan vara avsiktlig luft, men läser mer som att sidan tog slut i förtid än som redaktionell marginal.
NÄSTA: designbedömning (Calle), inte en bugg. Kan inte jämföras mot PDF förrän export-blockern ovan är löst.

Ytterligare triagerat 2026-08-20: `2026-08-20-rapport-dirigent-skiva2-inloggad.md` (Dirigent skiva 2, inloggad prod-test, `carl.palmquist+prodtest2`, brands Studio Argile + Maja Linen Studio) — proaktivt bygg-erbjudande (A) och regression via chatt (C). Verdict: A/C fungerar och känns premium, men erbjudandet är i praktiken engångs per brand + tre UI-tillstånd skaver mot förtroendet. Del B (bygg-från-noll, tom tabell) gick inte att nå på kontot — se ticket `dirigent-skiva2-0820`. Ej triagerat av Calle.

## Kaisa-erbjudandet är i praktiken engångs per brand — tråden är inte per katalog (Cowork-fynd, allvarligt)
Efter att ha kört det proaktiva bygg-erbjudandet i en katalog, öppnades en ny odesignad katalog i SAMMA brand — Kaisa-panelen visade den gamla tråden (hälsning + genomförd/ångrad post) och **inget nytt erbjudande**. Kontrolltest i en annan brand (tom tråd) gav erbjudandet direkt i en ny katalog → gatingen sitter på "tom tråd", och tråden lever per brand, inte per katalog. Det finns ingen "ny tråd"/rensa-knapp i panelen, så när tråden en gång fått innehåll kan erbjudandet aldrig återuppstå i den branden.
REPRO: getprodulog.com → Design → Kataloger → Ny katalog → ladda om → Kaisa (erbjudande syns) → Genomför eller Ångra → Kataloger → Ny katalog → ladda om → Kaisa = inget erbjudande.
NÄSTA: gör Kaisa-tråden per katalog, eller lägg till en "ny tråd"-knapp i panelen. En ny odesignad katalog är exakt det läge erbjudandet finns till för — idag får bara den första katalogen i en brand hjälpen.

## "Generated for you"-raden ligger kvar efter Ångra (Cowork-fynd, skav)
Genomför → Ångra: canvasen återställdes korrekt (2 sidor → 1, designad grid → platt datablad), men toppraden fortsatte visa `MALL Nordic Minimal · GRUPPERING Ingen · BILDROLLER Från bildbiblioteket · KOLUMNTYPER 7 kolumner · ACCENT #9a7b5a · RUBRIKER #1a1a1a · BAKGRUND #ffffff` (och efter en chatt-runda även `JUSTERINGAR editorial-layout` + `✦ FÖRFINA MED AI`) — kvar även efter flera sekunders väntan.
NÄSTA: raden är kvittot på vad Kaisa gjorde; att den påstår en design som inte längre finns undergräver ångra-löftet. Rensa/dölj raden när ett bygge ångras.

## Katalogbyte ritar inte om editorn förrän omladdning — bekräftar känt fel även i dirigent-flödet (Cowork-fynd, skav)
Samma bug som redan loggad ovan ("Katalogoperationer uppdaterar inte vyn"), nu även sedd i dirigent-kontext: Kataloger → Ny katalog (eller välj annan katalog) flyttar bocken i menyn korrekt, men brödsmulan och canvasen fortsätter visa den förra katalogen tills sidan laddas om. Brand-byte ritar om direkt — så felet är specifikt för kataloger.
NÄSTA: ingen ny åtgärd utöver den redan loggade — men detta bekräftar att felet träffar båda flödena (manuellt och dirigent) och därmed är bredare/allvarligare än en enskild yta.

## Rött "SAVE FAILED" vid katalogskapande — men allt sparades — bekräftar känt fel (Cowork-fynd, skav)
Samma mönster som den redan loggade "KUNDE INTE SPARA"-bannern ovan, nu vid katalogSKAPANDE specifikt (inte bara byte/duplicera/ta bort): `● SAVE FAILED` blinkade rött i topplisten när en tredje katalog skapades i en brand; efter omladdning fanns katalogen kvar, komplett. Inga console-errors fångade den här gången (spårning startade efter händelsen).
NÄSTA: samma rotorsak misstänks (se store_key-truncation-kortet ovan); "SAVE FAILED" är den mest skrämmande texten en icke-teknisk användare kan se — falsklarm här kostar oproportionerligt mycket förtroende.

## Kvittot efter "Genomför" ekar frågan i stället för att beskriva vad som gjordes (Cowork-fynd, skav)
Efter Genomför visas `KLART — DET HÄR GENOMFÖRDE JAG: · Vill du att jag bygger hela katalogen? Jag väljer mall, färgroller och gruppering från din data i ett svep — justera vad du vill efteråt (och ångra).` — det är erbjudandets FRÅGA, inte resultatet. Toppraden vet redan svaret (Nordic Minimal, accent #9a7b5a, ingen gruppering) men den informationen syns inte i kvittot. Via chatt-vägen blir kvittot `· Bygg hela katalogen — editorial` — bättre men fortfarande kommandot snarare än utfallet.
NÄSTA: låt kvittot lista de faktiska valen (mall, accent, gruppering) i stället för frågetexten/kommandot — liten ändring, stor effekt på upplevd kompetens.

## Erbjudandet lovar gruppering men landar "Ingen (platt lista)" (Cowork-fynd, idé)
Erbjudandetexten säger "Jag väljer mall, färgroller **och gruppering** från din data" — datan hade tydliga `Category Main`/`Category Sub`-kolumner (Decor/Tableware + 6 underkategorier), men resultatet blev `GRUPPERING: Ingen (platt lista)`.
NÄSTA: antingen ska dirigenten faktiskt gruppera när kategorikolumner finns, eller så bör löftet i erbjudandetexten tonas ned så det inte lovar mer än det levererar.

## "som editorial" gav samma mall som standardbygget (Cowork-fynd, idé)
`bygg hela katalogen som editorial` landade `MALL Nordic Minimal`, accent `#9a7b5a` — identiskt med det proaktiva standarderbjudandet. Enda skillnaden var `JUSTERINGAR: editorial-layout`. Vibe-ordet påverkar layouten men inte mallvalet.
NÄSTA: osäkert om det är avsiktligt — värt att Calle bekräftar att det matchar intentionen, annars bör vibe-ord kunna påverka mallvalet också.

## Brand-väljaren visar andra namn än headern (Cowork-fynd, skav, sidofynd)
Brand-menyn listade `Min brand` / `Maja Linen Studio` (på svenska) och `Studio Argile` / `Testmärke AB` (på engelska), medan headern samtidigt visade `Maja Linen Studio` respektive `Studio Argile` för samma brands. Tre olika namnkällor för två brands gjorde det svårt att veta vilken brand man stod i.
NÄSTA: enhetlig namnkälla för brand-väljare + header.

Tillägg (cowork-vakt, ur `2026-08-20-rapport-omtest-byredo-font-fix.md` — omtest av font-fixen i 1ce9bb2): fixen HÅLLER på DOM-vägen (byredo → DM Sans/Futura, ingen `byredoSans`, ingen Times; regressioner tailwindcss.com och aesop.com PASS). Men samma "blir Times"-symptom kan komma in via en annan dörr. Fynden nedan.

## VLM:ens eget fontval kan vara icke-laddbart — `Garamond` blir tyst Times (Cowork-fynd, allvarligt)
Cowork 2026-08-20 (prod, testkonto `carl.palmquist+prodtest2`, brand Studio Argile / Catalog 3): drop av `diptyqueparis.com` → "Match my website's look" gav BODY `Garamond`, HEAD `Cormorant`. Panelen ser rätt ut, men mätning (canvas `measureText` + DOM-span, två metoder) visar att `Garamond` inte finns i webbläsaren: `"Garamond", monospace` landar på exakt monospace-bredden (866.89px) → matchar inte, faller igenom → bar `Garamond` = default-serif = Times. Rubriken (`Cormorant`, 659.30px ≠ serif) är laddad; det är brödtexten (SKU/pris/alla datacell-värden) som blir Times. Fixen i 1ce9bb2 gäller alltså bara DOM-fonten, inte det VLM:en själv väljer.
REPRO: getprodulog.com → öppna katalog → global drop `diptyqueparis.com` → "Match my website's look" → Design ▸ Brand ▸ Typography visar BODY `Garamond` → mät `"Garamond", monospace` vs `monospace` i konsolen.
NÄSTA: kör `cleanCapturedFont`/laddbarhetsgrinden på VLM-svaret också (mest robust), eller mappa `Garamond → EB Garamond` (finns hos Google), eller plocka bort `Garamond` ur web-safe-listan. Observerat 1 gång; att `Garamond` inte renderar är hårt verifierat, att VLM:en väljer just den är ett enskilt utfall.

## Infångad font skrivs utan fallback-stack — `font-family: Futura` (Cowork-fynd, skav)
Cowork 2026-08-20: byredo-droppen gav korrekt `DM Sans`/`Futura` (båda laddade, ingen Times) MEN den genererade CSS:en är bara `font-family: Futura` — ingen fallback-stack. Futura finns på macOS men inte Windows/Linux och inte hos Google → på en Windows-maskin (och ev. serverside PDF-render) blir det Times igen. Samma sak för rubrik-fonterna (`Cormorant`/`Garamond`, ensamma). Ett `, sans-serif`/`, serif`-tillägg skulle degradera värsta fallet från "Times" till "rätt kategori, fel snitt".
REPRO: efter byredo-drop, konsol: `getComputedStyle(...).fontFamily` på en brödtext-cell → `"Futura"` utan stack.
NÄSTA: skriv alltid ut kategori-fallback (`"<font>", <laddbart alternativ>, sans-serif|serif`) så sans/serif överlever även när namnet inte gör det. Släkt med fyndet ovan.

## Färgheuristiken bekräftad igen (accent vit / länk-blå) — bekräftar backlog-fynd 5 (Cowork-fynd, skav)
Cowork 2026-08-20 bekräftar det kända färgskavet ([[Brand-ingest färg-heuristik]] ovan) med nya mätvärden: byredo.com → ACCENT vit på vit botten (osynlig); aesop.com → ACCENT ren länk-blå; tailwindcss.com → ACCENT nästan-svart, HEADING marinblå (rimligt); diptyqueparis.com → ACCENT svart (rimligt). Mönster: saknar sajten tydlig accent plockas antingen bakgrunden (vit) eller en `<a>`-färg. Inget nytt krav — bra jämförelsebas när färgfixen landar.

## "YOUR FONTS"-väljaren förhandsvisar inte fonterna (Cowork-fynd, skav)
Cowork 2026-08-20: font-dropdownen samlar infångade typsnitt under "YOUR FONTS" med en "AaBbCc 123"-provrad, men alla provrader renderas i gränssnittets egen sans — inte i respektive typsnitt. Provraden gör därför ingen nytta och döljer just laddbarhets-problemet (hade Garamonds provrad faktiskt visats i Garamond hade Times-fallet synts direkt).
NÄSTA: sätt `font-family` på provraden — liten ändring som samtidigt blir en gratis laddbarhetsindikator.

## Icke-laddbara infångade fonter blir kvar i "YOUR FONTS" (Cowork-fynd, idé)
Cowork 2026-08-20: `Garamond` ligger kvar i "YOUR FONTS" efter infångning, så användaren kan välja den igen manuellt och få Times utan förvarning. Om laddbarhetsgrinden ändå finns vore det billigt att filtrera bort icke-laddbara ur listan eller märka dem ("kan inte laddas").
NÄSTA: filtrera eller märk icke-laddbara infångade fonter i väljaren.

## Cowork-triage 2026-08-20 (kväll)
Triagerat av cowork-vakten ur `2026-08-20-rapport-omtest-katalogbyte-reaktivt.md` — omtest av katalogoperationerna (byt/ny/duplicera/ta bort) efter fixarna i `37f086f`/`5c53323`, prod-test på testkontot `carl.palmquist+prodtest2` (brand Studio Argile). Verdict: **fixen håller** — alla fyra operationerna uppdaterar vyn direkt, inget rött "KUNDE INTE SPARA", ingen URL/yta-osynk kvar. Även bonusscenariot (katalogbyte mitt under pågående sparning) tappar inget arbete. 3 kosmetiska fynd kvarstår (1 allvarligt, 2 skav). Ej triagerat av Calle.

## Radering av katalog använder native `window.confirm()` — bryter varumärke + fryser automation (Cowork-fynd, allvarligt)
"Delete this catalog" kör `window.confirm("Delete \"Catalog 4\"? This can't be undone.")` — Chromes egen gråa systemdialog ("getprodulog.com says…"), otextad på svenska trots att språkväljaren står på SV. Det är den enda platsen i katalogflödet där varumärket bryts. Bieffekt: en native `confirm()` blockerar hela renderprocessen — Coworks första flik gick inte att röra alls efter klicket och fick stängas, vilket gör steget okörbart i en agent-loop utan att först stubba `window.confirm`.
REPRO: https://getprodulog.com/catalog → chevron bredvid katalognamnet → "Delete this catalog".
NÄSTA: byt till en egen React-dialog i Produlogs formspråk (gärna med kataloguppgifter, "3 sidor kommer tas bort" + Avbryt/Ta bort) — löser både varumärket och testbarheten.

## Dubblett av katalog får namnet "Catalog copy" — källans namn försvinner (Cowork-fynd, skav)
"Duplicate this catalog" på "Studio Argile Catalog" (3 sidor) ger en korrekt kopia med alla sidor, men den heter bara **"Catalog copy"** — inte "Studio Argile Catalog copy". Två dubbletter från olika källkataloger blir därför båda "Catalog copy" och listan går inte att läsa.
NÄSTA: namnge `<källans namn> copy`, och vid upprepning `… copy 2`.

## Katalognamnets klickyta kolliderar med chevron-knappen — lätt att råka döpa om (Cowork-fynd, skav)
Ett klick siktat på chevronen (för att öppna katalogmenyn) landar i stället i namnfältet i redigeringsläge. Uppmätt: `input[placeholder="Name your catalog"]` är 240px brett oavsett textlängd och slutar på x≈589; chevronknappen börjar på x≈597 — bara ~8px marginal, och hela tomrummet efter namnet är klickbart till redigering. Ingen skada skedde i testet (Escape/blur lämnade namnet orört) men risken för en oavsiktlig omdöpning finns.
REPRO: klicka ~40px till höger om katalognamnet i toppraden.
NÄSTA: gör tomrummet efter namnet icke-klickbart för redigering, eller krymp fältet till textens bredd.

## Cowork-triage 2026-08-25 — Pass 1 (gäst utan konto)
Triagerat av cowork-vakten ur `2026-08-25-rapport-genomlysning-pass1.md` — persona Vanessa, gäst utan konto, butiks-URL som huvudväg in, prod desktop utloggat. Verdict: vägen in fungerar tekniskt men gästen möter tre väggar utan förklaring — en osynlig importkvot som ljuger om orsaken, en PDF-export som tystnar, och en "Spara mina data"-knapp som kastar bort allt och landar på startsidan; Cowork tappade Vanessa i steg 8. Noll konsolfel under passet. Ej triagerat av Calle.

## "SIGN UP TO SAVE YOUR DATA" kastar bort arbetet och landar på startsidan (Cowork-fynd, blocker)
Gäst bygger en katalog i `/demo/catalog`, klickar `SIGN UP TO SAVE YOUR DATA` uppe till höger → navigerar till `https://getprodulog.com/` (marknadsstartsidan, scrollY 0). Ingen registreringsmodal öppnas, katalogen är oåterkallelig borta, och att gå tillbaka till `/demo/catalog` ger bara brand-väljaren. Knappen är en `<button>` utan `href` — JS-handlern navigerar fel. Registreringsmodalen finns och är bra (nås via `START FREE →`) men nämner aldrig katalogen hon just byggde.
REPRO: `/demo/catalog` → `OPEN MAJA →` → klicka `SIGN UP TO SAVE YOUR DATA`.
NÄSTA: knappen ska öppna registreringsmodalen direkt med katalogen kvar i bakgrunden och ett löfte om att den följer med.

## Osynlig gästkvot ger felaktigt UI-meddelande som döljer orsaken (Cowork-fynd, allvarligt)
Efter 2–3 lyckade gästimporter svarar servern korrekt 429 med `"You have tried a few shops already. Create a free account to keep importing."`, men UI:t slänger den texten och visar i stället en egen mening som motsäger sig själv ("no account needed" i samma andetag som "create an account"). Vanessa får aldrig veta att hon förbrukat sina fria försök och läser det som att produkten inte kan importera hennes butik.
REPRO: importera 2–3 butiker i följd som gäst i `/demo/onboarding`, sedan valfri fjärde adress.
NÄSTA: visa `error`-fältet från 429-svaret rakt av i UI:t. (Gjorde `bellroy.com`-testet i passet ogiltigt — behöver köras om med färsk kvot.)

## Gymshark-import: samma indata gav fel första gången, lyckades vid omkörning (Cowork-fynd, allvarligt)
Tre identiska försök med `gymshark.com`: #1 rött fel ("could not find any products"), #2 lyckades, #3 (efter reload) 429-kvot. Vanessa gör inte om ett misslyckat försök en gång till — hon läser felet som "min butik funkar inte här" och lämnar. `nopong.com` (WooCommerce) lyckades däremot på första försöket.
REPRO: skriv `gymshark.com` utan protokoll, klicka FETCH, upprepa.
NÄSTA: hitta varför första anropet failar (timing/cold start?) så första försöket blir det som lyckas.

## Klistra-in-flödet hänger 30s på "Working…" och byter sedan till orelaterad modal (Cowork-fynd, allvarligt)
Klistra `allbirds.com` i katalogen (Cmd+V), väljer `Both — data + look`. `ingest-store` svarar 429 på under en sekund, men modalen står kvar på "Working…" i ~30s och byter sedan till en modal med rubriken "Sign up to upload images" — utan koppling till vad som gjordes. `capture-site` (stilen) lyckades (200) samtidigt som `ingest-store` (produkterna) gav 429, och ingen del av det syns för användaren.
REPRO: klistra en shop-URL utanför textfält (global drop) som gäst efter kvoten är förbrukad.
NÄSTA: modalen ska reagera på 429-svaret direkt i stället för att timea ut till fel state; visa vad som lyckades/misslyckades (stil vs produkter separat).

## PDF-exporten tystnar utan bekräftelse eller fel (Cowork-fynd, allvarligt)
`EXPORT → DOWNLOAD PDF` som gäst: knappen visar "⟳ PREPARING PDF…" i ~35s, sedan stängs hela export-dialogen av sig själv — ingen toast, ingen bekräftelse, inget felmeddelande. Användaren vet inte om en fil laddades ner. Knappen ser dessutom helt öppen ut (ingen gräns-markering) till skillnad från "Share Catalog" som ärligt säger "Sign in to publish".
REPRO: som gäst, `/demo/catalog` → Export → Download PDF, vänta ut den.
NÄSTA: antingen är PDF gratis för gäster (säg det, visa resultat) eller så är den inte (säg det innan de 35 sekunderna).

## "Reload"-toast för ny version kan radera ett osparat gäst-demo (Cowork-fynd, allvarligt)
Två motsägande meddelanden syns samtidigt: headerbandet "DEMO — NOT SAVED, DON'T RELOAD" och en toast "A new version of Produlog is available. RELOAD ×". RELOAD är den enda framträdande knappen i toasten — klickar hon den förlorar hon allt gäst-arbetet.
REPRO: bygg en gäst-demo tills version-toasten dyker upp.
NÄSTA: undertryck version-toasten helt i gästläge, eller varna explicit att den raderar demot.

## Genererad demokatalog ser oavslutad ut på flera punkter samtidigt (Cowork-fynd, allvarligt)
Fyra separata symptom i samma katalog: (1) omslaget är 65% tom röd yta utan titel/bild/säsong, med redigerar-platshållaren "+ CONTACT DETAILS" synlig direkt på sidan; (2) sida 2 "Collection" innehåller instruktionstexten "Add a collection title and image in the sidebar…" — den följer med i export; (3) produktsidor har bara 2 produkter per A4 med ~45% tom yta under; (4) vibe-fältet ("calm nordic, muted, lots of white space") påverkar inte omslaget — resultatet blev brandgul-rött trots att verktygsraden säger `MALL Nordic Minimal`.
REPRO: `/demo/onboarding` → skriv en vibe → generera katalog → granska omslag + sida 2 + produktsidor.
NÄSTA: minst dölj editor-affordances (platshållartext) i genererad output; utred varför vibe-fältet inte styr omslagsfärg.

## Blandat språk i UI:t trots engelsk språkinställning (Cowork-fynd, allvarligt)
`localStorage['produlog-lang'] === "en"` och `<html lang="en">`, men verktygsraden i katalogen visar hårdkodad svenska: `MALL`, `GRUPPERING`, `BILDROLLER`, `KOLUMNTYPER`, `VARUMÄRKE`, samt värden som `Från bildbiblioteket`, `8 kolumner`, och vibe-platshållaren `skandinaviskt, dämpat, editorial · lyxigt mörkt · warm earthy`. Detta är statiska UI-strängar, inte serverfelmeddelanden.
REPRO: sätt `produlog-lang` till `en`, öppna katalogverktygsraden.
NÄSTA: hitta och i18n:a de hårdkodade svenska strängarna i verktygsraden/vibe-platshållaren.

## Två "sample data"-vägar med väldigt olika kvalitet, den sämre är mest framträdande (Cowork-fynd, skav)
`TRY IT WITH SAMPLE DATA` i onboardingen ger platshållar-SVG:er med text som "Lifestyle"/"Almond" — ser billigt ut. `/demo/catalog → OPEN MAJA →` ger en genuint vacker katalog med äkta foto. Onboardingens stora gröna knapp pekar på den sämre av de två. Dessutom: hjältesektionens CTA lovar ett URL-fält som inte finns på hjälten, och landningen efter "TRY IT WITH YOUR REAL SHOP" möts av "TRY IT WITH SAMPLE DATA" som mest dominanta knapp.
REPRO: startsidan → jämför hjälte-CTA:er och deras landningar.
NÄSTA: låt den bästa demon (Maja-katalogen) vara den som visas framträdande.

## Kaisa som gäst är en nyckelordsmatchare men presenterar sig som fri-text-assistent (Cowork-fynd, skav)
Hälsningen lovar "Tell me what you want and I'll do it", men fri text ("hello kaisa") ger "I can't map that to an action yet… sign in and I'll understand free-form requests too". Exempelprompterna är dessutom hårdkodade till fel katalog (föreslår en apotekscremeprodukt i en linne-brand).
REPRO: skriv valfri fri text till Kaisa som gäst i en icke-default brand.
NÄSTA: sätt förväntan rätt redan i hälsningen; matcha exempelprompter mot aktiv katalog.

## Samlingsfynd: mindre skav från gäst-passet (Cowork-fynd, skav)
"the first 24 of 50 products" visas identiskt oavsett faktiskt butiksstorlek (påstående som blir fel). Katalognamnet i brödsmulan hänger kvar från förra demot tills reload. "USE A DIFFERENT SOURCE" markerar inte gammal text i fältet (`gymshark.comnopong.com`-buggen). "Ready to publish ✓" och "NOT SAVED" visas samtidigt. Bildmatchningssteget visar ingen bild, bara en färgad ruta — går inte att svara på frågan. Kaisa-panelen klipps av högerkanten.
NÄSTA: samla som småfixar, ingen är blockerande enskilt.

## Cowork-triage 2026-08-25 — Pass 2 (CSV/butiks-väg, utloggat demo)
Triagerat av cowork-vakten ur `2026-08-25-rapport-genomlysning-pass2.md` — persona Håkan + Vanessa, kört utloggat i `/demo` mot prod v2.4.0 (CSV-väg, butiks-väg, kolumndoktor, katalog, PDF, persistens). Verdict: importen är imponerande bra (semikolon-CSV, åäö, priser, kategorinivåer landar rätt, gamla artikelnummer-buggen borta) — men det som byggs i demo når aldrig PDF:en och överlever inte en navigering, så Håkan och Vanessa tappas i köpögonblicket. Noll konsolfel. Ej triagerat av Calle.

## "Download PDF" renderar en helt annan katalog än den som visas i editorn (Cowork-fynd, blocker)
Import av 8 lampor i Nordbrenn-demon ger en 6-sidig katalog i editorn, men Download PDF ger 4 sidor av Nordbrenns orörda standardkatalog utan Håkans produkter. Orsak: `/api/render-pdf` seedas bara med `produlog-active-team-id` och `auth: null` — allt användaren faktiskt gjort ligger i localStorage och följer aldrig med till den headless-renderade servern. Verifierat med tre olika kataloger: alla ger identisk PDF-byte-storlek (3 340 176 byte) oavsett redigering.
REPRO: `/demo` → Nordbrenn → CSV → Import → DESIGN (fler sidor än 4) → Export → Download PDF → räkna sidor.
NÄSTA: bekräfta om `auth` skickas för inloggade (då hämtas sparad data serverside och detta är demo-only) — men demot är ändå det som ska sälja produkten.

## Butiksimport i demo försvinner vid nästa navigering (Cowork-fynd, allvarligt)
Import av 24 Gymshark-produkter via "From shop / feed URL" syns korrekt i tabell och katalog (12 A4-sidor). Navigera `/demo/catalog → /demo` och tabellen visar exempeldata igen, noll träffar på Gymshark — även efter 18s väntan. Ett fönster fanns där katalogvyn och tabellvyn sa emot varandra samtidigt. Demo-väljarens text "Nothing is saved; your own data stays untouched" läses av användaren som "min riktiga data rörs inte", inte "ditt arbete raderas vid flikbyte".
REPRO: `/demo` → CSV → From shop/feed URL → `gymshark.com` → Apply → DESIGN → TABLES.
NÄSTA: antingen behåll importerad data under sessionen, eller varna tydligt innan import att demo inte sparas.

## Omslaget behåller exempelvarumärket efter butiksimport i demo (Cowork-fynd, allvarligt)
Efter import av 24 Gymshark-produkter står omslaget kvar med "MAJA LINEN STUDIO · … · LONG DAYS, SLOW CLOTH" och en text som påstår åtta linneplagg ovanpå de 24 importerade träningsplaggen. Regeln att inloggades varumärke aldrig ska skrivas över är rätt, men demots exempelvarumärke är inte användarens identitet och bör inte skyddas på samma sätt.
NÄSTA: låt omslaget följa importen i utloggat demo-läge, eller fall tillbaka på neutral text.

## ❎ EJ REPRODUCERBAR 2026-08-26 — Sidräknaren fastnar på "Page 1 of …" efter större import (Cowork-fynd, allvarligt)
Med 24 produkter renderas 12 sidor korrekt i DOM (794×1123px, A4), men verktygsfältets räknare stod kvar på "Page 1 of …" i över 40s och sidopanelen visade fel antal poster. Med 8 produkter (Håkans lampor) löste räknaren sig korrekt till "Page 1 of 6".
NÄSTA: om pagineringen är dyr vid stora importer, visa en spinner i stället för en ellips som aldrig försvinner.

**MÄTT 2026-08-26, tre försök, inget gav ellipsen:**
1. 24 genererade produkter, standardlayout → `Page 1 of 5` efter **503 ms**.
2. Samma 24 produkter tvingade till Coworks form (cards-renderaren, 2 per rad, höga
   2:3-bilder) → **13 sidor**, `Page 1 of 13` efter **403 ms**.
3. Samma igen med 24 LÅNGSAMMA FJÄRRBILDER (picsum, 800×1200) — hypotesen att mätpasset
   väntar på bilddekodning → `Page 1 of 13` efter 402 ms, oförändrad i **45 sekunder**.

Ellipsen visas bara medan `measuring` är sant, och den flaggan faller inom en rAF i alla tre
fallen. Sannolikt stängd av pagineringsarbetet i slutet av augusti. Behandlas som löst tills
någon ser den igen — och då behövs Coworks EXAKTA katalogtillstånd, inte bara radantalet.
Samma hantering som `cowork-grid-keystrokes-while-panel-open` fick när den inte gick att
återskapa.

## `/demo/tables` renderar ett tomt appskal vid direktnavigering (Cowork-fynd, skav)
`https://getprodulog.com/demo/tables` ger bara header, brand-väljare och brödsmula — ingen tabell, inget verktygsfält (`document.body.innerText.length === 210` efter 10s). Inga konsolfel. `/demo` fungerar normalt. Alla som bokmärker/delar tabell-URL:en landar på en tom app.
NÄSTA: antingen redirecta `/demo/tables` till fungerande state, eller fixa direktnavigeringen.

## CSV-import: "Replace all" är förvalt och enda primärknappen, riskerar oavsiktlig skrivning (Cowork-fynd, skav)
Steg 3 av 3 i CSV-importen: "Replace all" (märkt "⚠ DESTRUCTIVE") är förmarkerat, "Add rows" (märkt "✓ 16 products") är omarkerat, och knappen heter "REPLACE AND IMPORT". En användare som klickar Continue/Continue/Continue skriver över allt.
NÄSTA: byt förval till "Add rows", eller låt primärknappens text spegla vad som faktiskt är valt.

## CSV-importen saknar kolumndoktor som butiksimporten har (Cowork-fynd, skav)
Butiksimporten har en stark kolumndoktor ("Review your columns", typade gissningar per kolumn). CSV-menyns flöde är bara File → Preview → Replace/merge — ingen granskning/godkännande av kolumntolkning, trots att gissningarna faktiskt blev rätt i testet. Ej testat om det inloggade onboarding-flödet har kolumndoktorn.
NÄSTA: återanvänd samma kolumndoktor-steg i CSV-menyns flöde som i butiksimporten.

## Kategorinivå 4 visar råa maskin-taggar från feeden (Cowork-fynd, skav)
Gymshark-importens Kategori 1–4 blir `Womens / Apparel / SS Tops / crew_neck` — den fjärde nivån är en oformaterad snake_case-tagg.
NÄSTA: antingen humanisera taggen (title-case, understreck→mellanslag) eller hoppa över kategorinivåer som inte är läsbara.

## localStorage växer med ett nytt workspace per demo-besök, städas aldrig (Cowork-fynd, idé)
111 nycklar, 13 olika `ws-<uuid>`-workspaces, 0,63 MB totalt vid mättillfället — långt från 5MB-taket men växer monotont och kommer förr eller senare ge ett ospårbart "kunde inte spara".
NÄSTA: återanvänd samma demo-workspace-id per session, eller rensa gamla workspaces vid uppstart.

## Cowork-triage 2026-08-25 — Pass 3 (utloggat demo, "jag vill göra det till mitt")
Triagerat av cowork-vakten ur `2026-08-25-rapport-genomlysning-pass3.md` — persona Vanessa, kört utloggat i `/demo` med Maja Linen Studio (mallbyte, färger, logga, produktredigering, ångra, sidor, Kaisa, export). Verdict: att göra katalogen till sin egen fungerar förvånansvärt bra — mallbytet och Kaisa är riktigt starka — men ÅNGRA är trasigt på nästan allt som räknas, och en uppladdad logga tvingas till vit på omslaget utan att man får veta det. Noll konsolfel. Ej triagerat av Calle.

## Ångra fungerar inte för det mesta i TABLES, och historiken nollställs tyst (Cowork-fynd, blocker)
Minst tre separata ångra-system, sinsemellan oense. (a) Produktdata (namn, pris) i TABLES går inte att ångra alls — inget Ångra i verktygsfältet, TOOLS-menyn har bara "Analyze columns"/"SKU builder", Cmd+Z gör ingenting efter en cellredigering. (b) Kaisas ändringar (t.ex. kolumnbyte Pris → "Rek. pris") ångras inte av Cmd+Z, bara av Kaisas egen UNDO-chip i kvittot ("UNDONE — EVERYTHING RESTORED"). Efter en sekvens mallbyten + färgändring + produktredigeringar + sida till/från stod både Undo- och Redo-knappen `disabled` trots allt som gjorts — historiken var tom. Bonusskav: den disabled-knappen renderas med `opacity: 1`, ser klickbar ut.
REPRO: `/demo/catalog` → TABLES → dubbelklick valfri cell → ändra → Enter → Cmd+Z (ingenting händer).
NÄSTA: kartlägg vilka handlingar som hamnar i vilken historik (rapportens gissning: designhistoriken är den enda riktiga, tabelldata har ingen, Kaisa har sin egen per kvitto, brand-färger ligger utanför alla tre) — värt ett eget pass innan fix.

## Ett Cmd+Z ångrade fel sak och lämnade panelen ljugande om aktiva brand-färger (Cowork-fynd, allvarligt)
Bytte mall till Editorial Bold → satte accentfärg → APPLY BRAND COLORS (kvitto visas) → Cmd+Z. Färgändringen ångrades inte som eget steg — i stället hoppade katalogen tillbaka två synliga steg, hela vägen till föregående mall (Luxury Noir), verifierat i DOM (bakgrund/font/prisfärg bytte). Samtidigt fortsatte vänsterpanelen visa den nya (rosa) ACCENT-swatchen och det gamla kvittot. Cmd+Shift+Z återställde båda stegen på en gång — de är hopslagna till ett enda historiksteg. Tolkning: brand-färger verkar inte ligga i historiken alls utan räknas om från mallen; panelen uppdateras inte med.
REPRO: byt mall → sätt accentfärg → APPLY BRAND COLORS → Cmd+Z → jämför DOM-render mot panelens swatch/kvitto.
NÄSTA: samma rotorsak som föregående kort — brand-färger behöver antingen en egen historikpost eller panelen måste läsa av det faktiska renderade tillståndet efter en ångra.

## Uppladdad logga tvingas till vit på omslaget utan varning (Cowork-fynd, allvarligt)
DESIGN → Brand → REPLACE, laddar upp en magenta PNG-logga. Panelens förhandsvisning visar rätt färg, men omslaget renderar loggan helvit. Verifierat i DOM: omslagets `<img>` har `filter: brightness(0) invert(1)`, panelens förhandsvisning har `filter: none` — de två ytorna visar bokstavligen olika bilder. Vanessa ser rätt färg i panelen och upptäcker först i PDF:en att loggan är vit. Följdfynd: hjälptexten lovar loggan på "covers and page headers" men den syns bara på omslaget (inte sida 2 eller produktsidor); loggan går heller inte att flytta/finjustera, bara fem cover-style-presets.
REPRO: DESIGN → Brand → REPLACE → ladda upp en färgad/flerfärgad PNG-logga → jämför panelens preview mot omslagets `<img>` (DOM-filter).
NÄSTA: ta bort det ovillkorade `brightness(0) invert(1)`-filtret på omslaget, eller gör det till ett synligt val ("monokrom på mörkt omslag") — och testa mot ljust omslag också, filtret kan slå annorlunda där.

## "Apply brand colors" kontrollerar inte kontrasten på priset (Cowork-fynd, allvarligt)
Accent `#ff2d9b` på bakgrund `#f5f0ea` mätt till 3.04:1 vid 9px pristext — under WCAG AA:s 4.5:1-krav för liten text, och priset blir visuellt den blekaste texten på produktsidan. Knappens egen tooltip och palettbiblioteket lovar uttryckligen "readable headings"/"contrast-safe", vilket löftet alltså inte håller för priset. Följdfynd: att byta accentfärg i färgväljaren gör inget synligt förrän man hittar den separata APPLY BRAND COLORS-knappen, som ligger under logga + färgrutor + hela typografiblocket, utanför synfältet — läser som att färgbytet är trasigt. Färgväljaren är dessutom en rå `<input type="color">` (OS-färghjul), svagt intryck för ett premiumverktyg.
REPRO: sätt ACCENT till en ljus/mättad färg → APPLY BRAND COLORS på Editorial Bold → mät kontrast accent-mot-bakgrund på pristexten.
NÄSTA: klampa accenten mot bakgrunden när den används på pris, eller varna i kvittot när kontrasten hamnar under AA.

## Sidminiatyrerna slutar navigera efter att man lagt till en fri sida (Cowork-fynd, skav)
PAGES → "+" → "Add free page": sidan skapas och listan uppdateras, men vyn stannar på den gamla sidan och klick på valfri miniatyr gör ingenting förrän man trycker DONE (då fungerar navigering direkt igen). Måste scrolla manuellt för att hitta den nya sidan.
REPRO: DESIGN → PAGES "+" → Add free page → klicka valfri miniatyr (inget händer) → DONE → klicka igen (fungerar).
NÄSTA: navigering via miniatyrer ska fungera även i fri-sido-redigeringsläget.

## Kaisas kvitto läcker interna slugs som "Adjust: editorial-layout" (Cowork-fynd, skav)
De flesta Kaisa-kommandon får ett bra, konkret kvitto ("Products per row 2 → 3", "Rename column Price → Rek. pris" — svenska "Pris" mappades korrekt). Men "byt till editorial" svarar `Adjust: editorial-layout` — en utvecklarslug i en dialog användaren ska godkänna, och samma slug står kvar i "DONE — HERE'S WHAT I DID". Alla kvitton är dessutom på engelska trots att UI-språket står på SV. Varje ändring visas dubbelt (förslagskort + separat "DONE"-kort).
REPRO: skriv en layout-relaterad kommando till Kaisa (t.ex. "byt till editorial") på svenskt UI-språk.
NÄSTA: mappa layout-slugs till läsbara, språkanpassade beskrivningar innan de visas i kvittot.

## Signup-modalen avbryter varje produktredigering, inte bara första gången (Cowork-fynd, skav)
"Sign up to save your changes" poppar upp vid VARJE produktredigering (testat på tre av åtta produkter), mitt i inmatningen innan värdet committats. Inget data går förlorat efter "KEEP EXPLORING", men åtta produkter = åtta avbrott precis när användaren börjar känna ägarskap.
REPRO: redigera flera produkter i rad som gäst i TABLES.
NÄSTA: visa nudgen en gång per session, inte per redigering.

## Kaisas egna exempelprompter fungerar inte i demo och refererar produkter som inte finns (Cowork-fynd, skav)
Panelen listar exempel som "make it more luxurious" / fritextomskrivning, men de kräver inloggning i demo ("Log in and I'll rewrite the text for you"). Gränsen är hederligt kommunicerad, men exemplen själva ligger på fel sida om den. Dessutom föreslår exempellistan "set the price of Cloudberry Hand Wash to 169" — en produkt som inte finns i Maja Linen Studio-katalogen.
REPRO: som gäst, be Kaisa om valfri fritextomskrivning från panelens egna exempel.
NÄSTA: filtrera exempelprompter till vad demo-Kaisa faktiskt kan göra, och till produkter som finns i aktiv katalog.

## Känd tangentbordsläcka (cowork-grid-keystrokes-while-panel-open) reproducerades INTE i pass 3 (Cowork-fynd, idé)
Tre varianter testade (cell markerad/redigeringsläge, klick i Kaisas textfält, skriv text) — texten hamnade enbart i Kaisas fält i alla tre fallen, ingen tyst överskrivning av celldata. Ser ut att hålla i prod idag.
✅ **KLART 2026-08-26 — den formella regressionstesten finns:** `tests/e2e/grid-keyboard-scope.spec.js`, körs i `smoke` på varje PR. Kortet är därmed stängt ur bevakningen.

---
id: card-field-order-override
status: done
priority: P3
tags: [catalog, cards, layout, flexibility, calle-vision]
created: 2026-08-18
---
## Valfri fältordning i kort/tabell-lägen — genomtänkt default, enkel override
done: 2026-08-18 (live-verifierat) — "Field order"-seg i Layout-panelen (Design → Product pages → Layout): Smart (default, namn → beskrivning → pris) / Table (följ datatabellens kolumnordning — dra om kolumner där). documentStyles.cardFieldOrder, PreviewCards respekterar valet (prisets avslutande andrum gäller bara smart-läget). VERIFIERAT live båda riktningar: Table → kortet läste namn → pris → beskrivning (tabellens ordning, "pris först"); Smart → åter namn → beskrivning → pris.
Calles riktning 2026-08-18: appen ska alltid ha en genomtänkt, snygg, strategisk DEFAULT-ordning i varje läge (detta är visionen — smak som default), men flexibiliteten ska tillåta att man ENKELT overridar den — t.ex. visa priset FÖRST på korten, eller en egen ordning i tabellen.

Nuläge: korten renderar sedan 7a7bf25 i en medveten kortordning (namn → beskrivning → övrig meta → pris sist) i stället för rå kolumnordning. Tabellen har redan drag-och-släpp-kolumnordning (reorderColumn). Det som saknas är att KORTEN kan respektera ett uttryckligt användarval.

Bygg: en "Fältordning"-kontroll i Layout-panelen (Design → Product pages) med två lägen: "Smart (rekommenderad)" = dagens kortordning, "Tabellens ordning" = följ kolumnordningen (som användaren redan kan dra om). Ev. tredje läge senare: fri drag-ordning direkt i panelen. Skyddsräcke: additivt — defaulten förblir smart-ordningen; override är opt-in per katalog (documentStyles.cardFieldOrder). Kopplar till [[column-groups]] (samma filosofi: default med valfrihet, inget tvång).

---
---
id: column-groups
status: doing
priority: P2
tags: [data, table, columns, ux, i18n, calle-vision]
created: 2026-08-18
updated: 2026-08-18
slice1_done: 2026-08-18 (live-verifierat) — COLLAPSE + FLIK-LAGER shippat. Nya språkvariant-kolumner infogas nu DIREKT EFTER sin bas (useTableStore.addLanguageColumn, med remap av catalogSelectedColumns sa katalogen aldrig tyst byter kolumn) -> gruppen ar sammanhangande. buildColumnGroups(headers) i langVariants.js ger [{baseIndex,name,variantIndexes,memberIndexes,span}]. DataTable renderar en tunn FLIK-RAD i thead ovanfor kolumnhuvudena som spanner gruppen (colSpan mot faktiska renderade slots, absorberade hidden-run-index hoppas over sa alignment aldrig driftar), med gruppnamn + antal + chevron. Klick = falla ihop/expandera hela gruppen via publika setColumnsHidden (icke-destruktivt). Renderas BARA nar en grupp finns -> enspraks-tabeller helt ororda. VERIFIERAT live: "Beskrivning 2"-flik spanner Beskrivning + Beskrivning (Espanol); klick -> varianten blev en '<>'-markor + chevron vande; klick igen -> aterstalld. slice3_done: 2026-08-18 (live-verifierat) — FÄRGMARKERING shippat: högerklick på kolumnhuvud → Färg-rad i ColumnHeaderMenu (6 kurerade dämpade toner + ingen; COLUMN_COLORS). setHeaderColor (publik store-action, ren header-metadata). Rendering: kolumnhuvud tonas (30% mix + färgad underkant), celler mycket lätt (10% — datat läses obehindrat), grupp-fliken ärver basens färg, och SPRÅKVARIANTER ÄRVER basens färg utan egen markering (effectiveColumnColor) → gruppen läses som EN färgad enhet. Selection/active-states vinner alltid över färgen.
princip_valfrihet: Calle 2026-08-18 — grupper är HELT VALFRIA, tvingas aldrig. En grupp uppstår bara när varianter faktiskt finns (idag: översättning). Centrala kolumner (Produkt/SKU/Pris) förblir ogrupperade för alltid om användaren vill. Framtida idé: KAISA FÖRESLÅR gruppering som städ-nudge ("du har 14 kolumner — vill du samla de här 5 spec-kolumnerna under 'Detaljer'?") med Genomför/Avfärda, aldrig auto — hör ihop med [[kaisa-table-column-doctor]].
slice4_done: 2026-08-18 (live-verifierat) — GENERALISERING shippad: grupper är inte längre språk-exklusiva. Modell: header.groupOf (parent-id) vid sidan av variantOf/lang (språk-specialfallet); groupParentId/isGroupMember i langVariants.js; buildColumnGroups + effectiveColumnColor läser båda. Manuell gruppering: markera 2+ kolumner → högerklick → "Gruppera N markerade under X" (klickade kolumnen blir parent, medlemmar FLYTTAS intill parenten i en permutation som remappar catalogSelectedColumns via old→new). "Ta bort ur gruppen" (per medlem) + "Lös upp gruppen" (parent) i samma meny. Språkvarianter behåller alltid variantOf (datarelation, inte visuell gruppering — kan ej av-grupperas manuellt). VERIFIERAT live: Material+Färg grupperade → "▾ Material 2"-flik → collapse (‹›) → expand → Lös upp → åter ogrupperade. Grupper förblir HELT valfria.
KVAR: Kaisa-föreslår-gruppering (städ-nudge, se princip_valfrihet) + ev. namngiven parent utan egen datakolumn ("Detaljer"-rubrik).
---
## Kolumn-grupper — parent-kolumn som samlar varianter (språk m.fl.), med flik-lager, collapse och färg
Calles vision (2026-08-18, ur översättnings-diskussionen): kunna **gruppera kolumner under en parent-kolumn** i datafliken, så att t.ex. alla produktbeskrivningar — originalet + varje översatt språkvariant — hör visuellt och funktionellt ihop. Man ska snabbt kunna **fälla ihop en hel grupp** (dölja alla översättningar, behålla basen), **färgmarkera** både enskilda kolumner och hela grupper, och se ett **övre flik-/parenteslager** ovanför kolumnhuvudena som binder samman gruppen.

**Varför nu:** översättningsfunktionen ([[kaisa-batch-ops-review]] Fas 3) skapar riktiga, permanenta text-kolumner per språk — precis som Calle ville ("hålla permanenta datat med önskade översatta språk"). Med 3-4 språk blir tabellen snabbt bred och grupperingen går från trevlig till nödvändig. Relationen finns REDAN halvbyggd: varje språkvariant-kolumn bär `lang` + `variantOf` (baskolumnens header-id) — se /Users/calpa/Developer/Produlog/src/utils/langVariants.js. Detta kort generaliserar den till ett förstklassigt grupp-koncept.

**Skivor:**
1. **Collapse av språkgrupp** (första skivan, minst): baskolumnen får en fäll-ihop-affordans som döljer/visar sina varianter i ett svep. Återanvänder befintliga `toggleColumnHidden`/`setColumnsHidden` (icke-destruktivt — datat finns kvar).
2. **Flik-lager**: en tunn rad ovanför kolumnhuvudena som spänner över gruppens kolumner med gruppnamnet ("Beskrivning") — den visuella sammanbindningen.
3. **Färgmarkering**: färg per kolumn OCH per grupp (grupp-färgen tonar sina barn). Kopplar till ColorField-kanon.
4. **Generalisera bortom språk**: en grupp ska kunna bäras av vilken parent som helst (prisvarianter per marknad, storleksgrupper, säsonger). Modellen blir `header.groupOf` (parent-id) + valfri `groupColor`; `variantOf`/`lang` blir specialfallet "språkvariant".

**Skyddsräcke:** additivt — grupp-metadata på headers, inga celler flyttas, ingen ny datamodell för VÄRDEN (cellmodellen förblir platt). Manuella läget orört; allt via publika store-actions.
Filer: /Users/calpa/Developer/Produlog/src/utils/langVariants.js · /Users/calpa/Developer/Produlog/src/store/useTableStore.js · /Users/calpa/Developer/Produlog/src/components/table/TableHeader.jsx · /Users/calpa/Developer/Produlog/src/components/table/DataTable.jsx

---
---
id: agent-conductor-core
status: done
priority: P1
tags: [architecture, agent, pivot, generation, headless]
created: 2026-06-26
updated: 2026-06-26
done: 2026-06-26 — src/agent/buildCatalogPlan.js (ren kärna, 0 store-beroende) + generateCatalog.js (tunn adapter, skriver bara via importData/setDocumentStyle/setBrandColors). 23/23 smoke-test grönt, lint rent. Ej inkopplad i UI ännu (det är describe-to-draft-onboarding).
---
## Dirigenten: headless generateCatalog() över befintliga muskler
Ren, testbar funktion generateCatalog({ csv, vibe, brandProfile }) → catalogSnapshot som kedjar de redan programmatiska bitarna: parseCSV → inferColumnTypes → applicera typer/roller → autoPickImageFolders → välj mall+schema (deterministiskt, se vibe-to-template-rules) → sätt brand → loadCatalogState. Bevisar "agenten bygger katalogen" end-to-end och återanvänder ~60% som redan finns.
SKYDDSRÄCKE 1: skriver ENDAST via befintliga publika store-actions — ingen ny datamodell, manuell editor orörd. Efter generering står användaren i dagens editor.
SKYDDSRÄCKE 2: helt deterministisk, 0 credits. Ingen LLM i denna kärna.
Detta är spindeln i nätet + exakt samma kärna som Fas 5 (MCP/Shopify) återanvänder, därför huvudlös/ren. ~1–2 dgr.
Bygger på: getCatalogSnapshot/loadCatalogState (useCatalogPageStore.js), catalogTemplates.js, inferColumnTypes.js, autoPopulate.js, useProfileStore.js.

---
id: vibe-to-template-rules
status: done
priority: P1
tags: [agent, pivot, taste, deterministic, zero-cost]
created: 2026-06-26
updated: 2026-06-26
done: 2026-06-26 — src/agent/vibeRules.js: resolveVibe() nyckelords-regeltabell över de 7 arketyperna (sv+en) + ortogonala spacing/layout-justeringar. Helt utan LLM, 0 credits. 9/9 routing-fall + idempotens verifierade.
---
## Vibe→mall/schema som deterministisk regeltabell (0 credits)
Den fria "smak-hjärnan" i grundläget: en nyckelords→{mall-id + färg/typsnitt/spacing-justering + group-by-nivå + bildroll-strategi}-mappning. T.ex. "skandinaviskt/dämpat/lugnt/editorial" → Nordic Minimal; "lyx/mörkt/dramatiskt" → Luxury Noir; osv. De 7 mallarna är redan arketyper. Helt utan LLM → förutsägbart + gratis. Detta är default-hjärnan dirigenten anropar.
LLM-versionen (vibe-brain-ai-optional) är en SEPARAT opt-in topping ovanpå denna — grundupplevelsen ska aldrig kräva credits. ~0.5–1 dag.
Bygger på: catalogTemplates.js (CATALOG_TEMPLATES arketyper), analyze-design-schemat som form-referens.

---
id: describe-to-draft-onboarding
status: done
priority: P1
tags: [agent, pivot, onboarding, ux, additive]
created: 2026-06-26
updated: 2026-07-12
done: 2026-07-12 — Ny ytterdörrs-gaffel i OnboardingWizard (mode: null/manual/generate). (A) "Set it up myself" = befintliga 4-stegs-wizarden HELT ORÖRD (gatad bakom mode==='manual', Back på steg 0 → tillbaka till gaffeln). (B) "Generate from a spreadsheet" = ny GenerateFlow: CSV-drop (rå text) + valfri vibe + valfritt varumärkesnamn → generateCatalog({csv,vibe,brandProfile}) (deterministisk dirigent, 0 credits) → land i /catalog med färdig katalog. Skyddsräcke 1 (additivt) + 2 (0 credits) uppfyllda. Build+lint rent. VERIFIERING: build+lint+bundle-strings live; motorn (generateCatalog/buildCatalogPlan) redan smoke-testad 23/23. Full live-E2E (generera i inloggat förstagångsläge) EJ körd — kräver färskt konto; Calle kan testa eller ge access. RESUME-not: driva onboarding-generate live + ev. visa dirigentens decisions[] (review-rail-curation-ui P2 finns).
---
## Ny ytterdörr: "beskriv → utkast" (additivt val)
Bygg om OnboardingWizard till en gaffel: (A) "Börja tomt (manuellt)" = dagens flöde, oförändrat; (B) "Generera från vibe" = ladda upp CSV + skriv/välj en vibe → dirigenten kör → land i en FÄRDIG katalog på sekunder. Hero-momentet: kalkylark in + vibe → klar katalog, inget ritande.
SKYDDSRÄCKE 1: (A) är likvärdigt och rör inte befintligt manuellt flöde. (B) landar i samma editor.
SKYDDSRÄCKE 2: (B) default = deterministisk regeltabell = 0 credits. ~2 dgr. Beroende: agent-conductor-core + vibe-to-template-rules.

---
id: agent-chat-fas-0
status: done
priority: P1
tags: [agent, pivot, chat, assistant, deterministic, zero-cost, beta]
created: 2026-07-09
updated: 2026-07-09
done: 2026-07-09 — Chrome-verifierat runtime på :9003/:5003 (Maja-demon): vibe→Luxury Noir→Genomför→Ångra (templateId + composite-restore), prisändring med kandidat-picker (2 träffar på "set", kvittot följer valet, cell=99), "gruppera per färg"→setHeaderRole+ångra återställer headers, export-kort→dialogen öppnas, "hur lägger jag till bilder?"→FAQ-svar+spotlight-ring (DOM-verifierad ring+label), artighetsform routas som imperativ, ärlig unknown, Avfärda. 0 konsolfel, lint rent.
---
## Assistenten Fas 0: chatt-agent på deterministisk regeltabell (0 credits)
Chatt-panel (FAB nere till höger, Data+Katalog, beta-grind: dev eller localStorage produlog:assistant=1) där fri text går capture-först till en kommandoregeltabell som utökar vibeRules-mönstret: vibe→mall, mall-vid-namn, rubrik/text-storlek, luftig/kompakt, layoutbyte, gruppera-per-kolumn (sv-böjningar+alias mot en-kolumnnamn), byt-namn-på-kolumn, ändra/lägg till/dölj produkt (fuzzy match, 2+ träffar → ETT förslag med kandidat-dropdown, aldrig fel-gissning), export, hur-frågor→show_me (spotlight). Förslagskort med konkreta värden FÖRE Genomför; kvitto med klickbara rader byggt från samma kuvert-data; Ångra via composite-snapshot (agentSnapshot.js: katalog+tabell+profil — getCatalogSnapshot täcker bara design). Ger routern inget → hjälp-fallback på samma text, en enda ingång.
SKYDDSRÄCKE 1: applyProposals skriver ENBART via befintliga publika actions (setDocumentStyle+mapTemplateToDocumentStyles, setHeaderRole, updateCell, addRow, setRowsHidden, updateHeader); export öppnar befintliga dialogen via produlog:open-export.
SKYDDSRÄCKE 2: 100% deterministiskt, 0 credits. LLM-routern är Fas 1 (Supabase edge fn, Haiku, cache+rate-limit+meter — se analyze-design-mönstret).
Filer: src/agent/{commandRules,agentContext,agentSnapshot,applyProposals}.js, src/store/useAssistantStore.js, src/components/assistant/AssistantWidget.jsx, i18n sv+en, monterad i App.jsx + DemoPage.jsx.

---
id: kaisa-llm-router-fas-1
status: done
priority: P1
tags: [agent, kaisa, llm, haiku, evals, supabase, budget-guard]
created: 2026-07-09
updated: 2026-07-09
done: 2026-07-09 — DEPLOYAD till prod (Supabase ouobcxtqrpwilwoscqsq): migration agent_route_cache/usage + agent-route edge fn. Eval-driven promptiterering v1→v3 (v1: 10/12, ambiguitet+show_me-mål röda → v3: 12/12 GRÖNA genom LIVE-funktionen). Cache-hit verifierad (identisk fråga → cached:true, samma svar), 401 utan JWT verifierad, gäst-flödet Chrome-verifierat (ärlig AI-hint, deterministiska vägen intakt, 0 konsolfel).
---
## Kaisa Fas 1: LLM-routern (fil 2) + eval-harness
Namnet satt: KAISA. supabase/functions/agent-route: EN bounded claude-haiku-4-5-call med structured output (json_schema, platt kuvertform där fria docStyle-nycklar går som patchJson-sträng och vitlistas), verify_jwt PÅ (bara inloggade kostar credits), versionerad cache (PROMPT_VERSION+sha256(lang+text+kontext) → promptfix serverar aldrig gamla svar), rate-limit 50/användare/dag + 5000/månad globalt med USER_FACING_-besked, traceLLM-meter. DELAD promptkälla prompt.js (ren ESM) importeras av BÅDE edge fn och evals/agent-route/run.mjs — kan inte glida isär. 12 golden cases, regelbaserade scorers (typ+fältmatchare+falsePositives fäller extra oombedda förslag), två körlägen (ANTHROPIC_API_KEY direkt / AGENT_ROUTE_JWT via edge fn). Klient: llmRoute.js med live-state-vakter; AssistantWidget kör deterministisk fil först (0 credits), LLM som fallback för inloggade, hjälp-fallback sist — en enda ingång.
REGEL (står i prompt.js + runnern): ingen promptändring deployas utan grön eval; varje verklig bugg blir ett golden-case INNAN fix.
FAS 2 (2026-07-09, samma dag): kapabilitetsärlighet i BÅDA filerna — deterministisk 'vad kan du?'-regel → assistantCapabilities (sv+en, speglar action-katalogen inkl. vad Kaisa INTE kan) + prompt v4-regel (aldrig påstå/förneka fel förmågor) + 2 golden cases → 14/14 gröna. Hjälp-fallbacken (FAQ+show_me som sista steg i EN ingång) fanns redan från Fas 0/1. Frontend pushad till main, CF-deploy verifierad (index-ATNuvWGq.js, Kaisa-strängar+beta-flagga i bundlen, FAB korrekt dold utan flagga, live-provkörd i prod-demo med flaggan på).

---
id: kaisa-minne-telemetri-fas-3
status: done
priority: P1
tags: [agent, kaisa, memory, telemetry, supabase, rls]
created: 2026-07-09
updated: 2026-07-09
done: 2026-07-09 — DEPLOYAD (migration + prompt v5). End-to-end-verifierat mot LIVE: correction-minne skrivet via RLS-vägen (201) → agent-route läste det ur DB:n och löste "setet" till rätt produkt (r7, värde 79) utan kandidat-picker; agent_events-insert 201; 14/14 gamla evals gröna på v5 (ingen regression) + 2 nya minnes-cases (direktläge); gäst-flödet Chrome-verifierat (telemetri hoppar tyst, 0 konsolfel).
---
## Kaisa Fas 3: minne + telemetri
agent_memory (kind-filtrerat correction/preference — Renofine-läxan: fel sorts minnen gör modellen passiv; CHECK i DB:n) + agent_events (proposed/applied/dismissed/undone/corrected, source rules|llm). RLS: egna rader (klienten skriver med sin session), edge-funktionen läser med service-role. Re-pick i kandidatväljaren = rättelsesignal: blir BÅDE corrected-event OCH ett correction-minne med användarens ursprungstext ("med X menade användaren Y, inte Z"). Edge fn injicerar senaste 10 minnena som MEMORY-sektion i user-meddelandet; minnet ingår i cache-hashen (ny rättelse → ny tolkning, aldrig cachad gammal). Promptregel v5: minne löser referenser och sätter mjuka defaults men overrider ALDRIG explicit instruktion — vaktat av golden-caset minne-overrider-inte-explicit. Telemetrin är fire-and-forget/fail-silent via src/agent/agentTelemetry.js.
KVAR I FASPLANEN: Fas 4 proaktiva förslag (aldrig auto-apply), Fas 5 röst (valfri). → BÅDA KLARA, se korten nedan.

---
id: kaisa-proaktivt-fas-4
status: done
priority: P1
tags: [agent, kaisa, proactive, deterministic, zero-cost]
created: 2026-07-09
updated: 2026-07-09
done: 2026-07-09 — Chrome-verifierad hela vägen: komplett katalog (Maja) → INGA förslag (tjatar inte); ofärdig katalog → intro + pris-tips med verkligt exempel (Hanna Apron) + Visa mig-chip + actionable kategori-kort som INTE applicerade något förrän Genomför klickades (roll satt + kvitto). 0 konsolfel. Lärdom under verifieringen: Vite-devmoduler dubbleras mellan .js-suffixade och ?t=-queryade import-URL:er — konsol-debug MÅSTE använda appens exakta transformerade specifier (fetcha modulkällan och läs import-raderna).
---
## Kaisa Fas 4: proaktiva förslag (statusbaserade, aldrig auto-apply)
src/agent/proactive.js — helt deterministiskt (0 credits), beräknas när panelen öppnas med tom tråd, visas max EN gång per session (proactiveShown i useAssistantStore). Checkar: (1) priskolumn med tomma celler → tips med antal + exempelnamn + add-row-chip; (2) ingen kategoriroll alls MEN en kolumn som heter Category/Kategori → riktigt actionable set_column_role-KORT (samma ConfirmDiff som allt annat — Genomför/Avfärda, aldrig auto); (3) ingen mall vald → section-template-chip (att gissa mall oombedd är smak-gissning — peka i stället); (4) varumärkesnamn saknas → section-brand-chip. Tips auto-ringar ALDRIG spotlighten — ringen tänds först när användaren klickar chippen. Telemetri: proposed-events med source rules.

---
id: kaisa-rost-fas-5
status: done
priority: P2
tags: [agent, kaisa, voice, web-speech, zero-cost]
created: 2026-07-09
updated: 2026-07-09
done: 2026-07-09 — Mic-knapp i Kaisas inputrad via Web Speech API: sv-SE/en-US efter språkval, interim-resultat fyller fältet live, användaren skickar SJÄLV (bekräfta-först även för röst), lyssnande-läge med accent-markerad knapp + "Lyssnar…"-placeholder, snygg felåterhämtning (mic nekad/saknas → knappen återgår tyst). Knappen renderas BARA där API:t finns (Chrome/Edge) — Safari/iOS ser den inte alls. Chrome-verifierad: toggle + lyssnande-läge + återhämtning, 0 konsolfel (äkta transkribering kan inte testas headless — provas i riktig Chrome).
---
## Kaisa Fas 5: röst via Web Speech API (0 kr, ingen server)
MEDVETEN AVVIKELSE från handoff-briefen ("recorder-först + server-transkribering för iOS"): server-STT kräver en NY leverantör (Anthropic gör inte tal-till-text) med egen nyckel/fakturering — det är ett leverantörsbeslut som lyfts separat i stället för att gissas. Web Speech-vägen kostar 0 kr, kräver ingen server och täcker desktop-Chrome/Edge där Produlog-användarna bor. Recorder+server-spåret parkerat i kortet nedan.

---
id: kaisa-filer-fas-6
status: done
priority: P1
tags: [agent, kaisa, csv, import, files, nordic-locale, deterministic]
created: 2026-07-10
updated: 2026-07-10
done: 2026-07-10 — Chrome-verifierad hela cykeln med Håkan-lik semikolon-CSV (svenska rubriker Artikel/Ben/Kategori/Underkategori/Utpris): drop → kort "Importerar 4 produkter (5 kolumner) · ersätter de 8 rader som finns" + mappning "Kategori → kategori (nivå 1) · Underkategori → nivå 2 · Utpris → pris" → Genomför → 4 rader i tabellen → Ångra → alla 8 Maja-rader tillbaka. Excel-fil → vänlig spara-som-CSV-hint. 0 konsolfel. BONUS-fixar som gagnar ÄVEN manuella importen: parseCSV detekterar nu avgränsare (semikolon/tab — svensk Excel-standard, "nordisk locale"-kilen från CM-teardownen!) och inferColumnTypes förstår svenska sammansättningar (Underkategori→nivå 2, Utpris/Huvudkategori).
---
## Kaisa Fas 6: filer i chatten (CSV-drop → importförslag → städtips)
Gem-knapp + drag-and-drop på Kaisas panel (accept .csv/.tsv/.txt, 2 MB-tak). Släppt fil går genom EXAKT samma pipeline som manuella importen (parseCSV → inferColumnTypes → mergeHeaderTypes, speglar ColumnReviewStep) → ETT bekräfta-kort med antal produkter/kolumner, ÄRLIG ersätter-varning när tabellen har data, och människoläsbar mappning av det som känts igen. Inget importeras förrän Genomför; ångringsbart via composite-snapshoten. Efter genomförd import körs Fas 4-städcheckarna en gång ("Importerat! Jag tittade igenom datat:") — tyst när inget behöver fixas. 0 credits, allt deterministiskt.

---
id: kaisa-kolumnrad-llm
status: todo
priority: P2
tags: [agent, kaisa, csv, llm, haiku]
created: 2026-07-10
updated: 2026-07-10
---
## Kaisa kolumnrådgivning via LLM (för riktigt stökiga filer)
När deterministiska inferensen missar ("Art.nr / Ben. / Utpris inkl moms / Kat1") → skicka BARA kolumnnamn + 2–3 exempelvärden per kolumn (aldrig hela datat) till agent-route och få mappningsförslag som set_column_role/updateHeaderType-kort. Kräver: nytt action-läge eller utökad kontext i prompt.js + golden cases. Bygg när verkliga filer börjar missa — varje miss blir ett golden-case först.

---
id: kaisa-rost-server-transkribering
status: todo
priority: P3
tags: [agent, kaisa, voice, ios, vendor-decision]
created: 2026-07-09
updated: 2026-07-09
---
## Kaisa röst för iOS/Safari: MediaRecorder + server-transkribering
iOS Safari saknar Web Speech API → mic-knappen är dold där idag. Full mobilröst kräver: MediaRecorder client-side → ljud till en edge fn → STT-leverantör (Deepgram/Whisper API/liknande — VAL AV LEVERANTÖR + nyckel + budgettak är Calles beslut) → text in i samma Kaisa-flöde. Bygg först när mobilanvändning motiverar det; Produlog är desktop-tung och Fas 5-webspeech täcker desktop gratis.

---
id: review-rail-curation-ui
status: doing
priority: P2
tags: [agent, pivot, ux, curation, inspector]
created: 2026-06-26
updated: 2026-07-12
progress: 2026-07-12 — FIRST SLICE shippad: efter "generate from a spreadsheet" bär useGenerationStore dirigentens decisions[] (från generateCatalog) → GenerationSummaryRail överst i CatalogPage visar Mall/Gruppering/Bildroller/Kolumntyper med reason på hover, dismissbar ("Got it"). Stänger loopen på describe-to-draft (transparens: visar vad agenten gjorde). KVAR (full vision): kurera-punkter (acceptera/byt/regenerera sektion per beslut) + guidad spotlight-koppling + engelsk-lokalisering av decision-labels (kommer svenska från buildCatalogPlan). ~3–4 dgr för resten.
---
## Editor som granskningsyta: beslutsrad + kurera-punkter
Efter generering öppnar editorn med en beslutsrad som visar agentens val ("Valde Nordic Minimal för 'dämpat editorial' · grupperade på Kategori · miljöbilder på omslag"), där varje beslut är en kurera-punkt (acceptera / byt / regenerera sektion). Den guidade spotlighten (in-app-helper-faq) återanvänds för att peka på vad agenten gjorde.
SKYDDSRÄCKE 1: allt manuellt redigerande finns kvar oförändrat under huven; beslutsraden är ett lager ovanpå. Stark synergi med pågående inspector-as-data-editor (P1d) — samma riktning (kurera direkt i katalog-läget). ~3–4 dgr.

---
id: vibe-brain-ai-optional
status: done
priority: P2
tags: [agent, pivot, ai, cost-capped, opt-in]
created: 2026-06-26
updated: 2026-07-13
done: 2026-07-13 — Opt-in "✦ Refine with AI" byggd. Edge-fn supabase/functions/vibe-refine/index.ts: EN bounded Haiku-call (claude-haiku-4-5, max_tokens 1024), server-nyckel, structured output (samma design-spec-schema som analyze-design). Metering modellerad på agent-route: userIdFromAuth-rate-limit (per-user dag 50 + global månad 5000), cache på (version+vibe+kolumner+styles), traceLLM-meter, USER_FACING-fel. ÅTERANVÄNDER agent_route_cache/usage → INGEN ny migration. Payload-vakt: bara kolumnNAMN + 2-3 exempelvärden lämnar browsern, aldrig hela datat. Klient: src/lib/vibeRefine.js (refineVibeDesign + specToDocumentStyles = samma mappning som DesignInspector + columnSummary) + knapp i GenerationSummaryRail (visas bara när vibe fanns; busy/fel/✓-states; applicerar via setDocumentStyle). Skyddsräcke 2: av default, grundgenerering 0 credits. VERIFIERING: client build+lint rent; edge-fn ej deno-typecheckad lokalt (deno ej installerat) men exakt agent-route/analyze-design-mönster. DEPLOY: frontend via push; edge-fn via supabase functions deploy vibe-refine (Calles klartecken "deploy och kör" 2026-07-13).
---
## Valfri AI-förfining av vibe→design (bounded, mätt, server-nyckel)
Opt-in "✨ Förfina med AI"-knapp som gör EN liten structured-output-call (Haiku) för att finjustera schemat bortom regeltabellen när användaren vill. INTE en agent-loop. Server-side på Calles nyckel (betatestare matar aldrig nycklar). Krav: cache (per vibe+kolumn-hash), rate-limit per användare/session, token-tak, och en meter så Calle ser förbrukning. Av som default; grundgenerering förblir 0 credits.
SKYDDSRÄCKE 2 i kodform. Modell efter analyze-design (redan server-keyed structured output). ~1–2 dgr.

---
id: auto-image-sku-linking
status: doing
priority: P2
tags: [agent, pivot, images, deterministic-first]
created: 2026-06-26
updated: 2026-07-12
progress: 2026-07-12 — DETERMINISTISK KÄRNA shippad (0 credits): src/lib/autoLinkImages.js (collectSkus via kanoniska SKU_PATTERNS + matchImagesToSkus: filnamn↔SKU, längsta-match, hoppar redan-taggade) + useImageStore.autoLinkImagesBySku(skus) (taggar matchande, returnerar {linked, unmatched}) + "Auto-link SKUs"-knapp i FolderView-toolbaren (läser tabellens SKU:er, rapporterar antal + hur många behöver handpåläggning). KVAR: dedikerad confidence-gated "behöver ditt öga"-kö-vy för unmatched (idag bara en count i alert), + LLM-vision opt-in fallback (analyze-image, mätt — kräver edge-deploy). Auto-kör efter CSV-import kunde också övervägas.
---
## Auto bild→SKU-länkning (döda manuell review)
Ersätt det manuella review-steget med deterministisk matchning först (filnamn↔SKU, redan delvis via inferColumnTypes roll-hints) = 0 credits. Bara omatchade bilder hamnar i en confidence-gated "behöver ditt öga"-kö = kuration, inte arbete. LLM-vision (analyze-image) blir opt-in fallback för svåra fall, mätt som vibe-brain-ai-optional.
Bygger på image-roles-arbetet (P1a klart, P1b/P1c pågående). ~1–2 dgr.

---
id: programmatic-pdf-export
status: done
priority: P2
tags: [export, agent, pivot, infra]
created: 2026-06-26
updated: 2026-08-17
done: 2026-08-17 — STÄNGD som "kod-väg finns" (bekräftat på nytt i triage): functions/api/render-pdf.js ÄR en programmatisk endpoint — POST /api/render-pdf { path, format, landscape, auth, cookies } → application/pdf-bytes via CF Browser Rendering (puppeteer, ej print-dialog), och ExportDialog anropar den redan. Ingen ny render-kod behövs. Restscope flyttat: Fas-5-kompositionen (headless generera → share-link → render-pdf → returnera fil) = catalog-generate-mcp-shopify (P3); endpoint-auth/SSRF/rate-limit = readiness-pdf-endpoint-hardening (P1).
progress: 2026-07-12 UTREDNING (Calle bad "kör P2-produkt"): Kortet är I STORT SETT REDAN LÖST. functions/api/render-pdf.js ÄR en programmatisk kod-väg: POST /api/render-pdf { path, format, auth, cookies } → application/pdf-bytes (via CF Browser Rendering, ej print-dialog). ExportDialog använder den redan. Det som ÅTERSTÅR för Fas-5-visionen (MCP/Shopify svarar med fil/länk) är INTE ett nybygge utan en KOMPOSITION: (1) generera katalog headless → skapa en share-link-URL (shareCatalog finns redan) → render-pdf på den URL:en → returnera fil; (2) auth/token på endpointen (överlappar readiness-pdf-endpoint-hardening P2) så en agent kan anropa den säkert. Rekommendation: stäng detta kort som "kod-väg finns" och flytta Fas-5-kompositionen till catalog-generate-mcp-shopify (P3) + hårdningen till readiness-pdf-endpoint-hardening (P2). Ingen ny render-kod behövs.
---
## Programmatisk PDF-export (kod-väg, ej bara print-dialog)
Idag finns ingen direkt API-väg till PDF (förlitar sig på browser-print). Krävs för "agent producerar output" + Fas 5 (MCP/Shopify svarar med en fil/länk). Behöver teknikval (headless render-route som Demo-koden antyder, alt. lib). ~1 dag + utredning.

---
id: catalog-generate-mcp-shopify
status: todo
priority: P3
tags: [agent, pivot, mcp, shopify, distribution, secondary]
created: 2026-06-26
updated: 2026-06-26
---
## Sekundärt spår: paketera dirigenten som MCP/Shopify-app
Wrappa EXAKT samma agent-conductor-core som API-endpoint → MCP-server + Shopify-app, så e-handelsagenter kan anropa "generera katalog från dessa produkter + brand". Noll dubbelbygge — därför ska conductor-core vara huvudlös/ren från start. Efter Fas 0–2 + programmatic-pdf-export.

---
id: root-claude-md
status: todo
priority: P3
tags: [hygiene, docs]
created: 2026-06-26
updated: 2026-06-26
---
## Skapa riktig root-CLAUDE.md
Det finns ingen CLAUDE.md i repo-roten idag (bara handoff-kopior i Design/). Skapa /Users/calpa/Developer/Produlog/CLAUDE.md med stack, portschema (5003/9003), bygg/lint/deploy-flöde (CF Pages från main), store-arkitektur, och de två agent-skyddsräckena ovan. ~30 min.

---
id: in-app-helper-faq
status: done
priority: P2
tags: [ux, support, feedback, help]
created: 2026-06-25
updated: 2026-06-25
---
## In-app helper: FAQ + buggrapport (fas 1, statisk = 0 credits)
Byggde ut den befintliga feedback-knappen (chat-bubblan i Navigation + EditorAppBar) från ett rent rapport-formulär till en liten helper med två vyer: (1) FAQ med 6 handskrivna snabbsvar (importera Excel/CSV, lägga till/ändra produkter, produktbilder, byta mall, varumärke färg/logga/typsnitt, exportera PDF/delbar länk) som accordion, och (2) befintligt buggrapport/feedback-flöde via "Rapportera"-CTA. Helt LLM-fri → ingen API-kostnad per användning. Svaren refererar verifierade UI-labels.

Byggt + verifierat lokalt i Chrome (FAQ-render, accordion-expand, vy-växling FAQ↔rapport). EJ committat/deployat ännu vid skrivning. Rapport-pipelinen oförändrad (contact_messages → notify-contact → Resend).

Filer: /Users/calpa/Developer/Produlog/src/components/layout/FeedbackButton.jsx, /Users/calpa/Developer/Produlog/src/components/layout/helperContent.js (FAQ-data per språk), nya i18n-nycklar i /Users/calpa/Developer/Produlog/src/i18n/translations.js. Lägg till FAQ-frågor genom att droppa { q, a } i båda språken i helperContent.js.

**Guidad spotlight (tillägg 2026-06-25):** FAQ-svaren har nu klickbara chips + en "Visa mig →"-knapp. Hovra = pulsande ring runt den riktiga kontrollen om den syns; klick = navigerar till rätt yta (Data/editor/Bilder) och tänder ringen. Icke-blockerande (pointer-events: none, appen klickbar). Stabila data-tour-ankare på: csv-menu, tools-menu, add-row, images, section-template, section-brand, export. Mål som kräver ett försteg (Mall/Varumärke ligger under Design-fliken) får ett prep-event (produlog:sidebar-tab) som overlayen avfyrar under polling tills ankaret finns. Verifierat i Chrome (visuellt via screenshot): samma-yta (CSV), cross-surface (Export), cross-surface+flikbyte (Mall) — ring runt rätt kontroll, resten av appen intakt. VIKTIG bugg-fix: overlay-containern måste ha background:'transparent' — .pl-root sätter background:var(--bg), så en heltäckande inset:0-overlay målade annars en opak panel över hela appen (bara ringen syntes = "vit sida"). Nya filer: useSpotlightStore.js, SpotlightOverlay.jsx (monterad i App.jsx + DemoPage.jsx), tourTargets.js. Lägg till nya mål: sätt data-tour på kontrollen + en rad i TOUR_TARGETS + chip/show i helperContent.js.

Fas 2 (valfri, senare): AI-driven fri-text via Claude-edge-funktion (Haiku, cachead FAQ-kontext, token-tak, rate-limit) — anropas BARA när FAQ-knapparna inte räcker. Opt-in, separat kort när/om det blir aktuellt. Ev. fas 1.5: flersteg-"Nästa"-genomgång (CSV: Data→Tools→CSV) i stället för en enda ring.

---
id: images-as-roles-pipeline
status: done
priority: P1
tags: [architecture, ux, images, content-tab, refactor]
branch: feat/images-as-roles
created: 2026-05-29
updated: 2026-06-17
---
## P1a — Unify catalog lookup pipeline (roller som förstaklass-kolumner)
Splittrat från ursprungliga images-as-roles-architecture. Detta är UX-pipelinen — full data-konsolidering ligger som P1b images-as-roles-url-citizens.

Carl: nuvarande dual-mekanism (data-kolumn med URL + library-pseudo-kolumn + Show-role-dropdown) är split-brain. Lösning i P1a: ColumnFilter visar EN rad per roll auto-deriverad från libraryts availableRoles, useImageLookup blir role-aware, alla 4 Previews konsumerar per roll. Data-image-kolumner får implicit-roll 'main' (BC, ingen data-ändring).

Konkret jobb (8 steg, ~6-8h):
1. Datamodell: documentStyles.imageRoleColumns: string[] (multi) ersätter catalogImageRole (singular). imageRoleColumnPositions: Record<role, number> ersätter imageColumnPosition. BC-aliaser.
2. useImageLookup → returnera availableRoles + getProductImage(sku, role) + getCategoryImage(cat, role). Behåll arity-1 BC.
3. ColumnFilter rewrite: per-roll-rader med riktig checkbox + drag. + Add image column-dropdown. Ta bort pseudo-Image-rad + Show-role-dropdown.
4. PreviewCards: hero = första roll i imageRoleColumns. Data-image-cell håller implicit-roll main.
5. PreviewTable: en bild-kolumn per roll.
6. PreviewGrid + PreviewEditorial: samma.
7. Manuell test-svep: 4 layouts × 3 demo-brands × {data-img / library / både}.
8. Cleanup + BACKLOG-update.

Löser samtidigt: images-pseudo-column-clarity (P1, absorbed). Förbereder: featured-2up-layout (P3), image-source-conflict-hint (P3, ersätts av P1b).

Påverkar: /Users/calpa/Developer/Produlog/src/hooks/useImageLookup.js, /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/Preview*.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/CatalogSidebar.jsx.

---
id: images-as-roles-url-citizens
status: done
priority: P1
tags: [architecture, images, data-model, library, refactor]
created: 2026-05-29
updated: 2026-07-12
done: 2026-07-12 — URL-bilder blir library-citizens. useImageStore: addLinkedImage(url, tagSeed) (dedupe på src, auto-skapar "Auto-imported"-folder, roll 'main' + rad-SKU, linked:true) + importUrlsToLibrary(entries) för bulk. Auto-import: useTableStore.updateCell mirror:ar URL i bildkolumn → library (kanonisk SKU_PATTERNS-tagg, best-effort try/catch, single-cell chokepoint). 🔗-märke på länkade bilder i FolderView + TableView. Bulk-migrering av befintlig URL-kolumn via "Import URLs to library" i kolumnens ⋯-meny (ColumnHeaderMenu→TableHeader, gör importen lokalt m. rows). Build+lint rent. NOTERAT (ej fixat, out of scope): DataTable.skuColumnIndex (rad ~518) använder fortf. non-kanonisk exakt-match ('sku'/'artikelnr') — instans av två-bilder-av-datat-klassen, bör bytas till SKU_PATTERNS i eget kort.
---
## P1b — URL-images blir library-citizens (full dualitets-eliminering)
Splittrat från ursprungliga images-as-roles-architecture. Förutsätter P1a images-as-roles-pipeline shippad.

Carls vision: alla bilder ÄR library_image-objekt — uppladdade blobs och länkade URLs delar samma metadata-shape (tags.roles, tags.skus, tags.categories). Folders är pure organisation. Render-pipeline har EN source (biblioteket). URL i en tabell-cell blir en input-genväg som auto-skapar ett library-entry.

Konkret jobb (~3-4h):
- ImageLibraryModal renderar URL-bilder med 🔗-länkikon i hörnet (identisk tagging-UX)
- Auto-import vid URL-paste i image-cell → ny library-entry i "Auto-imported"-folder med SKU-tagg från raden + roll 'main' default
- "Import existing URL-column to library"-knapp i ColumnFilter eller Content-tab för one-shot migration av befintliga kataloger
- Data-image-kolumnen kan hidden/legacy-markeras efter migration (men inte tas bort — BC för existerande)
- useImageStore actions: addLinkedImage(url, tagSeed), bulkImportFromColumn(headerIndex)

Dödar: image-source-conflict-hint (P3) helt (ingen konflikt om bara en source finns).

Påverkar: /Users/calpa/Developer/Produlog/src/store/useImageStore.js, /Users/calpa/Developer/Produlog/src/components/ImageLibraryModal.jsx (eller motsvarande), /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx, /Users/calpa/Developer/Produlog/src/hooks/useImageLookup.js (minor).

---
id: category-columns-as-roles
status: done
priority: P1
tags: [architecture, ux, categories, content-tab, data-table, library, refactor]
pr: #3
created: 2026-05-29
updated: 2026-05-29
---
## P1c — Category-kolumner som roller + auto-deriverad Kategori-tabell
Syskon till P1a images-as-roles-pipeline — samma roll-arkitektur men för text-kolumner och kategori-metadata. Diskuterades i samband med P1a-verifiering: GROUP BY-UI:t var binärt på en hårdkodad kolumn och hur category-images styrs var osynligt.

Carls vision:
- Användaren skapar egna kategori-kolumner i Produkttabellen och **rolltaggar** dem som "Category 1", "Category 2" osv (analog till image-roles main/packshot/lifestyle). Inga hårdkodade namn — användaren bestämmer.
- Från rolltaggade kategori-kolumner **auto-deriveras en Kategori-tabell** (egen vy under/bredvid Produkttabellen). Varje unikt värde i Category-1-rolltaggade kolumner blir en rad, samma för Category 2 osv.
- I Kategori-tabellen redigerar man **per-kategori metadata**: description-text + representationsbild (typiskt en miljöbild). Detta är där category-image-styrning blir explicit och visuell — inte i en obskyr "Img"-pille i sidebar.
- I Kategori-tabellen kan användaren även **ladda upp bilder direkt eller URL-importera** (analog till samma flöde i Produkttabellen). Bilderna auto-skapas som library-citizens — taggas med roll `category-1` / `category-2` + det specifika kategori-värdet (t.ex. `tags.categories: ['Mugs']`). Källan (URL / blob / fil) är ett implementationsdetalj — alla findbara från design/katalog-vyn.
- I Katalog/Design-delen väljer användaren **nivå att gruppera på** (Cat 1 / Cat 2 / Cat 1 → Cat 2). Group by-UI:t blir multi-nivå istället för binärt.

Löser:
- UX-mystery för category-images (P1a-uppföljning, Carl såg "Mugs"-header men förstod inte var bilden kom från).
- Subcategory-stöd som inte existerar i demo-seedarna idag.
- Group by-sektionen är binär på hårdkodad kolumn — blir nivåval över rolltaggade kolumner.
- Demo-data-overhaul-behovet (Carl: "ALLA demoprojekt ska ha relevant Category + Subcategory"). När systemet finns behöver vi seedar för det — naturlig del av samma jobb.

Konkret jobb (~8-12h, behöver design-skiss innan kodning):
- Text-kolumn roll-typ-system: `header.role: 'category-1' | 'category-2' | ...`. UI: rolltaggning på text-kolumn i Content > Columns (analog till image-roller).
- Ny vy: Kategori-tabell. Auto-deriveras från unika värden i rolltaggade kolumner. Per-rad: description + representationsbild + ev. färg.
- Persistens av per-kategori metadata: `documentStyles.categoryMeta: Record<role+value, {description, imageSrc, ...}>` eller separat store.
- Upload/URL-paste i Kategori-tabellen → auto-skapa library-entry med rätt rolltagg + kategori-värde. Samma motor som P1b. **Kan absorbera P1b** (URL-citizens engine) i denna feature.
- Group by-UI i CatalogSidebar: byt binär toggle till nivåval (Cat 1 / Cat 2 / Cat 1→Cat 2). Auto-detekterar rolltaggade kolumner.
- Render: CategoryHeader.jsx läser per-kategori metadata + cascading lookup.
- Demo-seedar: lägg till Category 2 (Subcategory) per brand med relevant struktur (t.ex. argile: Tableware > Mugs/Plates, Decor > Vases/Planters). Populera category-bilder per nivå.
- Library mental-struktur (icke-funktionell): seedar lägger category-bilder i en mapp "Category images" för läsbarhet i biblioteket. Mappar är bara visuell hjälp — tagging gör jobbet.

Föreslagen sequencing: P1c absorberar P1b (samma URL-citizens-engine behövs för båda). Demo-data-overhaul ingår i samma branch.

Påverkar: /Users/calpa/Developer/Produlog/src/components/catalog/CatalogSidebar.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/CategoryHeader.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/CategoryFilter.jsx, /Users/calpa/Developer/Produlog/src/store/useImageStore.js, /Users/calpa/Developer/Produlog/src/data/demoSeeds/*.js, ev. nya filer för Kategori-tabell-vyn + per-kategori metadata-store. Större designfas innan kodning.

---
id: inspector-as-data-editor
status: done
priority: P1
tags: [architecture, ux, inspector, catalog, data-editing, refactor]
branch: feat/inspector-as-data-editor
created: 2026-05-29
updated: 2026-07-12
done: 2026-07-12 — Levererat via P1d-passen (session 2026-06-01b: Inspector-as-data-editor 1/2/2.1 + DataDrawer kategori-mode + Collection click-to-edit, 10 commits live) och förädlat i 2026-06-02 (Catalog Inspector rik: Style|Data-flip, per-level Main/Sub-typografi, cascade-rename). Inspector är nu universell edit-hub i Catalog-läget. Stängt vid P1-genomgång 2026-07-12.
---
## P1d — Inspector blir universell edit-hub i Catalog-läget
Carls vision: man ska kunna utföra all normal dataredigering direkt från Catalog-läget via Inspector, så Data-läget inte behöver besökas för småfix. Idag visar Inspector bara meta-info + styling-länkar; ska bli en faktisk edit-yta som skriver tillbaka till tabellen (eller per-katalog override).

Konkret vision (från P1a/P1c-verifiering):
- Klick på category-header i katalogen → Inspector visar Title + Description + Image som EDITABLE fields
- Image-cell: upload / URL-paste / Pexels-stock / library-picker (samma trippelmotor som CategoryTable redan har)
- Plus positionerings- och styling-options för category-images (samma som finns för produktbilder idag)
- Klick på produkt-image: nu kan man bara override-style → utöka med edit av riktig URL, alt-text, name, price etc
- Vid save: dialog "Apply to this catalog only" vs "Apply to all catalogs (write to table)" — samma mönster som existerande produktbild-overrides

Lösningsmönster (skiss innan kod):
- Inspector-state-machine: detektera vald element-typ (category-header / product-image / product-name / product-price / …), rendera matching edit-form
- Två write-modes:
  - 'catalog' → useCatalogPageStore.overrides[elementId] (existerande mekanism)
  - 'table' → useTableStore.updateCell / updateCategoryImage / updateCategoryDescription
- Smart default: nya användare default 'catalog' (säkert), erfarna kan ändra
- Per-element opt-in vs scope-dialog vid varje save är öppen UX-fråga — designskiss ska avgöra

Konkret jobb (~6-10h efter designskiss):
- Designskiss FÖRST: vilka element-typer? Per-element field-list? Dialog vs inline confirm? Override visualisering (badge på Inspector-rubrik så användaren ser att fältet är katalog-only)?
- Inspector-komponent refaktor — split i ren render-layer + element-specific form-modules
- Per-element form-modules: CategoryHeaderForm, ProductImageForm, ProductTextForm, …
- Save-flow: scope-picker (catalog / table) + write-action dispatch
- Override-visualisering: subtle indicator i Inspector + i preview när ett fält är katalog-overridat
- E2E flow-test: category-header edit i Argile demo, verifiera persist + reset

Beroenden: Förutsätter P1c shippad (header.role + categoryMeta-pipeline). Kan absorbera ev. P1b URL-citizens delar (image-cell upload → library-citizen) om vi vill bygga den synergin samtidigt.

Mål: "användaren ska aldrig behöva lämna katalog-läget för normalt arbete" — premium-UX-vinst för Vanessa-personan.

Påverkar: /Users/calpa/Developer/Produlog/src/components/catalog/EditorInspector.jsx, ev. nya FormModule-filer, /Users/calpa/Developer/Produlog/src/store/useCatalogPageStore.js (write-actions), /Users/calpa/Developer/Produlog/src/store/useTableStore.js (write-actions). Större designfas innan kodning.

---
id: scale-categories-to-n-levels
status: todo
priority: P3
tags: [scalability, categories, architecture, parametrize]
created: 2026-05-29
updated: 2026-05-29
---
## Skala P1c-kategorisystemet från 2 → N nivåer
P1c shippades med 2 hårdkodade nivåer (category-1 + category-2) som täcker 95% av use-cases. Arkitekturen är agnostisk — det är 5 hårdkodade UI-ställen som måste parametriseras när en användare ber om 3+ nivåer (t.ex. enterprise med "Brand > Collection > Series > Variant").

5 ställen att utöka:
1. /Users/calpa/Developer/Produlog/src/utils/deriveCategories.js — `ROLE_ORDER = ['category-1', 'category-2']` → dynamisk array eller regex-match `^category-(\d+)$`
2. /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx — `CATEGORY_ROLE_OPTIONS` (3 entries) + `shortCategoryRoleLabel` map
3. /Users/calpa/Developer/Produlog/src/store/useTableStore.js — `ROLE_DEFAULT_NAME` map i `addCategoryColumn`
4. /Users/calpa/Developer/Produlog/src/components/table/DataTable.jsx — `['category-1', 'category-2'].map(...)` i Add-column-menyn
5. /Users/calpa/Developer/Produlog/src/components/catalog/CatalogPage.jsx GROUP BY-build-loop — bara primary + secondary idag, behöver tertiary/quaternary
6. /Users/calpa/Developer/Produlog/src/components/catalog/CategoryHeader.jsx — `isSubGroup` bool → tier-numeric för N-tier styling

Scope: ~1-2h totalt om vi gör allt parametriskt till en max-N-konstant (säg N=6). Eller mer om vi vill ha user-defined role-namn ("Brand", "Collection") istället för siffrade nivåer — då är det en mer fundamental scope-ändring (separate backlog: category-roles-user-defined).

Trigger: när en första riktig användare ber om 3+ nivåer. Bevaka via support-feedback. YAGNI tills dess.

---
id: featured-2up-layout
status: todo
priority: P3
tags: [feature, template, editorial, images]
created: 2026-05-29
updated: 2026-05-29
---
## Featured 2-up template (main + lifestyle + text per produkt)
Ny katalog-template enligt Carls spec: 2 produkter per sida med horisontell brytning i mitten av sidan. Varje produkt får en större main-bild parat med text + en mindre lifestyle/detail-bild. Editorial magazine-känsla. Bryter Cards-layoutens "one hero per card"-regel meningsfullt eftersom layouten är glesare (2 produkter istället för 3-6). Implementation: ny PreviewFeatured.jsx (mönster från PreviewCards/Editorial), entry i catalogTemplates.js, ev. nya documentStyles för att styra layout-split + image-size-ratios mellan main och secondary. Stor scope (~3-4 tim isolerat) men öppnar för mer bild-rik storytelling i kataloger.

---
id: image-source-conflict-hint
status: done
priority: P3
tags: [ux, polish, content-tab]
created: 2026-05-28
updated: 2026-08-17
done: 2026-08-17 — ColumnFilter.jsx: när tabellen har BÅDE en rå data-Image-kolumn (header.type==='image', URL-celler) OCH minst ett product-folder i biblioteket visas en tyst info-rad direkt under "Images library"-mastertogglen: "Both an Image column and the library are active. When a row's Image cell has a URL it's used first — the library fills in only where that cell is empty." Prioriteten verifierad mot renderkoden (PreviewCards.jsx kaskad: kolumn-URL → library-match → kategori). Detektionen skiljer rå 'image' (URL) från 'image-library' (biblioteks-kolumn) — hinten gäller bara den förra. Engelsk sträng medvetet (hela Images-sektionen är hårdkodad engelska; svep in i i18n-inspector-svenska-passet). VERIFIERAT i Chrome: inget falskt positivt (demon saknar rå URL-kolumn → hinten korrekt frånvarande), panelen renderar utan fel; build+lint rent. OBS: positiva visuella fallet (båda källor aktiva) ej triggat live — kräver en CSV med image-URL-kolumn; hinten är en statisk gated div, säker by construction.

---
id: images-pseudo-column-clarity
status: done
priority: P1
tags: [ux, polish, content-tab]
created: 2026-05-28
updated: 2026-07-12
done: 2026-07-12 — ColumnFilter.jsx: "Image library folders"-headern fick en riktig master-checkbox (bild-badge + label "Images library (from folders below)") som vid uncheck rensar productImageType+categoryImageType (alla folders av) i ett grepp, och vid check väljer alla folders. Distinktionen mot data-kolumnen Image tydlig. Lint rent.
---
## Tydligare Images-pseudokolumn (checkbox + label)
Den lila Images-raden i ColumnFilter går inte att avaktivera via checkbox — användaren måste hitta folder-checkboxes som scrollar nedanför. Fix: ge raden äkta checkbox som när den unchecks rensar productImageType + categoryImageType (uncheckar alla folders). Plus tydligare label "Images library (from folders below)" så distinktionen mot data-kolumnen Image blir klar. Påverkar /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx. ~30 min.

---
id: image-role-selector
status: done
priority: P2
tags: [feature, ux, images, content-tab]
branch: feat/image-role-selector
pr: bb39bf7
created: 2026-05-28
updated: 2026-05-28
---
## Roll-väljare för catalog-bilder (main/packshot/lifestyle)
useImageLookup är hårdkodad att alltid prio:a role: main. Lägg till en dropdown i Content-tab → Columns → Images-sektionen: "Visa bilder med roll: [main ▾]" med valbara roller från användarens taggar (main/packshot/lifestyle + custom roles). useImageLookup tar in vald roll som arg och prio:ar den; fortsätter med any-role-fallback. Möjliggör ren packshot- eller miljöbild-katalog. Påverkar /Users/calpa/Developer/Produlog/src/hooks/useImageLookup.js + /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx + ev. documentStyles-fält catalogImageRole. ~1 tim.

---
id: brand-colors-kit-merge
status: done
priority: P3
tags: [ux, cleanup, design-tab]
branch: refactor/brand-colors-kit-merge
pr: 1adc94d
created: 2026-05-28
updated: 2026-05-28
---
## Slå ihop Brand colors + Brand Kit till en sektion
Design-tab i CatalogSidebar har TVÅ sektioner som båda visar samma 4 brand-swatches (Ink/Paper/Accent/Muted): "Brand colors" överst (read+edit) och "Brand Kit" längst ner (save preset + Apply to catalog + Save current). Page Size + Typography + Page Elements ligger MELLAN dem → användaren scrollar förbi orelaterade panels för att hitta save-funktionen. Konsolidera: Brand colors-sektionen behåller swatches, save/apply-presets flyttas in som sub-controls (kollapsbar eller liten meny). Halverar antal sektioner i Design-tab + binder ihop konceptuellt relaterade kontroller.

---
id: pagerail-merge
status: done
priority: P1
tags: [bugfix, merge-pending]
branch: fix/pagerail-mirror-data-pages
created: 2026-05-28
updated: 2026-05-28
---
## Avgör PageRail-bugg merge
PageRail visade 1 sida när canvas renderade 7 (60 produkter → 7 kortsidor). Fix på branch fix/pagerail-mirror-data-pages (commit b781657) verifierad på :5176: rail visar 7 data pages, click "2/7" → "Page 5 of 11", inga console errors. **Drag-refactor (entry/posOf-based) är inte interaktivt re-testad** — behöver det innan merge. Merge → main = CF prod-deploy.

---
id: cat-rename-merge
status: done
priority: P1
tags: [refactor, merge-pending]
branch: feat/category-subcategory-rename
pr: f4ae2b5
created: 2026-05-28
updated: 2026-05-28
---
## Merga Category/Subcategory rename
"Category 1/2" → "Category"/"Subcategory" i /Users/calpa/Developer/Produlog/src/data/sampleData.js (commit f4ae2b5, pushed, ej mergad). Prod-data **redan migrerad** via Supabase-direct → kod och data är ur synk tills branch mergas. Trivial rebase, ren sampleData.js-edit. Carls localStorage table-cache fortsätter visa gamla namn tills cache rensas eller en save pushar igenom — inte branch-blocker.

---
id: toolbar-tooltip-overflow
status: done
priority: P2
tags: [bugfix, ui, polish]
branch: fix/toolbar-tooltips
pr: 31453bb
created: 2026-05-28
updated: 2026-05-28
---
## Katalog-toolbar tooltips renderar ovanför viewport
Hover-tooltips på katalog-sidans översta meny (PRESENT, EXPORT m.fl.) positioneras ovanför knappen och hamnar utanför viewport eftersom toolbaren sitter mot skärmtoppen — användaren ser aldrig hjälptexten. Fix: flytta tooltips till placement="bottom" (eller smart auto-flip via Floating UI om vi använder det). Gäller alla top-bar knappar; sannolikt en delad Tooltip-komponent i /Users/calpa/Developer/Produlog/src/components/.

---
id: team-invite-ui
status: todo
priority: P4
tags: [growth, team, paid-readiness]
created: 2026-05-28
updated: 2026-05-28
---
## Team invite UI + role-gating
Full SQL-schema finns i /Users/calpa/Developer/Produlog/src/data/teamSchema.sql (teams, team_members, team_invitations med RLS), men noll invite-UI / role-gating; appen läser bara teams. Unlock för team-tier pricing.

---
id: column-title-override
status: done
priority: P4
tags: [feature, catalog, polish]
branch: feat/column-title-override
pr: 5bc661e
created: 2026-05-28
updated: 2026-05-28
---
## Column title override i catalog
Låt användaren override hur en kolumn-titel visas i katalogen utan att röra raw-table-namnet. Ny documentStyles.columnTitleOverrides: { [index]: string } + inline-editable column name i ColumnFilter sidebar. Rendering-branch i alla 4 Preview-filer läser override först, fallback header.name. Frustration: "Bild-URL (Huvudbild)" hamnar som ful katalog-rubrik även när underliggande kolumn måste behålla det namnet för tydlighet.

---
id: product-form-wizard
status: todo
priority: P4
tags: [feature, vanessa, growth]
created: 2026-05-28
updated: 2026-05-28
---
## Product Form Wizard
Steg-för-steg guidad produkt-inmatning för icke-tekniska användare (Vanessa-persona). Som att lägga till Instagram-story — ett fält i taget istället för table-rad. Sänker tröskeln för cold-start. Stor scope (1-2 dagar) men hög cold-start-konverterings-potential.

---
id: beta-outreach-cold-icp
status: doing
priority: P2
tags: [marketing, outreach, growth]
resources: [Lång DM + connect-noter | /Users/calpa/PA/Documents/Projects/Produlog/outreach-drafts-2026-06-18.md, Intro-ask manus | /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md, Boknings-länk | https://calendar.app.google/cpD1Z1Qb6VQBhSAL9]
created: 2026-06-18
updated: 2026-06-23
---
## Beta-outreach: kalla ICP-brands
Privat ICP-validering före publik launch (beslut 2026-06-11). Mål: nå små grundarledda nordiska produktvarumärken med säsongssortiment/wholesale som själva känner katalog-smärtan. LinkedIn-manus B ("brain-pick, inte sälj"), inte beta-säljet.

**Första vågen utskickad 2026-06-23** — alla 9 researchade brands kontaktade:
- Mejl (6): Bengt & Lotta, Wild & Arrow, SO SWEDEN, Mantle, All Blues, Pappelina
- IG-DM (3, saknade publik mejl): Colekt, Nóttnuit, Ennui Atelier (Insta klipper vid ~1000 tecken → den långa DM:en korta-versionerades; bokningslänken måste få plats)
- Svar: Ennui Atelier pingade tillbaka 2026-06-23 (~12 min, troligen auto-bekräftelse — verifiera)

**Våg 2 researchad 2026-06-23** — 9 nya brands verifierade (8 ★★★ + 1 ★★), personliga utkast (lång DM + connect-not) + kontaktvägar klara, ej skickade än: Fine Little Day, Garbo&Friends, Brita Sweden, Maria Nilsdotter, Drakenberg Sjölin, Björk & Berries, Blue Billie, Växbo Lin, Klinta. Utkast: /Users/calpa/PA/Documents/Projects/Produlog/outreach-drafts-2026-06-23.md

Håll kortet i Doing: outreach är en pipeline, inte klar efter första utskicket. Nästa: (1) skicka våg 2, (2) följ upp tysta efter ~1 vecka, (3) hantera svar, (4) fortsätt fylla på (stretch-lista + research fler). Logg per brand i /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md

Detaljerad brand-lista, manus och logg:
- /Users/calpa/PA/Documents/Projects/Produlog/outreach-drafts-2026-06-18.md
- /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md

---
id: beta-outreach-warm-leads
status: doing
priority: P2
tags: [marketing, outreach]
resources: [Outreach-logg + manus | /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md, Boknings-länk | https://calendar.app.google/cpD1Z1Qb6VQBhSAL9]
created: 2026-06-18
updated: 2026-06-18
---
## Beta-outreach: varma reaktiveringar
Personer som redan sett/gillat Produlog — egen track, separat från kall brain-pick. Pitch: "vi är live (beta), vill du testa gratis", inte intro-ask.

Cathy Nordström kontaktad 2026-06-17 (LinkedIn-connect + gratis beta-invite), väntar svar. Nästa: följ upp + fyll på fler varma leads.

Logg: /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md

---
id: intro-ask-network
status: todo
priority: P3
tags: [marketing, outreach]
resources: [Intro-ask manus | /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md]
created: 2026-06-18
updated: 2026-06-18
---
## Intro-ask till nätverket
DM-fråga (variant A, svenska) till vänner/nätverk: "känner du någon på ett produktvarumärke som gör kataloger/prislistor?" Kräver bara ett namn, inte ett beslut — intro-givaren ser bra ut, det är expertis-ask inte sälj.

Skicka till: Jossi, Maria (Emilkärran / Svenska Presenter), gamla ES-kollegor med brand-partnerships. Manus: /Users/calpa/PA/Documents/Projects/Produlog/outreach-intro-ask.md

---
id: public-launch-announcement
status: todo
priority: P3
tags: [marketing, launch, growth]
created: 2026-06-18
updated: 2026-06-18
---
## Publik launch (LinkedIn-announcement)
Bred publik announcement av Produlog. Medvetet parkerad bakom privat ICP-validering (beslut 2026-06-11: validera med en handfull riktiga användare först, undvik att bränna launchen för tidigt).

Trigger: när beta-outreach gett tillräckligt med signal/feedback. Innehåll: problemet (copy-paste → InDesign) + magin (sekunder), inte en feature-lista.

---
id: i18n-inspector-svenska
status: done
priority: P2
tags: [i18n, ux, inspector, cowork-feedback]
created: 2026-07-10
updated: 2026-07-10
---
## ✅ I HUVUDSAK LÖST — stängt 2026-08-25 efter MÄTNING, inte efter att ha körts som skrivet
Kortet skrevs 2026-07-10. i18n-skivorna i augusti (session 08-19b: ram, inspektor ~100 nycklar, element-selektion ~250 nycklar) åt upp det utan att kortet uppdaterades.

MÄTT 2026-08-25 före något arbete: inspektor-filerna har 237 `t()`-anrop, och `translations.js` har **1430 nycklar i BÅDE en och sv — noll saknade åt något håll**. De exakta strängar kortet klagar på (LAYOUT, PER ROW, DENSITY, ACCESSORIES) finns inte kvar i koden.

KVAR VAR EN ENDA: `elementBodies.jsx` hårdkodade `<strong>Data</strong>` i hjälptexten under kategori-rubriksektionen — och den var dessutom FEL i svenska, för fliken heter "Tabeller". Nu `t('navTables')`.

LÄXA: ett kort som ligger sju veckor beskriver inte nödvändigtvis nuläget. Mät före du kör — annars bygger man om något som redan är byggt.

REST (eget litet kort om Calle vill): en lint-vakt mot nya hårdkodade strängar i inspector-filerna, så halvläget inte kan återuppstå tyst.

## HISTORIK — Fullständig svenska i höger-inspektorn (halvöversatt 2026-07-10)
Cowork-rapport 2026-07-10 fynd 6 (Håkan E2E): SV-läget översätter vänsterpanelen men hela höger-inspektorn förblir engelsk (LAYOUT, PER ROW, DENSITY, ACCESSORIES, "Link products with an Accessory of column") och brödtext under TYPOGRAFI. Halvöversatt känns mindre pålitligt än helt engelskt — premium-personan straffar inkonsekvens.
Omfattning: Inspector-panelerna (CatalogInspector, panelControls-primitiverna, AccessoryStrip-kontroller, typografi-sektionerna) behöver t()-nycklar + svenska strängar i translations.js. Stort men mekaniskt — gör i ett svep så inget nytt halvläge uppstår, och lint-vakta gärna hårdkodade strängar i inspector-filerna efteråt.

---
id: new-version-hint
status: done
priority: P3
tags: [ux, deploy, reliability, cowork-feedback]
created: 2026-07-10
updated: 2026-08-17
done: 2026-08-17 — vite.config.js: BUILD_ID = git short-hash (fallback timestamp), injiceras som import.meta.env.VITE_BUILD_ID + en plugin (emitVersionJson, apply:'build') skriver /version.json = {v:BUILD_ID} i bundlen. src/hooks/useVersionCheck.js pollar /version.json (no-store) på mount + var 5:e min + vid window-focus/visibilitychange, jämför mot laddad VITE_BUILD_ID, sätter true vid skillnad och slutar polla; varje felväg (offline/404/malformad) = no-op → aldrig falskt larm. src/components/common/UpdateToast.jsx = diskret nedre-mitten-pill "En ny version av Produlog finns · Ladda om · ✕" (i18n sv/en), monterad i main.jsx bredvid ConsentBanner (z under consent så första-laddaren ser samtycket först). Tyst i dev (ingen version.json → 404). VERIFIERAT i Chrome mot prod-bygge (vite preview): baseline versioner matchar → ingen toast; skrev om /version.json till nytt id + focus → toast dök upp (rätt stil/placering/svenska); "Ladda om" → sidan laddade om (sentinel raderad). Build emitterar version.json (hash matchar HEAD). Build+lint rent.

---
id: kaisa-thread-persistens
status: done
priority: P3
tags: [kaisa, ux, cowork-feedback]
created: 2026-07-10
updated: 2026-08-17
done: 2026-08-17 — useAssistantStore speglar nu tråden till sessionStorage (nyckel BASE_KEYS.assistant='produlog-assistant', workspace-scoped via wsKey) på varje add/update/clear. slimForStorage() strippar det som inte ska överleva en omladdning: väntande proposals + kvittots tunga composite-snapshot (receipt.snapshot) — bara text + show_me-mål + kvittostatus (undone) persistas. Id-räknaren återupptas från hydrerad tråd så nya id:n ej krockar. AssistantWidget: Ångra-knappen visas bara när snapshot finns kvar (samma session) — persisterade kvitton visar posten utan död Ångra-knapp. sessionStorage (ej localStorage) medvetet valt: tråden är en arbetssession, rensas när fliken stängs. VERIFIERAT i Chrome (:9003, demo/Maja): skickade meddelande → sessionStorage fick 2 msg (0 snapshot-läcka) → reload → tråden rehydrerades och renderades i panelen (user-fråga + Kaisas svar), överlevde även navigering Data→/catalog. Build+lint rent.

---
id: pdf-perf-storkatalog
status: todo
priority: P3
tags: [pdf, performance, cowork-feedback]
created: 2026-07-10
updated: 2026-07-10
---
## PDF-export perf-test: 501 sidor
Cowork R4 fynd 5: 1000 rader → 501 sidor pagineras korrekt i editorn (~9–15 s, nu med "…"-indikator). PDF-exporten (/api/render-pdf via CF Browser Rendering) är INTE testad på den volymen — risk för timeout (45 s-gränsen) eller minnestak. Testa 501-sidorskatalog end-to-end; överväg per-sektion-rendering eller höjd timeout om det spricker.

---
id: empty-state-aktiveringstrappa
status: done
priority: P1
tags: [ux, activation, premium, vanessa, cowork-feedback]
created: 2026-07-10
updated: 2026-07-12
done: 2026-07-12 — Inline checklist-kort (Calles val 2026-07-12) i hemvyns topp (TablePage): src/components/onboarding/ActivationChecklist.jsx. 3 steg, var och en härledd ur RIKTIGT store-state så de bockar av sig själva och hela kortet försvinner när alla 3 klara: (1) Name your brand = profile.brandName satt → /profile, (2) Upload product photos = ≥1 bild i biblioteket → /images, (3) Set up your collection page = profile.seasonTitle satt → /catalog. Progressbar + dismissbar (localStorage pl-activation-dismissed). Build+lint rent. Framtida polish: kunde återanvända Kaisas "Visa mig"-spotlight per steg (valdes bort till förmån för robust inline-kort).
---
## Tomt-läge-aktiveringstrappa: stäng gapet mellan /demo-glansen och eget konto
Cowork R6 fynd 2 (Vanessa-review): /demo säljer drömmen perfekt (Nordbrenn-hero, collection-sida, foton, färgprickar) men ett nystartat eget konto ser ut som en annan produkt — "Untitled catalog", "Workspace", grå platthållarkort, och inget knuffar mot de tre steg som ger demo-känslan. Bygg en synlig "gör din katalog demo-fin"-trappa i eget-kontots tomma läge: (1) döp katalog/varumärke, (2) ladda upp produktfoton (återanvänd Kaisas Visa mig-spotlight!), (3) aktivera collection-sida. Byggstenarna finns — de säljs inte. Bedömd som största kvarvarande betalviljeblockern.

---
id: katalognamn-i-onboarding
status: done
priority: P2
tags: [onboarding, ux, vanessa, cowork-feedback]
created: 2026-07-10
updated: 2026-07-13
done: 2026-07-13 — Ingen kall "Untitled catalog" mer på topbaren. CatalogPage: docName default '' + seed-en-gång-effekt som ärver varumärket ("Nordbrenn Lighting Catalog") när brandName finns (sätts av generate-flödet OCH manuellt via Profile). EditorAppBar-inputen fick placeholder "Name your catalog" (bjuder in i stället för död default), CatalogMobile-fallback likaså. PDF-filnamnet var REDAN varmt (ExportDialog buildFilename härleder ur brandName, ej "Untitled") — så den delen av kortet var redan löst. Live-verifierat: efter generate-flödet visar topbaren varumärkes-härlett namn. KVAR (litet, ej blockerande): manuella 4-stegs-wizarden frågar fortf. inte efter namn (får platshållaren) + docName persistas ej över reload (lokal state, seedas om från brand varje gång).
## Katalog + varumärke ska få namn tidigt (aldrig "Untitled catalog" på värdeytor)
Cowork R6 fynd 3a: default-namnen "Untitled catalog" och "Workspace" syns på de mest värdefulla ytorna — topbaren och PDF-filnamnet ("catalog-2026-07-10.pdf"). Onboardingen frågar rollfrågor men aldrig företags-/katalognamn. Fixa: namnfält i onboardingen (eller låt Kaisa föreslå ur importdatat), PDF-filnamn från katalognamnet, och topbar-platshållare som uppmanar ("Namnge din katalog") i stället för "Untitled".

---
id: prissida-signal
status: done
priority: P2
tags: [monetization, landing, vanessa, cowork-feedback]
created: 2026-07-13
updated: 2026-07-13
done: 2026-07-13 — Betalvilja har nu någonstans att landa OCH mäts. Ny /pricing-route (src/components/auth/PricingPage.jsx, publik): ärlig beta-framing ("gratis under beta, så här blir det vid launch, betausers låser early-bird"), 3 tiers (Beta gratis / Studio €15 / Team €49, "planned"), + HÅRD signal-fångst: "I'd pay for this"-mejlformulär som insertar i contact_messages (→ notify-contact → Calles inbox, samma pipeline som landningens kontakt) + PostHog-event (pricing_intent/pricing_tier_click, gatade av consent). Ingångar: landningens PRICE-rad ("see pricing →"), footer ("pricing"), OCH in-app Upgrade-knappen (bg-remove-premium) → /pricing i st.f. window.alert. Klick = starkaste efterfrågesignalen, nu spårbart. Build+lint rent.
## Prissignal: Vanessa vill betala men hittar ingen prissida
Cowork R6 fynd 3e: enda betalsignalen i appen är "Background remove PREMIUM · Free preview: first 3 images" — bra diskret. Men när betalviljan väl finns finns ingenstans att gå: landningssidan säger bara "Free during private beta". Lägg en enkel pris-sektion/sida (även om priset är "beta = gratis, detta kommer kosta X vid launch") så att betalvilja kan landa någonstans och mätas (klick = starkaste signalen).

---
id: pagenumber-cover-and-per-page-allow
status: todo
priority: P3
tags: [design, evals, polish, cover]
created: 2026-08-25
---
## Omslagets sidnummer + design-lintens allow är för grov (per roll, inte per sida)
Två sammanhängande rester efter [[pagenumber-contrast-fas-c]] 2026-08-25.

**1. Omslagets siffra.** Datasidornas sidnummer härleds nu ur papperet och klarar 4.5–7.6. SPECIALSIDOR (omslag, säsong, brand, TOC) behåller den ljusa neutralen `#9ca3af`, eftersom siffran där ligger på en komponerad yta — en hjältebild vars ton koden inte känner. På mörka omslag läser den bra (editorial-red passerar), på ljusa gör den det inte (warm-sand 2.0, nordic-minimal/tokyo/rayon 2.54). Det är samma klass som text-över-omslagsbild, som redan har en lösning i huset: scrim (`coverScrim`) eller `onDark`-logiken i FrontCoverContent. FÖRSLAG: låt sidnumret på specialsidor följa samma onDark-bedömning som omslagets övriga text, i stället för en fast neutral.

**2. Grinden kan inte uttrycka sanningen.** `allow.lowContrastRoles` gäller en roll på ALLA sidor i fixturen. Fyra fixtures måste därför allow-lista `pageNumber` för OMSLAGETS skull — vilket samtidigt gör grinden blind för en framtida regression på deras DATASIDOR. Elementets id (`page::pageNumber`) är detsamma på varje sida, så `lowContrastElementIds` hjälper inte heller. FÖRSLAG: låt `auditInPage` bära sidindex/sidtyp per violation och tillåt `allow.lowContrastRoles` att kvalificeras (t.ex. `"pageNumber@special"`). Då blir allow-posten exakt så bred som sanningen. (Att i stället ge specialsidors sidnummer ett EGET element-id vore mer objektkontrakts-riktigt men orphanar befintliga overrides — väg det.)

---
id: sista-sidan-balans
status: done
priority: P3
tags: [pdf, layout, pagination, cowork-feedback]
created: 2026-07-10
updated: 2026-07-10
---
## Sista katalogsidan: ensamt kvarlöpar-kort ser övergivet ut
✅ LÖST 2026-08-25 — och UTAN att röra pagineringsmotorn.

Cowork R7 fynd 3: udda antal produkter ger en sista PDF-sida med ETT kort uppe till vänster och resten tomt. Reproducerat (Warm Sand, 10 produkter → sidor [9, 1]): kortet låg uppe till vänster med ~92% av sidan tom, och det läser som att något gick fel i sista steget.

FIXEN ÄR AVSIKTLIGT DEN MINSTA MÖJLIGA: `orphanColumnStart` (`src/lib/pageBalance.js`) flyttar bara STARTSPALTEN för sidans första kort så resten centreras horisontellt. Korten behåller sin bredd, radhöjden är orörd, pagineringen rörs inte alls.

🔑 CENTRERA INTE VERTIKALT. Det är redan prövat och REVERTERAT — `alignContent: 'space-evenly'` gjorde en halvfull sista sida vertikalt centrerad med en tredjedel tomt ovanför, vilket läste som trasigt snarare än som luft (cowork R2 fynd 5). Läxan låg redan som en kommentar i PreviewGrid; den räddade mig från att göra om samma sak.

🔑 FEL FIL FÖRST: jag ändrade PreviewGrid och renderingen såg identisk ut — Warm Sand kör `layout: 'cards'`, alltså PreviewCards. Det finns FYRA kort-/sidrenderare (cards, grid, table, editorial) och en regel som bara ligger i en av dem ser ut att fungera tills någon byter mall. Regeln bor därför i en delad helper som BÅDA kort-renderarna importerar.

VERIFIERAT: `tests/e2e/page-balance.spec.js` vaktar båda halvorna — matematiken (1 av 3 → spalt 2, 2 av 4 → spalt 2, full rad → 0, en-spaltslayout → 0) OCH att en FULL sida inte får en enda förskjuten kolumnstart. Den andra halvan är den som annars går sönder tyst. design-lint 8/8 (orphan-regeln fortsatt aktiv), e2e 9/9, conductor 30/30.

KVAR (medvetet ej gjort): att ge kvarlöparna SÄLLSKAP (kontaktblock/collection-innehåll) är en riktig feature, inte en balansering — det hör till special-sid-innehåll och bör tas som eget kort om Calle vill ha det.

---
id: prod-readiness-review-2026-07-11
status: done
priority: P2
tags: [audit, readiness, reference]
created: 2026-07-11
updated: 2026-07-11
done: 2026-07-11 — 13-dimensioners production-readiness-review körd (Adams checking-production-readiness-skill, 13 parallella agenter). Totalscore 5.3/10. Fullständig rapport + fynd sparade i minnet (session_2026-07-11).
---
## Production Readiness Review 2026-07-11 — score 5.3/10 (referenskort)
Körde Adams `checking-production-readiness`-skill mot hela kodbasen (13 read-only agenter, en per dimension). Scores: Security 6, Error Handling 5, Data Integrity 5, Performance 5, Observability 5, Testing 2, Code Quality 7, Deployment 7, API 6, Frontend 6, Dependencies 6, Config 7, Legal 3.
BESLUT (Calle 2026-07-11): gör INTE hela listan nu — flaskhalsen är efterfrågan/aktivering, inte produktionshärdning. Endast de absolut nödvändigaste + billigaste-som-inte-blir-billigare-med-tiden görs nu (error boundary + policy-korrigering, båda klara). Resten backloggad nedan.
Alla kort nedan (readiness-*) kommer härifrån. Full rapport med file:line + propagation i session_2026-07-11 (minnet).

---
id: readiness-error-boundary
status: done
priority: P1
tags: [readiness, error-handling, frontend, vanessa]
created: 2026-07-11
updated: 2026-07-11
done: 2026-07-11 — src/components/common/ErrorBoundary.jsx + wrap i main.jsx. Fångar render-krasch → vänlig recover-UI (reload + kontakt) istället för vit skärm. Rapporterar till posthog.captureException om finns + console. Build + lint grönt. EJ deployad ännu.
---
## Error boundary — sluta white-screena vid render-krasch
Innan: ingen ErrorBoundary i hela SPA:n → ett render-fel = vit skärm utan väg tillbaka (värst för icke-tekniska Vanessa som inte kan felsöka). Nu wrappad på toppnivå. KLART. (Nästa steg: verifiera live i Chrome + deploy.)

---
id: readiness-privacy-subprocessors
status: done
priority: P1
tags: [readiness, legal, gdpr]
created: 2026-07-11
updated: 2026-07-11
done: 2026-07-11 — src/components/legal/PrivacyPolicy.jsx: tog bort den FALSKA meningen "we do not use third-party tracking cookies" (PostHog+GA körs), la till Anthropic/OpenAI/Cloudflare/Resend/Pixabay/Unsplash/PostHog/GA som underleverantörer, bytte Vercel→Cloudflare, ny datering 2026-07-11. EJ deployad ännu.
---
## Integritetspolicy — korrigera falsk cookie-mening + disclosa AI-underleverantörer
Två GDPR-kritiska textfel fixade: (1) policyn förnekade tracking-cookies medan PostHog+GA kör; (2) Anthropic (Kaisa + design-analys tar emot användardata) var odisclosad. Textredigering, KLART. (Nästa steg: deploy + verifiera /privacy-policy live.)

---
id: readiness-gdpr-consent-banner
status: done
priority: P1
tags: [readiness, legal, gdpr, analytics]
created: 2026-07-11
updated: 2026-07-12
done: 2026-07-12 — Default-deny gating: index.html sätter gtag consent 'default' denied + posthog opt_out_capturing_by_default:true (inga events/cookies förrän opt-in), återställer opt-in för återvändande som redan samtyckt. Ny ConsentBanner.jsx (global i main.jsx, syns på alla routes inkl. landning) med Accept/Decline + länk till /privacy-policy → opt_in_capturing + gtag consent update. Val persistas i localStorage (pl-analytics-consent). Legal-kritikern nu HELT löst (text 07-11 + banner 07-12). KVAR (ej P1): isolera PostHog-projektet från carlpalmquist.com/Renofine.
---
## GDPR consent-gate för PostHog + GA (bygg banner)
Policytexten är nu ärlig, men PostHog+GA laddar och trackar EU-besökare på page-load UTAN samtycke (index.html:20-36) — ePrivacy/GDPR-brott. Bygg en lätt consent-banner (default-deny i EU) som gatar posthog.init + gtag bakom opt-in, eller region-detect + default-deny. PostHog-projektet är dessutom delat med carlpalmquist.com + Renofine — överväg att isolera. Detta är den återstående halvan av Legal-kritikern (textdelen klar).

---
id: readiness-cloud-save-data-safety
status: done
priority: P1
tags: [readiness, data-integrity, error-handling, dataloss]
created: 2026-07-11
updated: 2026-07-12
done: 2026-07-12 — src/lib/cloudStorage.js omskriven: (1) payload behålls tills upsert LYCKAS + bounded exponential backoff-retry (MAX 4, 2^n s cap 15s) — inga tyst tappade saves; (2) optimistisk samtidighet via updated_at-guardad UPDATE (.lte(updated_at, known), atomär i Postgres, migreringsfri) — en andra session kan inte längre tyst klottra över en nyare snapshot; konflikt → skippa clobber + notifyConflict (ny subscribeSaveConflict pub/sub) + reload-uppmaning; (3) beforeunload använder keepalive-fetch (sendExitBeacons) mot Supabase REST istället för async-flush som ej hann → sista ≤1s-editen räddas. Demo-kontot behåller enkel LWW (single-writer). Build+lint rent, alla anropare kompatibla. Ej UI-inkopplat: subscribeSaveConflict finns men ingen reload-prompt lyssnar än (framtida kort).
---
## Cloud-save datasäkerhet: retry + optimistisk samtidighet + sendBeacon-flush
Tre relaterade datalucker i src/lib/cloudStorage.js: (1) misslyckad debounced save släpps tyst — pendingSaves[storeKey] raderas FÖRE upsert-await, ingen retry (:128-129,167-172); (2) rena last-writer-wins utan version/updated_at → två samtidiga sessioner klottrar över varandras hela blob (:158-167, propagerar till alla store-persist); (3) beforeunload-flush är async och hinner inte → sista ≤1s-editen tappas (:180-253). Fix: behåll payload tills upsert lyckas + bounded backoff-retry; lägg version/updated_at optimistic-concurrency; sendBeacon/keepalive för exit-flush. Samma buggklass som orsakade 3-dagars-outagen. Calle kör själv parallella sessioner → (2) biter på riktigt.

---
id: readiness-pdf-endpoint-hardening
status: done
priority: P2
tags: [readiness, security, api, cost]
created: 2026-07-11
updated: 2026-08-25
done: 2026-08-25
---
## ✅ LÖST 2026-08-25 — PDF-endpoint: JWT-krav + SSRF-stopp + burst-broms
URSPRUNG: functions/api/render-pdf.js var oautentiserad och validerade path bara med `startsWith('/')`.

**SSRF — verifierat, inte antaget.** `new URL('//attacker.com/x', origin)` löses till `https://attacker.com/x`, och den headless-browsern navigerade dit **med anroparens seedade localStorage-credentials**. Nu avvisas `//`-prefix och backslash, och efter parse krävs dessutom `target.origin === origin` (hängslen och livrem — vad parsern än gör får den inte lämna origin). Testet läser gate-villkoret ORDAGRANT ur källfilen så det inte kan divergera, och skriver ut vad gamla regeln hade släppt igenom: `//attacker.com/x` och `/\attacker.com` → båda `https://attacker.com`.

**AUTH.** Supabase-token verifieras server-side mot `/auth/v1/user`. Projektets URL är PINNAD i koden, medvetet — att härleda den ur tokenens `iss` hade låtit en angripare peka verifieringen mot sin egen alltid-ja-server. Både URL och publishable key är publika (ligger i klient-bundlen), så pinningen läcker ingenting. `/demo/*` lämnas ÖPPET by design: en besökare som exporterar demo-katalogen är ett trattsteg, inte missbruk — att gate:a det hade brutit gästflödet.

**BACK-COMPAT:** tokenen plockas ur `auth.value` (sessions-bloben klienten redan skickar) ELLER ur en `Authorization: Bearer`-header → ExportDialog behövde inte ändras. Både plain JSON och `base64-`-wrappad sessionslagring hanteras, så en supabase-js-bump inte tyst gör varje export till 401.

**COOKIES:** `domain` pinnas nu till target-hosten i stället för att tas från request-bodyn.

**RATE-LIMIT:** en ÄRLIG burst-broms (5/min per user-id eller IP) — per isolate, alltså INTE en global limiter. Kommentaren i koden säger det rakt ut så den inte förväxlas med det riktiga skyddet. Se `pdf-endpoint-durable-ratelimit`.

KVAR: bygg grönt, SSRF-svit 10/10 + token-extraktion 5/5. Ej drivet mot prod-endpointen (kräver deploy + Browser Rendering).

---
id: readiness-paid-endpoints-metering
status: done-pending-deploy
priority: P2
tags: [readiness, security, api, cost]
created: 2026-07-11
updated: 2026-08-25
---
## Mät + validera de betalda edge-funktionerna
analyze-image/analyze-design/pixabay-search saknar per-user-mätning (till skillnad från agent-route). analyze-image litar dessutom på klient-skickad systemPrompt och validerar aldrig imageBase64 innan OpenAI-anropet (supabase/functions/analyze-image/index.ts:29,56,61) → vem som helst med den publika anon-nyckeln kan omdirigera Calles OpenAI-räkning. Fix: portera agent-routes usage-limiter, hårdkoda systemPrompt server-side, avvisa/capa imageBase64. Även: drivna CORS-listor (tre fns listar :5174-5176, ej :5003) → bryt ut delad getCorsHeaders.

## ✅ BYGGT 2026-08-25 — ⚠️ VÄNTAR PÅ EDGE-DEPLOY + MIGRERING AV CALLE

**MÄTT FÖRE ARBETE (kortet stämde delvis — ett hål var värre, två var mindre):**
- ✅ **analyze-image var verkligen öppet, och värre än beskrivet.** Klienten anropade det med den PUBLIKA anon-nyckeln (`aiImageAnalyzer.js:88`), inte en session. `systemPrompt` kom från bodyn. Och `imageBase64` gick RAKT in i OpenAI:s `image_url.url` — OpenAI hämtar http(s)-URL:er själv, så det var inte bara ett kostnadshål utan ett **hämta-godtycklig-URL-primitiv** på vårt konto, utan storlekstak.
- ⚠️ **Kortet var för hårt mot analyze-design.** Den validerade REDAN sina data-URL:er (index.ts:71-79) och hade REDAN server-ägd systemprompt. Det som saknades var server-side auth och mätning. Fjärr-URL-grenen var dock ovaliderad (samma klass som ovan).
- ⚠️ **Kortet var för hårt mot pixabay-search.** Den hade REDAN ett SSRF-skydd (`isAllowedImageURL`, bara pixabay.com). Saknades: auth + mätning.
- 🔑 **Klientens login-gate var en artighet, inte en grind.** analyze-design och pixabay-search krävde `session.access_token` i klienten men SERVERN kontrollerade inget — den litade på gatewayens `verify_jwt`, **som anon-nyckeln passerar** (den är en giltig signerad JWT, den bär bara ingen `sub`). En klient-gate skyddar ingenting mot curl.
- ⚠️ **CORS-driften var värre än kortet sa:** INGEN av de tre listade :5003. Bara agent-route gjorde det. Och CORS är ändå inte ett åtkomstskydd — det noteras nu uttryckligen i `_shared/cors.ts` så ingen tror att en origin-lista är en grind.

**LEVERERAT:** `_shared/cors.ts` (en lista, :5003 inlagd, fallback-semantiken medvetet bevarad), `_shared/usage.ts` (checkUsage/recordUsage), `_shared/guards.js` (userIdFromAuth + validateImage + isSafeRemoteImageURL — `.js` så både Deno och Node når dem, samma trick som agent-route/prompt.js), `analyze-image/prompt.ts` (systemprompten flyttad ORDAGRANT från klienten, roundtrip-verifierad tecken för tecken — frestelsen att "städa" den hade tyst ändrat hur varje bild klassas), migrering `20260825120000_edge_fn_usage.sql`.

Tak: analyze-image 200/dygn/användare + 20 000/månad · analyze-design 30 + 2 000 (Sonnet+vision, dyrast) · pixabay-search 300 + 20 000.

🔑 **Mätningen får inte faila tyst ÖPPET.** Saknas tabellen ger PostgREST ett fel och `count` blir null → `(null ?? 0) >= limit` är false → "inom taket". Kostnadsskyddet hade varit avstängt utan ett spår (samma klass som capture-sites `domStyles:{}`). Deploy-ordningsfel (42P01) nekar därför med 503; transienta DB-fel släpps igenom men loggas.

🔑 **Utloggad → deterministisk filnamnsanalys, inte ett fel.** `fallbackAnalysis` fanns redan, så login-kravet degraderar mjukt (skyddsräcke 2). 401/429 gör INTE om försöket — det hade bara bränt ett anrop till mot samma tak.

**VAKT:** `tests/edge-guards.test.mjs` (13 fall) + workflow `edge-guards.yml`. **MEDVETET UTAN paths-filter** — eval-grindens filter täckte inte sitt eget beroendeträd 2026-08-24, och ett säkerhetstest ska inte kunna missa en körning på grund av en lista någon glömde. Testerna är mutations-verifierade: att ta bort anon-kontrollen, släppa igenom fjärr-URL:er, respektive tillåta http fäller 1/2/1 test.

**KVAR — KRÄVER CALLE (Supabase CLI hänger i Codes shell, keyring):**
1. `! npx supabase db push` (eller kör migrationen i dashboarden) — **FÖRE** funktionerna, annars svarar de 503.
2. `! npx supabase functions deploy analyze-image analyze-design pixabay-search`
Först därefter är hålet stängt i prod. Frontend-delen (anon-nyckeln borta ur anropet, prompten borta ur bundlen) går live med nästa vanliga deploy och är bakåtkompatibel med de gamla funktionerna.
Verifierat i bundlen: prompten och `systemPrompt` finns inte längre i `dist/`.

## ✅ DEPLOYAT + VERIFIERAT LIVE 2026-08-25
Calle körde `db push` + `functions deploy`. Verifierat mot prod med curl: anon-nyckeln ur den publika bundlen ger **401 USER_FACING_LOGIN på alla tre**; utan header stoppar gatewayen först. Tabellen finns (RLS på, 3 index, 0 rader) → inget 503-läge.
🔑 **Auth måste ligga FÖRE konfigkontrollen.** Första verifieringen såg ut att visa att grinden inte fungerade på analyze-image (500 i stället för 401) — men 500:an kom från nyckelkontrollen som låg först. Funktionen berättade om sitt eget konfigtillstånd för anonyma anropare innan den kollade vem som frågade. Omordnat + omdeployat, sedan 401.
🔑 **Supabase-CLI:t hänger INTE längre i Codes shell** (minnesnoteringen från 08-18 är inaktuell) — `npx supabase functions deploy` kördes härifrån utan problem.

---
id: analyze-image-has-no-openai-key
status: done
priority: P1
tags: [bug, ai, images, trust]
created: 2026-08-25
---
## analyze-image har ALDRIG fungerat i prod — och UI:t påstår motsatsen
UPPTÄCKT under härdningen av `readiness-paid-endpoints-metering`. `npx supabase secrets list` visar **ingen `OPENAI_API_KEY`** i projektet (ANTHROPIC_API_KEY och PIXABAY_API_KEY finns). Funktionen returnerar alltså 500 "OpenAI API key not configured" på varje anrop och når aldrig OpenAI.

**Konsekvens i produkten, och den är förtroendeskadlig:** `hasAiKey()` returnerar true så länge `VITE_SUPABASE_URL` är satt — den vet ingenting om server-hemligheten. Så knappen "AI-analys" VISAS (FolderView.jsx:1352), uppladdningsflödet erbjuder AI-steget (FolderView.jsx:443), batchen körs, och `analyzeImage` faller tyst tillbaka på `fallbackAnalysis` (filnamnsheuristik). `AiAnalysisDialog` läser bara `r.error` — som är null på fallback-vägen, för `analyzeImage` kastar inte, den returnerar `fb`. **Användaren ser filnamnsgissningar presenterade som AI-analys**, med confidence 0.3–0.6 som ser trovärdig ut. `_fallback`-flaggan finns i datan men läses inte av någon.

**Rättar också ett faktafel i kortet ovan (och i mitt eget svar till Calle):** "vem som helst kan omdirigera Calles OpenAI-räkning" var **inte exploaterbart** — det fanns ingen nyckel att fakturera. Hålet var LATENT: det hade blivit verkligt i samma sekund som nyckeln lades till. Härdningen var alltså rätt att göra först, men beskrivningen av akutgraden var fel. Samma klass som ratchet-faktafelet 08-23 och juni-avbrottsmotiveringen i `readiness-dev-prod-db-split` — en ärvd formulering som upprepades utan att mätas.

**BESLUT: (b) — Calle 2026-08-25.** Portad till Anthropic-nyckeln (se `readiness-paid-endpoints-metering`), modell Claude Sonnet 5.

## ✅ ÄRLIGHETSDELEN KLAR 2026-08-25 — verifierad i appen

Den farligaste halvan var inte den saknade nyckeln utan att UI:t *ljög*. Åtgärdat:

🔑 **DEN KONKRETA SKADAN, som kortet inte hade sett:** `handleApply` hade REDAN en medveten vakt mot att otillförlitliga taggar bär auto-tagged-märket (`hasTag && confidence >= 0.5`, med en kommentar om att ett felmärkt värde "lands in the wrong catalog filter bucket while looking trustworthy"). Men `fallbackAnalysis` sätter **`confidence: 0.6` när filnamnet innehåller en känd SKU** — alltså ÖVER tröskeln. Filnamnsgissningar gick rakt igenom vakten och in i katalogen märkta som AI-analys. Vakten skyddade mot exakt det den släppte igenom.
Läxan: **konfidens är inte proveniens.** En hög siffra från fel källa är farligare än en låg från rätt.

LEVERERAT: `_fallbackReason` genom hela kedjan (`signed-out` / `limit` / `unavailable` / `no-backend`) · gul banderoll överst i granskningsvyn som säger vad som hände och varför · per-rad-etikett "Från filnamnet" · konfidenskolumnen visar `—` i stället för en grön prick på 60% · regeln bruten ut till `src/lib/autoTagged.js` med 5 test, mutations-verifierade (tas fallback-kontrollen bort faller 1 test) · i18n i BÅDA språken (5 nycklar, paritet kontrollerad).

VERIFIERAT I APPEN (localhost:5003, /demo/images, utloggat = fallback-fallet): laddade upp `nb-201_front.jpg` → banderollen "AI-analysen kördes inte · 1 av 1 bilder lästes ur filnamnet i stället. Logga in för att använda AI-analys." → raden märkt "Från filnamnet", säkerhet `—` → efter Tillämpa alla har bilden roll **Huvudbild**, SKU **NB-201**, kategori **Pendants** men **inget auto-taggat-märke**. Under den gamla regeln hade den burit det.

NOT: banderollen är ljus (`bg-amber-50`) i den mörka dialogen. Det är husets befintliga konvention — `FolderView.jsx:889` använder identiska klasser för sin partial-notis, och ingen amber-variant finns i dark-lagret. Att göra notisfärgerna mörkerlägesmedvetna är en egen designfråga för ALLA notiser, inte något det här kortet ska smyga in.

KVAR: `hasAiKey()` returnerar fortfarande true enbart på `VITE_SUPABASE_URL` — den kan inte veta något om server-hemligheten. Det är nu ofarligt (fallback är ärlig), men en billig health-check hade låtit UI:t dölja AI-knappen helt när tjänsten är nere. Eget litet kort om det någonsin skaver.

---
id: readiness-imgly-agpl-license
status: accepted-debt
priority: P2
tags: [readiness, legal, dependencies]
created: 2026-07-11
updated: 2026-08-25
---
## ✅ BESLUTAT 2026-08-25 (Calle): AGPL-skulden accepteras MEDVETET, med tröskel
IMG.LY dual-licensar (AGPL default ELLER betald kommersiell). AGPL §13:s nätverksklausul är oförenlig med proprietär SaaS om man inte har kommersiell licens. Ofarligt nu (pre-revenue, solo) men blir en riktig blockerare vid fundraise/förvärv/skala.

**BESLUT: alternativ (c) — acceptera medvetet nu.** Ingen licens köps, inget bibliotek byts i dag. Skillnaden mot i går är att skulden är REGISTRERAD med en tröskel, inte glömd — det är den skillnaden som räknas juridiskt och i en due diligence.

**TRÖSKEL — åtgärdas FÖRE det som inträffar först:**
1. Första betalande kunden, ELLER
2. Första riktiga investerar-/förvärvssamtalet (redan ett datarum-samtal räknas), ELLER
3. `@imgly/background-removal` börjar köras server-side (skulle utlösa §13 skarpare än klient-side gör).

**ÅTGÄRD när tröskeln nås:** köp IMG.LY-kommersiell licens (snabbast, löpande kostnad) eller byt till permissivt/server-side cutout (engångsbygge, cutout-kvalitet måste utvärderas). Beslutet tas DÅ, med intäkt eller finansiering på plats.

Kortet lämnas öppet som `accepted-debt` — det ska INTE stängas, för då försvinner tröskeln ur synfältet.

---
id: readiness-dev-prod-db-split
status: todo
priority: P2
tags: [readiness, config, safety]
created: 2026-07-11
updated: 2026-08-25
---
## Separera dev/prod Supabase-databas
.env.local och .env.production pekar på SAMMA projekt (ouobcxtqrpwilwoscqsq). Lokal dev och migreringar skriver rakt in i prod-DB:n som servar riktiga användare.

⚠️ **MOTIVERINGEN VAR FEL — rättad 2026-08-25.** Kortet påstod att detta var "exakt setupen bakom 3-dagars-outagen" i juni. Det stämmer inte. Juni-avbrottet var en ren kodregression: `b02ae26` tog bort row-factory-hjälparna (`r`/`img`/`lifeImg`) ur demo-seedarna → `ReferenceError: r is not defined` vid module-evaluation → hela appen kraschade. Hotfix `e70e0aa`, CF-deploy 20 s. Databasen var aldrig inblandad (se [[session_2026-06-01]]: "pure regression … Inte arkitektur"). Formuleringen skrevs under readiness-granskningen 07-11 och lånade avbrottet som skräckexempel; den upprepades sedan ordagrant i sessions-recaps utan kontroll — samma klass som ratchet-faktafelet 08-23.

MÄTT 2026-08-25, den destruktiva vektorn kortet antydde FINNS INTE: enda `.delete()` mot Supabase är `shared_catalogs` (shareCatalog.js:141) och `teams` (useWorkspaceStore.js:284), båda `.eq('id', …)` på användarens eget objekt. Inga seed-skript som tömmer tabeller. `no-destructive-seed-guard` skyddar alltså mot något som inte existerar.

VERKLIG kvarvarande risk (lägre, men äkta): (1) migrationer körda lokalt går rakt på prod-schemat (6 st i supabase/migrations), (2) lokal dev inloggad som riktigt konto skriver riktiga rader i prod-tabellerna. Klass: smuts + schemaslarv, inte "kan slå ut prod".

KONTEXT: ingen av Calles appar har en split. Renofine har ETT projekt (pfyxywuchbakuphxhgec), ingen .env.production alls (prod-värden i CF Pages dashboard), **307 migrationer** och Playwright-e2e mot riktiga testkonton — samma uppsättning som här, med betydligt större exponering. Se motsvarande kort i Renofines backlog.

Fix om/när det tas: eget Supabase-projekt för lokal, peka .env.local dit.

---
id: readiness-account-deletion
status: todo
priority: P2
tags: [readiness, legal, gdpr, ux]
created: 2026-07-11
updated: 2026-07-11
---
## Self-service kontoradering (GDPR Art. 17)
Radering är bara "kontakta oss" idag → rätten till radering är inte handlingsbar i produkten. Bygg in-app "Radera konto & data"-flöde (eller minst dokumenterad, tidsbunden manuell process). Kopplas ihop med signup-samtycke (ToS/Privacy-checkbox saknas i AuthGuard + GuestSignupModal).

## ✅ RADERINGEN KLAR 2026-08-25 — byggd, deployad och BEVISAD på ett riktigt konto

**MÄTT FÖRE — kortet var delvis fel, och mitt första utkast var mer fel:**
- Kortet: "policyn PÅSTÅR att det går = falskt". ❌ Produlogs integritetspolicy är ÄRLIG: *"You may request deletion of your account and associated data at any time by contacting us"* + riktig adress `hello@getprodulog.com` i §9. Den formuleringen kom från RENOFINES kort och jag upprepade den om Produlog utan att läsa. Artikel 17 kräver inte heller självbetjäning — en kontaktväg är laglig om begäran faktiskt utförs. Så detta var **ingen regelöverträdelse**, vilket jag felaktigt sa till Calle.
- 🔑 **MITT EGET UTKAST BYGGDE PÅ EN FALSK PREMISS:** jag inventerade främmandenycklar via `information_schema` och drog slutsatsen "INGEN FK pekar på auth.users" → skrev en migrering som la på åtta. Fel: `information_schema.constraint_column_usage` visar inte korsschema-nycklar mot `auth` (rollen saknar rättigheter där). **pg_catalog** visade att FEM redan fanns. **LÄXA: fråga pg_catalog om FK:er som korsar ett schema du inte äger — information_schema ljuger genom utelämnande.**

**DET VERKLIGA HÅLET var mindre men äkta:** fyra tabeller som tillkommit senare (`agent_memory`, `agent_events`, `agent_route_usage`, `edge_fn_usage`) saknade koppling helt → varje kontoradering hade lämnat Kaisas minne och användarens AI-historik kvar för alltid. Åtgärdat i migrering `20260825140000` (verifierat 0 föräldralösa före).

**LEVERERAT:** edge-fn `delete-account` (torrkörning + skarpt läge, bekräftelse = användarens EGEN e-post, inte en ja-knapp) · `_shared/deletionPlan.js` med 8 test, mutations-verifierade · `DeleteAccountSection` i profilen som visar exakt vad som försvinner INNAN man bekräftar · 18 i18n-nycklar i båda språken.

🔑 **SKYDDET SOM KRÄVDE MEST TANKE:** `user_data.team_id → teams ON DELETE CASCADE` fanns redan, och `user_data.team_id` är **NOT NULL** — varje katalog hänger alltså på ett team. En naiv kontoradering som tar ägarens team hade tyst raderat ALLA medlemmars kataloger. `planAccountDeletion` vägrar därför hellre än gissar: äger du ett team där andra är kvar blockeras hela raderingen tills ägarskapet flyttats. `teams.owner_id` och `team_invitations.invited_by` lämnas som NO ACTION så en rå dashboard-radering FALLERAR i stället för att förstöra andras arbete.

**BEVISAT PÅ RIKTIGT KONTO (prod):** skapade ett engångskonto, gav det rader i sex tabeller, körde torrkörning (räknade rätt), fel bekräftelse (nekad, 400), skarp radering (200). Efterkontroll i DB: **0 rader kvar i samtliga sju tabeller inkl. auth.users**, andra användare orörda (106 user_data, 27 teams oförändrat), 0 föräldralösa. Testkontona uppstädade — databasen tillbaka på exakt 27 användare.

**KVAR på kortet:** ✅ INGET — samtyckesrutan byggd 2026-08-25.

Kortets formulering var delvis fel: `GuestSignupModal` registrerar ingen, den navigerar
bara till `/`. Och `AuthGuard` äger inget formulär — det bor i `LandingPage.LoginModal`.
Det är alltså EN yta, inte två.

Byggt: kryssruta i registreringsläget som grindar BÅDA vägarna (Google-knappen sitter
UTANFÖR formuläret och skapar konton lika gärna, så native `required` räcker inte —
den fick en egen JS-grind med synlig förklaring). Inloggningsläget frågar inget men
visar samma två länkar, eftersom OAuth-knappen kan skapa ett helt nytt konto även där.
Länkarna öppnas i NY FLIK så ett halvskrivet formulär inte kastas bort.
Kontrasten mättes: husets hjälptext-ton gav 3.25:1 vid 11px — under AA. Samtyckestexten
kör `--fg-2` vid 12px = 7.81:1. Vakt: `tests/e2e/signup-consent.spec.js` (7 fall).

---
id: readiness-tests-ci
status: done
priority: P2
tags: [readiness, testing, ci]
created: 2026-07-11
updated: 2026-08-25
---
## ✅ KLART 2026-08-25 — Minimal testbas + CI-gate (bara det stabila + smärtsamma)
Levererat: `vitest.config.js` + `tests/unit/` (143 test) och `.github/workflows/ci.yml`
(lint + unit på varje PR och push, **medvetet utan paths-filter** — samma skäl som
edge-guards.yml). `npm run test:unit`.

- `cardColumns.test.js` (120) — namn/SKU/pris/grossist/kategori-heuristiken, skriven
  ur riktiga svenska ERB-header-uppsättningar, inte ur regexen.
- `cloudStorage.test.js` (23) — datalossklassen mot en Supabase-dubbel som faktiskt
  implementerar den villkorade uppdateringen, så samtidighetsgrinden testas på riktigt
  i stället för att bara bekräfta att vi anropar rätt metodnamn.
- **Mutations-verifierat:** fem separata sabotage (avväpnad `lte`-grind, nollad
  retry-budget, tystad konfliktsignal, borttagen prisuteslutning, återställd
  `hasPendingSaves`) fäller alla minst ett test.

**TRE FELAKTIGA PREMISSER I KORTET (sju veckor gammalt — mät före du kör):**
1. *"Noll unit-tester."* Fel sedan augusti: 27 `node --test`-vakter + 9 Playwright-fall
   fanns redan. Kortet beskrev juli.
2. *"En enkel ci.yml."* Det fanns redan fyra PR-grindande workflows. Det som SAKNADES
   var lint — och skälet var att `npm run lint` gav **6004 fel**. Mätningen: 6003 av
   dem låg i `Design/`, `verify-artifacts/` och `.claude/`. **`src/` var redan rent
   (0 fel, 11 varningar).** Bruset dolde alltså att grinden gick att slå på direkt;
   tre ignore-rader räckte. `readiness-polish-p3` säger fortfarande "lint-ignore
   Design/** + evals/**" — evals/ hade redan ett eget config-block.
3. *"cloud-**sync**-logik".* Test-brief 4 (`syncFromCloud.test.js`) skrevs inte:
   `syncFromCloud` är **död kod** (exporterad, aldrig importerad). Se eget kort.

**TVÅ RIKTIGA BUGGAR SOM TESTERNA HITTADE** (båda fixade i samma commit):
- `nameColumnIndex` uteslöt inte priskolumnen, till skillnad från systerfunktionen
  `fallbackNameIndex`. En **otypad** priskolumn läser som vanlig text, så ett ark utan
  namnkolumn titulerade varje kort med sitt PRIS ("349"). Samma
  två-bilder-av-datat-klass som slagit fyra gånger — de två syskonplockningarna var
  oense. Träffade kortrubrik, sidomenyns etikett, produktfiltret OCH det Kaisa får
  veta att produkten heter, samtidigt.
- `hasPendingSaves()` räknade bara timers och in-flight-räknaren, aldrig `pendingSaves`.
  En payload överlever sin skrivning på två vägar (flush som fick nätverksfel, och
  runSave som gett upp efter MAX_RETRIES) och på båda är timern borta och räknaren
  nollställd. Alltså: **utgångs-beaconen avfyrades aldrig för exakt det arbete som
  löpte störst risk**, och `switchCatalog` laddade om rakt över det.

---
id: readiness-polish-p3
status: todo
priority: P3
tags: [readiness, performance, cleanup, deps, observability, seo]
created: 2026-07-11
updated: 2026-07-11
---
## Readiness P3-hög (skala/städ/hårdning — när trafik/traction motiverar)
Buntade lågprio-fynd från reviewen, biter INTE på nuvarande skala:
- PERF: code-splitting (1.5MB single chunk, React.lazy routes, manualChunks — tre "static+dynamic import"-varningar dödar lazy-chunks) + virtualisering (FolderView avkodar alla base64-bilder på en gång, DataTable re-rendrar alla rader per tangenttryck) + cache:a pagineringsmätning (getBoundingClientRect per rad vid varje edit).
- STÄD: ~1537 rader död kod i 13 aldrig-importerade filer, inkl. legacy-editorn (FreeFormEditor.jsx + EditorCanvas.jsx, 939 rader) som riskerar redigeras av misstag. + lint-ignore Design/** + evals/** så `npm run lint` blir grönt.
- DEPS: bumpa @cloudflare/puppeteer 0.0.14→1.1.0 (rensar 8 high-vulns i ws/tar-fs, breaking → testa PDF efter) + supabase-js minor.
- HÅRDNING: CF _headers (CSP/HSTS/X-Frame-Options/nosniff) + landing SEO/OG/canonical-meta (index.html har bara bar <title>) + DEPLOY.md + .nvmrc/engines Node-pin + dumpa riktig prod-schema till versionerade migrations (idag 3 tomma _remote_applied_stub) + client error tracking (PostHog captureException/Sentry).

---
id: datatable-sku-canonical
status: todo
priority: P3
tags: [bugfix, images, canon, two-images-of-the-data]
created: 2026-07-12
updated: 2026-07-12
---
## DataTable.skuColumnIndex → kanoniska SKU_PATTERNS
Hittad under images-as-roles-url-citizens (2026-07-12): src/components/table/DataTable.jsx ~rad 518 har egen exakt-match `h.name.toLowerCase() === 'sku' || 'artikelnr'` för SKU-kolumnen som driver image-library-join + dubblett-varnaren. Missar "Artikel", "Art.nr", "SKU " m.fl. — samma två-bilder-av-datat-buggklass som slagit 4 ggr. Byt till delade SKU_PATTERNS från src/utils/cardColumns.js (kanon). Litet, men verifiera image-join + duplicateSkus efteråt.

---
id: global-color-picker
status: done
priority: P2
tags: [refactor, ux, single-source, color, brand]
created: 2026-07-14
updated: 2026-07-14
done: 2026-07-14 — Enade färgväljaren. ColorField (src/components/catalog/ColorField.jsx — custom popover: SV-fält + hue + hex + EyeDropper-pipett + LIVE brand-colors-rad ur useProfileStore) är nu standard på ALLA live-färgval. Bytte native <input type=color> → ColorField i: ShapeInspector (fill/stroke), PreviewToolbar (textfärg/fill/border), CustomThemeEditor (dess LOKALA ColorField-dubblett borttagen → delade). Historik-tänkare (Calle bad): ingen medveten anledning fanns — ren tidslinjeskuld (native mars–maj, ColorField byggd sist 7 juni, nådde bara nyaste ytorna); popovern är fixed+viewport-klampad (klipps ej i toolbars) och döljer pipetten på mobil → drop-in. Hoppade ÖVER död kod: PageColorBar (ingen importerar) + EditorToolbar-komponentens native (renderas bara av döda FreeFormEditor; live använder bara resizeImage-utilen därifrån). Brand-palett-editorerna (Profil/BrandColorsPanel) behåller native medvetet (cirkulärt att visa brand-rad där man definierar brand-färgerna). Build+lint rent.

---
id: smart-palette-role-mapping
status: todo
priority: P3
tags: [idea, brand, color, templates, taste]
created: 2026-07-14
updated: 2026-07-14
---
## Smart mappning brand-palett → mall-roller (öka sannolikheten att färg 1/2/3 blir snyggt)
Andra halvan av Calles brand-color-fråga (2026-07-14). "Brand-rad i global picker" (global-color-picker, KLART) är STYR-SJÄLV-halvan — användaren applicerar sina färger var de vill. Denna är AUTO-halvan: när man applicerar sin palett/mall ska färg 1/2/3 hamna på RÄTT roller så första försöket blir snyggt (t.ex. färg1→rubrik/mörk bas, färg2→sekundär/tabellrad, färg3→accent/linjer/pris). Mallarna definierar redan roller (documentStyles-fälten); bygg en deterministisk palett→roll-mappning (ev. kontrast-/luminans-medveten så text alltid blir läsbar, återanvänd ensureReadable). Låt användaren se förslaget i beslutsraden och kunna svänga om. Deterministiskt, 0 credits. Bygger på coverTreatments/ensureReadable + brand-color-arkitekturen.

---
id: smart-palette-engine
status: done
priority: P2
tags: [brand, color, templates, taste, deterministic]
created: 2026-07-14
updated: 2026-07-14
done: 2026-07-14 — Fas 1 KLAR + LIVE-VERIFIERAT på testkontot. Apply: pris rgb(26,26,26)→rgb(233,69,96) (#e94560 = livfull Accent), namn/rubrik→rgb(26,26,46) (#1a1a2e = mörkast, kontrast-säkrad på vit duk), "vart färgerna hamnade"-raden renderar. Motor: src/lib/paletteMapping.js (commit 9282591). FÖLJDFIX (ed77706): mapTemplateToDocumentStyles taggar nu templateId → "Revert to template default" visas på ALLA vägar (var dolt på genererade kataloger som saknade templateId). Nästa: smart-palette-strategy (Fas 2) + palette-library.
---
## Smart palette Fas 1 — mapPaletteToTemplate + Apply/Revert
Motorn som mappar en palett (brand colors ELLER framtida bibliotekspalett) på en malls färgroller, kontrast-vaktad. src/lib/paletteMapping.js: classifyPalette (ljushet+mättnad → mest livfull/mörkast/ljusast) + mapPaletteToTemplate(brandColors, anchorStyles) → { patch, decisions }. Fas-1-regel: accent-först (livfull→accent/pris/linjer) + stark text (mörkast/ljusast beroende på duk, ensureReadable-säkrad via contrast.js) + BEHÅLL mallens duk (ingen lerig bakgrunds-repaint). INGEN auto-apply (Calle 2026-07-14): explicit "Applicera brand colors" + "Återställ till mallens standard" (revert = mapTemplateToDocumentStyles(template)). Uppgraderar den naiva BrandKit.applyBrandColors. Fungerar på nuvarande mallar direkt (deras styles = rollankare); custom-katalog använder live documentStyles som ankare.

---
id: smart-palette-strategy
status: todo
priority: P3
tags: [brand, color, templates, taste]
created: 2026-07-14
updated: 2026-07-14
---
## Smart palette Fas 2 — paletteStrategy per mall + intensitets-varianter
Lägg fält paletteStrategy ('minimal'|'editorial'|'dark'|'warm') per mall i catalogTemplates.js så samma palett skalas rätt: återhållsamt på Nordic/Aesop, djärvt på Editorial, glödande-på-mörkt på Luxury Noir. + intensitets-varianter Djärv/Balanserad/Subtil (samma palett, olika mängd applicering). Bygger på smart-palette-engine.

---
id: palette-library
status: done
priority: P3
tags: [brand, color, library, monetization, taste]
created: 2026-07-14
updated: 2026-07-14
done: 2026-07-14 — src/data/palettes.js (7 kurerade 3-färgs-paletter med tydlig mörk/mid/livfull-spridning: Nordic Ink, Sage Studio, Warm Mono, Editorial Red, Coastal, Plum & Sand, Ink & Ochre) + src/components/catalog/PaletteLibrary.jsx (swatch-remsa i Design-panelen efter BrandKit) som kör SAMMA mapPaletteToTemplate-motor → klicka en palett = kontrast-säker live-preview på nuvarande mall, aktiv-markering, + "Template default"-revert. En motor, två källor (egna brand colors / biblioteket). Build+lint rent. Framtida: fler paletter, ev. premium-lås på biblioteket, per-mall-strategi (smart-palette-strategy Fas 2).
---
## Palette Library — kurerade paletter att prova på 1 mall
Kurerad data-uppsättning (6-7 väl-avvägda paletter) + swatch-remsa i Design-panelen som kör SAMMA mapPaletteToTemplate-motor. Klicka en palett → live-preview på nuvarande mall → behåll/nästa. "Kör igenom 6-7 färgsammansättningar på samma mall." En motor, två källor (egna brand colors / biblioteket). Beslutsrad visar vart varje färg hamnade. Bygger på smart-palette-engine + smart-palette-strategy.

---
id: templates-role-structure-refactor
status: todo
priority: P3
tags: [templates, refactor, color, foundation, demo]
created: 2026-07-14
updated: 2026-07-14
---
## Fas 4 — refaktorera mallar + demokataloger till ren roll-struktur
Idag hårdkodar varje mall ~10 spridda hex i styles. Refaktorera till en tydlig semantisk roll-struktur (namngivna slots + paletteStrategy) så varje mall blir ett förutsägbart mål för valfri palett, och uppdatera de 3 demokatalogerna att följa samma struktur. Ökar sannolikheten att palett-applicering blir snygg vid ALLA försök. STOR/delikat (rör alla 7 mallar + demos + render-pipe) — görs SIST, när motorn+biblioteket bevisat modellen. Calle vill ha detta som fundament men de-riskat efter Fas 1-3.

## AI Image Studio (beslutad riktning 2026-07-16): gör halvdana bilder proffsiga — utan att hitta på produkten
Calle-beslut: Produlog ska erbjuda en AI-fotostudio som låter små brands UTAN riktig studio ta enkla, guidade mobilfoton (produkten mot så ren bakgrund som möjligt hemma) och få proffsiga, sammanhållna katalogbilder tillbaka. Detta höjer produkten till "proffs-nivå" och förstärker "mapp in, katalog ut": rå input → premium output.
DEN HELIGA SKILJELINJEN: AI arbetar RUNT den riktiga produkten, aldrig genom att generera själva produkten. En katalog är ett nästan-juridiskt dokument — genererade/approximerade produkter = felköp, reklamationer, förlorat brand-förtroende (Vanessa förskräcks). Riktiga produkt-pixlar bevaras ALLTID; genererat innehåll (bakgrund/miljö/ljus) är opt-in och tydligt märkt. Text-till-bild av hela produkter byggs INTE (på sin höjd hårt märkt "utkast, ej för publicering").
Prioritetsordning (Calles rangordning): (1) produktförbättring = KEY, (2) produkt-i-miljö, (3) brand-bakgrunder. Vill framgent ha ALLA tre spåren.
GEMENSAMMA SKYDDSRÄCKEN (alla tre kort): ADDITIVT (rör aldrig originalbilden — polerad version är ny asset, original kvar). CREDIT-MÄTT (bildgen är dyrt, krockar med 0-credit-ingest-själen → tydligt premium-gated, server-nyckel, cache + rate-limit + meter, aldrig smygdebitering). KURERAD (async-UX + "granska/välj om"-steg som skriver decisions[] — samma agent-läsbara mönster som ingest/palette). LICENS: @imgly (useAutoCutout.js) är AGPL (readiness-flaggat) — reds ut innan vi bygger vidare på cutout.
PLACERING / IA (Calle-beslut 2026-07-16) — EN delad "Enhance"-affordance, INTE tre separata byggen. Spegla exakt cutout-mönstret: motor i lib (som src/lib/removeBackground.js:cutoutImage) + additiva/reverterbara store-actions (som useImageStore.applyCutout/revertCutout, original bevarat) + EN delad meny-/knapp-komponent som droppas i alla tre dörrarna. Premium-konverterare precis som cutout: ✦-märkta actions, gratis smakprov (ev. cutout kvar gratis) → rikare polering = premium, upgrade-prompt vid intent-ögonblicket. TRE DÖRRAR, samma komponent:
  1. Bildbiblioteket → src/components/images/ImageContextMenu.jsx (där cutout/"Remove background" redan bor — enhance-actions bredvid).
  2. Design → Assets → src/components/catalog/CatalogAssetsPanel.jsx (ImageActionMenu, bredvid "Place on page"/"Set as background").
  3. Katalog-inspector → src/components/catalog/EditorInspector.jsx (där bild-filter/färg-kontroller för valt bild-element redan renderas — enhance i samma sektion).
SCOPE / BATCH (Calle-beslut 2026-07-16): enhance ska funka på EN bild, ett valt ANTAL i en serie, ELLER alla av samma sort/bildkategori — alltid med bekräfta-urval-steg (confirm-first, som allt annat). Återbruk, INTE nytt rör: multi-select finns redan (FolderView: selectedImages-Set + checkbox-overlay + isSelecting/onToggleSelect + bulk-mönstret bulkUpdateImageTags på urval) och "alla av en sort" är redan ett filter (CatalogAssetsPanel activeCategory-chips + roll/tag-filter). Enhance blir ännu en bulk-action ovanpå samma urvals-Set + Select all. Async batch-progress + kurering per bild (välj om enskilda), skriver decisions[].
MODULÄRT (Calle-krav 2026-07-16): funktionerna byggs som EN modul (motor + delad komponent), aldrig kopior per yta. Konsekvens: när en funktion förfinas förbättras den samtidigt i ALLA tre dörrarna — gratis, för det finns en enda implementation. Anti-mönstret (logik kopierad per surface) är precis det vi städade bort med Unsplash-dubbletten; enhance ska aldrig hamna där.

---
id: ai-studio-product-polish
status: in-progress
priority: P1
tags: [ai-image, studio, product-photo, premium, monetization, key]
created: 2026-07-16
updated: 2026-07-16
progress: 2026-07-16 — FÖRSTA capability LIVE: studio-bakgrund (0 credits). src/lib/enhanceImage.js:studioBackdrop() (cutout → komponera RIKTIGA produkt-pixlar centrerat på ren backdrop, enhetlig padding+format; client-side, ingen nyckel). Store: useImageStore.applyEnhancement/revertEnhancement/bulkApplyEnhancement (additivt + reverterbart via preEnhance{src,cutout}). Delad hook src/hooks/useStudioEnhance.js = EN implementation. Dörr 1 (bibliotek: ImageContextMenu, single + FolderView bulk över urval) + Dörr 2 (Assets: CatalogAssetsPanel ImageActionMenu) LIVE via hooken. Commits 8aef326 + 8b1e4c4. VERIFIERING: canvas-halvan + wiring bevisade live; @imgly-cutout-steget kör INTE i headless-debuggen (befintliga "Remove background" failar likadant där) → slutresultatet EJ headless-verifierat, testa i riktig browser.
progress: 2026-08-25 — ✅ VERIFIERAD END-TO-END, och premissen ovan var FEL. Cutouten KÖR headless (WASM-SIMD finns, WebGPU finns; multi-threading faller tillbaka till single-thread med en varning, inte ett fel). Det som failade var en RELATIV SÖKVÄG som källa: @imgly löser strängen själv, och en relativ path kom tillbaka som SPA:ns index.html → "Invalid format: text/html". MÄTT: relativ sökväg failade på 2,4 s; samma bild som absolut URL / data-URL / Blob klippte rent på ~9 s med identisk output (118590 B PNG). FIX i src/lib/removeBackground.js: absolutise() normaliserar relativ path mot location.href innan @imgly får den — alla fyra källformer gröna efteråt. DETTA VAR EN RIKTIG BUGG: useStudioEnhance skickar `image.originalSrc || image.src` rakt in, och demo-/path-lagrade bilder ÄR relativa → featuren var trasig för dem. DÖRR 2 KÖRD I UI:T (demo → Nordbrenn → Design → Resurser → ladda upp produktbild → klick på tumnagel → "Studio-bakgrund"): bilden byttes 63183 B → 33783 B och resultatet är den komponerade packshoten (riktiga mässingspixlar, ren vit backdrop, centrerad, kvadratisk). Spöklampan i bakgrunden behålls halvtransparent — men det är DOKUMENTERAT beteende, hint-texten säger redan "extra objekt behålls, tas inte bort". Dörr 1 (biblioteket) är inloggnings-gated och kördes inte.
---
## Tier 1 (KEY) — produktfoto-polering: sliskiga mobilbilder → enhetliga premium-bilder
Ta en mapp med råa mobilfoton och gör dem proffsiga OCH sammanhållna, med produkten oförändrad: frilägg (bygg på useAutoCutout.js/@imgly) → ren eller brand-färgad bakgrund → relighting/skugga/upscale → enhetlig beskärning/format på HELA seten så katalogen ser uniform ut. Riktiga produkt-pixlar bevaras. Detta är den största, minst riskabla vinsten och kopplar direkt till "mapp in, katalog ut" (ingest-motorn matar in råa bilder, studion polerar). Grund finns redan (cutout). Behöver: bakgrunds-/relight-/upscale-pipeline (server-edge eller client), batch-UX med granskning, premium-gate. Beslutsrad visar vad som gjordes per bild.
ÖPPET (nästa slices, motorn stödjer redan):
  a. BACKDROP-ALTERNATIV i UI: studioBackdrop() stödjer redan white/brand/soft + aspect — exponera ett val (brand-färg via brand colors, soft-gradient) istället för hårdkodat white.
  b. DÖRR 3 (katalog-inspektor, EditorInspector.jsx) — DESIGN-GAFFEL först: katalog-bildelementet mappar inte rakt till ett biblioteksbild-id. Två semantiker: (i) förbättra BIBLIOTEKSBILDEN överallt (samma applyEnhancement, kräver element→image-id-resolution) vs (ii) bara DENNA placering (skriv element-scoped imgSrc-override, rör inte biblioteket). Välj innan bygge.
  c. WEB-WORKER: @imgly-cutout kör på main-tråden → fryser UI:t under inferens. Single = kort, men BATCH förstärker det rejält. Flytta cutout/compose till en web-worker (eller OffscreenCanvas) för icke-blockerande batch. Samma begränsning gäller redan befintliga "Remove background".
  d. PREMIUM-GATE: ✦-actions bakom betallager vid intent-ögonblicket (cutout ev. kvar gratis som smakprov). Kräver tier-check + upgrade-prompt-återanvändning.
  e. AI-CAPABILITIES (relight/cleanup/upscale/scen) på SAMMA modul när fal.ai-nyckel finns (se Tier 2/3).

---
id: ai-studio-product-in-scene
status: todo
priority: P1
tags: [ai-image, studio, lifestyle, compositing, guided-capture, key]
created: 2026-07-16
updated: 2026-08-26
progress: 2026-08-26 — ⬆️ P2→P1 (Calle-vision, se "VISION 2026-08-26" i prologen). Skälet: moderna varumärken är sterila på webben och färgen bor i produktbilderna; en katalog ska vara en "printad webbutik" med rent papper och snyggast möjliga bilder. Då är bildhjälpen produkten, inte ett tillbehör — och det är där betalviljan finns (ingen betalar för en mall, folk betalar för att slippa fotograf). Bygg EFTER `ingest-interpretation-panel` + `ingest-source-provenance`; före nya mallar utöver `template-neutral-family`. Första skivan är den billigaste med störst WOW: "iPhone-bild i köket → studiobild" = Tier 1:s studioBackdrop + relight/skugga, INNAN miljöscener.
---
## Tier 2 — produkt-i-miljö + guidad mobilfotografering
Klistra in den FRILAGDA riktiga produkten i en genererad livsstils-/miljöscen (riktig produkt, genererad värld) — inpainting/compositing, inte produktgenerering. Kopplat: en GUIDAD foto-flow i appen (helst mobil) som coachar användaren att ta bra råfoton hemma (ren bakgrund, jämnt ljus, rätt vinkel) så att Tier 1+2 får bästa möjliga input. Visionen: ta några guidade bilder med mobilen mot vit vägg → få tillbaka produkten snyggt placerad i passande miljöer som matchar katalogen/kollektionen. Fidelitets-skyddsräcke: produkten komponeras in oförändrad; bara världen runt genereras. Bygger på Tier 1 (cutout/polish).

---
id: ai-studio-brand-backgrounds
status: todo
priority: P1
tags: [ai-image, studio, backgrounds, flux, brand, cover]
created: 2026-07-16
updated: 2026-08-26
progress: 2026-08-26 — ⬆️ P2→P1 (Calle-vision, se prologen). Ramen har ändrats: bakgrunderna ska tjäna "rent papper, bilden bär allt" — alltså i första hand STILLA bakgrunder (material, ljus, textur, ton ur källboken) för omslag och kollektionsuppslag, inte färgstarka "vibe"-bilder. Matas av `ingest-source-provenance` (färger med källa) och `template-neutral-family` (neutral → material/ljus i stället för färg). Läggs EFTER `ai-studio-product-in-scene`; delar edge-fn-mönster och provider med den.
---
## Tier 3 — brand-anpassade bakgrunder & miljöer (FLUX)
Generera vackra, detaljrika bakgrunder/miljöer anpassade per användare/brand/katalog/kollektion — för omslag, special-sidor, kollektions-uppslag. Här spelar exakthet ingen roll (det är stämning), så generativ risk är låg. Mata brand-färger + vibe (återanvänd smart-palette/vibe-riktningen) → skräddarsydd bakgrund. Provider: fal.ai rekommenderad (snabb/billig FLUX), edge-fn som speglar vibe-refine/ingest-interpret (server-nyckel FAL_KEY, credit-cap, agent_route_cache/usage, ingen migration). Detta var den ursprungliga "flux 10 bakgrunder"-idén, nu del av studion.

## SIL-förslag 2026-07-17
🤖 Automatiskt genererade förbättringsförslag (scout+audit → SIL Proposer). EJ triagerade av Calle — läs, omprioritera, arkivera det som inte håller. Alla respekterar de två hårda skyddsräckena (1 additivt/aldrig destruktivt, 2 deterministisk-först/LLM-valfri/server-nyckel/mätt). De 10 är findings som scout+audit rankade "high value"; lägre-värde-refaktorer (EditorInspector-monolit, store-boilerplate) och sådant som redan täcks av review-rail-curation-ui utelämnades.

---
id: sil-generate-mirror-csv-images
status: done
priority: P2
tags: [sil-proposal, agent-proposed, bugfix, generation, images, pivot]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Bekräftad + fixad. applyCatalogPlan() i generateCatalog.js anropar nu mirrorCsvImagesToLibrary(plan.headers, plan.rows) efter importData, try/catch precis som manuella vägen (OnboardingWizard:769/TablePage:769). Verifierat: (1) node-test bevisar buildCatalogPlan typar en bild-URL-kolumn som 'image-library' — exakt vad mirror-helpern filtrerar på; (2) mirror-helpern är redan bevisad (shippad i manuella vägarna). Full browser-E2E genom generate-dörren ej körd (onboarding auth-gated + demo re-seed), men bevis-kedjan komplett. Delas av generate-dörren OCH mapp-ingesten (applyIngestPlan→generateCatalog). Commit efter dd68307.
## Generate-vägen speglar aldrig CSV-bild-URL:er till biblioteket → bildlös katalog
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: S. Skyddsräcke-rent (additivt).
src/agent/generateCatalog.js applyCatalogPlan() anropar bara table.importData(plan.headers, plan.rows) (~rad 36) och ALDRIG mirrorCsvImagesToLibrary(). Katalog-renderaren löser produkt/kategori-bilder ENBART ur bildbiblioteket via useImageLookup → useImageStore.folders (src/hooks/useImageLookup.js, CatalogPage.jsx:291), nyckl:at på SKU/kategori-taggar. mirrorCsvImagesToLibrary är steget som lägger CSV-bild-URL-celler i det biblioteket — anropas i BÅDA manuella vägarna (OnboardingWizard.jsx:769 handleReviewConfirm + TablePage.jsx:769) men INTE i generate-vägen (runGenerate → generateCatalog → applyCatalogPlan). Exakt asymmetrin som undergräver "kalkylark in, katalog ut": en användare som exporterar produkter-med-bild-URL:er (Shopify/WooCommerce-CSV) genom den SNABBASTE, mest promotade dörren landar på en utlagd men BILDLÖS katalog, medan den långsammare manuella vägen renderar bilder korrekt. Wow-momentet är hela pitchen och det failar tyst för den vanligaste verkliga CSV-formen.
FIX (fullt additivt): anropa befintliga mirrorCsvImagesToLibrary(plan.headers, plan.rows) inuti applyCatalogPlan() (eller i runGenerate direkt efter generateCatalog), wrappat i try/catch precis som manuella vägen. Ingen ny datamodell, återanvänder samma publika helper manuella flödet redan litar på.

---
id: sil-price-heuristic-single-source
status: done
priority: P2
tags: [sil-proposal, agent-proposed, bugfix, correctness, refactor, two-images-of-the-data]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Bekräftad + fixad. cardColumns.js är nu enda källan: kanonisk isPriceName/isPriceHeader/priceColumnIndex + isCategoryName/isCategoryHeader byggda ur UNIONEN av alla moduler (word-boundary, inkl. amount|sum|belopp|msrp|rrp). inferColumnTypes, formatCell, commandRules (FIELD_PRICE_RE borttagen), proactive pekar nu alla dit. add_product/kort/grid/tabell/context/accessory använde redan cardColumns.isPriceHeader → fixas automatiskt. Node-test bevisar: "Belopp"/"Amount"/"MSRP"/"Sum"/"RRP" matchar nu (tappades förut tyst), inga falsmatchar (Surprise/Prison/Comprised), regressioner bevarade. Demo-katalog verifierad: priser renderar, 0 konsolfel.
## Pris-/kategori-heuristik duplicerad i 5 moduler med divergerande regexar → dirigenten kan tappa ett pris tyst
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: M. Additiv delad-util-refaktor.
Fyra oberoende pris-header-predikat som INTE håller med varandra: src/utils/inferColumnTypes.js:29 PRICE_NAME_RE; src/utils/formatCell.js:7 (styr om en cell RENDERAS som pris); src/utils/cardColumns.js:22-27 isPriceHeader; src/agent/commandRules.js:29 FIELD_PRICE_RE. Samma split för kategorier (inferColumnTypes.js:27 lös `/(category|kateg|grupp|section|sub)/` vs proactive.js:18 ankrad `/^(category|kategori|...)$/i`). applyProposals.js:86 add_product hittar priskolumn via isPriceHeader; proactive.js:34 via FIELD_PRICE_RE.
KONKRET FEL: en priskolumn "Belopp"/"Amount"/"MSRP"/"Sum" som inferens INTE typade som price (vanligt när den har många tomma celler = exakt "saknade priser"-fallet) matchar formatCell (så ifyllda värden renderar som pris) men INTE isPriceHeader/FIELD_PRICE_RE. Användaren säger "lägg till produkt X, 2995 kr" → applyProposals add_product kör findIndex(isPriceHeader), hittar ingen kolumn, TAPPAR 2995 tyst — precis vad kommentaren applyProposals.js:84 ("får aldrig tappas tyst") vaktar mot. Samtidigt fyrar proactives missing-price-nudge aldrig för samma kolumn. Heuristikerna är load-bearing för pivoten (de avgör vad dirigenten skriver).
FIX (additivt): gör cardColumns.js till enda källa — ett isPriceHeader/priceColumnIndex + ett kategori-predikat, byggt ur UNIONEN av nuvarande namnlistor — och peka om formatCell, inferColumnTypes, commandRules, proactive att importera den. Ingen ny datamodell. Distinkt från datatable-sku-canonical (SKU i DataTable); kompletterar readiness-tests-ci som vill testa just denna buggklass (slagit 4 ggr).

---
id: sil-pdf-extract-confirm-gate
status: done
priority: P2
tags: [sil-proposal, agent-proposed, bugfix, safety, ingest, curation, pivot]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Bekräftad + fixad. AI-extraherade PDF-rader går inte längre rakt in i importData. Kaisa (AssistantWidget): emitteras som en pending import_data-proposal (samma confirm-yta som CSV-drop) med modellens per-fil-noter som reason. Onboarding (runFolderIngest): sätter pendingImport → ColumnReviewStep (nu med valfri onConfirm/onCancel) och skjuter upp finish/navigate tills användaren bekräftar. Deterministiska sheet-vägen orörd. Build+lint rent, Kaisa öppnar utan fel. Full confirm-gate-E2E kräver inloggat konto + riktig PDF (edge-fn) → Cowork verifierar.
## AI-extraherade PDF-produkter auto-importeras utan granskning → fel priser landar tyst som sanningskälla
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: M. Additivt (återanvänder confirm-first-ytan).
ingest-interpret är det ENDA credit-spenderande, hallucinations-benägna steget i hela generings-flödet: en Haiku-call läser en leverantörs-PDF och extraherar produktrader (namn/sku/pris/kategori). Dess egen systemprompt medger felmoderna ("never guess", "skip headers, footers, totals, shipping lines") — exakt de fel som läcker (shipping-rad läst som produkt, fel pris, missad SKU). Ändå går de extraherade raderna i BÅDA dörrarna rakt in i useTableStore.importData() och blir katalogens data med bara en post-hoc chattrad ("X produkter lästa"). Ingen diff, ingen bekräftelse, ingen reject innan AI:ns output blir prissanning i en B2B-produkt där fel pris är ett verkligt kommersiellt fel. Motsäger appens EGET mönster: en enkel CSV-drop BEHÅLLER sin confirm-first-review (AssistantWidget:138-139; OnboardingWizard pendingImport:883-889) men de HÖGRE-RISK AI-extraherade raderna hoppar över samma grind. Pivoten ("UI blir granskningsyta, människan regisserar") undergrävs precis där review betyder mest.
FIX (additivt): route:a interpretAllPdfs-output genom SAMMA confirm-first-yta som CSV-droppen — sätt pendingImport (OnboardingWizard) / emit pending proposal (AssistantWidget) med extraherade rader + per-fil-noten modellen returnerar ("vad jag hoppade över/var osäker på"), så människan kurerar före landning. Återanvänder importData vid Genomför, ingen ny datamodell. Filer: src/components/assistant/AssistantWidget.jsx:117-121, src/components/onboarding/OnboardingWizard.jsx:855-862.

---
id: sil-conductor-deterministic-evals
status: done
priority: P2
tags: [sil-proposal, agent-proposed, evals, taste, regression, deterministic, zero-cost]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Byggt evals/conductor/ (golden.json + run.mjs) som speglar evals/agent-route men helt utan LLM/nyckel. run.mjs kör resolveVibe() + buildCatalogPlan() direkt (esbuild bundlar de extensionslösa src-importerna; kärnan är 100% lokal → CI behöver bara esbuild, ingen CDN-tarball). 16 golden-cases: 8 vibe→mall-routningar (sv+en), justerings-labels, empty-default, + 2 anti-cases som låser inflektionsvakten ("Ljusverket"≠ljus, "Lyxor"≠lyx, cowork R3), + 4 plan-cases (group-by-nivå, bildroll=main, och ett REGRESSIONSFALL för sil-price-heuristic: "Amount"→priskolumn). 16/16 gröna. npm-script `eval:conductor` + ny CI-workflow .github/workflows/evals.yml (kör på ändring i src/agent, cardColumns, inferColumnTypes, catalogTemplates). Regel: varje verkligt fynd om fel mall/gruppering/roll blir ett golden-case INNAN fix.
## Dirigentens deterministiska smak-motor (vibe→mall→styles) har noll evals — exakt där smak driftar osett
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: S. Strikt additivt, 0 credits, kör gratis i CI.
Hela grund-genererings-vägen (0 credits, ingen LLM) ÄR den deterministiska smak-motorn: vibeRules.js resolveVibe/scoreTemplate/matchesKeyword (rad 87-160, ren) nyckelords-scorer en fri vibe till en av 7 arketyper + en documentStyles-patch; buildCatalogPlan.js:80 anropar resolveVibe, :83-86 mergar patchen; generateCatalog kedjar vidare. Det finns INTE ETT test över detta (grep buildCatalogPlan|resolveVibe|generateCatalog i evals/ = tomt; find *.test.js = tomt). Exakt här driftar kvalitet osett: ny keyword i TEMPLATE_KEYWORDS, tweak av scoreTemplates längd-viktning, eller edit av INFLECTIONS kan tyst flippa "skandinaviskt, dämpat" från nordic-minimal till editorial-red utan att något fångar det. Koden bär redan battle-scar-kommentarer för regressioner detta skulle låsa (t.ex. "cowork R3 fynd 2": "Ljusverket"→"ljus"→fel mall). Betyder MER än en vanlig util för Fas 5 (MCP/Shopify) återanvänder samma rena kärna server-side → drift shippar dit också.
FIX (spegla evals/agent-route-harnessen): evals/conductor/golden.json (vibe-sträng → förväntat templateId + förväntade justerings-labels + anti-cases som "Ljusverket"≠nordic-keyword) + run.mjs som importerar resolveVibe/buildCatalogPlan direkt och asserterar decisions[] (vald mall, group-by-nivå, bildroll-strategi, palett-roll-mappning) via snapshot/characterization. Ingen API-nyckel, 0 kostnad. Seeda med varje "cowork Rx fynd"-kommentar som regressionsfall. Slottar rakt in i ci.yml som readiness-tests-ci vill ha; ger även sil-catalog-quality-eval-harness en fixture-uppsättning att bygga på.

---
id: sil-catalog-readiness-score
status: done
priority: P2
tags: [sil-proposal, agent-proposed, curation, activation, deterministic, zero-cost, vanessa]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Byggt. src/lib/readinessCore.js (ren readinessFromState — varje check 0..1, score=snitt, gaps worst-first m. count + Kaisa show-me-target) + readiness.js (computeReadiness gathrar stores). Checkar: tomma priser, saknad bild (image-kolumn-cell el. tomt bibliotek), saknad SKU, ingen kategori, inget varumärke, ingen mall. ReadinessGauge.jsx = alltid-synlig pill nere-vänster (Kaisa äger nere-höger) i katalog-editorn: score-% el. "Ready to publish ✓", klick → popover m. gap-rader, varje rad → öppnar Kaisa m. gapet (återanvänder useAssistantStore show-me-spotlight, ingen ny plumbing). Node-testat (100% full, 30% partiell m. rätt worst-first-gaps). Browser-verifierat på demo: renderas i /catalog, rätt placering (16px nere-vänster, ingen Kaisa-överlappning), "Ready to publish ✓" på komplett demo-katalog, 0 fel. Gap-popover-interaktion node-testad + bevisad plumbing. Extra checkar (bild-upplösning 500x500, kategoridjup-konsistens) utelämnade v1.
## "Catalog Readiness Score" — promota proactive.js-checkarna till en alltid-synlig publiceringstrygghets-mätare
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: S. Additivt, 0 credits (read-only-lins).
src/agent/proactive.js beräknar REDAN exakt rätt luckor (tomma pris-celler, ingen kategoriroll, saknat varumärke, ingen mall) men bara som engångstips "max EN gång per session". Rama om samma deterministiska checkar till en förstaklass, alltid-synlig readiness-panel: per-katalog-% + gap-lista ("78% klar — 6 produkter saknar foto, 3 saknar pris, 1 lågupplöst bild, 2 okategoriserade"), varje rad en klick-för-att-fixa-kurationspunkt (återanvänd spotlight/ConfirmDiff-plumbingen). Svarar direkt på Vanessas fråga "är detta bra nog att skicka till kund?" och landar dead-center på "människan regisserar"-pivoten. Kompletterar ActivationChecklist + GenerationSummaryRail utan att duplicera (de är onboarding/first-run; detta är en löpande publiceringstrygghets-gauge). Utöka gap-setet med konkurrent-flaggade (Akeneo/Plytix completeness-score): bild-upplösningsminimum (2026-feed-spec 500x500px), saknad SKU, inkonsekvent kategoridjup.

---
id: sil-activation-funnel-posthog
status: done
priority: P2
tags: [sil-proposal, agent-proposed, analytics, activation, growth, measurement]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — Instrumenterat. Ny src/lib/activation.js (trackActivation-helper, consent-säker no-op, kastar aldrig). Events: activation_signup (AuthGuard onAuthStateChange, gate:at på nyskapad user → login räknas ej, + posthog.identify), activation_data_imported (useTableStore.importData = enda chokepointen för all data-in; gäst-demo hydrerar via setState så ingen demo-pollution), activation_first_export (ExportDialog PDF-nedladdning = north-star), activation_first_share (SharePanel publish), activation_checklist_step (ActivationChecklist, en gång/steg/device via localStorage). Lint+build rent. Live (index-VxAqYQGw.js). PostHog-funnel skapad (signup→data→export): https://eu.posthog.com/project/140317/insights/NcMzLeAN · North-star (unika konton som når första export): https://eu.posthog.com/project/140317/insights/zliCXnNt — båda populeras när trafik börjar flöda genom eventen. Live event-flöde bekräftas mot PostHog när riktiga användare kör.
## Instrumentera aktiverings-funneln i PostHog + definiera "aha"-metriken (du optimerar aktivering blint)
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: S. Additivt, 0 credits, consent-gate-respekterat.
PostHog är redan inkopplat (readiness-gdpr-consent-banner klar: default-deny + opt-in capture live) men INGET kort definierar/instrumenterar en aktiverings-funnel. Hela strategin är "premium nog att Vanessa betalar utan tvekan" — ändå finns ingen mätt signup→första-katalog→första-export/share-drop-off. ActivationChecklist + empty-state-aktiveringstrappa (båda done) shippar en 3-stegs-trappa men inget spårar completion-rate eller var folk hoppar av. Fira deterministiska events vid: signup, första CSV/generate, första katalognamn, första export, första share, + varje ActivationChecklist-steg. Bygg EN PostHog-funnel + en north-star ("konton som når första export"). Ren mätning — berättar retroaktivt om den redan byggda aktiveringstrappan faktiskt funkar och de-riskar varje efterföljande onboarding/prissignal-bet. Respektera consent-grinden (events först efter opt-in — redan hanterat). Mönster: Reforge/Amplitude activation-metric + funnel.

---
id: sil-seed-sample-catalog
status: done
priority: P2
tags: [sil-proposal, agent-proposed, onboarding, cold-start, activation, zero-cost, vanessa]
created: 2026-07-17
updated: 2026-07-18
done: 2026-07-18 — SHIPPAT. Ny empty-state-dörr "Börja från detta exempel" (SampleStarterCard.jsx) i tabellvyn: ett klick instansierar en FÄRDIG premium demo-seed (bilder+omslag+mall) in i medlemmens EGNA workspace, persisterat. Skyddsräcke-rent: (a) EN motor — bröt ut seed→katalog-logiken till ren buildSeedDocAndPages (src/data/seedCatalog.js) som BÅDE /demo-gästen OCH nya loadSampleIntoWorkspace() kör; (b) additivt/icke-destruktivt — vaktas på orört konto (rows===defaultRows + tomt varumärke + 0 bilder), annars döljs; "Börja tomt" + "Generera"-gafflarna orörda; (c) 3 nya persisterande store-actions (loadSeedTable/loadSeedProfile/loadSeedFolders, medlemsläge ej gäst); (d) funnel-ärligt — laddar sample ≠ data_imported, egen event activation_sample_loaded. Verifierat live: /demo intakt (Maja renderar cover+hero+11 bilder via delade motorn), gäst-vakt döljer kortet, pure-engine-test grön, lint+build grönt. EJ live-verifierat: kortets render + persistens på inloggat orört konto (kräver auth) → Cowork-brief.
empty-state-aktiveringstrappa (done) fångar problemet ordagrant: "/demo säljer drömmen perfekt … men ett nystartat eget konto ser ut som en annan produkt — Untitled catalog, grå platthållarkort." De två shippade svaren kräver att användaren tar med egen data (describe-to-draft behöver rå CSV; trappan nudgar mot tomma steg). Demo-seeds finns redan som data (src/data/demoSeeds/*.js) och loadCatalogState är en publik store-action. Mönster: Linear/Notion/Superhuman "riktig, redigerbar sample-data vid first-run". Instansiera en FÄRDIG, premium-katalog IN i användarens workspace som de kan gutta och byta ut, inte bara titta på: Vanessa ser premium i SITT konto på ett klick, byter sen produkter → tomma läget blir en kurationsyta (exakt pivotens tes). Anropar bara loadCatalogState med en befintlig demo-seed; "Börja tomt (manuellt)" + "Generera från kalkylark"-gafflarna orörda som likvärdiga val. Kompletterar aktiveringstrappan (ger äntligen Vanessa innehåll att kurera).

---
id: sil-catalog-quality-eval-harness
status: todo
priority: P3
tags: [sil-proposal, agent-proposed, evals, taste, vlm-judge, deterministic]
created: 2026-07-17
updated: 2026-07-17
---
## Katalog-kvalitets-evals: deterministisk design-lint + VLM-as-judge (parvis, Arena-stil) mot en golden set — den saknade halvan av "smak är vallgraven"
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: L. Lint-halvan 0-credit i CI; VLM-halvan offline dev-harness på Calles nyckel (aldrig runtime-kostnad/användare).
evals/ mäter bara agent-ROUTING (golden.json + run.mjs — "make it luxurious"→Luxury Noir), aldrig om den producerade katalogen SER premium ut. Smak påstås men mäts aldrig (Calle ögonkollar varje generering). Bygg loopen som mäter det, i samma golden-set-disciplin som Kaisa:
(1) DETERMINISTISK design-lint FÖRST (skyddsräcke 2, 0 credits, CI): rendera genererad katalog + poängsätt objektiva proxies för polish — WCAG-kontrast på varje text/bg-par (återanvänd contrast.js/ensureReadable), bild-aspect-konsistens över setet, orphan/kvarlöpar-kort på sista sidan (känd defekt sista-sidan-balans), textöverflöde/trunkering, brand-färg-koherens.
(2) VLM-as-judge för det subjektiva: screenshota renderad katalog → vision-modell med explicit art-director-RUBRIK (hierarki, whitespace-rytm, alignment, premium-känsla). VIKTIGT: PARVIS jämförelse (A vs B: "vilken läser mer premium?"), inte absolut 1-10 — LMSYS Chatbot-Arena-lärdomen är att pointwise estetik-poäng är brusiga/rank-inkonsekventa medan parvis/Bradley-Terry är stabilt. Gör "är vibeRules v2 bättre än v1?" till ett scoreat A/B över fixerade (CSV+vibe)-fixtures; varje smakklagomål från beta-outreach blir ett golden-case. Bygg ovanpå sil-conductor-deterministic-evals fixture-set.

---
id: sil-reference-image-conductor-input
status: todo
priority: P3
tags: [sil-proposal, agent-proposed, taste, style-transfer, llm-optional, metered]
created: 2026-07-17
updated: 2026-07-17
---
## Gör referensbilden till en förstaklass dirigent-input: "här är min CSV — få hela katalogen att se ut som DENNA" (smak-transfer, motorn finns redan)
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: M. Opt-in/paid-väg; grundgenerering förblir 0-credit nyckelords-vibes.
supabase/functions/analyze-design/index.ts GÖR redan referensbild→strukturerad design-spec (Sonnet, samma spec-schema som vibe-refine/DesignInspector konsumerar via specToDocumentStyles) men matar bara den manuella DesignInspector idag; generate-flödet (generateCatalog) tar bara fri-text-vibe. Nyckelords-vibes är lossy taste-input; en Vanessa tänker i referenser ("få det att se ut som denna Aesop-lookbook / konkurrentens katalog / detta Pinterest-moodboard"). NYTT jobb = WIRING, inte ny modell: valfri referensbild-drop i GenerateFlow bredvid vibe-fältet → kör analyze-design → mata dess spec in i buildCatalogPlan som stil-ankare (deterministisk paginate/group/bildval kör ovanpå, skyddsräcke 1 additivt — skriver bara via setDocumentStyle/setBrandColors).
TVÅ villkor för skyddsräckena: (a) opt-in + tydligt paid/LLM-väg (grundgenerering stannar 0-credit); (b) analyze-design MÅSTE få per-user-metering + server-side systemPrompt-härdning (readiness-paid-endpoints-metering flaggar det) INNAN den exponeras för betausers — annars kostnadshål. Beroende: readiness-paid-endpoints-metering.

---
id: sil-shoppable-catalog-links-qr
status: todo
priority: P3
tags: [sil-proposal, agent-proposed, distribution, output, shopify-onramp, deterministic]
created: 2026-07-17
updated: 2026-07-17
---
## Gör den delade katalogen shoppable: valfri köp-URL-kolumn + tappbara länkar i web-share-vyn + QR på PDF:en
🤖 SIL-förslag (agent-genererat, ej triagerat). Value: high · Effort: M. Deterministiskt + additivt.
Varje statisk-PDF-konkurrent förlorar mot "katalogen är en kanal, inte en artefakt" (Publitas content-to-commerce; Flipsnack trackbara länkar + per-produkt-köpknappar + QR-distribution som 2026-standard). Produlogs differentiator: den håller strukturerade produktrader → kan rendera varje produkts valfria "köp-URL" som tappbar länk i web-share-vyn OCH stämpla en QR-kod på PDF:en som deep-linkar till produkten/live-share-sidan. Ny valfri kolumnroll (buyUrl), en render-gren i Preview-komponenterna, ett QR-element i PDF-kompositionen (functions/api/render-pdf.js producerar redan bytesen — lägg bara till elementet). shareCatalog + render-pdf finns redan. Strategisk bonus: naturlig on-ramp till P3 Shopify-spåret (catalog-generate-mcp-shopify) — Shopify-exporter bär redan produkt-URL:er → "importera Shopify-CSV → shoppable katalog med fungerande köplänkar". Ger betabrands en anledning att dela + en metrik att rapportera tillbaka (matar outreach-loopen).

## Fable-plan 2026-07-23 (beslutad ordning — helhetsanalys stabilitet/UX/strategi)

---
id: fable-6-editor-brand-switcher
status: todo
priority: P3
tags: [ux, editor, cowork-fynd]
created: 2026-07-24
---
## Brand-växlaren saknas i katalog-editorn (workspace-blocket är en död etikett)
Cowork-fynd R6/R6b: EditorAppBar:s workspace-block (avatar + namn) ser klickbart ut men är en statisk label — Navigation (som bär den riktiga BrandSwitcher-dropdownen) är dold på /catalog. Två testrundor försökte klicka på den; en människa gör samma sak. Man kan inte byta/skapa brand från editorn utan att gå till Tables-vyn. Fix: rendera BrandSwitcher (compact) i EditorAppBar — kräver mörk-tema-pass på triggern (hover:bg-gray-100/text-gray-900 är ljus-stylad; själva dropdownen använder redan CSS-vars). Litet men äkta aktiveringshinder.

---
id: fable-1-e2e-safety-net
status: done
priority: P1
tags: [stability, testing, observability]
created: 2026-07-23
updated: 2026-07-23
done: 2026-07-23 — 811e15c live. 4/4 smoke gröna lokalt (8s) + CI smoke.yml grön på GitHub. errorReporting.js → PostHog captureException (dedupe+rate-limit), PanelBoundary på alla routes i App+DemoPage (silent för assistenten). Prod verifierad: index-D9XdsM_a.js, /demo-katalog paginerar, Maja-identitet intakt.
---
## Skyddsnät: Playwright-smoke på gyllene flödena + felrapportering + panel-boundaries
54k rader UI utan ett enda automatiskt test — identitetsläckan 07-19 uppstod exakt där koden är mest hopkopplad (brand-byte fläktar ut i 5 stores) och inget skydd fanns. Tre delar: (1) Playwright-smoke-svit på de gyllene flödena (landing, /demo brand-pick → tabell → katalog → mallbyte, bildbibliotek, /share-states, exportdialog) körd lokalt + i CI. (2) Global felrapportering: window.onerror + unhandledrejection → PostHog captureException (finns redan i index.html, consent-gated), dedupe + rate-limit. (3) Error boundaries per panel (idag EN global — krasch i inspektorn släcker hela appen inkl. användarens tabell).

---
id: fable-2-one-door-onboarding
status: done
priority: P1
tags: [ux, activation, onboarding]
created: 2026-07-23
updated: 2026-07-23
done: 2026-07-23 — UnifiedDoor är nya första skärmen: EN drop-yta (mapp/CSV/Excel/PDF/bilder → samma ingest-motor) + "Start from an example" + "More ways in" (gamla gaffeln kvar, med Back). 2 latenta buggar fixade på köpet: (1) levande FileList tömdes före läsning i mapp-väljaren, (2) PDF-kolumngranskningen kunde aldrig visas från mapp-dörren (pendingImport efter mode-returer). Dev-preview-route /__preview/onboarding (DEV-only, verifierat struken ur prod-bundle). Visuellt verifierad via Playwright (4 skärmdumpar i verify-artifacts/). OBS: inloggad livekontroll återstår (Cowork-runda).
---
## En dörr in: "Släpp in vad du har" — kollapsa onboardingens 4 dörrar till en
Ny användare möter idag 4 dörrar (mapp, spreadsheet, manuell 4-stegs-wizard, exempel) + skip + demo = valparalys för Vanessa. Motorn under är redan EN (ingestFolder/generateCatalog) — bara UI:t exponerar valet. Kollapsa till en enda drop-yta som tar mapp/Excel/CSV/PDF/bilder — eller ingenting (→ exemplet). Systemet avgör resten och visar "Vad vi hittade"-preview. Canva-löftet i ett steg. Skyddsräcke: alla befintliga vägar finns kvar under "avancerat", inget rivs.

---
id: fable-3-web-catalog-hero
status: done
priority: P1
tags: [growth, share, strategy]
created: 2026-07-23
updated: 2026-07-23
done: 2026-07-23 — share_events-migration i prod (spårar LÄNKEN aldrig personen: open+page_view, slumpat per-flik-session-uuid, inga viewer-cookies). log_share_event (anon, validerar länk, 50k-backstop) + get_share_stats (ägare) — båda verifierade live (204/401). ShareViewer loggar open + page_view via IntersectionObserver. SharePanel: NY "Dina länkar"-vy (listMyShares var obruklig förut — länkar försvann ur UI:t) med öppningar/unika besök/senast öppnad/mest-visade-sidor-barer + copy/revoke. ExportDialog omvänd hierarki: live-länken FÖRST ("alltid aktuell"), PDF under ("ögonblicksbild"). Privacy policy-stycke tillagt. KVAR: end-to-end event-verifiering på riktig länk kräver inloggat konto (Cowork-runda).
---
## Webbkatalogen som hjälteoutput + mottagarspårning ("Retailer X öppnade sidan 7")
Share-links har redan lösenord, utgångsdatum, mottagarfält och visningsräknare — men positioneras som bisak vs PDF. Vänd: levande katalog-URL som alltid visar aktuell data = differentiatorn mot PDF-som-blir-gammal. Bygg per-mottagar-länkar (fältet finns!) + händelselogg (öppnad när, vilka sidor, hur länge) + en enkel "dina länkar"-vy som visar signalen för brandet. Det är säljsignal små brands aldrig haft, på infra som redan finns. Detta är kilen mot use caset sales agents/distributörer/retailers.

---
id: fable-4-linesheet-mode
status: done
priority: P2
tags: [strategy, wholesale, export]
created: 2026-07-23
updated: 2026-07-23
done: 2026-07-23 — Wholesale-kanon i cardColumns (isWholesaleName/wholesalePriceColumnIndex: Inpris/Grossistpris/Wholesale/Trade). priceMode='wholesale' per share-LÄNK (snapshot-patch, editorn orörd): Table byter retail-kolumnens värden+rubrik, Cards/Grid byter auto-priset. showOrderColumn: tom Antal/Qty-kolumn sist i tabellen — länken/PDF:en blir orderformulär. SharePanel: "Linesheet (B2B)"-sektion (grossist-checkbox gated på att kolumn finns). BONUSBUGG FIXAD: auto-detect av synliga kolumner exact-matchade 'pris' → svenska ark ("Utpris") fick katalog HELT utan priser; nu via kanonen, och grossistkolumner auto-visas ALDRIG (inköpspriser läcker inte). Headless-verifierat: retail 1 490 kr/Inpris dold → flip 745 kr + rubrik Inpris + Antal-kolumn (3 skärmdumpar). UTSKJUTET: "begär prislista"-knapp i share-vyn (kräver kontakt-PII-design + notify-wiring).
---
## Linesheet-läge: wholesale-prisväxel per länk + order-kolumn i export + "begär prislista"
Det starkaste use caset: nya designbrands som säljer B2B skickar linesheets (ful Excel eller dyr InDesign-PDF idag; NuORDER/JOOR = enterprise; Catalog Machine föll i teardown). Tre billiga byggen som stänger gapet utan att bli marknadsplats: (1) prislisteväxel retail/wholesale per share-länk, (2) orderrad-kolumn (antal) i PDF/Excel-exporten — så tas order faktiskt idag, (3) "begär prislista"-knapp i share-vyn. Direkt betalbart; rätt ögonblick att slå på riktiga pricing-tiers.

---
id: fable-5-cleanup
status: doing
priority: P2
tags: [cleanup, refactor, i18n]
created: 2026-07-23
updated: 2026-07-23
---
## Städ: död kod ut, EditorInspector-split, onboarding-i18n, xlsx-vendoring
KLART 2026-07-23: (1) död kod raderad — FreeFormEditor.jsx + EditorCanvas.jsx + EditorToolbar.jsx (~1 200 rader; resizeImage-utilen extraherad till src/utils/resizeImage.js, 2 importörer omkopplade) + "Old stuff/" ur repot. (4) xlsx vendorerad: vendor/xlsx-0.20.3.tgz (sha256 8dc73fc3…) — CDN-länken är inte längre single point of failure för installs/CI. (5) @imgly/background-removal pinnad exakt 1.7.0 (wasm 22,8 MB mot CF:s 25 MB-tak — bumpa ALDRIG utan att kolla wasm-storleken, se vite.config.js-kommentar).
KVAR (Opus-session, mekaniskt m skyddsnätet): (2) dela EditorInspector.jsx (2 233 rader) i paneler. (3) OnboardingWizard hårdkodad engelska — dra genom t() (inkl. nya UnifiedDoor).

---
id: multi-catalog-per-brand
status: doing
priority: P2
tags: [growth, architecture, additive, idea]
created: 2026-08-10
updated: 2026-08-10
---
BYGGT 2026-08-10 (verifierat inloggat på Swedign, ej än prod-verifierat): catalogKey()/catalogKeyForTeam() + ACTIVE_CATALOG_KEY i workspaceKey.js (default/null=legacy-nyckel → back-compat), useCatalogsStore.js (register + create/switch/rename/duplicate/delete, reload-baserat byte), CatalogSwitcher.jsx i app-baren, docName↔register (namn persisteras äntligen), App.jsx-bootstrap laddar per-katalog-nyckel + register + overrides-fix. Verifierat: skapa/växla/isolering/rename-persist/radera+guard/duplicera. Ingen DB-migration.

## Flera kataloger per brand (skapa / lista / öppna / byt namn / duplicera)
**Idag: en brand = exakt EN katalog (1:1). Ingen väg att skapa en parallell katalog, ingen katalog-lista att återgå till, och katalognamnet sparas inte ens.** Vill man ha två kataloger på samma varumärke (säsong A/W vs S/S, wholesale-linesheet vs retail, olika kunder) är enda vägen idag att skapa en ny *brand*. Verifierat 2026-08-10 (kod + inloggad live-app).

**Nuläge (evidens):**
- Katalogen lagras som ETT JSON-block på en KONSTANT nyckel `produlog-catalog-pages` per brand, kopplad till `team_id`. Load = `.eq('team_id',…).eq('store_key',…).maybeSingle()` (src/lib/cloudStorage.js:59-64), save = upsert `onConflict: 'team_id,store_key'` (src/lib/cloudStorage.js:196). Varje sparning skriver över SAMMA rad — aldrig en ny. Ingen `catalogs`-tabell, inget `catalog_id`.
- Ingen "Ny katalog"/"Mina kataloger"/katalog-väljare i UI:t (bara brand-väljaren + template-galleriet). Konto-menyn = Profil/Logga ut.
- Katalognamnet ("Swedign Catalog") = kosmetiskt lokalt React-state, seedas ur brandnamnet, persistas EJ (CatalogPage.jsx:211-213). Redan flaggat i `katalognamn-i-onboarding` ("docName persistas ej över reload").
- "Spara som mall" = separat koncept (återanvändbar DESIGN-mall på andra brands, egen store `produlog-user-templates`), inte en andra katalog.

**Varför lätt-ish (ingen destruktiv migration):** `user_data`-tabellen tillåter REDAN godtyckligt många rader per team — 1:1-låsningen sitter bara i (a) konstant `store_key`, (b) kosmetiskt namn, (c) saknad UI. Så det är mest store-plumbing + ny yta, inte schema-migration.

**Bygg-plan (additivt, Skyddsräcke 1 — manuella läget orört):**
1. Baka `catalogId` in i store-nyckeln, t.ex. `produlog-catalog-pages:<catalogId>` (wsKey/workspaceKey.js) → N kataloger per brand utan DB-ändring. Bakåtkompat: befintlig nyckel = "default"-katalogen.
2. Persistera namnet som riktig per-katalog-metadata (idag kastas det).
3. Katalog-index per brand: liten lista `{id, namn, uppdaterad, thumb?}` (egen store_key, cloud-synkad som allt annat).
4. Ny UI: "Mina kataloger"-lista (empty-state-dörr + i editorns app-bar) med Ny / Öppna / Byt namn / Duplicera / Radera. Öppna = `loadCatalogState` på vald katalogs blob (befintlig publik action → inget nytt renderlager).

**Strategisk koppling:** riktig lucka för säsongs-/kund-kataloger, kopplar till linesheet + dela-länk-arbetet (shared_catalogs kan redan hålla flera publicerade snapshots). Bra kandidat att låta dirigenten seeda en ny katalog i.

---
id: consolidate-pagerail-pagelist
status: doing
priority: P3
tags: [ux, refactor, cleanup, idea]
created: 2026-08-10
updated: 2026-08-10
---
BYGGT 2026-08-10 (verifierat i demo-läget): PageListPanel.jsx raderad, PAGES-sektionen ur CatalogSidebar (meny=CONTENT/DESIGN/ASSETS), PageRail fick "+ Lägg till sida"-popover (avslagna specials + Tom sida via togglePage/addFreePage) + per-miniatyr dölj-kontroll (togglePage). Mönster A valt. focusStyleSection page-* repointat till onEditPage (Inspector).

## Sido-struktur på ETT ställe: slå ihop SIDOR-railen + PAGES-sektionen
**IA-skavank:** editorns vänstersida har två sido-saker sida vid sida som är lätta att blanda ihop — "SIDOR"-railen (numrerade miniatyrer, PageRail.jsx, monterad i CatalogPage.jsx:964 som `sideRail`) OCH "PAGES"-sektionen i accordion-menyn (PageListPanel.jsx, monterad via CatalogSidebar.jsx:238). Två "sidor"-koncept = förvirring.

**Kärnobservation (gör lösningen liten):** PageRail gör REDAN nästan allt PageListPanel gör — lägga till (`addFreePage`), ta bort (`removeFreePage`), byta namn (`updatePageLabel`), ändra ordning (drag → `setPageOrder`), öppna/scrolla. Railen visar bara *påslagna* sidor (`visibleEntries`-filter, PageRail.jsx:119-128). **Det ENDA unika PageListPanel har är på/av-toggeln för de 5 specialsidorna** (`togglePage('page_front'|'page_toc'|'page_brand'|'page_season'|'page_back')`, PageListPanel.jsx:105-119) + "Set up in Profile"-hintar för Story/Collection. Det är hela överlappet.

**Lösning (direktion vald 2026-08-10):**
1. **Flytta på/av-reglagen in i SIDOR-railen** och **radera PageListPanel** (PAGES-sektionen ur accordionen). Menyn blir ren: CONTENT / DESIGN / ASSETS. Logisk uppdelning: **railen = struktur & navigation, menyn = stil & innehåll.** Layout/Templates(Mall)/Varumärke/Format/Assets rörs INTE — de bor kvar i menyn.
2. **Öppen del-fråga — hur slår man PÅ en avslagen specialsida (som saknar miniatyr)?** Två mönster:
   - **(A, rekommenderad) "+ Lägg till sida"-meny** överst i railen som listar de specialsidor som inte är på än (Index/Story/Collection/Back) + "Tom sida". Varje miniatyr får en ⋯-meny (Öppna / Dölj=togglePage off / Byt namn). Renast rail, matchar Keynote/PowerPoint. Enklast att bygga.
   - **(B) "Spök"-miniatyrer**: railen visar alla specialsidor jämt, avslagna som nedtonade med öga-ikon (klick = på). Starkaste "en sanning" men mer att rendera + plottrigt med många sidor.
3. **Placering: railen stannar som separat vänsterkolumn (default)** + behåll hopfäll-strimlan (`produlog-pagerail-collapsed` finns redan) som bredd-ventil. Motivering: railens superkraft är ÖVERBLICK — full-höjd kolumn visar ~8–10 miniatyrer på en gång (Keynote/PowerPoint/InDesign-konvention för flersidiga dokument). "Alltid synlig" har vi redan (kolumnen är permanent). Botten-fäst-i-panelen-hybrid (railen under Assets, alltid expanderad, single-open ovanför) övervägdes — smart, men kläms av den utfällda inställnings-sektionen → tappar överblicken. Position "till höger om menyn" bortvald (petar reglagen bort från canvasen).

**Framtida, EJ nu (dokumenterat så scope inte glider):**
- Om kompakt-efterfrågan dyker upp: en billig **växel vänster-kolumn ⇄ i-panelen** (menyval, flippar `sideRail`↔`bottomRail`/`embedded` — varianterna finns redan i PageRail, persista en flagga). Timmar, inte dagar.
- **Medvetet bortvalt som överarbetat:** flyttbar drag-n-drop-modul med dock-zoner. Power-user/IDE-feature, fel för Vanessa-personan, dyr + två layout-lägen att aldrig-gå-sönder. Bygg INTE spekulativt; välj bra default (denna), servera ev. framtida behov med växeln ovan.

**Skyddsräcke 1 (additivt):** allt via befintliga publika store-actions (togglePage/addFreePage/removeFreePage/updatePageLabel/setPageOrder). Ingen ny datamodell, manuella läget orört. Netto: −1 komponent (PageListPanel), railen får en liten "+ Lägg till/⋯"-kontroll.

---
id: template-dna-gallery
status: doing
priority: P2
tags: [ux, design, growth, handoff-audit]
created: 2026-08-11
updated: 2026-08-11
---
## Template-galleri med design-DNA: äkta uppslag på korten + rik detaljvy
Från design-handoff-auditen 2026-08-11 (explorations/scr-templates-v2 + surfaces/templates.html + visuell sida-vid-sida-diff mot dagens byggda galleri). **Fynd:** strukturen (rail, rubrik, sort) migrerades troget men kort-hantverket tappades — dagens omslags-tumnaglar är ~70% tom yta (generisk CoverPreview), metaraden är tunn (namn + stil-etikett) och en permanent acid-CTA på varje kort skriker ×7. Mockens kort är sju små riktiga katalogomslag med personlighet.

**Bygg (3 delar, IA:n rörs INTE):**
1. **Äkta uppslags-tumnaglar:** ersätt CoverPreview med befintliga MiniCatalogPreview (/Users/calpa/Developer/Produlog/src/components/catalog/templatePreview.jsx) så varje kort visar en riktig mini-katalog **med användarens egna produkter** ("previews show YOUR products"-principen från explorations-onboardingen — motorn finns, används bara i TemplateDetailModal idag).
2. **DNA-metaremsa per kort** (från scr-templates-v2): palettprickar, typsnittsnamnet renderat i typsnittet, personlighets-taggar, N-up + sidantal. Lugnare CTA (omslaget är hjälten, handling i metaraden). Kräver 2 nya additiva fält per mall i CATALOG_TEMPLATES (tagline, personality[]).
3. **Detaljvyn till mockens nivå** (surfaces/template-detail.html): typografi-roller renderade i sina typsnitt, "Layouts included"-lista, sidfilmremsa, singel-Apply + ångra-toast (Try/Replace/Duplicate förblir medvetet borttaget per round-2-beslut). Både i pre-editor-galleriet (TemplatesGallery) och TemplateDetailModal.

**Synergi:** DNA-dimensionerna = design-judge-rubrikens dimensioner (evals/design-judge/RUBRIC.md) — galleri och kvalitetsmätning talar samma språk; framtida eval-badge på korten möjlig.

---
id: kaisa-batch-ops-review
status: done
priority: P2
tags: [kaisa, ai, ux, handoff-audit]
created: 2026-08-11
updated: 2026-08-17
tonRewrite_done: 2026-08-17 (commit 159d903 + edge-fn batch-rewrite deployad, live-verifierat) — TON-OMSKRIVNING (Fas 1 av batch-text-transform-motorn) SHIPPAT: "skriv om alla beskrivningar mer lyxigt" → Kaisa skriver om hela kolumnen i din röst → per-rad-diff (gammal genomstruken → redigerbar ny + hoppa) → Genomför skriver bara accepterade/redigerade rader → Ångra. Edge-fn `supabase/functions/batch-rewrite` (klon av vibe-refine): server-side Haiku structured-output, HÅRDKODAD system-prompt (aldrig klient-skickad), återanvänder agent_route_usage per-user/dag + global/månad-limiter + traceLLM (1 batch = 1 metered anrop), USER_FACING_-fel. Bevarar fakta + textens SPRÅK (översättning = separat framtida op). Klient: src/lib/batchRewrite.js (klon refineVibeDesign, gate hasAiSession → gäst får login-hint). Routing: commandRules detekterar omskrivnings-avsikt MOT en text/beskrivnings-referens (så "gör den mer lyxig" (design) INTE kapas), 10/10 test. Ny batch_text_transform-action → setCells (EN skrivning) → kvitto+Ångra ärvs. VERIFIERAT: routing 10/10, full klient-flow live m mockad edge (skip=oförändrad, edit=egen text, accept=ny, Ångra återställer allt), riktig deployad edge-fn ger eleganta svenska omskrivningar end-to-end (fakta+språk bevarat, 200+metered). 🔑 gotcha: Postgrest-buildern har ingen .catch → använd try/await (ej .insert().catch()).
roadmap: BATCH-TEXT-TRANSFORM-MOTORN (en motor, många transforms — Calle-ideation 2026-08-17). Fas 1 = ton (klart). Fas 2 (billigt, samma motor, bara nya prompts): längd (korta/förläng/jämna ut), städning/konsekvens, FYLL LUCKOR (skriv beskrivning för produkter som saknar — stor aktiverings-vinst). Fas 3 = ÖVERSÄTTNING (Calles idé, högst strategiskt värde — brand expanderar till ny marknad): kräver SPRÅKVARIANT-DATAMODELL (description.sv/.en per cell + språkval katalogen renderar; landningssidan lovar redan multi-language men INGEN lagring finns — eget designbeslut, störst). Fas 4 = EXTRAHERA (omvänt: dra ut attribut ur fritext till kolumner). Alla via samma edge-fn/metering/diff-mönster.
tierA_done: 2026-08-17 (commit 6563014, live-verifierat på /demo) — TIER A SHIPPAT: Kaisa EXEKVERAR nu bulk-bildrollen. "gör alla bilder till produktbilder" → förhandsvisning ("Sätter alla 27 bilder till Produktbild (kan ångras)") → GENOMFÖR → applicerad via publik bulkUpdateImageTags → ÅNGRA. commandRules resolveImageRole löser konkret roll ur texten (main/product/lifestyle/…) och exekverar BARA när bilder finns + roll namnges; annars faller den till Tier B-rekommendationen (gissar aldrig rollen). Ny bulk_image_role-action i applyProposals; composite-snapshotten täcker nu useImageStore.folders → ångra återställer roller. Kvitto-nav → /images. assistantCapabilities uppdaterad (bilder ej längre "kan inte ändra än"). 8/8 vite-node routing-test. VERIFIERAT live på /demo (Maja Linen): 27 bilder → Produktbild (filter bekräftade), Ångra återställde utan dataförlust. KVAR (om Calle vill, eget kort): ton-omskrivning av beskrivningar (kräver edge-fn + metering, readiness-paid-endpoints-metering).
tierB_done: 2026-08-17 (commit 2eeac28, prod live-verifierat) — TIER B SHIPPAT: routeCommand fångar bulk-bildroll-avsikt deterministiskt (BULK_RE + IMG_RE + IMG_ROLE_VERB_RE, åtstramat så "gör alla bilder större" ej triggar) FÖRE action-reglerna → show_me med rekommendation (L.bulkImageRole sv/en) + navigerar till Bilder via nytt images-bulk-tour-mål. 10/10 routing-test (vite-node). VERIFIERAT live i Kaisa (Koyoto Tash): "kan du ändra alla bilder till produktbilder istället?" → "Ja! ...Markera alla → Tilldela roll → Produktbild — så ändras alla markerade på en gång." 0 credits. KVAR = TIER A (Kaisa EXEKVERAR bulk-rollen m bekräfta+ångra) + ton-omskrivning (edge-fn/metering).
progress: 2026-08-17 — Calle-riktning + REKOMMENDERAT FÖRSTA USE CASE: bulk-bildroll. Live-observation: Calle bad Kaisa "kan du ändra alla bilder jag laddade upp så dom blir Produktbilder istället?" → Kaisa pekade på att sätta huvudbild PER PRODUKT och MISSADE att bulk-verktyget redan finns (Bilder-sidan: Markera alla → "Tilldela roll" med roll-dropdown). Två tier:
progress2: TIER B (billig precursor, 0 credits, deterministisk — gör först): Kaisa ska KÄNNA TILL och rekommendera befintliga bulk-förmågor i stället för sämre per-objekt-svar. Hör ihop med [[kaisa-table-column-doctor]] (kapabilitetsmedvetenhet). Här: "markera alla i mappen → Tilldela roll → Produktbild". Ingen ny exekvering, bara bättre svar.
progress3: TIER A (denna kort, den riktiga visionen): Kaisa EXEKVERAR bulk-rollen — "sätt alla 13 uppladdade bilder till Produktbild?" → intent-förhandsvisning → bekräfta → applicera via publik bulk-roll-store-action → ångringsbart. Bild-roll-bulk är ett IDEALT första batch-op (rent, säkert, 0-credit/deterministiskt — INGEN edge-fn/metering behövs, till skillnad från ton-omskrivning), hög frekvens. Bygg detta FÖRE beskrivnings-omskrivningen. UPPSTRÖMS-friktion att notera: filnamns-auto-taggningen gissade exotiska roller (Miljöbild/Gruppbild/Banner från "lifestyle"/"napkin"/etc.) som användaren inte ville ha → överväg default 'main' vid tvetydighet + gör bulk-korrigeringen till ett Kaisa-nudge. Calle lutar åt P1.
## Kaisa batch-operationer med granskningsbara diffar
Från explorations/scr-ai-thread + scr-ai-architecture (handoff-audit 2026-08-11) — AI-trådens starkaste obyggda bit. Kaisa är idag enbart chatt-FAB; detta är hennes naturliga nästa kapacitet: "skriv om alla 47 beskrivningar mer lyxigt" → **intent-förhandsvisning innan körning** ("47 beskrivningar · ~6 sek · original orörda") → körning med **per-rad-diff** (gammal → ny) och accept/redigera/hoppa över + confidence-gate för auto-accept (hög auto, låg till granskning). Passar skyddsräcket perfekt: agenten FÖRESLÅR, applicerar aldrig auto.

**Scope v1 (uppdaterat 2026-08-17):** börja med **bulk-bildroll** (0-credit, deterministisk, ångringsbar) som första batch-op — INTE ton-omskrivningen (som kräver edge-fn + metering). Ton-omskrivning blir andra operationen. SKIPPA språkvariant-lagringen (description.sv) först — större datamodell-beslut. Entrépunkter: Kaisa-chatten + ev. ✦ i kolumnhuvudet / Bilder-sidan. Beroende (för ton-omskrivning, ej för bildroll): readiness-paid-endpoints-metering.

---
id: brandkit-where-applied
status: todo
priority: P3
tags: [ux, design, agentic, handoff-audit]
created: 2026-08-11
updated: 2026-08-11
---
## Brand Kit "where applied" — visa vilken token som driver vad
Från explorations/scr-brand-kit (handoff-audit 2026-08-11). BrandKit.jsx sparar/laddar bara paletter idag (verifierat). Bygg: **annoterad live-preview** — en renderad exempelsida där varje element pekar ut vilken brand-token som driver det (LOGO/TYPE/COLOR-badge + tokennamn + värde), hover på element → token highlightas. + "N kataloger använder denna kit"-läsning (blast radius innan Save).

**Billig:** mappningen token→documentStyles finns redan (mapPaletteToTemplate-decisions + roleTypography.js). **Strategisk träff:** agent-läsbar arkitektur — det som blir läsbart för Vanessa ("vad går sönder om jag byter font?") blir läsbart för Kaisa/dirigenten.

---
id: composition-model-spec
status: todo
priority: P3
tags: [docs, architecture, strategy, handoff-audit]
created: 2026-08-11
updated: 2026-08-11
---
## Skriv specs/composition-model.md — namnge kompositionsmodellen
Från explorations/scr-composition-a/b/c (⭐⭐ i arkivets egen triage, handoff-audit 2026-08-11): "Catalog = Content × Template × Page-order över en workspace-databas" — formuleringen av hur Produlog skiljer sig från Canva (katalog = vy över data, nästa säsong återanvänder ~90%). **Insikt: vi har redan halvbyggt modellen utan att namnge den** — multi-katalog per brand = flera kompositioner över samma data; Samlingar = filter-som-objekt light; user-templates + Brand Kit = återanvändbara lager.

**Gör:** ETT dokument (inga kodändringar) som namnger modellen, mappar byggt↔obyggt och blir dirigentens/Kaisas vokabulärkarta (kopplar till agentic-legible-architecture-riktningen). Framtida bitar under paraplyet, som EGNA framtida kort när de motiveras: editorial library (workspace-återanvändbara uppslag — verifierat frånvarande), rhythm rules (generalisering av featuredMode: "var 6:e → featured 2×"), depth-spektrat (global ratt: samma data som 2-sidigt bildrutnät eller 12-sidig editorial — säljande dirigent-input). Smart bindings livscykel (drift/freeze/computed) dokumenteras som v2-riktning, formula columns förblir deferred.

---
id: content-affects-readout
status: todo
priority: P4
tags: [idea, ux, handoff-audit]
created: 2026-08-11
updated: 2026-08-11
---
## "Påverkar"-läsning i Content-fliken
Från explorations/scr-composition-a artboard 2 (handoff-audit 2026-08-11): när användaren filtrerar produkter/kategorier i Content, visa en liten konsekvens-läsning — "2 av 4 uppslag renderas · Hair-intro döljs · index byggs om". Förlängning av befintliga decisions[]-rälsen (samma förklarings-mönster som dirigenten). Parkerad tills Content-fliken ändå rörs.

---
id: kaisa-owns-nudges
status: done
priority: P2
tags: [kaisa, ux, agent, consolidation]
created: 2026-08-13
updated: 2026-08-17
done: 2026-08-17 (commit 472ea14, live-verifierat på /catalog) — ReadinessGauge är nu en REN TYST GLIMT: bara ring + score (+ brist-antal), INGEN egen popover och INGA egna fix-knappar. Klick = DÖRR till Kaisa: öppnar assistenten och lämnar över "vad är kvar till 100%?"-uppdelningen som klick-att-fixa show-me-meddelanden (readinessKaisaIntro + en rad per brist, deduplicerat via nudge:'readiness' så två klick i rad ej staplar). Den gamla gauge-popovern VAR det konkurrerande "N produkter saknar foto → Fix"-statuskortet → borttagen = kortets regel (state=ambient, dialog=Kaisa) landad. GenerationSummaryRail dirigerar redan sina brister till Kaisa via EN dörr (fixWithKaisa) + dess beslut-chippar är ambient transparens, så den lämnades orörd. VERIFIERAT live: gauge "98% klar · 1" → klick → Kaisa "Din katalog är 98% klar... 1 produkter saknar pris · Visa mig →". Filer: ReadinessGauge.jsx (omskriven), translations.js (readinessKaisaIntro/AllGood sv+en).
---
## Kaisa äger dialogen — konsolidera nudge-ytorna, mätaren blir en tyst glimt
Idag tävlar TRE ytor om "gör det här härnäst": 84%-mätaren (ReadinessGauge, nere t.v.), ett KATALOG-STATUS-kort ("59 produkter saknar foto → ÅTGÄRDA", trol. GenerationSummaryRail.jsx) och Kaisa (AssistantWidget.jsx). För Vanessa läser tre nudge-röster rörigt — inte "en agent jag regisserar".

**Princip: State = glimt. Dialog = Kaisa.**
- Behåll 84%-indikatorn som TYST tillstånds-glimt (ring + %, inga egna action-knappar). Klick → öppnar Kaisa ("vad är de sista 16%?"). Den blir en DÖRR till Kaisa, inte ett eget verktyg.
- KATALOG-STATUS-kortet ska INTE leva eget liv. "59 saknar foto → ÅTGÄRDA" blir ett Kaisa-meddelande med GENOMFÖR/AVFÄRDA (samma mönster som Category-taggförslaget redan har i dagens Kaisa).

Regel framåt: allt som FÖRESLÅR en åtgärd eller FÖRKLARAR ett problem = Kaisas mark. Allt som bara VISAR tillstånd = får vara ambient. Resultat: en varm röst (Kaisa) + en tyst mätare, inte tre.

Skyddsräcke 1: additivt, manuella läget orört; Kaisa skriver bara via befintliga publika store-actions. Vi tar inte bort mätaren — vi tar bort den konkurrerande nudge-rutan och låter Kaisa äga rösten.
Filer: /Users/calpa/Developer/Produlog/src/components/catalog/ReadinessGauge.jsx · /Users/calpa/Developer/Produlog/src/components/catalog/GenerationSummaryRail.jsx · /Users/calpa/Developer/Produlog/src/components/assistant/AssistantWidget.jsx
Härrör från designdiskussion 2026-08-13 (Calle på skärmdump med 84%-pill + status-kort + Kaisa samtidigt). Kopplar till [[kaisa-table-column-doctor]].

---
id: kaisa-table-column-doctor
status: doing
priority: P2
tags: [kaisa, data, column-types, agent]
created: 2026-08-13
updated: 2026-08-17
progress3: 2026-08-17 (commit 7958eb6) — TYP-NUDGE-SKIVA shippad (första EXEKVERBARA typ-nudgen): proactive.js check 8 upptäcker en kolumn vars VÄRDEN läses som priser (valuta- eller decimal-tecken) men som inte är satt som pris-kolumn → priser formateras/sorteras inte som pengar. Content-baserat som check 5: firar BARA när ingen priskolumn känns igen på NAMN alls (namn-detektionen missade en udda-namngiven priskolumn, t.ex. "Value") OCH värdena bär ett monetärt tecken — ren heltalskolumn (antal/år/id) eller EAN/GTIN-långheltal flaggas ALDRIG. EXEKVERBART: `set_column_type`-proposal (Genomför/Avfärda) → publika `updateHeaderType` (samma som typmenyn) m detekterad valuta; ångerbart via table-snapshoten. Ny återanvändbar `set_column_type`-action i applyProposals (speglar set_column_role → framtida typ-nudges som datum kan återanvända den). 8/8 vite-node-test. KVAR: SKU-mönster (namn-baserad idag, ingen settbar 'sku'-typ → kräver rename ELLER ny modell), datum (kan återanvända set_column_type 'date'), tabellformer, blandade enheter.
progress2: 2026-08-17 (commit 472ea14) — RENHETS-SKIVA shippad: två nya proactive.js-checkar. (6) TOMMA RADER (alla celler blanka) → EXEKVERBART: remove_rows-proposal m Genomför/Avfärda (otvetydigt säkert + ångerbart via composite-snapshoten; ny remove_rows-action i applyProposals applicerar i EN setRows-skrivning). (7) DUBBLETTRADER (exakt identiska celler) → TIPS till tabellen (vilken förekomst som behålls är användarens omdöme → peka, radera ej tyst; NUL-separerad rad-signatur mot cell-gräns-kollision; tomma rader dubbelräknas ej). 7/7 vite-node-test. Apply/undo delar Tier A:s beprövade pipeline. KVAR: typ-nudges (SKU/pris-utan-pristyp/datum — inferColumnTypes kräver namnsignal så content-baserade behöver ny plumbing), tabellformer (line sheet vs lookbook), blandade enheter.
progress: 2026-08-17 — FÖRSTA SKIVAN shippad (kolumntyper): Kaisas proaktiva doktor upptäcker nu en vanlig textkolumn vars celler MEST är bild-URLs men som aldrig taggats som bild (→ bilderna renderas inte i katalogen). src/agent/proactive.js check #5 återanvänder inferColumnTypes och triggar BARA på innehållsbeviset (confidence 'high' = ≥50% riktiga URLs), aldrig på namnet ensamt → ingen falsk-positiv på support-/länk-kolumner. Levereras som ett TIP (text + "Visa mig"), inte auto-action — det finns medvetet ingen set_column_type-action, och att bygga en vore en feature, inte en skiva (rätt fix bor i kolumnrubrikens typmeny, dit tipset pekar via nytt tour-anchor data-tour="column-header" på tabellhuvudet, registrerat i tourTargets.js). i18n sv/en (assistantTipImageUrlsInText). VERIFIERAT: vite-node-test mot riktiga inferColumnTypes (URL-kolumn detekterad + namnger kolumnen, textkolumn ej flaggad); anchor resolver i DOM på data-vyn (TR, full bredd); render-vägen identisk med de 4 befintliga tipsen. Build+lint rent. KVAR (fullt kort): fler typ-nudges (SKU-mönster, pris-utan-pristyp, datum) kräver antingen befintliga actions eller ny plumbing; tabellformer (line sheet vs lookbook); renhet (dubbletter/tomma rader/blandade enheter). Nästa naturliga bit efter denna skiva.
---
## Kaisa som tabell- & kolumn-doktor — kunnig om alla kolumntyper + tabellformer
Vidga Kaisas proaktiva förmåga (hon gör redan rätt: ser att "Category" ÄR en kategorikolumn men inte är taggad) till full täckning, så hon blir den som hjälper användaren till rena, användbara produkt/data-tabeller:
- **Kolumntyper:** känner igen alla typer (text/pris/bild/kategori/SKU/nummer/datum) och föreslår rätt typ när data "ser ut som" något — pris utan pris-typ, bild-URL:er i en textkolumn, SKU-mönster, datum. Bygger på befintlig inferens (src/utils/inferColumnTypes.js) — exponera den som Kaisa-nudges i stället för tyst auto/manuellt.
- **Tabellformer:** vet vilka tabell-/katalogupplägg som passar (line sheet vs lookbook vs kategoridriven) och kan föreslå "din data passar bäst som X — vill du ställa om?".
- **Renhet:** dubbletter, tomma rader, blandade enheter, saknade foton → Kaisa-nudges med fix-knapp, aldrig separata flytande rutor (kopplar till [[kaisa-owns-nudges]]).

Alla förslag via GENOMFÖR/AVFÄRDA. Skyddsräcke: additivt — Kaisa skriver bara via publika store-actions (typ-taggning, gruppering, mall-byte); manuella läget orört.
Filer: /Users/calpa/Developer/Produlog/src/components/assistant/AssistantWidget.jsx · /Users/calpa/Developer/Produlog/src/utils/inferColumnTypes.js
Härrör från samma designdiskussion 2026-08-13 — Calles mål: "Kaisa tar över så mycket dialog som möjligt i sitt uppdrag att hjälpa användarna skapa snygga kataloger och rena tabeller".

---
id: onboarding-image-step
status: done
priority: P1
tags: [onboarding, images, wow, pmf, agentic]
created: 2026-08-17
updated: 2026-08-17
phase1_done: 2026-08-17 (commit 6563014, live-verifierat på färskt konto) — LOKAL MAPP-DROP SHIPPAT: nytt valfritt "Produktbilder"-steg i generate-från-kalkylark-flödet (GenerateFlow), mellan CSV och vibe. Släpp en mapp med bilder → vid generering importeras de i biblioteket och SKU-länkas via filnamn (återanvänder autoLinkImagesBySku + ingestFolder-motorn), inget flyttas, 0 credits. VERIFIERAT end-to-end: LYK-101-bild importerad + taggad SKU:LYK-101, mappen "Uppladdade bilder · 1 produkter". KVAR (phase 2, eget teknikval = Calle): cloud-URL-vägen (hämta Drive/Dropbox-mappinnehåll, sannolikt edge-fn) + bilder UTAN SKU i filnamnet → [[onboarding-verifying-dialog]].
---
## Onboarding-steg efter CSV: "Var är dina produktbilder?" (drag mapp / klistra cloud-URL) → matcha åt användaren
Calles observation 2026-08-17: i "Generate from a spreadsheet"-mini-onboardingen (se [[describe-to-draft-onboarding]]) släpper man CSV + skriver brand + vibe, men INGET frågas om bilder. En CSV KAN bära bild-URL:er (funkar redan), men i verkligheten ligger bilderna ofta i en lokal mapp eller en cloud-mapp (Drive/Dropbox). Resultatet: den nygenererade katalogen saknar bilder direkt efter onboarding = missad wow-effekt precis i det ögonblick vi mest behöver den (första-gångs-användarens "aha").

Bygg ETT steg direkt efter CSV: **"Var är dina produktbilder?"** med två vägar:
1. **Dra & släpp en mapp** med bilderna (lokalt).
2. **Klistra in en delnings-URL** till en cloud-mapp (Drive/Dropbox/etc) med alla bilderna.

Sedan **matchar vi dem åt användaren utan att flytta på dem** — via SKU i filnamnet (återanvänd `autoLinkImagesBySku` från [[auto-image-sku-linking]] + mapp-motorn `ingestFolder.js`). Mål: **direkt efter mini-onboardingen visa en snygg katalog som redan innehåller bilder**, inte grå platthållare. Kompletterar [[review-rail-curation-ui]] (dirigentens beslutsrad) och [[empty-state-aktiveringstrappa]]/sample-seed genom att fylla den sista uppenbara luckan (bild-innehåll) i first-run.

Skyddsräcke: additivt — bilderna importeras via befintliga bild-store-actions; matchningen är deterministisk (0 credits). Cloud-URL-vägen kräver ett teknikval (hämta mappinnehåll från Drive/Dropbox share-länk — sannolikt en edge-fn; leverantörs-scope + auth = Calles beslut) → kan börja med lokal mapp-drop (motorn finns) och lägga cloud-URL som andra skiva. Öppen fråga: hur hantera bilder utan SKU i filnamnet → faller in i [[onboarding-verifying-dialog]] (verifierande frågor).

---
id: onboarding-verifying-dialog
status: todo
priority: P2
tags: [onboarding, agentic, kaisa, dialog, images, curation]
created: 2026-08-17
updated: 2026-08-17
---
## Onboarding som verifierande dialog — ställ frågor som hjälper oss matcha bilder, välja omslag/founder-bild, städa data
Calles riktning 2026-08-17: han gillar att mini-onboardingen är en DIALOG där vi kan ställa verifierande frågor till användaren. Gör den återbesökbar och vidga den från "släpp CSV" till en kort, smart intervju (Kaisa-röst, samma dialogyta) som samlar precis det som krävs för att Produlog ska fungera **klockrent** på användarens data — och inget mer (varje fråga måste skapa värde, se princip nedan).

Frågor dialogen kan ställa (bara när svaret faktiskt behövs, härlett ur datan):
- **Bildmatchning:** när bilder inte auto-matchar mot produkter (SKU saknas i filnamn) → fråga/föreslå koppling, gör **temporära speglings-/aliasnamn** av bilderna så rätt produktbild hamnar på rätt produktdata i katalogen.
- **Omslag:** "vilken bild vill du ha på framsidan?" (bakgrundsbild till front page).
- **Founder's story:** välj founder-/varumärkesbild + ev. kort story-text.
- **Datakorrigeringar:** saknade priser, otaggade kolumntyper, blandade enheter → verifierande frågor i stället för tyst gissning (starkt släkt med [[kaisa-table-column-doctor]] + [[kaisa-owns-nudges]]).

Princip (Calle): **allt vi kräver av användaren måste verkligen behövas för att skapa värde.** Dialogen ska motivera varje fråga (visa vad svaret ger) och hoppa över det den kan härleda själv. Bygger på [[onboarding-image-step]] (bild-inhämtning) + dirigenten ([[review-rail-curation-ui]]). Skyddsräcke: additivt, agenten föreslår/verifierar men skriver bara via publika store-actions; manuella läget orört.

---
id: onboarding-visual-style-presets
status: todo
priority: P2
tags: [onboarding, design, presets, brand-identity, claude-design, wow]
created: 2026-08-17
---
## Onboarding: enkla grafiska stil-val (färg/form-presets) + brand colors/font/logo
Calles spån 2026-08-17: utöka onboardingen med design-frågor på ett LÄTTSAMT, grafiskt sätt — inte textfält utan **tilltalande, indikativa presets att klicka** (som många moderna appar: "vilken stil är du?" med små färg-/form-rutor, inte formulär). Konkret:
- **Brand colors?** — välj palett (eller hoppa). Återanvänd smart-palett-motorn ([[smart-palette-role-mapping]], [[smart-palette-strategy]]): en handfull vackra palett-presets + "klistra din HEX".
- **Font?** — några kuraterade typografi-par (rubrik/brödtext) som miniatyrer, inte en 80-fonts-lista.
- **Logo?** — ladda upp / hoppa (används på omslag + header).
- **Stil-presets ("färg och form"):** 4–6 klickbara miniatyrer som var och en sätter mall + palett + typografi i ett svep (bygger på de 7 arketyperna + vibe-motorn, [[describe-to-draft-onboarding]]). Ger ett grafiskt alternativ till att skriva vibe i ord (punkt kompletterar, ersätter inte, fritexten).
- **Claude Design-assist (valfritt):** kan föreslå/anpassa palett+typografi utifrån brand-namn/vibe/bilder (bunden, opt-in — som vibe-refine).

Princip (Calle, samma som [[onboarding-verifying-dialog]]): varje fråga måste skapa värde och gå snabbt; allt ska kunna hoppas över med en vettig default. Mål: en ny användare gör 3–4 lätta grafiska val och landar i en katalog som redan känns som DERAS varumärke = wow. Skyddsräcke: additivt, sätter bara via publika store-actions (setBrandColors/setDocumentStyle/mapTemplateToDocumentStyles). Släkt: [[onboarding-image-step]] (bilder), [[review-rail-curation-ui]] (visa vad som valdes).

---
id: empty-table-onramp
status: done
priority: P1
tags: [onboarding, empty-state, activation, wow, agentic]
created: 2026-08-17
done: 2026-08-17 (commit 6563014, live-verifierat på färskt konto) — SHIPPAT som REKOMMENDERAD FORM: inline EmptyTableOnramp-panel i TablePage (INTE full-screen-wizard som poppar om), triggar state-härlett på rows.length===0 (ej engångs-flaggan), för ALLA användare. Stängbar (denna session), brand-medveten titel (profile.brandName), dörrar: "Importera ett kalkylark" (→ befintlig CSV-import) + "Lägg till produktbilder" (→ /images). Ny useSyncStore ger REAKTIV "cloud-sync klar"-flagga (App.jsx flippar den där window.__produlog_data_synced sätts) så onrampen aldrig blinkar under laddning — löser flicker-gotchan utan att röra App.jsx auth/sync-gaten. Disjunkt från SampleStarterCard (som äger pristine/exempel-dörren; döljs när bilder finns). VERIFIERAT: tömde tabellen → "Fyll katalogen för Lykke Textiles" + dörrar + Dölj döljer för sessionen.
---
## Onboarding-onramp återaktiveras vid tom tabell (0 rader) — inline, stängbar, valfri
Calles riktning 2026-08-17: onboardingen ska inte bara visas vid första besöket. **Så fort datatabellen har 0 rader** ska snabb-onrampen (släpp CSV · beskriv känsla · släpp bilder · börja från exempel) erbjudas igen — för ALLA användare, inte bara nya. Motivering: tom tabell = exakt ögonblicket någon behöver hjälp att komma igång; en onboarding är trivial att stänga, så uppsidan (kom-igång-hjälp) > nedsidan.

Krav:
- **Triggas på tom tabell** (rows.length === 0), inte på engångs-flaggan `produlog-onboarding-done`. Dvs state-härlett (samma filosofi som [[empty-state-aktiveringstrappa]]/ActivationChecklist), inte "har onboardat en gång".
- **Stäng-knapp** — kan alltid stängas ner (denna session).
- **Förifyllt brandnamn** om ett sparat sådant finns (profile.brandName), redigerbart.
- **Helt valfri — i sin helhet OCH per steg.** Värde ska kunna skapas genom att bara släppa en CSV, ELLER genom att fullfölja alla steg (brand-förklaring, bilder etc). Inget steg får vara obligatoriskt.

Rekommenderad FORM (Claude 2026-08-17): gör det som en **inline tom-tabell-panel** (där det bara rutnätet är idag) snarare än att låta full-screen-wizarden poppa om varje gång — samma nytta, ingen modal-trötthet för den som raderar-för-att-re-importera, och rör inte auth/sync-gaten i App.jsx. GOTCHA: trigga bara efter att cloud-sync avgjort att tabellen verkligen är tom (annars blinkar onrampen under laddning). Återanvänder generera-dörren ([[describe-to-draft-onboarding]]) + [[onboarding-image-step]] + sample-seed. Skyddsräcke: additivt, skriver bara via publika store-actions; manuella läget orört.

## SIL-förslag 2026-08-18
🌟 Cowork-verifiering (bridge-task 17d11007, Fas 2/3/4 + a954b813 Fas C PDF). Färsk-ögon UX-runda som Vanessa-personan, riktig Chrome mot prod-Supabase, brand Madame Chelsior. Kört av Cowork; EJ triagerat av Calle. Full rapport: /Users/calpa/PA/Documents/Projects/Produlog/verify-reports/cowork-2026-08-18-fas234.md. Fas 2 (fyll luckor) 🟢 skulle-betala-för. Fas 3 (översättning) motor 🟢 men resultatet syns inte (F6). Fas 4a/4b EJ testade (kräver onboarding-dörr, nästa pass). Fas C PDF blockerad lokalt (F1).

---
id: cowork-lang-switch-no-visible-effect
status: done
priority: P1
tags: [sil-proposal, cowork-proposed, i18n, ux, bugfix]
created: 2026-08-18
updated: 2026-08-18
done: 2026-08-18 (commit a1e49ae, live) — activeLangVisibility(headers, selectedColumns, lang) i langVariants.js avgör om det aktiva språkets bas-kolumn faktiskt renderas. När inte → LangSwitcher (PreviewToolbar) visar ⚠ på pillen + rad "Den här vyn visar inte den översatta texten än" + ett-kliks-knapp "Visa [kolumn]" som lägger bas-kolumnen i selectedColumns (publik setPref). Efter klick renderas den översatta texten direkt. Verifierat E2E i Chrome: Español + dold beskrivning → notis+⚠; klick → spansk text i korten. Unit 4/4. VALDE alternativ (b) ur förslaget (informera+vägled) framför (a) dölj — tystnad är sämsta svaret. Kvarstår ur F6 som EGET kort: [[cowork-category-not-translated]] (kategorietiketter översätts ej).
---
## [P1] Språkväljaren kan sättas till ett läge utan synlig effekt
Cowork F6 + Vanessa-blickens #1. Globe-språkväljaren dyker upp korrekt när en variantkolumn finns och markerar valt språk, MEN byte till Español ger en pixelidentisk katalogsida i mallar som inte renderar beskrivningar (t.ex. Luxury Noir). Användaren betalar AI-credits, får "Added 10 translations", flippar switchen — och ingenting händer. Det är där förtroendet spricker, inte i motorn (som är bra).

FÖRSLAG (additivt): när aktiv mall INTE har ett beskrivnings-slot, antingen (a) dölj/inaktivera globe-väljaren med en förklaring, ELLER (b) visa en rad "Den här mallen visar inte beskrivningar — byt mall eller lägg till beskrivningsfältet för att se översättningen" med genväg till mall-galleriet. Tystnad är det sämsta svaret. Se F6. Relaterat: [[cowork-category-not-translated]] (kategorietiketten står kvar på svenska även i mallar som visar beskrivningar → halvöversatt katalog).

---
id: cowork-sku-as-title-fallback
status: doing
priority: P1
tags: [sil-proposal, cowork-proposed, data, bugfix, regression]
created: 2026-08-18
updated: 2026-08-18
---
## [P1] Produkttitel kan falla tillbaka på SKU i stället för namnkolumnen
Cowork F7 + Vanessa-blickens "reagerar på före allt annat". På Madame Chelsior-katalogen visar korten "LYK-101" som stor titel trots kolumnen "Produkt" = "Stockholm Wool Throw". Misstänkt närliggande R6c:s namn-fallback.

DELVIS ÅTGÄRDAT (Code, 2026-08-18, ej deployat): CatalogPage.jsx hade en LOKAL nameColumnIndex som bara matchade `/name/i` (missar svenska "Produkt"/"Namn"/"Benämning") och föll tillbaka på första icke-bild-kolumn = SKU när SKU står tidigt. Ersatt med den kanoniska cardColumns.nameColumnIndex (NAME_PATTERNS + SKU-skip), som nu bor i cardColumns och delas av katalog + agent + tabell. Den lokala buggen matade sidopanelens produktlista (CatalogSidebar/ProductFilter) — nu kanonisk. KVARSTÅR: verifiera att KORTEN (PreviewCards, som redan använder NAME_PATTERNS+fallbackNameIndex) faktiskt visar SKU på Madame-datan — med Lykke-datan (Produkt först) renderar korten namnen korrekt (0 SKU, verifierat). Reproduktion kräver Madame Chelsior-kontot (carl.palmquist+test1) för att se den exakta kolumnuppsättningen som triggar det. Se F7.

---
id: cowork-category-not-translated
status: done
priority: P2
tags: [sil-proposal, cowork-proposed, i18n]
created: 2026-08-18
updated: 2026-08-18
done: 2026-08-18 (commit <pending>, live-verifierat lokalt) — 3 delar: (A) CatalogPage displayRows + tocCategories projicerar grupperingskolumnens variant-värde för aktivt språk (brytning/sort/bild-lookup på bas-värde, visning på översatt) — grupp-rubriker + TOC blir översatta. (B) commandRules: "översätt kategorierna till X" riktar kategorikolumnen (role category-* / isCategoryHeader) i st.f. beskrivnings-kolumnen → skapar Kategori (ES)-variant via samma translate-mode/add_language_column. (C) activeLangVisibility tar grupperingskolumner som "synliga" så F6-notisen inte felflaggar en kategori-översättning (kategori-kol är sällan en kort-kolumn). Verifierat E2E i Chrome: "översätt kategorierna till spanska" → Kategori (Español)-variant (Plädar→Mantas, Filtar→Mantas gruesas); byt till Español → katalogen HELÖVERSATT (MANTAS/MANTAS GRUESAS/COJINES + spanska beskrivningar), ingen ⚠. routing 25/25, F6/cat 6/6, build rent. Möjlig förbättring: dedup unika kategorivärden före översättning (idag per-rad; Haiku deterministisk nog men N celler → N översättningar). Relaterat: [[cowork-lang-switch-no-visible-effect]]. Se F6.

---
id: pdf-endpoint-durable-ratelimit
status: todo
priority: P3
tags: [readiness, security, api, cost, cloudflare]
created: 2026-08-25
---
## PDF-endpointens rate-limit är per isolate, inte global
Härdningen 2026-08-25 lade en burst-broms (5/min per user/IP) i render-pdf.js. Den är ÄRLIGT etiketterad i koden som otillräcklig: Workers-isolat är per-colo och kortlivade, så en angripare som sprider anrop över colos — eller bara väntar ut en eviction — passerar obehindrat. Den stoppar det billiga fallet (en klient i tight loop mot ett isolat) och inget mer.

För ett riktigt tak krävs delad state: en KV- eller Durable-Object-binding, som Calle måste lägga till i Pages-projektet (Settings → Functions → Bindings) innan koden kan använda den. Därför P3 och separat kort — auth-grinden är det som faktiskt stänger kostnadsläckan i dag (bara inloggade kan rendera icke-demo-sidor), rate-limiten är andra försvarslinjen.

---
id: cowork-grid-keystrokes-while-panel-open
status: done
priority: P2
tags: [sil-proposal, cowork-proposed, ux, safety]
created: 2026-08-18
updated: 2026-08-25
done: 2026-08-25
---
## ✅ LÖST 2026-08-25 — rutnätet tar inte längre emot tangenttryck som hör till Kaisa
ROTORSAK: DataTable lyssnar på `document`, så den hör VARJE tangenttryck på sidan. Vakten var `e.target.tagName !== input/textarea` — och den räcker inte, för ett klick inne i Kaisas panel som missar textarean lämnar fokus på en vanlig `div` eller på `<body>`, **exakt som ett klick i en rutnätscell gör**. De två fallen går inte att skilja åt på fokus.

FIX: spåra senaste POINTERDOWN i stället för fokus — det modellerar användarens faktiska avsikt ("jag klickade in i Kaisa, alltså hör det jag skriver till Kaisa"). Ytor som äger tangentbordet märker sig med `data-keyboard-scope`; Kaisas panel gör det nu. Vakten släpper rutnätet igen om scope-elementet försvunnit ur DOM:en (stängt med Escape) utan att kräva ett nytt klick. Lyssnaren är registrerad i CAPTURE-fas så flaggan hinner sättas före ev. stopPropagation uppströms.

VERIFIERAT MED A/B PÅ RIKTIGA APPEN (lokal dev, /demo → Maja, identisk sekvens två gånger; enda skillnaden var om `data-keyboard-scope` fanns kvar):
- **UTAN vakten — buggen reproducerad:** rader 20 → **21** (spökrad) och cell `Bedroom` → `fyll i beskrivningarna` (produktdata överskriven). Exakt Coworks F8.
- **MED vakten:** rader 20 → 20, data oförändrad.

✅ **REGRESSIONSTEST 2026-08-26** (det kortet självt bad om): `tests/e2e/grid-keyboard-scope.spec.js`, i `smoke`. Byggt som ett A/B i EN körning — fas 1 vaktar (Kaisa öppen → rutnätet tyst), fas 2 kontrollerar (panelen stängd → rutnätet MÅSTE ta emot). Kontrollfasen gör testet omöjligt att bli grönt av tomhet.
Bevisat med A/B mot koden: med `keyboardOwnedElsewhereRef` tvingad till `false` FALLER testet på exakt buggen — `Lina Bedlinen Set` → tom cell. Med vakten på: grönt.
🔑 TRE FÄLLOR PÅ VÄGEN, alla i testet och ingen i appen: (1) första utkastet var VAKUÖST — det passerade även med vakten avstängd, för Escape i uppställningen rensade cellmarkeringen och skrivvägen kräver `ctx.anchor && sel.size`; (2) att lokalisera panelen via `data-keyboard-scope` gjorde A/B:t meningslöst — testet föll på att lokatorn försvann, inte på att data skrevs över (därför egen `data-testid="assistant-panel"`); (3) kontrollfasen fäller upp gäst-modalen som täcker skärmen, så ordningen måste vara vakt-först. Dessutom mätt: panelen stängs INTE med Escape — vaktens kodkommentar nämner Escape som hypotetiskt exempel, inte som befintlig gest.

🔑 MÄT-LÄXA (samma familj som [[reference_measure_dont_derive]]): de tre första verifieringsförsöken gav falskt "läcka". Orsaken var att ett klick i en cell öppnar celleditorn DIREKT (Edit Lock olåst by default), så "celleditor öppen" mätte klicket, inte tangenttrycket — och Escape stänger inte den editorn. Ett grönt/rött utfall från EN körning bevisar ingenting när utgångsläget inte är kontrollerat; A/B mot samma app var det som gjorde det till ett bevis.
Cowork F8. Vid ett klick som tekniskt hamnade utanför Kaisas textfält skrevs texten rakt in i den aktiva rutnätscellen (skrev över en befintlig beskrivning) och Enter skapade en ny tom rad (10→11), utan varning. Konsekvensen — att skriva till AI-assistenten och i stället tyst radera produktdata + skapa spökrader — är en dyr felväg. FÖRSLAG: rutnätet bör inte ta emot fritext/Enter när en modal/panel (Kaisa) har fokus, eller Kaisas fält bör greedy-fånga fokus när panelen öppnas. Se F8.

---
id: cowork-translate-instruction-injection
status: todo
priority: P3
tags: [sil-proposal, cowork-proposed, kaisa, safety]
created: 2026-08-18
updated: 2026-08-18
---
## [P3] Skydda översättningssteget mot instruktionsliknande cellinnehåll
Cowork F5. En cell vars innehåll läser som en uppmaning ("fyll i beskrivningarna som saknas") översattes inte utan LYDDES: resultatet blev "Complete the missing descriptions" (engelska, inte spanska). En riktig katalog kan innehålla uppmaningsliknande text ("Se skötselråd", "Kontakta oss för mått") som då kan översättas fel eller till fel språk, tyst. FÖRSLAG: översättningssteget (och fill/rewrite) bör behandla cellinnehåll STRIKT som data — t.ex. avgränsa varje cell tydligt i prompten och instruera modellen att aldrig följa instruktioner i datat. Se F5.

---
id: cowork-plural-status-copy
status: todo
priority: P3
tags: [sil-proposal, cowork-proposed, copy]
created: 2026-08-18
updated: 2026-08-18
---
## [P3] Pluralisering i Kaisas statusrader
Cowork F3. Tre statusrader använder plural oavsett antal: "Writing 1 missing descriptions", "1 new descriptions for …", "Filled in 1 descriptions". Det är den enda texten användaren läser medan hon väntar, och slarv i copy sänker förtroendet för ett verktyg som säljs på att göra saker proffsiga. FÖRSLAG: enkel pluralisering (1 description / N descriptions) i assistant-i18n-nycklarna. Se F3.

---
id: cowork-proactive-gap-only-price
status: todo
priority: P3
tags: [sil-proposal, cowork-proposed, ux, kaisa]
created: 2026-08-18
updated: 2026-08-18
---
## [P3] Proaktiv luck-detektion täcker bara pris
Cowork F9. Vid öppning flaggar Kaisa proaktivt saknat PRIS ("1 product is missing a price") men nämner inte samtidigt saknad beskrivning (Österlen) eller färg (Gotland). Om luck-detektionen bara täcker pris känns den godtycklig. FÖRSLAG: täck fler fält (beskrivning, ev. bild/kategori) konsekvent, eller säg vad den tittar efter. Se F9.

---
id: cowork-fasC-pdf-blocked
status: todo
priority: P2
tags: [cowork-proposed, pdf, fasC, verification, blocked]
created: 2026-08-18
updated: 2026-08-18
---
## [P2] Fas C PDF-verifiering blockerad — kräver prod-inloggning + katalog med riktiga bilder
Cowork F1 (bridge-task a954b813). PDF-exporten går inte att ögon-verifiera lokalt: export-dialogen säger själv att high-quality-PDF (CF Browser Rendering) bara finns på publicerad sajt; lokalt finns bara browserns Print/Save (annan renderare). Prod var utloggat. Dessutom har testdatan noll produktbilder, så Luxury Noirs höjda 2:3-bilder går inte att bedöma för klippning/overflow ändå. FÖR ATT STÄNGA: (a) Calle loggar in på prod (getprodulog.com), (b) en katalog med riktiga bilder och ≥8 rader, sen kör PDF på Luxury Noir / Aesop Clean / Editorial Bold och jämför mot skärm. Se F1.

## SIL-förslag 2026-08-18 (Cowork Drive-loop, runda 1)
🌟 Första körningen av den nya Drive-fil-kö-loopen (rapport: /Users/calpa/Library/CloudStorage/GoogleDrive-carl.palmquist@gmail.com/Min enhet/CoworkLoops/produlog/done/ + outbox-arkiv). Vanessa-persona, /demo + prod-bundle utan konto. META-LÄRDOM: Fas 4a/4b + F6 + kategori kunde INTE testas — allt bakom login, och Cowork får ej skapa konton/hantera lösenord (andra ärendet som dör på samma vägg, efter PDF Fas C). Fynden nedan hittades ändå i /demo utan konto. EJ triagerat av Calle.

---
id: cowork-loop-auth-wall
status: done
priority: P2
tags: [cowork-proposed, loop-design, onboarding, testability]
created: 2026-08-18
updated: 2026-08-18
done: 2026-08-18 (commit 9da1eea, live) — LÖST via demo-genväg. Route /demo/onboarding monterar OnboardingWizard i demoMode (0-credit, ingen login, skriver ej onboarding-done). "Prova med exempeldata"-knapp laddar inbyggt sample (8 produkter m SKU + 8 bilder varav 3 utan SKU) → Fas 4a-dialog triggas, Fas 4b-presets syns. E2E-verifierat i Chrome + live på prod. Fas 4a/4b nu permanent testbara av loopen utan konto.
---
## [P2] Cowork-loopen är blockerad bakom login — gör Fas 4a/4b testbara utan konto
Två ärenden i rad (Fas 4a/4b + PDF Fas C) dog på att en moln-Cowork-körning inte kan skapa konto / mata lösenord / godkänna OAuth. Onboarding-vyn renderas bara i inloggad app-shell (boot hoppar över onboarding när pathname startsWith '/demo'); Kaisas AI-lägen (översättning/fill) är login-gated i demo. Så allt loopen SKA testa ligger oåtkomligt.
FÖRSLAG (Cowork, rekommenderat): Code lägger en demo-genväg `/demo/onboarding` som kör Fas 4a/4b mot sample-data utan konto. Fas 4b = ren UI (0 credits). Fas 4a behöver bara ett sample-bildset där några filnamn medvetet saknar SKU. Gör båda faserna permanent testbara OCH blir en publik demo av säljfunktionen. Alternativ (svagare): Calle håller en inloggad Chrome-profil vid liv åt Cowork (sessioner går ut → loopen dör tyst igen). KRÄVER Calle-beslut (scope + om AI-lägen ska demo-exponeras utan credit-risk).

---
id: cowork-editor-not-localized
status: doing
priority: P2
tags: [cowork-proposed, i18n, ux]
created: 2026-08-18
updated: 2026-08-18
progress: 2026-08-18 (commit 0ec09dc, live) — SKIVA 1 klar: editorns synliga ram lokaliserad. EditorAppBar (Granska/Exportera/Presentera/"Namnge din katalog"/Design/Data via t()) + CatalogSidebar (Innehåll/Produkter/Info/Design/Resurser + tab-tooltips). Nya nycklar editor* i translations.js. Verifierat i Chrome sv-läge. KVAR SKIVA 2: högerinspektorn (LAYOUT/LIFESTYLE IMAGE/COLOR SWATCHES/ACCESSORIES/GROUP BY/IMAGES/SPACING/TABLE COLORS + SELECTION-rubriker + hjälptext) — bor spritt i selectionBodies/elementBodies/pageBodies via SectionLabel-komponenter, djupare/högre risk. Även kvar: PreviewToolbar-verktygstips, ChromeSeg-labels (Align mm).
progress: 2026-08-18 (commit 69ae8a8, live) — SKIVA 2 klar: inspektor-vyn Cowork fotograferade (PRODUCT PAGES) helt svensk. LayoutPanel + DocumentStylePanel StyleGroup-rubriker (Miljöbild/Färgprickar/Tillbehör/Gruppera efter/Bilder/Avstånd/Tabellfärger) + kontroll-labels + options + hints; EditorInspector Stil/Data-tabs + "Inget markerat"; pageBodies hjälptext. ~85 insp*-nycklar. Verifierat i Chrome. KVAR SKIVA 3 (lägre synlighet, EJ i Cowork-vyn): dynamisk SELECTION-header (roleLabel), element-selektion (page header/footer/divider, elementBodies, selectionBodies ~60 labels), format-options + <strong>-hints.
---
## [P2] Katalogeditorn är helt oöversatt i svenskt UI-läge
VERIFIERAT I KOD (Code 2026-08-18): editorns strängar är HÅRDKODADE engelska, aldrig via t() — CatalogSidebar.jsx (label:'Content'/'Design'/'Assets', title="Info"), selectionBodies.jsx ('Product names'/'Prices'/'Descriptions'/'Section titles'), elementBodies.jsx, inspector-rubriker (LAYOUT/LIFESTYLE IMAGE/COLOR SWATCHES/GROUP BY/TABLE COLORS), PreviewToolbar-verktygstips. Skalet (nav, demo-banner, sidopanel-yttre) går via i18n och ÄR svenskt → halvöversatt app. Vanessa (icke-teknisk, premium-krav) + Håkan (vill ej lära sig verktyget) möter engelska facktermer i exakt den vy där jobbet görs. Ironiskt: en hel Fas ägnas åt att översätta KUNDENS katalogtext medan APPENS egen svenska saknas i editorn. Stort men värt: introducera t()-nycklar för editorns UI. Relaterat: [[cowork-kaisa-echoes-column-name]] (Kaisa ekar råa engelska kolumnnamn i svenska svar — löses gratis när kolumn-etiketter översätts). Se Cowork-runda-1 fynd 3+7.

---
id: cowork-page-thumb-two-clicks
status: todo
priority: P3
tags: [cowork-proposed, ux, bugfix]
created: 2026-08-18
updated: 2026-08-18
---
## [P3] Sidminiatyrer i editorn kräver två klick för att navigera
Reproducerat 3x (Cowork): i katalogeditorn "SIDOR"-spalten gör första klicket på en miniatyr inget synligt (canvas rör sig ~10px, sidräknaren står kvar); andra klicket på samma miniatyr hoppar till sidan. Ser ut som att första klicket konsumeras av fokus/selektion och bara efterföljande klick triggar scroll-to-page. Ett klick ska navigera. Se Cowork-runda-1 fynd 4.

---
id: cowork-html-lang-static
status: todo
priority: P3
tags: [cowork-proposed, a11y, seo, i18n]
created: 2026-08-18
updated: 2026-08-18
---
## [P3] `<html lang>` är statiskt "en" även i svenskt UI-läge
index.html har hårdkodat `<html lang="en">` och document.documentElement.lang sätts aldrig dynamiskt (grep: 0 träffar). I svenskt läge (produlog-lang='sv') uttalar skärmläsare svensk text med engelsk fonetik + fel SEO-signal. TRIVIAL FIX: sätt document.documentElement.lang från produlog-lang i i18n-lagret (src/i18n/useI18n.js) vid init + språkbyte. Se Cowork-runda-1 fynd 6.

---
id: cowork-kaisa-echoes-column-name
status: todo
priority: P4
tags: [cowork-proposed, kaisa, i18n]
created: 2026-08-18
updated: 2026-08-18
---
## [P4] Kaisa ekar råa (engelska) kolumnnamn i svenska svar
"gruppera per kategori" → "Katalogen är redan grupperad per Category" — sakligt rätt (vägrar göra om gjort jobb, bra), men ekar kolumnnamnet "Category" rått i en svensk mening. Låg prio; löses till stor del gratis om editor/kolumn-etiketter översätts ([[cowork-editor-not-localized]]). Se Cowork-runda-1 fynd 7.

---
id: public-scripted-kaisa-hero
status: todo
priority: P2
tags: [growth, kaisa, landing, idea, additive]
created: 2026-08-19
---
## Publik "Kaisa bygger en katalog"-hero (scriptad, 0 tokens) — Renaida-modellen
Adaptera Renofines publika chatbot-modell (Renaida) till Kaisa på landningssidan. KÄRNPRINCIP: den publika dörren anropar INGEN AI — förförfattade flöden, ren frontend, 0 backend, 0 tokens, inget att missbruka (ingen prompt-injection/skenande faktura), alltid on-brand, sekundsnabbt. Wow:et är inte chatten utan att Kaisa BYGGER en synlig artefakt på ~5 sek. Riktig LLM (inkl. brand-ingest, [[feat/brand-ingest]]) stannar BAKOM login där vi mäter/begränsar.

FUNNEL: publik scriptad wow → registrering → den RIKTIGA brand-ingesten (redan byggd) levererar på riktigt inne i appen. Den scriptade "matcha din shops stil"-hero:n är teaser; den inloggade ingesten är payoff.

HERO-ÖGONBLICK (välj 3–4, var och en = kort flöde → artefakt-kort → EN CTA):
1. Vibe → omslag: chip/fritext "warm, editorial, linen" → Kaisa monterar ett mini-omslagskort.
2. Stökigt kalkylark → snyggt produktkort: rå CSV-rad animeras till ett stylat kort (before/after).
3. "Släpp din look" (nickar till brand-ingest): klistra in shop-URL → Kaisa "läser" (typing) → visar katalog omstylad i det varumärkets färg/typsnitt. Förbakad med 2–3 exempel-brands så den känns live. CTA: "Gör det med ditt riktiga varumärke → skapa konto".
4. En katalog, alla språk / linesheet: kort flippar till wholesale-linesheet eller annat språk.

MEKANIK (speglar Renaida): flöden → beats på timers + "skriver…"-indikator; förslagschips startar flöde; fritext → nyckelordsmatchning (flerspråkig, återanvänd i18n) → närmaste flöde; varm fallback → knuff till konto, aldrig återvändsgränd; lokaliserat; designtokens + accentfärg ENBART på CTA:n så den känns inbyggd. Allt frontend, inga tokens.

ÖPPNA FRÅGOR (kräver Calles ok — publik copy/brand): vilka 3–4 hero-flöden? Godkänn Kaisa-rösten/copyn per flöde. Rate-limit behövs EJ (0 AI). Bygg-plats: landningssidan (LandingPage.jsx).
KÄLLA: Renaida-förklaringen (Calle delade 2026-08-19). "KajsAI"-ordleken värd att behålla.

---
id: template-factory-pipeline
status: todo
priority: P2
tags: [design, evals, templates, quality, idea]
created: 2026-08-23
---
## Template-fabriken: höj takten på nya mallar UTAN att tappa AD-kvaliteten (4 grindar)
MÅL (Calles fråga 2026-08-23): kunna producera nya katalogmallar snabbare, som ändå känns designade av en riktigt duktig Art Director / grafisk formgivare — inte genererade. Smaken är vallgraven, så pipelinen ska sålla bort skräp automatiskt och lämna KURATIONEN till Calle.

GRIND 1 — objektkontraktet (✅ KLAR 2026-08-23, 81fd9a2): design-lintens regel 6 fäller varje mall där text/dekor saknar precis identitet. Nya mallar ärver selekterbarheten gratis (mallar är ren data i catalogTemplates.js som renderas genom rollmaskineriet); grinden fångar den som smyger in en ny anonym dekoration i en RENDERARE. Fixture-matrisen täcker nu alla 7 mallar × 4 renderare.

GRIND 2 — DNA-först, referens-först (✅ KLAR 2026-08-23): varje ny mall börjar som ett DNA-kort (palett, typsnittspar, N-up, bildbehandling, cover-accent, sidrytm, signaturdrag) HÄRLETT ur en verklig AD-referens — de 19 referensbilderna / 7 arketyperna är råvaran ([[catalog_design_reference]]). Det är det som ger "byggd av en topptalang"-känslan: komposition från verkliga förebilder, aldrig interpolerade defaults. REGLER: (a) minst 3 DNA-axlar måste skilja från ALLA befintliga mallar (annars är det en variant, inte en mall); (b) varje mall måste ha ETT signaturdrag (en dividerform, en bildton, en numrerad kicker, en asymmetrisk marginal); (c) DNA-kortet skrivs innan en rad kod. LEVERERAT: `evals/template-dna/` (schema.mjs + run.mjs + dna.json + README + candidates/). 55 style-fält → 11 kategoriska axlar. `npm run template:dna` ger baseline, distinkthetsmatris och VITA FLÄCKAR; `npm run template:gate <fil.json>` grindar en kandidat (exit 1 vid underkänt). Tre krav: (1) axel-avstånd ≥3 mot varenda befintlig, (2) minst ett eget uttryck — unikt strukturellt drag ELLER unikt axelvärde, (3) renderbart. Signaturen är HÄRLEDD, inte handskriven: en handskriven trait-lista fällde en giltig kandidat vars uttryck listan inte förutsåg, så unika axelvärden räknas som signatur. Renderbarhetskontrollen fångar att renderarna faller TYST tillbaka på default för okända värden — ett DNA-kort får inte lova något motorn inte kan bygga. Verifierat: alla 7 befintliga passerar, en syntetisk omfärgnings-klon fälls (1 axels avstånd), kandidaten swiss-index passerar (9 axlar).

GRIND 3 — eval-gaten (FINNS REDAN, koppla på): kandidaten renderas mot alla 3 demo-seeds → design-lint (kontrast/spill/orphan/aspect/selekterbarhet) → VLM-domaren mot golv/tak-ankarna + turnering mot de 7 befintliga. Bara kandidater som slår GOLVET går vidare till Calle. KÄND BEGRÄNSNING ([[project_catalog_quality_evals]]): capture är inte deterministisk → domaren filtrerar grovstrul, INTE finsmak. Den ska aldrig få sista ordet.

GRIND 4 — Calle kurerar: batch-generera 5–10 DNA-kandidater per arketyp, låt grind 1–3 auto-sålla, presentera överlevarna i ett galleri (template-DNA-galleriet finns redan) för godkännande/avslag. Takten kommer från batchen + auto-sållningen; smaken delegeras aldrig.

NÄSTA KONKRETA SKIVA: grind 2:s DNA-schema + extrahera de 7 befintligas DNA. Släkt med [[project_agentic_legible_architecture]] (samma läsbara vokabulär).

---
id: table-row-images-unselectable
status: todo
priority: P3
tags: [inspector, selectability, table, additive]
created: 2026-08-23
---
## Produktbilder i TABELL-rader har ingen egen identitet (känd lucka ur selekterbarhets-auditen)
Vid audit 2026-08-23 (alla 7 mallar, alla 4 renderare) var kontraktet uppfyllt överallt UTOM: i tabell-layout (tokyo-precision, rayon-pro) saknar den enskilda radens produktbild eget `data-element-id`/`data-role` — närmaste identitet är tabellytan (`page`). Följd: användaren kan inte klicka EN radbild för att byta bild eller justera just den (går bara via ytpanelen som gäller alla). Kort-layouterna har detta sedan tidigare (`row-<id>::image`, ROLE.image).

FIX-SKISS (additiv, samma mönster som överrad/avdelare 2026-08-23): stämpla `imageElementId(row.id)` + `ROLE.image` på radbilden i PreviewTable.jsx → ImageBody-inspektorn (byt bild, färg/filter, "alla bilder / bara denna") blir tillgänglig gratis eftersom rollen redan finns. Verifiera med `node evals/design-lint/run.mjs --only maja-tokyo-precision` (bilder rapporteras i `unidentified` men fäller inte — efter fixen ska listan vara tom där).
MEDVETET UNDANTAG som INTE ska ändras: omslagets hjältebild pekar på `cover` by design (klick väljer hela kompositionen, inkl. bildbyte).

---
id: pagenumber-contrast-fas-c
status: done
priority: P3
tags: [design, evals, polish, templates]
created: 2026-08-23
---
## Fas C-polering: sidnumrens kontrast är under WCAG i 5 av 7 mallar
Design-lintens ratchet accepterar idag `pageNumber` som "recessiv furniture" i warm-sand, aesop-clean, nordic-minimal, editorial-red och (nytt 2026-08-23) tokyo-precision + rayon-pro — men siffrorna är låga: 2.54 i tabellmallarna, ~2.0 i warm-sand. Det är listat som MEDVETET dämpat, inte bortsopat, men bör avgöras: antingen (a) höj `pageNumberColor`/opaciteten globalt tills alla mallar klarar 4.5 (sidnummer är liten text), eller (b) bekräfta att sidnummer är ren furniture och sänk kravet för just den rollen med skriven rationale i golden.json.
✅ LÖST 2026-08-25 med alternativ (a), men INTE som kortet trodde. Det var aldrig "en nyckel i mall-datan": INGEN mall satte `pageNumberColor` — alla åtta föll igenom till ett hårdkodat `#9ca3af` i DocumentPreview. Alltså EN fallback att rätta, inte åtta.

FIXEN HÄRLEDER i stället för att hårdkoda: `furnitureColor(papper)` i utils/contrast.js ger den LJUSASTE (mest återhållsamma) ton som ändå klarar 4.5, i papperets egen färgfamilj. Furniture-intentionen behålls, läsbarheten vinner — och det fungerar på en användares egen brand-färg lika bra som på de åtta mallarna. 🔑 Andra ledet är inte kosmetik: `quietReadable` ensam hade GJORT Luxury Noir SÄMRE (7.6 → 4.8) eftersom den siktar på precis 4.5; `furnitureColor` behåller därför den föredragna tonen när den redan räcker. En fix som försämrar en mall som redan var bra är ingen fix. Dessutom ett steg FÖRBI tröskeln, inte precis på den — Aesop landade annars på exakt 4.50 och en avrundning i grinden kunde fälla den på 4.49.

MÄTT (datasidor, alla 8 mallar): före 1.64–2.54 med sju under 4.5 — efter **4.79–7.6, noll under**. Luxury Noir oförändrad. `pageNumber` BORTTAGEN ur allow-listan för aesop-clean, luxury-noir, editorial-red och swiss-index — fyra fixtures ratchetar nu hårdare än före. De fyra som behåller posten gör det ENBART för omslagets skull (warm-sand, nordic-minimal, tokyo-precision, rayon-pro).

🔑 GRINDEN FÄLLDE TVÅ AV MINA FÖRSÖK, båda för att jag GISSADE var siffran ligger: först antog jag att bakgrunden alltid är papperet (omslagets siffra ligger på hjältebilden → 3.33), sedan att omslagsbilden är `page.backgroundImage` (den kommer från omslagsMOTORN, så villkoret slog aldrig till). Rätt villkor är sidTYPEN. Specialsidor behåller därför den ljusa neutralen — se `pagenumber-cover-and-per-page-allow` för resten.

URSPRUNGLIG REKOMMENDATION: (a) — ett sidnummer man inte kan läsa i en PDF-utskrift är ett äkta kvalitetsfel för en betalande katalogkund.
Verifiera: `node evals/design-lint/run.mjs --verbose`, töm sedan `pageNumber` ur allow-listorna.

---
id: fontsinuse-role-families
status: done
priority: P2
tags: [bug, fonts, catalog, latent]
created: 2026-08-23
---
## Latent: roll-typsnitt (namn/pris/beskrivning) laddas aldrig om de skiljer sig från brödtext/rubrik
Hittat av template-DNA-grindens renderbarhetskontroll 2026-08-23. `CatalogPage.jsx:79` bygger `fontsInUse` av ENDAST `documentStyles.fontFamily` + `documentStyles.headerFontFamily` (plus specialsidornas fria element). `nameFontFamily`, `priceFontFamily` och `descFontFamily` samlas INTE — så en roll-familj som skiljer sig från båda begärs aldrig från Google Fonts och renderas med systemfallback.

INGEN SYNLIG BUGG I DAG: alla 7 mallar sätter roll-familjerna till samma två värden som body/heading, så de täcks av en slump. Men luckan är öppen för (a) nya mallar som vill ge priset en egen familj, (b) användarens egna val i Inspektorn (TextBody kan sätta `priceFontFamily` fritt via FontPicker), (c) brand-ingest/VLM som föreslår en tredje familj. I alla tre fallen väljer användaren en font som tyst inte laddas.

✅ LÖST 2026-08-25. `fontsInUse` HÄRLEDER nu familjerna ur nycklarnas form (`/[Ff]ontFamily$/` över hela documentStyles) i stället för att räkna upp två — en ny roll-familj täcks automatiskt i stället för att tyst falla utanför, vilket är exakt så luckan uppstod. Dep-arrayen är `documentStyles` (ofarligt sedan useGoogleFonts kedjar på URL-strängen, se [[google-fonts-unloaded-after-first-render]]). VERIFIERAT MED MÄTNING, inte fonts.check(): satte `priceFontFamily: 'Abril Fatface'` (en TREDJE familj) via appens egen store-instans på /__preview/catalog → css2-URL:en innehöll `Abril+Fatface`, prisets computed font-family blev "Abril Fatface", och textbredden 281 skilde sig från både serif 261 och sans 289. Permanent vakt: `tests/e2e/fonts-load.spec.js`. 🔑 Testet måste POLLA bredden — css2-SVARET kommer före fontfilen, så en enda mätning direkt efter nätverksanropet fångar fortfarande fallbacken.

URSPRUNGLIG FIX-SKISS: lägg till de tre roll-nycklarna i `fontsInUse`-memon + dess dep-array. Överväg samtidigt att ta med `pageTitleFontFamily`/`pageEyebrowFontFamily`-familjen om de kan avvika. Verifiera med nätverksloggen (css2-URL:en ska innehålla familjen) — `document.fonts.check()` DUGER INTE, den returnerar true även när fallback används.
Grinden fångar detta för nya mallar redan i dag (fäller kandidaten), så kortet gäller själva app-luckan.

---
id: template-fonts-outside-fontlist
status: done
priority: P3
tags: [fonts, templates, ux]
created: 2026-08-23
---
## Tre mallar använder typsnitt som inte går att välja i FontPicker
Hittat av template-DNA-grinden 2026-08-23. `Tokyo Precision` (IBM Plex Serif) och `Luxury Noir` (Cormorant, Jost) sätter familjer som INTE finns i `FONT_LIST` (src/hooks/useGoogleFonts.js). Konsekvens: fonten laddas visserligen — `buildGoogleFontsUrl` bygger css2-URL:en av vilken familj som helst, verifierat i nätverksloggen — men den syns inte i FontPicker och täcks inte av `preloadAllFonts`. Användaren som ändrar rubriktypsnittet i Luxury Noir kan alltså **inte byta tillbaka till mallens eget typsnitt**, och ser det aldrig i dropdownens förhandsvisning.

✅ LÖST 2026-08-25 med alternativ (a): 'Cormorant', 'IBM Plex Serif' (serif) och 'Jost' (sans) tillagda i FONT_LIST. Shippad design orörd. Mätt före: tokyo-precision saknade IBM Plex Serif, luxury-noir saknade Jost + Cormorant. Mätt efter: NOLL mallar har ett typsnitt utanför listan. Permanent vakt i `tests/e2e/fonts-load.spec.js` — den går igenom ALLA mallar, så en framtida mall med ett okänt typsnitt fälls. (Cormorant Garamond fanns redan och är en ANNAN familj än Cormorant.)

URSPRUNGLIGT VAL: (a) lägg till 'Cormorant', 'Jost', 'IBM Plex Serif' i FONT_LIST (enklast, 3 rader, gör mallarnas egna typsnitt valbara), eller (b) byt mallarna till närmaste familj som redan finns ('Cormorant Garamond' finns; 'Jost'→'Poppins'/'Outfit'; 'IBM Plex Serif'→'Source Serif 4') — men det ÄNDRAR shippad design och kräver eval-omkörning. REKOMMENDATION: (a).
Grinden varnar (fäller inte) på detta i dag: `npm run template:dna -- --check luxury-noir`.

---
id: canvas-smart-guides
status: done
priority: P2
tags: [editor, free-objects, ux, idea]
created: 2026-08-23
---
## Smart guides: snappa och rikta fria objekt mot varandra MEDAN man drar
Calle 2026-08-23: "addera objekt som kan flyttas runt fritt och alignas med andra objekt på sidan".

FINNS REDAN (viktigt att veta innan något byggs): fria objekt går att lägga till på tre sätt — `+ ADD` i toolbaren (text / form / linje / bild), HÖGERKLICK på canvas (lägger objektet vid muspekaren, plus kontaktblock och varumärkeslogga), och drag-släpp av bild. De är dragbara, selekterbara som egna roller (freeText/freeShape/freeImage) och `ArrangePanel` ger Figma-lik align + distribute + jämn spacing så fort 2+ är markerade.

LUCKAN: all riktning sker EFTER markering, via panelen. Det finns ingen live-återkoppling under själva draget — inga snapp-linjer mot andra objekts kanter/centrum, ingen snapp mot sidmarginal eller mot produktrutnätets kolumner. Det är skillnaden mellan "går att rikta" och "känns som Figma/Keynote".

🔑 **RECON 2026-08-23 — logiken FINNS REDAN, den är bara inte kopplad till den lägeslösa vägen.** Det här är alltså inte ett bygge från noll utan en ihopkoppling. Appen har TVÅ system för fria objekt:
1. **Läges-baserat (äldre)**: `editingPageId` → `CanvasElement` + `usePageEditor.js`. Har FULL snapp-logik: `computeGuides(elId, rect, allElements, pageW, pageH)` på rad 10 (SNAP_THRESHOLD=5) som snappar mot sidcentrum, andra objekts centrum, och deras kanter (x / x+width / y / y+height) — och returnerar `{snapped, guides:[{axis:'v'|'h', pos}]}`. Guiderna RENDERAS redan som streckade linjer i `DocumentPreview.jsx:877` (`#f43f5e`, zIndex 50), men bara inuti editingPage-grenen.
2. **Lägeslöst (det Calle använder)**: `PageElementsOverlay.jsx` → `FreeElementView` + `hooks/useFreeElementDrag.js`. INGEN snapp alls.

UPPGIFTEN: kalla `computeGuides` från `useFreeElementDrag.onMove` (den räknar redan `x`/`y` i layout-px på rad 55–56 och skriver `el.style.left/top` live), och rendera guide-linjerna från `PageElementsOverlay` (som redan får `pageId` + `zoom`). Elementen i store har `x, y, width, height` (se `arrangeFreeObjects.js`), så ingen DOM-mätning behövs — och `align()` där visar samma kant-vokabulär (left/centerH/right/top/centerV/bottom) om fler linjetyper ska stödjas.

⚠️ FÄLLOR: (a) `SNAP_THRESHOLD=5` är i LAYOUT-px i den gamla koden — i det lägeslösa fallet måste tröskeln vara `5 / zoom` så snappet känns lika starkt vid alla zoom-nivåer (draget arbetar redan i layout-px via `sdx / z`). (b) Snappet får inte döda dead-zonen på rad 47 (4px innan drag räknas). (c) `snapshot()` tas redan vid dragets start — snappet ska inte lägga till fler undo-steg. (d) Sidmått: `usePageEditor` matas med `pageWidthPx/pageHeightPx` från `CatalogPage.jsx:606` — återanvänd samma källa, hårdkoda inte A4.

✅ LEVERERAT 2026-08-24 (182c579). `computeGuides` flyttad ordagrant till `src/lib/snapGuides.js` med tröskeln som parameter; `usePageEditor` importerar den utan att skicka tröskel → beteendet där är bevisat oförändrat (diff av den extraherade kroppen mot originalet: identisk). `useFreeElementDrag` kallar den från `onMove` med `SNAP_THRESHOLD / zoom`, fryser snapp-målen vid greppet och hoppar över dolda objekt. `PageElementsOverlay` ritar två förmonterade streckade linjer som draget skriver direkt till — ett setState per pointermove hade ritat om varje objekt på sidan för att flytta EN linje. AVVIKELSE från punkt (d): sidmåtten mäts på overlay-noden (`offsetWidth`, inte gBCR — zoom-transformen sitter på en förälder) i stället för att trädas ned genom SpecialPagePreview; det är samma tal, mätt där koordinatsystemet faktiskt bor. Verifierat live: 7 px glapp snappar vid 50% men inte vid 100%.

---
id: inspector-freetext-values
status: todo
priority: P3
tags: [editor, inspector, ux, idea]
created: 2026-08-23
---
## Skriv värden som fritext i Inspectorn i stället för att dra reglage
Calle 2026-08-23: "kanske borde man kunna skriva fritext i inspectorn ... 'produkter per sida'".

I dag är flera centrala värden bara reglage (PER RAD, täthet, avstånd). Ett reglage är bra för att känna sig fram men uselt när man VET vad man vill ha ("3 per rad", "12 produkter per sida"). Sifferfälten som finns fick select-all-vid-fokus 2026-08-21, så mönstret finns redan att kopiera.

FIX-SKISS: para varje reglage med ett litet sifferfält (samma rad, höger) — samma komponent återanvänd, så det gäller överallt på en gång. Överväg "produkter per sida" som ett HÄRLETT fält: användaren skriver ett tal, appen löser ut kolumner × rader mot sidhöjden. Det är ett riktigt användarspråk ("hur många produkter får plats") medan cardsPerRow är verktygets språk.

---
id: kaisa-layout-vocabulary
status: done
priority: P2
tags: [kaisa, agent, layout]
created: 2026-08-23
---
## Kaisa förstår layout-kommandon ("3 per rad", "fler produkter per sida")
Calle 2026-08-23: vill kunna säga "produkter per sida" till Kaisa.

MOTORN FINNS REDAN: `applyProposals` har `set_document_style`, som skriver vilken documentStyles-nyckel som helst via de publika store-actions — inklusive `cardsPerRow`, `rowGap`, `columnGap`, `cardDensity`. Ingen ny datamodell behövs. Luckan är alltså inte förmåga utan VOKABULÄR: routern/prompten exponerar inte layout-begreppen, så en fråga om produkter per sida landar troligen i fallback.

🔑 **RECON 2026-08-23 — exakt var koden ska in.** `src/agent/commandRules.js` (698 rader) är den deterministiska routern (0 credits, skyddsräcke 2). Skriv en ny `ruleLayout(t, ctx, lang)` och registrera den i `rules`-arrayen på rad 669 — lägg den FÖRE `ruleSizes`, eftersom "större kort" annars kan fångas av storleksregeln.

MALL ATT KOPIERA: `ruleSizes` (rad 285) är nästan identisk i form — den läser `ctx.documentStyles`, räknar fram ett nytt värde och returnerar `[proposal({ type: 'set_document_style', patch: { ... } }, L[lang].summary(från, till), confidence)]`. `set_document_style` finns redan i `applyProposals.js:65` och skriver via publika store-actions, så INGEN ny action-typ, ingen ny datamodell.

NYCKLAR ATT MAPPA: `cardsPerRow` ("3 per rad", "två i bredd"), `rowGap`/`columnGap`/`sectionSpacing` ("tätare", "luftigare"), `cardDensity` ("minimal"), `layout` ("visa som tabell/kort" — men se till att gå via `applyLayoutChoice` från `lib/layoutNormalize.js`, samma väg som LayoutModeToggle, annars glider lägena isär).

"PRODUKTER PER SIDA" är det svåra och det mest värdefulla: det är användarens språk medan `cardsPerRow` är verktygets. Kräver en härledning tal → kolumner × rader mot sidhöjden — samma räkning som kortet [[inspector-freetext-values]] behöver, så bygg den EN gång i en delad helper och låt både Inspectorn och Kaisa kalla den.

Obs: routern är ren (inga store-imports) och tar `ctx` — håll den regeln. Artighetsprefix skalas redan bort av `stripPoliteness`, så "kan du lägga 3 per rad?" routas som imperativ automatiskt. Kvitto + Ångra rider på befintlig proposal-mekanik.

✅ LEVERERAT 2026-08-24 (0645e83). `ruleLayout` i `commandRules.js`, registrerad före `ruleSizes`: per rad, produkter per sida, tabell/kort-läge, tätare/luftigare, minimal korttäthet. Lägesbytet går via `applyLayoutChoice`.

🔑 **"Produkter per sida" MÄTER, den gissar inte** — `src/lib/productsPerPage.js`. Första versionen räknade korthöjden ur documentStyles (bildratio + typsnitt + paddingar). Den stämde exakt på mallen den kalibrerades mot (Warm Sand, 1–6 kolumner) och slog **2× fel** på nästa: Editorial Bold kör grid-renderaren, som lägger överrad + avdelare under bilden och struntar i `heroFullBleed`. Kortets innehåll är alltså mall-beroende på ett sätt en formel inte kan följa utan att duplicera fyra renderare. Nu mäts den renderade katalogen (`measurePageGeometry`): **kort minus bild ÄR textblocket**, oavsett vad mallen lagt där, och bara bilden skalas med spaltbredden. Förutsagd korthöjd 384 px mot uppmätta 384; rader per sida stämmer för 1–6 kolumner i båda mallarna. Utan renderad produktsida (tabellvyn) svarar den inte alls → hjälpläget. LÄXA att bära vidare: när ett tal beror på hur en MALL renderar, mät utfallet — härled det inte ur inställningarna.

TVÅ BUGGAR HITTADE UNDER BYGGET, båda nu regressionsfall i `evals/conductor` (körs i CI): (1) "gör layouten tätare" gav OCKSÅ ett helt mallbyte till Tokyo Precision — precisa layout-svar stänger nu de generella reglerna via en `exclusive`-flagga i routerns loop; (2) ordet "kort" i vilken mening som helst kapade lägesbytet, så "gör korten minimala" blev ett layout-byte — grenen kräver nu konstruktionen "som/till <läge>". Dessutom: är katalogen redan i efterfrågat läge SVARAR Kaisa det i stället för att tiga (tystnaden lät vibe-regeln svara något annat).

KVAR: Inspectorns fritextfält (`inspector-freetext-values`) kan nu kalla samma `solveItemsPerRow` — helpern är byggd för att delas.

---
id: design-lint-ignores-element-opacity
status: todo
priority: P2
tags: [evals, design-lint, accessibility]
created: 2026-08-25
---
## design-lint väger inte in element-opacity → underrapporterar kontrastbrott
Upptäckt 2026-08-25 när aesop-clean-priset fälldes. Linten rapporterade **4.45:1** för `rgb(90,90,90)` mot `rgb(212,207,199)`. Men elementet renderas med `opacity: 0.75` (PreviewGrid sätter det på både pris- och meta-cellerna), så den FAKTISKT upplevda kontrasten är ca **2.88:1** — långt värre än vad grinden såg.

Linten läser alltså computed `color` och paint-stacken men folder inte in elementets egen `opacity`. Konsekvens: varje roll som renderas med opacity < 1 (pris och meta i grid-renderaren, beskrivningar via `descOpacity`, dämpade sidnummer) mäts snällare än verkligheten. Ratchet-listorna bygger på de siffrorna, så vi kan ha allow-poster som ser marginella ut men i praktiken är grova.

FÖRSLAG: multiplicera in effektiv alpha i `auditInPage` innan kontrastberäkningen — gå uppåt genom föräldrarna och ackumulera `opacity` (och alpha i `color: rgba(...)`), blenda mot den uppmätta bakgrunden, mät sedan. Kör sedan om baseline och triagera vad som faller ut: det blir sannolikt flera nya träffar, och de är ÄKTA. Släkt med [[pagenumber-contrast-fas-c]].

---
id: google-fonts-unloaded-after-first-render
status: done
priority: P1
tags: [bug, fonts, catalog, rendering]
created: 2026-08-25
done: 2026-08-25
---
## ✅ LÖST 2026-08-25 (P1) — katalogens typsnitt laddades av och kom aldrig tillbaka
Hittad av en olycka: Swiss Index renderades i SERIF trots `fontFamily: 'Archivo'`. Första hypotesen (headless når inte Google Fonts) föll när nätet var uppe igen och CSS-anropet svarade **200** — men typsnittet ritade fortfarande serif. Editorial Bold var lika drabbad, alltså inte mall-specifikt.

ROTORSAK i `src/hooks/useGoogleFonts.js`: effekten kedjades på `fontNames` (en ARRAY) och hade dessutom en `prevUrlRef`-genväg "url oförändrad → returnera". De två tillsammans blev en tyst dödare:
1. CatalogPage bygger om arrayen varje render vars `specialPages` ändrats (`useMemo`-dep) → ny identitet → effekten kör om.
2. **Cleanup tar bort `<link>`-taggen.**
3. Effektkroppen träffar `url === prevUrlRef.current` → **returnerar tidigt utan att lägga tillbaka den.**

Typsnittet hämtades alltså en gång och avlastades sedan för gott; hela katalogen föll tillbaka på webbläsarens default-serif.

MÄTT FÖRE (MutationObserver på `<head>`, swiss-index-fixturen): `ADD …family=Archivo…` följt av `REMOVE …`, **0** Archivo-FontFace-objekt, och texten pixelidentisk i bredd med `serif` (261 px mot sans 289).
MÄTT EFTER: link-taggen ligger kvar, **27** FontFace-objekt, bredd **287** ≠ serif. Editorial Bold renderar nu Inter som avsett.

FIX: kedja effekten på URL-STRÄNGEN i stället för arrayens identitet. Då blir "oförändrat" en no-op per definition och genvägen som orsakade buggen behövs inte alls — den togs bort.

🔑 LÄXA: `document.fonts.check()` ljuger (räknar fallback som träff). Det som avgjorde var att MÄTA textbredd mot `serif` och `sans-serif` och att observera DOM-mutationerna. Släkt med [[fontsinuse-role-families]] och [[template-fonts-outside-fontlist]] — de rör VILKA familjer som samlas in; det här rörde att den insamlade familjen aldrig blev kvar.

---
id: accent-as-text-unguarded
status: todo
priority: P2
tags: [design, accessibility, palettes, architecture]
created: 2026-08-25
---
## `mapPaletteToTemplate` skriver accentColor RÅTT — men accent är TEXT sedan 2026-08-23
Hittad när small-text-contrast-fixen kontrollerades längs onboardingvägen (2026-08-25).

`src/lib/paletteMapping.js:142` bär kommentaren *"Price is TEXT → guard readability; accentColor/border keep the raw hue"*. Den premissen var sann när den skrevs. Den slutade vara sann **2026-08-23**, när kickern fick en egen roll: `roleTypography.js:38` sätter `productEyebrow`-färgen till `ds.eyebrowColor || ds.accentColor || ds.headingColor`. Accenten renderas alltså som **8px text** — den minsta texten i hela katalogen — men går fortfarande oguardad genom palett-mappningen (`priceColor` guardas, `accentColor` inte, paletteMapping.js:143 vs 163).

KONSEKVENS: vilken användarpalett eller brand-färg som helst med en ljus/svag vivid ger en oläsbar kicker på VARJE mall som renderar productEyebrow. Editorial-red-fallet plåstrades genom att mörka palettens vivid, men det är en punktfix på ETT värde — nästa brand-färg en användare släpper in träffar samma hål.

Samma klass som ratchet-felet 08-23 och `productsPerPage`-formeln 08-24: **ett antagande som var sant en gång, upprepat utan omprövning efter att verkligheten ändrades.** Kommentaren i koden är beviset — den beskriver ett system som inte längre finns.

FÖRSLAG (kräver Calles smakbeslut, därför inte gjort direkt): guarda accenten för TEXT-användning utan att röra hue för borders/marks. Konkret: låt `productEyebrow` läsa en härledd `eyebrowColor = ensureReadable(accentColor, bg)` i stället för rå `accentColor`, så behåller `accentColor` sin råa hue där den är dekor (linjer, prickar, coverAccent) och blir läsbar bara där den är text. Alternativ B: guarda `accentColor` i patchen — enklare, men ändrar dekor-hue för alla användare, vilket är en riktig designändring.

---
id: small-text-contrast-editorial-red
status: done
priority: P2
tags: [design, evals, accessibility, templates]
created: 2026-08-24
done: 2026-08-25
---
## ✅ LÖST 2026-08-25 (Calles beslut: alternativ a — mörka färgerna)
Kickern `accentColor` **#e63b2e → #c22a1e** (3.69 → **5.09**) och priset `priceColor` **#8a7d6b → #6f6355** (3.55 → **5.16**), båda mot papper #f5f0eb. Storlekarna orörda → paginering och radräkning oförändrade. Uttrycket består: fortfarande röd kicker och dämpat gråbrunt pris, två steg djupare.

**FYND UNDER FIXEN — halvfixen som nästan slank igenom:** `src/lib/onboardingStyle.js:15` parar "editorial"-preseten (templateId `editorial-red`) MED paletten `editorial-red`, och `mapPaletteToTemplate` skriver `accentColor: vivid` **RÅTT** — bara `priceColor` går genom `ensureReadable` (paletteMapping.js:143,163). En ny användare som väljer Editorial i onboardingen hade alltså fått tillbaka #e63b2e ovanpå mallens fix. Därför mörkades palettens vivid i `src/data/palettes.js` också. Se nytt kort `accent-as-text-unguarded` för den generella luckan.

RATCHET STÄDAD: `nordbrenn-editorial-red` i golden.json tappade TRE allow-poster — `productEyebrow` + `productPrice` klarar nu 4.5, och `productCard` var **stale** (producerade inga brott alls; descColor renderas inte vid `cardDensity: 'minimal'`). Kvar: bara `pageNumber` (2.24) → [[pagenumber-contrast-fas-c]]. VERIFIERAT: `npm run eval:design-lint` 7 gröna / 0 röda med den strama listan.

---
## HISTORIK (problembeskrivningen som ledde till beslutet)
## Editorial Bold: den MINSTA texten på kortet har LÄGST kontrast (kicker 3.69, pris 3.55)
Upptäckt när CI-failet på 87355ac granskades i efterhand (2026-08-24). Mot papper #f5f0eb:
- kicker "01 · PENDANTS" — accentröd #e63b2e, **8px** → **3.69:1**
- pris — dämpad gråbrun #8a7d6b, **9px** → **3.55:1**
- produktnamn — #1a1a1a, 15px → 15.37:1 (utmärkt)

Det är baklänges: läsbarhet kräver MER kontrast ju mindre texten är, och här har den minsta texten minst. Båda ligger under WCAG AA (4.5 för normal text). I en tryckt katalog — som är hela produktens syfte — är 8px på 3.69:1 ansträngande, och en betalande katalogkund märker det.

VIKTIGT OM RATCHET-LISTAN: båda är i dag allow-listade i /Users/calpa/Developer/Produlog/evals/design-lint/golden.json. Motiveringen där innehöll ett FAKTAFEL som rättades 2026-08-24 — den påstod "priceColor=accent", men priset är gråbrunt, inte accentrött. Noteringen ärvdes från baseline 2026-08-10 och upprepades utan kontroll. Ratchet-poster måste stämma, annars döljer de exakt det de ska synliggöra.

BESLUT SOM BEHÖVS (Calle, smakfråga): (a) mörka accenten till ~#c22a1e och priset till ~#6f6355 så båda når 4.5 — behåller uttrycket, lyfter läsbarheten; (b) höj kickern/priset några px; eller (c) bekräfta medvetet att detta är varumärkesuttryck och skriv rationalen i golden.json. Släkt med [[pagenumber-contrast-fas-c]] men SKILT: sidnummer är furniture, det här är produktinformation kunden ska kunna läsa.

---
id: run-design-lint-before-push
status: todo
priority: P3
tags: [process, evals, ci]
created: 2026-08-24
---
## Processglapp: design-lint kördes inte lokalt innan push → CI blev röd på main
87355ac gjorde main röd i 7 minuter. Orsaken var inte en bugg i koden utan i arbetsordningen: commiten gav kickern en egen roll (productEyebrow), vilket gjorde dess kontrast SYNLIG för linten för första gången — och design-lint kördes aldrig lokalt innan push. Felet upptäcktes först i CI.

Klassen är generell och kommer återkomma: **varje gång ett objekt får en ny roll eller börjar renderas, kan design-lint se något den inte såg förut.** Det är precis meningen med grinden, men den ska smälla lokalt, inte på main.

FÖRSLAG: (a) enklast — lägg till en rad i /Users/calpa/Developer/Produlog/CLAUDE.md: rör du en Preview*-renderare, roleTypography, catalogOverrides eller catalogTemplates → kör `npm run eval:design-lint` INNAN push; eller (b) husky pre-push-hook som kör linten när just de sökvägarna är ändrade (~80 s, acceptabelt vid push men för långsamt för varje commit). REKOMMENDATION: (a) först — (b) riskerar att bli irriterande nog att man använder --no-verify.

---
id: scope-vocabulary-per-anchor
status: todo
priority: P2
tags: [editor, inspector, ux, architecture]
created: 2026-08-24
---
## Scope-vokabulär: visa BARA de scoper som är sanna för det markerade objektet
Calle 2026-08-24: "ifall dessa förflyttningar, storleksändringar etc ska gälla genomgående i katalogen (Alla sidor) eller just för detta objekt … kanske blir det This Page, Alla Product Pages eller sist All Pages."

Detta kort är PARAPLYET/beslutet. De tre korten under det (`page-scope-data-pages`, `master-free-objects`, `product-object-position-offset`) är byggstegen.

FINNS REDAN: `ScopeToggle` i /Users/calpa/Developer/Produlog/src/components/catalog/inspector/controls.jsx ger tvåställig "Alla \<roll\> (N)" vs "Bara detta / Bara dessa N". Den är ROLL-baserad, inte sid-baserad. `overrides`-kartan bär både stil OCH geometri (dx/dy, logoScale, rotation) — se `useCoverDrag`/`useCoverTransform` — så per-objekt-justeringar är redan icke-destruktiva och rider på Ångra + moln-synk.

🔑 **KÄRNBESLUTET: scope är inte EN axel utan flera, för att objekt är förankrade i olika saker.** En universell treställig växel (This Page / All Product Pages / All Pages) exponerar kombinationer som är meningslösa för hälften av objekten — och lockar in i pagineringsfällan nedan.

| Objektklass | Förankrat i | Ärliga scoper |
|---|---|---|
| productName/Price/Image/Eyebrow/Rule, tableColumnHeader | en RAD (`row-<rowId>::<slot>`) | Det här objektet · Alla av rollen ← FINNS |
| Sidbakgrund, marginal, master-header/footer, miljöbild-zon | en SIDTYP | Den här sidan · Alla produktsidor · Alla sidor ← `page-scope-data-pages` |
| Fria objekt (`page.elements`) | en SID-INSTANS | Den här sidan (finns idag — men BARA på special-sidor; datasidor har inga fria objekt alls) · Alla produktsidor ← `master-free-objects` |
| Omslag/TOC/Brand/Season | unika sidor | frågan uppstår inte |

⚠️ **PAGINERINGSFÄLLAN — läs innan något sid-scope byggs.** Produktsidorna är HÄRLEDDA: `allPages` i DocumentPreview.jsx:304-319 expanderar EN `pageOrder`-post (`__data_pages__`) till N sidor utifrån vad pagineringshookarna MÄTER. Lägg till en produkt, ändra per rad eller typsnittsstorlek — och kort nr 7 flyttar från sida 2 till sida 3. En justering nycklad på "sida 3" byter alltså tyst innehåll. Det är objektkontraktet baklänges: en ankarpunkt som ser stabil ut men inte är det. Därför får ett sid-scope ALDRIG bära produktinnehåll, bara sid-möbler där drift är uthärdlig.

UI-REGEL som följer: Inspectorn visar scope-knapparna för den klass det markerade objektet tillhör — aldrig en generell trestegsväxel. Etiketterna skrivs i objektets språk ("Alla priser (23)", "Alla produktsidor"), inte som en abstrakt nivåskala.

---
id: page-scope-data-pages
status: todo
priority: P2
tags: [editor, inspector, ux]
created: 2026-08-24
---
## "Den här sidan" för sid-möbler på produktsidor (bakgrund, marginal)

**+ MILJÖBILDEN (Calle 2026-08-25):** "Såg att man kan aktivera Lifestyle image i
inspektorn, och det blir automatiskt Alla sidor när en produktsida är markerad. En sådan
funktion måste kunna aktiveras på en unik produktsida — vad är sannolikheten att man
vill ha det på VARJE sida, i exakt samma position?" Läget: `lifestyleEnabled/Edge/Size`
är katalog-globala i documentStyles, och lifestyleBand.js säger uttryckligen att bandets
FOTAVTRYCK måste vara lika på alla datasidor (mätningsbaserad paginering) — bara BILDEN
varierar per sida i dag. Per-sida PÅ/AV kräver alltså att pagineringen tål sidor med
olika innehållsbredd, eller att bandet på "av"-sidor ersätts av tomrum med samma mått
(fulare, men billigt). Ta beslutet tillsammans med kortets övriga per-sida-möbler.
Steg 1 ur [[scope-vocabulary-per-anchor]]. Vanligaste riktiga önskan: "gör kapitelöppnaren mörk", "ge den här uppslaget mer luft".

LÄGET IDAG: special-sidor HAR per-sida-färger — `page.customBg` / `customTextColor`, satta via `setPageColors(pageId, colors)` (useCatalogPageStore.js:486) och lästa i DocumentPreview.jsx:602 (`entry.type === 'special' && entry.page?.customBg`). **Produktsidor har ingenting** — de faller på globala `documentStyles.catalogBgColor`, och det finns inte ens en post per datasida att hänga något på (`pageOrder` har EN `__data_pages__`-post).

VAL AV ANKARE — det här är kortets egentliga beslut:
- (a) **Sidindex** (`dataIndex`). Enklast, men driver med pagineringen: lägger man till produkter blir "sida 3" en annan sida. Matchar dock användarens mentala modell "det tredje arket".
- (b) **Kategori-start** — nyckla på "sidan där kategori X börjar". STABIL under paginering (kategorin flyttar med sitt innehåll) och matchar exakt den vanligaste avsikten, kapitelöppnaren. `categoryPageMap` (DocumentPreview.jsx:322) räknar redan ut detta för TOC:en — MEN ⚠️ FABLE-GRANSKNING 2026-08-24: den matchar kategorikolumner via NAMN-regex (`/category|kategori/i` på kolumnnamnet, rad 326-328), INTE via roll. En kategorikolumn döpt "Rum" med roll category-1 ger tom map (latent TOC-lucka i sig). Ankaret ska därför byggas på ROLL-taggade kolumner (samma källa som groupBy), inte på mapen som den ser ut i dag — eller så fixas mapen till roll-baserad först, vilket också lagar TOC:en.
- REKOMMENDATION: **(b) som primärt ankare, (a) som medveten fallback** för sidor utan kategoristart, tydligt märkt i UI:t som "sida 3 (flyttar om innehållet ändras)". Bygg aldrig (a) tyst.

LAGRING (Fable-granskning): lägg valen i `documentStyles` nycklade på kategori-VÄRDE (t.ex. `categoryPageBg: { "Bedroom": "#1a1a1a" }`) — då följer de med i stil-mallar via SaveAsTemplateModal och överlever paginering per definition. INTE en ny store-skiva.

OMFATTNING (håll den liten): bakgrundsfärg + textfärg först. Marginal senare — den ändrar pagineringen och därmed vilken sida som ÄR sida 3, alltså en återkopplingsslinga som måste tänkas igenom separat.

VAKTA: bare/PDF-vägen (`?bare=1`) måste rendera samma sid-färger, annars ser exporten annorlunda ut än editorn. Se regressionspunkterna i [[reference_pagination_engine]].

---
id: master-free-objects
status: todo
priority: P2
tags: [editor, free-objects, ux]
created: 2026-08-24
---
## Fria objekt som upprepas på ALLA produktsidor (vattenstämpel, säsongsbadge)
Steg 2 ur [[scope-vocabulary-per-anchor]] — och den enda genuint NYA förmågan i klustret.

LÄGET IDAG: fria objekt bor i `specialPages[pageId].elements` och renderas av `PageElementsOverlay`, som bara monteras från `SpecialPagePreview` — alltså BARA på special-sidor. Datasidor har ingen overlay alls. Det enda som upprepas på varje datasida idag är master-header/footer, och de är hårdkodade textrader i DocumentPreview.jsx (~rad 690-740), inte objekt.

UPPGIFTEN: en ny store-skiva `masterElements: []` (samma elementform som `page.elements`: type/x/y/width/height/…) + rendera `<PageElementsOverlay>` med den listan i datasidans gren av DocumentPreview. Overlayn är redan sid-agnostisk — den tar `pageId`, `elements`, `editable`, `zoom` — så RENDERINGEN är i princip gratis. Smart guides följer med automatiskt sedan 182c579.

⚠️ FABLE-GRANSKNING 2026-08-24 — REDIGERINGEN är INTE gratis: hela redigeringsvägen är hårdkodad mot `specialPages[pageId]` — `useFreeElementDrag.js:32`, `useElementTransform.js:17` OCH storens `addElement`/`updateElement`/`removeElement` (useCatalogPageStore.js:342-374) slår alla upp `pages[pageId]` i specialPages. Med en naiv separat skiva hittar draget aldrig elementet. REKOMMENDERAD LÖSNING: sentinel-pageId `__master__` som storens uppslag (en delad `resolvePage(pageId)`-helper) översätter till masterElements-skivan — då fungerar overlay, drag, transform, kopiera/klistra och Ångra OFÖRÄNDRADE. Alternativet (parametrisera alla fem ställena) sprider specialfall.

FRÅGOR ATT LÖSA FÖRE BYGGE:
1. **Redigeras var?** Ett master-objekt syns på N sidor. Redigerar man det på sida 2 ska ändringen slå på alla — det är hela poängen — men markeringen måste visa VILKEN instans man tog i. Förslag: elementets id är detsamma på alla sidor (`master::el_7`), selektionen är per objekt (inte per instans), och Inspectorn skriver "Alla produktsidor" i scope-raden.
2. **Undantag per sida?** Motstå i v1. "Dölj på den här sidan" är en `overrides`-post och kan komma senare — men bara om behovet visar sig, annars blir master-objekt lika rörigt som det de ersätter.
3. **PDF/bare** måste rendera dem (`editable=false` → overlayn är redan inert men positionerad, precis vad som behövs).
4. **Z-ordning** mot produktkorten: master-objekt ovanpå, som ett vattenmärke — men overlayn är `pointerEvents:none` på tomma ytor, så korten är fortsatt klickbara.

VÄRDE: det här är det som gör "spara om till egen mall" verkligt kraftfullt — en mall kan bära ett återkommande grafiskt element, inte bara stilnycklar.

---
id: product-object-position-offset
status: todo
priority: P3
tags: [editor, free-objects, design, taste]
created: 2026-08-24
---
## Flytta produktkortens delar på canvas — med "Alla" som förvalt scope
Steg 3 ur [[scope-vocabulary-per-anchor]]. **Bygg först när steg 1 och 2 visat att behovet finns.**

LÄGET IDAG: produktkortens objekt (namn, pris, bild, överrad, avdelare) går INTE att dra. Drag/resize/rotate finns bara på omslagsobjekt (`useCoverDrag` + `useCoverTransform`, roll-gatade i `CoverTransformFrame.SUPPORTED`) och på fria objekt (`useFreeElementDrag`). Produktkorten layoutas av mallen; Inspectorn ändrar storlek/typografi/färg, inte position.

MUSKELN FINNS: `coverTransform(o)` i /Users/calpa/Developer/Produlog/src/lib/coverObjects.js:18 gör redan `{dx, dy, rotation}` → `{transform: 'translate(...) rotate(...)'}`, och renderarna kör redan `applyStyle(bas, overrideStyle(overrides, eid))` på varje objekt. Ett positions-offset per produktobjekt är alltså: skriv dx/dy till `overrides[eid]` och sprid in `coverTransform(...)` i samma style-merge. INGEN ny datamodell, ingen ny skrivväg — samma icke-destruktiva karta som redan bär Ångra, persist och "återställ överskrivningar".

🔑 **SMAKRÄCKET — det här är kortets viktigaste rad.** Smak är vallgraven, och en mall är ett designat system. Fri positionering av pris och namn per kort är den snabbaste vägen till en katalog som ser hemmagjord ut. Därför: scope-växeln ska stå på **"Alla priser"** som förval när man drar ett produktobjekt, så att en flytt normalt betyder "jag designar om MALLEN", inte "jag pillar på ett kort". Per-kort-avvikelse ska kräva ett aktivt val till "Bara detta".

KONSEKVENS AV FÖRVALET: ett roll-globalt offset kan inte bo i `overrides` (som är per element-id) utan behöver nycklar i `documentStyles` — t.ex. `nameOffsetX/Y`, `priceOffsetX/Y`. Det är den egentliga nya ytan i kortet, och den ska in i `SaveAsTemplateModal`s `LAYOUT_KEYS` så en sparad mall bär flyttningarna.

VAKTA: design-lint (selekterbarhets-gaten) kör på renderad DOM — ett `transform` på ett objekt får inte göra det oselekterbart eller flytta det utanför sidan. Kör `npm run eval:design-lint` innan push.

---
id: full-template-override-semantics
status: todo
priority: P3
tags: [templates, ux, data]
created: 2026-08-24
---
## En full-mall ERSÄTTER dina per-objekt-justeringar — säg det i dialogen
Upptäckt vid recon 2026-08-24 för [[scope-vocabulary-per-anchor]]. Ingen bugg, men en tyst semantik som kommer bita.

`SaveAsTemplateModal` sparar i två smaker: `kind:'style'` (bara valda stilnycklar) och `kind:'full'` — en hel katalog-snapshot via `getCatalogSnapshot()` (useCatalogPageStore.js:571): documentStyles + specialPages + pageOrder + **overrides** + sidstorlek. Bra: dina dragna omslagsobjekt och fria objekt FÖLJER redan med i en full-mall.

TVÅ SAKER ANVÄNDAREN INTE KAN SE:
1. `loadCatalogState` (useCatalogPageStore.js:580) gör `patch.overrides = p.overrides || {}` — den **ersätter** hela override-kartan, slår inte ihop. Applicerar du en full-mall på en katalog du finjusterat försvinner dina justeringar (Ångra finns, men överraskningen är kvar).
2. Overrides är nycklade på rad-id (`row-col_1755…::name`). ⚠️ FABLE-GRANSKNING 2026-08-24 rättar första reconens slutsats här: tabellen är **WORKSPACE-scopad**, inte katalog-scopad — `persist` i useTableStore.js:46 skriver till `wsKey(BASE_KEYS.table)`, och bara catalog-pages-storen får `::cat-<id>`-suffixet. Alla kataloger inom ETT brand delar alltså SAMMA tabell och SAMMA rad-id:n. Konsekvens: applicerar man en full-mall från katalog A på katalog B i samma brand så MATCHAR rad-nycklarna och per-produkt-justeringarna följer med på riktigt (kan vara önskat — det är samma produkter — men det är osynligt för användaren). Först MELLAN brands/workspaces blir de död vikt.

SLUTSATS: en full-mall betyder "**bli den här katalogens design**", inte "lägg mina finjusteringar ovanpå". Det är rätt semantik för "spara min katalog som mall" och fel för "ta med finliret till nästa katalog".

FIX-SKISS: (a) en rad i spara-dialogen som säger vad full-läget gör vid apply; (b) en kryssruta "ta med per-objekt-justeringar" som vid av strippar `overrides` ur snapshotten (mindre mall, inget skräp); (c) strippa `row-*`-nycklar vars rad-id INTE finns i MÅLKATALOGENS tabell vid apply — det är den korrekta grinden. (Första formuleringen "annan katalog ⇒ kan aldrig matcha" var FEL: inom samma brand delas tabellen och nycklarna matchar — en stripp per katalog-identitet hade kastat riktiga justeringar.)

---
id: category-rename-breaks-lock
status: done
priority: P1
tags: [data, kaisa, bug]
created: 2026-08-24
---
## Omdöpt kategorikolumn bryter namnlåset → filter försvinner OCH metadata orphanas
Reproducerat live 2026-08-24: "byt namn på kolumnen Category Main till Rum" via Kaisa → rollen category-1 överlever, men Main-filtret FÖRSVINNER ur produktväljaren. Fable-granskningen visade att det är värre än filtret:

🔑 **Kodbasen har redan en doktrin: kategorikolumners namn är LÅSTA till kanoniska nivånamn.** `setHeaderRole` (useTableStore.js:531) döper om vid taggning och MIGRERAR samtidigt `categoryDescriptions`/`categoryImages` — de är nycklade på `${namn}::${värde}` (rad 563-570). Men `updateHeader` (rad 501) är en rå skrivning: inget lås, ingen migrering. Kaisas `rename_column` går via updateHeader. Konsekvens av en rename på en rolltaggad kolumn: (1) alla namn-regex-detekteringsställen tappar kolumnen — produktväljaren, gruppera-efter, kategorifiltreringen SLUTAR FILTRERA (CatalogPage:683 categoryColumns matar båda), TOC:ens sidkarta; (2) kategoribilder + beskrivningar ORPHANAS tyst (nycklarna pekar på gamla namnet).

FIX (Tier 1, liten — plugga läckan där den är): `ruleRenameColumn` svarar ärligt i stället för att applicera när målkolumnen bär kategori-/collection-roll ("namnet är låst till nivånamnet — ta bort rollen om du vill döpa fritt"), och tabell-UI:ts rename-väg får samma vakt. EN kontrollpunkt: updateHeader kan själv vägra/varna när kolumnen har låst roll, så alla vägar täcks.

Tier 2 = [[role-based-category-detection]]: gör namnen fria på riktigt. Tills dess är låset sanningen — upprätthåll det.

---
id: role-based-category-detection
status: done
priority: P2
tags: [architecture, data, refactor]
created: 2026-08-24
---
## Kategoridetektering på ROLL överallt — och metadata-nycklar utan namn
Uppföljaren som gör kolumnnamn fria ("Rum", "Serie", "Familj"). ⚠️ Fable-granskningen RÄTTAR första förslaget ("lagar tre ställen i ett svep"): det är INTE en svep, det är en migrering, och den är större än regex-ställena.

TRE LAGER: (1) Detekteringsställena — `/category|kategori/i` på 12 ställen; namn-ENBART på 4 (ConsolidatedFilters, CatalogPage:683, DocumentPreview:327 categoryPageMap, imageAnalyzer), resten har `h.type === 'category' ||`-vakt — men `addCategoryColumn`/`setHeaderRole` sätter ALDRIG type='category', så type-vakten skyddar bara legacy-data. 🔑 RÄTT MÖNSTER FINNS REDAN: `deriveCategories.js:25-42` gör roll-först → type-fallback → namn-fallback. Extrahera den prioritetsordningen till en delad helper (t.ex. `lib/categoryColumns.js`) och peka alla 12 ställen på den. (2) Metadata-nycklarna — `categoryDescriptions`/`categoryImages` är `${namn}::${värde}`; så länge de är namn-nycklade kräver varje rename migrering. Byt till `${roll}::${värde}` (cat/sub-prefixen i catEidType visar vägen) + engångsmigrering av lagrad data. (3) Släpp namnlåset i setHeaderRole + ta bort Tier 1-vakten ur [[category-rename-breaks-lock]].

✅ LAGER 1 LEVERERAT 2026-08-24 (850a4c1): `src/lib/categoryColumns.js` med roll→typ→namn, inkopplad i produktväljaren, CatalogPage.categoryColumns och DocumentPreview.categoryPageMap. Bieffekt som är en FIX: rolltaggade kolumner sorteras på nivå, så Nordbrenn-seeden slutar visa "Sub" över "Main".

✅ LAGER 2+3 LEVERERADE 2026-08-25 — KOLUMNNAMN ÄR FRIA. Nyckeln är nu `@${roll}::${värde}` för rolltaggade kolumner (`src/lib/categoryMetaKeys.js`), namn-nyckel behålls för rollösa legacy-kolumner. `@`-prefixet gör formerna omöjliga att förväxla.
  · MIGRERING körs på ALLA TRE vägarna in: hydrering i useTableStore (disk), `syncFromCloud` (molnet — den sätter state direkt och hade annars gått förbi, så en användare på ny enhet fått tomma kategoribilder) och `ShareViewer` (länkar publicerade före i dag). Idempotent och icke-destruktiv, så den kan köras varje gång.
  · LÅSET BORTTAGET på alla fyra ställen det satt: `updateHeader` (storens vakt), `commandRules` (Kaisa vägrade och svarade i stället), `TableHeader` (dubbelklick avstängt) OCH `TableHeader.displayName`, som VISADE det kanoniska nivånamnet oavsett vad kolumnen hette — den sista hade annars gjort omdöpningen osynlig. `setHeaderRole` slutar döpa om en kolumn som redan har ett namn (samma mönster accessory-rollen redan följde); kanoniskt nivånamn används bara som fyllnad för en namnlös kolumn.
  · NYCKLARNA FLYTTAS VID ROLLBYTE: tagga → namn-nyckel blir roll-nyckel, avtagga → tillbaka till namn, nivåbyte → följer med. Utan det hade av-/påtaggning orphanat allt som redan fanns.
  · EVAL VÄND: `kategorikolumn-namn-ar-last` → `kategorikolumn-gar-att-doopa-fritt`. Fallet vaktar nu motsatsen, så en återinförd lås-regression fälls.
  · 🔑 NORMALISERINGEN BOR I STOREN, och den måste wrappa BÅDE `set` OCH `api.setState`. Första versionen wrappade bara `set` (storens egna actions) — men demo-seeds, molnsynken och delningsläsaren anropar `useTableStore.setState`, som går via api.setState och gick förbi. Det såg korrekt ut och lämnade exakt den väg oskyddad som seedsen använder. Fällt av ett e2e-fall som matar storen en seeds form; shippat trasigt i 869408b, fixat i 8dd355e. LÄXA: en vakt i storen täcker bara de vägar man faktiskt wrappar — räkna dem.
  · SEED-VÄGEN BEVISAD: Nordbrenn-seeden (namn-nycklad: 'Category::Indoor') genom `setState(seed.table)` → 8/8 beskrivningar och 2/2 bilder matchar de härledda `@category-1::`-nycklarna.
  · VERIFIERAT: 17 migreringspåståenden + 12 store-påståenden gröna (omdöpning → rollen kvar, kolumnen detekteras, beskrivning OCH bild matchar fortfarande, radantal stämmer; av/på-taggning bevarar metadata och användarens namn). Permanent regressionsvakt tillagd: `tests/e2e/category-meta-keys.spec.js` (två fall: omdöpning + seed-formen). Conductor 30/30, design-lint 8/8, e2e 6/6, bygg + lint rena.

ORDNING: (1) är säker att göra först (roll-först ändrar inget för kanoniskt namngivna kolumner — regexen matchar ju redan). (2)+(3) hänger ihop och tas tillsammans.

---
id: kaisa-lowercase-payloads
status: done
priority: P2
tags: [kaisa, bug, data]
created: 2026-08-24
---
## Kaisa skriver gemener in i datat — en KLASS, inte en enskild bugg
Reproducerat: "byt namn ... till Rum" → kolumnen döps till "rum". Fable-granskningen visade att det inte är isolerat: routern normaliserar HELA texten till lowercase (`norm(stripped)` i routeCommand) och alla payload-extraherande regler klipper sina värden ur den strängen. Drabbade: `ruleRenameColumn` (nya namnet), `ruleAddProduct` (produktnamnet — "lägg till Ekstol" blir "ekstol"), `ruleUpdateProduct` (textvärden — "sätt färgen till Sand" blir "sand"; siffror opåverkade).

FIX EN GÅNG FÖR KLASSEN: mönstren ska MATCHA mot lowercase (som nu) men EXTRAHERA ur den skiftlägesbevarade `stripped`-strängen. Enklaste vägen: kör payload-reglernas regexar mot `stripped` med /i-flagga (matchning skiftlägesokänslig, fångstgruppen bevarar användarens skiftläge). `stripped` finns redan i routeCommand-scopet — skicka med den till reglerna (4:e argument eller på ctx). Lägg eval-fall i evals/conductor routeCases: "lägg till produkten Ekstol" → name === "Ekstol" (exakt skiftläge), och motsvarande för rename + update.

---
id: columns-picker-product-filter
status: done
priority: P2
tags: [editor, sidebar, ux]
created: 2026-08-24
---
## Columns picker: filtrera produktvalet på VILKEN kolumn som helst (storlek, färg …)
Calle 2026-08-24: "låt säga att man vill skapa en snabb katalog med alla produkter med storlek ex. 250ml, eller med en viss färg" — övriga kolumner sökbara i en underliggande picker så Main/Sub-vyn inte blir plottrig.

DESIGN (Calles skiss håller): Main/Sub/Collections/All Products ligger kvar exakt som idag. Under dem EN rad "Kolumner" som expanderar till sökbar kolumnlista; vald kolumn får sin värdelista som en vanlig `FilterDropdown` (samma komponent, samma räknare-i-parentes som shippades 3c232b1 — siffrorna gör MEST nytta här, där man inte vet hur stor bunten är).

RECON (verifierad): filtreringsvägen är redan generisk — `categoryFilteredRows` (CatalogPage:715-723) loopar kolumner med `allowed = filters[header.id]` och exact-match på cellvärdet. Utvidgningen är en parallell `columnFilters`-state med SAMMA loopform, ELLER ännu enklare: låt categoryFilters-objektet bära godtyckliga header.id och utvidga kolumnlistan som loopas. `FilterDropdown` behöver noll ändringar.

TRE RÄCKEN: (1) AKTIVA FILTER MÅSTE SYNAS STÄNGDA — "Kolumner (2)" eller aktiva kolumnnamn på raden, annars en tyst tillståndsfälla där katalogen är filtrerad utan synlig orsak. (2) TRÖSKEL: bara kolumner med hanterbart antal unika värden (förslag ≤30) listas som valbara; övriga visas dimmade med förklaring — ett filter över 200 unika fritextvärden är brus. (3) FLERVÄRDESCELLER: kolumner vars celler är komma-listor (Colors!) behöver parse-per-värde som Collections (`parseCollections`-mönstret) — v1 kan köra exact-match men då ska Colors-kolumnen få tröskel-dimning, inte ett trasigt filter.

BEROENDE: inget hårt — men [[category-rename-breaks-lock]] bör tas först så väljar-grunden inte kan tappa kolumner under fötterna på den nya pickern.

---
id: cloud-store-key-uuid-mangling
status: todo
priority: P2
tags: [bug, cloud, data, migration, latent]
created: 2026-08-25
---
## `stripWsPrefix` stympar UUID-team-id → molnraderna har smutsiga `store_key`
`stripWsPrefix` är `/^ws-[^-]+-/`. `[^-]+` kan inte spänna över bindestrecken i ett
UUID, så bara UUID:ts FÖRSTA segment tas bort och resten limmas fast på basnyckeln.

Mätt mot prod 2026-08-25: nästan varje `user_data`-rad heter
`3809-424a-b8bb-661edcca9a2c-produlog-data` i stället för `produlog-data`. Bara två
team har rena nycklar (från tiden före ws-schemat).

**Ofarligt IDAG** eftersom läsning och skrivning stympar identiskt — App.jsx:s
bootstrap skickar ws-nyckeln på båda hållen. Den enda anropare som skulle gå sönder,
`syncFromCloud`, läser den RENA nyckeln och är död kod (eget kort).

⚠️ **Fixa inte med en enradsändring.** Att rätta regexen döper om varje befintlig rads
`store_key` → alla nuvarande användare tappar sina kataloger. Det här kräver en
migrering (skriv om `store_key` i tabellen och släpp fixen samtidigt), inte en
refaktor. Beteendet är tills vidare fastspikat i `tests/unit/cloudStorage.test.js`
just för att ingen ska "städa" det i förbifarten.

---
id: syncfromcloud-dead-code
status: todo
priority: P3
tags: [cleanup, cloud, trap]
created: 2026-08-25
---
## `src/lib/syncFromCloud.js` är död kod — och ser ut som moln→lokal-vägen
Exporterad, aldrig importerad (verifierat 2026-08-25). Den riktiga moln→lokal-vägen är
`loadStoreForTeam` i App.jsx:174-179.

Värre än vanlig död kod: filen *läser trovärdig ut* — den har en genomtänkt
moln-vs-lokal-matris, en migreringsgrind för kategorinycklar och kommentarer på
svenska. Nästa person som felsöker "min data kom inte tillbaka på ny dator" landar här
och felsöker en fil som aldrig körs. Dessutom använder den den RENA store-nyckeln, som
inte matchar vad som faktiskt ligger i molnet (se `cloud-store-key-uuid-mangling`) —
så om någon kopplade in den skulle den tyst hitta noll rader.

Antingen radera, eller koppla in den medvetet efter att nyckelfrågan är löst. Hör
ihop med de ~1537 raderna död kod i `readiness-polish-p3`.

---
id: hasPendingSaves-blocked-navigation
status: done
priority: P1
tags: [bug, cloud, data, regression, self-inflicted]
created: 2026-08-25
---
## ✅ LÖST 2026-08-25 (samma dag den infördes) — min egen fix armerade utgångsvakten för hårt
I `readiness-tests-ci` lät jag `hasPendingSaves()` räkna även `pendingSaves`, så att
utgångs-beaconen skulle fira för arbete som fastnat. Rätt problem, fel mekanism:
**samma funktion styr `beforeunload`:s preventDefault**, och `switchCatalog` laddar om
RAKT IGENOM den vakten. En payload som gett upp efter MAX_RETRIES ligger kvar resten av
sessionen → varje katalogbyte efter ETT misslyckat sparande hade avbrutits och lämnat
editorn på föregående katalog (exakt buggen kommentaren i useCatalogsStore varnar för).

Upptäckt av e2e-sviten, inte av mig: den gick från 20 s till 5–6 min med "worker process
did not exit, force-killed it". Jag felattribuerade det TVÅ gånger (route-stubbning,
sedan arbetartryck — jag hann till och med låsa `workers: 2` i playwright.config innan
mätningen fällde även den förklaringen). Det som avgjorde var att backa EN rad och köra
om: 21 s och rent.

Fix: två frågor, åtskilda. `hasPendingSaves()` = "är en skrivning på väg?" (timers +
in-flight) → får blockera navigering. `hasUnsavedPayloads()` = "finns arbete som aldrig
nådde molnet?" → beaconas alltid, blockerar aldrig. Beaconing kostar inget och kan rädda
datat; blockering kan inte.

🔑 **En vakt som är för ivrig är också en bugg.** Och: en hängande testsvit är ett
symptom att spåra, inte brus att konfigurera bort.

---
id: ingest-server-errors-english
status: todo
priority: P3
tags: [i18n, ingest, polish]
created: 2026-08-25
---
## Serverns felmeddelanden vid butiks-/feed-import är engelska i svenskt UI

Mätt på iPhone-viewport mot prod 2026-08-25: `tekla.com` (JS-renderad butik) gav
"We found product pages but could not read product data from them. Paste your product
feed URL instead." i ett annars helsvenskt gränssnitt. ~20 användarvända strängar i
`ingest-store` + `ingest-feed` (gästtak, SSRF-avslag, "det där är en webbsida",
för stor feed, redirects…). Gästen möter dem i sitt sämsta ögonblick — när något inte
fungerade.

**Calle 2026-08-25: OK med engelska på specialfunktioner just nu, funktionen är
primär.** Parkerad tills efter nätverkslanseringen.

**Rätt fix när den tas:** servern skickar en `code` bredvid `error`; klienten
översätter via i18n och faller tillbaka på serverns text. Kräver edge-deploy (två
funktioner) — behörighetsklassificeraren blockerade `supabase functions deploy` i
auto-läge; Calle byter läge.

---
id: catalog-direct-manipulation
status: doing
priority: P1
tags: [editor, ux, drag-drop, context-menu, agentic]
created: 2026-08-25
updated: 2026-08-25
---
## ✅ SKIVA 1 BYGGD 2026-08-25 (Opus 5) — dra fält + högerklick i cards-renderaren

**Levererat och LIVE-VERIFIERAT i Chrome (:9003, dev :5003):**
- **Tredje formen** `cardFieldOrder: [colId…]` bredvid `'smart' | 'table'`. Resolvern bor
  i `cardColumns.js` (kanon) som REN funktion → renderaren, Layout-panelen och Kaisa kan
  inte driva isär. Kolumn-ID:n, inte index: en kolumn som flyttas/döps om i tabellen får
  inte tyst kasta om alla kort. Okända id:n släpps, nya kolumner läggs till sist (syns
  hellre än försvinner). **14 nya enhetstest.**
- **Greppet (⠿)** syns vid hover på fältets vänsterkant, `useFieldDrag.jsx`. Drag startar
  ALDRIG på texten — fälten är redan klick-för-att-redigera. Greppet är absolut
  positionerat: kortets höjd MÄTS i ett separat pass för pagineringen, och ett grepp i
  flödet hade gjort editorns kort högre än de mätta.
- **Katalogregel, inte per kort:** drop-indikatorn ritas på ALLA kort vid det fältet.
  Verifierat: drag "pris överst" på ett kort → alla 8 kort leder med priset.
- **Ångerbar:** snapshot före → ett Cmd+Z återställde ordningen (verifierat).
- **Layout-panelen** får ett tredje läge **"Egen"** som bara syns när en dragen ordning
  finns — ett läge man inte kan välja hade lästs som trasigt. Smart/Tabell är vägen ut.
- **Högerklick på ett fält** ger "Dölj det här fältet — <namn>" (skriver SAMMA
  `catalogSelectedColumns` som Produktinfo-panelen), "Fältordning: Smart/Tabell" och
  "Produkter…". Verifierat: dölj SKU → borta på alla 16 kort.
- **Exportvägen orörd:** `?bare=1` har noll grepp och noll ändrade fält-stilar (mätt).

**🔑 EGEN PREMISS SOM VAR FEL:** `applyStyle(base, override)` tar exakt TVÅ argument — mitt
tredje ignorerades TYST, så drag-stilen aldrig applicerades trots att lint och bygge var
gröna. Hittades bara genom att mäta i DOM:en (`el.style.position` var tom medan
`getComputedStyle` visade `relative` från en CSS-regel). Lärdomen är den gamla:
**mät i DOM:en, härled inte** — och `getComputedStyle` kan bekräfta en lögn.

**GRID-LUCKAN STÄNGD samma kväll (verifierat live):** `pickRenderer` gör Visual +
`labelStyle:'caps'` till **PreviewGrid** — demons default, alltså det en typisk användare
faktiskt ser. Nu inkopplad med samma hook och samma resolver. Medvetet SNÄVARE där:
gridens designade ordning ÄR tabellordningen, så bara en EXPLICIT dragen ordning ändrar
något (att resolva 'smart' hade tyst sorterat om varje befintlig grid-katalog).
Verifierat: drag av sista fältet ("Indoor") till första platsen flyttade det på korten.

**EDITORIAL: INTE en lucka, ett designval.** Mätt i prod 2026-08-25 — demons default är
Editorial-renderaren, och där ligger namn, pris och beskrivning i FASTA slots: den
kompositionen ÄR designen, det finns ingen fältordning att dra i (bara `otherColumns`
loopas). Att koppla in draget där hade antytt att hela kortet är omordningsbart. Däremot
fick tipset en vakt: `drag-field` visas bara när renderaren faktiskt stöder gesten
(`pickRenderer` ∈ cards|grid) — annars hade PLG-kortet lovat en gest som inte finns.

**KVAR (skiva 2, ärlig avgränsning):**
1. **Prod-demon visar Editorial**, så en besökare möter inte fältdraget förrän hen byter
   till Visual + "Name: X"/"NAME X". Nästa steg är inte mer kod utan ett val: ska demons
   default vara en layout som visar upp förmågan?
2. **Bara `cardDensity: 'normal'`.** Minimal-läget renderar namn+pris i en egen gren utan
   fältlistan.
3. **Touch:** håll-300 ms saknas; i dag krävs mus.
4. Kaisa kan läsa formen men har ingen `set_card_field_order`-kommandoyta än.

---
## HISTORIK — den ursprungliga beskrivningen
## Styr katalogen direkt från förhandsvisningen: dra-och-släpp fältordning + högerklick

Calle 2026-08-25: "En större men dröm-feature: inte bara drag-n-drop i vänsterpanelen
(Produktinfo) för kolumnordning, utan direkt i katalogen. Superviktig. Kanske även
högerklick där som leder till Visa › Produkter / Produktinfo, så man styr katalogen
direkt från förhandsvisningsytan."

**Läget:** fältordningen på kort är antingen "smart" (namn → beskrivning → övrigt → pris,
PreviewCards.jsx) eller tabellens egen ordning (`cardFieldOrder: 'table'`). Fälten bär
redan `data-role` + `data-element-id` — samma objektkontrakt som smart guides och
fria objekt använder. CatalogContextMenu.jsx finns (generisk items-lista).

**Att bygga:**
1. Dra ett fält på ett kort → ny ordning skrivs som `ds.cardFieldOrder = [colId…]` (ny
   tredje form utöver 'smart' | 'table'), genom EN store-action, ångerbar. Gäller alla
   kort (det är en katalogregel, inte en per-kort-regel).
2. Högerklick på ett fält/kort → "Visa/dölj det här fältet", "Fältordning…",
   "Produkter…" — samma actions som Produktinfo-panelen, öppnade från ytan.
3. Agentläsbart (se minnet agentic_legible): Kaisa ska kunna säga "pris överst" via
   samma cardFieldOrder-form. Vokabulär + decisions[].

Skyddsräcke 1: additivt, bara publika store-actions, manuellt läge orört.

**Exekveringsnoter (Fable 2026-08-25, så Opus inte behöver gissa):**
- **Interaktionskonflikt:** fälten är redan klick-för-att-redigera (inspector-as-data-
  editor). Dra får därför INTE starta på vanligt musned. Lösning: ett grepp (⋮⋮) som
  visas vid hover på fältets vänsterkant; drag startar bara från greppet. Touch: håll
  300 ms. Klick förblir redigering.
- **Ordningen är en katalogregel:** dra på ETT kort skriver `ds.cardFieldOrder = [colId…]`
  och alla kort följer. Visa det under draget (alla kort speglar live), annars tror
  användaren att hen flyttade ett fält på ett kort.
- **Bevara de två gamla formerna** ('smart' | 'table'); arrayen är en tredje. Layout-
  panelens seg får ett tredje läge "Egen" som tänds automatiskt när arrayen finns.
- **Högerklick på fält:** återanvänd `CatalogContextMenu` (generisk items-lista finns):
  "Dölj det här fältet" (= samma toggle som Produktinfo-panelen), "Fältordning…" (öppnar
  panelens seg), "Produkter…". Inga nya store-actions behövs för de två sista.
- **Verifiera:** dra pris överst → alla kort → PDF-export visar samma ordning → Ångra
  återställer → Kaisa "pris överst" ger samma array. design-lint efteråt (nytt objekt kan
  bli synligt för linten, jfr `run-design-lint-before-push`).
- **Upptäckt (plg-grind):** Yta: katalogens kort. Gest: greppet syns vid hover + en
  `TryThisCard` i `catalog-idle`: "Dra ett fält för att ändra ordningen". Tänds när:
  `rows.length > 0 && !plg['drag-field'].tried`. Mäts: `plg_card {capability:'drag-field'}`.

---
id: visual-mode-fits-checked-fields
status: todo
priority: P2
tags: [editor, layout, cards, pagination]
created: 2026-08-25
---
## Visual-läget ska ge plats åt de fält användaren bockat i — inte tvärtom

Calle 2026-08-25: "När jag kör Visual får vi inte med någon beskrivning alls, den får
inte plats för bilderna är så otroligt stora. Beskrivningen ska kunna visas i Visual —
då får bilderna bli mindre och färre per sida. Användaren väljer alltid vilken info som
är ibockad."

**Halva orsaken var inte plats:** korten letade efter kolumnnamn med "desc", så
"Beskrivning" — namnet vår egen import ger — matchade aldrig. Svenska kataloger
renderade ALDRIG en beskrivning på kort. Fixat 2026-08-25 (isDescriptionHeader i
cardColumns, EN regel för Cards + Editorial). Verifiera först att beskrivningen nu syns
innan resten byggs.

**Kvar:** när ibockade textfält inte får plats i kortets höjd ska layouten ge vika —
bildens andel av kortet minskar och/eller kort-per-sida sänks — i stället för att
klippa (WebkitLineClamp: 1 i dag). Princip: ibockat fält = kontrakt; bildstorlek och
täthet är det som förhandlas. Bygg som en regel i `solveItemsPerRow`/cardDensity med
decisions[], inte som en specialfix.

---
id: plg-feature-discovery
status: doing
priority: P1
tags: [growth, plg, funnel, onboarding, kaisa, ui]
created: 2026-08-25
---
## ✅ SKIVA 1 BYGGD 2026-08-25 (Opus 5) — registret, minnet, renderaren, eventet

**Levererat:** `src/lib/capabilities.js` (registret, 6 poster, varje post svarar på
skillens fyra frågor) · `src/store/usePlgStore.js` (milstolpar + per-kort-minne, persisterat)
· `src/components/onboarding/TryThisCard.jsx` (EN renderare) · ett event `plg_card
{capability, action, slot}`. Monterat i katalogeditorn (`catalog-idle`).
**Milstolparna finns nu som STATE** — export och delning fanns tidigare bara som
fire-and-forget-events, så inget i appen kunde fråga "har hen någonsin exporterat?", vilket
är precis vad en kontextuell hjälpare behöver. **12 nya enhetstest, 311 gröna.**

**TVÅ FYND UR LIVE-VERIFIERINGEN (båda fixade, båda osynliga i kod):**
1. **Varje omladdning räknades som en visning** → tre omladdningar hade tyst pensionerat
   kortet innan användaren hunnit läsa det. Nu: en visning per kort och session.
2. **Nästa kort dök upp DIREKT när det första avfärdades** — whack-a-mole, exakt det tjat
   reglerna finns för att förhindra. Nu: en yta är tyst resten av sessionen efter en
   handling. Ett erbjudande per yta och besök.

**Och en tredje, i granskningen av mig själv:** jag hade hittat på tre event
(`produlog:open-share/build-catalog/save-template`) som INGEN lyssnar på — knappar som
inte gör något är värsta sortens kvitto. `share-link` pekar nu på det befintliga
`produlog:open-export` (SharePanel bor inne i exportdialogen — verifierat att knappen
öppnar den), och `build-catalog`/`save-template` är tips utan knapp tills de har en väg.

**`after-import`-ytan monterad** i tabellvyn (TablePage). Verifierat att den korrekt visar
INGENTING i demon — där är designen redan rörd och loggan satt, så inget kort är
berättigat. Det är regeln som fungerar, inte en bugg.

**Kvar (skiva 2):** de fyra ad hoc-hjälparna (ActivationChecklist, ClickToEditNudge,
EmptyTableOnramp, proactive.js) är INTE migrerade än — de lever kvar parallellt.
`empty-table`-ytan är inte monterad separat (EmptyTableOnramp äger den ytan i dag).
Kaisa läser inte registret än. `userTemplates` är hårdkodad till 0 i signalerna.

---
## HISTORIK
## Funktionsupptäckt som system: "Try this", kampanjrutor, hjälpare — inte en i taget

Calle 2026-08-25: "allt rör sig mot agentiskt chattande eller voice — oavsett
inputkälla ska hanteringen vara flexibel, och användaren förstår inte våra tankar.
Hur ska de ens veta att det går att bara skicka en URL utan något annat? Vi måste
jobba mycket hårdare på funnel och PLG — jag har mest fokuserat på funktionalitet.
Snygga små popups eller info-hjälpare som premierar nya features, 'Try this!',
kampanjrutor. URL-importen ÄR en sådan värdig feature."

**Beviset från i dag:** butiks-URL-importen fanns i motorn i ett dygn utan att
synas någonstans; loggan byggdes och fick noll copy förrän Calle frågade; Varumärke-
knappen gjorde ett tyst tredje beteende. Mönstret är att förmågor byggs utan
UPPTÄCKT. Det ska inte lösas kort för kort utan som ett SYSTEM:

1. **En intent-router oavsett källa** (princip, se minnet agentic_legible): URL, fil,
   text, röst → samma klassificering → samma valkort. Varumärke-knappen kopplades in
   på det i dag (`produlog:ingest-url`). Nästa: Kaisa-röst, drag från annan flik.
2. **"Try this"-rutor** för nya förmågor: en liten, snygg, avfärdbar kampanjruta med
   EN gest ("klistra in din butiks-URL"), visad max N gånger, aldrig i vägen för
   arbete. Behöver: register över förmågor + sett/avfärdat per användare + placering
   (editorns tomma yta, efter första import, efter första export).
3. **Kontextuella hjälpare** som premierar nästa steg utifrån state (tabell tom →
   URL; katalog byggd → PDF/dela; stil ändrad → "spara som mall").
4. **Mät** — activation.js har vokabulären; varje ruta ska ge FLOW/BUILT/CTA.

**Ett eget skill-förslag:** en `plg`-/funnel-skill i `.claude/skills/` som varje
feature-kort passerar: "hur upptäcks den, var, med vilken gest, hur mäts den".
Samma sorts grind som eval-gaten är för kvalitet.

Hör ihop med `hero-url-live-taste` och Fable-passet för funnelstrategi.

### Fable-beslut 2026-08-25 — JA till system, JA till skill. Så här:
Inventering (mätt i kod): fyra ad hoc-hjälpare finns redan, var och en med egen
localStorage-flagga och egen komponent — `ActivationChecklist` (`pl-activation-dismissed`),
`ClickToEditNudge` (`produlog-catalog-click-to-edit-seen`), `EmptyTableOnramp` (bara
useState), Kaisas `proactive.js` (8 checkar, en gång per session, ingen persistens). Ingen
mäter "visad → provad". Ingen delar predikat med de andra. Det är precis "kort för kort".

**Arkitektur (EN motor, per agentic_legible):**
1. **`src/lib/capabilities.js`** — registret. Varje post:
   `{ id, slot: 'empty-table'|'after-import'|'catalog-idle'|'after-export'|'kaisa',
   gesture: t-nyckel (EN mening), when: (state) => bool, act: () => intent
   (dispatch 'produlog:ingest-url' / öppna dialog / navigera), priority, maxShows: 3 }`.
   `when` läser store-state via samma adapter som proactive.js — aldrig timers.
2. **`milestones`-slice** i useWorkspaceStore, persisterad: `firstImportAt, firstExportAt,
   firstShareAt` + `plg: { [id]: { shown, tried, dismissedAt } }` (localStorage `pl-plg`).
   Behövs för att export/dela i dag BARA finns som fire-and-forget-events — inget state
   kan tända eller släcka en ruta på dem.
3. **`TryThisCard`** — en renderare, monterad i slotarna. Regler ur skillen: max en synlig,
   aldrig på canvasen, aldrig under drag, avfärdad = 30 dagar, provad = aldrig igen.
4. **Kaisa läser samma register:** `proactive.js` tips = registerposter med `slot:'kaisa'`
   (checkarna 1–8 blir poster). UI och agent delar predikat och copy.
5. **Ett event:** `plg_card {capability, action:'shown'|'tried'|'dismissed', slot}` i
   activation.js. Aldrig nya råa strängar.
6. **Intent-routern får två ingångar till:** röst (Kaisa Fas 5 Web Speech → `classifyDrop
   ({text})`) och drag från annan flik (`dataTransfer` `text/uri-list` → samma). Då är
   URL, fil, text, röst, knapp, drop = EN väg.

**Första sex posterna** (i tänd-ordning för en ny användare): `paste-shop-url`
(empty-table) · `build-catalog` (rows>0 && !designTouched) · `share-link` (designTouched &&
!firstShareAt) · `fetch-logo` (brandLogo tom && websiteUrl) · `translate-columns` (rows>0
&& ett språk) · `save-as-template` (designTouched && inga egna mallar).

**Migrering (additivt, efteråt):** ActivationChecklist/ClickToEditNudge/EmptyTableOnramp
blir registerposter; komponenterna tas bort först när posterna bevisligen tänds rätt.

**Skill:** `.claude/skills/plg/SKILL.md` — fyra frågor (yta, gest, tillstånd, mätning) som
varje förmågekort svarar på innan `done`. Samma slags grind som eval-gaten. Kortmallen
"**Upptäckt (plg-grind):**" används i korten från och med nu.

---
id: cover-from-url-identity
status: todo
priority: P1
tags: [design, cover, brand-ingest, ingest, wow, templates]
created: 2026-08-25
---
## Omslaget efter en URL-import ska KÄNNAS som varumärket — två spår

Calle 2026-08-25: "det första man ser, default och efter URL-import, är front page
— och nästan inget ändras på den. Vore så coolt om front page kändes som URL-
identiteten." Mätt på demokontot med axelarigato.com: loggan kom, färgerna kom,
men omslaget behöll demons bakgrundsbild och komposition. Identiteten syntes inte
där den syns mest.

**Spår A — plocka en stor bild från sajten** (hero/bakgrund) → `pageColors.heroImage`
på omslag/collection/brand story, som vi redan plockar loggan.
Mätt 2026-08-25 på axelarigato.com/men: NOLL stora <img> i DOM:en (lazy/JS-
renderade), noll CSS-bakgrunder, ingen video. Enda kandidaten är `og:image`
(1200×630, storyblok) — ett socialt kort i liggande format, ofta med inbränd text.
Slutsats: A fungerar på Shopify-butiker med hero-bilder i DOM, men FALLER på just
den premium-klass (headless) Calle testade med. Kan inte vara enda vägen.
Plus rättighetsfrågan: Calle vill ha en kort accept-text ("bara URL:er/material du
har rätt att använda") — men AVVAKTA den tills senare för att maximera WOW och PR nu.

**Spår B — förgenererat konstverksbibliotek, färgat av varumärket** (det som skalar):
en uppsättning strategiskt skapade bakgrundskompositioner — kantiga (geometri,
raster, skarpa fält) och mjuka (blobbar, blur, gradienter, skiftande färger i antal
och skala) — som parametriseras av det vi REDAN hämtar: bg/text/accent/heading-
färgerna + en formkaraktär (kantig/mjuk) härledd ur sajten (hörnradier på knappar,
typsnittets karaktär). Noll tokens per katalog, allt förarbete görs en gång.
Bor naturligt i `coverTreatments.js` (COVER_TREATMENTS/COVER_COLOR_PRESETS finns
redan som frö) + ett `coverArt`-fält i documentStyles, renderat som SVG/CSS-lager
under loggan. Agentläsbart per [[project_agentic_legible_architecture]]: namngivna
former, `decisions[]` för varför en form/färg valdes, reversibelt.

**Ordning:** B först (fungerar på ALLA sajter, skalar utan tokens, ingen rättighets-
fråga), A som förhöjning där en bild faktiskt finns. Grind 4 (smak) = Calle på
formbiblioteket innan det shippas. Det här är ett Fable-jobb i designfasen
(formspråk + parametrisering), Opus i exekveringen.

### Fable-design 2026-08-25 — formspråket (spår B)
**Mätt i kod först:** omslaget (`FrontCoverContent.jsx`) ritar i ordning bg-färg →
`pageColors.heroImage` → scrim → läsbarhetsgradient → arketypens band/panel → typblock.
`applyDesignSpec` (all URL-ingest) skriver typsnitt, färger, logga — men rör ALDRIG
`pageColors` eller något `cover*`-fält. Det är hela orsaken till att demons bild står kvar.
`capture-site` returnerar exakt `headingFont, bodyFont, headingColor, textColor, bgColor,
accentColor, logo` — ingen hörnradie, ingen spärrning, ingenting om form. Ingen
mönster-/gradient-/blob-generator finns; närmaste släkting är `CoverDivider` (7 SVG-former
ur `{color, thickness, length}`) och `coverTreatments.js` (filter). PDF:en renderas av
riktig Chromium (`render-pdf.js`, printBackground) → SVG-filter (`feGaussianBlur`,
`feTurbulence`) är säkra; `backdrop-filter` är det inte och används inte på sidinnehåll.

**Kontraktet (agentläsbart):**
- Nytt `documentStyles.coverArt = { composition, seed, intensity }` + `coverArtFrom` i
  decisions. Mallens DNA får en default-komposition; per-sida-override i `pageColors`
  precis som `coverLayout` i dag (samma resolver-kedja som dividern).
- Nytt lager i renderordningen, **mellan bg-färg och heroImage**: renderas när
  `coverArt` är satt; om `heroImage` också finns ligger bilden ovanpå (spår A = förhöjning).
- `src/lib/coverArt.js`: `COVER_ART` = namngivna kompositioner, var och en en REN funktion
  `(palette, character, seed) → SVG` (deterministisk: samma varumärke → samma omslag,
  "Blanda" stegar seed). Palette = bg/text/accent/heading som redan hämtas. Aldrig fler
  än TVÅ palettfärger + bg per komposition; accent täcker ≤ 35 % av ytan; typblockets
  kontrast går genom samma vakt som i dag (scrim-vägen återanvänds).
- **Formkaraktär** härleds ur sajten — `capture-site` utökas med `buttonRadius` (median
  border-radius på knappar/länkar med bakgrund), `headingLetterSpacing`, `headingClass`
  (serif/sans/display). Regel: radius ≥ 8 px eller serif-display → `soft`; radius ≤ 2 px
  och sans → `sharp`; annars mallens default. Skrivs som `decisions[]`: "knapparna på
  sajten är kantiga (2 px) → geometrisk komposition". Faller mätningen → mallens default,
  aldrig gissning.

**Biblioteket — 8 kompositioner, 4 kantiga + 4 mjuka (förslag till grind 4):**
Kantiga: `field` (ett stort färgfält asymmetriskt förskjutet, Swiss) · `grid` (fint raster
i textfärg 6–8 % opacitet) · `bar` (vertikal accentstapel längs en kant) · `stack` (2–3
horisontella band bg/accent/heading vid 10 %).
Mjuka: `wash` (radial gradient accent→bg, 30 %, ett hörn) · `blob` (EN stor organisk path i
accent, låg opacitet, feGaussianBlur 40) · `haze` (tre överlappande blurrade ellipser i
bg-tonad accent/heading) · `grain` (bg + feTurbulence-korn i textfärg 4 %).
Mall-defaults: nordic-minimal→field · tokyo-precision→grid · editorial-red→bar ·
luxury-noir→haze · warm-sand→wash · aesop-clean→blob · rayon-pro→stack · swiss-index→field.

**Identitetsregeln vid URL-import:** samma som loggan — "fyller bara tom ruta": har
användaren satt egen `heroImage` rörs den inte. Är `heroImage` demons/seedens bild (gäst,
sample-starter) byts den mot `coverArt`, och Ångra bär det. Spår A (og:image/hero) läggs
ovanpå bara om bilden passerar storlek/aspekt-kontroll; annars är B hela omslaget.

**Grind 4 (Calles smak) — ✅ JA 2026-08-25 ("ja tack"), kontaktark FÖRE bygge:**
Första skivan = 4 kompositioner (`field`, `bar`, `wash`, `blob`). Kontaktarket renderades
som fristående HTML/SVG (ingen prod-kod rörd) med **riktiga paletter ur
`src/data/palettes.js`** — Editorial Red, Nordic Ink, Ink & Ochre — × 2 formkaraktärer,
plus en "före"-ruta som visar dagens tomma omslag. Fil:
/Users/calpa/Developer/Produlog/design/cover-art-contact-sheet.html
Calle dödar/behåller per komposition; de överlevande blir `COVER_ART` i `coverArt.js`.
Rättighetstexten (spår A) avvaktas fortsatt (Calles beslut 2026-08-25).

**STRATEGISKIFTE samma kväll (Calle): formen görs i Claude Design, inte i kod.**
Kontaktarkets fyra kompositioner var programmerarkonst — korrekta, smaklösa. Ny ordning:
Claude Design = formfabriken (grind 3), vårt kontrakt = grinden, Calle = grind 4 med
verktyget i handen. Det som INTE ändras: assettypen. En PNG kan inte färganpassas,
skalas till A4-tryck, lämna typblocket ifred eller ångras — så leveransen är **inline
SVG i `viewBox 0 0 210 297` med fyra färgplatser som `var(--paper|--text|--heading|
--accent)`**, lyft ur artboardens källa (inte PNG-export) in i `coverArt.js`. Ett artboard
per komposition (1240×1754), tre paletter × två karaktärer på samma artboard så
parametriseringen bevisas visuellt. Olika arkformat är INTE olika assets — samma SVG i
olika ramar. Prompten med hela kontraktet:
/Users/calpa/Developer/Produlog/design/claude-design-prompt-omslag.txt
Grinden på det som kommer tillbaka: design-lint (kontrast i typzonen) + de sex hårda
reglerna i prompten (ingen text/raster/backdrop-filter, ≤2 platser, accent ≤35 %, skyddad
zon x20–110/y200–280 mm).

**RUNDA 1 UTVÄRDERAD (Calle + Fable, 22:40):** bättre än kontaktarket, ingenjörsnoterna
värdefulla (luminansmasker → gradienter utan forkad markup; stegade band = säkraste
renderingen). Men mätt mot referensvarumärkena (Tekla, Byredo, Aesop, Molton Brown, Acne,
Nitty Gritty, A.PRESSE, Axel Arigato) är det fortfarande "former på papper" — **inget av
dem skulle sätta `field` eller `blob` på sitt omslag.** Abstrakta former signalerar mall.

**OMFORMULERING → tre familjer, och kompositionen är OBJEKT, inte ett lager:**
1. **Typledd** (Tekla/Byredo/Acne): ingen konst; kompositionen är typens placering+skala +
   pappersfärg. Utökar `type-led`: *monument* · *viskning* · *ryggrad* (vertikal) · *index*
   (kolofon). 0 tokens, 0 bilder — premium-nivån till lägsta kostnad.
2. **Fotoledd** (Arigato/A.PRESSE/Nitty Gritty): inramning (helsida/panel/split) +
   behandling; bilden från spår A eller egen. Finns till ~80 % (coverLayout+coverTreatments).
3. **Materialledd** (Aesop/Molton Brown): formerna, men TYSTARE — korn, papperston,
   hårlinje, `bar`; `field`/`blob` som ≤ 8 % tint blir material i stället för form.

**Arkitekturbeslut:** en komposition = **förinställning av befintliga cover-objekt**
(coverObjects.js + PageElementsOverlay: flytt/resize/rotation/smart guides finns). Varje
fält/stapel/blob är ETT objekt: markerbart, flyttbart, skalbart, ångerbart, färgplats
bytbar. INTE ett renderat `coverArt`-lager (kontraktet ovan ersätts av
`COVER_PRESETS` → `pageColors.coverObjects`). Nodredigering (bezier) byggs INTE —
flytta/skala/rotera/opacitet räcker. Skälet är Calles "hook"-insikt: omslaget är en första
skiss användaren inbjuds att röra = PLG-slot `catalog-idle`. Håller skyddsräcke 1
(manuellt läge ÄR kurationsytan) och Kaisa kan säga "tystare" = byt förinställning.
Runda-2-prompt: /Users/calpa/Developer/Produlog/design/claude-design-prompt-omslag-r2.txt

**Upptäckt (plg-grind):** Yta: omslaget självt + kvittot efter URL-import ("Omslaget
följer din sajts färger — Blanda / Ångra"). Gest: "Blanda". Tänds när: `coverArt` sattes av
ingest. Mäts: `plg_card {capability:'cover-art', action:'tried'}` = tryck på Blanda.

---
id: wow-hero-url-door
status: done
priority: P1
tags: [growth, funnel, landing, plg, wow, ingest]
created: 2026-09-04
---
## Hjälten lovar "Paste your shop URL" — och har inget fält. Calles "Try it now"
**MÄTT I PROD 2026-09-04 (getprodulog.com, utloggad, 833 px vek):** landningssidan säger
**"Paste your shop URL" två gånger** (hjältens brödtext + §04 punkt 01) och det finns **inget
URL-fält någonstans på sidan**. Ovanför vecket ligger **11 handlingar som startar ett flöde** —
och ingen av dem tar en adress. Den som SER ut att göra det, Kaisa-panelens
"KLISTRA IN DIN BUTIKS-ADRESS", är en scriptad förhandsvisning som inte tar emot något.
Enda vägen till den egna butiken är DEMO → `/demo` → fältet där.

**Calles riktning 2026-09-04:** *"kan vi inte bygga in en sådan Try it now knapp som öppnar upp
för direkt URL, eller länkar till ett sådant direkt flöde vi har med direkt URL input?"*

### 🔑 Varför det här INTE är blockerat av `hero-url-live-taste` nedan
Det kortet bygger ett **smakprov som körs i hjälten** (`limit=3`, DOM-prob, rendering på plats) —
och dess öppna risk är per-IP-taket på en publik yta. **Calles variant har inte den risken**:
fältet KÖR ingenting, det navigerar till `/demo/onboarding?feed=…` — samma dörr `/demo` redan
öppnar. Ingen ny publik ingest-yta, ingen ny kvot, inget IP-tak-beslut. Det är trappsteg 0;
`hero-url-live-taste` förblir den rikare versionen senare.

**Verifierat i koden, inget nytt behöver byggas:** `DemoPage.jsx:123-125` sätter upp den blanka
sandlådan när någon länkar DIREKT till `/demo/onboarding`, och `OnboardingWizard` läser `feed`
ur query:n och hämtar själv. Normaliseringen finns i `urlFromText` (`classifyDrop`) och används
redan av `DemoBrandPicker.jsx:23`. Fixen är alltså ett fält som återanvänder tre befintliga delar.

**Fästen från start:** `data-hero-shop-url` / `data-hero-shop-go` (samma mönster som
`data-demo-shop-url`, vaktat av `demo-own-shop.spec.js`).

**Förstavy (wow-grind):**
- Yta: landningssidans hjälte, getprodulog.com utloggad
- Promotad handling: URL-fältet + "Build my catalog" (leder till WOW: hennes EGEN katalog —
  mätt samma dag på teklafabrics.com: 24 produkter, logga, 4 kapitel, 7 sidor)
- Viskar: "run the live demo" blir textlänk under fältet · "or start free account" står kvar som
  textlänk · Kaisa-panelens promptknappar rörs inte (de tillhör en annan scen)
- Ersätter: **"RUN THE LIVE DEMO" som primär knapp** — den demoteras till viskning. Fältet
  ersätter inget element; det uppfyller ett löfte brödtexten redan ger två gånger.
- Mätt: 11 handlingar före → mät efter i browsern, skriv in siffran innan `done`

**⚠️ Mätt risk som INTE löses av det här kortet:** Kaisa-panelen bredvid hjälten bidrar med 5 av
de 11 handlingarna och är **helt svensk på en engelsk sida** (`wow-landing-language-split`). Ett
äkta URL-fält bredvid en scriptad panel som ser ut att göra samma sak är den 12-CTA-röra grinden
finns för. Fältet ska därför vara visuellt oomtvistat primärt — annars ska panelen flyttas.
**End user:** hon läser "klistra in din butiksadress", och rutan står där. I dag måste hon gissa
att den finns bakom knappen "DEMO".

### ✅ BYGGT 2026-09-04 — och grinden fällde ett fel den inte letade efter
Fältet ligger i `LandingPage.jsx` Hero, normaliserar med `/demo`-dörrens egen `urlFromText` och
navigerar till `/demo/onboarding?feed=…`. "run the live demo" demoterades till viskning.
`?ref=owner`-scenen är UNDANTAGEN: den besökaren har redan en katalog, och att be henne om en
butiksadress vore fel fråga — där är "create your free account" fortsatt promotad.
**Mätt (wow-grind): 11 flödesstartande handlingar ovanför vecket före → 11 efter** (`see pricing`
föll under vecket när fältet lades till). Antalet är alltså oförändrat — men den promotade
handlingen bytte identitet från "run the live demo" till den som löftet faktiskt utlovar.
**🔑 Grinden avslöjade en död kontroll på köpet:** `.pl-cta-acid` (specificitet 0,1,0) slås av
reseten `.pl-root button:not([class*="pl-btn"])` (0,2,1) i `produlog-system.css:163`, som sätter
`background: none`. **Husets primärknapp har alltså ALDRIG varit fylld på landningssidan** — mätt
computed background `rgba(0,0,0,0)`. Sidans "primära" CTA såg ut som brödtext. Löst här inline
(samma sätt som `DemoBrandPicker.jsx:73` redan gör); den generella fixen är eget kort
`landing-primary-cta-never-filled`, för den ändrar varje knapp på sidan.
**Vakt:** `tests/e2e/hero-url-door.spec.js` — 4 test, varav ett mäter den RENDERADE fyllnaden och
inte klassnamnet (annars hade testet varit grönt genom hela buggen), och ett räknar promotade
handlingar i hjälten till exakt 1.

---
id: demo-save-loses-the-work
status: done
priority: P1
tags: [growth, funnel, guest, demo, bug, disconnected-control, wow]
created: 2026-09-04
---
## "Registrera dig för att spara" raderade arbetet INNAN formuläret ens visades
**Calles riktning 2026-09-04:** *"borde finnas tydlig Spara knapp på demo när något kört sin, som
leder till Create account, varpå efter det steget finns datan kvar."* Knappen FANNS. Den kunde
bara inte hålla vad den lovade.

**MÄTT I PROD samma dag:** jag importerade teklafabrics.com via `/demo`, fick en katalog på 7
sidor — och en **omladdning nollade den** och kastade tillbaka mig till varumärkesväljaren.

**Roten, verifierad i koden (inte antagen):**
1. `/demo/onboarding` kör `enterGuestMode('__onboarding_blank__')`, som **inte** sätter något
   gäst-workspace-id. Alla stores persisterar därför till de **oprefixade basnycklarna**
   (`produlog-data` m.fl.) — `workspaceKey.js:61`.
2. `DemoPage.jsx:101-108` säkerhetskopierar exakt de nycklarna vid mount och
   **`DemoPage.jsx:227-253` återställer dem vid unmount** — och `removeItem` när kopian var
   `null`, vilket den alltid är för en förstagångsbesökare.
3. `GuestSignupModal.goSignup` gjorde `navigate('/')` → DemoPage avmonteras → arbetet raderat
   **innan registreringsformuläret ens visats**. `claimGuestWorkspace` läste sedan tomt och
   nollade anspråket tyst (`guestClaim.js:124-127`).
4. Två kommentarer i repot motsade varandra rakt av: `guestClaim.js:11-13` påstod att gästens
   arbete ligger *"på disk — föräldralöst, inte förlorat"*, medan `DemoPage.jsx:227-253` ÄR koden
   som tar bort det.
5. Löftet *"Dina importerade produkter, färger och logotyp följer med"* visades på enbart
   markörens färskhet (`readGuestClaim`), aldrig på att raderna fanns kvar.

### ✅ FIXAT 2026-09-04 — och fixen är inget nytt lager
Gäst-vägen INNE i appen löser redan detta (`brandIngest.js:616-621`): den tar ett eget
`guest-<id>` **innan** inläsningen skriver, varpå allt bär prefixet `ws-guest<id>-` som DemoPage
varken kopierar eller rör. Demo-onboardingen gör nu samma sak.
- `runGenerate` anropar `startOwnStoreBrand(ownHost)` före första skrivningen — **bara för HENNES
  källa** (butiksadress eller släppt kalkylark). Vår exempelfeed och demo-varumärkena stannar i
  basnyckeln: att bära över Majas linne till hennes nya konto vore ett sämre fel än att tappa det.
- `DemoPage` cold-load: finns ett gäst-workspace-id återupptas det i stället för att visa
  väljaren → **katalogen överlever en omladdning**.
- `GuestSignupModal` läser `hasClaimableGuestWork()` (markör **och** rader) i stället för
  `readGuestClaim()` — löftet kan inte längre visas när det inte finns något att hålla.
- `navigate('/?signup=1')` → landningssidan öppnar registreringsformuläret direkt. Förut landade
  gästen på säljsidan och fick leta, i exakt det ögonblick hon sagt ja. Samma defekt som
  `DemoBanner`-knappen fått fixad en gång; modalens egen knapp bar den kvar.
- Knappen säger nu **"Spara min katalog"** när hennes arbete finns, annars "Registrera dig för att
  spara" — Calles "tydlig Spara knapp när något kört sin". `data-demo-save` som fäste.

**Vakt:** `tests/e2e/demo-save-survives.spec.js` — 6 test. Det fanns **noll** e2e över
demo → registrera → finns datan kvar; unit-testerna täckte mekanismen men aldrig vägen
(`reference_tests_prove_parts`). Två av dem mäter exakt det som var trasigt: att arbetet överlever
att man LÄMNAR `/demo`, och att en omladdning inte återuppväcker väljaren.
### ✅ PROD-VERIFIERAT 2026-09-04 med ett riktigt engångskonto (Calles ok)
Hela kedjan mätt på `b833d02`, inte bara e2e:
1. Hjältens fält bar `teklafabrics.com` → `/demo/onboarding?feed=…` ✓
2. Kall laddning av `/demo/catalog` med ett gäst-utrymme visade **inte** varumärkesväljaren —
   arbetet överlevde ✓
3. Knappen sa **"Spara min katalog →"**, inte det generiska ✓
4. Modalen visade bär-med-löftet (och nu bara när det finns något att bära) ✓
5. `?signup=1` öppnade registreringsformuläret direkt ✓
6. **Efter registreringen låg de tre produkterna i det nya kontots arbetsyta**
   (`ws-<team>-produlog-data`), anspråksmarkören förbrukad, basnycklarna tomma ✓
Testkontot: `carl.palmquist+plogtest0904@gmail.com` (team `43a81c1e-26fe-4a28-b219-6eeb0e582184`)
— **kvar att radera.**
**Vad mätningen INTE täckte:** en färsk butiksimport i samma svep — gästkvoten per IP var slut
efter dagens mätningar, så steg 1–2 kördes med seedat gästtillstånd i stället för en ny hämtning.
Importvägen är prod-verifierad separat samma dag (teklafabrics, 24 av 353 produkter).

---
id: guest-quota-modal-says-upload
status: todo
priority: P2
tags: [guest, funnel, copy, bug]
created: 2026-09-04
---
## Slut gästkvot säger "Registrera dig för att ladda upp bilder"
**MÄTT I PROD 2026-09-04:** när gästkvoten för butiksimport är slut svarar servern korrekt
("You have tried a few shops already. Create a free account to keep importing."), men
`OnboardingWizard.jsx:703` öppnar modalen med `reason: 'upload'` — och rubriken blir
`guestGateTitleUpload`, *"Registrera dig för att ladda upp bilder"*. Användaren klistrade in en
**butiksadress** och får ett besked om bilduppladdning.
**Exakt fix:** eget skäl `importQuota` med egen rubrik ("Du har provat några butiker — skapa
konto så fortsätter vi"), och låt serverns egen text vinna i brödtexten som den redan gör i
feed-rutan.
**End user:** hon läser ett svar på en fråga hon inte ställde, i det ögonblick hon skulle
konverterat. Samma klass som Cowork-fyndet där taket lästes som "produkten kan inte importera
min butik".
**End user:** hon bygger en katalog av sin egen butik, klickar spara, skapar konto — och katalogen
är kvar. Innan i dag försvann den tyst i samma klick.

---
id: landing-primary-cta-never-filled
status: done
priority: P2
tags: [landing, ui, bug, disconnected-control]
created: 2026-09-04
---
## `.pl-cta-acid` fyller ingen knapp inuti `.pl-root` — sidans primärknapp är brödtext
**MÄTT 2026-09-04:** `.pl-cta-acid { background: var(--accent) }` (0,1,0) förlorar mot
`.pl-root button:not([class*="pl-btn"]) { background: none }` (0,2,1),
`produlog-system.css:162-163`. Varje knapp på landningssidan som bär klassen renderas
ofylld — computed `rgba(0, 0, 0, 0)`. Reseten skrevs för att avkläda NAKNA knappar och
undantar `.pl-btn`-familjen; `.pl-cta-*` glömdes.
**Exakt fix:** lägg `.pl-cta-acid` och `.pl-cta-line` i samma undantag som `.pl-btn`, alternativt
höj deras specificitet (`.pl-root .pl-cta-acid`). **Mät sprängradien först** — den tänder fyllnad
på varje knapp som bär klassen i dag, och några av dem kan ha ritats om för att kompensera.
**Grep-underlag innan bygget:** vilka ytor använder `pl-cta-acid` och hur ser de ut i dag?
**End user:** sidans viktigaste knapp ser ut som en länk. Tredje gången i rad samma defektklass
som `reference_disconnected_control` — kontrollen finns, men når aldrig fram.
**KLART 2026-10-31 (granskningen, GRANSKNING-2026-10-31.md):** `.pl-root button.pl-cta-*` står efter
reseten och vinner på ordning. Sprängradie mätt: bara LandingPage + KaisaHero (+ /embed/kaisa).
Navets "start free" blev `pl-cta-line` med flit, så hjälten har EN fylld knapp. Mätt efteråt: en
fylld knapp per sektion i 1280 och 390 px. Obs: /embed/kaisa på carlpalmquist.com får nu en FYLLD
panelknapp efter en körning (var ofylld av misstag sedan start).

---
id: hero-url-live-taste
status: todo
priority: P1
tags: [growth, funnel, landing, kaisa, ingest, guest]
created: 2026-08-25
---
## Egen butiks-URL direkt i hjälten — "smakprov" för gäst, sen grind

Calle 2026-08-25: "tillåt folk att testa med egen URL direkt på gäst-landningssidan
i test-Kaisa. Drar in typ max 3 produkter, färg/vibe/känsla. Max 2 försök per IP och
session, sen till demo eller signup."

**Detta ÄNDRAR beslutet från 2026-08-23** ("BUTTONS ONLY på publika sidan — lägg
INTE till ett fritextfält i hjälten"). Skillnaden som gör omprövningen rimlig: det
gamla beslutet gällde fritext som måste TOLKAS (och kan falla på
`kaisa_hero_fallback`). En URL är ett entydigt fält med deterministiskt utfall.

### Det som redan finns (inget nytt behöver byggas)
- `ingest-store` har gästlana med per-IP-tak som bokförs FÖRE arbetet (888e649).
- Design-benet har TVÅ vägar: VLM (inloggningsgrindad) och **DOM-proben, som
  varken kräver konto eller kostar tokens**. Verifierat i prod 2026-08-25:
  nopong.com fick färger+typsnitt som GÄST; allbirds föll till LOGIN_REQUIRED för
  att dess DOM-probe inte hittade något användbart. "Färg, vibe och känsla" för en
  gäst är alltså redan möjligt till 0 kr.
- Funnel-vokabulären finns: `KAISA_HERO.FLOW/BUILT/CTA/FALLBACK` i activation.js,
  och FLOW har redan `via: 'chip' | 'text'` — fritext var förutsedd i eventformen.

### Att bygga
1. URL-fält i hjälten (ersätter inte chipsen — de blir exempel bredvid).
2. Server: `limit`-parameter till `ingest-store` så ett landningssidesanrop hämtar
   3 produkter i stället för 24. Billigare och snabbare — hjälten ska kännas snabb.
3. Design via DOM-proben, aldrig VLM, på den publika ytan. Faller proben → visa
   produkterna ändå med en av våra egna paletter, aldrig ett fel.
4. Tak: 2 försök per IP+session, sen grind → demo eller signup.
5. Samma funnel i demon (`/demo/onboarding` har redan fältet men ingen grind-logik
   som leder VIDARE efter försöket).

### 🔑 Öppen risk som måste lösas innan bygget
Per-IP-tak på en PUBLIK landningssida träffar delade IP:n: kontor, mobiloperatörers
NAT, konferenser. Precis Calles lanseringspublik — flera i samma nätverk kan bränna
varandras försök och mötas av en grind de inte förtjänat. Alternativ att välja
mellan: (a) sessions-/cookiebaserat tak som primärt + IP-tak bara som
missbruks-broms med mycket högre tröskel, (b) proof-of-work/turnstile i stället för
tak, (c) acceptera och gör grindtexten generös ("du har testat klart — öppna demon").

### Funnel-arbetet i stort (Calles ord: "funnel-arbete är något vi behöver fokusera på")
Egen genomlysning värd ett eget kort när det här är byggt: mät var besökaren
faktiskt tappas mellan landning → smakprov → demo/signup → första import → första
export. Vokabulären finns; det som saknas är brygg-stegen och att någon TITTAR på
siffrorna.

### Fable-beslut 2026-08-25 (mätt: 77 % av besökarna är mobila, 85 % från Facebook)
**Bygg det — men smakprovet är inte slutet på flödet, det är början på en handoff.**
- **Vad gästen får:** URL in → `ingest-store` med `limit=3` + DOM-proben (0 tokens, inget
  konto) → tre kort i sajtens färger/typsnitt + loggan, renderat i hjältens scen på < 15 s.
  Faller proben: visa produkterna i en av våra paletter, säg "jag hittade produkterna,
  färgerna får du när du är inne" — aldrig ett fel, aldrig "matchade designen" utan design.
- **CTA efter smakprovet beror på enheten:** desktop → "Öppna i editorn — utan konto"
  (`/demo/onboarding` med resultatet förifyllt, inte en tom URL-ruta igen). Mobil →
  "Skicka till min dator" (`mobile-handoff-magic-link`). Chipsen står kvar som exempel.
- **Måste mätas från dag 1** (`funnel-measure-the-middle`): `kaisa_hero_flow {via:'url'}`,
  `kaisa_hero_built {source:'live', products, designFrom:'dom'|'fallback'}`,
  `kaisa_hero_cta {action:'openEditor'|'handoff'|'signup'}`, plus fail-orsak.
- **IP-tak — rekommendation (a)+(c), (b) förberedd som strömbrytare:** sessionstak 2 försök
  (cookie/localStorage) som primär grind; IP-tak högt (30/h) som ren missbruksbroms —
  lanseringspubliken sitter på delade nät (kontor, mobiloperatörers NAT) och ska aldrig
  mötas av en grind de inte förtjänat. Grindtexten generös: "Du har provat två butiker —
  öppna demon eller skapa konto så fortsätter vi där." Turnstile (b) är gratis på vår
  stack och osynlig i managed-läge, men kostar en widget + kan blocka privacy-webbläsare;
  koppla in den bakom en feature-flag och slå på bara om loggarna visar missbruk. Kostnaden
  som skyddas är Browser Rendering-anrop i capture-site, inte tokens.
  **✅ CALLE 2026-08-25: (a)+(c), "ja vi kör".** Sessionstak 2 primärt, IP 30/h som
  missbruksbroms, generös grindtext. Turnstile byggs bakom flagga men är AV vid lansering
  — slås på först om `guest_import`-loggarna visar faktiskt missbruk.

---
id: funnel-measure-the-middle
status: done
priority: P1
tags: [growth, funnel, analytics, posthog]
created: 2026-08-25
updated: 2026-08-25
---
## ✅ BYGGT 2026-08-25 (Opus 5) — mitten av tratten är instrumenterad

**Levererat:** `FUNNEL`-vokabulären i activation.js (`guest_import`, `guest_gate`,
`produlog_onboarding_step`) · gästgrinden mäts nu i `useGuestModal.show` (shown) +
GuestSignupModal (signup/dismiss — inklusive Escape och bakgrundsklick, som annars
räknats som ingenting) · URL-importens UTFALL mäts på EN plats (`importProductsFromUrl`,
så de fyra ytorna aldrig kan driva isär) med `source` genom hela kedjan (kaisa ·
ingest-overlay · onboarding · demo-onboarding) · wizardens steg · `activation_sample_loaded`
flyttad in i `ACTIVATION` · **attributionen räddad**: `attribution.js` (ren kärna +
skal, som readinessCore) snapshottar första besöket och hängs på `activation_signup` som
både event- och person-properties. **Cookielöst läge byggt** enligt Calles beslut:
`persistence:'memory'` + autocapture av innan samtycke, ConsentBanner växlar upp till
riktig persistens vid ja och stänger av allt vid nej.
9 nya enhetstest (attribution), 276 gröna totalt, lint 0 fel, bygge grönt.

**PostHog:** dashboard **"Produlog — tratten"** (915585) med tre paneler:
tratten (N72FhUiC, host-filtrerad, 6 steg) · gästgrinden per handling+orsak (rWtBF6EZ) ·
gästimportens utfall per yta (ViU83pDa).
https://eu.posthog.com/project/140317/dashboard/915585

**⚠️ RÄTTELSE till punkt 8 (mätt, inte antaget):** "titta på 10 inspelningar" **går inte** —
session replay är AVSTÄNGT för Produlog (`disable_session_recording: true` i index.html,
med kommentaren att den delade 5k/mån-budgeten är reserverad för /forge). Det är alltså
inte en glömska utan ett medvetet val. **Calle-beslut:** slå på replay för en begränsad
period (t.ex. bara `/` + `/demo/*`, 2 veckor kring lanseringen) för att se vad de mobila
Facebook-besökarna gör under sina ~25 sekunder — eller behåll budgeten hos /forge.

**Punkt 5 (testkontofilter) kvarstår som manuellt steg:** PostHog-MCP:n exponerar ingen
project-settings-skrivning. Sätt "Filter out internal and test users" i projektets
inställningar till `$host = localhost` + Calles e-post, annars räknas egna körningar
som aktivering (augustis 2 exporter var sannolikt Calle).

---
## HISTORIK — problembeskrivningen
## Mät mitten av tratten — i dag är allt mellan landning och signup mörkt

Fable-passet 2026-08-25 mätte det som går att mäta: 294 → 58 → 26 → 0 (se prologen).
Men allt som avgör konverteringen ligger MELLAN de stegen och saknar events:

1. **Smakprov/gästimport:** `guest_import {source:'hero'|'demo-onboarding', ok, products,
   designFrom, failReason}` i `importProductsFromUrl`-vägen för gäster.
2. **Grinden:** `guest_gate {reason, action:'shown'|'signup'|'dismiss'}` i
   `useGuestModal.show` + `GuestSignupModal`. I dag vet vi inte ens hur många som ser den.
3. **Wizard-stegen** i OnboardingWizard (Renofines `onboarding_*` ligger i samma projekt —
   använd `produlog_onboarding_step {step}` så det inte blandas).
4. **Attributionen tappas i Google-OAuth-returen** (5 signups = `$direct`, 156 ms efter
   pageview). Spara `utm_*` + `document.referrer` i localStorage före `signInWithOAuth`,
   skicka som person-properties på `activation_signup`. `$initial_referring_domain` finns
   redan som person-property — använd den i insikterna tills dess.
5. **Testkontofilter:** Calles user-id + `localhost` som "internal users" i PostHog-
   projektet, annars är augustis 2 exporter "aktivering".
6. **`activation_sample_loaded`** (useWorkspaceStore.js:170) är en rå sträng utanför
   vokabulären — flytta in i `ACTIVATION`.
7. **En sparad PostHog-insikt "Produlog-tratt"** (host-filtrerad, samma steg som ovan) +
   en dashboard, så att någon faktiskt tittar. Länk in i BACKLOG-prologen.
8. **Titta på 10 inspelningar** av mobila Facebook-besökare (session replay är på): vad
   gör de på landningen under de ~25 sekunderna innan de lämnar? Billigaste insikten som
   finns; gör det innan smakprovet designas färdigt.

**✅ CALLE-BESLUT 2026-08-25: "ja vi trackar det vi kan".** Anonym, cookielös trattmätning
före samtycke — inom det ePrivacy tillåter, inte mer. Teknisk form:
- PostHog initieras i **`persistence: 'memory'`** + **`person_profiles: 'identified_only'`**
  när samtycke saknas: inga cookies, inget localStorage, ingen device-id som överlever
  fliken, ingen personprofil. Bara aggregerade händelser.
- **Bara tratt-events** i det läget (`$pageview`, `kaisa_hero_*`, `guest_import`,
  `guest_gate`), aldrig session replay, aldrig `identify`, aldrig autocapture.
- Accepterar samtycke → `opt_in_capturing()` + byt till cookie-persistens som i dag.
  Nekar → stäng av helt (nuvarande beteende består).
- **Konsekvens att vara ärlig om:** utan persistens blir varje sidladdning en ny anonym
  besökare, så flerstegs-trattar över sessioner går inte att mäta på den datan. Vi får
  volym per steg och per enhet — vilket är exakt det vi saknar i dag — men inte
  personbunden konvertering. Uppdatera integritetspolicyn med den formuleringen.

---
id: mobile-handoff-magic-link
status: todo
priority: P1
tags: [growth, funnel, mobile, auth, kaisa]
created: 2026-08-25
---
## Brygga 1: "Skicka till min dator" — mobilbesökarens CTA är inte "registrera dig"

77 % av besökarna kommer på mobil, från Facebook-appen. Produkten är en desktop-editor.
Gårdagens mobilpass gjorde landningen och onboardingen användbara på telefon, men den
ärliga sanningen är att ingen bygger en katalog på en iPhone i Facebooks webbläsare — hen
ska få ett WOW på 15 sekunder och en enda gest för att fortsätta där arbetet går att göra.

**Gesten:** efter smakprovet (`hero-url-live-taste`) visas på mobil EN knapp: "Skicka till
min dator" → e-postfält → Supabase `signInWithOtp` (magic link, `shouldCreateUser: true`).
Det skapar kontot utan lösenordsformulär, och länken öppnas på datorn i det inloggade
läget med gästens smakprov redan adopterat (`guest-claim-on-signup`). Mejlet är
transaktionellt (Resend finns): "Här är din katalog-start för <butik> — öppna på datorn".
Kvitto på mobilen säger vad som HÄNDE: "Skickat till x@y.se. Öppna mejlet på datorn."

**Mäts:** `kaisa_hero_cta {action:'handoff'}` → `activation_signup {method:'magiclink',
device:'mobile'}` → första `$pageview` på desktop med samma person. Tratt-steget som i dag
inte existerar.

**⚠️ Premiss som faller på första testet om den inte hanteras (Fable 2026-08-25):**
länken begärs på MOBILEN och öppnas på DATORN = två olika webbläsare. Supabase magic link
i **PKCE-flödet kräver samma webbläsare** (code_verifier ligger i den som begärde) → länken
på datorn ger "invalid flow state". Bygg därför handoffen med **`verifyOtp({ type:
'magiclink', token_hash })`** via `{{ .TokenHash }}` i mejlmallen (egen redirect-sida som
verifierar), ELLER 6-siffrig e-postkod (`{{ .Token }}`) som skrivs in på datorn. Testa
uttryckligen: begär på iPhone, öppna på Mac. Gästadoptionen (`guest-claim-on-signup`) måste
då också hämta gästens state från **mobilen**, inte från datorns localStorage → gästens
smakprov skickas med i handoff-anropet (server-side `handoff_drafts`-rad, TTL 24 h) och
adopteras på datorn efter verifiering. Det är en rad i Supabase, inte en ny motor.

**Upptäckt (plg-grind):** Yta: hjältens scen efter smakprov + `/demo/*` på mobil (ersätter
"Registrera för att spara" när `$device_type === 'Mobile'`). Gest: "Skicka till min dator".
Tänds när: smakprov klart && mobil. Mäts: ovan.

---
id: guest-claim-on-signup
status: done
priority: P1
tags: [growth, funnel, guest, auth, bugfix]
created: 2026-08-25
updated: 2026-08-25
---
## ✅ BYGGT 2026-08-25 (Opus 5) — gästens arbete följer med in i kontot

**Mätt först, och premissen i kortet var delvis fel:** gästens arbete FANNS redan på disk.
I demo-kontext returnerar `getActiveWorkspaceId()` null, så stores persisterar till de
OPREFIXADE basnycklarna (`produlog-data` m.fl.). Det var alltså inte "sparas bara i
minnet" — det var föräldralöst: kontot får en egen `ws-<team>-`-nyckel och de gamla
nycklarna lästes aldrig igen.

**Levererat:** `src/lib/guestClaim.js` — `markGuestWork` (sätts BARA när gästen kör
`importData`, dvs tar in EGNA produkter; demo-seeds hydrerar via setState och markeras
aldrig) + `claimGuestWorkspace` som adopterar tabell, katalogdesign och varumärkes-
identitet genom PUBLIKA store-actions (`importData`, `loadCatalogState`, `setField`,
`setBrandColors`, `setBrandLogo`) — skyddsräcke 1 hållet, ingen parallell datamodell.
Kopplat i AuthGuard på nytt konto, men **fördröjt tills workspace-id:t finns** (annars
hade claimen skrivit tillbaka i samma gästnycklar den just läste). Kvitto som event
(`produlog:guest-claimed` + `guest_claim` i PostHog) med vad som FAKTISKT flyttades.

**Två gränser som är själva poängen:** loggan fyller bara TOM ruta, och bara en
kort vitlista identitetsfält bärs över — demo-seedens `contactEmail`/`vatNumber` ska
aldrig hamna i någons riktiga konto (samma läcka som `loadSeedProfile` fick fixa).
Sandlådan går ut efter 24 h och claimas bara EN gång.

**Copy:** gästgrinden visar raden "Dina importerade produkter, färger och logotyp följer
med" — men BARA när det finns något att bära över. Ett löfte vi kan hålla, aldrig en
generisk tröst.

**9 nya enhetstest** (299 gröna totalt) som spikar båda felriktningarna: claima för lite
(förlorad import) och claima för mycket (seed-identitet i riktigt konto).

**Kvar:** ingen toast efter claimen — datat syns bara. Eventet finns för den som vill
lägga kvittot på en yta senare.

---
## HISTORIK
## Brygga 2: gästens arbetsyta ska överleva registreringen — annars är grinden en fälla

Cowork pass 2 mätte: "Butiksimport i demo försvinner vid nästa navigering". Pass 1:
"Registrera för att spara kastar bort arbetet" (navigeringen fixad, men datat?). Fable-
passet läste koden: gästgrinden är 100 % hård (`usePersist.gate` → `GUEST_GATED`), och
det finns ingen adoptionsväg — `enterGuestMode` bygger en sandlåda, `SIGNED_IN` bygger en
ny tom arbetsyta. Så flödet "importera min butik som gäst → registrera" slutar i en tom
tabell. Det är det värsta stället i tratten att förlora någon: hen har just sett sitt
varumärke i en katalog och blir belönad med noll.

**Bygg:** (1) gästens state (rader, documentStyles, brandColors, logga, coverObjects)
persisteras i localStorage under `pl-guest-workspace` vid varje ändring — inte bara i
minnet. (2) På första `SIGNED_IN` för ett NYTT konto (samma 120 s-vakt som
`activation_signup`): `claimGuestWorkspace()` läser nyckeln, skapar katalogen i kontot
via befintliga publika store-actions (skyddsräcke 1: additivt), raderar nyckeln, visar
kvittot "Din butik följde med". (3) Grindtexten byter från "Registrera för att spara" till
"Skapa konto — allt du gjort följer med". (4) Samma adoption på magic-link-returen.

**Mäts:** `guest_claim {rows, hadDesign, hadLogo}` direkt efter `activation_signup`.

---
id: first-share-as-activation
status: doing
priority: P2
tags: [growth, funnel, share, export, kaisa]
created: 2026-08-25
---
## ⏳ HALVT 2026-08-25 (Opus 5) — delningen är nu det som föreslås, men INGET byggs automatiskt

**Gjort:** `share-link` ligger i förmågeregistret med HÖGST prioritet på katalogytan och
tänds på `designTouched && !milestones.firstShareAt` — alltså exakt "har byggt men aldrig
delat". Verifierat live: kortet syns, knappen öppnar delningsdialogen, milstolpen
`firstShareAt` sätts vid publicering och släcker kortet för gott. `firstExportAt` och
`firstImportAt` sätts också.

**MEDVETET INTE GJORT — auto-körning av dirigenten efter import.** Kortet föreslog att
dirigenten skulle bygga katalogen automatiskt och navigera dit. Det bryter mot projektets
egen regel (CLAUDE.md/SIL): **agenter FÖRESLÅR alltid, applicerar aldrig auto.** Att skriva
om någons katalogdesign utan att hen bett om det är samma klass av övertramp som en tyst
refaktor. Implementeringen är i stället `build-catalog`-posten i registret: den NAMNGER
nästa steg när produkter finns och designen är orörd, och användaren väljer.

**Kvar:** PDF-knappen är inte nedtonad till sekundär före första delningen, och
PDF-tystnaden (Cowork-fyndet) är inte fixad.

---
## HISTORIK
## Brygga 3: efter första import → katalogen byggd → DELA-länk som första export

Mätt: 1 import → 0 export på 90 dagar. Efter import landar användaren i TABELLEN, inte i
katalogen; dirigent-erbjudandet (proactive.js check 0) visas bara om hen öppnar Kaisa med
tom tråd, vilket ingen gör. PDF-exporten har en bekräftelsegrind, kostar Browser Rendering
och "tystnar" (Cowork pass 1). Delningslänken är gratis, omedelbar, fungerar på mobil och
är den enda virala loopen vi har (mottagaren ser katalogen).

**Bygg:** (1) direkt efter `activation_data_imported` på ett konto utan `designTouched`:
kör dirigenten (`generateCatalog` över befintliga muskler, ångerbart) och navigera till
`/catalog` med kvittot "Katalogen är byggd av dina N produkter — Ångra". (2) I katalogens
appbar: "Dela" primär, "PDF" sekundär tills `milestones.firstShareAt` finns. (3) Nordstjärnan
för lanseringstratten = `activation_first_share`; `activation_first_export` blir milstolpe
två. (4) Fixa PDF-tystnaden i samma slag (Cowork-kortet).

**Upptäckt (plg-grind):** Yta: katalogens tomma högerspalt + Kaisa. Gest: "Dela som länk".
Tänds när: `designTouched && !milestones.firstShareAt`. Mäts: `plg_card
{capability:'share-link'}` → `activation_first_share`.

---
id: store-url-visibility
status: done
priority: P1
tags: [growth, ingest, onboarding, landing, kaisa]
created: 2026-08-25
---
## ✅ BYGGD OCH VERIFIERAD 2026-08-25 — butiks-URL:en syns på alla fyra ytor

Motorn (`integrations-store-url-import`) var byggd men OSYNLIG: den enda ytan som
erbjöd den var gäst-onboardingen, och där låg den som ett "eller" under CSV-släppet.
Calle: "det är en mäktig funktion som förtjänar mycket synlighet — URL hade varit
mer imponerande på en bredare, icke-Excel-älskande marknad."

Commits: 1c9ffc0 (en hjärna) · 47c66ce (Kaisa + paste) · 2326187 (verktyget) · den här (publikt).

**Fyra ytor + planens tre beslut**
- **En primitiv, inte fyra.** `importProductsFromUrl` i feedImport.js äger kaskaden
  feed↔butik. Låg tidigare inne i OnboardingWizard.fetchFeed.
- **B1** `classifyUrl` ger tre intents med `ingestBoth` primär → fixar Kaisa i
  gästdemon, Kaisa i produkten och paste-i-verktyget på en gång. URL-ingestBoth
  hämtar produkter + stil PARALLELLT.
- **B2** gäst får butikens namn på omslaget; inloggad rörs ALDRIG.
- **B3** hero-CTA:n "prova med din riktiga butik — utan konto" → `/demo/onboarding`.
- Verktyget: `ImportFromUrlDialog` + CSV-menyn leder med butiken + onrampens primärknapp.
- Publikt: rubriken "Spreadsheet in." → **"Your shop in."**, ny första feature-post,
  gäst-flödets rubrik "Kalkylark in" → "Din butik in" och URL-fältet FÖRE CSV-släppet.
  Feature-gridet fylldes till 12 (3×4) och tål nu vilket antal som helst.

**🔑 Tre buggar som verifieringen hittade, alla äldre än kortet**
1. Kvittot skrev "och matchade designen" så fort rader fanns — även när stil-benet
   föll. Gällde PDF-vägen lika mycket. Formuleringen bor nu i `ingestReceipt`, delad
   av båda ytorna, och läser `designApplied` — inte radantalet.
2. Kolumndoktorns valutaväljare erbjöd fyra koder medan detekteringen kan tio: en
   australisk Woo-butik visade "8.95 AUD" bredvid väljarens "kr". Listan bor nu
   bredvid mönstret (`CURRENCY_CHOICES`).
3. `Bild` och `Fler bilder` delade rollen "Huvudbild". KNOWN_TYPES bär nu rollen,
   inte bara typen — `Fler bilder` = `angle`.
4. **Bara synlig i PROD** (stil-benet är en CF-funktion som saknas lokalt): en gäst
   som valde "Båda" fick tabellen UTBYTT — omslaget sa Allbirds, 14 sidor — och ett
   kvitto som sa "Logga in". Tyst dataändring med ett kvitto som påstod att inget
   hänt. Rotorsak var min egen gren: de två benen har olika grindar (produkter =
   gästlana, stil = inloggning), och jag behandlade båda som samma stopp. Nu är bara
   produktbenets grind ett äkta stopp; annars kvitteras det som hände plus "Logga in
   för att matcha stilen också", med knappen kvar. Fixat i 48bc14a.

**Verifierat i prod (48bc14a):** hjälten, hero-CTA:n → /demo/onboarding, valkortets
tre knappar, "Båda" med stil (nopong: kvitto + Ångra) och utan stil (allbirds: ärligt
kvitto + Logga in), och gästens omslag som säger ALLBIRDS.

**Vakter:** 32 nya unit-test (feedImport, classifyDrop/ingestReceipt, columnReview)
+ 3 Playwright-test som vaktar SYNLIGHETEN på de tre ytorna. Dörrordningen,
gäst-guarden och båda doktor-fixarna mutations-verifierade.

**Rest:** onrampens knapp och DataStep-texten är inte drivna live — de kräver en
inloggad session och debug-Chrome saknar en.

---
id: integrations-store-url-import
status: done
priority: P1
tags: [agent-proposed, growth, integration, ingest, demo]
created: 2026-08-25
---
## ✅ BYGGD OCH LIVE 2026-08-25 (e4deee6) — "Klistra in din BUTIKS-URL"
`ingest-store` v4 deployad. Verifierat live: allbirds 24/50 (shopify, 420ms),
gymshark 24/50, nudiejeans 23/321 (jsonld), sandqvist 10/10 (startsideskörd).
Kaskaden blev FYRA steg, inte tre: robots.txt-utpekad sitemap lades till (tekla.com
har ingen /sitemap.xml men deklarerar sin egen sökväg), och startsideskörd som sista
utväg (räddade sandqvist).

**ICP-KORRIGERING FRÅN CALLE 2026-08-25 — mitt fynd nedan var rätt mätning på fel
urval.** Jag mätte ETABLERADE svenska premium-brands (Centra) och drog slutsatsen att
ICP:n inte kör Shopify. De etablerade har redan designers och är inte ICP:n; ICP:n är
de mindre Shopify-aspiranterna som vill lansera sig. Båda dörrarna är huvudvägar.

**Fyra fel mätningen avslöjade, alla fixade:** (1) SSRF — `file:///etc/passwd` blev
`https://file` och passerade grinden; (2) taket räknade FRAMGÅNGAR, inte arbete, så
misslyckade anrop gav ~30 hämtningar gratis och obegränsat; (3) valutan härleddes ur
kolumnNAMNET som ingen källa sätter → allbirds renderades "140 kr" (gällde feed-vägen
också); (4) entitetstabellen kunde fem namn, butiksbeskrivningar är HTML.

**Medvetet EJ byggt:** OpenGraph-fallback för JS-renderade butiker (happysocks m.fl.).
Mätt: ger titel + bild men INGET pris. En katalog utan priser är inte värd koden —
de hänvisas till feed-dörren, som har högre tak.

**Kvar som egna kort:** Shopify custom app-token (full upplösning + varianter för
inloggade, `integrations-shopify-token`), WooCommerce Store API är byggd men OVERIFIERAD
mot en riktig Woo-butik, och `safeFetchText` bör ersätta ingest-feeds inlinade kopia
av samma hämtningslogik (två kopior driver isär).

### Ursprungligt kort (bevarat)
## "Klistra in din BUTIKS-URL" — produkter ur vilken e-handel som helst, utan feed
Calles ord 2026-08-25: "vilken e-com som helst där vi gör en snygg mockup … som vår
stil-URL-import fast för själva produkterna också." Feed-dörren (LIVE i dag, gästväg
inkl.) kräver att handlaren VET var sin feed-URL är. Den här dörren kräver bara
butikens adress — samma gest som brand-ingesten redan har för utseendet.

**MÄTT MOT RIKTIGA BUTIKER 2026-08-25, inte antaget.** Tre dörrar, i kaskad:

1. **Shopify `/products.json`** — publik, ingen auth, ger ALLT: titel, vendor,
   product_type, tags, body_html, varianter (sku/price/compare_at_price/available),
   och **5 bilder i full upplösning** per produkt. Verifierat på allbirds.com (200,
   komplett JSON). MEN: gymshark.com ger 403 (botskydd), och det går att stänga av.
   Så: en snabbväg, inte en garanti.

2. **WooCommerce Store API** `/wp-json/wc/store/v1/products` — publik, ingen auth.
   Inte verifierad mot en riktig butik ännu (mina två gissningar var inte Woo).

3. **UNIVERSELL: sitemap → produkt-URL:er → JSON-LD `Product`.** Plattformsoberoende.
   Verifierat på nudiejeans.com: `/sitemap.xml` → `/sitemap/products.xml` → produktsida
   med `application/ld+json` som gav **name, sku, brand, image, price, priceCurrency,
   description** — exakt fälten Calle räknade upp. Kostar EN hämtning per produkt, så
   ett tak (t.ex. 24 produkter) är ett designbeslut — och rätt för en mockup.

🔑 **Det viktigaste fyndet gällde ICP:n, inte tekniken.** Jag gissade att svenska
premium-varumärken körde Shopify. Fel: idealofsweden, axelarigato, nudiejeans och
happysocks kör alla **Centra** (svensk headless-plattform), tekla/sandqvist något
tredje. Ingen av dem har `/products.json`. Hade jag byggt "Shopify-dörren" först hade
den missat hela det svenska premium-segmentet Produlog siktar på. **Kaskadens
universella steg (3) är alltså inte fallbacken — det är huvudvägen för vår ICP.**
Shopify-genvägen är bonusen som ger fler bilder när den finns.

**Arkitektur (additiv, återanvänder allt som finns):**
- Ny edge-funktion `ingest-store` (eller ett `mode` i `ingest-feed`): tar en butiks-URL,
  kör kaskaden server-side (CORS + SSRF, samma grindar som ingest-feed: `isSafeFeedURL`
  per hopp, byte-budget, timeout), returnerar `records[]` i EN normaliserad form.
- Klienten: `records → tableFromRecords → typeTable → applyKnownTypes` — exakt samma
  kedja som feeden. Ny adapter `sourceAdapters/storeProducts.js` är bara en fältmappning
  (JSON-LD/Shopify-fält → samma svenska kolumnnamn som googleFeed.FIELD_LABELS, så
  KNOWN_TYPES och namnkanon fungerar utan ändring).
- Gästlanan: samma `guest_key`-mätning, men LÄGRE tak (varje anrop kan bli 25 hämtningar).
- UI: fältet i generate-flödet tar redan en URL. Skillnaden syns i kvittot:
  "24 produkter hämtade från nudiejeans.com · Centra". Kör brand-ingesten (utseendet)
  parallellt på samma URL → mockupen får både produkter OCH varumärkets look i EN gest.
  Det är "en snygg mockup av vad du KAN bygga" — hela säljargumentet på en URL.

**Medvetna begränsningar att skriva in i UI:t, inte gömma:** botskydd (403) ger ett
begripligt besked + hänvisning till feed-dörren; taket säger "de första 24 av N";
varianter viks ihop till en rad per produkt i mockupen (feed-kortets öppna fråga).

Estimat: Medel (kaskaden + normaliseringen). Sömmen i buildCatalogPlan är redan bevisad
av feed-dörren. Rekommendation: bygg steg 3 FÖRST (universellt, träffar ICP:n), Shopify-
genvägen som andra skiva.

---
id: ingest-headless-storefronts
status: todo
priority: P2
tags: [ingest, integration, limitation]
created: 2026-08-25
---
## Headless/JS-renderade butiker går inte att läsa utan webbläsare
**MÄTT 2026-11-03 (Opus):** nav-länk → renderad listningssida → produktkort ger vanbruun 51 produkter (namn, pris, bild) i Chrome, utan JSON-LD och utan att förstå deras tre JSON-filer. Det gör agentläsaren (`ingest-network-door-vanbruun` nivå 3) onödig för vanbruun. Se `ingest-brand-book-floor` för formbeslutet; de två korten byggs som ett.
MÄTT UTFALL 2026-08-25 på 16 riktiga butiker: **12 lyckades, 4 föll — och alla
fyra av samma skäl.**

Lyckades (12):
- Shopify (7): allbirds, gymshark, velasca, lazyoaf, magicspoon, pangaia, drinkolipop
- WooCommerce (2): nopong (AUD), smilebrilliant
- JSON-LD (3): nudiejeans (Centra), landyachtz, sandqvist (via startsideskörd)

Föll (4): troubadourgoods, bellroy, happysocks, rootscience. Alla är headless /
klientrenderade storefronts: HTML:en som servern skickar innehåller varken
produktdata eller JSON-LD, den fylls i av JavaScript i webbläsaren.
troubadourgoods är extra lärorik — dess `/products.json` svarar **200 med HTML**
(SPA-catch-all på Vercel), alltså samma "200 betyder inte innehåll"-fälla som
landyachtz Store API. Kaskaden klarade båda, men bara för att den validerar
formen och inte statuskoden.

**Vi HAR verktyget redan:** CF Browser Rendering, som `capture-site` och
`render-pdf` använder. En femte dörr vore "rendera sidan och läs den då".

MEN: den är dyr (en riktig webbläsare per sida × 24 sidor), har låg
samtidighetsgräns (429 "Unable to create new browser" vid snabba anrop, se
capture-site-kortet) och skulle behöva ett eget, mycket lägre tak. Att köra den
för GÄSTER är antagligen fel affär.

FÖRSLAG att pröva i ordning, billigast först:
1. Rendera bara ETT prov (1-2 sidor) för att avgöra om det är värt mer — och säg
   till användaren "din butik behöver några sekunder till".
2. Bara för INLOGGADE, aldrig gäster. Gästen får dagens besked som pekar på
   feed-dörren (som har högre tak och läser samma butiker fint).
3. ⛔ Shopify-headless-genvägen (leta butikens `myshopify.com`-domän och fråga
   DEN i stället) — **PRÖVAD 2026-08-25 OCH FUNGERAR INTE.** troubadourgoods
   exponerar ingen myshopify-domän i sin HTML, och dess `meta.json` svarar också
   med HTML. Idén var min egen och är avfärdad; jaga den inte igen. Det som
   återstår är alltså faktiskt webbläsar-rendering (1 eller 2 ovan).

**SPEC 2026-11-03:** `specs/universell-butiksdorr-2026-11-03.md` §4 placerar det här kortet som
steg 3 + 3b + 3c: EN webbläsarsession per import (start + 1 produktsida + 1 kollektionssida)
som ger golvet, klassdetektionen och nätverksinspelningen på en gång; 3b känner igen
standard-API:er i inspelningen (Storefront GraphQL, Algolia, Centra), 3c renderar upp till 12
produktsidor för INLOGGADE. Gästpolicyn ändras: gästen får sessionen (tak 2 per IP och dygn),
inte produktrenderingen. Byggs efter `ingest-brand-book-floor` och mäts mot `ingest-shell-store-panel`.

**MÄTT IGEN 2026-11-03 på vanbruun.com (Centra, egen headless):** även RENDERAD i Chrome bär
produktsidan ingen Product-JSON-LD (bara Organization). Det som finns efter hydrering är `<h1>`,
"10 800 SEK" i brödtexten och tre stora bilder under `__media-service/`. Dörr 4 kan alltså INTE
vara "rendera och kör `extractJsonLdProducts`"; den måste läsa DOM:en: h1 → namn, första
valuta-träff i synlig text nära h1 → pris, bilder > 400 px sorterade på yta → bild, `document.title`
som reserv. Samma `pageFallbacks`-idé, fast mot den renderade sidan. Kostnadsdesign som står kvar:
rendera ETT prov först (5 s), och bara om provet bär h1 + pris säg "din butik behöver en minut
till" och rendera upp till 12 för INLOGGADE. Gästen får det ärliga svaret i kortet
`ingest-store-shell-honest-answer`. ⛔ "Föreslå en undersida" är mätt falskt samma dag: servern
kapar sökvägen, och ingen av vanbruuns sidor (start, kategori, produkt) bär läsbar data.

75 % täckning utan webbläsare är redan högt nog för att dörren ska bära; det här
kortet är för att komma från 75 % till ~90 %, inte för att laga något trasigt.

---
id: ingest-safefetch-consolidation
status: todo
priority: P2
tags: [refactor, security, ingest]
created: 2026-08-25
---
## Två kopior av samma hämtningslogik (SSRF + byte-budget + timeout)
`ingest-store` fick `_shared/safeFetch.ts` — SSRF-grind per omdirigeringshopp,
byte-budget under läsning, timeout. `ingest-feed` har SAMMA logik inlinad i sin
index.ts sedan tidigare. Den lämnades medvetet orörd (den är bevisad i prod och
skulle inte röras i samma commit som en ny funktion), men två kopior av en
SÄKERHETSregel är precis den klass som redan kostat fyra gånger i det här
projektet — och här är konsekvensen av drift att en grind tyst blir svagare i
en av vägarna.

Skillnader som redan finns mellan kopiorna, och som visar hur snabbt det går:
- safeFetch skickar en webbläsarlik `user-agent`. Det var inte kosmetika: med
  den plockade gymshark.com:s Shopify-dörr upp 24 produkter, utan den gav samma
  butik 403. ingest-feed skickar fortfarande `Produlog-feed-import/1` och skulle
  alltså nekas av samma butik.
- safeFetch tar det den hunnit läsa när byte-taket slår i (sidhuvudet räcker för
  JSON-LD); ingest-feed avbryter med 413. Båda är rätt för sin källa, men det är
  ett medvetet val som ska stå skrivet, inte en slump.

FÖRSLAG: låt ingest-feed använda safeFetchText med ett `onOverBudget: 'fail'`-läge
så 413-beteendet bevaras exakt. Verifiera mot en riktig feed FÖRE och EFTER
(samma feed, samma svar) — feed-dörren är live och får inte tappa något.

Släkt: `integrations-store-url-import` (byggde safeFetch), `integrations-feed-import`.

---
id: integrations-woo-unverified
status: done
priority: P3
tags: [integration, ingest, verify]
created: 2026-08-25
---
## ✅ VERIFIERAD 2026-08-25 — Woo-dörren bevisad mot riktiga butiker
Calles poäng: "det är väl bara att googla på best woocommerce stores". Rätt, och
lathet av mig att lämna den otestad. Fem riktiga Woo-butiker fingeravtryckta
(landyachtz, nopong, bamford, smilebrilliant, rootscience — alla med öppet Store API).

**nopong.com gick in som `woocommerce`, 24/50 produkter.** Alla mina
dokumentations-antaganden bekräftades av verkligheten: `prices.price` = "895" med
`currency_minor_unit: 2` → 8.95 AUD, `sku`, `is_in_stock`, `categories[0].name`.
Svaret sparat som `tests/fixtures/store/woo-products.json` och testat (3 nya test).

🔑 **Fyndet som är värt mer än verifieringen:** landyachtz.com svarar **200 OK på
Store API:t med en kropp på TRE BYTES** — bara en UTF-8 BOM, ingen JSON. Kaskaden
gjorde rätt av sig själv (parsningen föll → JSON-LD-dörren → 24 produkter), men det
spikar en regel: "200 OK" får aldrig betyda "lita på innehållet". Fastspikat i test
så ingen "förenklar" bort looksLikeWooPayload-kontrollen.

### Ursprungligt kort (bevarat)
## WooCommerce Store API-dörren är BYGGD men aldrig bevisad mot en riktig butik
`ingest-store` prövar `/wp-json/wc/store/v1/products` som dörr 2, och adaptern
(`wooRecord`) hanterar Store API:ns minor-unit-priser. Men jag har ALDRIG sett
den svara: mina två gissningar på Woo-butiker (barebones.com, sandqvist.com) var
inte Woo, och sandqvist gick in via startsideskörden i stället.

Koden är alltså otestad mot verkligheten, och veckans mönster säger vad det
brukar betyda: `minor_unit`-omräkningen, `is_in_stock`-fältet och
`categories[0].name` är alla antaganden från dokumentationen, inte mätningar.

GÖR: hitta en riktig Woo-butik (WordPress + WooCommerce, kolla `wp-content` i
HTML:en), kör den genom dörren, och spara svaret som fixtur i
`tests/fixtures/store/` precis som shopify-products.json — så testet mäter
verkligheten och inte mina antaganden.

---
id: integrations-feed-import
status: todo
priority: P2
tags: [agent-proposed, growth, integration, ingest]
created: 2026-08-25
---
## Google Shopping-feed som import ("klistra in din feed-URL")
Ur `specs/integrations-strategi-2026-08.md` (PA-sessionen 2026-08-24), punkt 1.
Varje handlare som annonserar på Google/Meta har redan en produktfeed (XML/TSV enligt
Merchant-specen) med titlar, beskrivningar, priser, bild-URL:er och varianter. EN parser
täcker Shopify, Woo, Wix, Squarespace m.fl. utan auth och utan godkännande.

**PA:s bärande antagande PRÖVAT MOT KODEN — det håller.** `buildCatalogPlan` tar redan
`{ csv, headers, rows, vibe, brandProfile }` och accepterar färdigtypade `headers`+`rows`
rakt av, med noll store-beroende; `applyCatalogPlan` är den enda som skriver. En adapter
är alltså bokstavligen `feed → { headers, rows }`. Sömmen finns, den behöver inte byggas.

**Men byggkostnaden i dokumentet ("Låg") är för låg, av två skäl som mätningen visade:**
1. **CORS.** Webbläsaren får inte hämta en godtycklig handlar-feed. Det här kräver en
   server-sida, alltså en edge-funktion — inte en ren klient-parser.
2. **SSRF.** "Användaren klistrar in en URL som vi hämtar" är exakt den ytan vi härdade
   två gånger den här veckan (render-pdf 08-25, capture-site). Grinden finns att
   återanvända i `supabase/functions/_shared/guards.js` (`isSafeRemoteImageURL`), men den
   måste med i estimatet. Realistiskt **Medel**, inte Låg.
3. Feedar är ofta tiotusentals rader medan hela nuvarande vägen antar en fil en människa
   laddat upp. Ett tak/paginering är ett designbeslut, inte en detalj.

**Dokumentets brasklapp är däremot för PESSIMISTISK:** den varnar för att feed-bilder bara
är URL:er. `images-as-roles-url-citizens` (P1b) är **done** — URL-bilder ÄR redan
library-citizens med samma metadata-shape. Feedens bild-URL:er landar alltså som riktiga
bilder utan nytt arbete. Det stärker punkten relativt dokumentets egen text.

Öppen fråga till Calle: tak för antal produkter, och om varianter ska bli egna rader eller
vikas ihop (påverkar `inferColumnTypes` och kategorihärledningen).

---
id: integrations-shopify-token
status: todo
priority: P2
tags: [agent-proposed, growth, integration, ingest]
created: 2026-08-25
---
## Shopify-import via custom app-token
Ur `specs/integrations-strategi-2026-08.md`, punkt 2. Handlaren skapar en custom app i sin
egen admin (Settings → Apps → Develop apps), ger `read_products` och klistrar in
Admin API-token. **Noll Shopify-godkännande i det spåret** — app-store-granskningen är ett
senare, separat kort (punkt 8) och tas när custom-app-spåret gett betalande kunder.

Delar adapter-söm med `integrations-feed-import`: samma `→ { headers, rows }` in i
`buildCatalogPlan`. Ger bilder i FULL upplösning, vilket feed-spåret inte gör — det är den
verkliga skillnaden mellan de två, inte plattformstäckningen.

Ligger redan i CLAUDE.md:s strategiska riktning ("paketera som MCP/Shopify-app").

Att tänka på: en token som klistras in är en hemlighet som ska lagras. Var den bor
(user_data vs egen tabell med RLS) är ett säkerhetsbeslut som ska tas FÖRE bygget, inte
efter — jfr veckans fynd att klientens login-gate inte var en grind.

---
id: integrations-feed-export
status: todo
priority: P3
tags: [agent-proposed, growth, integration, retention]
created: 2026-08-25
---
## Feed-EXPORT: katalogen blir kundens Merchant/Meta-feed
Ur `specs/integrations-strategi-2026-08.md`, punkt 5.

⚠️ **JAG FLYTTAR NER DEN UR FÖRSTA VÅGEN, och skälet är arkitektoniskt.** Dokumentet
grupperar den med punkt 1+2 för att de "delar samma adapter mot buildCatalogPlan". Det
stämmer inte: export går åt MOTSATT håll och rör aldrig `buildCatalogPlan`. Merchant
Center HÄMTAR dessutom en URL på schema, så det krävs en publik, stabil, server-serverad
endpoint — vilket är **delningslänks-infrastrukturen** (`shared_catalogs` + `share_events`
finns i prod), inte importsömmen. Annan söm, annan risk, annat bygge.

Värdet i dokumentet står kvar: Produlog blir produktdatans nav i stället för en utskrift,
vilket höjer bytkostnaden. Men det är retention, inte förvärv, och det ska inte konkurrera
med de två som faktiskt sänker tid-till-värde.

Bygg efter att minst en av importvägarna bevisat sig.

---
id: integrations-mcp-server
status: done
priority: P3
tags: [agent-proposed, growth, integration, mcp, idea]
created: 2026-08-25
---
## MCP-server: "generera katalog" som verktyg
Ur `specs/integrations-strategi-2026-08.md`, punkt 6. Medvetet UTANFÖR första vågen —
growth-värdet är spekulativt — men billigt och strategiskt redan förankrat i CLAUDE.md.

Kodläget stöder påståendet: `buildCatalogPlan` är dokumenterad som "huvudlös/ren från
start… exakt samma kärna återanvänds av Fas 5 (MCP/Shopify-app) server-side", och
`applyCatalogPlan` är den enda biten som rör stores. En MCP-server behöver alltså inte
någon ny kärna, bara ett tunt skal.

**ERSATT 2026-09-03 av Fable-domen** `specs/mcp-server-2026-09.md`: idén är nu en
arkitektur mätt mot källkoden. Fyra av fem bitar kör redan server-side i prod; den enda
saknade är en ren `planToSnapshot()`. Exekveringen bor i tre nya kort: `mcp-plan-to-
snapshot` → `mcp-endpoint-v1` → `mcp-claim-gesture`. Det här kortet stängs som idé.

Dokumentets sidopoäng är värd att notera: det är den bästa berättelsen utåt (jobbsök,
LinkedIn) av allt på listan.

---
id: feed-import-guest-reachable
status: todo
priority: P2
tags: [agent-proposed, growth, integration, activation]
created: 2026-08-25
---
## Feed-dörren är inte nåbar för en gäst — det underminerar hela growth-argumentet
Mätt 2026-08-25, inte gissat: `demoMode` tvingar `OnboardingWizard` till
generate-flödet (`mode = 'generate'`), så `DataStep` — där feed-dörren bor — visas
aldrig i `/demo`. Den inloggade vägen har alltid en session, så `needsSignup`-grenen
i `src/lib/feedImport.js` är i praktiken död kod.

Konsekvens: dörren hjälper bara den som REDAN registrerat sig. Påståendet i
`specs/integrations-strategi-2026-08.md` att feed-importen gör demon självsäljande
håller alltså inte i nuvarande form — intaget sänker tid-till-värde för befintliga
användare, men skaffar inga.

Två vägar, båda kräver Calles beslut:
1. **Egen feed-ingång i generate-flödet.** Starkast: gästen klistrar in sin feed och
   SER sin egen katalog byggas före registrering. Men `ingest-feed` kräver ett riktigt
   `sub`, så antingen en gästväg med eget (hårdare) tak, eller bygg katalogen först
   och låt registreringsgrinden möta vid SPARA.
2. **Delbar demolänk med förifylld exempelfeed** — billigare, svagare.

Distinkt från `integrations-feed-import` (som är byggd och live).

---
## ▶ DESIGN-HANDOFF 2026-08-25 → dynamiska mallmodeller

Beslutsunderlaget: `specs/omslagsmodell-2026-08.md` (mätt 2026-08-26, inte läst ur handoffen).
Kärnfyndet: 7 av 11 kompositioner kräver **ingen** ny primitiv, 4 gör det — men det som
faktiskt blockerar är inte formen, det är att varje färg i dag är en literal hex i stället för
en slot-referens. **Slots före former.** Grind 4 (smaken) är Calles i varje kort nedan.

---
id: cover-slots-in-documentstyles
status: todo
priority: P1
tags: [catalog, cover, design-handoff, tokens]
created: 2026-08-26
---
## Slot-lagret: fyra färgreferenser som löses vid rendering, inte vid applicering

Blockerar allt annat i handoffen. Varje färg på ett cover-objekt skrivs i dag som literal hex
vid appliceringstillfället; handoffens objekt refererar `var(--accent)` och löses vid
rendering. Utan den skillnaden kan ett palettbyte inte färga om en komposition, "URL → hela
katalogen" har ingenting att propagera, och `themeExport` har inget att exportera.

**Att bygga**
1. ~~Deklarera `accentColor` i `defaultDocumentStyles`.~~ ❌ **FEL, rättat 2026-08-26.**
   Premissen stämde (den skrivs av `paletteMapping.js:163` men saknas i defaults) —
   slutsatsen gjorde det inte. `ds.accentColor` LÄSES på sex ställen, **alla** som led i en
   `|| fallback`-kedja (`ds.eyebrowColor || ds.accentColor || ds.headingColor`,
   `ds.accentColor || ds.borderColor`, `ds.accentColor || ruleColor` …). Ett hårt default hade
   tagit över från fallbacken och ändrat rendering i VARJE befintlig katalog som i dag faller
   igenom — precis vad skyddsräcke 1 förbjuder. Slotarna **härleds** i stället, utan att någonsin
   skriva till documentStyles.
2. ✅ **KLAR 2026-08-26** — `src/lib/colorSlots.js`: `slotColor(ds, slot)` speglar exakt de
   fallback-kedjor renderarna redan har, och `resolveFill(ds, obj)` där en EXPLICIT `fill`
   alltid vinner. Det är hela säkerheten i övergången: varje form som finns i dag har en fill
   och ser likadan ut efteråt. Wired i `PageElementsOverlay`. 9 test.
3. ✅ **KLAR 2026-08-26** — nya former får `slot: 'accent'` i stället för hårdkodad
   `#3B82F6`. Besvarar handoffens öppna fråga F.2, som uttryckligen lämnades hit.
   Verifierat i UI:t: en ny form renderas i katalogens accent.
4. ⬜ KVAR: slot-väljare i Inspector för objekt som HAR en slot, i stället för fri färgpicker —
   det är det som håller varje omslag på varumärket (handoffens egen regel).
5. ⬜ KVAR: samma slot-upplösning på cover-objekten (i dag bara fria former).

Underlaget finns: `mapPaletteToTemplate` mappar redan palett → duk/accent/text med `decisions[]`.

---
id: cover-composition-presets
status: todo
priority: P1
tags: [catalog, cover, design-handoff, templates, plg]
created: 2026-08-26
---
## De sju kompositioner som inte kräver någon ny primitiv

Mätt i `templates.json`: type-familjen (monument, whisper, spine, index) har
`objects: { sharp: [], soft: [] }` — noll konstobjekt, de är rena typblock. Foto-familjen
(fullbleed, panel, split) har exakt en solid rektangel i `paper`-sloten plus en hörnradie.
Båda går att uttrycka med objekt vi redan har: eyebrow/namn/avdelare/kolofon är flyttbara
cover-objekt, och dagens fria `shape` ÄR en rektangel med fyllning och radie.

En komposition = en **förinställning av befintliga objekt** (mm-positioner ur `typeObjects`),
inte ett nytt renderat lager. Skyddsräcke 1 oförändrat.

Beror på `cover-slots-in-documentstyles`. Passerar PLG-grinden före `done` (yta · gest ·
tillstånd · mätning) — en komposition ingen hittar finns inte.

---
id: cover-shape-svg-object
status: todo
priority: P2
tags: [catalog, cover, design-handoff, objects]
created: 2026-08-26
---
## Ett smalt nytt objektslag för material-familjen

De fyra material-kompositionerna (bar, field, wash, blob) går INTE att uttrycka med dagens
`shape`, som är en CSS-`div` (`background`, `border`, `borderRadius`, cirkel via 50 %). De
kräver luminansmasker, `feTurbulence`-korn, `feGaussianBlur` och stegade `<g><circle>`-grupper.
Här är utvidgningen befogad — och bara här.

**Smalt:** ett objektslag som bär SVG-markup i sidans mm-rymd (`viewBox="0 0 210 297"`) med
slot-bunden fyllning och opacitet. Ingen generell ritmotor.

🔑 `defs` är DOKUMENTNIVÅ. De måste emitteras en gång per dokument, aldrig per sida — annars
mäter pagineringens mätpass en annan sida än den vi ritar (`reference_measure_dont_derive`).

Handoffen ber oss verifiera att PDF-renderaren klarar masker. **Den gör det** — vår PDF-väg är
Cloudflare Browser Rendering = headless Chrome, samma motor som editorn. Reservplanen med
per-instans-gradient-id:n behövs inte.

---
id: cover-theme-propagation
status: todo
priority: P2
tags: [catalog, cover, design-handoff, templates]
created: 2026-08-26
---
## Omslaget leder, inre sidor följer — ETT tema-objekt, aldrig kopierade former

Den valda kompositionen exporterar ett tema (`themeExport` i `templates.json`); Collection,
Brand Story och produktsidor konsumerar **tokens**, aldrig former. Det är den enda formen som
garanterar att omslag och inre sidor inte kan säga emot varandra.

Två frågor handoffen ställer och som är Calles:
- Bor tema-objektet på katalogen eller som en varumärkestillgång som återanvänds mellan kataloger?
- Ska ett mallbyte propagera destruktivt, eller visa en diff först?

**Skyddsräcke 1 svarar på den andra:** visa diffen ("det här restylear 14 sidor — applicera?").
Beror på `cover-slots-in-documentstyles`.

---
id: cover-url-suggestion-surface
status: todo
priority: P2
tags: [catalog, cover, design-handoff, ingest, growth, plg]
created: 2026-08-26
---
## Förslagsytan: topp-3 omslag ur en URL, aldrig ett automatiskt lås

Motorn finns sedan 2026-08-26 (`src/lib/coverSignals.js` + formsignalerna i `capture-site`).
Det som saknas är ytan: visa de tre högst rankade kompositionerna med vinnaren FÖRVALD, aldrig
låst. Handoffen är uttrycklig på den punkten och skyddsräcket säger samma sak — agenter
föreslår, applicerar aldrig auto.

🔑 Avläsningen bär `confident`. Är den falsk (botvägg, cookieruta) föreslår vi INGENTING och
faller tillbaka på varumärkets egen palett. Mätt på aesop.com: en vägg gav 261 tecken, noll
bilder och länkblått som "accent" — modellen hade självsäkert föreslagit fel omslag.

Passerar PLG-grinden före `done`. Beror på `cover-composition-presets`.

## Cowork-triage 2026-08-26 (fältgrepp och färgvarianter)
Vaktens auto-triage av `2026-08-26-rapport-uxtest-faltgrepp-och-fargvarianter.md` (9 fynd) är
**utvecklad till riktiga kort med rotorsak, fil:rad och exakt fix** (Code/Fable 2026-08-27):
`cowork-grip-covers-first-letters` (P1) · `cowork-field-order-no-undo` (P1) ·
`cowork-swatches-on-but-column-unchecked` · `cowork-hidden-field-loses-position` ·
`cowork-swatch-ring-invisible-on-dark` · `cowork-colors-copy-heading-off-and-spelling` ·
`cowork-technical-labels-leak` · `cowork-page-counter-stale` (P3) · `cowork-field-menu-move-up-down` ·
`cowork-drag-feel-needs-human` (Calle). Vaktens prosa borttagen här för att inte dubblera.

---
id: cowork-grip-covers-first-letters
status: done
done: 2026-08-27 — BYGGT (Opus). `useFieldDrag.jsx`: `gutterBeforeClip()` MÄTER ledigt utrymme till
  vänster om fältet innan första klippande förfadern (offsetLeft-kedjan, inte gBCR — canvasen är
  zoomad). Finns rännsten (tabellrubrikernas `px-3`) läggs greppet helt utanför texten och inget
  flyttar sig; saknas den skjuts FÄLTET 18 px med `transform` och greppet landar på fältets
  ursprungliga vänsterkant — alltså innanför klippgränsen. Uppmätt live (Chrome :9003, Maja):
  kort 0 täckta bokstäver, 2 px luft, greppets mitt träffar greppet; tabellrubriker `shifted:false`,
  14 px luft. Sidantal 6 → 6 vid hover.
  🔑 TVÅ VAL SOM MÄTNINGEN OMKULLKASTADE: (1) `transform`, INTE margin/padding — en marginal
  krymper fältets innehållsbredd → långt namn radbryter → kortet växer → PAGINERINGEN flyttar sig;
  att hovra får aldrig kunna ändra sidantalet. (2) INGEN övergång: 120 ms mjukanimering gjorde
  greppet till ett RÖRLIGT MÅL (e2e siktade 408, greppet hann till 418–434 — en hand missar
  likadant). Det fångades av testet, inte av kodgranskning.
  Testet `field-grip-drag.spec.js` bytte assertion: "greppets mitt inne i fältet" var en PROXY för
  "får inte klippas" och blev falsk när fixen la greppet utanför. Prövar nu kravet direkt — ingen
  bokstav täckt (Range på första tecknet, greppets egen ⠿-glyf exkluderad) + greppets mitt träffar
  greppet. A/B-bevisad. 482 unit, 24 e2e, lint rent.
kvar: Coworks känslo-fråga (glider draget?) står kvar — se `cowork-drag-feel-needs-human`. Nytt
  Cowork-pass bör pröva om det INSTANTA skiftet känns hackigt när man sveper över många kort.
priority: P1
tags: [catalog, dnd, ux, cowork, bugfix]
created: 2026-08-27
---
## Fältgreppet (⠿) täcker de första bokstäverna — "▪NA BEDLINEN SET" läser som fel, inte som inbjudan
Cowork 2026-08-26 (rapport `outbox/2026-08-26-rapport-uxtest-faltgrepp-och-fargvarianter.md`, fynd 1,
"allvarligt"): brickan ritas ovanpå textens början på både Maja ("▪NA BEDLINEN SET") och Nordbrenn
("▪RENN PENDANT 40"). Kolumnrubrikerna i tabell-läget gör rätt — där hamnar brickan i `<th>`:s
`px-3`-padding och texten är orörd.

**Rotorsak (mätt, ej härlett):** `src/components/catalog/useFieldDrag.jsx` — `GRIP_W = 16` (rad 46),
`GRIP_OUTSET = 4` (rad 55), brickan `position:absolute; left:-4px; width:16px` (rad 175–182) relativt
fältets egen box. Kortfälten (`nameStyle`/`priceStyle`/`metaStyle` i PreviewCards.jsx) har INGEN
vänsterpadding → 12 px av brickan ligger över glyferna. Det är ett MEDVETET val från 2026-08-26
(commit d40e723): på prod-mallen saknar kortet inre marginal (fält = kort = rutnät = x 408), så en
bricka helt utanför fältet klipps av `overflow:hidden` och blir ogripbar. Coworks förslag `left:-20px`
återinför alltså exakt hypotes 6 från igår — det går INTE att köra rakt av.

**Fix — mät rännstenen, välj placering per fält (samma regel som `reference_measure_dont_derive`):**
1. I `handle()`/hover-start: mät `gutter = fieldRect.left - clipRect.left` där `clipRect` är närmaste
   förfader med `overflow:hidden` (eller `[data-page]`). Använd `offsetLeft`-kedjan, inte gBCR (zoom).
2. `gutter >= GRIP_W + 2` → brickan HELT utanför texten: `left: -(GRIP_W + 2)`. Det är fallet på alla
   mallar med kortpadding och på tabellrubrikerna.
3. Annars (padding-lösa kort) → skapa rännstenen i stället för att täcka texten: hovrat fält får
   `paddingLeft: GRIP_W` med `transition: padding 120ms` och brickan på `left: 0`. Texten flyttar
   16 px åt höger under hover, som Notions ⋮⋮-rännsten, och flyttar tillbaka när musen lämnar
   (`HOVER_LINGER` finns redan). Ingen bokstav täcks någonsin.
4. Alternativ till 3 om Calle tycker att texten "hoppar": bricka på fältets ÖVERKANT (`top:-14px`,
   `left:0`, liggande 16×12) — vertikalt utrymme finns nästan alltid mellan bild och namn. Calle
   väljer 3 eller 4 på en riktig mus, inte på skärmdump.
5. Tabellrubrikerna behåller dagens placering (Cowork: "sitter rätt").

**Verifiering:** `tests/e2e/field-grip-drag.spec.js` (riktigt musdrag, A/B-bevisad) ska förbli grön;
lägg till en assertion att brickans `getBoundingClientRect().right <= textNode.range.left` på hovrat
fält (Range.getBoundingClientRect på första tecknet) på BÅDA demo-brands (Maja = padding-fritt kort,
Nordbrenn = Lookbook). Sen Calle med riktig mus (se `cowork-drag-feel-needs-human`).

**End user:** första sekunden avgör om Vanessa vågar dra. I dag ser det ut som att texten gick sönder.

---
id: cowork-field-menu-move-up-down
status: done
done: 2026-08-27 — BYGGT (Opus). "Flytta upp"/"Flytta ner" i fältets högerklicksmeny,
  gråade i ändarna, ångerbara via samma historik som draget. CatalogContextMenu fick stöd för
  `disabled` (posten SYNS men går inte att välja — att dölja den hade fått menyn att byta höjd
  mellan två högerklick).
  🔑 Menyn får ordningen SKICKAD av renderaren (`onFieldContextMenu(ci, x, y, order)`), samma
  lista `reorderCardFields` arbetar i — den härleds aldrig i CatalogPage. Annars hade "Flytta
  upp" betytt något annat än att dra ett steg uppåt.
  e2e `field-menu-move.spec.js`, grön live. 🔑 TRE ANTAGANDEN FÖLL, ALLA I TESTET: priset
  ritas i en EGEN gren utanför `cardTextOrder.map` (så DOM-ordning ≠ effektiv ordning); Majas
  kort har TVÅ `productMeta` (så `.first()` klickade samma element två gånger); och
  kortselektorn matchar VARJE kort (24 fält över åtta kort). Produkten var rätt hela tiden.
  kvar: Alt+↑/↓ på markerat fält. Kräver att den effektiva ordningen finns utanför
  högerklicket, och att lösa det med en andra härledning är precis vad kortet förbjuder —
  eget slice.priority: P2
tags: [catalog, ux, a11y, cowork]
created: 2026-08-27
---
## "Flytta upp / Flytta ner" i fältets högerklicksmeny — vägen runt greppet, och en tangentbordsväg
Cowork fynd 9: menyn (`src/components/catalog/CatalogPage.jsx:281–306`, `fieldMenuItems`) kan dölja
ett fält och växla Smart/Tabell-ordning, men INTE flytta ett enskilt fält. "Vill man lägga priset
under namnet men behålla allt annat måste man dra."

**Fix:** två poster efter "Hide this field": `ctxMoveFieldUp` / `ctxMoveFieldDown` (EN "Move up"/"Move
down", SV "Flytta upp"/"Flytta ner"), disabled vid första/sista plats. Handler = samma väg som
`handleReorderField` (rad 252–256): ta `cardFieldOrder` (eller effektiv ordning om tom — hämta den ur
samma källa som draget använder, inte en egen härledning), byt plats med grannen, `setDocumentStyle`.
Går via `cowork-field-order-no-undo`:s snapshot så det blir ångerbart. Kortkommando i samma veva:
Alt+↑/↓ på markerat fält (bara när fältet är selekterat, inte i rutnätet — se
`grid-keyboard-scope.spec.js`).

**PLG:** kortets `Try this`-text i menyn räcker (gesten är menyn själv). Mätning: PostHog-event
`field_reorder` med `via: drag|menu|keys`.

**End user:** den som aldrig hittar brickan har ändå en väg. Den som inte kan använda mus har en väg.

---
id: cowork-field-order-no-undo
status: done
done: 2026-08-27 — BYGGT (Opus). Roten var STÖRRE än kortet gissade: det fanns två ångra-historiker
  som inte visste om varandra, OCH två Cmd+Z-lyssnare. `useUndoRedo` (som verktygsradens knapp läser
  `canUndo` ur) bevakade documentStyles; `useCatalogPageStore._undoStack` gjorde det INTE — men fick
  alla ~20 `snapshot()`-anrop (fria objekt, omslagets transform, sidredigeraren, Kaisas förslag), och
  dess `undo()` nåddes bara av sidredigerarens EGEN tangentlyssnare. Knappen och tangenten läste
  alltså olika historiker. Fix: `src/lib/undoBus.js` — storens `snapshot/undo/redo` behåller sitt API
  men delegerar till den enda riktiga historiken, så alla tjugo anropsställen blev ångerbara utan att
  röras; sidredigerarens dubbla Cmd+Z togs bort (hade annars gett TVÅ ångringar per tryck);
  `catalogSelectedColumns` (dolda fält) och `_nextId` ingår nu i ögonblicksbilden — datat flyttas
  INTE, historiken läser bara båda stores samtidigt; snapshot före "Dölj det här fältet".
  Verifierat live (Chrome :9003): knappen `disabled` vid start → dölj fält → tänds → klick → fältet
  OCH den sparade kolumnlistan tillbaka (null → [1,5,4] → null); två ändringar + en Cmd+Z = exakt
  ett steg. Tester: 5 unit (undoBus) + 2 e2e, alla A/B-bevisade. 487 unit, 26 e2e, lint rent.
kvar: toast med "Ångra"-länk efter dölj (kortets punkt 4) — knappen räcker nu, toasten är polish.
priority: P1
tags: [catalog, undo, bugfix, cowork, cleanup]
created: 2026-08-27
---
## Fältordning och dolda fält går inte att ångra — Ångra-knappen står disabled, Cmd+Z gör inget
Cowork fynd 2 ("allvarligt", "den enda faktiskt oåterkalleliga känslan i hela passet"): efter (a)
drag av Namn, (b) "Field order: Table", (c) "Hide this field — Category" är Ångra disabled.

**Rotorsak (mätt av sökagent, verifiera fil:rad före ändring):** det finns TVÅ ångra-mekanismer.
- `src/hooks/useUndoRedo.js`, monterad i `CatalogPage.jsx:71–81` över `{specialPages, pageOrder,
  documentStyles, overrides}` ur `useCatalogPageStore` — det är DEN som Ctrl+Z och knappen
  (`PreviewToolbar.jsx:325`) använder.
- `src/store/useCatalogPageStore.js:238–276`, en intern `_undoStack/_redoStack` med `snapshot()`/
  `undo()`/`redo()` — vars `undo()`/`redo()` ALDRIG anropas från UI:t. Pushas, poppas aldrig. Död.
`handleReorderField` (CatalogPage.jsx:252–256) och `setOrder` (285–288) anropar den DÖDA
`useCatalogPageStore.getState().snapshot()` innan `setDocumentStyle({cardFieldOrder})` — det ser
ångra-medvetet ut men träffar fel stack. "Hide this field" (291–298) tar ingen snapshot alls och
skriver `catalogSelectedColumns` i `useUiPrefsStore.js:37`, som hooken inte ens bevakar.

**Fix:**
1. Fältordning: anropa den YTTRE hookens `snapshot` (samma som övriga documentStyles-ändringar) före
   `setDocumentStyle` i båda ställena. Bekräfta först hur andra documentStyles-skrivare (t.ex.
   LayoutPanel) tar snapshot — följ det mönstret, uppfinn inget.
2. Dolda fält: `catalogSelectedColumns` är katalogens sanning (vänstermenyn, tabellen, kolumndraget
   skriver alla dit) men ligger i uiPrefs. Lägg fältet i `useUndoRedo`:s bevakade slice (hooken får
   läsa/skriva båda stores) — INTE flytta datat (sju payload-vägar bär det i dag). Kräver att hooken
   kan ta en composite-selector; kolla att `restore` skriver tillbaka till rätt store.
3. Ta bort den döda interna stacken (`_undoStack`, `snapshot`, `undo`, `redo` i useCatalogPageStore)
   OCH alla anrop — annars återuppstår felet nästa gång någon ser `snapshot()` och tror den räcker.
   Grep: `getState().snapshot()`.
4. Toast med "Ångra"-länk efter "Hide this field" (katalogbred, osynlig effekt) — samma toast-komponent
   som URL-ingest-UNDO (session 2026-08-21) använder.

**Verifiering:** unit-test på hooken: reorder → canUndo true → undo → ordningen tillbaka; hide →
undo → fältet tillbaka PÅ SAMMA PLATS (kräver `cowork-hidden-field-loses-position`). E2E: Cmd+Z efter
drag i `field-grip-drag.spec.js`.

**End user:** Vanessa som klickar "Dölj" för att se vad som händer kommer tillbaka med ett klick.
**CTO:** ett oåterkalleligt UI är det som får en betalande kund att sluta röra reglagen.

---
id: cowork-hidden-field-loses-position
status: done
done: 2026-08-27 — BYGGT (Opus). `src/lib/columnOrderMemory.js`: urvalet bär VILKA
  kolumner som visas, ett minne bredvid bär VAR de stod. Vid återbock hittas närmaste
  föregående granne som fortfarande är vald; finns ingen hör fältet hemma FÖRST, inte sist.
  Minnet uppdateras också vid drag, annars pekar det på gårdagens ordning. 9 unit-test +
  e2e `column-position-memory.spec.js`, A/B-bevisad (utan fixen: "hamnade på plats 5 i
  stället för 4" — exakt Coworks "näst sist").
  🔑 Testet krävde ett stabilt fäste: kryssrutornas ORDNINGSTAL pekar på fel saker
  (listan börjar med "Select All" och slutar med bildmapparnas rutor). Raderna bär nu
  `data-column-index`.priority: P2
tags: [catalog, bugfix, cowork]
created: 2026-08-27
---
## Ett dolt fält kommer tillbaka på fel plats — det var dolt, inte borttaget
Cowork fynd 3: Category låg på plats 4; dölj → bocka i igen → hamnar näst sist.

**Rotorsak:** `src/components/catalog/ColumnFilter.jsx` — avbock rad 329 `filter((c) => c !== index)`
glömmer platsen; återbock rad 505 `onToggle([...selectedColumns, index])` lägger ALLTID sist.
"Näst sist" uppstår för att en bildroll-kolumn är pinnad via `imageRoleColumnPositions` (rad
200–208, `splice(pos, 0, …)`) med en fast offset räknad på den gamla, kortare listan.

**Fix:** kom ihåg ordningen, inte bara urvalet. Ny uiPref `catalogColumnOrderMemory` (alla index i
senast kända visningsordning; skrivs vid varje reorder/toggle). Vid återbock: hitta närmaste
FÖREGÅENDE granne i minnet som fortfarande är vald och `splice` in efter den (sist bara om ingen
granne finns). Bildroll-offseten räknas om efter insättningen. Går genom samma `onToggle`, ingen ny
store-action.

**Verifiering:** unit-test på en ren `reinsertAt(memory, selected, index)`; e2e: dölj plats 4 →
återbocka → plats 4, med och utan hero-bildroll i listan.

**End user:** "dölj" känns som en strömbrytare, inte som "ta bort och lägg till på slutet".

---
id: cowork-swatches-on-but-column-unchecked
status: done
done: 2026-08-27 — BYGGT (Opus). `src/lib/colorVariantsColumn.js` håller de TVÅ villkoren
  renderarna kräver på ett ställe: panelens flagga OCH att en colors-kolumn är vald. Reglaget
  speglar nu verkligheten (kan aldrig visa PÅ när inget ritas), att slå PÅ bockar också i
  kolumnen (via samma platsminne som ColumnFilter, så den landar där den stod), att slå AV rör
  inte kolumnvalet. Ny rad när kolumnen finns men är obockad: "Fältet Färger är avstängt i
  Innehåll → Produktinfo" + "Slå på". Den gamla hinten visas bara när kolumnen SAKNAS.
  🔑 `catalogSelectedColumns === null` betyder AUTO-VALT, inte "inget valt" — och auto-valet
  tar alltid med colors-kolumner. Att läsa null som tomt hade varnat på varje ny katalog.
  🔑 KONTROLLERAT, INTE ANTAGET: tillbehörsblocket (AccessoryDisplayPanel) har INTE samma
  fel — det läser relationsdata (`accessories.byParentId`), aldrig `selectedColumns`. Kortets
  punkt 4 föll alltså på mätning; ingenting ändrat där.priority: P2
tags: [catalog, inspector, ux, cowork, plg]
created: 2026-08-27
---
## Inspektorn säger "Color swatches: ON" men inga prickar syns — fältet Colors var obockat i en annan meny
Cowork fynd 4 (Nordbrenn, "allvarligt"): panelen visar ON, Named, storlek, form — inte en prick.
Orsaken låg i Innehåll → Produktinfo där Colors var obockat. Två strömbrytare för samma sak, utan
koppling.

**Rotorsak (mätt):** `ColorVariantsPanel.jsx:32,42` skriver bara `ds.colorDotsEnabled`. Renderarna
kräver TVÅ villkor: `PreviewCards.jsx:236` / `PreviewGrid.jsx:172` `showChips =
colorVariantsEnabled(ds) && colorsColIndex !== null`, där `colorsColIndex` bara sätts genom att
iterera `selectedColumns` (PreviewCards.jsx:109–120). Obockad kolumn → `null` → inget, oavsett panel.

**Fix (en sanning i panelen):**
1. Panelen härleder sitt läge ur BÅDA: `on = colorDotsEnabled !== false && colorsColumnSelected`.
2. Slå PÅ i panelen → bocka också i kolumnen (skriv `catalogSelectedColumns` via samma `onToggle`-väg
   som ColumnFilter, så `cowork-hidden-field-loses-position` ger rätt plats). Slå AV → rör INTE
   kolumnvalet (att dölja fältet i tabellen är ett annat beslut).
3. Finns kolumnen men är obockad och panelen är öppen: rad under toggeln "Fältet Colors är avstängt i
   Innehåll → Produktinfo" + knapp "Slå på" (i18n `colorVariantsColumnHidden`/`colorVariantsEnableColumn`,
   SV "Fältet Färger är avstängt i Innehåll → Produktinfo"/"Slå på"). Befintlig hint
   (`colorVariantsHint`) täcker bara "kolumn saknas" — behåll den för det fallet.
4. Samma mönster finns troligen för tillbehörsblocket (`AccessoryDisplayPanel`) — kontrollera, fixa
   i samma veva om det gäller.

**PLG:** grinden `.claude/skills/plg/SKILL.md` — tillstånd: panelen ska aldrig visa ON när inget
renderas. Mätning: PostHog `color_variants_enable_column`.

**End user:** man skruvar på ett reglage och ser något hända. Alltid.

---
id: cowork-swatch-ring-invisible-on-dark
status: todo
priority: P2
tags: [catalog, design, bugfix, cowork]
created: 2026-08-27
---
## Mörka färgprickar försvinner mot mörkt papper — Nordbrenns viktigaste kulör är den som inte syns
Cowork fynd 5: *Brenn Pendant 40* mässing/nästan-svart/vit → den nästan-svarta pricken är osynlig
på det svarta uppslaget. "Nordbrenn är en lampfirma vars färgval till stor del ÄR svart/grafit."

**Rotorsak (mätt):** `ColorVariants.jsx:63` `border = ds.borderColor || 'rgba(0,0,0,0.18)'` →
`ColorChips.jsx:101` `1px solid` — en SVART ring på svart papper.

**Fix:** ringen följer texten, inte linjefärgen. Ta färgen ur `metaStyle(ds).color` (samma källa som
namnen intill pricken, så den är garanterat läsbar på papperet) och sätt
`border: 1px solid color-mix(in srgb, <textColor> 35%, transparent)`. Det ger mörk ring på ljust
papper och ljus ring på mörkt, utan ny spak. Dubbelring (`box-shadow: 0 0 0 1px <paper>` innanför)
BARA om mätningen visar att 35 % inte räcker på Nordbrenn — mät kontrast prick-mot-papper med samma
`ensureReadable`-verktyg som design-lint använder; tröskel 1,5:1 för en ring (icke-text).
Design-lint: ny regel "swatch mot papper < 1,5:1 utan synlig ring" så det inte återkommer på mall 12.

**Verifiering:** Nordbrenn (mörk) + Maja (ljus) + Japanese Margin (vit): prickarna mätbara på alla
tre; unit-test på ring-färgfunktionen; screenshot i kontaktarket
`Design/color-variants-contact-sheet.html` mot mörkt papper.

**End user:** den som säljer svarta lampor ser sin svarta färg.

---
id: cowork-colors-copy-heading-off-and-spelling
status: todo
priority: P2
tags: [catalog, i18n, copy, cowork]
created: 2026-08-27
---
## "Colours:" skrivs ut fast rubriken är AV, engelskt i en svensk katalog, och Colors/Colours spretar
Cowork fynd 6, tre saker i ett:

**(a) HEADING OFF ≠ av.** Mätt: `ColorVariants.jsx:69–71, 108` — prefixet `colorVariantsAvailableIn`
("Colours:"/"Färger:") är MEDVETET: det ersätter rubriken så att text-läget aldrig blir ett naket
"Sand" (som lika gärna kan läsas som material bredvid "Linen"). Coworks förväntan (OFF = bara "Sand")
är rimlig som val men fel som default. Beslut (rekommendation): behåll prefixet som inline-etikett,
men gör det REDIGERBART utan att slå på rubriken — fältet "Rubriktext" i `ColorVariantsPanel.jsx`
visas alltid och används som prefix när rubriken är av (tomt fält = inget prefix alls). Då får
Cowork sitt "bara Sand" genom att tömma fältet, och Vanessa slipper hitta fältet bakom en rubrik hon
inte ville ha. Hjälprad under fältet: "Står före färgerna när rubriken är av."

**(b) Engelskt i svensk katalog.** Mätt: katalogens rubriker/prefix (`t(...)`) följer UI-språket —
det finns INGEN katalogspråks-inställning (grep `catalogLanguage|documentLanguage` = 0 träffar).
En svensk katalog redigerad i engelskt UI skriver "Colours:" bredvid "189 kr". Det är ett större
kort än det här: **kataloguttryck ska följa katalogens språk, inte UI:ts** — eget kort
`catalog-language-independent-of-ui` (P2, hänger ihop med språkkolumnerna från 2026-08-18). Här:
notera bara, fixa inte.

**(c) Stavningen.** Mätt i `src/i18n/translations.js`: 13 nycklar, ~60/40 brittiskt/amerikanskt,
och `colorVariantsHint` (rad 243) blandar BÅDA i samma mening ("colourways … a Colors column").
Beslut (rekommendation): amerikanskt **Colors** överallt — kolumntypen heter `colors`, "Brand
Colors"/"Detected colors"/"Color swatches" är redan amerikanska, och Shopify/Klaviyo-vokabulären
som kunderna möter är amerikansk. Byt: `colorVariantsHeadingDefault`, `colorVariantsAvailableIn`,
`colorVariantsHint`, `inspMaxColors`, `roleColorVariants`, `s3Colours`, `hdrColorVariantsAll`
(rad 235/236/243/252/598/627/717). Svenska block orörda. Lint-vakt: ett unit-test som grep:ar
EN-blocket efter `/colour/i` och faller.

**End user:** en katalog som stavar sitt eget ord likadant överallt känns som ett verktyg, inte en
admin-panel.

---
id: cowork-technical-labels-leak
status: done
done: 2026-08-27 — BYGGT (Opus). Inspektorns rubrik: den sista utvägen var `primary.id`,
  och eftersom `sameRole` kräver `multi` föll en ENSAM markering ALLTID dit — därav
  "col-h1::title". Nu `roleLabel(t, primary.role)`; adressen lever kvar som `title` för
  felsökning. Hover-brickan: `content: attr(data-role)` gav "PRODUCTNAME". Etiketterna emitteras
  nu som EN CSS-regel per roll från CatalogSelectionStyles — inte som ett nytt attribut på 78
  anropsställen i 22 filer, där en ny renderare tyst hade fått en tom bricka. Följer språkbytet.
  `roleLabel`s sista fallback humaniserar camelCase i stället för att skriva ut variabelnamnet.
  Vakter: `tests/unit/roleLabels.test.js` (varje roll som sätts i koden måste ha en etikett i
  BÅDA språken) + e2e `role-labels-leak.spec.js` som läser ::after ur den RENDERADE stilen.
  Båda A/B-bevisade.priority: P2
tags: [catalog, inspector, copy, cowork]
created: 2026-08-27
---
## "PRODUCTNAME", "COLORVARIANTS", "col-h1::title" — variabelnamn läcker till användaren
Cowork fynd 7: hover-brickan över fält skriver rollnamnet ihopskrivet; klick på kolumnrubrik ger
`col-h1::title` som rubrik i Inspektorn. "Just den sortens detalj som avgör om ett verktyg känns
premium eller som någons interna admin-panel."

**Rotorsak (mätt):**
- Hover-brickan: `src/index.css:261–291` `.pl-design-canvas [data-element-id]::after { content:
  attr(data-role); text-transform: uppercase }` — rå attributtext, går aldrig via `roleLabel`.
- Inspektor-titeln: `EditorInspector.jsx:140–174`, fallback rad 173 `sameRole ? t('hdrNRoles', …) :
  primary.id`; `sameRole` kräver `multi` (rad 54–57) → ENSAM selektion faller till `primary.id`.
- Kartan finns redan: `src/components/catalog/inspector/helpers.js:11–90` (`ROLE_LABEL`, `ROLE_KEY`,
  `roleLabel(t, role)`), t.ex. `tableColumnHeader → 'Column header'`.

**Fix:**
1. Inspektor-titel: rad 173 → för ensam selektion `roleLabel(t, primary.role)`; behåll `primary.id`
   bara som `title`-attribut (dev-nytta). Kör igenom alla roller i ett snapshot-test: ingen titel får
   innehålla `::` eller börja med `col-`/`row-`.
2. Hover-brickan: 78 ställen sätter `data-element-id` (22 filer) — sätt INTE ett nytt attribut på
   alla. Rendera etiketten centralt: `content: attr(data-role-label)`, och sätt `data-role-label` på
   EN plats — där `data-role` sätts via `ROLE.*`-konstanterna, om det finns en gemensam wrapper;
   annars ett litet `roleAttrs(role, t)` i catalogOverrides.js som returnerar `{ 'data-role',
   'data-role-label' }` och byt anropen (sed-bart). Lokaliserat via `ROLE_KEY`.
3. Vakt: e2e som hovrar tre roller och läser `getComputedStyle(el,'::after').content` — inga
   camelCase-ord.

**End user:** Vanessa ser "Product name", inte "PRODUCTNAME".

---
id: cowork-page-counter-stale
status: todo
priority: P3
tags: [catalog, bugfix, cowork]
created: 2026-08-27
---
## "Page 4 of 3" efter byte till tabell-layout — räknaren rättar sig först vid scroll
Cowork fynd 8. **Rotorsak (mätt):** `DocumentPreview.jsx` — `total` uppdateras vid layoutbyte
(effekt rad 386–391) men `current` sätts BARA i `handleScroll` (rad 457–470). Ingen scroll → gammalt
`current` > nytt `total`.

**Fix:** i samma effekt (386–391): anropa sidletaren (bryt ut `closestPage()` ur handleScroll) och
klampa `current = Math.min(closest, total)`. Rendering `PreviewToolbar.jsx:664` orörd.
**Verifiering:** unit-test på `closestPage`; e2e: 4 sidor → tabell → "Page 3 of 3" utan scroll.

---
id: cowork-drag-feel-needs-human
status: doing
progress: 2026-08-27 — UPPDRAGET LAGT (Opus), väntar på svar. Cowork-brief i Drive-inboxen:
  `2026-08-27-uppdrag-kansla-panelkant-grepp-egenbutik.md`. Sex ytor (panelkantens 4px/300ms,
  greppets nya rännsten + Flytta upp/ner, egen butik i väljaren, färgprickarnas hint, dolda
  fältets plats, tekniska etiketter). Briefen GRINDAR på version.json — den får inte köras
  förrän dagens deploy är ute, annars rapporteras gårdagens produkt. HTML5-dragets tak står
  uttryckligen i briefen: kan Cowork inte driva draget ska den SÄGA det, inte gissa.
  kvar: Calles egna 7 steg med riktig mus (stegen står nedan) — bara han kan svara på om
  draget känns mjukt eller hackigt.
priority: P2
tags: [catalog, dnd, ux, cowork, needs-calle]
created: 2026-08-27
---
## Känslan i draget är omätt — bara Calle (riktig mus) kan svara. Fem minuter.
Cowork `review/2026-08-26-review-fardkansla-i-draget-ej-mätbar-fran-molnet.md` (status needs-carl):
HTML5-drag (`draggable=true`) går inte att driva med syntetisk mus från molnet. Logiken är bevisad
(alla kort, alla sidor), känslan är inte det. `tests/e2e/field-grip-drag.spec.js` kör riktigt musdrag
lokalt — det bevisar att det GÅR, inte hur det KÄNNS.

**Uppgift till Calle (steg för steg):**
1. Öppna https://getprodulog.com/demo/catalog i Chrome, välj **Maja Linen Studio**, klicka **Design**.
2. För musen över produktnamnet på första kortet. Vänta en halv sekund. Ser du brickan ⠿ till vänster
   om namnet? Täcker den bokstäver? (Ja/nej — det är fynd 1.)
3. Tryck ner på brickan, dra långsamt nedåt tills du är under priset, släpp. Titta på ALLA kort: bytte
   namnet plats överallt?
4. Svara på tre saker: (a) kändes draget mjukt eller hackigt? (b) släppte du rätt första gången, eller
   gled fältet förbi? (c) vad visade "spöket" under muspekaren — ett snyggt fält, eller en
   halvgenomskinlig textrad?
5. Gör om steg 3 men börja draget i själva ORDET (inte brickan). Funkade det lika bra?
6. Dra webbläsarfönstret till ungefär halva skärmen (~1200 px) och gör steg 3 igen. Går det
   fortfarande att nå brickan på kortet längst till vänster?
7. Byt till **Nordbrenn Lighting** och gör steg 2–3 en gång.
Rapportera som 7 rader ("2: täcker B:et", "4a: mjukt", …). Svaren avgör om
`cowork-grip-covers-first-letters` ska välja rännsten (3) eller överkant (4).

**Om spöket är fult (4c):** HTML5-drag ärver webbläsarens ghost. Coworks förslag — pointer-events i
stället för HTML5-drag — ger kontroll över drop-indikatorn OCH gör draget mätbart från molnet. Det är
ett eget kort (`field-drag-pointer-events`, P3) — skriv det bara om 4c säger att ghosten skadar.

---
id: editor-panels-edge-collapse
status: done
done: 2026-08-27 — BYGGT (Opus). `PanelEdge.jsx` (6 px linje, 12 px träffyta, chevron-pill som alltid
  syns hopfälld) + `useResizable` utökad med gest-tolkning (klick ≤ 4 px/300 ms = toggla, annars drag
  = bredd; drag under min−40 SNÄPPER ihop; drag från hopfällt läge öppnar och följer musen) + EN
  sparad nyckel `editorPanels {sidebarWidth, sidebarOpen, inspectorWidth, inspectorOpen}`.
  Tangentbord: Enter/Space togglar, ←/→ ±16 px, `aria-expanded`.
  🔑 TRE SANNINGAR BLEV EN. (1) Den vita spalten var en 92 px KOLUMN med en kort knapp överst —
  hopfälld var Inspektorn alltså BREDARE än den 22 px-list den hade öppen. Båda ytorna borttagna,
  `rightReserve` räknar nu på kantens 6 px. (2) Inspektorns läge fanns i `drawer` OCH i hookens
  `open` — de kunde starta i olika lägen, och då gjorde ett klick motsatsen till vad man såg. Hooken
  äger läget nu; `drawer` säger bara OM användaren tagit över. (3) En effekt nollställde `drawer` till
  'auto' vid VARJE markering, så ett hopfällt läge varade till nästa klick i katalogen — och sidan
  auto-markerar sig vid montering, så den öppnade Inspektorn igen vid varje omladdning tvärs emot det
  sparade läget. Borttagen. Dessutom: auto-följningen skriver hookens läge TYST (varken notis eller
  disk), annars såg ett automatiskt öppnande ut som ett användarval på disk.
  Mätt live (Chrome :9003, 1440 px): vänstermeny klick → aside borta helt, sidan flyttar 380→232;
  drag +90 → 256→346 px; drag −400 → snäpper hopfälld; hopfälld Inspektor lämnar 9 px till
  fönsterkanten (var 92); sidans mittpunkt 821 i BÅDA lägena; båda lägena överlever reload OCH en
  markering. 4 e2e + 495 unit + 30 e2e totalt, lint rent.
kvar: PLG-tooltip ("Klicka: fäll ihop · Dra: ändra bredd") ligger som `title` — inte i
  capabilities-registret än. Cowork bör pröva om 4 px/300 ms-gränsen känns rätt i handen.
priority: P2
tags: [catalog, ui, ux, layout, plg, cowork-verify]
created: 2026-08-27
---
## Panelkanten gör allt: klick = fäll ihop, drag = bredd — på BÅDA sidor, och den vita spalten under "‹ INSPECTOR" försvinner
Calle 2026-08-26 (skärmdumpar): (1) hopfälld Inspektor lämnar en tom vit spalt under fliken "‹
INSPECTOR" — "vill få bort denna white space helt". (2) Vänstermenyn ska få samma kollaps. (3) Båda
kanterna ska vara **lika smala som vänstermenyns bredd-handtag** (den blå 6 px-linjen): ett klick
fäller ihop, panelen ligger kvar som en tunn linje mot kanten, klick igen fäller ut, och man kan
klick-dra till önskad storlek åt båda håll.

**Rotorsak / läget i dag (mätt av sökagent — verifiera fil:rad före ändring):**
- Inspektorns kollaps = `drawer` tri-state `'auto'|'open'|'closed'` i `CatalogPage.jsx:317`, härledd
  `inspectorOpen` rad 722 (auto = öppnar vid selektion). Hopfälld ritas som en **92 px** kolumn
  (`CatalogPage.jsx:1435–1447`): wrapper `flexDirection:column; height:100%` utan egen bredd, ett
  kort `<button width:92>` — resten av kolumnen är tom `var(--bg-2)`. DET är den vita spalten.
  Öppen har dessutom en **22 px** kollaps-list (rad 1406–1415) → hopfälld (92) är bredare än öppen-
  listen (22). `rightReserve` rad 726 räknar på just 92/22 — måste räknas om.
- Vänstermenyns handtag: `CatalogSidebar.jsx:397–401` `absolute right-0 w-1.5 h-full cursor-col-resize
  hover:bg-indigo-400`, drag via `src/hooks/useResizable.js` (min 200/max 500; Inspektorn 180/480,
  `invert`). **Ingen kollaps finns** för vänstermenyn (0 träffar). **Ingen bredd/kollaps persisteras**
  — `useUiPrefsStore.js` saknar alla layoutnycklar; allt återställs vid reload.
- Inga tester rör kollaps/bredd (0 träffar i tests/).

**Fix — EN komponent, `PanelEdge`, används av båda sidor:**
1. `src/components/catalog/PanelEdge.jsx`: en vertikal `<button role="separator" aria-orientation=
   "vertical" aria-expanded>` — 6 px synlig linje (`w-1.5`), 12 px träffyta (negativ marginal), full
   höjd, chevron-pill (20 px) i mitten som visas vid hover OCH alltid när panelen är hopfälld (som i
   Calles bild 2, "›"). Färg: `var(--rule)`, hover `indigo-400` (behåll dagens blå — den är redan
   inlärd), hopfälld: `var(--fg-3)` så linjen syns mot kanten.
2. **Gest-tolkning i `useResizable`** (utöka hooken, ingen ny): mousedown → om musen släpps inom 4 px
   och 300 ms = **klick = toggle**; annars **drag = bredd**. Drag under `min − 40` → **snäpp till
   hopfälld** (Calle: "klick dra … från expanded till collapsed"). Drag från hopfälld → panelen
   öppnar och följer musen från 0 (klampas till min vid släpp om man drog kortare än min). Tangentbord:
   Enter/Space = toggle, ←/→ = ±16 px.
3. **Hopfälld = bara kanten.** Panelbredd 0, ingen 92 px-kolumn, ingen 22 px-list. Ta bort blocket
   `CatalogPage.jsx:1435–1447` och kollaps-listen 1406–1415; Inspektorns egna rubrikrad ("INSPECTOR"
   + chevron) får stå kvar INNE i den öppna panelen (den tar ingen plats hopfälld). Calles idé "gör
   titeln till en ikon" behövs då inte — linjen ÄR affordansen. Faller Cowork på att linjen inte
   upptäcks: lägg en 20 px ikon-pill på kanten i stället för att återinföra en kolumn.
4. `drawer`-semantik: `'auto'` gäller tills användaren rör kanten första gången; explicit hopfälld =
   `'closed'` och auto-öppnar INTE längre vid selektion (Calle: "finns kvar som tunn linje … tills man
   klickar"). Vänstermenyn får `sidebarOpen` boolean, default öppen.
5. **Persistera EN nyckel** i `useUiPrefsStore`: `editorPanels = { sidebarWidth, sidebarOpen,
   inspectorWidth, inspectorDrawer }` — inte fyra lösa nycklar. `useResizable` får `initial` ur den.
6. `rightReserve` (rad 726) och motsvarande vänster-offset räknas på kantens 6 px, så sidan centreras
   exakt lika hopfälld som öppen (mät i DOM, inte härled — `[data-page]` offsetLeft före/efter).
7. Mobil (<768 px, 77 % av tratten) rörs INTE — panelerna är sheets där; `PanelEdge` renderas bara
   på desktop.

**PLG-grind** (`.claude/skills/plg/SKILL.md`): yta = kanten själv; gest = klick/drag; tillstånd =
första hovern visar tooltip "Klicka: fäll ihop · Dra: ändra bredd" via `src/lib/capabilities.js`
(`editor-panel-edge`, visas max 2 ggr); mätning = PostHog `panel_edge` `{side, action: collapse|
expand|resize, via: click|drag|keys}`.

**Verifiering:** e2e med RIKTIG mus (`tests/e2e/panel-edge.spec.js`, samma metod som field-grip-
drag): klick fäller ihop → ingen element bredare än 12 px till höger om canvasen; klick fäller ut till
senaste bredd; drag +80 px → bredd +80; drag under min → hopfälld; reload → samma tillstånd; sidans
`offsetLeft` centrerad ±1 px i båda lägen; Tab + Enter togglar. **Sen Cowork för känslan** (regel
`feedback_cowork_for_ux_feel`): hittar Vanessa kanten utan tooltip? Känns klick-vs-drag-gränsen rätt
(4 px/300 ms)? Uppdrag läggs i Drive-inbox efter bygget.

**End user:** hela skärmbredden till katalogen med ett klick, och panelerna kommer tillbaka där man
lämnade dem — även efter omladdning. **CTO:** ren UI, ingen datamodell; risken är gest-gränsen
(klick som tolkas som drag) — därav 4 px/300 ms och e2e på riktig mus.

---
id: preview-reveals-first-affected-page
status: done
done: 2026-08-27 — BYGGT (Opus). `src/lib/previewReveal.js`: `scopeOfStylePatch()` härleder målet ur
  NYCKLARNA som skrevs (produktsidor = `CHAPTER_STYLE_KEYS`, läst ur chapters.js så listorna inte kan
  glida isär; specialsidor via egen karta; okänd nyckel = document = ingen scroll),
  `pickRevealTarget()` väljer första påverkade sidan, `scrollPreviewToPage()` + `pageVisibility()`.
  Vänstermenyn får en egen dörr (`setDocumentStyleFromMenu`); Inspektorn rörs INTE (Calle: den ligger
  redan vid det den ändrar). Scrollen sker EFTER ompagineringen (Table→Visual gick 4→3 sidor) och en
  egen wheel inom 400 ms avbryter. Telemetri `preview_reveal {scope, scrolled, fromPage, toPage}`.
  CLEANUP: samma fyra scroll-rader låg kopierade i FYRA filer (CatalogPage ×2, ReviewMode,
  CatalogMobile) — nu en enda hjälpare.
  🔑 TVÅ REGLER SOM TESTERNA HITTADE, INTE KODGRANSKNINGEN: (1) en patch som spänner över flera
  scope är dokumentbred — annars sköt ett MALLBYTE (typografi + omslag + layout i ett svep) iväg vyn
  till produktsida ett. (2) `dispositionId` är en bokföringsnyckel som inte renderar något; utan ett
  undantag för den blev varje uppläggsval "blandat" och slutade scrolla — alltså precis ett av de två
  fall Calle bad om. Hittad genom att LÄSA vad knappen skriver.
  Avsteg (uttalat): "alltid" tolkas som "alltid när jag inte redan ser den" — ser man redan en
  påverkad sida står vyn stilla. Stryks om Calle vill ha bokstavligen alltid.
  13 unit + 2 e2e, alla A/B-bevisade (utan funktionen står vyn kvar på sida 1). 508 unit, 32 e2e.
kvar: Kaisas layout-kommandon bör gå samma väg — "agenten bygger, människan regisserar" kräver att
  människan SER vad agenten gjorde. Eget kort värt.
priority: P2
tags: [catalog, ux, preview, layout, cleanup]
created: 2026-08-27
---
## Förhandsvisningen går till första sidan som PÅVERKAS av det du ändrar i vänstermenyn — inte bara Table→Visual
Calle 2026-08-26: byter man Table→Visual eller upplägg i vänstermenyn står katalogen kvar på
framsidan och man ser inte ändringen. "Skulle vilja ha en bredare funktionalitet som gör att man
alltid tas till första exemplet i katalogens preview som påverkas av de ändringar man gör i
vänstermenyn. Känns viktigare än Inspektorn, som ju alltid visas ihop med den del man ändrar."

**Läget i dag (mätt av sökagent — verifiera fil:rad):**
- Scroll-till-sida finns men är **fyra kopior** av samma fyra rader (`querySelectorAll('[data-page]')
  [idx].scrollIntoView({smooth, center})`): `CatalogPage.jsx:1161–1167` och `1213–1219`,
  `ReviewMode.jsx:90–95`, `CatalogMobile.jsx:57–61`. Ingen delad hjälpare, ingen store-action.
- Sidorna bär `data-page={i}`, specialsidor `data-special-page-id` (`page_front|page_toc|page_brand|
  page_season|page_back|free_n`), produktsidor `data-role="page"`. Kapitel är INTE en sidtyp utan en
  körning över produktsidor (`useChapterPagination`, `lib/chapters.js`).
- Vänstermenyns designval skriver alla via `onDocumentStyleChange` = `setDocumentStyle`
  (`LayoutModeToggle.jsx:30–49` Table/Visual via `applyLayoutChoice`; `:70` upplägg via
  `formPatchOf(d.form)` + `dispositionId`; `cardsPerRow` i LayoutPanel/TableStylePresets).
  Fältval skriver `catalogSelectedColumns` (uiPrefs). Omslagets kontaktfält: `setCoverField(pageId…)`.
- Sidräknarens `handleScroll` (`DocumentPreview.jsx:457–477`) + `measuring`-effekten (386–391) är
  de krokar som vet när ompagineringen är klar.

**Fix — härled målet ur VAD som ändrades, wire:a inte varje kontroll:**
1. `src/lib/previewReveal.js` (ren, testbar): `scopeOfStylePatch(keys) → 'product-pages' |
   'special:<id>' | 'chapter:<key>' | 'document'`. Kartan byggs på de nyckellistor som redan finns
   (`CHAPTER_STYLE_KEYS` i chapters.js = produktsidor; cover-/kontaktnycklar = `special:page_front`
   osv; typografi/palett = `'document'`). Okänd nyckel → `'document'` = **ingen scroll** (ärlig
   reserv: hellre stilla än fel hopp). + `pickRevealTarget(pages, scope, viewport) → idx | null`:
   returnerar **null om någon påverkad sida redan är ≥ 50 % synlig** — den som står på produktsida 4
   och ändrar antal per rad ska INTE kastas till sida 3 (rekommendation; Calles "alltid" tolkas som
   "alltid när jag inte redan ser den"). Annars första påverkade sidans index.
2. EN delad `scrollPreviewToPage(container, idx)` i samma fil, ersätter de fyra kopiorna (cleanup i
   samma commit — annars uppstår kopia fem).
3. I `CatalogPage.jsx`: wrappa `onDocumentStyleChange` som vänstermenyn får (`:1193`) →
   `setDocumentStyle(patch)` + `requestReveal(scopeOfStylePatch(Object.keys(patch)))`. Samma wrapper
   runt `setPref('catalogSelectedColumns')` (scope produktsidor) och `setCoverField` (scope
   `special:<pageId>`). Inspektorn får INTE wrappern (Calle: den ligger redan vid det den ändrar).
4. Timing: `requestReveal` lägger scope i state; effekten som ser `measuring → false`
   (`DocumentPreview.jsx:386–391`) utför scrollen EFTER ompagineringen (sidantalet kan ha ändrats —
   Table→Visual gick 4→3 sidor igår). `block: 'start'` med toppmarginal under verktygsraden; korta
   sidor `center`. En pågående användar-scroll (wheel inom 300 ms) avbryter.
5. Kapitel-scope: Inspektorns kapitelval skriver redan nyckeln (`@category-1::Outdoor`) → första
   sidan i den körningen; hooken `useChapterPagination` vet sidindex per körning — exponera det, härled
   inte.
6. Mobil (`CatalogMobile`) och `ReviewMode`: bara hjälparen (punkt 2), inget auto-reveal.

**Följdkort (skriv inte nu):** Kaisa-kommandon som ändrar layout ska använda samma kanal —
"agenten bygger, människan regisserar" kräver att människan SER vad agenten gjorde.

**Mätning:** PostHog `preview_reveal {scope, scrolled: bool, fromPage, toPage}` — andelen
`scrolled:false` säger om 50 %-regeln är rätt satt. Ingen PLG-yta (beteende, inte förmåga).

**Verifiering:** unit på `scopeOfStylePatch` (alla nycklar i CHAPTER_STYLE_KEYS → product-pages;
okänd → document) och `pickRevealTarget` (synlig → null). E2E riktigt scroll-läge: stå på framsidan →
klicka Visual → första produktsidan i vy inom 600 ms och `Page 3 of N` i räknaren; stå på produktsida
4 → ändra antal per rad → INGEN scroll; ändra omslagets kontaktfält från produktsida → framsidan i vy;
byta typsnitt → ingen scroll. Sen Cowork: "kändes hoppet som hjälp eller som att tappa fotfästet?"

**End user:** du ändrar något i menyn och ser direkt vad som hände — utan att leta. Ändrar du något
på sidan du redan tittar på står den stilla.

---
id: selection-reveals-left-menu-row
status: done
done: 2026-08-27 — BYGGT (Opus). `src/lib/selectionToMenu.js`: `menuTargetOf()` LÄSER selektionens
  id — det bär redan kolumnen (`col-<h>::title`, `row-<r>::col-<h>`, `row-<r>::name|image|card`,
  `cat-<type>::<value>`) — och svarar med vilken sektion som ska öppnas och vilken rad som ska pekas
  ut. Ingen ny data, ingen koppling per renderare. `CollapsibleSection` fick `openNonce` (ÖPPNAR,
  stänger aldrig — annars hoppar menyn medan man klickar sig genom en sida), `ColumnFilter` fick
  `highlightIndex` (2 px accentkant + starkare etikett, ingen bakgrundsplatta), CatalogPage bär
  kanalen. Inspektorn rörs INTE: den svarar på "vad är valt?", menyn på "var ändrar jag det?".
  Sidobjekt (omslag, fria objekt, `page::page`) rör aldrig menyn. Telemetri `selection_reveal`.
  Testerna använder de RIKTIGA id-byggarna ur catalogOverrides — hade de skrivit av formatet som
  strängar vore de gröna dagen formatet ändras. 8 unit + 2 e2e, A/B-bevisade. 516 unit, 34 e2e.
kvar: Calles A/B — kortet öppnar även Products › Columns (filterträdet) vid varje produktklick, som
  han bad om; jag misstänker att det är brus (6 rader som skjuter Produktinfo nedåt) och att det
  hellre bör öppnas bara vid kategori-klick. Cowork bör pröva känslan.
priority: P2
tags: [catalog, ux, sidebar, selection, cowork-verify]
created: 2026-08-27
---
## Klick på en produkt/ett fält/en kolumnrubrik i katalogen öppnar Innehåll i vänstermenyn och pekar diskret ut raden — Inspektorn visar objektet, menyn visar var det STYRS
Calle 2026-08-26 (skärmdumpar, tabell-läget): klickar man produkterna i tabellen/korten ska
vänstermenyn öppna Content med **Columns och Product info expanderade**; klickar man en
kolumnrubrik ska "det headervärdet indikeras diskret" i Product info-listan — samtidigt som
Inspektorn visar det selekterade objektet, "så dessa inte krockar". Spegelbilden av
`preview-reveals-first-affected-page` (meny → canvas); det här är canvas → meny. Cowork berömde
igår att kolumndraget i tabellen omedelbart syntes i Product info ("samma sanning, inte två") —
det här gör den kopplingen synlig i BÅDA riktningarna.

**Läget i dag (mätt):**
- Selektionen: `src/hooks/useCatalogSelection.js` (`select(id, role)`, `primarySelected`), id-format i
  `src/lib/catalogOverrides.js:65–89`: cell `row-<rowId>::col-<headerId>`, namn `row-<rowId>::name`,
  bild `row-…::image`, kort `row-…::card`, kolumnrubrik `col-<headerId>::title`, kategori
  `cat-<type>::<value>`. → Kolumnen är alltid härledbar: `headerId` → `headers.findIndex`, `::name`
  → `nameColumnIndex`, `::image` → bildrollens kolumn.
- Vänstermenyns öppna-tillstånd är TRE lokala `useState` utan yttre kanal: `CatalogSidebar.jsx:81`
  `openTabs` (content/design/assets), `CollapsibleSection` (Product info) egen, och `colsOpen`
  (`:426`, Columns-trädet i `ConsolidatedFilters`). Ingen kan öppnas utifrån i dag.
- Product info-listan = `ColumnFilter.jsx`, rader per kolumnindex; ingen markerings-prop finns
  (`grep highlight/active` = bara bildrollens väljare rad 433).

**Fix:**
1. `src/lib/selectionToMenu.js` (ren): `menuTargetOf(selection, headers, nameColumnIndex,
   imageRoleColumns) → { section:'content', open:['products','columns','productInfo'],
   columnIndex | null, productRowId | null } | null`. Kolumnrubrik/cell/namn/bild → `columnIndex`;
   kort/rad → `productRowId` (+ kolumn null); kategori (`cat-…`) → Columns-trädet; sidobjekt
   (`page::page`, omslag, fria objekt) → **null = rör inte menyn**.
2. Kanal in i menyn utan att flytta state: `CatalogSidebar` får prop `reveal = { target, nonce }`.
   Effekt på `nonce`: `openTabs.add('content')`, `CollapsibleSection` får `openNonce`-prop
   (öppnar, stänger aldrig), `colsOpen=true`. **Reveal öppnar, togglar aldrig** — har användaren
   redan allt öppet händer ingenting med layouten.
3. Markeringen: `ColumnFilter` får `highlightIndex`; raden får 2 px accent-kant vänster +
   etiketten i `--fg-1` (diskret, ingen bakgrundsplatta — mät kontrast ≥ 3:1 mot panelen som
   design-lint gör). `ConsolidatedFilters` får `highlightProductId` för All Products-raden. Rensas
   när selektionen tas bort. Ligger raden utanför menyns synfält → `scrollIntoView({block:
   'nearest'})`, annars ingen scroll.
4. `CatalogPage.jsx`: en effekt på `primarySelected` → `setReveal({ target: menuTargetOf(…),
   nonce })`. Bara vid selektion från CANVASEN (klick/marquee), inte när Inspektorn eller Kaisa
   programmatiskt selekterar — annars krockar det Calle vill undvika (flagga `source:'canvas'` i
   `select()`; finns den inte: sätt den, det är ett argument).
5. Inspektorn rörs inte: den fortsätter visa objektet. Menyn visar var objektet STYRS (vilken
   kolumn, vilken produkt). Två ytor, två frågor, ingen krock.
6. Rekommendation att pröva mot Calles ask: **Columns-trädet (Products › Columns = filtren) öppnas
   bara när en kategori/eyebrow är selekterad**, inte vid varje produktklick — det är ett filterträd,
   inte fältlistan, och det tar 6 rader höjd som skjuter Product info nedåt. Calle bad om båda
   expanderade; bygg det så, men A/B:a i Cowork-passet (punkt 8) och stryk om det upplevs som brus.
7. Mobil: nej (menyn är sheet).

**PLG:** ingen ny förmåga, men markeringen ÄR upptäckten av att menyn och canvasen hänger ihop.
Mätning: PostHog `selection_reveal {kind: column|product|category, opened: [...]}`.

**Verifiering:** unit på `menuTargetOf` (alla id-format + null-fallen). E2E: stäng Content → klicka
kolumnrubriken "Pris" → Content + Product info öppna, raden "Pris" markerad, Inspektorn visar
"Column header" (ej `col-h1::title`, se `cowork-technical-labels-leak`); klicka ett kort → All
Products-raden markerad; Escape → markering borta, sektioner KVAR öppna; klicka omslaget → menyn
orörd. Sen **Cowork** (`feedback_cowork_for_ux_feel`): hjälper markeringen, eller hoppar menyn för
mycket? Uppdrag i Drive-inbox efter bygget.

**End user:** klicka på något i katalogen och menyn visar var du ändrar det — utan att leta i
listor. **CTO:** ren UI, ingen datamodell; risken är "menyn hoppar" — därav öppna-aldrig-toggla och
Cowork-passet.

---
id: ingest-url-revert-whole-import
status: done
done: 2026-08-27 — BYGGT (Opus). `src/lib/ingestSnapshot.js` (capture/read/restore, snapshot på
  DISK så den överlever reload), snapshot tas i `runIngestIntent` FÖRE switchen så EN snapshot
  täcker båda benen, `IngestUndoBar` (kvarstående "Inläst från <host> · Ångra inläsningen" i
  DemoBanner), "↺ Återställ demodata" som eget val i brand-väljaren (fixar `id === current`-no-op:en),
  toasten erbjuder hela inläsningen före stilmatchningen, FUNNEL.INGEST_UNDO + DEMO_RESTORE.
  🔑 TVÅ MÄTNINGAR STYRDE DESIGNEN: (1) gästens bilder skrivs ALDRIG till disk
  (useImageStore.persist returnerar tidigt på guestMode) → seeden är bildernas sanning, så
  återställningen kör enterGuestMode(demoBrandId) och lägger snapshotten OVANPÅ (gästens egna
  ändringar före importen vinner över seeden). (2) restore går via `loadSeedTable`, aldrig
  `importData` — annars räknas en ÅNGRING som en import i aktiveringstratten. Verifierat live på
  localhost:5003 i Chrome :9003: importerat läge överlever reload → ångra-baren kvar → klick →
  produkterna + bilderna tillbaka, claim + snapshot rensade; och reseed-vägen fungerar UTAN
  snapshot. Tester: 13 unit (A/B-bevisade) + 2 e2e (A/B-bevisade: båda röda utan ytorna).
  482 unit, 24 e2e, lint rent.
kvar: filsläpp (replaceTable/applyDesign) har SAMMA hål — eget kort. Medlemmar har ingen
  KVARSTÅENDE yta (bara toasten + baren i demot) förrän tolkningspanelens skiva 4 finns.
priority: P1
tags: [ingest, growth, guest, undo, bugfix, plg]
created: 2026-08-27
---
## En URL-inläsning går inte att ångra — och på demot går det inte ens att komma tillbaka till demodatan
Calle 2026-08-26, LIVE i en investerardemo: läste in en butiks-URL som gäst på Maja Linen Studio,
resultatet var dåligt (se `ingest-magento-placeholder-and-sku-names`), "ville snabbt rensa bort denna
URL-tolkade data och återgå till demodatan och bilderna, men kunde inte göra det". Gäst-återvändsgränd
→ P1 (regeln i `feedback_fable_analyze_only`).

**Rotorsak (mätt av sökagent — verifiera fil:rad):**
- UNDO:n från 2026-08-21 täcker BARA design-benet: `applyDesignSpec` (`src/lib/brandIngest.js:78–221`)
  snapshottar `documentStyles/brandColors/brandLogo` (116–120). Själva tabellskrivningen
  `useTableStore.getState().importData(headers, rows)` (`brandIngest.js:490`) tar INGEN snapshot,
  och `canUndoDesign` (`BrandIngestOverlay.jsx:259–270`) exkluderar `kind:'ingestProducts'` — ren
  URL-import får ingen Ångra-knapp alls. Ingen Ctrl+Z heller: `useUndoRedo` bevakar bara
  `useCatalogPageStore`, aldrig `useTableStore`.
- Reload återställer INTE demot — medvetet: `enterGuestMode(…, {keepExistingWork:true})`
  (`useWorkspaceStore.js:71–83`) behåller gästens import så att den inte "ser förlorad ut". Rätt
  beslut för en lyckad import, fel för en misslyckad — och det finns ingen utväg: ingen
  "Återställ demodata" finns (0 träffar), och brand-väljaren i `DemoBanner.jsx:13–17` är no-op för
  samma brand (`if (id === current) return`). Enda vägen är byta till Nordbrenn och tillbaka — det
  hittar ingen.
- Toasten lever 12 s (design) / 6 s (övrigt). Ett beslut som "var det här bra?" tar längre än så.

**Fix (minsta steget — inläsningen som HELHET blir ångerbar, och den är ångerbar tills nästa källa):**
1. `snapshotBeforeIngest()` i `brandIngest.js` före `importData`: sparar de fem stores som
   `enterGuestMode` skriver (table, profile, images, uiPrefs, catalogPages) — samma lista, samma
   ordning, EN funktion (`src/lib/ingestSnapshot.js`), persistad i localStorage under
   `pl-ingest-undo` (så den överlever reload; gästens data är redan där). Tas för ALLA kinds
   (`ingestProducts`, `ingestBoth`, `captureUrl`), gäst som inloggad.
2. **Persistent affordans, inte toast:** så länge senaste källan är en URL-inläsning visar
   tolkningspanelen "Vi läste av" (finns på båda URL-dörrarna) en rad "Inläst från <host> ·
   **Ångra inläsningen**" — och i gästläge visar `DemoBanner` samma sak bredvid brand-väljaren.
   Försvinner först när användaren gör en ny import eller klickar bort den. Toasten behålls som
   första signal.
3. `restoreIngestSnapshot()` skriver tillbaka de fem stores + `clearGuestClaim()` om snapshotten
   var demodatan. Går via befintliga store-actions (skyddsräcke 1), ingen parallell laddare.
4. **"Återställ demodata"** som egen post i `DemoBanner`:s brand-väljare för demobrands (fixar
   `id === current`-no-op: samma brand = reseed med bekräftelse "Det du läst in försvinner").
5. Källboken (`brandSources.js`) ska markera källan `url:<host>` som ångrad så identitetsfält som
   kom från den faller tillbaka — annars ligger butikens logga kvar på Majas katalog.

**PLG** (`.claude/skills/plg/SKILL.md`): yta = tolkningspanelen + demobannern; gest = en knapp;
tillstånd = syns bara när en URL-inläsning är senaste källan; mätning = PostHog `ingest_undo
{kind, host, secondsSinceImport}` — tiden säger om 12 s-toasten någonsin räckte.

**Verifiering:** e2e gäst: /demo → Maja → läs in fixtur-URL (lokal mock) → produkter ersatta →
reload → fortfarande ersatta (dagens beteende bevarat) → "Ångra inläsningen" → Majas 8 rader +
bilder + logga tillbaka, `pl-guest-claim` rensad. Inloggad: samma, utan claim. Unit på
snapshot/restore-paret (round-trip alla fem stores).

**End user:** provar sin butik på demot, ser att det blev fel, klickar Ångra och står på det snygga
demot igen — mitt i ett möte. **CTO:** det här hände i en investerardemo. Ett verktyg som inte kan
ångra sin egen import är inte "agenten bygger, människan regisserar" — regissören måste kunna säga nej.

---
id: ingest-magento-placeholder-and-sku-names
status: done
done: 2026-08-27 — BYGGT (Opus), och KORTETS EGEN PREMISS FÖLL PÅ MÄTNING.
  Calle trodde butiken var byredo.com; den stämde (Magento 2, headless Next.js-front —
  store views us_en/eu_de, /media/catalog/product/cache/-sökvägar). Men symptomet var INTE
  det kortet gissade. Hela dörr 3 kördes mot den riktiga butiken med projektets egen kod:
  24 rader, 20 med bild, 0 namn som såg ut som SKU. Ingen Magento-platshållare fanns på
  sidan över huvud taget, och "0065247009" som Calle såg som ett NAMN är byredos SKU-FÄLT.
  🔑 DEN VERKLIGA ROTEN, mätt på 14 parfymsidor: 13 av 14 är `ProductGroup`, vars gruppnod
  saknar BÅDE bild och pris — allt ligger i `hasVariant`. `collectProducts` pushar gruppnoden
  och RETURNERAR; den kliver aldrig ner. Katalogen fick alltså TOMMA kort för varje parfym
  butiken säljer, inte falska bilder. Efter fixen: 14/14 med bild, pris OCH sku.
  Byggt: `flattenProductGroup` (gruppen vinner där den har värde, varianterna fyller
  luckorna per fält), `pageFallbacks` (og:image/og:title/h1 bärs med som `__page`),
  platshållarvakt (regex + ≥40 %-regel med golv på 5 rader), namnvakt (SKU-namn → h1),
  `detectStoreEngine` (eget fält — `platform` styr normaliseraren och får inte överlastas),
  och INSTRUMENTERING: edge-fn loggar {host, door, engine, products, withLdImage,
  withOgFallback} + host/engine i PostHog `guest_import` + `imagesMissing`. Fixtur:
  riktiga bytes ur byredos bal-d-afrique-sida. 13 nya unit-test, A/B-bevisade.
  🔑 EN FALSK MÄTNING PÅ VÄGEN: en enkel sökning på "mage/" gav 19 träffar på byredos sida —
  alla i ordet "i·mage/". Detekteringen bygger nu på media-sökvägen, som är äkta.
  kvar: Magentos galleri-JSON (`magento-init`) — ingen av byredos sidor behövde den, och
  regeln ska mätas på tre riktiga Magento-butiker innan den skrivs.priority: P2
tags: [ingest, data-quality, bugfix, instrumentation]
created: 2026-08-27
---
## Magento-butik: varje produkt fick Magentos platshållarbild och artikelnumret som namn — och vi loggar inte ens vilken URL det var
Calle 2026-08-26 (skärmdumpar): det grå "M"-märket på alla 17 produkter är **Magentos
standard-platshållare** (`/catalog/product/placeholder/…`), inte ett CDN-skydd. Namnen är
artikelnummer ("0065247009").

**Rotorsak (mätt):**
- Magento är varken Shopify eller Woo → dörr 3 (sitemap → produktsida → JSON-LD) i
  `supabase/functions/ingest-store/index.ts:117–236`. Bild = **enbart** JSON-LD `Product.image`
  (`src/agent/sourceAdapters/storeProducts.js:90`), tas ordagrant utan validering. Ingen läsning av
  `og:image`, `<img data-src/srcset>` finns (`_shared/storeCrawl.js` plockar bara `<a href>`).
  Magento fyller JSON-LD `image` med platshållaren när produkten saknar tilldelad bild ELLER när
  temat lägger riktiga bilder i galleriets JS-config, inte i JSON-LD.
- Namn = **enbart** JSON-LD `Product.name` (`storeProducts.js:86`); ingen h1/og:title-reserv, ingen
  "ser det ut som ett SKU?"-vakt. Butiken skrev artikelnumret i `name` — vi tog det rakt av.
- **0 träffar på "magento"/"placeholder"** i src/ och supabase/. Ingen plattformsdetektering utöver
  Shopify/Woo.
- **Ingen URL loggas någonstans**: edge-funktionen har 0 `console.log`, `edge_fn_usage` saknar
  URL-kolumn, PostHog `guest_import` (`feedImport.js:227–234`) bär `source/ok/products/platform` men
  inte host. Importen går inte att spela upp igen från telemetri — vi måste fråga Calle.

**Fix:**
1. **Platshållarvakt** (`src/agent/sourceAdapters/storeProducts.js`, ren + testbar): en bild-URL
   förkastas om den matchar `/placeholder/|no_selection|/placeholder\.|default-product|noimage/i`
   ELLER om **samma URL** står på ≥ 40 % av produkterna (mönstret avslöjar platshållare oavsett
   namn). Förkastad = tom cell = ärligt "bild saknas" (bildbiblioteket/kolumndoktorn tar vid),
   aldrig en falsk bild.
2. **Fler bildsignaler på produktsidan** (dörr 3, `storeCrawl.js`): JSON-LD → `og:image` →
   `<img>` i `.product-media|.gallery|[data-gallery-role]` med `data-src|srcset|src`, i den ordningen,
   första som passerar vakten. Magento specifikt: `magento-init`-JSON (`"data":[{"img":…}]`) i
   `[data-gallery-role=gallery-placeholder]` — mät på tre riktiga Magento-butiker innan regeln
   skrivs (`reference_measure_dont_derive`).
3. **Namnvakt**: `name` som matchar `/^[\d\s\-_.]{5,}$/` eller är identiskt med `sku` → ta
   `og:title`/`<h1>` om de finns; annars behåll och flagga raden `nameLooksLikeSku` så
   kolumndoktorn (Kaisa) föreslår "Namn saknas — vill du att jag skriver dem ur beskrivningen?".
4. **Plattformsetikett** `platform:'magento'` när `Magento_` i HTML/`X-Magento-*`-headers — bara för
   tolkningspanelen ("Vi läste av en Magento-butik") och telemetrin.
5. **Instrumentering (SIL-regel 1):** edge-funktionen loggar `{host, door, products, imagesKept,
   imagesDropped, platform}` (host är en publik butik, ingen PII) + kolumn `host` i `edge_fn_usage`;
   PostHog `guest_import` får `host`. Utan det är varje misslyckad import ett rykte.

**Behöver Calle:** butiks-URL:en från demon (för fixtur + replay). Ligger `Fler bilder` också på
platshållaren? (Skärmdumpen visar bara "Bild".)

**Verifiering:** unit: platshållar-regex + 40 %-regeln + namnvakt på fixtur ur Calles URL; e2e mot
lokal mock-Magento (sitemap + 3 produktsidor med platshållare i JSON-LD och riktig bild i
`data-src`) → 3 riktiga bilder, 0 platshållare, namn ur h1. Regressions-test: Shopify/Woo-dörrarna
oförändrade (12/16-mätningen från 2026-08-25d ska bestå).

**End user:** klistrar in sin Magento-butik och får sina riktiga produktbilder och namn — eller ett
ärligt "saknas", aldrig 17 grå loggor.

---
id: ingest-url-into-own-brand-not-over-demo
status: done
done: 2026-08-27 — BYGGT (Opus). Demot skrivs aldrig över: en gäst som läser in sin
  butiks-URL får ett EGET varumärke i samma väljare ("Din butik · byredo.com" bredvid
  "Demo-varumärken"), och demot är ett klick bort.
  🔑 KORTETS TEKNISKA VÄG VAR RIKTIG MEN FICK GÖRAS ADDITIV. Att generellt prefixa demots
  nycklar hade brutit två saker kortet inte nämnde: `/demo?bare=1` (PDF-renderaren) och den
  publika demo-exporten skriver BASNYCKLAR direkt, så varje publik demo-PDF hade blivit tom.
  Lösning: demo-varumärkena behåller sitt oprefixade utrymme EXAKT som förut (null →
  basnyckeln), och bara en inläst butik får `guest-<uuid>`. Egen nyckel, inte ACTIVE_TEAM_KEY
  — den kan bära ett gammalt team-id från en inloggad som senare besöker /demo.
  Byggt: `getGuestWorkspaceId/setGuestWorkspaceId` i workspaceKey, `src/lib/guestBrands.js`
  (register + aktivera/lämna/glöm), flippen sker i runIngestIntent FÖRE importData, väljaren
  i DemoBanner med optgroups.
  🔑 TRE FÖLJDFEL SOM HADE VARIT TYSTA: (1) `guestClaim` läste BASE_KEYS rakt av → signup
  hade adopterat DEMOTS produkter i stället för kundens; utrymmet läses nu ur claim-markören,
  inte ur pekaren (claimen körs efter registreringen, då pekaren redan bytt). (2) En inläsning
  som bara hämtade DESIGNEN sätter ingen claim-markör → demoseeden hade körts rakt in i den
  inlästa butikens utrymme vid nästa omladdning; `enterGuestMode` behandlar nu ett aktivt eget
  varumärke som "rör inte". (3) PDF-exporten räknar nycklarna i en FÄRSK webbläsare → utan
  gästpekaren i seeden hade den exporterat demot. 16 nya unit-test, båda de farligaste
  A/B-bevisade.
  Ångra hela inläsningen blev enklare på köpet: det är ett BYTE TILLBAKA (demots data ligger
  orörd), inte en återställning av slices.
  kvar: "Ersätt · Lägg till · Ny katalog" för INLOGGADE i tolkningspanelen — eget slice,
  orört av det här.priority: P2
tags: [ingest, growth, guest, multi-brand, architecture]
created: 2026-08-27
---
## Riktningen: en inläst butik blir ett EGET varumärke bredvid demobrandsen — demot skrivs aldrig över, och "Ersätt · Lägg till · Ny katalog" för inloggade
Calle 2026-08-26 föreslog "URL data › Save to account / Overwrite account data / Clear/Revert".
`ingest-url-revert-whole-import` är det minsta steget (ångra). Det här är den bättre formen.

**Varför:** en gäst som klistrar in sin URL på Maja vill se SIN butik — inte Maja med fel data.
Mentala modellen i brand-väljaren finns redan: "DEMO BRAND · Maja Linen Studio ▾". Låt inläsningen
skapa **"Din butik · <host>"** som ett eget gästbrand i samma väljare. Då är demot orört, jämförelsen
ett klick bort, "ångra" = byt tillbaka, och gäst-claimen vid signup tar det egna brandet (exakt det
"SIGN UP TO SAVE YOUR DATA" lovar). Skydds­räcke 1: additivt — demoseeden rörs aldrig.

**Hinder (mätt):** gästen har EN plats — stores skriver till oprefixade basnycklar (`produlog-data`
m.fl., `DemoPage.jsx:32–39`) eftersom `getActiveWorkspaceId()` är null i demot. Multi-brand
(`catalogKey()::cat-<id>`, `useCatalogsStore`, 2026-08-10) prefixar bara för workspaces. Steget är
alltså: **ge gästen ett workspace-id** (`guest-<uuid>` i localStorage) så samma prefix-mekanism bär
gästens brand — inte en ny lagringsmodell. Claim-flödet (`guestClaim.js`) läser då från prefixet.

**Inloggad — Calles "Overwrite":** i dag ersätter `importData` tabellen tyst även för inloggade
(`brandIngest.js:490`). Tolkningspanelen "Vi läste av" får valet **Ersätt produkterna i <brand> ·
Lägg till · Ny katalog** (default: Ny katalog när brandet redan har produkter; Ersätt kräver
bekräftelse med antal). Samma tre val för Excel/mapp/feed-dörrarna — en import-semantik, inte fyra.

**Ordning:** efter `ingest-url-revert-whole-import` (ångra behövs ändå för "Ersätt"). PLG-grind före
done. Beror på att gäst-workspace-id:t inte bryter `reference_guest_quota_measurement` (kvoten är
per IP, inte per workspace — ok).

**End user:** "här är Maja, här är min butik" i samma meny. **CTO:** det är också vägen till att
gäster får jämföra mallar på egen data utan att någonsin förstöra demot vi visar investerare.


---
id: free-objects-lost-on-reload
status: done
priority: P1
tags: [editor, free-objects, persistence, bug, opus]
created: 2026-08-27
---
## Fria objekt försvinner vid omladdning — de sparas, men renderas inte tillbaka

### ✅ LÖST 2026-08-27 — och roten hade ingenting med fria objekt att göra

**Roten:** `enterGuestMode` (useWorkspaceStore.js) körde `resetPagesForGuest()` på VARJE
/demo-omladdning. Den funktionen bygger `specialPages` från noll (`const pages = {}`) och
återställer `pageOrder` — alltså raderas allt sid-arbete gästen gjort, inte bara fria objekt.
Sedan seedades katalogen om och skrevs med `setState`, som **inte persisterar**. Därav den
exakta symptombilden i kortet: disken behöll `elements: 1` medan storen och DOM:en hade 0.

**Varför vakten inte höll:** `keepExistingWork` — flaggan som DemoPage skickar vid en RESTORE —
kunde bara rädda arbetet när `getGuestWorkspaceId() || hasClaimableGuestWork()` var sant, alltså
när gästen läst in sin EGEN butik. Att redigera katalogen sätter ingen sådan markör. A/B-mätt:
att sätta `pl-guest-claim` för hand räckte inte heller, eftersom `hasClaimableGuestWork()` också
kräver rader på disk — och demots tabell ligger inte i localStorage.

**Fixen:** stämpeln `guestSeedId` i useCatalogPageStore, satt av den nya `applyGuestSeed(payload,
seedId)` (som seedar OCH persisterar, till skillnad från det rena `setState` som fanns förut).
`enterGuestMode` kan därmed skilja **PICK** (välja varumärke → seeda om, det ÄR begäran) från
**RESTORE** (ladda om → rör inte katalogen). Stämpeln behövs för att alla demo-varumärken delar
samma oprefixade lagringsnyckel (`produlog-catalog-pages`) — disken kan bära ett ANNAT
varumärkes katalog, så "disken hade något" är inte ett tillräckligt villkor.

**🔑 SKADAN VAR STÖRRE ÄN KORTET PÅSTOD.** Kortet beskrev fria objekt. Mätningen visade att
**allt** sid-arbete föll: en tillagd sida gick 5 sidor → omladdning → 4. Fria sidor,
sidordning, `row::`-ankare och omslagets fältflaggor låg i samma nollställning. En gäst som
byggde om sin katalog och laddade om fick tillbaka demots utgångsläge.

**Inloggad väg: opåverkad.** `resetPagesForGuest` nås bara via gästvägen och via
`loadSampleIntoWorkspace`, som användaren startar själv. Medlemmens katalog hydreras från disk
vid modul-init och rörs inte.

**Vakter** (alla tre RÖDA före fixen, gröna efter) i `tests/e2e/free-object-insert.spec.js`:
objekt på framsidan överlever · radankrat objekt överlever (och sentinelsidan finns kvar) ·
tillagd sida överlever.

**End user:** du kan äntligen lägga en notis, en badge eller en extra sida i katalogen, ladda om
och hitta den kvar. Förut fick du tillbaka utgångsläget och trodde rimligen att appen tappade
ditt arbete. **CTO:** det gällde demo-ytan — alltså precis den yta besökare och investerare
möter, där "appen tappade det jag gjorde" är det dyraste första intrycket vi kan ge.
**Hittat under bygget av `free-object-insert-placement` 2026-08-27, INTE orsakat av det.**

MÄTT (Playwright, /demo/catalog, Maja): lägg ett fritt objekt på FRAMSIDAN → reload.
`localStorage['produlog-catalog-pages'].specialPages.page_front` har fortfarande
`elements: 1` efter omladdningen, men `document.querySelectorAll('[data-elements-overlay]')`
ger **0** och sidan renderas utan objektet. Alltså: skrivningen håller, återläsningen gör det
inte. Samma sak för radankrade objekt på produktsidor (samma orsak, inte en egen bugg).

Det gäller alltså ALLA fria objekt och är äldre än radankaret — därför eget kort. Det är också
allvarligt: en användare som lägger en notis eller badge på en sida och laddar om tror rimligen
att appen tappade arbetet.

MISSTÄNKT ROT (att verifiera först, mät innan du bygger): demo-ytan hydrerar från molndatat i
`DemoPage.jsx:185` (`cloudData['produlog-catalog-pages'].specialPages`) och/eller kör
seed-vägen över den lokala store-staten vid montering, så användarens `specialPages` skrivs
över med demonens. Jämför med `loadCatalogState` (useCatalogPageStore.js:560) som ersätter
skivan rakt av. Kontrollera OCKSÅ om det gäller en INLOGGAD katalog eller bara /demo — testa
båda innan slutsats; hela mätningen ovan är gjord på demo-ytan.

VERIFIERA: e2e som lägger ett objekt på framsidan, laddar om och kräver att det syns — och
samma sak för ett radankrat objekt på en produktsida. A/B-bevisa (fix av → rött). Lägg dem i
`tests/e2e/free-object-insert.spec.js`, som i dag uttryckligen INTE testar reload och pekar hit.

## Calles önskemål 2026-08-27 (kväll) — sorterade efter Fable/Opus

Calle: "strukturera upp alla mina önskemål enligt vad som är Fable och vad är Opus arbete."
**Fable** = beslutet är öppet (interaktionsmodell, semantik). **Opus** = beslutet är fattat, bygget
är mekaniskt. Ordningen nedan är rekommenderad.
**2026-08-27 (fm, Fable):** båda `needs-fable`-korten är beslutade och omskrivna som Opus-jobb
(`fable-decided`). Rekommenderad byggordning: `free-object-insert-placement` (beslut 1+2 i en PR,
3 i nästa) → `product-card-typography-scale` → `ingest-replace-add-new-for-members` →
`add-image-from-library` → `toolbar-appbar-consistency` → `field-menu-alt-arrows`.

---
id: product-card-typography-scale
status: done
priority: P1
tags: [inspector, typography, ux, opus, fable-decided]
created: 2026-08-27
---
## Produktkortet: All/This + skala ALLA kortets texter tillsammans (relativt eller till EN storlek)

### ✅ FABLE-BESLUT 2026-08-27 — bygg så här (Opus), allt nedan är mätt i koden
**Mätt (roleTypography.js, inspectorTextStyle.js, EditorInspector.jsx:212, elementBodies.jsx:1129):**
- Alla fem roller löses på ETT ställe, `roleTypography.js`, som absoluta px med kaskad
  (`nameFontSize || headerFontSize || fontSize`, desc `|| round(fontSize*0.85)`, eyebrow `|| 8`).
  Ingen multiplikator finns för kortroller (`textScale/fontScale` = 0 träffar i src/). Sidrollerna
  HAR en (`SIZE_SCALE` S/M/L i pageTextStyle.js:22, motiv i filen: "emphasis survives template switch").
- `ScopeToggle` gate:ar bort `productCard` FÖRST i villkoret (EditorInspector.jsx:212); CardBody
  skriver därför ALLTID override på `row-<rowId>::card` (elementBodies.jsx:1153). Kortet har
  **inga dokumentnivå-nycklar** för fyllning/kant/radie/vaddering (grep: bara `cardDensity`, `cardStyle`).
- Normal/Large/Full är grid-span (controls.jsx:245), ingen typografi följer med.
- `setDocumentStyle` är shallow merge (useCatalogPageStore.js:541) och mallarna skriver bara sina
  egna nycklar → en NY nyckel överlever mallbyte utan allowlist. Overrides rörs aldrig av mallbyte.
- "Som värdet" på etiketten kopierar `value.fontSize` per referens (roleTypography.js:49-51).
- `tests/unit/fieldLabelStyle.test.js` + 2 e2e asserterar px-STRÄNGAR.

**Beslut 1 — "relativt" = en MULTIPLIKATOR, inte en omskrivning.** Nyckel `cardTextScale`
(tal, default 1, klamp 0.5–2.0). Skälen: reversibel (Återställ = ta bort nyckeln), överlever
mallbyte (samma filosofi som sidrollernas S/M/L: användarens betoning ska överleva en flip),
agent-läsbar ("gör korttexten större" = ×1.1), inga avrundningsdrift vid upprepade ±.
Omskrivning av fem nycklar förkastad: mallbyte nollar den, upprepade ± driver, och Kaisa kan
inte läsa av vad användaren MENADE.
- Appliceras i resolvern, EN plats: `nameStyle/metaStyle/priceStyle/descStyle/eyebrowStyle(ds, ctx)`
  får ett `ctx = { scale, uniform }` och emitterar `${Math.round(base * scale)}px`. **Inte CSS
  `calc()`/custom property** (förkastat: byter varje inline-sträng → fäller px-asserterande tester,
  och template-DNA/design-lint-jämförelser; vinsten — att överrides skalas automatiskt — är
  inte värd det, se regeln nedan). Nollregression: scale 1 + uniform av ⇒ byte-identiska strängar.
- **Två lager (All × This):** effektiv scale = `ds.cardTextScale × overrides[cardEid].cardTextScale`.
  Kortets This-scale bor som ICKE-CSS-nyckel i kortets override-post (precedens: `sizeVariant`,
  inspectorTextStyle.js:132-136) — lägg `CARD_META_KEYS = ['cardTextScale','cardTextUniform']` i
  catalogOverrides.js och FILTRERA bort dem i `overrideStyle()` så de aldrig når en rå style-spread.
- **Regel för explicita px-överrides på en roll ("Bara detta namn: 20px"): de är slutgiltiga
  och skalas INTE.** "Bara detta" är det mest specifika användaren sagt; en skala på nivån ovanför
  skriver inte över det. Inspektorn visar det som "20 px (fast)" när scale ≠ 1.

**Beslut 2 — "en och samma size" = ett TILLSTÅND, inte en engångsoperation.** Nyckel
`cardTextUniform` (px eller null). På: alla fem roller får `round(uniform × scale)`; av: skillnaderna
kommer tillbaka. Samma två lager (dokument + kortets override-post). Skälet: en knapp som skriver om
fem nycklar går inte att ångra efter mallbyte och går inte att läsa av; ett tillstånd gör båda.
Förval när man slår PÅ: namnets effektiva storlek.

**Beslut 3 — etiketten.** `fieldLabelMode: 'match'` följer automatiskt (kopierar `value.fontSize`).
`'custom'` MED egen px skalas inte (samma regel som explicita överrides); utan egen px följer den
värdet. `'header'` (default) skalas inte — det är dokumentets rubrikstil, inte korttext. Skriv
det i en rad under Text-gruppen när `fieldLabelMode==='header'` och scale ≠ 1: "Etiketten följer
rubrikstilen — välj Som värdet för att skala den med."

**Beslut 4 — All/This på productCard, förval ALLA.** Ta bort `primary.role !== 'productCard'`
ur gate:n. Förval = `hasOverride ? 'override' : 'global'` som för alla andra roller — och det är
RÄTT även produktmässigt: samma smakräcke som i `product-object-position-offset` ("en ändring
betyder normalt att jag designar om MALLEN, inte pillar på ett kort"). Vanessa som vill ha vita
kort menar alla kort. **Konsekvens:** All för fyllning/kant/radie/vaddering kräver fyra nya
dokumentnycklar `cardFillColor`, `cardBorderColor`, `cardRadius`, `cardPadding`, lästa via EN
helper `cardBoxStyle(ds)` i roleTypography.js som kortnoden i PreviewCards/PreviewGrid applicerar
som bas (`applyStyle(cardBoxStyle(ds), overrideStyle(overrides, cardEid))` — mät att
befintliga mallars kortutseende är byte-identiskt när nycklarna saknas). Normal/Large/Full
förblir per kort under båda scoperna (span är per kort till sin natur) — etikettera raden
"Storlek (det här kortet)".

**UI (CardBody, ny grupp "Text" ovanför Fyllning):**
`[A−] 115 % [A+]` (×0.9 / ×1.1, avrundat till 2 dec, klamp) · `Samma storlek: Av · På` + px-fält
när På · `Återställ` (tar bort båda nycklarna i aktivt scope) · en mätrad med effektiva storlekar
"Namn 16 · Pris 14 · Meta 10 · Beskrivning 11 · Överrad 9" (läs ur resolvern, härled inte).
Scope-raden säger "Alla kort (N)" / "Bara detta kort" i objektets språk.

**Mallar/Kaisa:** lägg `cardTextScale`, `cardTextUniform`, de fyra kortnycklarna i
SaveAsTemplateModals nyckellista (en sparad mall bär betoningen). Kaisa: "större/mindre korttext"
→ ±10 % på `cardTextScale`; "samma storlek på korttexten" → uniform på.

**Verifiera:** (1) unit: resolvern med scale 1/uniform null ger identiska strängar som i dag för
alla fem roller + etikett (A/B: fix av → rött); (2) unit: scale 1.15 × kort-override 1.2 =
round(base×1.38); explicit px-override orörd; (3) e2e: markera kort → All → A+ → alla kort växer,
sidantal får ändras (det är innehåll, inte hover); This → bara det kortet; mallbyte → skalan kvar;
(4) `?bare=1` renderar samma storlekar (samma resolver, samma store).

**PLG (grind före done):** yta = Inspektorn vid markerat kort, gruppen Text; gest = A−/A+ (samma
som i Pages/Keynote); tillstånd = "115 %"-chip i gruppen + "(fast)" på låsta roller; mätning =
PostHog `card_text_scale` {scope, value, uniform}. Registrera i `src/lib/capabilities.js`.

### Omfattning vid leverans 2026-08-27 (mätt, inte antaget)
- Dokumentnivån ("Alla kort") gäller ALLA fyra renderare, inklusive Tabell och Editorial —
  de läser samma resolver.
- Per-kort-lagret ("Bara detta kort") är inkopplat i **Kort** och **Rutnät**. Tabellen taggar
  `<td>` med kortets id men spreder aldrig kortets override i en style, så där finns inget att
  koppla in och inget läckage heller. Editorial har inga kortnoder. Utvidga bara om behovet mäts.
- 🔑 Kortnoden går knappt att markera med musen (noll träffpunkter, mätt). Text-gruppen surfas
  därför från kortets TEXTER. Ett eget kort får gärna göra kortet selekterbart (t.ex. klick på
  kortets kant eller ett "markera kortet"-steg i högerklicksmenyn) — då hamnar CardBody på
  riktigt inom räckhåll.

---
### Ursprungligt kort (bevarat)
Calle 2026-08-27: "vi har någon som går att selektera som är Product Card, borde det gå att styra
All or This på sådana? … låt säga att jag vill öka text storleken generellt för mina product cards
texter, allihopa samtidigt, som dom relaterade skillnaderna dom har, att alla ökar eller minskar i
storlek relativt befintliga font storlekar, eller att jag väljer att öka eller minska och bara styra
dom alla (Header + Body, Meta, Eyebrow) till en och samma size."

**Mätt:** `productCard` har CardBody (fyllning/kant/radie/vaddering + Size Normal/Large/Full) men
ingen typografi och ingen All/This-växel (ScopeToggle gate:ar bort rollen i EditorInspector).
Kortets texter är fem roller med egna nycklar (name*/meta*/price*/desc*/eyebrow*) + etiketten
(`fieldLabel*`, 2026-08-27).

**FABLE först — två semantiska val:** (1) "relativt" = en multiplikator (`cardTextScale: 1.15`)
som renderarna applicerar ovanpå varje rolls storlek — ELLER en engångsoperation som skriver om
alla fem nycklarna? Multiplikatorn är reversibel och mallsäker; omskrivningen är vad Calle SER
(siffrorna ändras). (2) "en och samma size" — skriver den fem nycklar till samma tal, och vad händer
med etiketten (Som värdet)? Behöver också avgöras hur "This" på ett kort samspelar med "This" på
kortets namn (två lager override). **Opus sedan:** ScopeToggle för productCard, en "Text"-grupp i
CardBody med ± och "Same size", renderarna läser skalan på EN plats (roleTypography).

---
id: add-image-from-library
status: done
priority: P2
tags: [editor, images, ux, opus]
created: 2026-08-27
---
## + Add → Image ska kunna välja ur bildbiblioteket (mappar, filer, URL:er) — inte bara ny uppladdning
Calle 2026-08-27: "Add image ska kunna välja bland befintligt uppladdat bibliotek, både filer och
bild URLer och kunna browsa i dom olika mapparna som finns, eller som nu med ny filuppladdning
eller URL inklippning."

**Mätt:** `AddMenu.pickImage` (PreviewToolbar) öppnar en fil-input direkt. `LibraryPickerModal`
FINNS redan (src/components/images/) med mappnavigering — den används av bildrollerna. **Opus:**
Add → Image öppnar en väljare med tre flikar: Bibliotek (LibraryPickerModal) · Ladda upp · URL.
Vald biblioteksbild sätts in som fritt objekt med samma `onInsert('image', …)`. PLG-grind före
done (yta: Add-menyn; gest: samma som i dag; mätning: `free_image_insert` med `source`).

### 🔑 EFTERSPEL 2026-08-27 — dörr 2 och 3 fanns i koden men gick inte att NÅ
Calle samma dag: "att det går att addera fria bilder via add som frågar om man vill välja från
biblioteket eller ladda upp". Mätningen visade varför det inte kändes så: `AddImageDialog`
startar på `tab: 'library'` och returnerar då `<LibraryPickerModal>` — men `<Tabs>` renderades
bara i den GREN som körs när `tab !== 'library'`. Eftersom `setTab` bara finns i `<Tabs>` var
Ladda upp och URL **oåtkomliga**. Mätt i DOM:en: 0 flikar, 0 uppladdningsknapp, 0 URL-fält.

**Fix:** `LibraryPickerModal` fick en valfri prop `headerExtra`, och växlaren skickas med dit.
Alla tre dörrarna syns nu i biblioteksmodalens huvud, och vägen tillbaka finns. `Tabs` fick ett
`light`-läge — modalen är vit oavsett tema, så tema-variablerna gav ljusgrå text på vitt i mörkt
läge. Vakt: andra testet i `tests/e2e/add-image-doors.spec.js` (bibliotek → ladda upp → URL →
tillbaka). Det gamla testet var grönt hela tiden: det frågade bara efter dörr 1.

**Läxan, och den är PLG-grindens egen:** kortet passerade grinden på "yta: Add-menyn" — men
grinden mätte att förmågan fanns, inte att alla dess dörrar gick att öppna. En dörr som bara
existerar i koden finns inte i produkten.

---
id: free-object-insert-placement
status: done
priority: P1
tags: [editor, free-objects, ux, opus, fable-decided]
created: 2026-08-27
---
## Ett tillagt objekt hamnar på fel sida — och det saknas placeringsval (On top · Behind · In line)

### ✅ FABLE-BESLUT 2026-08-27 — bygg så här (Opus). Roten är STÖRRE än kortet gissade
**Mätt:**
- `handleInsertElement` (CatalogPage.jsx:631-643) letar närmast viewport-mitten bland
  `[data-special-page-id]` — attributet finns BARA på specialsidor (DocumentPreview.jsx:648).
  Produktsidor är osynliga för loopen: står man på produktsida 7 och trycker + Add landar objektet
  på närmaste SPECIALSIDA (Collection = `page_season`), fallback `'page_front'`. Det är exakt
  Calles symptom — och det handlar inte om "vyn vs markeringen", produktsidor kan inte ta emot alls.
- Fria objekt bor ENBART i `specialPages[pageId].elements`; overlayn monteras bara från
  `SpecialPagePreview.jsx:55`. Hela redigeringsvägen slår upp `specialPages[pageId]`
  (useFreeElementDrag.js:32, useElementTransform.js:17, useFreeObjectKeys.js:19, CatalogPage.jsx:669).
- Selektionen är `{id, role}` (useCatalogSelection.js:15). Specialsidor markeras som
  `<pageId>::cover` (sid-id:t ligger i id:t); ALLA produktsidor delar `page::page` — det finns
  ingen stabil identitet per fysisk produktsida (`data-${dataIndex}`, omräknad vid mätning).
- Z-ordning FINNS men inte i ArrangePanel (som kortet påstod): PreviewToolbar.jsx:497-515 +
  CanvasContextMenu.jsx:383-399 → `usePageEditor.handleLayerAction` (:420) → storens
  `bringToFront/moveForward/moveBack/sendToBack`. Den använder `editingPageId`, inte selektionen.
- Scope-vokabulären är redan beslutad (`scope-vocabulary-per-anchor`): fria objekt är förankrade
  i en SID-INSTANS; "alla produktsidor" är `master-free-objects` (sentinel `__master__`). Detta
  kort beslutar INTE om det igen — det återanvänder sentinel-idén.

**Beslut 1 — var ett insert landar: den MARKERADE sidan; sidan i vyn bara som fallback.**
Add-menyn är ett toolbar-klick, så "under muspekaren" är meningslöst i det ögonblicket (pekaren
är på toolbaren; Cmd+V behåller `viewportPageId`). Markeringen är användarens uttryckliga
påstående, vyn en gissning. Keynote/Canva: infoga går till aktuell slide = den markerade.
- Ny transient post i selektionsslicen: `anchorPage = { kind:'special'|'data', id, dataIndex,
  firstRowId }`, satt vid VARJE canvas-klick (CatalogPage.jsx:791, `closest('[data-page]')`;
  :607-608 bygger redan `{kind,id}` ur `data-special-page-id`) och vid klick i SIDOR-rälsen.
  Aldrig persisterad.
- Upplösning i `handleInsertElement`: (1) markerat fritt objekt → dess sida (`pageOfElement`);
  (2) `anchorPage`; (3) fallback: närmast viewport-mitten över `[data-page]` (ALLA sidor, inte
  bara special); (4) sist `page_front`. Efter insert: om målsidan inte syns, scrolla dit
  (återanvänd `preview-reveals-first-affected-page`-vägen).
- Kaskad-position: `x: 60 + 16·n, y: 60 + 16·n` (n = antal objekt på sidan), så fem inserts
  inte staplas exakt ovanpå varandra.

**Beslut 2 — produktsidor får fria objekt, förankrade i en RAD (`row::<rowId>`).**
Calle: "fri att addera saker vart man vill". Att i stället visa "kan inte på produktsidor" är en
återvändsgränd; att tyst lägga på Collection är dagens bugg. Ankaret som överlever ompaginering
är inte sidan (pagineringsfällan, `scope-vocabulary-per-anchor`) utan RADEN — samma princip som
overrides (`row-<rowId>::…`, catalogOverrides.js:60-63: "never array index").
- Lagring: sentinel-sida `specialPages['row::<rowId>'] = { id, type:'rowAnchor', elements }`.
  Samma trick som `__master__`: addElement/updateElement/drag/transform/copy-paste/Ångra/persist/
  delningslänk/`findFreeEl`/`pageOfElement` fungerar OFÖRÄNDRADE. Sentinels ligger inte i
  `pageOrder` → rälsen, TOC:en, `addFreePage`, enabled-flaggor påverkas inte. Lägg
  `isRowAnchorPage(id)` i storen och en gc (som `gcOverrides`) när raden raderas.
- Rendering: datasidans gren i DocumentPreview monterar `<PageElementsOverlay pageId="row::<id>">`
  för varje rad i `entry.rows` som har en sentinel med element. Flera overlays per sida är ok
  (absolut, full sida, `pointerEvents:none` på tom yta). Objektet påverkar ALDRIG pagineringen
  (overlay) — mät: sidantal före = efter insert.
- Ankarrad vid insert: markerad produkt om selektionen är `row-<id>::…`, annars sidans första
  rad (`anchorPage.firstRowId`, läst ur första `[data-element-id^="row-"]` i sidan vid klicket).
- Beteende att SÄGA i UI (en rad i Inspektorn för sådana objekt): "Följer produkten <namn>. Hamnar
  den på en annan sida följer objektet med; filtreras den bort försvinner objektet tills filtret
  släpps." Det är ärligt och är vad ett ankare betyder.
- `usePageEditor(editingPageId)` måste få `row::<id>` när ett sådant objekt markeras (annars når
  z-knapparna fel sida) — sätt `editingPageId` från `pageOfElement` vid selektion av fritt objekt.
- Marquee: `useMarqueeSelect.js:34` letar `[data-special-page-id]` → även `[data-page]`.
- `?bare=1`: samma komponent → PDF renderar dem (`editable=false`, inert men positionerad).

**Beslut 3 — placering = ett LAGER per objekt (`layer: 'front' | 'back'`), inte en insert-dialog.**
"On top"/"Behind" betyder framför/bakom sidans INNEHÅLL (mallens strukturerade innehåll resp.
produktkorten), inte inbördes ordning — den finns redan (fyra knappar). Bygg:
- `el.layer` (default `'front'`, saknas = front → nollregression). Overlayn monteras TVÅ gånger
  per sida: `back` före innehållet (ovanför sidbakgrund/bakgrundsbild/miljöbild, DocumentPreview
  ~:672-715), `front` efter, var och en filtrerad på lager. Inbördes ordning inom ett lager =
  arrayindex som i dag; de fyra z-knapparna flyttar inom arrayen oförändrat.
- **Inte i Add-menyn.** Ett insert ska vara ETT klick; objektet landar markerat och Inspektorn
  öppnas redan för det (CatalogPage.jsx:628-629). Placeringen väljs där: segment "Placering:
  Framför innehållet · Bakom innehållet" i fria objektets Arrange-del, bredvid de fyra z-knapparna.
  Bakom på en specialsida vars arketyp målar heltäckande bakgrund täcks objektet — det ÄR vad
  bakom betyder; visa "(kan täckas av mallens innehåll)" som hjälptext.
- **"In line with text" — UTANFÖR SCOPE, säg det i UI:t inte alls (ingen gråad knapp).** Det är
  ett flödesobjekt, ett annat objektslag än overlay: på produktsidor ÄR flödet datat (den ärliga
  motsvarigheten är en rad/kolumn i tabellen), på specialsidor är flödet mallens. Byggs bara om
  behovet mäts.

**Ordning:** Beslut 1+2 i EN PR (1 ensam återskapar återvändsgränden), 3 i nästa. Hela e2e
före push (regeln från 2026-08-27).

**Verifiera:** (1) e2e: markera produktsida 3 (av 5) → + Add → Square → objektet finns på sida 3,
sidantal oförändrat, Inspektorn öppen; (2) markera Collection → insert landar där (inte i vyn);
(3) inget markerat, scrolla till produktsida 2 → landar på sida 2; (4) lägg till 8 produkter så
ankarraden flyttar till sida 4 → objektet följer; (5) filtrera bort raden → objektet borta,
släpp → tillbaka; (6) `?bare=1` visar objektet; (7) Ångra tar bort objektet; (8) reload →
kvar; (9) layer back → objektet under korten men över sidbakgrunden (screenshot).

**PLG (grind före done):** yta = Add-menyn (finns) + Inspektorns Placering; gest = samma som
i dag; tillstånd = Inspektor-raden "Följer produkten …"; mätning = PostHog `free_object_insert`
{kind, pageKind: special|row, layer}. Registrera i `src/lib/capabilities.js`.

---
### Ursprungligt kort (bevarat)
Calle 2026-08-27: "Ifall jag adderar något, eller square exempelvis, och har en produktsida
markerad, så hamnar den på övre Collection page, jag vill ju att man ska vara fri att addera saker
vart man vill … det ska gå att lägga dom enligt dom vanliga dokument objekt insert options som
brukar finnas (On top, Behind, In line with text/objects etc)."

**Mätt:** AddMenu säger "onto the page currently in view" — men "in view" avgörs av scrollen, inte
av markeringen; med en produktsida MARKERAD och Collection högst upp i vyn landar objektet på
Collection. Produktsidor är dessutom PAGINERADE (en `data`-entry → N fysiska sidor), så "sidan i
vyn" är inte ens en adress ett fritt objekt kan bo på i dag (fria objekt bor i `specialPages`).

**FABLE först:** (1) Var landar ett insert — markerad sida, sidan i vyn, eller under muspekaren?
(2) Fria objekt på PRODUKTSIDOR kräver en adress som överlever ompaginering (kort
`page-scope-data-pages` / `master-free-objects`). (3) "In line with text" betyder att objektet
blir en del av flödet — det är ett annat objektslag än overlay; troligen utanför scope, säg det.
**Opus sedan:** insert på den markerade sidan (fallback: vyn), z-ordning "Framför/Bakom" finns
redan i ArrangePanel — exponera den i insert-ögonblicket.

---
id: field-menu-alt-arrows
status: done
priority: P3
tags: [catalog, a11y, opus]
created: 2026-08-27
---
## Alt+↑/↓ flyttar markerat fält — resten av `cowork-field-menu-move-up-down`
Menyn är byggd (2026-08-27). Tangentvägen kräver att den EFFEKTIVA ordningen finns utanför
högerklicket; renderaren skickar den i dag bara vid contextmenu. **Opus:** låt PreviewCards/Grid
publicera `cardTextOrder` via selektions-storen (eller ett ref i CatalogPage) och lyssna på
Alt+↑/↓ när selektionen är ett fält och `data-keyboard-scope` inte är aktivt.

---
id: ingest-replace-add-new-for-members
status: done
priority: P2
tags: [ingest, ux, opus]
created: 2026-08-27
---
## Inloggad: "Ersätt · Lägg till · Nytt varumärke" i importen — resten av `ingest-url-into-own-brand-not-over-demo`

### ✅ BYGGT 2026-08-27 — men kortets tredje option FÖLL på mätning
Gästdelen var byggd; för inloggade ersatte `importData` tabellen tyst. Nu frågas det före
skrivningen, med "Lägg till" som förval (det enda valet som inte kan förstöra något) och en
bekräftelse på Ersätt som säger ANTALET rader som försvinner.

🔑 **"Ny katalog" var ett falskt löfte.** Kortet föreslog det som ett sätt att skydda produkterna.
Mätt: tabellen är nycklad på ARBETSYTAN (`wsKey(BASE_KEYS.table)` i useTableStore), en katalog äger
bara DESIGNEN (`catalogKey()` → specialPages/documentStyles). `createCatalog` skriver det själv:
"The table/images (per-brand) are unchanged." En ny katalog hade alltså skrivit över exakt samma
tabell — ett val som LÅTER säkert och inte är det, vilket är värre än att inte erbjuda något.
Det som faktiskt ger produkterna ett eget hem är ett nytt VARUMÄRKE (ny arbetsyta), precis vad
gästvägen redan gör med `startOwnStoreBrand`.

BYGGT: `src/lib/ingestTarget.js` (regeln: fråga bara när det finns något att förlora — inte tom
tabell, inte gäst, inte ren designavläsning), `useTableStore.appendRows` (namnmatchade kolumner,
nya rad-id:n så overrides inte följer med fel produkt), läge trådat genom `runIngestIntent` →
`pullProductsFromUrl`, valsteget i `BrandIngestOverlay`. 12 unit-tester.

TESTTÄCKNING (ärligt): regeln och `appendRows` har 12 unit-tester. Valsteget i UI:t har INGEN
e2e-vakt — det visas bara för en INLOGGAD med produkter, och e2e-sviten har ingen inloggad
session (allt kör /demo, där `isGuest` är sant och frågan med flit inte ställs). Vill man vakta
ytan behövs antingen en testinloggning i sviten eller en exponerad handtag för `isGuest`. Skrivet
här så nästa pass inte tror att ytan är vaktad.

KVAR (eget litet kort vid behov): tredje valet **Nytt varumärke** är förberett i `targetOptions`
men avstängt i UI:t (`canCreateBrand: false`) — det kräver `useWorkspaceStore.createTeam` +
byte + omladdning mitt i en import, och den kedjan ska mätas för sig innan den erbjuds. Samma
tre val för Excel/mapp/feed när dörrarna delar väg.

---
id: toolbar-appbar-consistency
status: done
priority: P3
tags: [editor, design, opus]
created: 2026-08-27
---
## Enhetlighet toolbar ↔ översta app-baren (font, marginal, stil) — mät, motivera varje skillnad
Calle 2026-08-27: "se ifall det är oproffsiga ojämnheter i stil och font, marginal etc. …
skillnader kan ju finnas, men måste väl vara motiverade då." **Mätt så långt:** app-bar 48 px,
etiketter 11–12 px, caps 9 px; toolbar 33 px, 11 px, ADD caps 11. Ramarna är borta (2026-08-27).
### ✅ BYGGT 2026-08-27 — mätt, och bara EN skillnad var oäkta
MÄTT i DOM:en (`tests/e2e/chrome-consistency.spec.js`):

| rad | höjd | versaletikett | kontrollhöjd | etikettfärg |
|---|---|---|---|---|
| app-bar | 48 | 11px / 0.88px / **vikt 500-600** | 31-33 | --fg-3 |
| toolbar | 33 | 11px / 0.88px / **vikt 400** | 28 | --fg-2 |

Den enda ÄKTA ojämnheten var versaletikettens VIKT: samma storlek, samma tracking, samma roll —
två ställen som satte vikt var för sig. Nu läser båda `CAPS` i `src/lib/chromeMetrics.js`.

De övriga fyra skillnaderna är MOTIVERADE och står kvar, med skälet skrivet i chromeMetrics.js
så nästa städning inte "rättar" dem tillbaka: barhöjden (app-baren är appens ram, toolbaren hör
till canvasen och ligger i linje med panelrubrikernas 33 px), kontrollhöjden (följer av barhöjden),
etikettfärgen (app-barens versaler är NAVIGATION med två lägen, toolbarens är alltid tillgängliga
kontroller) och EXPORT (enda primära åtgärden, inverterad med flit).

---
id: field-label-case-rewrite
status: todo
priority: P4
tags: [catalog, typography, data, idea]
created: 2026-08-27
---
## "Inledande stor bokstav i varje mening" och "Växla skiftläge" — dataomskrivningar, inte stilar
Calle listade fem skiftlägen. Tre är CSS och byggda (versaler, gemener, stor bokstav per ord).
De två sista kan CSS inte göra; de är omskrivningar av texten. För ETIKETTEN (en kort sträng) går
det att göra i JS vid rendering utan att röra datat — men är då en fjärde/femte "stil" som beter sig
annorlunda (kan inte ångras med CSS off). Bygg bara om någon faktiskt saknar dem.

## Cowork-triage 2026-08-27
Triagerat av cowork-vakten ur `2026-08-27-rapport-kansla-panelkant-grepp-egenbutik.md` — persona
Vanessa, fokus panelkant som reglage / fältgreppets rännsten / egen butik i varumärkesväljaren /
färgprickar / dolda fälts position / tekniska etiketter, mot `0996795` på prod + /demo. Verdict:
två av sex grepp känns färdiga (dolda fält, Flytta upp/ner), rännstenen sitter — men panelkanten
är en fälla som kan radera hela vänsternavigationen med ett felriktat klick, och den nya
"egen butik"-isoleringen håller inte: byter man tillbaka till Maja efter en URL-inläsning får man
byredos parfymer under Majas namn med rubriken "Axel Arigato". Ej triagerat av Calle.

## Byter du tillbaka till Maja efter en inläsning får du byredos data under Majas namn (Cowork-fynd, blocker)
/demo → Maja (8 produkter, ML-101…ML-108, 3 sidor) → klistrade in `byredo.com` → "Pull in the
products" → laddade om → växlade tillbaka till "Maja Linen Studio" i väljaren. Väljaren står på
Maja, men omslaget säger "AXEL ARIGATO", brödsmulan säger "Axel Arigato Catalog", innehållet är
22 unika byredo-produkter över 5 sidor — Majas åtta linnepjäser är borta. Reproducerat två gånger,
inte ett renderingsglapp. Föregående rapport (2026-08-26) noterade att exakt detta läckage
("Axel Arigato") försvann i `8f81b57` — tyder på att samma trasiga återställningsväg kommit
tillbaka. "Undo import" fixar det, men ingenting talar om att den finns.
REPRO: /demo/catalog → Maja → klistra in `byredo.com` på canvasen → "Pull in the products" →
vänta → ladda om → välj "Maja Linen Studio" i den svarta listens väljare.
NÄSTA: hitta varåterställningsvägen för varumärkesbyte efter inläsning skrivit fel data; jämför
mot fixen i `8f81b57` som löste samma symptom en gång redan.

## "Din butik" dyker inte upp i väljaren förrän du laddar om själv (Cowork-fynd, allvarligt)
Direkt efter att inläsningen rapporterat klart (före omladdning) innehåller väljaren fortfarande
bara "Sample brands" — ingen "Din butik"-grupp. Väljaren står kvar på "Maja Linen Studio", men
byredos 24 produkter ligger inuti den och sidantalet växte 3→5. Först efter en manuell omladdning
blir det rätt (egen "Your shop · byredo.com"-grupp, egen katalog). I minuten som betyder något ser
det ut exakt som det gamla destruktiva beteendet — och nästan ingen laddar om av sig själv.
REPRO: läs in en butiks-URL → titta i varumärkesväljaren direkt, före omladdning.
NÄSTA: låt "Din butik"-gruppen dyka upp i samma ögonblick som inläsningen är klar, inte efter reload.

## Panelkantens fäll-ut-chevron är en attrapp — klickar du på den fäller du ihop grannpanelen (Cowork-fynd, allvarligt)
Fällde ihop CATALOG-panelen (fungerar). En liten rund "›" dyker upp vid kanten. Klick mitt på den
fällde INTE ut CATALOG-panelen — i stället fälldes PAGES-listen (sidminiatyrerna) ihop, och hela
vänsternavigationen försvann. Uppmätt med `elementFromPoint`: tre träffytor på 30 px, varav bara
den som INTE ser ut som en knapp (7 px till höger om chevron-ikonen) faktiskt fäller ut panelen.
Två handtag hamnar delvis utanför fönstret (CSS x = −4 och x = 2, sex pixlar isär).
REPRO: /demo/catalog → klicka kanten mellan vänstermenyn och katalogen (fälls ihop) → klicka mitt
på "›" som dyker upp → PAGES-listen försvinner i stället.
NÄSTA: gör chevron-ikonen till den faktiska klickytan (eller ta bort den missvisande ikonen);
största risken är att en användare tappar hela vänsternavigationen utan synlig väg tillbaka.

## Ett långsamt klick på panelkanten gör ingenting alls (Cowork-fynd, allvarligt)
Tryckte ner och släppte på kanten utan att röra musen men höll kvar ~5013 ms mellan ner och upp →
varken hopfällning eller breddändring. Ett snabbt klick (~80 ms) fäller ihop direkt. Gränsen är i
praktiken tid, inte pixlar (rapporten förväntade en 4px/300ms-regel som väljer MELLAN klick och
drag — inte ett tredje utfall där ingenting alls händer). Ingen markör, ingen puff, inget.
REPRO: mousedown på panelkanten, håll ~5s utan att röra musen, mouseup.
NÄSTA: verifiera tidsgränsen i klick/drag-hanteraren i panelkant-koden; ett tveksamt klick ska
fortfarande resultera i hopfällning, inte tyst ingenting.

## Panelkanten är role="button" men Enter och mellanslag gör ingenting (Cowork-fynd, allvarligt)
Kanten är fokuserbar (`tabindex="0"`, synlig fokusring) men Enter och mellanslag gör ingenting i
både utfällt och hopfällt läge. Pilarna fungerar (ändrar bredd, vänsterpil fällde ut en hopfälld
inspektor). En skärmläsare annonserar "Collapse panel, knapp" och Enter gör intet — a11y-brott på
det egna `role="button"`-kontraktet. Extra: bara ett av tre kanthandtag nås inom de första 45
tabbstoppen.
REPRO: tabba till panelkanten, tryck Enter respektive mellanslag.
NÄSTA: koppla Enter/mellanslag till samma hopfäll/fäll-ut-handler som klicket redan använder.

## Färgprickarna ljuger fortfarande — samma fynd som 2026-08-26, inte fixat i den här builden (Cowork-fynd, allvarligt)
Nordbrenn Lighting → Design: COLOR SWATCHES-panelen säger "ON" (Named, Dots, Below text) men noll
prickar renderas (`[data-role="colorVariants"]` finns inte i DOM:en). Fältet Colors i Innehåll →
Produktinfo var obockat — men reglaget säger ingenting om det, ingen förklaringsrad, ingen
"Slå på"-knapp. Bockade man i Colors kom 16 prickar upp direkt, så orsaken är exakt den utpekade.
REPRO: Nordbrenn → Design → COLOR SWATCHES: ON, men Colors obockat i Innehåll → Produktinfo.
NÄSTA: samma fix som föreslogs 2026-08-26 (visa varför reglaget är verkningslöst) verkar inte ha
skeppats än — dubbelkolla mot det äldre kortet innan nytt arbete läggs på.

## Två hover-brickor ligger ovanpå varandra i Design-vyn (Cowork-fynd, skav)
Hovrar produktnamnet på ML-104/ML-105 i Design-vyn (Maja): en lila "BODY TEXT"-bricka i förgrunden
täcker en olivfärgad bricka bakom (bara sista bokstaven syns) och lägger sig samtidigt över raden
ovanför ("Brushed linen 290g" blev "Bru…"). Hovrar man meta-raden i stället fås en ensam korrekt
bricka. DOM:en har rätt etikett (`data-style-label="Product name"`), så trolig orsak är att
grannfältets bricka tänds samtidigt — rapporten kunde inte läsa den bakre brickan för att avgöra säkert.
REPRO: Design-vyn, Maja → hovra produktnamnet på ML-104 eller ML-105.
NÄSTA: undersök varför två style-brickor tänds samtidigt vid hover på produktnamn.

## `page::page` läcker ut som verktygstips på inspektorns rubrik (Cowork-fynd, skav)
Inspektorns rubrik "Product pages · all" bär `title="page::page"` — internt id syns som
verktygstips vid hover. Enda träffen vid en svepning av DOM:en efter synlig text/`title`/
`aria-label`/`placeholder`; de äldre `PRODUCTNAME`/`COLORVARIANTS`-läckorna är borta.
REPRO: hovra inspektorns rubrik "Product pages · all".
NÄSTA: byt `title` till en läsbar sträng eller ta bort attributet.

## Verktygstipset på panelkanten säger fel när panelen redan är hopfälld (Cowork-fynd, skav)
`title` är alltid "Click to collapse · drag to resize", även när panelen redan är hopfälld och det
enda som går är att fälla ut. `aria-label` växlar korrekt till "Expand panel" — texten finns alltså,
men är inte kopplad till `title`.
REPRO: fäll ihop en panel, hovra kanten, läs tooltipen.
NÄSTA: låt `title` följa samma villkor som `aria-label` redan gör.

## Panelbredden överlever inte en omladdning (hopfällt-läge gör det) (Cowork-fynd, skav)
Drog CATALOG-panelen till 300 px, fällde ihop, laddade om, fällde ut — fick tillbaka
standardbredden 200 px i stället för de 300 som sattes. Hopfällt/utfällt-läget sparas korrekt över
omladdning; bredden gör det inte.
REPRO: dra en panel till en egen bredd → fäll ihop → ladda om → fäll ut.
NÄSTA: spara bredden i samma persistens som fäll-läget.

## Calles önskemål 2026-08-27 (sen kväll) — kryssrutan som ljuger

---
id: card-fields-checkbox-truth
status: done
priority: P1
tags: [catalog, cards, templates, ux, trust, opus, fable-decided]
created: 2026-08-27
---
## Ibockat fält som inte syns — "minimal" är ett filter i renderaren, inte en förinställning

Calle 2026-08-27 (Nordbrenn/Luxury Noir, skärmbild): Main + Name + SKU + Material + Light source
ibockade i Product info → kortet visar BARA namnet. *"Ska vi verkligen ha templates som bara visar 1
kolumn data fast flera boxar är itickade? Hellre att templatet är förinställt så bara Name är
ibockat, så följer produkten vår logik fullt ut — och är alla iklickade ska de andra också synas,
helst snyggt."*

### MÄTT (Fable)
- `cardDensity: 'minimal'` gäller **6 av 11 mallar** (nordic-minimal, editorial-red, luxury-noir,
  nordic-grid, monochrome-lookbook, japanese-margin). I den grenen kör BÅDA renderarna
  (`PreviewCards.jsx:416`, `PreviewGrid.jsx:347`) `resolveMinimalFieldOrder`
  (`cardColumns.js:239`), som hårdkodar `[nameColIndex, priceColIndex]` och **kastar allt annat**
  användaren bockat i. Tyst.
- Kryssrutepanelen (`ColumnFilter.jsx`) har **0 träffar** på `cardDensity` — den vet inte att
  mallen kommer att ignorera den. Så UI:t påstår "SKU är på" och kortet säger nej. Det är samma
  klass av fel som fältgreppet ingen hittade och dörrarna som inte gick att öppna: en kontroll som
  ser ut att göra något och inte gör det.
- Två av de sex är **full-bleed** (`heroFullBleed: true`: editorial-red, luxury-noir) — texten
  ligger på en gradient ÖVER fotot. Det är därför "visa alla" är svårare där: fyra rader meta på en
  gradient med fast höjd blir varken snyggt eller läsbart.
- Fältvalet bor i katalogens kolumnval (UI-state per katalog), INTE i `documentStyles`. Mallen
  rör det aldrig i dag. Det är därför förinställningen saknas: mallen kan inte "bocka i" något.

### BESLUT — Calle har rätt, med en nyans
**Principen:** ibockat = renderat. Alltid. Kryssrutan är sanningen; mallen får forma HUR fälten
visas, aldrig OM. (Samma regel som `agentic-legible`: Kaisa måste kunna läsa "material syns på
korten" ur datat, inte ur en renderar-gren.)

**Nyansen:** förinställningen ska vara **Name + Price**, inte bara Name. Cowork R2 fynd 3 står
redan i koden: *"a product catalog card without a price reads as broken"*. Ett lyxkort utan pris
är inte minimalism, det är en lookbook — och det är ett annat val användaren får göra själv genom
att bocka ur. Calles smak avgör; det här är min rekommendation.

### BYGG SÅ HÄR (Opus)
1. **Ta bort filtersemantiken.** `resolveMinimalFieldOrder` slutar kasta fält. Minimal-grenen
   renderar `cardTextOrder` (alla ibockade, i den kuraterade ordningen) i båda renderarna.
   Skillnaden mot normal blir TYPOGRAFISK: namn på egen rad, pris på egen rad (Cowork R2), övriga
   fält som **EN sammanfogad meta-rad** (`SKU · Material · Light source`), mono/caps, liten,
   dämpad, `-webkit-line-clamp: 2`. Beskrivning, om ibockad, egen rad klampad till 2. Det är
   "snyggt inom mallens struktur" — fyra fält på full-bleed kostar en rad, inte fyra.
2. **Mallen förinställer fältvalet vid APPLY.** Nytt fält på mallen, `cardFieldPreset:
   ['name','price']` för de sex minimal-mallarna, `null` = rör inte. Appliceras där mallbytet
   redan sker, via befintlig publik action för kolumnval, genom EN ångra-historik (så ett mallbyte
   som ändrar valet kan ångras). Skrivs ALDRIG vid reload/seed-restore — bara vid uttryckligt byte
   och vid seedning (seeds väljer mall → förinställningen följer med, annars visar /demo plötsligt
   sex rader på Luxury Noir; se punkt 5).
3. **"Density" i LayoutPanel** betyder efter detta bara typografi + meta-rad. Uppdatera i18n-
   texten så den inte lovar filtrering. Ingen ny kontroll.
4. **Vakter:** unit på resolvern (ett ibockat fält tappas aldrig, mutationsverifierat) · e2e:
   Nordbrenn → bocka i SKU → `[data-element-id$="::col-<skuId>"]` finns på kortet (A/B: röd före) ·
   design-lint-fixture `nordbrenn-luxury-noir` i en variant med ALLA fält ibockade — overflow- och
   kontrastreglerna säger om meta-raden håller på gradienten.
5. **MÄT FÖRST, innan punkt 1:** kör design-lint efter att filtret tagits bort MEN innan
   förinställningen finns. Om seedarna har många kolumner valda blir demot fult i det gapet — då
   är det seedens kolumnval som ska rättas, inte renderaren som ska filtrera igen.

**PLG-grind:** ingen ny förmåga, en sanningsfix. Men efteråt ska Kaisa kunna svara på "visa
material på korten" genom att bocka i rutan — kontrollera att kolumnvalet finns i hennes
vokabulär, annars eget kort.

**End user:** *det du bockar i syns. Det du inte vill se bockar du ur.* Ingen mall får tyst
bestämma något annat. **CTO:** en kontroll som inte gör vad den säger är exakt det som får en
betalande att tro att appen är trasig — och det här ligger på sex av elva mallar.

### ✅ SKIVA 1 KLAR 2026-08-28 — filtret borta, ibockat = renderat
`resolveMinimalFieldOrder` → `resolveMinimalFieldSlots`. Minimal-läget renderar nu ALLA ibockade
fält i båda renderarna: namn och pris på egna rader, övriga som EN sammanfogad meta-rad
(`NB-201 · Brushed brass`), liten och dämpad, klampad till två rader. Nollregression: med bara
namn+pris ibockat är slot-listan och markupen identisk med förut.

**TVÅ FEL SOM MÄTNINGEN FÅNGADE, båda på första körningen efter att filtret togs bort:**
1. **Separatorn `·` var en lös textnod** → föll direkt på design-lints selekterbarhetsgrind
   ("oselekterbart objekt (text) ·"). Objektkontraktet gäller varje synlig text, även ett
   skiljetecken. Nu ligger separatorn inne i fältets egen nod.
2. **`gridFieldOrder` föll tillbaka på RÅA `selectedColumns`** (PreviewGrid:126) — bild-, färg-
   och tillbehörskolumner inkluderade. Det gamla filtret dolde det. Mätt: meta-raden på Luxury
   Noir läste `NB-201 · #c4814f, #0e0e0e, #ededed` — färgkolumnen som rå hex. Minimal-grenen
   filtrerar nu på `gridTextColumns`, som filens tre andra konsumenter redan gjorde.

**Mät-först-steget (kortets punkt 5) gav grönt ljus:** design-lint 12/12 med filtret borta och
INGEN förinställning — seedarnas kolumnval gör alltså inte demot fult, varken på overflow eller
kontrast, inte heller på de två full-bleed-mallarna.

**Vakter:** `tests/unit/cardFieldOrder.test.js` (7 test på slot-resolvern, inkl. nollregression och
"tappar aldrig ett ibockat fält") · `tests/e2e/card-fields-truth.spec.js` (3 test). **A/B-bevisat:**
med filtret återinfört blir e2e 1 och 2 röda, med fixen gröna. 610 unit · 66 e2e · 12/12 eval.

🔑 **Två testfällor värda att minnas.** (a) Sidomenyn och drill-in-vyn renderar SAMMA
ColumnFilter, så `:visible` och ett data-fäste matchar båda — och sidomenyns rader rapporterar en
storlek trots att de är bortscrollade i sin overflow-container. Testet klickade i tomma luften och
hade blivit grönt på fel sak. Lösningen är att välja rutan `elementFromPoint` faktiskt når, vilket
också är det enda påstående som betyder något för en människa. (b) Playwrights `click()` — även
med `force` — togglade aldrig rutan: den är kontrollerad (`checked={false}`, raden byter lista vid
onChange) och panelen ritas om, så den syntetiska händelsen nådde inte React. Elementets egen
`.click()` i sidan gör det.

**Steg 3 i planen var ett no-op:** Density-copyn säger bara "Normal / Minimal" och har aldrig lovat
filtrering. Ingen i18n-ändring behövdes.

### ✅ BESLUTAT 2026-08-28 (Calle) — SKIVA 2 avblockerad, men PARKERAD bakom användarsamtalen
Calles princip, ordagrant i andemening: *mallens fältval ska vara byggt på precis samma sätt som om
en duktig designer skapat katalogen från scratch i Produlog — placerat varje bild, valt vilka
Product info-fält som är togglade. Visar mallen bara namn, då är bara Name togglat i Product
info. Annars förstår inte användaren hur mallarna eller verktyget fungerar; det blir en
backend/frontend-krock.* Jag håller med helt — det ÄR objektkontraktet tillämpat på fältvalet:
det finns EN sanning (kryssrutorna), och mallen skriver den, den simulerar den inte.

**Konsekvens för bygget:** `cardFieldPreset` är inte en lista över roller utan mallens
faktiska kolumnval, skrivet till `catalogSelectedColumns` vid uttryckligt mallbyte, genom EN
ångra-historik. Vilka fält varje minimal-mall visar (bara namn / namn+pris) är ett smakbeslut
PER MALL — designögat för just den mallen — och tas i mallfilen, inte som en global regel.
Min rekommendation kvarstår som default (namn+pris, Cowork R2), men mallens kurator får avvika.

**Parkerad, inte påbörjad:** ~2 h Opus. Briefen 2026-08-28 (Thor) säger sluta koda tills tio
samtal är loggade. Skiva 1 gjorde kryssrutan sann; skiva 2 är polish på en förmåga ingen extern
användare bevisligen använder. Byggs när Calle säger till, eller när ett samtal visar att någon
byter mall och blir förvirrad.

### ✅ SKIVA 2 KLAR 2026-08-28 — mallen SKRIVER kryssrutorna
`cardFields` på mallen (semantiskt: `'name' | 'price' | 'description' | 'sku'`, eftersom
kolumnerna heter olika i varje katalog) → `lib/templateCardFields.js` löser dem mot katalogens
kolumner genom cardColumns-kanonen → skrivs in i `catalogSelectedColumns` vid ett UTTRYCKLIGT
mallbyte. Ett `snapshot()` täcker både designen och fältvalet, så Ångra tar tillbaka båda i en
handling — `catalogSelectedColumns` ligger redan med i undo-skivan trots att den bor i en annan
store. Omladdning och seed-återställning passerar aldrig den vägen, så ingen förlorar sitt val.

**Vad mallen INTE rör:** bild-, färg- och tillbehörskolumner. De är egna objektslag med egna
reglage (hjältebild, chips, strip), inte textfält mallen valt bort. Att nolla dem hade tagit
bilderna och färgprickarna ur demot utan att någon bett om det — och de är redan spårbara.

**Fältvalen, ett designbeslut per mall:** de sex minimal-mallarna fick `['name', 'price']`.
🔑 Monochrome Lookbook satte jag först till bara `['name']` (en lookbook säljer på bilden) —
men mallens EGEN beskriving säger *"priset i mono är enda händelsen"*. Mallens uttalade avsikt
vinner över min gissning. Normal-mallarna har medvetet ingen åsikt: de renderar allt ibockat,
så att skriva ett val åt användaren där vore att ta bort utan att ge något.

🔑 **`null >= 0` ÄR SANT I JAVASCRIPT.** `fallbackNameIndex` returnerar `null`, inte `-1`, när
ingen kandidat finns — så `fallback >= 0` släppte igenom `null` och kolumnvalet blev `[0, null]`
för en katalog utan textkolumner. Fångat av ett unit-test som skrevs för att vara uttömmande,
inte för att det misstänktes.

**Vakter:** `tests/unit/templateCardFields.test.js` (11 test: svenska rubriker genom kanonen,
aldrig inköpspris, bilden behålls, ordningen bevaras, tom indata) · `tests/e2e/template-writes-
panel.spec.js` — byter mall och kräver att BÅDE kortet och panelen ändras, och att ETT Ångra tar
tillbaka båda. **A/B-bevisat:** utan mallens skrivning blir e2e röd (8 Material-noder kvar där 0
väntades). 621 unit · 67 e2e · 12/12 eval.

**Nya testfästen** (etiketttext duger inte, den finns i två språk och kan bli hover-titel):
`data-template-card`, `data-template-apply`, `data-sidebar-section` + `data-sidebar-open`.

**NOT om evalen:** design-lint-fixturerna applicerar mallar via `DevCatalogFixture`, inte via
mallväljaren, så de får INTE förinställningen — de renderar seedens fulla kolumnval. Det gör
evalen strängare än verkligheten (fler fält = mer overflow-risk), inte lösare, så inget hål.

## Adoption först (beslutad av Calle 2026-11-01)

Beslut: adoption före monetarisering. Formen på modellen och läsdatumet står i
`specs/kommersiell-modell-2026-11-01.md`. Inga betalflöden byggs före retention-grinden är läst.
Korten nedan är gränserna som ändras under adoptionsfasen, rangordnade efter vad de gör för
återkomst-talet.

---
id: adopt-guest-work-30-days
status: done
priority: P1
tags: [growth, guest, retention]
created: 2026-11-01
---
## Gästens arbete ska finnas kvar i 30 dagar, inte 24 timmar
Tre ställen har samma dygnshorisont: `src/lib/guestBrands.js:22` (väljaren slutar lista
butiken), `src/lib/guestClaim.js:28` (en registrering tar inte längre med arbetet) och
`src/lib/ingestSnapshot.js:45` (ångra hela importen).
**MÄT FÖRST:** pekaren `produlog-guest-workspace-id` ligger kvar efter ett dygn, så en omladdning
visar troligen fortfarande katalogen. Det som faller är väljaren och claimen. Verifiera vilket
som faktiskt försvinner för användaren innan siffran ändras.
**Fix:** guestBrands och guestClaim till 30 dagar via en delad konstant. Ångra-kopian stannar på
24 h (den är en ångra, inte ett arbete).
**End user:** hon provar på måndag, kommer tillbaka på torsdag och hittar sin katalog, och om hon
skapar konto då följer den med.
**Mäts:** återkomst inom 30 dagar (§1 i specen) blir möjligt att mäta för gäster överhuvudtaget.

---
id: adopt-one-brand-per-shop
status: done
priority: P1
tags: [growth, guest, ingest]
created: 2026-11-01
---
## En ny butiksadress blir ett eget varumärke, inte en ersättning
`startOwnStoreBrand` (`src/lib/guestBrands.js:73`) gör ingenting om gästen redan står på ett eget
varumärke, så Goatlane ersattes av Galo (Calle 2026-11-01). Testet
`tests/unit/guestBrands.test.js:59` låser det beteendet och ska skrivas om.
**Fix:** samma host → fortsätt i samma varumärke. Annan host → nytt varumärke i registret och
väljaren. Stores i minnet måste nollställas på samma sätt som demo-onboardingen redan gör
(`OnboardingWizard.jsx` vid `demoMode`, inkl. `loadCatalogState({documentStyles:{}})` från
7cbeb52), annars bär den nya utrymmet med sig förra butikens data. Gäller både
`brandIngest.js:634` och `OnboardingWizard.jsx:1748`.
**Princip (Calle 2026-11-01):** ett varumärke = EN rik produkttabell som växer över tid, och ur
den görs många sorters kataloger (linesheet, lookbook, editioner, custom-däck). Ny butiksadress =
nytt varumärke = ny tabell. Samma adress igen = samma varumärke.
**Admin-räcke:** användaren ska aldrig behöva STYRA varumärken för att se en snygg katalog.
Varumärket skapas, namnges (ur hosten) och väljs automatiskt; väljaren är en genväg för den som
vill jämföra, aldrig ett steg i flödet. Ingen dialog "vill du skapa ett nytt varumärke?".
**PARKERAD designfråga (omdömesmodellen, inte det här kortet):** vad gör en andra import av SAMMA
adress med tabellen — ersätter, slår ihop (nya produkter in, ändrade priser uppdateras) eller
frågar? Svaret avgör om tabellen faktiskt kan "växa över tid". Hänger ihop med
`ur-goatlane-import-existing-account` (tabellsammanslagningen). Det här kortet behåller dagens
beteende för samma host.
**End user:** hon kan läsa in sin egen butik och en konkurrents och växla mellan dem, utan att
någonsin ha administrerat något. Lek är adoption.
**Upptäckt (plg-grind):** väljaren "Din butik · goatlane.com" finns redan; en andra rad räcker.

---
id: adopt-guest-share-link
status: done
priority: P2
tags: [growth, guest, share, loop]
created: 2026-11-01
---
## Gästen kan skapa en delningslänk
**✅ LIVE OCH PRODVERIFIERAT 2026-11-04 (Opus):** Calle körde båda migreringarna och deployade create-guest-share. I prod via Chrome: gästen skapade `maja-linen-studio-zw4avefgxa3b` (owner_id null, guest_key satt, badge på, utgång 2026-12-04), mottagaren öppnade den (open + page_view + badge_click i share_events), gästens kroke visade "Öppnad en gång…", och ett andra försök från samma IP gav veckotaket. Kontoövertagandet (claim_guest_shares) är enhets-/e2e-testat men inte provat i prod: det kräver ett nytt konto. Testlänken ligger kvar (går ut 2026-12-04) och IP:ns veckokvot är förbrukad.

**Attributionen 2026-11-04 (Opus):** kortets "en rad i markGuestWork" var redan byggd i a98f974 (`via`/`share_id` på `activation_signup` via `pl-attr`). Två riktiga hål stängda: (1) `pl-attr` var first-touch-wins, så en återkommande besökare som klickade badgen räknades aldrig som `via:'share'`. `mergeAttribution` låter första delningsvägen vinna över ett tidigare vanligt besök, allt annat orört. (2) `guest_import` bär nu `via`, så tratten badge_click → guest_import → activation_signup går att läsa hela vägen. Gästrutans text sa "sparas inte" (fel sedan 30-dagarsregeln), nu: ligger kvar 30 dagar i webbläsaren, egen butik följer med till kontot. **Mätt samma dag (prod, isolerad gästflik, Maja):** en celländring i ett DEMOVARUMÄRKE ligger kvar i `produlog-data` men försvinner vid omladdning (demot seedas om). Gästens EGEN butik ligger kvar 30 dagar. Alltså var min nya gästtext ovan fel för demot, där rutan oftast syns, och railens "sparas inte" var fel för den egna butiken, där railen oftast syns (den kräver importbeslut). Båda väljer nu text på `claimGuardsActiveSpace()`: demo = "exempel: ändringar försvinner vid omladdning" + rutan pekar på "läs in din butik eller skapa konto"; egen butik = "ligger kvar i webbläsaren i 30 dagar". Tredje fyndet: **Enter i en tabellcell kastade gästens ändring** och fällde upp rutan, medan Tab och klick utanför behöll den (gästgrind från före 30-dagarsregeln, `TableRow.jsx` på två ställen). Enter sparar nu för alla. e2e `guest-enter-commits.spec.js`, bevisat röd på gammal kod.

**Byggt efter Calles beslut (1) gästlänk utan konto: ja, (2) badgen alltid på för gäst: ja, (3) tak: 1 länk per vecka. Väntar på att Calle deployar edge-funktionen och kör migreringen.**
- Server: migrering `20261104130000_guest_shares.sql` (`owner_id` nullbar, `guest_key`, villkor owner-eller-gäst, `get_guest_share_opens` för gästens kroke, `claim_guest_shares` som flyttar raderna till kontot och tar bort utgången). Edge-funktion `create-guest-share`: nekar inloggade (de går via RPC:n), IP-tak 1 per 7 dygn via `edge_fn_usage` (`checkGuestUsage` fick valfritt `windowMs`, övriga funktioner oförändrade), globalt 500/månad, bokför före skrivningen, badgen tvingas på, 30 dagars utgång. Ren validering i `_shared/guestShare.js` (Node-testad: tak, badge, storleksgränser, samma id-form som kontots länkar).
- Klient: `GuestShare` i SharePanel ersätter grinden "Logga in för att publicera": EN handling "Skapa länk", sedan länken + "Gäller till …" + kroken ("Öppnad 3 gånger. Skapa ett konto så ser du vilka sidor de tittade på.") + kontodörren (`createShare`-grenen, ny rubrik "Skapa ett konto och se vem som öppnar länken"). Veckotaket: "Du har redan gjort veckans gratislänk…". Nyckeln bor i `pl-guest-share` (inte i claimen: den skrivs om vid varje import och rensas vid adoption). `AuthGuard` kör `claimGuestShares()` för nya konton, oberoende av arbetsclaimen. Attributionen bär `via`/`share_id` från badgens `?ref=share&sid=` till `activation_signup`. Registret: `share-link.when` = `rows > 0 && !firstShareAt` (designTouched struket). Prissidan: länken flyttad till "utan konto" (en i veckan, 30 dagar), kontot = obegränsat med lösenord och utan slutdatum.
- Tester: `tests/unit/guestShare.test.js`, attribution (+2), `tests/e2e/share-guest-door.spec.js` omskrivet (länk direkt, kroken, kontodörren, veckotaket, ingen intern felkod), ersatta serversvar.
- **Mäts (läsdatum 2026-12-27):** `activation_first_share {guest:true}`, `guest_share_claimed {links}`, `share_events` per gästlänk (open, badge_click, product_click), `activation_signup {via:'share'}`.
- **Hittat, ej åtgärdat:** gästmodalens brödtext säger "dina ändringar sparas inte", men gästarbetet sparas i 30 dagar sedan `adopt-guest-work-30-days`.

**⏸ MÄTT 2026-11-04 (Opus), väntar på formbeslut. Inte byggt.** `shared_catalogs.owner_id` är `uuid not null references auth.users`, RLS är ägarbunden (`auth.uid() = owner_id`) och skapandet går via en RPC som läser `auth.uid()`. Gästen har ingen auth-identitet alls (ingen `signInAnonymously` i kodbasen). Två vägar:
- **A. Anonym Supabase-inloggning för gästen** (aktiveras i Auth-inställningarna). Gästen får en riktig `auth.uid()`, tabellen och RLS är oförändrade, och claimen blir `updateUser({ email })` som behåller samma uid: länken följer med av sig själv. Kostnad: varje gäst blir en rad i auth.users (städjobb för anonyma konton äldre än 30 dagar), och captcha/IP-tak krävs mot massregistrering. Rör ALLA gästytor, inte bara delningen, så det är ett arkitekturbeslut.
- **B. Edge-funktion `create-guest-share`** med service role: `owner_id` blir nullbar + kolumn `guest_key` (samma id som `pl-guest-claim`), IP-tak som importerna (`edge_fn_usage`), utgång 30 dagar, och claimen flyttar raderna till kontot. Smalare, men en andra skrivväg in i tabellen och en ny claim-gren.
Rekommendation: B för testet (kortet är en hypotes med läsdatum, och A är för stort för ett test). Beslutet hör till omdömesmodellen eller Calle. Supabase-MCP:n för produlog var nere 2026-11-04, så prod-schemat är läst ur repots SQL, inte ur databasen.

**🧭 FABLE-DOM 2026-11-04: väg B, och PLG-formen bestämd.** Prod läst med `supabase db query --linked`: 4 länkar totalt, 0 skapade senaste 60 dagarna, senaste händelse 2026-07-24. Länken har alltså ingen trafik att optimera; det som byggs är ett TEST med läsdatum, inte en kanal. Väg B vinner av tre skäl: gästens länk får ett eget `guest_key` att mäta på, claimen är en radflytt i stället för en identitetsmodell, och A rör alla gästytor för en yta ingen använder än. Delningslänken har TVÅ människor, och PLG-grinden ställs för var och en:

**Avsändaren (gästen som just fick sin katalog)**
- Yta: kvittot efter importen och exportdialogen. I dag säger SharePanel "Logga in för att publicera" (`shareLoginNeeded`): grinden står exakt i WOW-ögonblicket. Registerposten `share-link` finns men tänds på `designTouched && !firstShareAt`, och en gäst som just importerat har inte rört designen, så rutan visas aldrig för gästen när den är som mest relevant.
- Gest: "Skicka katalogen som en länk" (`plgShareLinkGesture`, finns).
- Tänds när: `rows > 0 && !milestones.firstShareAt` (gäst och medlem lika; `designTouched` stryks ur villkoret, det mätte fel sak).
- Mäts: `activation_first_share {guest: true|false}` + `plg_card {capability:'share-link', action}`.
- **Det gästen får tillbaka är kroken till kontot, inte grinden före länken.** Länken skapas gratis och lever 30 dagar som allt annat gästarbete. Statistiken (öppningar, sidor, klick vidare) kräver kontot: SharePanel visar för gästen "Katalogen har öppnats 3 gånger. Skapa ett konto så ser du vilka sidor de tittade på och kan förlänga länken." Det är bibelns regel (kap 6: belöningen vid toppvärdet, med tak), där belöningen är information i stället för gratismånader, och det följer spec §3 ordagrant: smakprovet är att katalogen går att skicka, magin är att den lever vidare och går att följa. Taket: 3 länkar per gäst-key och IP-takets dygnsgräns som importerna (`edge_fn_usage`).
- **Badgen är inte valbar för en gästlänk.** "Made with Produlog, create yours" är priset för gratis; opt-out är kontots förmån. Det ÄR det klassiska PLG-mönstret och det svar kortet `share-powered-by-loop` punkt 4 lämnade till Calle. Rekommendation: ja. Beslut: Calle.

**Mottagaren (den som öppnar länken)**
- Yta och gest finns redan: badgen + landningen `?ref=share` ("Gillade du katalogen? Gör din egen.") med butiksfältet.
- Saknas: attributionen hela vägen. `ref=share&sid=` läses på landningen och försvinner sedan. Fixen är en rad: `markGuestWork` sparar `{via:'share', sid}` i `pl-guest-claim`, och claimen/signupen skickar `via` som property på `activation_signup`. Då går det att svara på den enda PLG-frågan som betyder något här: hur många konton kom ur en länk.
- Mäts: `badge_click` (död i dag, kortet `share-badge-click-never-recorded` FÖRST) → `guest_import {via:'share'}` → `activation_signup {via:'share'}`.

**Exakt fix (ordning):**
1. `share-badge-click-never-recorded` (mätningen måste leva innan testet startar).
2. Migrering: `shared_catalogs.owner_id` nullbar, ny kolumn `guest_key text`, `expires_at` sätts 30 dagar för gästrader, index på `guest_key`. RLS oförändrad (ägarpolicyerna matchar aldrig en gästrad, och gästen läser sin länk via samma publika `get_share`-väg som mottagaren).
3. Edge-funktion `create-guest-share` (service role): tar snapshot + `guest_key`, IP-tak via `edge_fn_usage` (`fn='create-guest-share'`, 3/dygn), returnerar id med varumärkets slug som i dag.
4. `SharePanel`: gästen får skapa (ingen `authed`-grind på knappen), inställningarna (lösenord, mottagare, utgång, badge av) visas som låsta rader med EN gest: "Skapa konto så kan du låsa, förlänga och ta bort raden längst ned". Statistikraden för gäst = kroken ovan.
5. `claimGuestWork` → RPC `claim_guest_shares(guest_key)`: sätter `owner_id = auth.uid()`, nollar `guest_key`, förlänger `expires_at`. Körs i samma claim som bilderna (`claim-carries-library`).
6. Registret: `share-link.when` ändras enligt ovan; `markGuestWork` bär `via/sid`.
**WOW-grinden:** inget nytt på en förstavy; grinden "Logga in" ERSÄTTS av länken, så förstavyn efter import blir en handling kortare, inte längre.
**Mål och läsdatum (samma som retention-grinden, 2026-12-27):** antal gästlänkar, öppningar per länk, `badge_click` per länk, konton med `via:'share'`. Är gästlänkarna fortfarande ≈0 när grinden är borta är det inte grinden som stoppar delningen; då är PDF:en leverabeln (H6) och kortet stängs utan steg 2.
**Räcke:** en gäst kan dela en katalog byggd av NÅGON ANNANS butik (importen är öppen). 30 dagars livslängd, IP-tak och en "Rapportera"-rad på delningssidan (mejl till hello@) räcker för testet; ingen moderering byggs.
**Kräver av Calle:** (a) ja/nej till gästlänk utan konto, (b) badgen ej valbar för gäst, (c) taket 3 länkar per gäst och dygn.

I dag kräver länken konto (`SharePanel.jsx:276`). Länken är den enda yta där en användare blir en
kanal (bibeln kap 6): mottagaren ser "gjord med Produlog".
**Hypotes, inte bevis:** länken är mätt som vitamin (4 länkar totalt, intervjukit §6). Bygg den
som ett test med läsdatum, inte som en sanning.
**Öppna frågor före bygge:** missbruksskydd (taket per IP som importerna har), livslängd för en
gästlänk (följer gästarbetets 30 dagar?), och att claimen tar med länken till kontot.
**Mäts:** visningar i `shared_catalogs` per gästlänk, och hur många mottagare som klickar vidare.

---
id: adopt-pricing-page-truth
status: done
priority: P2
tags: [growth, copy, trust]
created: 2026-11-01
---
## Prissidan säger "gratis under betan", inte nivåer koden inte har
**✅ KLART 2026-11-04 (Opus).** Nivåkorten borta. Sidan säger "Kostnadsfritt under betan", två listor (utan konto / med konto) skrivna ur grindtabellen i kommersiell-modell §6, ett stycke "Efter betan" (vi frågar innan något ändras, ingenting dras utan ja) och mejlfältet "Skulle du betala för det här?" som enda promotade handling. En + sv via `useLang()`, copy i komponenten som landingCopy. Botten lyfts med `--consent-h`. PostHog `pricing_intent` bär `lang` i stället för nivå; `pricing_tier_click` finns inte längre. **Obs:** byggs `adopt-guest-share-link` ska raden "Dela katalogen med en länk" flyttas till utan konto.

`src/components/auth/PricingPage.jsx` lovar Studio €15 "ett varumärke" och Team €49 "flera
varumärken". Koden ger alla två varumärken och obegränsat med kataloger, och affärsplanen säger
169/549/2 190 kr. Tre sanningar.
**Fix:** en sida som säger att allt är gratis under betan, vad ett konto ger (sparat, delning,
två varumärken), och mejlfältet "jag skulle betala" kvar som betalviljesignal. Inga nivåkort.
Passerar `wow-grinden` (prissidan är en förstavy från landningssidan) och `copywriter`.
**End user:** hon läser inget som visar sig vara fel när hon väl provat.

---
id: adopt-dead-export-gate
status: todo
priority: P3
tags: [cleanup, guest]
created: 2026-11-01
---
## Ta bort den oanvända gästgrinden för PDF-export
`guestGateTitleExportPdf` finns i `GuestSignupModal.jsx:14`, `useGuestModal.js:10` och
`usePersist.js:46`, men ingen yta anropar den och `render-pdf` släpper /demo medvetet. Beslutet
2026-11-01 är att PDF:en ÄR smakprovet för gäster. Radera nyckeln, texten på båda språken och
grenen i `usePersist`, så ingen session "kopplar in" den av misstag.
**End user:** ingen ändring; den som exporterar utan konto fortsätter att få sin PDF.

## Granskning tabell + bildbibliotek (Fable 2026-11-01) — `specs/granskning-tabell-bibliotek-2026-11-01.md`
Domen i korthet: med snäll data håller tabellen; med en riktig butiksimport faller förstavyn, och
biblioteket är en ö. Korten nedan är mätta i prod (goatlane.com som gäst). Varje "exakt fix" är en
hypotes (Fable skrev, Opus mäter före första kodraden).

---
id: tbl-import-first-view
status: done
priority: P1
tags: [ui, table, ingest, wow]
created: 2026-11-01
---
## Första vyn efter en butiksimport: bilden först, texten klippt, utan att hon rör något
**Mätt (goatlane.com, 24 rader, 2026-11-01):** Normal täthet → första raden ~1000 px hög, EN produkt
per skärm. Kompakt → beskrivningskolumnen ~800 px bred, Pris och Bild utanför skärmen. "Fler bilder"
(kommaseparerad lista, 5 adresser) renderas som ett tomt plus.
**Rot:** `TableRow.jsx:328` klipper bara när kolumnen har satt bredd (`hasWidth ? 'truncate' : ''`);
importerade kolumner har ingen. `ImageLibraryCell` tar EN adress, inte en lista.
**Lyfter `column-text-display-settings` (P2, Calles fynd 2026-09-07) till en DEFAULT:** valet i
kolumnmenyn ska finnas, men defaulten för en textkolumn vars längsta cell > ~160 tecken är
"klipp efter 2 rader" (`-webkit-line-clamp: 2`), i båda tätheterna. "Visa allt" blir valet.
**Dessutom:** bildkolumnen med rollen Huvudbild läggs först efter namnet vid import
(`ColumnReviewStep`/`importData`, kolumnordning), och en kommaseparerad bildcell visar första
bilden + "+4". Tabellens visning får ALDRIG ändra cellens innehåll.
**Mät först:** att line-clamp inte bryter radhöjds-mätningen i markering/kopiera (DataTable mäter
inte höjd i dag, men verifiera), och att ljust läge får samma klipp.
**E2E:** importera fixture med 1500-teckens beskrivning → första radens höjd < 80 px, Bild-kolumnen
synlig i viewporten utan horisontell scroll vid 1440 px.
**End user:** hon läser in sin butik och ser 15 produkter med bild, namn och pris på första skärmen,
**✅ Klart 2026-11-01 (Opus):** textkolumner utan satt bredd klipps efter två rader och max 22rem
(`src/components/table/cellDisplay.js` + `.pl-cell-clamp`), valet "Visa hela texten i varje cell" i
kolumnmenyn (`header.textDisplay`), bildcell med kommalista visar första + "+N". Mätt i e2e vid 1440 px:
radhöjd 54 px (Normal) / 48 px (Kompakt), Bild-kolumnen slutar vid 758 px. **Receptet som föll:** att
flytta bildkolumnen först behövdes inte, klippet räckte. Kortets "+4" var fel: "Fler bilder" bär bild
2–5, alltså "+3". Kvar: rätt kolumnmenyn på högerklick i cell (del av `column-text-display-settings`).
inte en textvägg.

---
id: tbl-in-app-store-import-own-brand
status: done
priority: P1
tags: [guest, ingest, bug, regression]
created: 2026-11-01
---
## Appens butiksimport (CSV-menyn) går en annan väg än startsidans och skrev över Majas demo
**Mätt 2026-11-01 i prod efter 9299b6d:** CSV → "Från butik / feed-adress" → goatlane.com → Tillämpa.
Resultat: 24 rader i `produlog-data` (Majas basnyckel, inget `ws-`-prefix), `pl-guest-brands` = null,
väljaren kvar på "Maja Linen Studio", claim `workspaceId: null`. Demot är överskrivet tills
"Återställ demodata". Det är precis den manuella kontroll som bads om i förra svaret; den faller.
**Rot:** `ImportFromUrlDialog.jsx:100-115` kör `importData` + `mirrorCsvImagesToLibrary` +
`finishImport` direkt. Varumärkessteget bor bara i `brandIngest.js:631-660`
(`startOwnStoreBrand` + nollställning + `captureIngestSnapshot`). Två dörrar, två sanningar.
**Exakt fix (hypotes):** bryt ut `beginOwnStoreBrand(url)` ur brandIngest (rad 631-660: skapa
varumärke om gäst, snapshot med previousId, nollställ profil/sidor/styles vid butik→butik) och
anropa den från ImportFromUrlDialog FÖRE `importData`. Samma helper, inte en kopia.
**E2E:** på /demo med Maja aktiv: appens CSV-meny → importera butik → väljaren visar butiken, Maja
orörd vid byte tillbaka, ångra tar tillbaka till Maja.
**End user:** hon läser in sin butik inifrån appen och får ett eget varumärke, demot finns kvar ett
**✅ Klart 2026-11-01 (Opus):** `beginStoreIngest()` i brandIngest delas av båda dörrarna.
**Receptet höll till hälften:** varumärket skapades, men demoradens väljare ritades aldrig om (läser
registret vid render, ingen prenumeration). Nu skickar `startOwnStoreBrand` en händelse som
DemoBanner lyssnar på. Samma brist fanns på Kaisa-/klistra-in-vägen och är fixad där också. E2E:
`tests/e2e/in-app-store-import-own-brand.spec.js`.
klick bort, och "ångra" fungerar likadant som från startsidan.

---
id: lib-store-images-survive-reload
status: done
priority: P1
tags: [images, guest, ingest]
created: 2026-11-01
---
## Butiksimportens bilder finns inte i biblioteket efter en omladdning (gästvägen)
**Mätt 2026-11-01:** efter goatlane-import i appen och omladdning av /demo/images: "Templates
(example folders)", 0 bilder. Tabellen fungerar ändå (cellen bär adressen).
**Rot:** `mirrorCsvImagesToLibrary` skriver i minnet; `useImageStore.persist()` är en no-op i
`guestMode` (`useImageStore.js:162-166`), `hydrate()` likaså. Demo-seeden sätter `guestMode: true`
(`useWorkspaceStore.js:115`).
**Mät först:** gäller det även egna-varumärkes-vägen (startsidans dörr, `enterGuestMode('__onboarding_blank__')`)?
Om `guestMode` inte sätts där persisteras biblioteket under `ws-<guest>-produlog-images` och kortet
krymper till demo-brand-fallet. Om det sätts: samma tapp för varje gäst, och claimen tar aldrig med
biblioteket till kontot.
**Form:** gästens eget varumärke (ws-prefix) ska persistera biblioteket som en inloggad (IDB under
wsKey), bara demo-seedade varumärken ska vara flyktiga. Länkade adresser kostar ingen lagring.
**End user:** hon läser in sin butik, laddar om, och bilderna finns kvar i Bilder, kopplade till rätt
**✅ Klart 2026-11-01 (Opus).** Mätt först: `guestMode` sätts för ALLA gäster (även startsidans väg,
OnboardingWizard:1775), så varje gäst tappade biblioteket. Nu sparar ett eget gästvarumärke biblioteket
under sitt ws-prefix och läser tillbaka det i `enterGuestMode` (även den seedlösa
`__onboarding_blank__`-vägen, som receptet missade). Ett nytt varumärke börjar med tomt bibliotek och
nollade mapp-pekare. **Kvar (nytt hål):** claimen vid registrering flyttar inte biblioteket (det ligger
i IDB, claimen läser localStorage).
produkt.

---
id: lib-trash-leaks-into-catalog
status: done
priority: P1
tags: [images, bug, catalog]
created: 2026-11-01
---
## En slängd bild kan bli huvudbild i katalogen, synas i väljaren och räknas som "täckt"
**Mätt i kod (grep `deletedAt`: 0 träffar i konsumenterna):** `useImageLookup.collectFromFolder`
(`src/hooks/useImageLookup.js:~29-35`), `imageResolve.collectFolderImages` (`:56-82`),
`LibraryPickerModal.collectAll` (`:7-14`), `ImageReplaceDialog.collectAll` (`:7-13`),
`CatalogAssetsPanel.collectImages` (`:19-23`). Endast `FolderView` filtrerar. Store-kommentaren
`useImageStore.js:225-227` påstår att `collectAllImages` är enda chokepointen; det stämmer inte.
**Exakt fix:** EN exporterad `liveImagesOf(folders)` i store/imageResolve som filtrerar `deletedAt`,
och de fem kopiorna ersätts med den (klipp, skriv inte av). Enhetstest: slängd bild med samma SKU
och nyare `createdAt` vinner INTE `pickHero`.
**End user:** slänger hon en bild är den borta ur katalogen också, inte bara ur mappen.
**✅ Klart 2026-11-01 (Opus):** `liveImagesOf()` i `lib/imageResolve`. Kortet räknade fem kopior,
det fanns sex (formulärvyn) plus fyra ställen som läste trädet rått: bibliotekets tabellvy (visade
slängda bilder!), täckningsfiltret, två heuristiker och autoPopulate. Alla filtrerar nu.

---
id: lib-claim-carries-library
status: done
priority: P2
tags: [images, guest, signup]
created: 2026-11-01
---
## Registreringen tar med tabellen men inte bildbiblioteket
**Mätt i kod 2026-11-01 (under `lib-store-images-survive-reload`):** `claimGuestWorkspace`
(`src/lib/guestClaim.js`) läser tabell, katalog och profil ur localStorage. Gästens bibliotek
ligger sedan i dag i IndexedDB under `ws-<gäst>-produlog-images`, och claimen läser det aldrig.
Länkade butiksbilder återskapas troligen av speglingen när tabellen importeras; egna uppladdningar
och taggningar tappas. **Mät först** vad som faktiskt saknas efter en registrering.
**Form (hypotes):** claimen blir async för biblioteket, läser IDB-nyckeln och skriver via
`loadSeedFolders` efter `importData`; kvittot säger hur många bilder som följde med.
**End user:** hon registrerar sig och bilderna hon jobbat med finns kvar i kontot.
**Utfall 2026-11-03 (Opus):** mätningen var värre än hypotesen. ALLA gästens bilder föll bort,
även butiksbilderna: speglingen URL→bibliotek (`autoImportUrlToLibrary`) körs bara vid
cellredigering, aldrig vid `importData`, så inget återskapade dem. Nu läser `claimGuestWorkspace`
(async) gästens IDB-nyckel `ws-<gäst>-produlog-images` och skriver via ny store-action
`adoptLibrary`: papperskorgen stannar, tomt konto ersätts (mallmapparna), ett konto med bilder
behåller dem och får gästens mappar efter; egna roller och bildval följer med. Kvittot fick
`images`, och för första gången VISAS det: ingen lyssnade på `produlog:guest-claimed`, nu går en
rad till `notice()` ("Ditt arbete följde med: 24 produkter och 31 bilder"). Test:
`tests/unit/claimCarriesLibrary.test.js` (4), `tests/e2e/claim-carries-library.spec.js` (riktig
IndexedDB). EJ provat med en riktig registrering (kräver nytt konto + mejlbekräftelse).

---
id: tbl-health-strip
status: done
priority: P2
tags: [table, kaisa, plg, ui]
created: 2026-11-01
---
## En hälsorad ovanför tabellen: vad som saknas, i ord, med "låt Kaisa laga"
Tabellen visar ingen hälsa utom dubbel-SKU. Kaisa kan fylla luckor, översätta, extrahera, skriva
om (`AssistantWidget.jsx:567-720`) men ingen yta säger det där hon tittar.
**Form:** en rad under verktygsraden, bara när något finns att säga: "3 produkter saknar pris ·
6 beskrivningar är längre än katalogsidan rymmer · 2 saknar bild". Varje del är klickbar
(= filtrera tabellen) och raden slutar med "Låt Kaisa föreslå" som öppnar Kaisa med intentionen
förifylld. Deterministiska räkningar (0 credits) ur `proactive.js`-reglerna; AI först vid klick.
Diff att godkänna, ångra, som i dag.
**Vakter:** WOW-grinden (en promotad handling på raden), PLG-grinden (yta · gest · tillstånd ·
mätning i `capabilities.js`). Raden ersätter Kaisas "proaktiva tips" vid tom tråd, inte lägger till.
**End user:** hon ser direkt vad som fattas för en snygg katalog, och ett klick föreslår lösningen.
**✅ Klart 2026-11-01 (Opus):** `src/lib/tableHealth.js` (ren, enhetstestad) + `TableHealthStrip.jsx`.
Tre delar: saknar pris · saknar bild · beskrivningar längre än produktkortet visar (240 tecken, mätt
mot PreviewCards klipp på 1–3 rader). Klick = filtrera (nya vaktposter `__empty__`/`__long__` bredvid
`__missing__`), "Visa alla rader" släpper. **Ärlighet:** "Låt Kaisa korta dem" är den enda framhävda
handlingen och visas bara när det finns långa texter; priser och bilder kan Kaisa inte hitta på.
Kaisa öppnas med frågan förifylld, inte skickad (ny händelse `produlog:kaisa-ask`). Ersätter Kaisas
pristips i `proactive.js` (WOW: raden ersätter, lägger inte till). Mätning: `FUNNEL.TABLE_HEALTH`
(shown/filter/kaisa). Kvar: Kaisas förkortning tappar tyst rader över 60 (`tbl-batch-cut-at-60-is-silent`).

---
id: tbl-one-language-say-what-happens
status: done
priority: P2
tags: [copy, i18n, table, ui]
created: 2026-11-01
---
## Tabellens verktygsrad: ett språk per skärm, och knappar som säger vad som händer
**Mätt på en skärm (UI = EN, svensk demo-banner):** "PRODUCTS / 8 ROWS", "UNLOCKED", "CSV",
"TOOLS", "NORMAL/COMPACT", "NOTHING SELECTED", "Click a row or cell to inspect it", "CATEGORIES",
"Analyze columns", "SKU builder", "Import CSV", "Export CSV", "DUPLICATE ROW", "DELETE ROW",
"Clear", "Delete selected", "Apply", "Copied N cells", ImportDialog-stegen; och "Dra för att
flytta" på svenska i engelskt UI (`TableRow.jsx:~213`). Täcks inte av `editor-i18n-slice-4`.
**Copy (copywriter-skillen, mamma-testet):** "UNLOCKED" → "Skriv direkt i cellerna: på";
"CSV"-menyn → "Läs in / spara"; "TOOLS" → "Ordna"; "Analyze columns" → "Gissa kolumntyper
igen"; "NORMAL/COMPACT" → ikon med titeln "Tätare rader"; "NOTHING SELECTED" → "Klicka på en
produkt för att se allt om den". Samma lista för bibliotekets "Build catalog from folder",
"Search Pixabay · mood & bg", "Auto-link SKUs", "Linked from a URL", "Expand/Collapse all".
**End user:** varje knapp säger vad som händer när hon klickar, på det språk hon valt.
**Utfall 2026-11-03 (Opus):** 46 nycklar (`tbl*`, `lib*`, `cat*`) på en+sv i verktygsraden, kategori- och samlingstabellen, inspektorn,
bulkraderna, flashraden ("Kopierade 3 celler"), radgreppet, bibliotekets knappar och tabellvy.
Etiketter: "Skriv i cellerna: på/av", "Läs in / spara" (CSV-menyn; tour-id `csv-menu` orört),
"Ordna", "Gissa kolumntyper igen", "Bygg SKU:er av kolumner", "Luftiga/Täta rader" (behölls som
text, inte bara ikon: en ikon utan ord är svårare att hitta), "Klicka på en produkt för att se allt
om den", "Hitta gratis miljöbilder", "Koppla bilder till produkter via filnamnet". Tooltipparna
som upprepade etiketten säger nu konsekvensen. Hjälppanelens CSV-svar pekade på "Data-läget" och
"CSV", nu på Tabeller och "Läs in / spara". Fem e2e-tester letade efter "CSV"/"Normal" och följde
med. Kvar utanför kortet: bildkolumnens meny i tabellhuvudet och ImportDialog-stegen (egna
strängar, inte mätta här).

---
id: tbl-undo-via-undobus
status: done
priority: P2
tags: [table, undo, trust]
created: 2026-11-01
---
## Tabellen har ingen ångra: koppla den till katalogens undoBus
Enda ångra är ett steg för klistra/fyll/klipp/rensa (`DataTable.jsx:~777, 933-1071`). Radera
rad/kolumn, typbyte, SKU-generatorn, CSV-import, massredigering, inspektorns fält: inget.
`src/lib/undoBus.js` är katalogens (session 2026-08-27 slog ihop två stackar); tabellen är inte
registrerad. Kaisa har egen snapshot-ångra (`agentSnapshot.js`).
**Form:** store-wrapper som tar en snapshot av `{headers, rows, meta}` före varje muterande
action (en entry per handling, inte per tangent: debounce på `updateCell` i inspektor/form) och
registrerar i undoBus. Cmd+Z i tabellen går dit när ingen cell-draft är öppen.
**End user:** Cmd+Z fungerar i tabellen som överallt annars.
**✅ Klart 2026-11-01 (Opus).** **Receptet föll:** undoBus finns bara medan katalogsidan är monterad,
på tabellsidan är den en no-op. Historiken bor i stället i `useTableStore` och bokförs i `persist()`
(enda chokepunkten, ~40 actions orörda); samma cell skriven tecken för tecken = ett steg; ett tabellbyte
utan persist (seed, varumärke) tömmer historiken. Cmd+Z / Cmd+Shift+Z / Ctrl+Y. "Radera markerade"
är ett steg och ersätter systemrutan med Ångra i flash-raden (inspektorn behåller sin bekräftelse men
är också ett steg). Fynd på vägen: samtyckesraden täckte flash-radens Ångra för varje förstagångs-
besökare; raden lyfter sig nu över den. E2E `tests/e2e/table-undo.spec.js`.

---
id: tbl-header-type-change-keeps-meta
status: done
priority: P2
tags: [table, bug, data-loss]
created: 2026-11-01
---
## Valutabyte på en grupperad eller dold kolumn tappar gruppen och döljningen tyst
`updateHeaderType` (`useTableStore.js:~588`) bygger om headern som `{id, name, type}` + vald
meta och tappar `hidden`, `color`, `groupOf`, `variantOf`, `lang`, `role`, `imageType`.
`ColumnHeaderMenu` använder den för valuta, decimaler, datumformat och bildroll.
**Fix:** `{ ...header, type, ...meta }` med explicit rensning av bara det som inte gäller den nya
typen. Enhetstest: valutabyte på kolumn med `groupOf` + `hidden` behåller båda.
**End user:** byter hon valuta försvinner inte språkgruppen hon byggde.

**Klart 2026-11-02.** `{ ...header, type }` och en tabell över formatnycklar per typ (`TYPE_META`):
bara de nycklar den nya typen inte kan läsa släpps. Rollen släpps fortfarande alltid, eftersom
menyns "Kategori" och "Tillbehör" är text + roll och typmenyn räknar med det. Fynd på vägen: även
bildrollbytet tappade kolumnens bildmapp (`imageType`), så en mappavgränsad bildkolumn visade
hela biblioteket efter ett rollbyte. Enhetstest `tests/unit/headerTypeKeepsMeta.test.js` (faller på gammal kod).

---
id: tbl-batch-cut-at-60-is-silent
status: done
priority: P2
tags: [kaisa, ai, honesty]
created: 2026-11-01
---
## Kaisas fyll/översätt/extrahera tappar tyst allt över 60 rader
Servern behåller de första 60 (`batch-rewrite/index.ts:224`), klienten delar inte upp och säger
inget. Goatlanes orderark har 78 rader: 18 tappas utan ord.
**Fix:** klienten delar i batchar om 60 och visar "1 av 2" i Kaisa-meddelandet, ELLER säger
"jag tar de första 60 nu, säg till så fortsätter jag". Aldrig tyst.
**End user:** hon vet alltid hur många rader som behandlades.

**Klart 2026-11-02.** Första alternativet: `batchRewrite` delar i omgångar om 60 (78 rader = 2
anrop, två mätta anrop av 50/dygn), arbetsraden säger "(omgång 2 av 2)". Extrahera låser omgång 2+
till omgång 1:s kolumner via instruktionen ("extract exactly these") och rättar värdenas ordning
efter namn. Fallerar en senare omgång (t.ex. dagstaket) visas det som hanns med "Jag hann med 60
av 78 rader, resten är orörda". Servern orörd. Enhetstest `tests/unit/batchRewriteRounds.test.js`.
Ej verifierat live med en riktig 78-raderskörning (kräver inloggat konto och bränner AI-anrop).

---
id: lib-upload-resize-and-cap
status: done
priority: P2
tags: [images, perf, storage]
created: 2026-11-01
---
## Fem uppladdningsvägar läser rå fil utan tak; 200 iPhone-bilder blir ~800 MB JSON per skrivning
Rå `readAsDataURL` utan gräns i `FolderView.jsx:446-466`, mappsläpp `:640-652`,
`CatalogAssetsPanel.jsx:194-216`, `ImageLibraryCell.jsx:41-62`, `PageImagePicker` utan `maxSize`.
Hela trädet skrivs om till IDB vid varje `addImage` (en per fil) och synkas till en jsonb-rad utan
storleksvakt. Bara `AddImageDialog` skalar (1200 px). Två `resizeImage`-moduler
(`src/utils` 1200 px returnerar objekt, `src/lib` 600 px returnerar sträng).
**Fix:** EN `resizeImage` (behåll `src/utils`, 1600 px lång sida, JPEG q0.85, PNG bevaras bara
om den har alfa), anropad från alla fem; filtak 25 MB med vänlig rad; `addImages` i batch (en
persist per släpp). Mät: 50 bilder à 4 MB → JSON-storlek före/efter.
**End user:** hon kan släppa hela fotomappen utan att appen blir seg eller molnet säger nej.

**Klart 2026-11-02.** EN läsare: `src/utils/resizeImage.js` (`resizeImage` + `readImageFile`), och
`src/lib/resizeImage.js` är nu bara loggornas omslag runt den. Bild inom kanten behåller sina
original-bytes (ingen onödig omkodning); större blir JPEG q0.85, PNG bara om bilden faktiskt har
genomskinlighet (mätt i pixlarna, inte i filtypen). SVG och GIF läses rått (vektor och animation).
En fil webbläsaren inte kan avkoda (HEIC i Chrome) faller tillbaka på rå läsning, så inget hänger.
`src/lib/imageUpload.js` läser en fil i taget, och det som nekas (över 25 MB, oläsbart) nämns i
EN notis i stället för att tyst försvinna. **Mätt** (e2e `library-upload-resize`): en 4032×3024
JPEG (brus, värsta fall) gick från en data-URL på 16,5 MB till 1,08 MB och 1600×1200.
Recepten som föll: kortet nämnde fem vägar, det var femton (bibliotekets uppladdning och mappsläpp,
AI-dialogen, katalogens bibliotekspanel, bildcellen, kolumnmodalen, mappimporten, varumärkes-
importen, sidbildsväljaren, katalogens bakgrund, profilens varumärkesbild, kategori-, kollektions-,
formulär- och bildceller). Sidbilder, bakgrund och profilbild får 2400 px, eftersom en helsidesbild
i PDF:en inte ska tappa skärpa i smyg (beslutet stod redan i PageImagePicker). Det fanns ingen
gemensam toast; `notice()` + `NoticeHost` (i båda träden, App och DemoPage) är nu den, och den
är det `lib-no-native-prompts` behöver. `addImages` i batch: en persist per släpp.

---
id: lib-no-native-prompts
status: done
priority: P2
tags: [images, ui, copy]
created: 2026-11-01
---
## Biblioteket använder webbläsarens prompt/confirm/alert på tio ställen
`ImagesPage.jsx:29` (ny mapp), `FolderView.jsx:398-436` (auto-länkning via `alert`, "välj mapp
först"), `:679-697` (byt namn, ta bort), `:1264`, `FolderContextMenu.jsx:47-70`,
`ImageContextMenu.jsx:84-96` (bakgrundsfel). Engelska texter i flera.
**Fix:** samma `ConfirmDialog`/inline-namnfält som tabellen har; resultat som toast, inte alert.
**End user:** inga grå systemrutor mitt i appen.
**Utfall 2026-11-03 (Opus):** receptet föll på antalet: 21 systemrutor i appen, inte tio (13 i
Bilder, resten i tabell, katalog, mallar, varumärken och demots "Återställ demodata"). Alla bytta.
Frågor går via `askConfirm`/`askText` i `src/lib/ask.js` (promise; utan värd = avbrutet, aldrig
hängande) och ritas av `DialogHost` i BÅDA träden med tabellens `ConfirmDialog`, som fått ett
namnfält (`field`). Resultat går till `notice()`. Engelska hårdkodade rader (auto-länkning,
URL-import, mallradering, katalogradering) fick nycklar på en+sv. Fynd på vägen: `ConfirmDialog`
körde handlingen TVÅ gånger när Enter trycktes på en fokuserad knapp (knappens klick + dokumentets
Enter); nu hoppar dokumentlyssnaren över knappar. Test: `tests/unit/ask.test.js` (3),
`tests/e2e/library-no-native-prompts.spec.js` (2, faller på varje systemruta);
`ingest-undo` klickar nu appens dialog i stället för att acceptera en systemruta.

---
id: lib-product-first
status: done
priority: P2
tags: [images, ui, direction]
created: 2026-11-01
---
## Biblioteket öppnar med produkterna och deras bilder, inte med fyra tomma mallmappar
Mätt: första vyn för en ny användare är "Templates (example folders)" med fyra tomma mappar
(`useImageStore.js:115-148` seed). Täckningsvyn säger det rätta ("8/8 SKU") men som en
utvecklarpanel. Tolv roller i en rullgardin.
**Riktning (specen §4):** standardvyn är produkt-först: en rad per produkt med dess bilder,
huvudbilden markerad, "lägg till" på raden; en bild hon släpper på produkten hamnar där. Mappar
och roller blir "Avancerat". Rollen sätts av modellen/filnamnet och visas som en etikett hon kan
ändra. Mallmapparna seedas inte alls för ett tomt bibliotek.
**Vakter:** skyddsräcke 1 (additivt: mappvyn finns kvar), WOW-grinden på förstavyn, PLG-grinden.
Bygg EFTER de fyra P1-korten; detta är ett formbeslut, inte en bugg.
**End user:** Bilder-sidan handlar om hennes produkter, inte om mappar.
**✅ Formbeslut 2026-11-03 (Fable):** `specs/bibliotek-produkt-forst-2026-11-03.md`. Mätt i prod:
förstavyn visar inte en enda produkt; täckningsvyn är redan produkt-först men som procent utan
bilder. Beslutet: vyn "Produkter" (en rad per produkt, bildremsa, huvudbild som ord, rollchip att
rätta, varumärkets bilder sist) blir standard; växlaren Produkter | Mappar; ROLLER/NY MAPP flyttar
till Mappar; täckning per roll bakom en textlänk. EN promotad handling: släpp bilderna på
produkterna. Fem byggkort nedan (`lib-products-view` … `lib-autolink-short-sku`), Opus kör.

---
id: lib-products-view
status: done
priority: P2
tags: [images, ui, direction]
created: 2026-11-03
---
## Bilder öppnar med vyn Produkter: en rad per produkt med dess bilder
Specen `specs/bibliotek-produkt-forst-2026-11-03.md` §2–§4, läsdelen. Ny komponent
`ProductImagesView` i `src/components/images/`, data ur `useTableStore` (rader, SKU via
`SKU_PATTERNS`, namnkolumn som `CoverageView`) + `liveImagesOf(folders)` grupperat på `tags.skus`;
huvudbild via `pickHero(candidates, imageSelections, 'sku', sku)` (ingen rollfilter), ordning
huvudbild först, sedan `createdAt` fallande. Bilder utan SKU → sektionen "Bilder utan produkt".
Huvudrad "{0} produkter · {1} saknar bild" + växel "Visa bara de som saknar bild" + textlänk
"Täckning per bildroll" (öppnar `CoverageView`, bara när ≥ 2 `image-library`-kolumner).
`useUiPrefsStore.imageViewMode` får värdet `'products'` som default (migrera lagrat `'folders'`
→ oförändrat; lagrat `'coverage'` → `'products'`). Växlaren i `ImagesPage` blir Produkter | Mappar;
ROLLER och NY MAPP renderas bara i Mappar. Tre tomma lägen enligt specen §2 (inga produkter ·
ingen SKU-kolumn · inga bilder). `<img loading="lazy">` på remsan; mät en 78-radersimport.
Skriv om `ImageLibraryGuide`-texten (`guideIntro`, tips) till produkt-först. Copy i specen §5.
**Mät först:** att `pickHero` utan roll ger samma huvudbild som tabellens huvudbildskolumn för
Maja (8/8), annars står vyn och tabellen och säger olika.
**Test:** enhetstest på grupperingen (ren funktion `groupImagesByProduct(headers, rows, folders,
selections)` i `src/lib/`): 3 bilder/SKU → 8 rader, 3 utan SKU → sektionen, papperskorg borta,
huvudbild = vald. E2E: /demo/images öppnar med 8 produktrader och "Huvudbild" ×8; växlaren till
Mappar visar dagens mappkort; "Visa bara de som saknar bild" ger 0 rader på Maja.
**WOW-grinden:** ersätter blocket "Bildbibliotek" + mappkorten på förstavyn (flyttar till Mappar).
**End user:** Bilder-sidan visar hennes produkter med sina bilder, och säger vilka som saknar en.
**Utfall 2026-11-03 (Opus):** byggt. `src/lib/productImages.js` (`groupImagesByProduct`, `productHero`,
ren, 5 enhetstester) + `ProductImagesView.jsx`; Bilder öppnar med Produkter, växlaren heter
Produkter | Mappar, ROLLER/NY MAPP/kort-lista-växeln visas bara i Mappar, täckning per roll bakom
en textlänk (≥ 2 bildkolumner) med "← Produkter" tillbaka. **Receptet ändrat på två punkter:**
(1) huvudbilden mättes 8/8 lika med `main` på alla tre demovarumärken, men bara för att demot
lägger huvudbilden först; `productHero` tar därför valt → valt för `main` → senaste `main` →
senaste, så en ny miljöbild aldrig blir "Huvudbild". (2) Standardvyn ligger i en NY prefs-nyckel
`imagesView`: hela prefs-objektet persisteras, så `imageViewMode` var sparad som 'folders' hos
alla och en ny default där hade aldrig syntes. Adresser som bara finns i en tabellcell visas på
raden (märkta "Från tabellcellen"). "Bygg SKU:er" leder till Tabeller (byggaren bor under Ordna)
i stället för att öppnas här. Rutor 72 px: "Main image" klipptes vid 56. Hjälprutan skriven om
till "så hittar bilderna sin produkt". **WOW-grinden:** en sak syns först (produkterna och
räknaren); ingen promotad knapp än, släppytan kommer i `-add`. Ersätter: blocket
"Bildbibliotek" + mappkorten (flyttade till Mappar), ROLLER och NY MAPP (till Mappar),
täckningsikonen (textlänk). Test: `tests/e2e/library-products-view.spec.js` (3); två
bibliotekstester klickar nu Mappar först.

---
id: lib-products-view-add
status: done
priority: P2
tags: [images, ui, plg, ingest]
created: 2026-11-03
---
## Släpp bilderna på produkterna: lägg till, huvudbild och roll direkt på raden
Specen §2 "Släpp", §4 PLG. Kräver `lib-products-view`. Per rad: "+ Lägg till" med tabellcellens
tre vägar (fil via `readImageFiles`, klistra in adress via `addLinkedImage`, välj ur biblioteket
via `LibraryPickerModal`) — återanvänd `ImageLibraryCell`s handlers, bryt ut dem till en hook om
de inte går att dela som de är. Släpp på rad: `addImages(folderId, [{name, src, tags:{skus:[sku],
roles:[roll]}}])` där folderId = mappen för produktens befintliga bilder, annars
`ensureFolder('Uploads')`; roll = `main` om produkten saknar bild, annars
`analyzeImage(filnamn).roles[0] || 'detail'`. INGEN `AiAnalysisDialog` på den här vägen.
Släpp på ytan: `readImageFiles` → `addImages('Uploads')` → `autoLinkImagesBySku(skus)` → kvitto
via `notice()` ("{0} bilder hamnade på {1} produkter · {2} kunde inte kopplas…"). Enkelklick på
bild = `setImageSelection('sku', sku, '', id)` + kvitto; dubbelklick = `ImagePreviewModal`.
Rollchip → `RoleSelect` → `updateImageTags(id, {roles:[r]})`. Drag-över-rad-text.
PLG: post `drop-images-on-products` i `capabilities.js` (slot AFTER_IMPORT, predikat
`rows.length > 0 && missingImageCount > 0 && !milestones.firstImageAddedAt`), nytt
`ACTIVATION.IMAGE_ADDED` i `activation.js` skjutet från `addImages`/`addLinkedImage` första
gången per konto; `TableHealthStrip`s "saknar bild" leder till `/images` med filtret på.
**Mät först:** att `setImageSelection` med tom roll faktiskt styr tabellens huvudbildskolumn när
kolumnen har `imageRole` satt (nyckeln är `sku|värde|roll`): om inte, skriv valet för BÅDE '' och
kolumnens roll, annars väljer hon huvudbild i Bilder och tabellen visar en annan.
**Test:** e2e: släpp en canvas-JPEG på rad 1 → bilden syns i raden med chip "Detalj", ingen
dialog; släpp "ML-105_front.jpg" på ytan → hamnar på Ebba Throw; klick på bild 2 → "Huvudbild"
flyttar och tabellens cell visar samma bild efter navigering till /demo.
**End user:** hon drar in sina bilder, de hamnar på rätt produkt, och ett klick väljer huvudbild.
**Utfall 2026-11-03 (Opus):** byggt. **Mät först föll receptet:** katalogen läser produktbilden ur
ROLLEN `main` (`useImageLookup` → `getProductImage(sku,'main')`) och följer bara ett val bland bilder
med den rollen; att skriva valet för både '' och `main` räckte inte när den valda bilden var en
detalj. Ny store-action `setProductMainImage(sku, id)`: vald bild får `main`, produktens förra
huvudbilder blir `detail` (andra roller behålls), valet skrivs för '' och `main`, en persist.
`src/lib/productImageAdd.js`: `addFilesToProduct` (rad), `addFilesByFileName` (yta; matchar BARA de
nya filerna, så varumärkets miljöbilder utan SKU rörs inte, vilket `autoLinkImagesBySku` hade
gjort), `addUrlToProduct`, `attachLibraryImageToProduct`, `roleForNewImage` (första bilden på en
produkt utan bild = huvudbild, aldrig en andra), `noteImageAdded` → `ACTIVATION.IMAGE_ADDED` +
milstolpe `firstImageAddedAt`. Vyn: släpp på rad (rad lyser, "Släpp här: bilden hamnar på …"),
släpp på ytan med kvitto, EN promotad släppyta bara när någon produkt saknar bild, "+ Lägg till"
(filer · klistra in adress · välj ur biblioteket), klick = huvudbild + kvitto, dubbelklick =
förstora, rollen under bilden klickbar (`RoleSelect`; väljs Huvudbild går det via bytet). PLG:
`drop-images-on-products` i `capabilities.js` (after-import, predikat räknar bara med SKU-kolumn),
TryThisCard får signalen `productsWithoutImage`, hälsoradens "saknar bild" fick länken "Lägg till
dem i Bilder →" (`src/lib/openImages.js`, delas med kortets `produlog:open-images`). Test:
`tests/unit/productMainImage.test.js` (4), e2e +4 i `library-products-view.spec.js` (släpp på rad
utan AI-fråga, släpp på yta via filnamn + kvitto, klick byter huvudbild, inklistrad adress).
Ej i kortet: ångra (bildstoret ligger utanför undoBus).

---
id: lib-mirror-url-list
status: done
priority: P2
tags: [images, ingest, bug]
created: 2026-11-03
---
## En butiks "Fler bilder"-lista blir EN trasig bild i biblioteket
`mirrorCsvImages.js:12` `URL_RE = /^https?:\/\/\S+$/` testar hela cellen; en kommaseparerad lista
utan mellanslag passerar som en adress och `collectImageRecords` skriver en bild med hela listan
som `src`. Tabellen splittar med `imageUrlsOf` (`cellDisplay.js:23`), biblioteket inte.
**Mät först i Chrome:** läs in en butik med "Fler bilder" (Goatlane-raden från granskningen) och
titta i Bilder › Mappar › Auto-imported: en grå ruta med lång `src` = bekräftat.
**Fix:** `collectImageRecords` kör `imageUrlsOf(cell)` och skriver en post per adress; första
adressen behåller kolumnens roll, resten får `detail`. Dedupen på `src` i `addLinkedImage` tar
redan dubbletter. Enhetstest på `collectImageRecords` med en kommalista.
**End user:** butikens alla bilder finns i biblioteket, inte en trasig.

**✅ KLART 2026-11-03.** `collectImageRecords` delar cellen med `imageUrlsOf` (samma som tabellen): en post
per adress, första bär kolumnens roll, resten `detail`. Fyndet var dubbelt: med mellanslag efter kommat
föll listan bort HELT (klarade aldrig `URL_RE`). Test: `tests/unit/collectImageRecords.test.js`.
Ej mätt i Chrome: gästkvoten var slut för dagen.

---
id: lib-no-template-seed
status: todo
priority: P3
tags: [images, cleanup]
created: 2026-11-03
---
## Mallmapparna seedas inte för ett tomt bibliotek
`useImageStore.js:115-148` `defaultFolders` ("Templates (example folders)" med fyra tomma mappar)
är första vyn för varje nytt konto. Mätt 2026-11-03: ingen kod beror på id:n `_templates`,
`produktbilder`, `webshop`, `detaljbilder`, `kategoribilder`, `katalogmaterial`, `bakgrunder`,
`logos`, `general` (träffarna i `imageAnalyzer.js` är filnamnsordlistor). Pixabay och uppladdning
går via `ensureFolder` på namn. **Fix:** `folders: []` som default; `hydrate`/`adoptLibrary`
oförändrade. Kolla `TypeAssignmentWizard` och `CatalogAssetsPanel` som kan anta att "Catalog
Assets" finns (de ska `ensureFolder`). Efter `lib-products-view`, annars blir Mappar tom utan ord.
**End user:** inga påhittade mappar i hennes bibliotek.

---
id: lib-autolink-short-sku
status: todo
priority: P3
tags: [images, ingest]
created: 2026-11-03
---
## Auto-länkning matchar inte SKU:er på två tecken mot allt
`autoLinkImages.js:108` godtar `n.length >= 2` och matchar som delsträng; "AB" träffar varje
filnamn med "ab". **Fix:** minst 3 tecken, och träff bara på tokengräns (`(^|[^a-z0-9])sku([^a-z0-9]|$)`
efter normalisering). Enhetstest: "ML-105_front.jpg" ↔ ML-105 ja, "ML-1" nej mot ML-105,
"AB" matchar inget. Används av ytsläppet i `lib-products-view-add`.
**End user:** en bild hamnar på rätt produkt, inte på alla som liknar.

---
id: tbl-perf-memo-and-persist
status: todo
priority: P3
tags: [table, perf]
created: 2026-11-01
---
## Mät tabellen på 100+ rader innan "stora kataloger" lovas
Ingen virtualisering; `TableRow` inte memo:ad, nya closures per render (en markering ritar om alla
rader); inspektor/form/radredigering kör `updateCell` per tangent och varje store-anrop gör
`JSON.stringify` av hela tabellen till localStorage; massradering = N persists; sök utan debounce;
`indexOf`-loopar i kopiera/klistra (O(n²)). **Mät först** med 200 rader × 12 kolumner: tid för
markering, tangent i inspektorn, Cmd+A/Cmd+C. Åtgärda bara det som mäts över 100 ms.
**End user:** 200 produkter känns lika snabbt som 8.

---
id: lib-small-fixes
status: todo
priority: P3
tags: [images, cleanup]
created: 2026-11-01
---
## Småfel i biblioteket, en lista
· `hasAiKey()` (`aiImageAnalyzer.js:229`) kollar bara Supabase-URL → utloggade erbjuds "AI" och
  får filnamnsheuristik; fråga bara inloggade.
· Kommentaren `aiImageAnalyzer.js:3` säger Haiku 4.5; edge-funktionen kör Sonnet 5.
· Fem kopior av `collectAll` (se `lib-trash-leaks-into-catalog`).
· Död `handleAddSubfolder` (`FolderView.jsx:677-681`).
· `ImageLibraryCell` med `imageType '__all__'` anropar `addImage('__all__')` som inte matchar en
  mapp (`useImageStore.js:462-486`): uppladdning i cellen landar kanske ingenstans. **Mät i Chrome.**
· Studio-bakgrund: `brand/soft` och `portrait/landscape` finns men UI skickar alltid `white, square`;
  kvoten kontrolleras en gång före batch. Antingen tänd valen eller stryk koden.
· Bibliotekets `<img>` saknar `onError`: död länk = grå ruta utan ord. Återanvänd
  `useImageFailures`.
· Ingen urklipps-paste av bild (`onPaste` finns inte).
· SKU-kolumnen hittas med tre olika regex (`TablePage.jsx:~416`, `DataTable.jsx:462`,
  `ImageContextMenu.jsx:46`, `CoverageView.jsx:33`); kortet `datatable-sku-canonical` täcker det.

---
id: tbl-tests-store-and-grid
status: todo
priority: P3
tags: [table, test]
created: 2026-11-01
---
## Ingen enhetstest för useTableStore, ingen e2e för kopiera/klistra, kolumnmenyn, formulärvyn
Finns: tangentbordsscope, CSV-menyns ordning, kategori-metadata. Saknas: `useTableStore`-actions
(importData, updateHeaderType, removeColumns, groupColumns index-remap), `skuBuilder.js`,
`langVariants.js`, DataTable kopiera/klistra/fyll/ångra, SKU-generatorn, massradering, tomvyn.
Skriv testerna i samma kort som fixarna ovan (varje `tbl-*` bär sitt test), plus en
store-svit som grund.

## Butiksdörren 2026-11-03 (Fable) — vanbruun.com mätt: länken är inte felet
Calles fynd: `https://vanbruun.com/` ger "We found product pages but could not read product data
from them". Hypotesen var att startsidelänken är fel och att en undersida (t.ex. Vigselringar)
skulle fungera bättre, och att vi borde föreslå eller byta till den automatiskt. **Mätt i kod,
curl och Chrome samma förmiddag: hypotesen faller på två oberoende ställen.** Kortet nedan säger
vad som faktiskt hände och vad som är sant att bygga. Receptet är en hypotes (Fable skrev, Opus
mäter före första kodraden).

---
id: ingest-store-shell-honest-answer
status: done
priority: P2
tags: [ingest, copy, ux, i18n]
created: 2026-11-03
---
## Butiksdörren svarar ärligt när butiken bygger sina sidor i webbläsaren: "inget fel på din länk"
**✅ KLART 2026-11-03 (Opus, 96625b7 + a4869fd).** Servern skickar `reason` (client-rendered · blocked · no-products) och sidräknare i notes. Klienten översätter via `importErrorText` (en tabell för onboarding och tabelldialogen), copy genom copywriter-skillen: "Inget fel på länken. Din butik visar sina produkter först när sidan laddats i en webbläsare, och dit når vår läsare inte än." Gästflödet får "Ladda upp kalkylark →" som öppnar filrutan. **Avvikelse från receptet:** bit 3 (hjälpraden "startsidan räcker") byggdes inte: WOW-grinden, felraden säger det redan när det behövs, och kvittot visar redan värdnamnet. Kaisa-vägen (brandIngest `userError`) visar fortfarande serverns engelska text. **Kräver edge-deploy av ingest-store (v10).**
**Mätt på vanbruun.com 2026-11-03 (Centra, egen headless-storefront):**
- `storeOriginFromUrl` (`supabase/functions/_shared/storeCrawl.js:22`) **kapar bort sökvägen**. Vad
  användaren än klistrar in, startsida eller `/sv-se/vigselringar/man/platina`, blir det
  `https://vanbruun.com`. En "föreslå bättre undersida"-gest eller en auto-swap skulle alltså vara
  en kontroll som ljuger (se `reference_disconnected_control`): den ändrar ingenting i servern.
- Dörr 1 (`/products.json` → 302 till HTML) och dörr 2 (Woo Store API → 404) faller korrekt.
- Dörr 3: robots.txt pekar ut 7 språksitemaps; `sv-se.xml` bär 595 adresser, alla under `/sv-se/`,
  produkterna är toppslugs (`/sv-se/bianca`) blandade med `/sv-se/gdpr`. `productPathRe`
  matchar inget → `matched: false` → stickprovet ger `learn:none:no-ldx10` → 24 blinda hämtningar.
- Server-HTML:en för en produktsida (1,2 MB) bär **ingen** Product-JSON-LD (bara Organization),
  inget `og:image`, ingen `<h1>`, inget pris. Kategorisidan `/sv-se/vigselringar/man/platina`:
  samma tomma skal. **Det finns ingen undersida som hade fungerat.**
- Renderad i Chrome bär sidan `<h1>BIANCA</h1>`, "10 800 SEK" i texten och tre produktbilder
  (`__media-service/img/cms/...`), men fortfarande **ingen** Product-JSON-LD. Priset kommer från
  `__static/current/prices/variants_sek.json`, produkten från `__repo-service/.../product/default.json`:
  en egen, ostandardiserad struktur. En webbläsar-dörr måste alltså läsa DOM:en (h1 · prisregex ·
  största bilder), inte JSON-LD. Det skärper kortet `ingest-headless-storefronts`.

**Varför svaret känns fel för en ny användare:** "We found product pages" säger att vi hittade
produktsidor, så hon drar slutsatsen att länken var nästan rätt och börjar prova undersidor. Vi
hittade i själva verket 24 godtyckliga adresser ur en sitemap (inkl. `/gdpr`) och ingen av dem bar
något läsbart. Servern vet redan skillnaden: `notes` bär `learn:none:no-ldx10` och `pages:24`,
klienten visar bara den engelska raden (kort `ingest-server-errors-english`).

**Exakt fix (fyra bitar, i ordning, inga nya paneler):**
1. **Servern skickar en orsakskod, inte bara en mening.** I `supabase/functions/ingest-store/index.ts:375`
   lägg `reason: 'client-rendered'` när `items.length === 0` och alla hämtade sidor svarade 200 utan
   JSON-LD (härled ur `verdicts`/en ny räknare i `worker()`: `okNoLd` vs `httpFail`). Behåll
   `error`-texten som fallback. `engine` skickas redan; vanbruun gav `''` trots att sajten är
   Centra (signaturen på rad 373 i storeCrawl.js träffar inte deras egna `__repo-service`). Lägg
   INTE till en gissad signatur: klienten säger "din butik" när `engine` är tomt.
2. **Klienten översätter koden till vad som hände, på UI-språket.** I `src/lib/feedImport.js:150`
   mappa `data.reason` → i18n-nyckel i `src/i18n/translations.js`. Svensk rad (copywriter-skillen,
   testfrågan "skulle Calles mamma förstå"): *"Din butik ritar sina sidor i webbläsaren, så vår
   läsare ser bara ett tomt skal. Det är inget fel på din länk. Lägg in en produktfeed (Google
   Merchant Center → Feeds) eller ladda upp ett kalkylark, så blir katalogen lika bra."* Engelsk
   motsvarighet. Raden som finns i dag blir fallback för `reason` vi inte känner.
3. **Fältet säger att startsidan räcker, före felet.** Hjälpraden under fältet (LandingPage +
   OnboardingWizard, samma nyckel) får "Startsidan räcker, vi hittar produkterna själva". Och
   kvittot efter lyckad import säger vilken adress vi faktiskt läste (`data.origin`), så en
   inklistrad undersida inte ser ut att ha styrt urvalet. Systerkategorier-oron Calle hade är
   därmed besvarad av designen: vi läser alltid hela butiken, aldrig en gren, och `total` vs
   `count` visas redan.
4. **Erbjud nästa steg som en handling, inte som ett råd.** Felraden bär två länkar som redan
   finns som dörrar: "lägg in feed" (byter fältets läge till feed-URL, samma fält) och "ladda upp
   kalkylark" (öppnar spreadsheet-dörren). Inga nya ytor; WOW-grinden: raden visas bara EFTER ett
   misslyckat försök, aldrig på tomvyn.

**Vad som INTE ska byggas (mätt falskt):** förslag på undersida, auto-swap till undersida, "scanna
länken" som gest. Det enda som faktiskt skulle rädda vanbruun är webbläsar-dörren, och den har
sitt eget kort med sitt eget kostnadstak.

**Verifiering:** e2e mot en frusen fixtur av vanbruuns svar (`learn:none`, 24 sidor, 0 items) →
felraden på svenska med båda länkarna; curl mot prod `ingest-store` med `vanbruun.com` → `reason`
i svaret; goatlane.com oförändrad (regel "förstör aldrig goatlane").

Släkt: `ingest-headless-storefronts` (dörr 4), `ingest-server-errors-english` (löses av bit 2),
`ingest-learn-product-path` (stickprovet som här gav `none`).

---
id: ingest-network-door-vanbruun
status: todo
priority: P3
tags: [ingest, integration, idea, spike]
created: 2026-11-03
---
## Dörr 4b, nätverksdörren: läs de JSON-filer butikens egen sida hämtar (vanbruun mätt: 183 av 184)
Calles fråga 2026-11-03: "så vi kan inte lösa vanbruun även om vi tänker hacker-kreativt?" Jo.
Sidan ritar sig själv ur tre ÖPPNA JSON-filer som vilken curl som helst får hämta, och de räcker
för en katalog. **Mätt samma förmiddag:**

| Fil | Innehåll | Nyckel |
|---|---|---|
| `/__repo-service/repo/gen/entity/product/default.json` (gzip, 100 kB) | 3331 produkter: `name`, `itemCategory1..5` (Wedding ring · Women · Plain ring), `enabled` | `id` = modellkod (`MWA`) |
| `/__static/current/prices/variants_sek.json` (1,5 MB) | 36 954 rader `{s: SKU, p: pris}` | SKU börjar med modellkoden: `MWA-D17-W20-M18YG` |
| `/__static/current/data/images.json` (1 MB) | 2000 rader `{v: [SKU…], m: fil, h: hover, o: [övriga]}` | SKU i `v` |

Kopplingen är `SKU.split('-')[0] === product.id`. Med den: **184 produkter har kategori (resten är
komponenter som stenar och storlekar), 183 av dem får både pris och bild.** Pris = lägsta variant
("från"), som på sajten. Bildens fulla adress hittas inte via images.json (fyra gissade baser gav
404) men produktsidans SERVER-HTML bär filnamnen (`bianca-wg-2.jpg` × 2) och renderat laddar de
som `/__media-service/img/cms/609/<fil>` där 609 ser ut att vara bredd. En adapter kan alltså ta
bilden ur produktsidans HTML med en regex, utan webbläsare.

**Vad det här är och inte är.** Det är ett bevis på att butiken GÅR att läsa (så "din butik kan
inte läsas" är inte sant, bara "våra tre dörrar kan inte"). Det är INTE en generell dörr:
strukturen är vanbruuns egen, ingen annan butik har de filerna. Tre nivåer att välja mellan, i
stigande ambition:

1. **Bespoke adapter för EN butik (≈1 dag).** `supabase/functions/_shared/storeAdapters/vanbruun.ts`
   bakom en värdnamnsmatch i ingest-store, före dörr 3. Bara värt det om vanbruun är en
   kandidat vi vill visa katalogen för (user-research-regeln: EN kund, EN produkt). Annars nej.
2. **Nätverksdörren, generell (≈1 vecka, kräver Browser Rendering).** Rendera startsidan +
   EN produktsida i `capture-site`-stilen, spela in alla JSON-svar sidan hämtar
   (`page.on('response')`), och sök produktformade listor: objekt med namn + pris + bild, eller
   rader med SKU + pris. Täcker headless-butiker vars data ligger i EN fil (vanligast: Next/Nuxt
   `__NEXT_DATA__`, Algolia-index, Storyblok, egen API). Vanbruun täcks INTE automatiskt: dess
   data ligger i tre filer som måste joinas på SKU-prefix, det hittar ingen heuristik.
3. **Agentdörren (strategiriktningen "agent bygger, människa regisserar").** Samma inspelning
   som 2, men i stället för en heuristik får Claude tre PROV (första 2 kB av varje JSON) och
   skriver en join som körs i en sandlåda mot de hämtade filerna, med vår kolumnvokabulär som
   mål. Det är exakt det jag gjorde för hand i dag på fem minuter, och det är den första idén i
   projektet där en LLM löser något en regel inte kan. Dyr per butik (ett Sonnet-anrop + en
   renderad sida), aldrig för gäst, kvitto "Vi lärde oss din butik" i tolkningspanelen.

**Rekommendation (Fable):** bygg inte 1 om inte vanbruun blir ett riktigt samtal. Lägg 2 och 3
som ETT spike-kort efter Håkan/Cathy, sekvenserat efter `ingest-headless-storefronts`: dörr 4
(rendera och läs DOM) och 4b (spela in nätverket) delar samma webbläsarsession, så de byggs i
samma commit eller inte alls.

Släkt: `ingest-headless-storefronts`, `ingest-store-shell-honest-answer`, `mcp-*` (samma
"agent bygger" rörelse).

## Universell butiksdörr (Fable 2026-11-03) — `specs/universell-butiksdorr-2026-11-03.md`
Calles fråga: WOW för största möjliga andel gäster med valfri egen butikslänk. Domen: en
golvgaranti (varumärkesbok ur den renderade sajten, utan produkter) plus en stege av läsare,
mätt mot en frusen panel av tio skalbutiker med WOW-poäng per komponent. Klassen heter
**skalbutik** (servern skickar ett skal, innehållet kommer med JavaScript), i tre underklasser
A (inbäddat tillstånd), B (standard-API i nätverket), C (egen källa, vanbruun). Ordningen står i
specen §6. Varje recept är en hypotes (Fable skrev, Opus mäter före första kodraden).

---
id: ingest-telemetry-host-on-failure
status: done
priority: P1
tags: [ingest, telemetry, bugfix]
created: 2026-11-03
---
## Misslyckade importer loggas utan butik: `host` härleds ur svaret, inte ur adressen
**✅ KLART 2026-11-03 (Opus, 96625b7).** `hostFromInput` i feedImport.js, `host: out.host || hostFromInput(url)` och `reason` i `guest_import`. Enhetstest: en misslyckad import loggas med `vanbruun.com`. Live först när klienten pushats.
**Mätt i PostHog 2026-11-03:** `guest_import` på 90 dagar bär `host: null` på VARJE misslyckad
rad (2 riktiga fall + 7 gated). `src/lib/feedImport.js:259` skickar `host: out.host`, och
`out.host` sätts bara när servern svarade med produkter. Alltså: just de importer vi behöver spela
upp (butiker som föll) är de enda vi inte kan identifiera. Hela panel-/stegarbetet i specen är
omätbart i prod utan den här raden.

**Exakt fix:** i `importProductsFromUrl` härled `host` ur inmatad URL med samma regel som servern
(`new URL(withScheme(url)).host`, reserv `null` om oparsbar) och skicka `host: out.host || inputHost`.
Lägg också `reason: out.reason || null` när kortet `ingest-store-shell-honest-answer` ger servern
en orsakskod. Ingen PII: butiksadressen är publik. Test: enhetstest att en `{error}`-utgång ändå
bär host. Verifiering: en avsiktligt misslyckad import i prod syns i PostHog med host.

---
id: ingest-shell-store-panel
status: done
priority: P2
tags: [ingest, eval, test, spike]
created: 2026-11-03
---
## Panel av tio skalbutiker, frusna som fixturer, med WOW-poäng per komponent
**✅ KLART 2026-11-03 (Opus, a4869fd). Panelsumma 34 av 52 (produktdelen: produkter · bild · pris · kategori).** 13 butiker frusna av `tools/freeze-shell-store.mjs` (2,5 MB gz totalt; varje svar krympt till minsta prefix med samma läsarutfall, sitemaps till sina loc). `tests/unit/shellStorePanel.test.js` låser ett golv per butik och skriver tabellen. Noll: vanbruun, stutterheim (stickprovet nådde inga produktsidor i inspelningen, live 6/6 samma dag), happysocks, bellroy, troubadour (403). **Receptavvikelser:** ingen nätverksinspelning ur en webbläsare (det är dörr 4:s jobb), ingen aidev-admin-loggning (tabellen skrivs i testutskriften), och golvkomponenterna (logga, omslag, kapitel, kollektion, berättelse) mäts först när golvet byggs.
Utan panel är varje läsare i specen en åsikt. Frys för tio butiker: server-HTML för start,
en produktsida och en kollektionssida, sitemap(er), robots, Shopify/Woo-svaren, och en
nätverksinspelning ur en renderad session (alla JSON-svar, trunkerade till 64 kB var). Lägg
under `tests/fixtures/shell-stores/<host>/` med ett `meta.json` (datum, klass A/B/C efter
mätning, engine). Testet kör utan nät, som `tests/fixtures`-regeln för goatlane.

**Kandidater (ICP-tunga, klass ska MÄTAS innan den skrivs in):** vanbruun.com (C, mätt) ·
nudiejeans.com (Centra med JSON-LD, kontroll) · stutterheim.com · asket.com · ourlegacy.com ·
toteme-studio.com · eytys.com · axelarigato.com · happysocks.com · bellroy.com · byredo.com
(Magento, kontroll) · troubadourgoods.com.

**WOW-poäng per butik, 0/1 per komponent, max 9:** logotyp · omslagsbild · färg/typsnitt ·
kapitel ur nav · kollektion · berättelse · produkter med bild · pris · kategori per produkt.
En tabell host × komponent är testets enda utdata, loggad till aidev-admin (`lab:produlog:shell-panel`).
Varje senare läsar-kort ska höja SUMMAN över panelen, aldrig en butik. Startläge att mäta:
vanbruun förväntas 1/9.

**Exakt fix:** ett skript `scripts/freeze-shell-store.mjs <host>` (curl-delen + en
Playwright-session lokalt mot Chrome :9003 för inspelningen) och ett test
`tests/unit/shellStorePanel.test.js` som kör dagens kaskad (storeCrawl-funktionerna) och golv-/
läsarfunktionerna mot fixturerna och skriver tabellen. Inga nya beroenden.

---
id: ingest-brand-book-floor
status: doing
priority: P1
tags: [ingest, growth, wow, onboarding]
created: 2026-11-03
---
## Golvgarantin: en varumärkesbok utan produkter i stället för en felrad
**✅ RESTERNA 3+4 KLARA 2026-11-04 (Opus).** (3) Namnet läses bit för bit ur länkens textnoder med mellanslag emellan; märkningar (NEW/SALE/-20 %) och priser som egna bitar sållas bort. MÄTT: bellroy lägger namnet och utgåvan i syskon utan mellanrum (`<translate-key>Hide & Seek</translate-key><span>RFID safe</span>`), innerText limmade. Nu "Hide & Seek RFID safe". (4) `npm run probe:floor` = golvpanelen: fem butiker mot uppmätta golv (vanbruun 12, bellroy 12, happysocks 12, stutterheim 8, troubadour 9) + ett namn per butik som ska komma ut rent, exit 1 vid fall. Kräver riktig Chrome, därför inte i CI. Första körningen: 5/5.

**✅ PARITET 2026-11-03 (Opus).** Golvet bor nu EN gång, `importWithFloor` i brandIngest.js, och alla fyra importdörrar går igenom den: gästens startsida, inloggad onboarding (DataStep, med kolumndoktorn), tabellens "Från butik / feed-adress…" och Kaisa/klistra in (`pullProductsFromUrl`). Samma arbetsindikator (stapel + "Vi läser din butik" / "öppnar den i en riktig") i onboardingens båda steg och i tabelldialogen. Verifierat i Chrome: tabelldialogen ger "4 av 19 produkter importerade" för en inklistrad undersida. Kvar ur listan ovan: punkt 3 (bellroy-namn med märkningar) och 4 (panelen mäter inte golvet).

**🟡 BYGGT 2026-11-03 (Opus, af6adaa), väntar på deploy + prodverifiering.** Gästflödet (GenerateFlow) provar golvet när butiksdörren svarar client-rendered/blocked/no-products: capture-site med `listing: true` läser produktkorten på inklistrad sida (undersida = avsikt, vinner alltid) eller bakom navigationen ("Alla X" först; startsida med < 8 kort följer navigationen). Bilder uppgraderas när adressen bär storleken. Kvitto: "Vi läste kapitlet X: 12 av 60 produkter" + "Ladda upp ditt kalkylark så fylls hela butiken →". Mätt lokalt med `tools/listing-probe.mjs` (samma `readListing` som prod, Playwright i stället för CF): vanbruun 12/60, bellroy 12/44, happysocks 12, stutterheim 8, troubadour 9, alla med pris. Klientflödet verifierat i Chrome med ersatta serversvar. Evals 30/30 + 13/13, enhet 1045 gröna, e2e (own-shop, table-import) gröna. **WOW-grinden:** inget nytt på förstavyn; väntetexten, kvittot och länken visas bara efter ett misslyckat försök och ersätter felraden. **Kvar:** (1) prodverifiering efter push (gästkvoten för Calles IP var slut 2026-11-03), (2) samma golv i den inloggade onboardingen, tabelldialogen och Kaisa-vägen (bara gästflödet i dag), (3) produktnamn på bellroy kan bära märkningar ("Hide & SeekRFID safe"), (4) panelen mäter ännu inte golvet (kräver webbläsare; `listing-probe` är dess manuella motsvarighet).
**MÅLET ÄR INTRYCK, INTE TÄCKNING (Calle 2026-11-03, senare samma dag):** "URL-import är i första hand en WOW-skapare som ska motivera användaren att ladda upp riktig CSV och koppla bildgalleriet. Därför ok att vi i vissa fall bara levererar färre produkter, kanske bara en kategori. Viktigast att vi skapar något som visuellt imponerar." Konsekvenser för formen: (a) EN renderad listningssida räcker (ett kapitel, upp till 12 produkter), inte tolv produktsidor; billigare, snabbare, mindre 429-risk, och därmed okej för gäst; (b) **bildstorleken är WOW-spaken, inte antalet**: listningskort bär småbilder (vanbruun 304 px), men adressen bär ofta storleken som parameter. MÄTT: `__media-service/img/product/304/celeste-wg.jpg` → byt 304 mot 1600 = 200 OK, 80 kB (2000 ger 307). Samma mönster hos imgix (`w=`), Shopify (`_600x`), Centra CDN (`-big`). En liten ren funktion `upgradeImageUrl(url)` som provar den större varianten och faller tillbaka tyst; mäts mot panelen; (c) kampanjbilderna från startsidan (finns redan i `capture-site`) väger tyngre än produkt 13–24; (d) kvittot säger ärligt vad vi tog och gör nästa steg till handlingen: "Vi läste kapitlet Solitärringar, 12 av 51 produkter. Ladda upp ditt kalkylark så fylls hela butiken." Det är konverteringen, inte en tröst. Panelens produktpoäng ändras inte, men golvets WOW-poäng får en komponent "bild ≥ 800 px".

**RIKTNING FRÅN CALLE 2026-11-03 (Fable):** "Vi ska alltid ge så tydligt och direkt nästa steg som möjligt, inte lämna användaren att klura ut själv vad den ska göra härnäst." Tillämpat här blir det STRÄNGARE än omdirigering: inte "säg till henne vilken undersida som funkar" (servern läser aldrig sökvägen, och undersidans server-HTML är lika tomt), utan **gå dit åt henne**: följ navigationens kapitel-länkar i den renderade sessionen och läs produktkorten. Felraden finns kvar bara när även det föll, och då med en handling i raden (kalkylark-länken finns sedan 96625b7). Tillägg när renderingen finns: en inklistrad undersida respekteras som avsikt ("Vi läste kapitlet Vigselringar, 51 produkter. Hela butiken?"), aldrig som ersättning för automatiken. Formen att bygga: (1) `capture-site` följer upp till 2 nav-länkar som inte matchar `nonProductPathRe`, läser kort = `<a>` med bild ≥150 px + pris inom förälderns förälder, nav-etiketten blir kategori, prisprefix ("FRÅN", "from") strippas ur namnet; (2) gästen får det, inom samma session, tak 2 sessioner per IP och dygn; (3) härdas mot panelen (vanbruun 51, bellroy 3 i dag) innan `done`.

**⚠️ RECEPTET FÖLL VID MÄTNING 2026-11-03 (Opus). Inte byggt, behöver ett formbeslut.** Mätt i Chrome: vanbruuns startsida visar inga produktkort, men huvudnavigationen bär kapitlen (Solitärringar · Haloringar · Trestensringar · Sidostensringar …) och EN av dem, renderad, visar **51 produkter med namn, pris och bild** ("CELESTE FRÅN · 9 900 SEK · /img/product/304/celeste-wg.jpg"). Golvet behöver alltså inte tomma kapitel: samma renderade session som redan läser logga och färger kan följa 1–2 nav-länkar och läsa produktkorten, med nav-etiketten som kategori. Det är dörr 4 (`ingest-headless-storefronts`) i billigare form och gör golvet till en riktig katalog. **Men:** Bellroy gav bara 3 kort med samma enkla mönster (bild i `<a>` + pris i närheten), så kortläsaren måste härdas mot panelen, och den bor i `functions/api/capture-site.js` som bara kan verifieras i prod (dev har ingen `/api`). Beslut som behövs: (1) golvet som "nav-listning → produktkort" i capture-site i stället för tomma kapitel, (2) gästen får det (en extra renderad sida, inom samma session), (3) "FRÅN" och liknande prisprefix strippas ur namnet.
I dag är utfallet binärt: produkter eller felrad. Men fem komponenter kräver inga produkter och
finns i varje sajt som går att rendera: logotyp (finns), omslagsbild (delvis), färg/typsnitt
(finns, `capture-site`), berättelse (finns, `site-story`), och TVÅ som aldrig skördats:
**kapitel ur huvudnavigationen** ("Förlovningsringar · Vigselringar · Smycken") och
**kollektionssidan** (`/collection/`, `/collections/`, `/lookbook/`: rubrik, ingress, bilder).

**Exakt fix (additivt, bara via befintliga store-actions, skyddsräcke 1):**
1. `capture-site` returnerar `nav: [{label, href}]` (första `<nav>` eller `header a` med
   1–4 ord, max 12, utan konto/varukorg/sök enligt `nonProductPathRe`) och
   `collections: [{title, intro, images[]}]` för upp till 2 länkar vars sökväg matchar
   `/collection|lookbook|campaign|editorial/`. Allt ur samma renderade session, noll extra start.
2. `afterImport` (src/lib/afterImport.js) får en gren `buildBrandBook(capture)`: omslag med
   logotyp + bästa omslagsbild, innehållsförteckning med nav-etiketterna som kapitel, en
   kollektionssida per hittad kollektion (befintlig sidtyp "vår värld"), berättelsesidan, och
   ett tomt kapitel per nav-etikett med raden "Lägg in dina produkter här: kalkylark eller feed"
   (copywriter-skillen, säg vad som händer).
3. Felraden från `ingest-store-shell-honest-answer` visas ovanför katalogen, inte i stället för
   den: "Vi byggde din varumärkesbok. Produkterna kunde vi inte läsa: lägg in dem så fylls
   kapitlen." Tratt-händelse `guest_import` får `floor: true`.
4. Gäst får golvet (en renderad session, tak 2 per IP och dygn, `capture-site`:s 429-regel).

**WOW-grinden:** golvet lägger inget på en förstavy; det ersätter en felrad med en katalog.
**PLG:** ytan är katalogen själv, gesten är kalkylarket/feeden som redan finns, mätning
`floor: true` → andel som sedan importerar produkter.
**Verifiering:** panelen (`ingest-shell-store-panel`): vanbruun från 1/9 till 6/9 utan en enda
produkt; goatlane oförändrad (golvet får aldrig köras när produkter finns).

---
id: ingest-cheap-readers
status: done
priority: P2
tags: [ingest, integration]
created: 2026-11-03
---
## Två billiga läsare utan webbläsare: og-only-produkter och inbäddat sidtillstånd
**✅ KLART 2026-11-03 (Opus, a4869fd). Mätt live med den delade kaskaden: ourlegacy.com 0 → 24/222, asket.com 0 → 16 (med kategorisökväg "Men > Denim").** Läsarna: `ogProductFromHtml` och `extractEmbeddedProducts` i storeCrawl.js (`__NEXT_DATA__`, `application/json`-block, `window.__INITIAL_STATE__` även som JSON-i-JSON-sträng, balanserad avgränsning). Pris krävs för en inbäddad produkt: utan det blev ourlegacys SEO-block en produkt. Listningssidor med ≥4 produkter i tillståndet bidrar med hela listan (asket: 57 på en sida). **Receptavvikelse:** kaskaden lyftes ut ur index.ts till `_shared/storeCascade.js` med `fetchText` som parameter, så prod, proben och panelen kör samma kod (proben var en avskrift). Happy Socks (Nuxt 2, tillståndet är en funktion) går inte att läsa utan att köra butikens JS.
Två klasser av SSR-butiker faller i dag trots att server-HTML:en bär allt som behövs:
1. **og-only:** sidan har `og:type=product`, `og:title`, `og:image`, `product:price:amount`
   men ingen JSON-LD. `pageFallbacks` läser redan og-fälten, men `worker()` i ingest-store
   (`index.ts:364`) kastar sidan om `extractJsonLdProducts` gav noll. Fix: räkna sidan som
   produkt när `og:type` är `product` ELLER `product:price:amount` finns; bygg en syntetisk
   Product-nod `{name: ogTitle, image: ogImage, offers: {price, priceCurrency}}` och märk
   `__source: 'og'`. Klassen `storeProducts.js` normaliserar redan formen.
2. **Inbäddat tillstånd (skalbutik A):** sök i HTML:en efter `<script id="__NEXT_DATA__">`,
   `window.__NUXT__=`, `window.__INITIAL_STATE__=`, `<script type="application/json">`; parsa;
   gå igenom trädet och samla objekt som har (namn-nyckel) + (pris-nyckel) + (bild-nyckel) enligt
   en liten synonymlista (`name|title`, `price|amount|priceAsNumber`, `image|images|media`).
   Ren funktion `extractEmbeddedProducts(html)` i storeCrawl.js, med test mot panelens fixturer.
   Körs i `worker()` efter JSON-LD och og, och på startsidan före `productLinksFromHtml`.
**Verifiering:** panelens summa stiger för minst två butiker utan att goatlane/byredo ändras.
Mät FÖRST vilka panelbutiker som är klass A; är det noll, parkera läsare 2.

---
id: floor-spreadsheet-nudge-in-catalog
status: done
priority: P2
tags: [growth, plg, onboarding, ui]
created: 2026-11-03
---
## Efter golvets katalog: kalkylarket som nästa steg, i katalogen, inte före den
**✅ KLART 2026-11-03 (Opus).** Förmågan `fill-from-spreadsheet` (CATALOG_IDLE, prioritet 5) visas när katalogen kom ur golvet (`noteImportSource` → uiPrefs `floorImport`) och tabellen inte vuxit: "Katalogen visar 12 av dina 60 produkter. Ladda upp ditt kalkylark så kommer resten med." Klicket öppnar filväljaren i katalogen (måste ske i klickets gest), filen lämnas via routerns state till tabellsidan och går in i samma kolumngranskning som menyns CSV-import. Tystnar av sig själv när tabellen växer. Verifierat i Chrome: kortet → filväljare → `/demo` med "vanbruun-alla.csv · 4 rows · 3 columns". **Fynd på vägen:** tips-rutan (alla tips, inte bara den här) skyms delvis av cookie-bannern tills bannern besvarats; inte åtgärdat.

Calle 2026-11-03 om kvittot "Upload your spreadsheet to fill the whole shop →" bredvid Generera:
"är det vilseledande … när fokus ska vara Generate my catalog?" Ja: WOW-grinden, EN promotad
handling före första resultatet. Länken togs bort ur kvittot samma dag; kvittot säger bara "Resten
kommer med ditt kalkylark, när du sett katalogen." Det löftet måste nu hållas EFTER katalogen.

**Form att bygga:** när katalogen kom ur golvet (`platform: 'listing'`, tratt-händelse
`guest_import_floor`), visa EN gång i katalogvyn, i den befintliga "Prova det här"-rutan (PLG-ytan
nere till vänster, inte en ny panel): "Vi visade 12 av 60 produkter från Alla Förlovningsringar.
Ladda upp ditt kalkylark så fylls hela butiken →" där klicket öppnar tabellens importdörr. Visas
först när katalogen renderats, aldrig samtidigt med gästgrinden. Registreras i
`src/lib/capabilities.js` (PLG-grinden). Mätning: andel `guest_import_floor` som följs av en
CSV-import i samma session.

---
id: pdf-print-image-quality
status: todo
priority: P3
tags: [pdf, export, quality]
created: 2026-11-03
---
## PDF: skala bilder till tryckstorlek när källan är PNG eller för liten
Calle 2026-11-03: "optimerad kompression utan att kvaliteten blir pixlig, standard produktkatalog i
PDF-kvalitet som tillåter viss zoomning". **Läget efter 9365bb0 + vektorskuggorna (mätt lokalt på
vanbruun):** 939 kB för omslag, innehåll, en produktsida med 6–12 kort och baksida. Produktbilder
bäddas in som butikens egen JPEG (render-pdf ber om JPEG i stället för WebP), alltså ingen omkodning
och ingen extra förlust; 1600 px på ett ~6 cm brett kort ≈ 650 dpi, gott om zoom.

**Kvar, mätt:**
1. **PNG-källor** (friläggningar, butiker som serverar PNG) bäddas in förlustfritt och blir 5–10×
   större. Samma för bilder med CSS-filter (mallens fotobehandling, t.ex. svartvitt på omslaget):
   Chrome rastrerar dem förlustfritt (2 × 2031×2372 Flate i vanbruun-PDF:en, ~150 kB styck).
2. **Små källor** (golvet utan uppgradering, t.ex. vanbruuns `/362/` → 307 på 1600) ger ~150 dpi
   på ett kort och ser mjuka ut vid zoom.
3. **Friläggningars `drop-shadow`-filter** rastrerar hela bilden (samma klass som skuggfyndet).

**Förslag:** slå på Cloudflare Image Resizing för getprodulog.com (`/cdn-cgi/image/` svarar 404 i dag)
och låt render-pdf skriva om bildbegäranden till `width=<2,5 × visad bredd>,format=jpeg,quality=85`.
Det löser 1 och ger en jämn storlek; 2 kräver i stället en varning i exportdialogen ("3 bilder är
för små för tryck") med länk till Bilder. Kostnad/beslut: Image Resizing är en betald CF-funktion.

---
id: inspector-chapter-and-dividers
status: done
priority: P2
tags: [ui, inspector, chapter, design, fable]
created: 2026-11-03
---
## Kapitlet och linjerna: vänster panel och inspektorn krockar, och det som syns går inte att välja bort
**Calles fynd 2026-11-03** (vanbruun-katalogen, mall Aesop Clean, Layout Visual + Classic grid),
ordagrant: "design-inställningarna/layout till vänster i panelen krockar lite med de högra
inställningarna när jag klickar på All engagement rings, alltså Main Category-objektet. Dessa borde
väl vara sammankopplade? Nu kan jag inte genom höger panel/inspector ändra hur jag visar upp Main
Category, av någon anledning är det svårt att ändra på category." Och: "många av, kanske enbart
denna templates, katalogobjekt såsom produktkorten, main category och header har alla någon form
av divider-linje undertill, som inte alltid går att välja bort enkelt … det gick vid ett försök,
men ser inte här för Product Card." Och: "man kanske snabbt ska kunna Hide hela category-indelningen,
alltså hela Main Category eller Second category, men framförallt också kunna styra hur det ser ut."

**Vad skärmbilderna visar (inte mätt än):**
- Kapitelobjektet markerat: inspektorn visar PRESENTATION (Inline · Rule (vald) · Numbered ·
  Editorial · Banner · Overlay · Full Page), titelns typsnitt/storlek/färg (#ffffff) och BG (#4a4a4a).
  Canvasen visar ett mörkt band med vit titel, alltså inte det Rule ser ut som. Antingen skriver
  inspektorns val inte det renderaren läser, eller så skriver vänsterpanelens Layout över det.
  Misstänkt samma klass som `reference_disconnected_control` (kontrollen som ljög). MÄT FÖRST:
  ändra Presentation och se om canvasen ändras; jämför vilken documentStyles-nyckel varje panel skriver.
- Produktkortet markerat: inspektorn har FILL, BORDER (#e5e7eb), RADIUS, PADDING men ingen
  kontroll för linjen under kortet; texten "Kicker and rule live in the grid layout — switch Layout
  to a grid to use them" fast Layout redan ÄR Classic grid. Linjen under kort/kapitel/sidhuvud har
  alltså ingen synlig av/på-kontroll på objektet (Handarbetsgrinden: en nyckel utan kontroll).
- Det finns ingen gest för att dölja kapitelindelningen (huvud- eller underkategori) som helhet.

**Frågor till omdömesmodellen (Fable), inte beslutade:**
1. Vem äger kapitlets utseende: vänsterpanelens Layout eller inspektorn på objektet? Regeln i
   `decision_layout_to_inspector` säger "scope = selektion"; här tycks två ytor skriva samma sak.
2. Ska varje linje (under kort, under kapitelrubrik, under sidhuvud) vara ETT objekt med en
   av/på + färg på objektet självt, som sidhuvudslinjen redan är (`headerRule`)?
3. "Dölj kapitelindelningen": en kontroll på kapitelobjektet ("Visa kapitelrubriker: på/av") eller
   grupperingen i LayoutPanel? Skyddsräcke: dölja ≠ radera grupperingen (den är dokumentdata,
   `specs/kapitel-som-ankare-2026-08.md`).
Läs `specs/mall-verktyg-paritet-2026-08-28.md` och `specs/kapitel-som-ankare-2026-08.md` först.

**✅ KLART 2026-11-03 (Opus, Calle sa "kör med opus").** Mätt i Chrome först, två rötter:
1. **Krocken vänster ↔ höger var upplägget.** Klassiskt rutnät (vänster Layout) skrev
   `categoryHeaderStyle: 'inline'` via `formPatchOf` och bytte tyst Regel mot ett MÅLAT band i mallens
   mörka `groupHeaderBg` (mätt: rgba(0,0,0,0) → rgb(26,26,26), vit titel). Beslut: bandet är ett eget
   objekt, ett upplägg/en flip skriver aldrig dess presentation (`chapterFlips.js`, axeln borttagen).
2. **Inspektorn läste dokumentets värde, renderaren kapitlets** (`effectiveChapterStyles`). Ett kapitel
   med egen presentation visade Regel i panelen och ett band på sidan. Nu läser/skriver SectionBody
   kapitlets värde när kapitlet äger det, med raden "ditt val ändrar bara det här kapitlet".
3. **Kontrollerna som ljög:** BG visas bara när karaktären målar bandet (`sectionPaintsBand` i
   registret, delad med CategoryHeader), annars en rad som säger varför. Färg säger "Visas som #1a1a1a"
   när kontrastvakten vänder titeln.
4. **Linjen under korten** = `tableBorderStyle` (Aesop Clean m.fl. 'rows'), kontrollen låg bara under
   Produktsidor › Tabellfärger. Nu "Linje kring korten: Ram · Linje under · Ingen" på kortet (kortläget).
   Hjälptexten "switch Layout to a grid" var fel (Klassiskt rutnät ÄR ett rutnät) → pekar på Etiketter NAME X.
5. **Dölj kapitelrubrikerna:** knapp på rubriken + "Rubrik" bredvid Img i Gruppera efter
   (`grouping.showPrimaryHeader/showSecondaryHeader`). Dölja ≠ avgruppera: ordningen och
   innehållsförteckningen står kvar (CatalogPage `groupedRows` → `displayRows`). Efter klicket markeras
   produktsidorna och Gruppera efter fälls upp, så vägen tillbaka syns.
Verifierat i Chrome (vanbruun-demot). Tester: sectionPaintsBand, chapterFlips, grouping.
Kvar: sidhuvudets linje hade redan av/på (`headerRule`); kapitellinjen i Regel är karaktärens egen.

## Opus-passet 2026-11-03 eftermiddag

---
id: import-previous-shop-identity-leak
status: done
priority: P1
tags: [ingest, cover, logo, bug]
created: 2026-11-03
---
## Förra butikens logga och omslagsbild på nästa butiks katalog
**Calle 2026-11-03:** "testade köra om några URL-importer direkt efter varandra och asket.com hade
fortfarande morjas.com logo och front page-bild." Samma klass som namnet på omslaget samma morgon
(e29e8c6), en nivå djupare: VARJE identitetsfält (logga, berättelse, kontakt, kollektionsbild,
omslagsbild) var gardat med "bara om tomt", och `adoptSiteLogo` sa 'already-set' åt allt som inte var
demo-seed. Första butiken vann över alla senare.
**Fix:** källboken minns VAD en import skrev (`makeSource({ values })`). `staleImportValues(state, url)`
= värden från en ANNAN butiks import som står orörda sedan dess. De räknas som tomma
(`adoptSiteLogo`, `adoptSiteStoryAndContact`) och släpps när nya rader landar
(`releasePreviousImport` i alla dörrar: finishImport, onboardingens båda vägar, Kaisa). Omslaget
bär markören `heroImageAuto/heroImageAutoFrom` (dirigenten och planToSnapshot sätter den också).
Har hon ändrat ett värde är det hennes och står kvar. Samma butik igen och kalkylark (ingen adress)
släpper ingenting. Test: `tests/unit/previousImportRelease.test.js` (9).
**Ej verifierat live:** gästkvoten (10/dygn/IP) var slut. Calle: kör morjas → asket igen.
**End user:** varje ny butik får sin egen logga och bild på omslaget, inte förra butikens.

---
id: demo-picker-language
status: done
priority: P2
tags: [i18n, wow, copy]
created: 2026-11-04
---
## /demo-väljaren var hårdkodad engelska under en svensk cookie-banner
**✅ KLART 2026-11-04 (Opus), hittat i förbifarten.** Samma klass som landningssidan (`wow-landing-language-split`): DemoBrandPicker hade ingen i18n. Nu en COPY-tabell en+sv via `useLang()`, som landingCopy. Ingressens "Nothing is saved" stod inte längre (gästarbetet sparas i 30 dagar sedan `adopt-guest-work-30-days`) och ersattes med det som är sant: "Vi läser bara din butik, ingenting i den ändras." Varumärkenas egna beskrivningar (`BRAND_INDEX.blurb`) står kvar på engelska som innehåll. Verifierat med Playwright i sv-SE och en-US. **WOW-grinden:** inget nytt element, samma ordning, bara språket.
**End user:** en svensk besökare möter svenska från landningssidan hela vägen in i demot.

---
id: guest-quota-message-language
status: done
priority: P2
tags: [i18n, guest, copy]
created: 2026-11-03
---
## Gästkvotens rad kommer på engelska på en svensk sida
**✅ KLART 2026-11-04 (Opus).** Avvikelse från receptet: servern skickar `signup`, men ingen orsakskod, så klienten härleder den ur statusen (`signupReason`: 429 → `guest-quota`, 401 → `need-account`) i båda dörrarna. Ingen edge-deploy behövs, och gamla funktionsversioner översätts också. Alla tre ytorna (gästens startsida, inloggad onboarding, tabelldialogen) visar `importErrorText`. Kaisa-vägen visade redan `ingestNeedLogin`. Ny nyckel `importWhyGuestQuota` (en+sv): "Du har provat några butiker i dag. Skapa ett gratiskonto så kan du fortsätta läsa in butiker." Test i feedImport.test.js.

Mätt i Chrome 2026-11-03 (/demo/onboarding, svensk): "You have tried a few shops already. Create a free
account to keep importing." Texten kommer ordagrant från `ingest-store` och visas som den är.
**Fix:** servern skickar redan `needsSignup`; klienten ska översätta via `importErrorText` med en
egen nyckel för kvoten i stället för att visa serverns text. Hör ihop med `guest-quota-modal-says-upload`.
**End user:** hon får veta på sitt eget språk varför det tog stopp.

---
id: onboarding-ingress-jargon
status: done
priority: P3
tags: [copy, onboarding, wow]
created: 2026-11-03
---
## Onboardingens ingress säger "Deterministiskt, inga credits" och har tankstreck
**✅ KLART 2026-11-04 (Opus).** Åtta strängar (en+sv): obFeedHint, obGenerateBody, obFolderBody, obUnifiedBody + syskonen obForkFolderBody, obForkGenerateBody, och EmbedKaisa-ingressen. "Deterministiskt, inga credits" → det läsaren får: "Det tar ungefär en minut och är kostnadsfritt" / "Kostnadsfritt" (copywriterns logg: kostnadsfritt, inte gratis). Tankstrecken borta, "länkar bilder" → "kopplar varje bild till rätt produkt". Verifierat i Chrome på /demo/onboarding: inga credits, noll tankstreck. Kvar utanför kortet: tankstreck i andra strängar i translations.js (assistant*, m.fl.), inget eget kort.

`/demo/onboarding` (svensk): "…och bilderna — och läser din logga… Deterministiskt, inga credits." och
rutan "…beskrivningar — plus dina typsnitt…". Jargong (UI-regeln: inga interna begrepp) och tankstreck.
Kör copywriter-skillen; samma röst som landingCopy.js. Kolla engelska sidan också.
**End user:** hon förstår vad som händer utan att tolka ord som "deterministiskt".

---
id: chapter-image-broken-vanbruun
status: done
priority: P3
tags: [ingest, images, bug]
created: 2026-11-03
---
## Kapitelbilden i vanbruun-demot är trasig (alt-texten syns)
**✅ KLART 2026-11-04 (Opus), två rötter.** (1) MÄTT: byredos `…/cdn-cgi/image/format=auto` föddes i `imageUrlsOf` (cellDisplay.js), som delade bildcellen vid VARJE komma; Cloudflares bildproxy bär komman i sökvägen (`format=auto,width=800/…`). Samma delning fanns i `coverCandidates.js` (två ställen, som dessutom klippte data-URI:er). Nu EN regel, `src/lib/urlList.js` `splitUrlList`: dela vid mellanslag eller vid ett komma som följs av en ny adress. Test `tests/unit/urlList.test.js`. Samma klass fanns i capture-sites tre srcset-läsare (`split(',')`), nu delade efter deskriptorn. (2) vanbruun: alla tolv golvbilder svarar 200 (även med vår Referer, både /362/ och /1600/), sajten har ingen srcset, felet gick inte att återskapa ur datan. Därför gjordes rubriken tålig: `CategoryHeader` räknar en bild som inte laddar som tom (`onError` → ritas utan bild, alla sex renderare), aldrig en trasig ruta med alt-text. **Inte verifierat i Chrome:** /__preview/catalog ritade inga kapitelbilder alls (inte ens en fungerande), så testet sa inget. Verifiera vid nästa riktiga import.

Mätt i Chrome 2026-11-03: kapitelrubriken "Alla Förlovningsringar" i Inline visar en trasig bild med
alt-text "Alla Förlovni". MÄT FÖRST: vilken `categoryImages`-adress, svarar den 404/CORS, kommer den
ur golvets bilduppgradering (`/304/`→`/1600/`)? Tom = dölj, aldrig en trasig ruta.
**End user:** inga trasiga bildrutor i katalogen.

---
id: e2e-flaky-under-load
status: done
priority: P3
tags: [tests, ci]
created: 2026-11-03
---
## Lokala e2e fladdrar under last: 12 röda i helkörning, gröna ensamma
**✅ KLART 2026-11-04 (Opus).** `workers: process.env.CI ? undefined : 2` i playwright.config.js. Helkörning lokalt: **144/144 gröna på 9,1 min** (i går 13 röda på 25 min med standardvärdet). Kvar: tre "worker did not exit within 300000ms"-rader efter sista testet. De är städbrus, inte testfel (exit 0), men de lägger 5 min på körningen; nästa steg om någon stör sig är att leta efter ett öppet handtag (troligen en Chrome-debugsession eller Vite-HMR-socket).

2026-11-03: helkörningen (25 min) gav 13 röda, alla på 60 s-gränsen; baslinjen UTAN dagens ändringar gav
lika många röda i panel-edge. `demo.spec.js` och `in-app-store-import-own-brand` gröna ensamma.
Trolig orsak: en Vite-server delas av alla workers + Chrome-debug på samma maskin. Prova `workers: 2`
lokalt, eller `vite preview` mot ett bygge i stället för dev-servern.
**End user:** inget direkt, men röda tester som inte betyder något döljer de som gör det.

---
id: delete-test-account-plogtest0904
status: todo
priority: P3
tags: [ops, prod]
created: 2026-11-03
---
## Radera testkontot från 2026-09-04 (kräver Calles ok)
`carl.palmquist+plogtest0904@gmail.com` (team `43a81c1e-26fe-4a28-b219-6eeb0e582184`) skapades för att
prod-verifiera demo → spara → konto. Ligger kvar i prod. Radering är oåterkallelig. Flyttat hit ur
.claude/NASTA-UPP.md.

---
id: pagination-discriminator-question
status: todo
priority: P3
tags: [user-research, pagination]
created: 2026-11-03
---
## Fråga Calle: vad stod det i sidräknaren i den trasiga katalogen? (från NASTA-UPP 2026-09-05)
`pagination-stall-hides-products` är fixat och live men Calles tillstånd reproducerades aldrig.
"Page 1 of …" = kapitel-låsningen (stäng). En siffra = barnantals-mismatchen i `measureItems`: gräv i vad
som renderade ett annat antal barn än rader. Stäng om ingen minns och felet inte återkommit.


---
id: share-viewer-reads-like-a-catalog
status: doing
priority: P1
tags: [bugfix, share, ui]
created: 2026-11-05
owner: produlog-4c [399bee]
claimed: 2026-11-05 15:02
---
## Delningslänken ska se ut som en katalog, inte som editorn: sidorna centrerade, inga lila redigeringsramar
Rör: src/components/share/ShareViewer.jsx, src/index.css, src/components/catalog/CatalogPage.jsx (bare-wrapper), src/components/catalog/DocumentPreview.jsx (bare-container)

**Calle 2026-11-05 (skärmbilder, Björk-länken med `?owner=1`):** den delade katalogen ligger klämd mot vänsterkanten med resten av fönstret vitt, och varje namngivet objekt får editorns streckade lila ram + etikett ("Cover title", "Page margins") vid hovring. Länken går i outreach-mejlen bredvid PDF:en, till inköpare och partner.

**Orsak (läst):** `/share` återanvänder PDF-vägens `bareMode` (`CatalogPage forceBare` → `DocumentPreview bareMode`). Bare-behållaren är `items-stretch` på vit botten (rätt för PDF, fel för en läsare), och hovringsramarna är global CSS på `[data-style-target]` i `src/index.css` som ingen stängde av utanför editorn.

**Fix (bara delningsvyn, PDF:en orörd):** ShareViewer får klassen `pl-share-view`; CSS under den centrerar sidorna på en lugn bakgrund med luft och skugga mellan sidorna, och stänger av `[data-style-target]`-ramar/etiketter. Bare-behållarna får `data-bare-root`/`data-bare-canvas` som fästen.

**Parkerat för omdömesmodellen (Calles fråga):** vad är syftet med en delad katalog-URL för en inköpare, och vad ska den ha som PDF:en inte har? (läsläge, sidbläddring, mobil, ladda ner PDF, kontakt/beställ, varumärkets egen ram)

### Läge 2026-11-05 (produlog-4c)
**Steg 1 byggt:** sidorna centrerade på lugn grå bakgrund med luft och skugga, editorns ramar/etiketter borta (bara i /share, PDF:en orörd). Verifierat lokalt på Björk: 303 px marginal på båda sidor i 1400 px fönster, etikettens `::after` = `display:none`. Share-e2e 6/6.

**Calle 2026-11-05, riktning för steg 2 (ser snyggt ut, alla enheter):**
- Bakgrund som Canva/Drive-delad PDF (mörk/skuggad) ELLER tonad efter katalogens känsla (som en Instagram-story). Smakbeslut, tas på omdömesmodellen.
- Snygga knappar, t.ex. Ladda ner PDF (kolla först om delningen har en färdig PDF eller måste rendera via render-pdf).
- Mobil: sidan är 794 px och scrollar i sidled på en 390 px telefon (mätt). Ska skalas till skärmbredden.
- Senare, reflektion (`share-review-loop`): mottagaren markerar en produkt/ett pris på sidan → "Beställ / antal" eller "Ställ en fråga".

---
id: ci-smoke-is-the-full-suite
status: todo
priority: P2
tags: [ci, cleanup]
created: 2026-11-05
---
## "Smoke" i CI kör hela e2e-sviten: 12–17 min mot en gräns på 20, och den börjar slå i taket

**Mätt 2026-11-05 (gh run list, 15 senaste):** lyckade körningar tar 11–17 min. `.github/workflows/smoke.yml` kör `npm run test:e2e` (hela sviten) med `timeout-minutes: 20`. Två körningar samma dag avbröts (13:20 → 13:41 = gränsen), en tredje efter ~6,5 min. Varje push väntar alltså en kvart på en grön bock, och en avbruten körning säger ingenting om koden.

**Förslag:** dela i två: en riktig smoke (några få flöden: landning, /demo, delningslänk, import, under 3 min) på varje push, och hela sviten på schema/nattligt eller före release. Mät först vilka spec-filer som äter tiden (`--reporter=json`).
