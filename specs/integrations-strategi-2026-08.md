# Produlog: integrations-önskelista och strategisk utvärdering (2026-08-24)

Syfte: rangordna vilka integrationer som är värda att bygga, med growth som primär lins.
Grundfråga per kandidat: skaffar den KUNDER, eller gör den bara befintliga kunder nöjdare?
Gatekeeper-frågan (öppet API vs ansökningsprocess) är verifierad per plattform, källor sist.

## Utvärderingsmodell

Tre klasser av integrationer, med olika growth-verkan:

1. **INTAG (import):** sänker tid-till-värde. Driver aktivering och word-of-mouth, inte
   direkt förvärv. CSV-uppladdningen är dagens största friktion, varje intag som tar bort
   den gör demon självsäljande.
2. **DISTRIBUTION (app stores, kataloger, feeds):** syns där kunderna redan är. Detta är
   den enda klassen som direkt SKAFFAR kunder. Kräver oftast granskning, men granskningen
   ÄR priset för kanalen.
3. **STANDARDER (öppna filformat/feed-URL:er):** noll gatekeeper. Vänder riktningen: i
   stället för att be en plattform om åtkomst konsumerar/producerar man ett format som
   plattformen redan stödjer.

Nyckelinsikt om gatekeepers: nästan alla plattformar har ett **självbetjäningsspår per
handlare** (handlaren skapar själv en token/nyckel i sin admin) och ett **granskat spår
för publika appar**. Rätt sekvens är alltid: börja i självbetjäningsspåret, ta app-store-
granskningen först när produkten bevisat värde, då är listningen en growth-kanal och inte
en blocker. Fortnox marketplace kräver t.o.m. 10 aktiva kunder INNAN listning, sekvensen
är alltså framtvingad.

## Rangordning

| # | Integration | Klass | Gatekeeper | Growth-hävstång | Byggkostnad | Prio |
|---|-------------|-------|-----------|-----------------|-------------|------|
| 1 | Google Shopping-feed som IMPORT (feed-URL) | Standard | Ingen | Hög (universellt intag) | Låg | P0 |
| 2 | Shopify-import (custom app-token) | Intag | Ingen (per butik) | Hög (störst marknad + framtida App Store) | Medel | P0 |
| 3 | WooCommerce REST-import | Intag | Ingen (butiksägaren genererar nycklar) | Medel-hög | Låg (efter #2) | P1 |
| 4 | Zettle produktbibliotek (self-hosted API-nyckel) | Intag | Ingen per handlare (partner först vid multi-merchant OAuth) | Medel (svensk fysisk handel) | Medel | P1 |
| 5 | Feed-EXPORT (Google Merchant/Meta Commerce) | Standard | Ingen (feed-URL) | Medel (retention + upsell) | Låg | P1 |
| 6 | MCP-server: "generera katalog" som verktyg | Distribution | Ingen | Osäker men växande, noll konkurrens | Låg-medel | P2 |
| 7 | Dropbox/Google Drive bildbibliotek-synk | Intag | Låg (se detalj) | Låg (retention) | Medel-hög | P2 |
| 8 | Shopify PUBLIK app (App Store-listning) | Distribution | Granskning | Hög | Hög (kravlista) | P3, efter bevisade kunder |
| 9 | Squarespace Commerce (per-sajt API-nyckel) | Intag | Ingen | Låg | Låg | P3 |
| 10 | PIM-import (Akeneo, öppen REST) | Intag | Ingen (open source) | Låg (fel segment nu) | Medel | Park |

## Detalj per kandidat

### 1. Google Shopping-feed som import (P0), den underskattade juvelen
Varje handlare som annonserar på Google eller Meta har redan en produktfeed (XML/TSV enligt
Google Merchant-specen) med titlar, beskrivningar, priser, bild-URL:er och varianter.
"Klistra in din feed-URL" är EN integration som täcker Shopify, Woo, Wix, Squarespace,
Abicart, Quickbutik m.fl. samtidigt, utan auth, utan godkännande, utan per-plattforms-
underhåll. Bygget är en parser till `buildCatalogPlan`-planobjektet (kärnan är redan ren
och huvudlös, exakt detta designades den för). Brasklapp: feed-bilder är ofta bara EN bild
per produkt och pressade i kvalitet, så positionera den som snabbstart, inte som ersättning
för bildsynk.

### 2. Shopify custom app-token (P0)
Handlaren skapar en custom app i sin egen admin (Settings → Apps → Develop apps), ger
read_products-scope och klistrar in Admin API-token i Produlog. Noll Shopify-godkännande i
detta spår. Shopify är världens största hostade e-handelsplattform (miljontals aktiva
butiker globalt); även i Sverige är det förstahandsvalet för små varumärken, precis
Produlogs ICP (beauty/fashion/FMCG). Import: produkter + varianter + BILDER i full
upplösning (bättre än feed-spåret). Ligger dessutom redan i CLAUDE.md:s strategiska
riktning ("paketera som MCP/Shopify-app"). Custom-app-instruktionen är 5 klick men ändå
friktion, gör en 60-sekunders instruktionsvideo del av bygget.

### 3. WooCommerce (P1)
Helt öppet REST-API, butiksägaren genererar consumer key/secret själv under
WooCommerce → Settings → Advanced → REST API. Ingen granskning existerar ens. Woo har
flest butiker i världen räknat i antal (WordPress-ekosystemet), och överrepresenterat
bland just småbolag med begränsad designbudget. Samma adapter-mönster som Shopify, bygget
är billigt när #2 finns.

### 4. Zettle (P1)
Svenskgrundat, PayPal-ägt, mycket stor bas av svenska småhandlare och kaféer/butiker.
Poängen: fysiska handlare har ofta HELA sin produktdatabas i kassasystemet och ingen
e-handel alls, de är utom räckhåll för #1-#3 men har exakt behovet "snygg katalog till
grossister/mässor". Self-hosted-spåret: handlaren skapar själv en API-nyckel på
my.zettle.com, ingen Zettle-granskning. Partner-hosted (en OAuth-app för alla handlare)
kräver partneravtal, det tas senare om spåret bevisar sig.

### 5. Feed-export (P1)
Spegelvänd #1: varje Produlog-katalog exponerar en Google Merchant/Meta Commerce-feed-URL.
Handlaren klistrar in den i Merchant Center/Commerce Manager, ingen API-ansökan (feed-URL
är den öppna vägen in i båda). Värde: Produlog blir produktdatans NAV, inte en utskrift,
vilket höjer bytkostnaden och motiverar prenumeration. Billigt bygge (rendering av XML
från befintlig katalogdata).

### 6. MCP-server (P2)
"Generera katalog från denna produktdata" som MCP-verktyg. Ingen gatekeeper, låg kostnad
(kärnan är redan sidoeffektsfri och server-körbar). Growth-värdet är spekulativt men
asymmetriskt: agent-ekosystemen växer, ingen katalogkonkurrent finns där ännu, och det är
dessutom den bästa berättelsen utåt (jobbsök, LinkedIn) av allt på listan.

### 7. Dropbox/Drive bildsynk (P2)
Löser ett riktigt problem (produktbildbibliotek bor i en mapp hos kunden) men är retention,
inte förvärv. Gatekeeper-läget är hanterbart om man väljer rätt scope: Google Drive med
`drive.file`-scope + Google Picker är INTE restricted och kräver ingen tung
säkerhetsgranskning (upp till 100 användare helt utan verifiering, sedan enkel
varumärkesverifiering). Dropbox: självbetjäning, lätt produktionsgodkännande. Undvik
fullscope-Drive, det utlöser restricted-scope-granskning med säkerhetsassessment.
Matchning bild↔produkt (filnamn↔SKU + ev. bildklassning som redan finns) är det verkliga
jobbet, inte auth.

### 8-10. Publika appar, Squarespace, PIM
Shopify App Store-listning är den största distributionskanalen på listan men kräver
granskning mot en lång kravlista (OAuth-flöde, GDPR-webhooks, support-sida). Rätt tid: när
custom-app-spåret gett tvåsiffrigt antal betalande. Squarespace: öppet per-sajt-nyckelspår
men liten commerce-bas i Norden. Akeneo-PIM: öppet API men segmentet (medelstora bolag med
PIM) är inte dagens ICP.

## Kodgranskning av Produlog-agenten (2026-08-25) — antagandet prövat

PA-sessionen skrev det här utifrån projekt-onepagern, inte källkoden, och bad uttryckligen
om att det bärande antagandet skulle prövas. Utfall: **det håller för #1 och #2, men inte
för #5, och den skillnaden ändrar första vågen.**

**Håller.** `buildCatalogPlan` tar redan `{ csv, headers, rows, vibe, brandProfile }` och
accepterar färdigtypade `headers`+`rows` rakt av, med noll store-beroende;
`applyCatalogPlan` är den enda som skriver. En import-adapter är bokstavligen
`källa → { headers, rows }`. Sömmen finns redan, den behöver inte byggas. Dokumentet
underskattade snarare hur färdig den är.

**Håller INTE för #5.** Export går åt motsatt håll och rör aldrig `buildCatalogPlan`.
Merchant Center HÄMTAR dessutom en URL på schema, så det krävs en publik, stabil,
server-serverad endpoint — det är delningslänks-infrastrukturen (`shared_catalogs` +
`share_events`, båda i prod), inte importsömmen. #5 flyttas därför ut ur första vågen till
P3. Värdet i texten står kvar; det är retention, inte förvärv.

**Byggkostnaden för #1 är fel ("Låg").** Webbläsaren får inte hämta en godtycklig
handlar-feed (CORS), så det krävs en edge-funktion. Och "användaren klistrar in en URL som
vi hämtar" är samma SSRF-yta som härdades i render-pdf och capture-site den här veckan;
grinden finns att återanvända (`supabase/functions/_shared/guards.js`) men ska in i
estimatet. Realistiskt **Medel**. Dessutom: feedar har ofta tiotusentals rader medan hela
nuvarande vägen antar en fil en människa laddat upp.

**Brasklappen om bilder är för pessimistisk.** `images-as-roles-url-citizens` (P1b) är
**done** — URL-bilder är redan library-citizens med samma metadata-shape, så feedens
bild-URL:er landar som riktiga bilder utan nytt arbete.

Reviderad första våg: **#1 + #2**. #5 och #6 ligger som egna P3-kort.

## Nästa steg
Triage av Calle i pappens Developer-flik. Korten är skrivna i BACKLOG.md och taggade
`agent-proposed` (SIL-regel 2, inga tysta byggen): `integrations-feed-import`,
`integrations-shopify-token`, `integrations-feed-export`, `integrations-mcp-server`.

## Källor (verifierade 2026-08-24)
- Zettle self-hosted vs partner-hosted + API-nyckel självbetjäning: developer.zettle.com/docs/get-started (Create app credentials, self-hosted app), developer.zettle.com/docs/api/product-library
- Shopify custom apps utan granskning: shopify.dev (Admin API, custom apps skapas i butikens admin)
- WooCommerce REST-nycklar självbetjäning: woocommerce.com/document/woocommerce-rest-api
- Google Drive scope-nivåer (drive.file ej restricted): developers.google.com/drive/api/guides/api-specific-auth
- Google Merchant produktfeed-spec (öppen): support.google.com/merchants (products feed specification)
