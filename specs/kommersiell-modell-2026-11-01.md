# Kommersiell modell: Produlog (2026-11-01)

Första körningen av skillen `kommersiell-modell` (`~/.claude/skills/kommersiell-modell/SKILL.md`).
Källan är GTM-bibeln (`~/PA/Documents/Work/GTM/gtm-blueprint.md`), kapitel 0, 4, 6 och 7.
Beslutat av Calle 2026-11-01: **adoption före monetarisering.** Formen på den kommersiella
modellen bestäms nu så att koden byggs i rätt riktning, men inget betalflöde byggs förrän
retention-grinden (§1) är läst.

## 1. Retention-grinden (styr allt nedanför)

**Status: oläst.** Senaste mätningen (intervjukit §6, 2026-09): 2 gästimporter på 90 dagar,
ingen återkom. Varje värdestund är ett vitamin utom Goatlanes custom-däck (smärtstillande, n=1).

**Talet som avgör:** andelen användare som gjort en katalog och kommer tillbaka och gör en till
(eller öppnar samma igen och ändrar den) inom 30 dagar. Kohorter och andelar, aldrig totaler.

**Läsning** ⚠️ PLATSHÅLLARE, satt av Claude, Calle bekräftar eller ändrar:
- När **30 riktiga användare** (inte Calle, inte testkonton) har gjort en katalog, eller
- senast **2026-12-27** (åtta veckor), vilket som kommer först.

**Vad läsningen leder till:**
- Kurvan planar ut över noll → öppna §5 (betalt) för dem som stannade.
- Kurvan går till noll → det är ett vitamin. Svaret är då smärtstillaren (custom-däcken) eller en
  annan köpare (byrån), inte mer adoption och inte prisnivåer.

## 2. Köpare, användare, beslutare

Hypotes, inte bekräftad (intervjukit §5, n=1). H4 föll redan hos Goatlane: Gustav köper, Ellen
använder. Modellen får därför inte anta att den som provar är den som betalar.

## 3. Smakprov och magi (gränsen gratis/betalt)

- **Gäst = smakprovet.** Ingen konto-nivå med många små gränser att polisa. Gästen kan läsa in en
  butik eller ett kalkylark, se en färdig katalog och ladda ner PDF:en.
- **Konto = det som lever vidare.** Sparat varumärke, delningslänk, fler varumärken.
- **Under adoptionsfasen är kontot gratis och obegränsat** inom de AI-tak som finns för kostnadens
  skull. Inget betalt tak införs före §1 är läst.
- "Ge smakprovet, ta betalt för magin" (bibeln kap 4). Magin här är att katalogen finns kvar och
  går att skicka, inte att den går att göra.

## 4. Värdeenheten

**Varumärket**, inte sätet och inte katalogen.
- Sätet är fel enhet för "agent bygger, människa regisserar": en person regisserar.
- Katalogen är själva magin och mäts aldrig i antal.
- Koden är redan formad så (workspace = varumärke). Byrån med fem varumärken är expansionsaxeln.
- Varumärket äger EN rik produkttabell som växer över tid; katalogerna är vyer av den (Calle
  2026-11-01). Därför är katalogen aldrig enheten: den är billig att göra, tabellen är värdet.
- Den formen överlever MCP/Shopify-spåret: en agent som anropar oss är ingen säte, men den bygger
  åt ett varumärke.

## 5. Pris (uppskjutet till läsdatum, formen bestämd)

**Byggs inte nu.** Ingen Stripe, inga nivåer, ingen mätare. Bolaget får dessutom inte ta
betalande kunder före AF-beslutet (affärsplanen, eligibility-noten).

Formen när det öppnas:
- Flat månadsabonnemang per varumärke, generös inkluderad användning, dygnstaken som fair use och
  inte som meny. Inga sålda credits: credit-ångest är Catalog Machines svaghet och vår kil.
- Nivå: det en person kan ta på kortet, runt 200–300 kr per varumärke och månad. Siffran sätts
  efter tio samtal, inte nu.
- Solo-grundar-räcken: månadsvis, avsluta när som helst, inga årsavtal förrän driftsäkerheten är
  bevisad, inga enterprise-löften, early-bird-lås för betaanvändare.
- Räkna gästernas AI- och renderingskostnad som CAC (bibeln kap 7).

**Under tiden mäts betalvilja utan kod:** frågan "skulle du betala 300 kr i månaden för det här?"
i varje användarsamtal, och mejlfältet på prissidan.

Den andra intäktsvägen, katalogtjänsten (5–20 tkr per katalog) och custom-däcken, är en
tjänst och styrs av §2 och intervjukitet, inte av den här modellen.

## 6. Grindarna i koden i dag (mätt 2026-11-01)

| Grind | Var | I dag | Under adoptionsfasen |
|---|---|---|---|
| Gäst: en butik åt gången | `guestBrands.startOwnStoreBrand` | eget varumärke per butik (9299b6d) | ✅ klart, `adopt-one-brand-per-shop` |
| Gäst: arbetet lever 24 h | `guestBrands`, `guestClaim`, `ingestSnapshot` `MAX_AGE_MS` | 30 dagar från senaste arbetet (9299b6d) | ✅ klart, `adopt-guest-work-30-days` |
| Gäst: butiksimport | `ingest-store` `GUEST_LIMITS` | 10/dygn/IP (5 → 10, Calle 2026-11-03) | oförändrat (kostnadsskydd), månadstak 1000 |
| Gäst: feed-import | `ingest-feed` `GUEST_LIMITS` | 10/dygn/IP | oförändrat |
| Gäst: PDF-export | `render-pdf` släpper /demo | öppen | öppen; den döda grind-texten bort → kort `adopt-dead-export-gate` |
| Gäst: delningslänk | `SharePanel` | kräver konto | öppen med claim → kort `adopt-guest-share-link` |
| Gäst: spara, bilder, designmatch | `useGuestModal` | kräver konto | oförändrat |
| Konto: varumärken | `useWorkspaceStore.MAX_TEAMS` | 2 | oförändrat tills §1 är läst |
| Konto: kataloger per varumärke | — | obegränsat | obegränsat |
| Konto: AI per dygn | edge-funktionernas `DAILY_LIMIT_PER_USER` | 30–200 | oförändrat (fair use) |
| Prissidan | `PricingPage.jsx` | lovar nivåer koden inte har | "gratis under betan" + mejlfältet → kort `adopt-pricing-page-truth` |

## 7. North star och PQL

- **North star (adoption):** antal varumärken med en katalog som öppnats igen inom 30 dagar.
- **Aktivering:** `first_export` eller skapad delningslänk (det som lämnar appen).
- **PQL, för senare:** ett varumärke som exporterat eller delat två gånger, eller lagt till ett
  andra varumärke.

## 8. Nästa omprövning

Läsdatum i §1. Den som läser kurvan skriver utfallet här under, med datum, och uppdaterar §5.
