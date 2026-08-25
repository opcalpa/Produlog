# NÄSTA UPP — butiks-URL synlig på alla fyra ytor (plan skriven på Fable 2026-08-25, exekveras på Opus)

Calles ord: "se över att vi har funktionaliteten synlig, inlockande/inbjudande på rätt
ställen. Kaisa är självklarhet både för guests/landningssida och i produkt, onboarding
också, och i verktyget där tidigt fokus läggs hos end user. Paste an URL → 'Do you want
product data and images? The style? Both?'"

RADERA den här filen när allt nedan är byggt, verifierat i Chrome och pushat.

## Mätt utgångsläge (2026-08-25)
| Yta | Läge |
|---|---|
| Gäst-onboarding (/demo generate) | ✅ har butiks-URL + feed (byggt i dag) |
| Inloggad onboarding (DataStep) | ⚠️ bara feed, texten säger "Merchant Center" |
| Kaisa / URL-släpp / paste | ❌ `classifyUrl` ger ETT val: captureUrl (stil). Produkter erbjuds aldrig |
| Editorn (TablePage) | ❌ enda importvägen är "Import CSV". `importStoreAsTable` anropas bara från wizarden |
| Landningssidan | ❌ 0/8 features nämner import. Hero-chip "Drop your look" säger "Paste a shop URL" men menar bara stil |

## De tre besluten (tagna här, ifrågasätt inte om inte koden säger emot)

**B1. EN primitiv, inte fyra. `classifyUrl` ger tre intents, `ingestBoth` primär.**
`[ { token:'ingestBoth', primary:true }, { token:'ingestProducts' }, { token:'captureUrl' } ]`
Fråga: `ingestQUrl` → EN "your shop — pull in the products and images, match its look, or both?" /
SV "din butik — vill du hämta produkterna och bilderna, matcha stilen, eller båda?"
Varför Both primär: det ÄR "en snygg mockup i en gest" — hela säljargumentet. PDF-fallet i
samma fil leder redan med Both; URL ska bete sig likadant. Eftersom BÅDE AssistantWidget
(Kaisa-chatten) och BrandIngestOverlay (paste/drop var som helst) läser `classifyDrop`,
fixar den här ändringen Kaisa i gästdemon, Kaisa i produkten och paste-i-verktyget på en gång.

**B2. Identiteten: gäst får butikens namn, inloggad rörs ALDRIG.**
`ingestProducts`/`ingestBoth` via URL skriver tabellen med `importData` (som replaceTable).
Varumärke: om `useWorkspaceStore.getState().isGuest` → sätt `brandName` = `shopName` (Shopify
meta.json) eller `brandFromTable(...)`. Annars rör inte identiteten. Skäl: i /demo/catalog
ligger Nordbrenns identitet kvar när Allbirds produkter importeras → omslaget säger
"Nordbrenn" över sneakers = exakt cowork fynd 2 (identitetsläckan). Gästsandlådan har ingen
identitet värd att skydda. En inloggad användares varumärke är däremot HENNES — en tyst
överskrivning där är en bugg, precis som sample-starter-läckan var.

**B3. Landningssidans look-CTA → `/demo/onboarding` (inget konto), inte signup.**
Den starkaste inbjudan är "prova med DIN butik, utan konto". Hero-flödet 'look' får
`cta: { action: 'demo' }` → navigate('/demo/onboarding') där URL-fältet väntar. Övriga
flöden behåller signup. Calle 2026-08-23: BUTTONS ONLY på publika sidan — lägg INTE till
ett fritextfält i hjälten. Det här är det enda beslutet med smak i; Calle får säga emot.

## Exekveringsordning (varje steg: bygg → test → verifiera i Chrome :9003 → commit)

### Steg 1 — en hjärna för "URL → produkter" (src/lib/feedImport.js)
Flytta `looksLikeFeedUrl` + feed↔butik-kaskaden från OnboardingWizard.fetchFeed hit:
- `importProductsFromUrl(url)` → `{ headers, rows, platform, origin, total, shopName, guest }`
  eller `{ error }` / `{ needsSignup }`. Kaskad: feed-lik URL → feed, annars butik; vid
  fel (ej needsSignup) prova andra dörren. EXAKT logiken som nu ligger i wizarden rad ~682.
- `importProductsForReview(url)` → `{ headers, rows, suggestions }` för kolumndoktorn.
  `suggestionsFromTypedHeaders(headers)` = headers.map(h => ({ type:h.type, imageRole:h.imageRole,
  categoryLevel:h.categoryLevel, currency:h.currency, role:h.role, confidence:'high',
  reason:'Hämtad från din butik' })). ColumnReviewStep läser suggestions[i].type m.fl.
  (se mergeHeaderTypes i buildCatalogPlan för exakt fältlista).
- Wizardens fetchFeed anropar `importProductsFromUrl`. Ta bort dubbletten där.
Test: tests/unit/feedImport.test.js — looksLikeFeedUrl-tabell + suggestionsFromTypedHeaders.
(fetch mockas som i cloudStorage.test.js; tests/unit/fakeSupabase.js finns.)

### Steg 2 — Kaisa + paste/drop (B1 + B2)
- classifyDrop.js: `classifyUrl` enligt B1. Lägg 'ingestProducts' i intent-listan i filhuvudet.
- brandIngest.js `runIngestIntent`:
  - `case 'ingestProducts'`: `importProductsFromUrl(url)`; needsSignup → `{ needLogin:true }`;
    error → `{ userError: error }` (serverns texter är mänskliga); annars importData +
    B2-identitetsregeln → `{ ok, kind:'ingestProducts', nav:'data', rows, columns, platform,
    total, host }`.
  - `case 'ingestBoth'` branchar på `cls.kind === 'url'`: kör `importProductsFromUrl` OCH
    `captureSiteDesign(url)` PARALLELLT (Promise.all — två oberoende hämtningar, sekventiellt
    dubblar väntetiden). Partiellt OK som i PDF-fallet: rows ELLER designApplied räcker.
    Behåll `undo` från applyDesignSpec. Samma resultatform som PDF-ingestBoth.
- i18n (EN+SV): `ingestQUrl` (ny text), `intentProducts` "Pull in the products" /
  "Hämta produkterna", `intentProductsDesc` "Titles, prices, descriptions and images — into
  your table." / "Titlar, priser, beskrivningar och bilder — in i din tabell.",
  `intentBoth` finns. Kvitton: `ingestDoneProducts` "Imported {0} products from {1}." och
  `ingestDoneProductsPartial` "Imported the first {0} of {1} products from {2}." (SV motsv.)
- AssistantWidget: INGEST_INTENT_META += `ingestProducts`; `ingestResultLine` += kind
  'ingestProducts' (partial när total > rows). Samma två rader i BrandIngestOverlay.ResultToast.
- Test: tests/unit/classifyDrop.test.js (finns? annars skapa): classifyUrl ger 3 intents,
  ingestBoth primär, tokens exakt.
Verifiera i Chrome (/demo/catalog): klistra `allbirds.com` → kort med TRE val → "Både" →
tabell 24 rader, omslag "Allbirds" (B2), design ändrad, "Ångra stilmatchning" i toasten.
Sedan samma i Kaisa-chatten (skriv `allbirds.com` som meddelande).

### Steg 3 — inloggad onboarding (DataStep)
- `handleFeedUrl` → `importProductsForReview(url)`. Kolumndoktorn behålls (inloggad =
  granska före rendering, beslut från i morse).
- Copy: `obDataFeedBody` → "Paste your shop address — Shopify, WooCommerce or most webshops —
  or a product feed URL. Products, prices and images come in at once." (SV motsv.).
  `obDataFeedTitle` "Hämta från din butik" är redan rätt. Placeholder `obStorePlaceholder`.
Verifiera: inloggad session (🔑 injicera prod sb-auth-token i localhost via initScript,
se minnet session_2026-08-10) → onboarding steg 3 → kortet → `allbirds.com` → kolumndoktorn
visar Produktnamn/Pris(USD)/Bild → Bekräfta → steg 4.

### Steg 4 — verktyget (TablePage + EmptyTableOnramp)
- Ny liten komponent `src/components/table/ImportFromUrlDialog.jsx`: URL-fält + hämta →
  laddar → ColumnReviewStep (samma som `analyzing`-modalen rad ~760, men med den HÄMTADE
  tabellens headers/rows, inte storens) → onConfirm: importData + mirrorCsvImagesToLibrary.
  needsSignup → useGuestModal. Fel → rött besked i dialogen (serverns text).
- TablePage: state `importUrlOpen`; CSV-menyn får posten "From shop / feed URL…" FÖRST
  (före Import CSV — det är den lättare vägen). Behåll menyetiketten "CSV" (tour-id
  `csv-menu` används av rundturen; byt inte).
- EmptyTableOnramp: primärknappen blir `emptyOnrampImportUrl` "Paste your shop URL →"
  (prop `onImportUrl`), CSV blir sekundär. Det är "tidigt fokus hos end user".
Verifiera: töm tabellen → onramp → URL → doktor → import; CSV-menyn → posten → samma.

### Steg 5 — landningssidan (B3 + copy)
- KaisaHero COPY (EN+SV): greeting "Give me your shop URL, a look, a vibe, or a messy
  spreadsheet…"; chip 'look' → label "Paste your shop URL", hint "your products + your look";
  flow.look.done "Here it is — your products, your prices, your brand."; flow.look.cta
  "Try it with your real shop — no account → " med `action:'demo'`; `doCta('demo')` →
  navigate('/demo/onboarding'). Sheet-flödets "Drop your CSV" lämnas (det flödet ÄR CSV).
- LandingPage FeaturesSection: NY första post { t:'Paste your shop URL',
  d:'Products, prices, images and your look — straight from Shopify, WooCommerce or most
  shops. No CSV, no account to try.' }. Åtta blir nio; kolla att gridet tål udda antal.
Verifiera: getprodulog.com efter deploy — hero-chip, feature-post, CTA landar i
/demo/onboarding med URL-fältet synligt.

### Steg 6 — smoke + deploy
- Playwright (tests/e2e): /demo/catalog → paste-event med 'https://allbirds.com' →
  förvänta tre knappar i valkortet (ingen nätverkstrafik behövs för själva kortet).
- Push → check-runs gröna → verifiera live enligt deploy-rutinen. Rensa mina testrader:
  `delete from edge_fn_usage where fn like 'ingest-store%'` om gästkvoten är förbrukad
  från localhost-testerna (samma IP).

## Fällor (från i dag)
- GenerateFlow är `position:fixed; z-index:9999` och TÄCKER GuestSignupModal. Besked i
  rutan, inte bara modal.
- Gästtaket för ingest-store är 5/dygn/IP och bokförs FÖRE arbetet — dina egna Chrome-test
  äter det. Rensa tabellen mellan testomgångar.
- "200 OK" ≠ innehåll (landyachtz BOM, troubadour HTML). Kaskaden hanterar det; rör inte
  looksLike*Payload-kontrollerna.
- `looksLikeFeedUrl` bor i wizarden just nu (rad ~45) — flytta, inte kopiera.

## Backlog
Kortet `integrations-store-url-import` är done; lägg ett nytt `store-url-visibility`
(status done när klart) som pekar på commits, och uppdatera `feedback_plain_language`-
minnet? Nej — inget minne behövs, filen + kortet räcker.
