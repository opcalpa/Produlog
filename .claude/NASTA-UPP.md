# NÄSTA UPP — ordningen Calle satte 2026-09-04 (efter bye + clear)

Läs den här filen FÖRST i nästa session. Ordningen är Calles egen, inte härledd.

## 1. LOGO-FIXEN (först, direkt efter clear)

**Kortet:** `logo-embed-silent-failure` i BACKLOG.md.

`embedLogo()` i `functions/api/capture-site.js:492` har **fyra `return null`** som alla ser
likadana ut för anroparen: icke-ok svar · fel content-type · större än `LOGO_MAX_BYTES` (250 kB) ·
kastat fel. Resultatet: stutterheim.com svarar `logoFrom: 'named'` med `logo: ''` — svaret påstår
att logotypen hittades medan fältet är tomt.

**Tredje gången samma defektklass på ett dygn** (efter `adoptSiteLogo` på morgonen och
`learn:none` på eftermiddagen), så fixen är känd: returnera en ORSAK, inte `null`, och låt
`logoFrom` bära den — `named:too-big`, `named:http403`, `named:not-an-image`.

**Extra vinst som troligen ligger i samma fix:** vid `too-big` kan bilden skalas om i stället för
att kastas. Mätt: loggan går från 4/6 till sannolikt 5/6 butiker.

**Vakt:** unit-test på `embedLogo` med fyra fejkade svar → fyra olika orsaker.

Kort nummer två i samma spår, lägre prio: `logo-quality-apple-touch-icon` (sandqvist får sin
app-ikon som logotyp — fallbacken är rätt men omärkt). Kräver Calles smak: automatiskt med kvitto,
eller erbjudande i stället för automatik.

## 2. COLLECTION-/KAMPANJSIDAN (efter logo-fixen)

`page_season` är den enda av fem specialsidor som **fortfarande aldrig tänds** vid import.
`page_brand` löstes 2026-09-04 (`adoptSiteStoryAndContact` tänder den när det finns en berättelse).

**Steg 1 — mätningen, INTE bygget.** Samma metod som om-sidan mättes med
(`tools/site-story-probe.mjs`, `specs/plattformstest-2026-09-04.md` Del 4): skanna 10–12 riktiga
butiker efter kampanj-/kollektionssidor — `/collections/new`, `/pages/campaign`, säsongsrubriker,
hjältebanners — och rapportera en matris innan en rad byggs. Fyra av fyra recept föll på mätning
2026-09-03 ([reference_cards_are_hypotheses]); det här receptet är inte mätt än.

**Vad sidan behöver:** `seasonTitle`, `seasonSubtitle`, `seasonDescription`, `seasonImage` —
fälten finns redan i profilen och `SeasonContent.jsx` renderar dem. Precis som med Brand story är
det bara skörden och tändningen som saknas.

## 3. PARKERAT — Calles reflektion 2026-09-04 om ordet "kampanj"

> *"kampanj anspelar lite mer på att det kanske också är speciella priser, iallafall ordet på
> svenska eller? Bra ifall produkten har stöd för att exempelvis ge rabatt på utvalda
> produktkategorier, enskilda, samma sorts filtrering som man gör för att inkludera produkter i
> katalogen. Men till en början bara det collection-sida som vi har stöd för, resten sparar vi."*

**Calles beslut: bygg BARA collection-sidan först. Rabattdelen är parkerad, inte död.**

Observationen är språkligt riktig och värd att bevara: på svenska bär "kampanj" en prisbetydelse
som engelskans "campaign" inte har. En kampanjsida i en svensk butik är ofta en REA-sida.
Det betyder två olika saker för produkten:
 · **kampanj som BILD/berättelse** (säsongens lookbook) → Collection-sidan, punkt 2 ovan;
 · **kampanj som PRIS** (rabatt på utvalda produkter) → ett eget, större spår.

Prisspåret har en färdig krok i produkten: **samma filtrering som redan väljer vilka produkter som
ingår i katalogen** skulle kunna välja vilka som får rabatt — kategori, urval eller enskild
produkt. Det är återanvändning av en gest användaren redan kan, inte en ny mekanik. Skriv ett kort
när det blir aktuellt; mät först om butikernas feeds ens bär `compare_at_price` (Shopify gör det,
och vi läser det redan i `storeProducts.js` — det är halva vägen).
