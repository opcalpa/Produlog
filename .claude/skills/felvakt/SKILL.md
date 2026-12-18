---
name: felvakt
description: Produlogs felvakt. Går igenom allt som gått sönder för riktiga besökare sedan förra varvet (butiksadresser som inte gick att läsa, för få produkter eller bilder, fel i webbläsaren, fel i importfunktionen på servern), spelar upp varje fall, och rättar det som är vårt. Trigga på "felvakt", "vad har pajat", "kolla felen", och med jämna mellanrum dagarna efter ett utskick eller inlägg.
---

# Felvakt

Calle 2026-12-09, dagen LinkedIn-inlägget gick ut: "allt som pajar för folk nu dessa dagar, butiksadresser som
inte funkar eller annat i vår domän, ska loggas och korrigeras löpande."

- **Action:** ett varv som läser felen sedan förra varvet, spelar upp varje fall och rättar det som är vårt.
- **Goal:** en besökare som provar sin egen butik i morgon slipper felet en annan fick i dag.
- **Evidence:** telemetrin finns sedan aug–nov (guest_import med host och failReason, $exception); den visade
  djerfavenue.com (skal utan produkter) och att bildräknaren ljög på varje import (lagad 2026-12-09).
- **Measure:** andelen `guest_import ok:false` (utan `gated`) och antalet nya `$exception` sjunker varv för varv.
- **Plan B:** kommer inga riktiga besökare finns inget att vakta; då slutar varven och siffran sägs rakt ut.

## Takt
Ett varv om dagen (Calle 2026-12-11, efter tre tomma varv i rad 10 dec). Fler varv samma dag bara efter ett utskick,
ett inlägg eller när Calle ber om det. Ett varv som redan körts i dag körs inte om: säg det och visa dagens rad.
Schemaläggs varvet (CronCreate) är det EN gång om dagen på morgonen, aldrig flera tider per dag (Calle 2026-12-15: ett schema med fyra varv om dagen gav sex tomma varv i rad).

## Varvet, i den ordningen

1. **Läs förra varvets tid** ur `### Felvakt-logg` på kortet `felvakt-loggen` i BACKLOG.md. Första varvet: 7 dagar.
2. **Hämta felen ur PostHog** (claude.ai PostHog, `exec` → `call execute-sql`, projekt 140317). Ersätt `<SINCE>`:
   - Importer: `SELECT timestamp, properties.host, properties.ok, properties.products, properties.imagesMissing,
     properties.failReason, properties.reason, properties.engine, properties.platform, properties.source,
     properties.$referring_domain, properties.utm_source FROM events WHERE event IN ('guest_import','guest_import_floor')
     AND timestamp > '<SINCE>' ORDER BY timestamp DESC`
   - Fel i webbläsaren: `SELECT properties.$exception_types, substring(toString(properties.$exception_values),1,200),
     properties.$current_url, count(), max(timestamp) FROM events WHERE event = '$exception' AND
     properties.$host = 'getprodulog.com' AND timestamp > '<SINCE>' GROUP BY 1,2,3 ORDER BY 4 DESC`
   - Stoppade av gästgränsen: `guest_gate` med `action = 'shown'`, räkna per dag.
3. **Hämta serverns fel** (Supabase-pluginets `get_logs`, tjänst edge-function, eller `supabase functions logs
   ingest-store`): det fångar också besökare som tackat nej till cookies, som PostHog aldrig ser.
   PDF:er (sedan 2026-12-16, kort `share-stats-pdf-downloads`), också de utan samtycke: `select source, signed_in, ok,
   reason, count(*), max(created_at) from pdf_exports where created_at > '<SINCE>' group by 1,2,3,4` (Supabase
   `execute_sql`). `ok = false` med `reason` busy/timeout/error är ett fall att spela upp.
4. **Sortera bort brus:** Calles egna prov och testkörningar (localhost, maja-linen.pages.dev, tankebutik.se,
   e2e-värdar), `failReason: gated` (gränsen, inte ett fel), ResizeObserver-varningen.
   En import från Sverige med Mac-Chrome som bara syns i serverns logg (PostHog tyst) kan vara Calle själv
   (16 dec: arket.com och unna.com var hans prov). Vår egen debug-Chrome på :9003 har samma identitet (Mac-Chrome 158, SE), så stäm av mot dina egna uppspelningar först och fråga honom i rapporten innan fallet döms som en besökares.
5. **Spela upp varje kvarvarande fall** mot prod med samma adress (curl mot ingest-store eller startsidan i
   debug-Chrome :9003). Gästkvoten är 5 butiker per IP och dygn: spara den, prova varje värd en gång.
6. **Döm varje fall, ett ord:**
   - **vårt** (vi borde klara det: Shopify/WooCommerce som faller, fel antal, bilder som saknas, JS-fel) → rätta
     med ett test som visar felet först, lint + enhetstester + e2e för området. Syns ändringen i UI:t: Calle provar
     lokalt före push (globala regeln). Annars push och deployverifiering.
   - **butiken** (bygger sidan i webbläsaren, blockerar läsare, är nere) → ingen kod; räcker felraden till
     besökaren? Säger den inte vad hon ska göra härnäst är felraden vårt fel.
   - **okänt** → skriv det som ett påstående som går att motbevisa, på kortet, och ta det nästa varv.
7. **Logga varvet** på kortet `felvakt-loggen` under `### Felvakt-logg`: en rad per varv
   (`2026-12-09 14:00 · 7 importer, 1 fel (djerfavenue.com, butiken) · 0 nya JS-fel · rättat: …`), och en rad per
   fall i tabellen. Ett fall som redan står där fylls på, det får ingen ny rad.
8. **Säg till Calle** i end user-språk: vad som föll för vem, vad som är rättat och live, vad som väntar på honom.

## Gränser
- Rättar bara det som är vårt; butikens fel blir en bättre felrad, aldrig en specialväg per butik.
- Inga nya kort per fall: allt står på `felvakt-loggen`. Ett fall som kräver ett större bygge får ett eget kort först
  när Calle sagt ja.
- Besökarens adress (butikens host) är publik; spara aldrig något om personen.
