# Collection-/kampanjsidan — MÄTNINGEN före bygget (2026-09-04)

`page_season` är den enda av fem specialsidor som **aldrig tänds vid import**. Fälten finns redan
(`seasonTitle`, `seasonSubtitle`, `seasonDescription`, `seasonImage`) och `SeasonContent.jsx`
renderar dem. Precis som med Brand story är det bara **skörden och tändningen** som saknas.

Calles instruktion var uttrycklig: *"Steg 1 — mätningen, INTE bygget."* Skälet står i
[`reference_cards_are_hypotheses`]: fyra av fyra recept föll på mätning 2026-09-03.
**Det här receptet föll också — två gånger.** Se §5.

Verktyg: `tools/collection-probe.mjs`. Samma metod och samma 13 butiker som om-sidan mättes med
(`tools/site-story-probe.mjs`, `specs/plattformstest-2026-09-04.md` Del 4), så siffrorna är
jämförbara med `about 9/12` och `logga 4/6`.

Ren `fetch`, ingen browser. Varning som gäller hela dokumentet: **prod ser andra sidor än min
maskin** (mätt 2026-09-04 på stutterheim.com). Mätningen svarar på om materialet FINNS hos
butikerna, inte på exakt vad vår server kommer att se.

---

## 1. Matrisen

| butik | kampanjsida som valdes | titel | underrubrik | text | bild | dom |
|---|---|---|---|---|---|---|
| goatlane.com | `/en-se/collections/the-contour-collection` | ✓ | ✓ | 345 tkn | ✓ | ✅ ren |
| stutterheim.com | `/en-se/stutterheim-stories/womens-lookbook-aw26` | ✓ | ✓ | 295 tkn | ✓ | ✅ ren |
| rains.com | `/collections/autumn-winter-2026` | ✓ | – | 355 tkn | ✓ | ✅ ren |
| byredo.com | `/se_en/summer-campaign` | ✓ | ✓ | 152 tkn | ✓ | ✅ ren |
| eytys.com | `/collections/new-arrivals` | ✓ | – | 142 tkn | ✓ | ⚠️ generisk |
| houdinisportswear.com | `/collections/nyheter-dam` | ✓ | – | 147 tkn | ✓ | ⚠️ generisk |
| teklafabrics.com | `/collection/new-in` | ✓ | – | 46 tkn | ✓ | ⚠️ för tunn |
| asket.com | — | – | – | – | – | ingen |
| sandqvist.com | — | – | – | – | – | ingen |
| nudiejeans.com | — | – | – | – | – | ingen |
| holzweiler.com | — | – | – | – | – | ingen |
| ourlegacy.com | — | – | – | – | – | ingen |
| arkivet.com | — | – | – | – | – | ingen |

**Egen kampanjsida hittad: 7/13 (54 %). Publiceringsbar (titel + minst 120 tecken text + bild):
6/13 (46 %).**

Jämförelsen som avgör prioriteringen:

| skörd | träff | väg |
|---|---|---|
| om-sidan / berättelse | **9/12 (75 %)** | ren fetch |
| logotyp | **4/6 (67 %)** | Browser Rendering (kan köa) |
| **collection-/kampanjsida** | **6/13 (46 %)** | ren fetch |

Collection-sidan är alltså **den svagaste av de tre skördarna** — men den är gratis: samma
fetch-väg som berättelsen, ingen Browser Rendering, ingen modellkostnad.

## 2. Fält för fält

* **`seasonTitle` — starkast.** 7/7 av de funna sidorna gav en titel. `og:title` bär SEO-svans
  (`New in | Tekla Fabrics`), som måste kapas när svansen faktiskt är butiksnamnet — annars står
  butiksnamnet två gånger på ett omslag som redan bär loggan.
* **`seasonDescription` — näst starkast.** 6/7 gav över 120 tecken; bara Tekla föll (46).
* **`seasonImage` — 7/7,** och `og:image` bar den i 6 av 7. Det är den pålitligaste bildkällan vi
  har mätt: `<img src>` är opålitlig på lazy-load-sajter (20 px-platshållare, mätt 2026-09-03).
* **`seasonSubtitle` — svagast, 3/7.** De flesta kampanjsidor har EN rubrik, inte två.
  **Konsekvens: underrubriken ska inte gissas.** Finns den inte, tänds inte fältet — Calles egen
  baksida av regeln i [`reference_harvest_needs_three_steps`]: *finns inget fylls inget.*

## 3. Förstasidans hjältebanner håller INTE som andrahandskälla

Hypotesen i kortet var att en butik utan egen kampanjsida ändå bär säsongen på förstasidan.
Mätt på de sex butikerna utan kampanjsida:

| butik | förstasidans andra rubrik | duger? |
|---|---|---|
| sandqvist.com | `RURAL SWEDEN / 2026` | ✓ äkta kampanjrad |
| arkivet.com | `HÖSTENS SMYCKEN` | ✓ äkta säsongsrad (men ingen bild hittades) |
| asket.com | `Permanent designs, obsessively refined` | ✗ varumärkets tagline |
| nudiejeans.com | `Nudie Jeans — Create Tomorrow's Vintage` | ✗ varumärkets tagline |
| ourlegacy.com | `MENS` | ✗ navigering |
| holzweiler.com | (tidsgräns) | ✗ |

**2 av 6 — och de fyra missarna är värre än de ser ut.** Två av dem är butikens TAGLINE, och den
skördar vi redan till omslaget via `site-story`. En hjältebanner-skörd hade alltså tryckt samma
mening två gånger i samma katalog. **Dom: bygg den inte.**

## 4. Vad som ska byggas

Skörden är billig och går på befintlig väg (`functions/api/site-story.js`, ren fetch, ingen
browser, ingen extra kostnad). Formen:

1. **Hitta sidan** — rankning enligt §5, tre kandidater, hämta den högst rankade.
2. **Skriv fälten** som faktiskt fylldes — `seasonTitle`, `seasonDescription`, `seasonImage`
   alltid; `seasonSubtitle` bara när sidan har en andra rubrik.
3. **Tänd sidan** — `togglePage('page_season')`, men BARA vid `fresh` och BARA när minst titel +
   (text eller bild) finns. Under det är sidan tommare än ingen sida alls.

Alla tre stegen krävs — det är hela lärdomen i [`reference_harvest_needs_three_steps`].

## 5. Premisser som föll — mitt eget urvalsrecept, två gånger

**Omgång 1: "en redaktionell sökväg (`/pages/`, `/stories/`) väger tyngre än en produktlistning
(`/collections/`)."** FEL. rains.com rankade då `/pages/footwear` — en produktkategori — högst,
medan den riktiga kampanjsidan `/collections/autumn-winter-2026` hamnade trea. Plattformen säger
ingenting om sidans SYFTE.

**Omgång 2: "säsongsordet i sökvägen är den starkaste signalen."** OCKSÅ FEL, och värre: `winter`
matchade `/en-se/women/jackets/winter-coats` (stutterheim) och `/collections/womens-winter-jackets`
(rains). Ett säsongsadjektiv är lika vanligt i en produktkategori som i en kampanj.

**Omgång 3, den som håller: det är TIDSANGIVELSEN och KAMPANJSUBSTANTIVET som skiljer.**

* `autumn-winter-2026` ✓ · `lookbook-aw26` ✓ · `summer-campaign` ✓ — alla bär årtal eller ett
  substantiv som betyder kampanj.
* `winter-coats` ✗ · `womens-winter-jackets` ✗ — säsongsord + PLAGGORD = kategori.
* Regeln som föll ut: ett plaggord i sökvägen sätter tak på poängen, om inte sökvägen också är
  daterad.

**En fjärde premiss föll på vägen:** "välj den kandidat som gav flest ifyllda fält." FEL —
SEO-optimerade kategorisidor har ALLTID fler ifyllda fält än en kampanjsida. rains
`womens-winter-jackets` gav 4/4 och `autumn-winter-2026` 3/4. **Rankningen måste vinna över
fältantalet.**

**En premiss föll åt andra hållet, till vår fördel:** om-sidan får INTE vara kandidat. asket.com
rankade `/about/the-capsule-wardrobe` högst — en sida `site-story` redan skördar. Samma sida på två
specialsidor är dubbeltryck, inte två fynd.

## 6. Vad mätningen INTE svarar på

* **Vad prod ser.** Ren fetch från en svensk hemmaanslutning; stutterheim.com bevisade 2026-09-04
  att vår server kan få annat innehåll (`learn:none:no-ldx10`).
* **Om sidan är AKTUELL.** `/collections/autumn-winter-2026` kan ligga kvar ett år efter säsongen.
  Ingen av signalerna vi mätt säger något om datum — bara om form.
* **Om texten är på hennes språk.** byredo `/se_en/` gav engelsk text på en svensk sajt.
