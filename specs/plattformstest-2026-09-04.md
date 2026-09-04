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
