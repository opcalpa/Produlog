# MCP-servern: "generera katalog" som verktyg — arkitekturdom 2026-09-03

Fable-dom på Calles beställning ("kör mcp planen nu"), mätt mot källkoden — inte mot
onepagern. Bygger vidare på `specs/integrations-strategi-2026-08.md` §6 (P2, "låg-medel",
noll gatekeeper, spekulativt men asymmetriskt värde) och CLAUDE.md:s sekundära spår
("paketera 'generera katalog' som MCP/Shopify-app"). Korten heter `mcp-*` i BACKLOG.md.

## Domen i en mening

MCP-servern är INTE ett nybygge — den är en tunn orkestrering av fyra bitar som redan
kör server-side i prod, plus EN saknad bit: en ren `planToSnapshot()`. Den biten är
värdefull även utan MCP (den är samma bit Shopify-appen behöver), så den byggs först
och bär hela risken; själva MCP-endpointen är därefter en dags arbete.

## Mätningen: vad som redan finns server-körbart

| Bit | Var | Status |
|---|---|---|
| Produktintag (feed + butiks-URL) | `ingest-feed`, `ingest-store` (Supabase edge, gästkvot per IP i prod) | ✅ KÖR |
| Plan-motorn | `buildCatalogPlan` — "0 store-beroende, 0 credits", designad för exakt detta ("Fas 5 (MCP/Shopify-app) server-side" står i filens huvud) | ✅ REN |
| Identitet (logga/färger) | `/api/capture-site` (CF, öppen endpoint, SSRF-gardad, `skipVlm` = 0 modellanrop) | ✅ KÖR |
| Publik rendering | `shared_catalogs` + SECURITY DEFINER-RPC:er + `/share/:id` (ozalig snapshot, ingen auth) | ✅ KÖR |
| PDF | `render-pdf` (CF Browser Rendering, auth-forwarding + SSRF-gardad) renderar en URL | ✅ KÖR |
| **Plan → snapshot** | `applyCatalogPlan` skriver via zustand-actions — **klient-enbart** | ❌ SAKNAS |

Snapshot-formatet (`buildCatalogSnapshot`, shareCatalog.js) är rent JSON: fem skivor
(table/catalog/profile/images/uiPrefs), `v: 1`. Ingen DOM, inga funktioner. Det ENDA som
hindrar en server från att prägla en delbar katalog är att komposition av skivorna i dag
bara finns som store-skrivningar.

## Arkitekturen (v1)

```
MCP-klient (Claude, agenter)
   │  Streamable HTTP
   ▼
/api/mcp  (CF Pages Function — samma origin som share-länkarna, återanvänder guards)
   │
   ├── verktyg: preview_products(source)
   │      → ingest-feed/ingest-store → { kolumner, antal, bilder-saknas, varumärkesgissning }
   │      (tolkningspanelens filosofi: visa VAD vi läste, innan något skapas)
   │
   └── verktyg: generate_catalog(source, vibe?, brand_hints?)
          → intag → typeTable → buildCatalogPlan → planToSnapshot()   ← nya biten
          → INSERT shared_catalogs (server-mintat share-id)
          → { view_url, pdf_url, claim_url, stats }
```

**Två verktyg, inte tio.** MCP-praxis och husets egen: få, höga verb. `preview_products`
är dry-run-kvittot; `generate_catalog` är hela WOW:et. Resurser (mallista etc.) väntar.

**Var den bor:** CF Pages Function (`functions/api/mcp.js`), INTE Supabase edge — samma
origin som `/share/:id` och `/api/capture-site`, samma `_shared`-guards-mönster, och
Streamable HTTP är ett vanligt POST-endpoint (ingen socket, ingen ny infra).

**Auth v1:** ingen — gästspåret, med SAMMA kvot per IP som intaget redan har (mätt:
store 5/dygn, feed 10, delas av curl och Chrome). En MCP-anropare ÄR en gäst. API-nyckel
per konto är v2, byggs när någon ber om den.

## De tre reglerna som gör att detta inte blir en parallell motor

1. **`planToSnapshot()` är paritetstestad mot klientvägen.** Samma input (headers, rows,
   vibe, brandProfile) genom `applyCatalogPlan`+`buildCatalogSnapshot` i klienten och
   genom `planToSnapshot()` på servern måste ge samma snapshot (modulo id:n/timestamps).
   Två producenter av samma form utan paritetstest är exakt defektklassen som kostade
   fyra "två bilder av samma data"-buggar och sex "kontroller som ljög". Testet ÄR kortet.
2. **Bilder förblir URL:er i server-snapshots.** Klientvägen bär base64; servern får
   ALDRIG hämta och bädda in — `images-as-roles-url-citizens` (done) gör feedens URL:er
   till riktiga bibliotekbilder redan. Utan regeln blir en 200-produkters katalog en
   raderad Postgres-rad på flera MB, och servern en bildproxy med SSRF-yta.
3. **Skyddsräcke 1 gäller servern också.** `planToSnapshot` komponerar BARA det
   `applyCatalogPlan` + `afterImport` redan skriver (samma regler, importerade — inte
   avskrivna). Manuella läget är orört; MCP är ännu en DÖRR in i samma motor.

## Claim-gesten är strategin, inte en detalj

`claim_url` är det som gör MCP-katalogen till en KUND i stället för en utskrift: agenten
genererar, människan klickar och landar i editorn som ägare (gäst-claim-flödet finns).
Det är bokstavligen "agent bygger, människa regisserar" — kurationsytan förblir
vallgraven, MCP blir teasern precis som URL-importen ("bara WOW-sidor", 2026-09-01).
En MCP-server utan claim-gest vore demo-ware: allt wow, ingen väg in.

## Vad som INTE byggs (och varför)

- **Ingen egen rendering i servern.** Snapshot + befintlig `/share/:id` ÄR renderingen.
- **Ingen VLM i flödet.** `skipVlm` överallt — mätt 2026-09-02/03: inget fält som
  konsumeras kommer ur modellhalvan.
- **Ingen OAuth/nyckelhantering i v1.** Gästkvoten är grinden.
- **Inte före Håkan.** Specens egen varning + Thor-domen: growth-värdet är spekulativt,
  berättelsevärdet är högt, men "perfektionera WOW:et" får inte bli ursäkten. Korten är
  redo för en Opus-dag; de KÖRS efter att Håkan/Cathy fått sina svar.

## Risker, mätta

- **Kostnad per anrop:** `generate_catalog` utan capture = 0 modellanrop, 0 credits
  (deterministisk motor). Med logga (capture-site) = CF Browser Rendering-minuter, redan
  kvoterade. PDF präglas LAT (URL:en pekar på render-pdf-vägen, genereras vid hämtning).
- **Missbruk:** samma yta som i dag — endpoints är redan öppna+kvoterade; MCP adderar
  ingen ny räckvidd, bara ett nytt protokoll framför samma grindar.
- **Snapshot-drift:** `v: 1`-fältet finns; paritetstestet (regel 1) faller vid drift.

## Sekvensen (tre kort, i ordning)

1. `mcp-plan-to-snapshot` — den saknade biten + paritetstestet. Värdefull ensam
   (Shopify-appen behöver samma bit; server-side katalog-generering överhuvudtaget).
2. `mcp-endpoint-v1` — `/api/mcp` med två verktyg, gästkvot, telemetri
   (`GUEST_IMPORT {source:'mcp'}` — samma tratt som alla dörrar).
3. `mcp-claim-gesture` — claim_url → gäst-claim → editorn. Utan den: bygg inte 2.
