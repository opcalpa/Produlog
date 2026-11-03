# Universell butiksdörr: alltid en katalog, oavsett vilken butik gästen klistrar in

Fable 2026-11-03. Calles fråga: hur skapar vi WOW för största möjliga andel gäster som testar med
en helt valfri egen butikslänk, hur vet vi vad de väljer, och hur bygger vi den mest avancerade
lösningen som i störst sannolikhet alltid ger en katalog med framsida, innehållsförteckning,
produkter med bild och uppgifter, kategorier, varumärkesberättelse och kollektion?

Domen i en mening: **bygg inte fler gissningar om var produkterna ligger, bygg en golvgaranti
(en varumärkesbok ur den renderade sajten, utan produkter) plus en stege av läsare ovanpå, och
mät stegen mot en frusen panel av tio butiker med ett WOW-poäng per komponent.**

## 1. Vad vi vet och inte vet om vad gästerna väljer

Mätt i PostHog (`guest_import`, 90 dagar, 2026-11-03): 36 händelser. Lyckade: goatlane (Shopify,
11 ggr, Calles egen testbutik), bellahome (Woo), veganbags (Shopify), byredo (Magento via
JSON-LD), glowia (JSON-LD), elsewithin, watchesgalo. Misslyckade: 7 gated (kvoten), 2 riktiga
fall, båda med `host: null`.

Två slutsatser:
1. **Vi vet inte vad gästerna väljer, för det finns ännu nästan inga gäster.** Underlaget är
   Calles egna tester. Frågan avgörs därför inte av data utan av ICP:n (nordiska premiummärken) och
   plattformsandelar i det segmentet, tills Håkan/Cathy-vågen ger riktiga rader.
2. **Telemetrin tappar värdnamnet exakt när det behövs.** `importProductsFromUrl` skickar
   `host: out.host`, som bara finns vid framgång. Ett misslyckande loggas alltså utan butik, och
   kan aldrig spelas upp. Fix i kortet `ingest-telemetry-host-on-failure`: härled host ur
   inmatad URL, inte ur svaret. Utan det är hela resten av det här dokumentet omätbart.

Vad ICP:n säger om plattformar (att verifiera, inte mätt): nordiska premium-modemärken kör
påfallande ofta **Centra** (vanbruun, nudiejeans, troligen stutterheim/asket/ourlegacy/toteme),
sällan Shopify. Centra är headless by design, så varje märke bygger sin egen storefront. Det
betyder att vår ICP är ÖVERREPRESENTERAD i precis den klass som faller i dag. 75 % täckning på
16 slumpade butiker (2026-08-25) kan vara betydligt lägre på de butiker vi faktiskt vill vinna.

## 2. Klassen behöver ett namn: skalbutik

"Headless", "custom", "JS-renderad" blandas i korten. Ett ord: **skalbutik**. Servern skickar ett
skal, innehållet kommer med JavaScript. Tre underklasser, för de kräver olika läsare:

| Underklass | Kännetecken | Läsbar med | Exempel (mätt) |
|---|---|---|---|
| **A. SSR-skal med inbäddat tillstånd** | Server-HTML bär `__NEXT_DATA__`, `__NUXT__`, `window.__INITIAL_STATE__` eller `<script type="application/json">` med produktformade objekt | curl + JSON-sökning, ingen webbläsare | att mäta (bellroy? happysocks?) |
| **B. CSR-skal med standardkälla** | Sidan hämtar produkter från en känd API-form: Shopify Storefront GraphQL, Algolia, Storyblok, Centra Checkout API, Commerce Layer | webbläsare + nätverksinspelning + igenkänning av API-formen | att mäta |
| **C. CSR-skal med egen källa** | Egna JSON-filer med egen join-logik | webbläsare + nätverksinspelning + agent som skriver joinen | vanbruun (3 filer, join på SKU-prefix, 183 av 184) |

Dessutom finns "rent skal utan data alls" (allt via XHR efter interaktion). Där gäller bara golvet.

## 3. Golvgarantin: en varumärkesbok utan produkter är ändå ett WOW

Dagens misslyckande är binärt: produkter eller felrad. Men fem av katalogens komponenter kräver
INGA produkter och går att hämta ur varje sajt som går att rendera:

| Komponent | Källa i den renderade sajten | Finns redan i koden? |
|---|---|---|
| Logotyp | `adoptSiteLogo`, `capture-site` | ja |
| Omslagsbild | största bilder ovanför vecket på start + kollektionssida, `MOOD_HINT_RE` | delvis (`siteImageCandidates`) |
| Färger, typsnitt | `capture-site` domStyles | ja |
| Varumärkesberättelse | om-sidan via `site-story` | ja (5 av 5 butiker 2026-09-04) |
| Kapitel (innehållsförteckning) | huvudnavigationens länkar: "Förlovningsringar · Vigselringar · Smycken" | NEJ, aldrig skördat |
| Kollektion | sidor under `/collection/`, `/collections/`, `/lookbook/`: rubrik, ingress, bilder | NEJ |

Golvet är alltså: **rendera startsidan, läs nav + bilder + stil, bygg en katalog med omslag,
innehållsförteckning med butikens egna kapitel, kollektionssida och varumärkesberättelse, och
tomma produktsidor per kapitel med raden "Lägg in dina produkter: kalkylark eller feed".** Det är
en färdig varumärkesbok. Gästen ser sin butik i tryck inom 20 sekunder även när produkterna
inte gick att läsa, och kalkylarket blir nästa steg, inte en tröst.

Golvet är också vad som gör allt ovanför riskfritt: varje läsare i stegen kan bara LÄGGA TILL.

## 4. Stegen ovanpå golvet, billigast först, varje steg mätbart

| Steg | Läsare | Kostnad | Klass som vinns |
|---|---|---|---|
| 1 | Shopify `/products.json`, Woo Store API | 1 hämtning | Shopify, Woo (finns) |
| 2 | sitemap → produktsidor → JSON-LD + og-reserver | ~30 hämtningar | SSR-butiker (finns) |
| 2b | **og-only-produkter**: en sida med `og:type=product` eller `product:price:amount` räknas som produkt även utan JSON-LD | 0 extra | SSR-butiker med mager schema.org (NY, billig) |
| 2c | **inbäddat tillstånd**: sök `__NEXT_DATA__`/`__NUXT__`/`application/json`-block efter objekt med namn + pris + bild | 0 extra | skalbutik A (NY, billig) |
| 3 | **webbläsarsession, EN per import**: start + 1 produktsida + 1 kollektionssida i samma session, ~15 s. Läs DOM (h1, prisregex, största bilder), spela in alla JSON-svar | 1 webbläsare | golvet + skalbutik B-detektion |
| 3b | **nätverksläsare**: känn igen API-formen i inspelningen (Storefront GraphQL, Algolia hits, Centra products) och hämta listan direkt | 0 extra webbläsare | skalbutik B |
| 3c | **DOM-produktläsare**: rendera upp till 12 produktsidor, läs h1 + pris + bild | 12 webbläsarsidor | skalbutik utan data i nätverket |
| 4 | **agentläsare**: ge Claude 2 kB prov av varje inspelat JSON-svar + vår kolumnvokabulär, låt den skriva en join som körs i sandlåda mot de hämtade filerna | 1 Sonnet-anrop + sandlåda | skalbutik C (vanbruun) |

Steg 3 är nyckeln och den enda som kostar riktigt: **en** webbläsarsession per import som ger
golvet, klassdetektionen och nätverksinspelningen på en gång. 3b, 3c och 4 använder inspelningen
och bestäms av vad den innehöll. Det är ett beslutsträd, inte 24 blinda hämtningar.

Gästpolicy (ändrad mot kortet från 2026-08-25, som sa "aldrig webbläsare för gäster"): gästen ÄR
tratten, så gästen får steg 3 (en session) och golvet. Steg 3c och 4 (många sidor, LLM) kräver
konto: "Skapa ett konto så hämtar vi alla dina produkter" är då en ärlig och stark anledning,
inte en grind. Tak: 2 webbläsarsessioner per IP och dygn, hårt, och `capture-site`:s 429-lärdom
(få samtidiga) gäller.

## 4b. Målet är intryck, inte täckning (Calle 2026-11-03)

URL-importen är en WOW-skapare som ska motivera CSV-uppladdning och bildgalleri-koppling. Färre
produkter, ett enda kapitel, är okej om resultatet imponerar visuellt. Det sänker kostnaden för
steg 3 (en listningssida räcker, även för gäst) och flyttar tyngden till bildstorlek (uppgradera
storleksparametern i bildadressen, mätt på vanbruun 304 → 1600 px) och kampanjbilder. Kvittot
säger vad vi tog och gör nästa steg till handlingen: "12 av 51 produkter. Ladda upp ditt
kalkylark så fylls hela butiken."

## 5. Panelen: tio skalbutiker, frusna, med WOW-poäng per komponent

Utan panel är varje steg ovan en åsikt. Kortet `ingest-shell-store-panel` fryser tio butiker
(svar från start, produktsida, kollektionssida, sitemap, nätverksinspelning) som fixturer, så
testet kör utan nät och aldrig "förstör goatlane". Kandidater, ICP-tunga, ska MÄTAS innan de
listas som en viss klass:

vanbruun.com (C, mätt) · nudiejeans.com (Centra, JSON-LD fungerar, kontroll) · stutterheim.com ·
asket.com · ourlegacy.com · toteme-studio.com · eytys.com · axelarigato.com · happysocks.com
(föll 2026-08-25) · bellroy.com (föll 2026-08-25). Plus två utanför mode för bredd: byredo.com
(Magento, kontroll) och troubadourgoods.com (föll).

WOW-poäng per butik, 0 eller 1 per komponent, så en tabell visar exakt var stegen bär:
logotyp · omslagsbild · färg/typsnitt · kapitel ur nav · kollektion · berättelse · produkter med
bild · pris · kategori per produkt. Max 9. Dagens läge för vanbruun: 1 (logotyp). Med golvet: 6.
Med steg 4: 9.

Panelen körs som katalog-eval (samma harness som `project_catalog_quality_evals`), poängen
loggas till aidev-admin, och varje steg i stegen får sitt eget kort som ska höja summan över
panelen, inte en enskild butik.

## 6. Ordning och vad som INTE byggs

1. `ingest-telemetry-host-on-failure` (en rad, först, annars mäter vi i blindo).
2. `ingest-store-shell-honest-answer` (redan skrivet: felraden slutar skylla på länken).
3. `ingest-shell-store-panel` (fixturer + WOW-poäng, innan en enda läsare byggs).
4. `ingest-brand-book-floor` (golvet: nav som kapitel, kollektion, aldrig tom).
5. `ingest-cheap-readers` (2b og-only + 2c inbäddat tillstånd; noll webbläsare).
6. `ingest-headless-storefronts` (steg 3 + 3b + 3c, en session, beslutsträd).
7. `ingest-network-door-vanbruun` nivå 3 (steg 4, agentläsaren), sist, bara om panelen visar
   att klass C är mer än en butik.

Byggs inte: fler sökvägsgissningar i `pickProductUrls`, "föreslå undersida", per-butik-adaptrar
(om inte butiken är ett riktigt kundsamtal), produktrendering för gäst utöver en session.

Sekvens mot resten av backlogen: efter Håkan/Cathy-leveranserna, före MCP-korten. Golvet (4)
är det enda som bör gå före, för det ändrar vad en gäst ser vid varje misslyckande redan i dag.
