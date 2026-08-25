# NÄSTA UPP (skrivet 2026-08-25 av föregående Produlog-session)

Calles ord vid bye: **"gör feeden mer publikt testbar och mer självsäljande."**
RADERA den här filen när uppgiften är gjord.

## Vad som redan finns (prod a660b08, allt grönt och live)

Feed-importen är byggd hela vägen och bevisad mot prod:

- `src/agent/sourceAdapters/googleFeed.js` — RSS/Atom/TSV, CDATA, entiteter,
  `product_type` delas på ">" till Kategori 1..N. `KNOWN_TYPES` lägger specens egen
  kunskap ovanpå inferensen.
- `src/agent/sourceAdapters/productTable.js` — `records → {headers, rows}`.
- `buildCatalogPlan` exporterar **`typeTable()`** — EN typningsregel för alla källor.
  Bygg ALDRIG en andra typning i en ny adapter.
- `supabase/functions/ingest-feed` — auth före allt, SSRF-grind per omdirigeringshopp,
  byte-budget, HTML-sidedetektering. Deployad, version 2.
- `src/lib/feedImport.js` + fjärde kortet i `DataStep` → landar i kolumndoktorn.
- 182 unit-test + 34 guard-test, alla mutations-verifierade.

## Det som blockerar "självsäljande" — mätt, inte gissat

🔑 **Feed-dörren är INTE nåbar för en gäst.** `demoMode` tvingar `OnboardingWizard`
till generate-flödet (`mode = 'generate'`, rad ~1093), så `DataStep` — där dörren bor —
visas aldrig i `/demo`. Och den inloggade vägen har alltid en session, så
`needsSignup`-grenen i `feedImport.js` är i praktiken död kod.

Konsekvens: som byggd hjälper dörren bara den som redan registrerat sig. Argumentet i
`specs/integrations-strategi-2026-08.md` att feed-importen gör demon självsäljande
håller alltså inte förrän gästvägen finns. **Det är kärnan i uppgiften.**

Två saker att väga (Calles beslut, inte agentens):
1. Ska generate-flödet få en egen feed-ingång, så en gäst kan klistra in sin feed och
   SE en katalog byggas innan hen registrerar sig? Det är den starkaste
   självsäljande-mekaniken — men edge-funktionen kräver `sub`, så antingen behövs en
   gästväg med eget (hårdare) tak, eller så byggs katalogen först och
   registreringsgrinden möter först vid SPARA.
2. "Publikt testbar" kan också betyda en delbar demolänk med en förifylld exempelfeed.
   Fråga Calle vilket han menar innan du bygger.

## Öppet sedan tidigare

- Kaisa-ingången för feed-URL (Calles "båda", del 2 — hon fångar redan URL:er och har
  paste-lyssnare).
- Shopify-import. **Kreditiv-beslutet är taget:** egen tabell + `supabase_vault`
  (0.3.1 installerad), klienten läser bara maskerad metadata, UI i profilinställningar.
  ALDRIG `user_data` — den har SELECT för varje teammedlem och speglas till
  localStorage.
- `imgly`-licensen — affärsbeslut, det sista som blockerar betalning.

## Fällor som redan kostat den här veckan

- `/demo/onboarding` och `/__preview/onboarding` är OLIKA ytor. `GuestSignupModal`
  monteras bara i `DemoPage`.
- Supabase-CLI:t hänger intermittent på `functions deploy` — använd MCP:ns
  `deploy_edge_function` direkt.
- Kör ETT verkligt exemplar genom kedjan innan du tror på testsviten. En handskriven
  fixtur bekräftar bara dina egna antaganden (feedens `Produktlänk` typades som bild
  och 35 gröna test missade det).
