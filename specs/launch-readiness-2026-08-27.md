# Lanseringsberedskap 2026-08-27 — vad som saknas för bred lansering, betalning från dag 1 och kapitalresning

Fable 5-analys på Calles fråga: *"Om jag skulle lansera brett imorgon, begära betalt av våra bästa
ICP:er, och samtidigt söka kapital från Creandum och a16z — men framför allt få ICP:er motiverade
att börja betala från dag 1. Vad saknas/kvarstår?"*

Allt nedan är MÄTT 2026-08-27 (prod-Supabase `ouobcxtqrpwilwoscqsq`, PostHog 90 dagar filtrerat på
`$host` getprodulog.com, BACKLOG.md, koden). Ingenting är ärvt ur minnet utan kontroll.

---

## 1. Läget i siffror — det här är utgångspunkten, inte funktionslistan

| Mått | Värde | Vad det betyder |
|---|---|---|
| Konton i prod | **27** | varav **11 är `@getprodulog.com`** (Calles testkonton, 9 av dem med 0 data). Externa konton ≈ 14–16. |
| Nya konton senaste 30 d | 4 | alla 2026-08-17 = testkit-dagen. Sannolikt egna. |
| Inloggade senaste 7 d | **1** | kontot från 2026-03-20 (Calle). |
| Skrev data senaste 7 d | 2 | |
| Delningslänkar totalt | 4 | |
| Betalda AI-anrop totalt (`edge_fn_usage`) | 9 | |
| **Hand-raises på /pricing ("I'd pay")** | **0** | `contact_messages` har 0 rader med "Pricing interest"; eventen `pricing_intent`/`pricing_tier_click` har **aldrig** setts i PostHog. |
| Besökare 90 d (unika personer, samtyckande) | 295 | |
| → `activation_data_imported` | 3 personer | |
| → `activation_first_export` | 2 personer | |
| → `$identify` (inloggning) | 1 person | |

**Slutsats som allt annat vilar på:** det finns i dag **ingen extern användare som återkommer**, ingen
som har sagt att hen vill betala, och ingen mätbar värdestund utanför Calles egna konton. Appen har
byggts intensivt i fyra månader (över 100 commits bara i augusti) mot en tratt som inte har en enda
extern person i botten.

Det är inte ett funktionsproblem. Det är ett **bevisproblem**. Och det är exakt vad både en
betalande kund och en investerare kommer att titta på först.

---

## 2. Tre luckor, i den ordning de blockerar

### Lucka 1 — Det går inte att betala (hård blockerare för "betalt från dag 1")

**Mätt:** noll rader av Stripe/checkout/subscription/billing i `src/` och `supabase/`. `/pricing`
säger "Free while we're in beta" och samlar e-post. Det enda "premium"-begreppet i koden är
`isPremium` i `useAutoCutoutStore` — en lokal flagga för bildfriläggning, kopplad till ingenting.
Ingen `plan`-kolumn på användare/team, ingen entitlement-modell, ingen grind på PDF/delning/AI.

**End user:** *hon kan inte betala även om hon vill.* Det finns ingen knapp.
**CTO:** ~2–3 dagars bygge (Stripe Checkout + webhook → `plan` på team + grind på export/dela/AI).
Men grinden måste sitta på en **värdestund** — och den är inte identifierad (se lucka 2). Att bygga
betalning före det ger en betalvägg framför något ingen har bevisat vilja ha.

### Lucka 2 — Ingen bevisad värdestund, ingen namngiven ICP-lista (den verkliga luckan)

**Mätt:**
- Den externa granskningen 2026-05-13 sa "nästan betalvärd, 200–400 kr/mån, om tre dödssynder
  löses". De tre är lösta sedan länge. Men **ingen extern har testat om domen ändrats** — allt
  sedan dess är intern iteration + Cowork (som är en agent, inte en kund).
- "Våra bästa ICP:er" finns inte som en lista med namn. Håkan (juli, 8 produkter) är den enda varma
  leaden i historiken. Outreach våg 2 (9 brands) skickades aldrig.
- 85 % av trafiken kommer från Facebook, **77 % mobil** — och möter en desktop-editor med någon
  annans varumärke. `mobile-handoff-magic-link` (P1) är `todo`, blockerad på Calles Supabase-beslut.
- Butiks-URL-importen FINNS och fungerar på 12/16 riktiga butiker. Det är dörren till ICP:n
  (Shopify-aspiranter). Men `hero-url-live-taste` — smakprovet på förstasidan — är `todo`,
  blockerat på en edge-deploy.

**End user:** *hon ser en demo med Maja Linen Studio, inte sin egen butik, på en telefon där
editorn inte går att använda — och går.* Ingen når det ögonblick där hon tänker "det här skulle jag
skicka till min återförsäljare".
**CTO:** det här är vad Creandum/a16z frågar om först: *vem betalar, varför nu, kommer de
tillbaka?* Svaret i dag är tomt. Inga funktioner ändrar det — bara människor som betalar.

### Lucka 3 — Trovärdighet för någon som just betalat

Det som får en nybetalande att begära pengarna tillbaka inom en vecka. Mätt öppet i backloggen:

- **Tystnad vid fel:** PDF-exporten tystnar utan bekräftelse eller fel (Cowork). Klistra-in-flödet
  hänger 30 s på "Working…". "Reload"-toasten kan radera osparat gästarbete.
- **Blandat språk** i UI trots engelsk inställning (Cowork, allvarligt). Ett engelskspråkigt ICP ser
  svenska strängar = "inte färdigt".
- **Team-nivån (€49) lovar "Teammate invites & roles"** — SQL-schemat finns, **noll UI**. Att sälja
  den är att sälja något som inte finns.
- **Inget socialt bevis alls** på landningssidan: inga kunder, inga case, inga loggor. Den säger
  "public beta" på fyra ställen.
- Produktionsberedskap mättes till **5,3/10** i juli. Sedan dess: tester+CI, säkerhetshärdning,
  GDPR-samtycke, kontoradering — alla klara. Kvar: dev/prod-databas delad (`readiness-dev-prod-db-split`
  nedprioriterad med rätt motivering), **@imgly AGPL accepterad som medveten skuld** (en DD-fråga vid
  kapitalresning — ha svaret redo: "byts eller licensieras vid X kunder").
- ~40 öppna P1/P2-kort. Ett dussintal Cowork-allvarliga kvar (flera är lösta i andra kort:
  PDF-fel-katalog, signup-grinden, butiksimport i demo, ångra i TABLES).

**End user:** *hon betalar, exporterar, får ingen PDF och inget felmeddelande, och tror att hon blev
lurad.*
**CTO:** var och en av de här är liten. Tillsammans är de skillnaden mellan "beta" och "produkt",
och en betalande kund tolererar noll av dem.

---

## 3. Vad som faktiskt ÄR starkt — och vad som är pitchbart

Det vore fel att bara lista brister. Mätt:

1. **Butiks-URL → katalog på under en minut fungerar** (12/16 butiker). Ingen konkurrent gör det
   utan credits. Catalog Machine *kraschade* på nordisk data i teardownen och tar betalt per AI-steg.
2. **Kilen är evidensbaserad, inte påhittad:** 0 credits + pålitlig + nordisk + mer smak, för små
   Shopify-aspiranter. Den står i `competitor_catalogmachine` och håller fortfarande.
3. **Smakmotorn är mätbar.** Design-lint (12 fixtures, deterministisk, i CI) + VLM-domare med
   golv/tak-ankare ("slår claude-design"). Det är en historia investerare inte har hört: *en
   katalogmotor med en eval-svit som bevisar att den slår en generell designagent på sitt eget
   område.* ⚠️ Capture är inte deterministisk → subtila spakar är inte mätbara. Fixa det innan det
   pitchas, annars faller det på första tekniska frågan.
4. Härdad backend: RLS-multitenant, metering på betalda endpoints, PDF-endpoint autentiserad,
   GDPR-radering bevisad på riktigt konto. Det är DD-materialet, och det är i ordning.
5. 608 unit + 61 e2e + 4 CI-grindar. För en solo-founder är det ovanligt och trovärdigt.

---

## 4. Rakt svar på de tre delfrågorna

**"Lansera brett imorgon"** — Nej, och inte av tekniska skäl. Bred lansering utan en bevisad
värdestund bränner den enda trafikkällan (Facebook, mobil) på en upplevelse som mätt konverterar
till noll. Lansera **smalt**: 10 handhållna sessioner med namngivna Shopify-aspiranter, där du
sitter med dem, importerar deras butik och de lämnar med en PDF/länk till en återförsäljare.

**"Begära betalt av bästa ICP:er från dag 1"** — Ja, men bara i den smala formen, och betalningen
ÄR valideringen. Pris som är lätt att säga ja till och omöjligt att misstolka: *"Founding customer:
99 kr/mån i 12 månader, låst för alltid"* eller *"Första katalogen: 990 kr, sedan 149 kr/mån"*.
Ta bort Team-nivån ur erbjudandet tills invites finns. Betalning via Stripe Checkout-länk räcker
vecka 1 — ingen in-app-grind behövs för tio personer.

**"Kapital från Creandum och a16z"** — a16z imorgon: nej, de investerar inte på det här stadiet
utan dragning (pull), och det finns ingen mätbar. Creandum (pre-seed/seed, nordiskt): möjligt på
team + kil + smakmotor-historien — **om** du kommer med 5–10 betalande design partners och en
retentionskurva på minst 4–6 veckor. Det är det enda som ändrar samtalet från "fin demo" till "det
här vill någon ha". Allt annat i pitchen finns redan.

---

## 5. Den kortaste vägen — två veckor, inte två månader

Ordningen är vald så att varje steg gör nästa mätbart. Inga nya funktioner utom de som är dörrar.

**Vecka 1 — gör betalning möjlig och ta bort tystnaden**
1. Stripe Checkout-länk + `plan` på team + grind på PDF/dela (2 d). Kort: nytt, `billing-stripe-checkout`.
2. Tre tystnadsbrytare: PDF-export bekräftar eller felar högt · Reload-toast rör aldrig osparat ·
   Working…-hänget får timeout+besked (1,5 d). Korten finns (Cowork-allvarliga).
3. Språkläckan: en lint-vakt mot hårdkodade strängar + fixa de som finns (0,5 d).
4. `mobile-handoff-magic-link` — kräver Calles två Supabase-beslut (mejlmall + migration). Utan
   den är 77 % av trafiken en återvändsgränd (1 d efter beslut).
5. Pris-sidan: byt "Free while in beta" mot founding-customer-erbjudandet med riktig Checkout.

**Vecka 2 — tio människor, pengar, mätning**
6. Skicka outreach våg 2 (9 brands, utkasten finns) + Håkan. Mål: 10 bokade sessioner.
7. Varje session: butiks-URL in → katalog → PDF/länk till en verklig mottagare → betalning i
   sessionen. Logga i `Ansökningar/lärdomar`-stil: vad de sa, vad som brast, om de betalade.
8. `hero-url-live-taste` (edge-deploy, Calles ok) — så nästa Facebook-besökare ser SIN butik.
9. Gör capture deterministisk så eval-siffran håller i en teknisk DD.
10. Skriv pitch-sidan ur sessionerna: "10 butiker, X betalar, så här slår vi Canva/CM på deras
    egen data". Det är det enda sociala beviset som räknas.

**Vad som INTE ska göras före det här:** fler mallar, fler omslag, AI Studio, MCP/Shopify-app,
kapitel-layouter. Allt det är värde — men värde för en användare som inte finns än.

---

## 6. Vad Calle måste besluta (blockerar, kostar minuter)

1. Pris och form för founding-erbjudandet (99 kr/mån låst vs 990 kr första katalogen).
2. De två Supabase-ändringarna för magic-link (mejlmall + `handoff_drafts`) — ja/nej.
3. Edge-deploy av `ingest-store` med `limit` för smakprovet — ja/nej.
4. AGPL-svaret till DD: byt bibliotek nu, eller "vid X betalande".
5. Lista på 10 namn. Det finns ingen i dag.
