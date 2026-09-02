# Kapitelavdelaren — designunderlag (steg 1 av kortet `chapter-divider-design-research`)

**Datum:** 2026-09-02 · **Modell:** Opus (mekaniskt steg) · **Nästa steg:** Fable dömer karaktärerna

Detta är UNDERLAG, inte en dom. Calles regel gäller: premium katalogdesign kräver referenser,
aldrig gissning. Allt nedan är märkt med varifrån det kommer — `KÄLLA` = läst ur en namngiven
källa, `MÄTT` = mätt i vår egen kod eller browser, `HYPOTES` = min slutledning, som Fable ska pröva.

---

## 1. Varför kortet finns

**Calle 2026-09-02:** "tycker inte skillnaderna i style på dom 3 första alternativen är knappt
märkbara?! … ända som sticker ut är Overlay … hur kan vi på lite mer lekfullt göra category
avdelare mer lekfulla, kreativa, olika i disponering, karaktär och stil?"

**MÄTT (PreviewTable.jsx:342-345, mitt eget bygge samma dag):** de fyra behandlingarna skiljer sig
i exakt tre variabler — `padding` (8 → 16 → 30 → 34 px), en titel-em-skala (1 · 1,15 · 1,6 · 1,3)
och en fyllning/underkant. Kompositionen är IDENTISK i alla fyra: bild till vänster, titel,
beskrivning under. Overlay sticker ut enbart för att den är den enda som ändrar dispositionen
(bilden BLIR bandet i stället för att stå bredvid texten).

Jag byggde alltså fyra mängder luft, inte fyra karaktärer.

---

## 2. Vad källorna säger — kapitelöppnarens vokabulär

### 2.1 Vad en kapitelöppnare kan BÄRA
`KÄLLA` The Book Designer, *Designing Eye-Catching Chapter Openers and Part Openers*:
- **kapitelnummer** — beskrivs som minimikravet, det enda som alltid finns
- **kapiteltitel**
- **epigraf** — ett kort citat som representerar kapitlets innehåll
- **ornament** — tryckornament, teckning, **typografisk regel**, eller ett **ghostat
  bakgrundselement**
- **kapitelinnehåll** — en mini-innehållsförteckning för långa kapitel

Två strukturval utöver innehållet: **enkelsida eller uppslag** (grafik till vänster, text till
höger), och **var kapitlet får börja** (höger sida alltid, eller nästa lediga sida).

`KÄLLA` samma: **part openers** (vår motsvarighet till huvudkategori) är "förenklade versioner av
kapitelöppnaren, men vanligen helt utan brödtext — bara ett nummer och en titel". Ornamenteras
kapitelöppnaren ska part-openern ornamenteras i samma men enklare stil.

> 🔑 **Detta är den viktigaste enskilda raden i hela underlaget.** Huvudkategorin ska bära MINDRE,
> inte mer, än underkategorin. Vi gör tvärtom i dag: huvudkategorin får bild + titel + beskrivning
> samtidigt.

### 2.2 Hur många fokuspunkter en öppnare får ha
`KÄLLA` sökresultat om feature openers: de starkaste öppnarna **binder sig vid ETT dominant
element** — antingen en helbild eller en översized rubrik — **i stället för konkurrerande
fokuspunkter**. Öppnaren är där publikationen spenderar sin visuella budget.

`MÄTT`: alla våra fyra bär bild + titel + beskrivning samtidigt. Ingen av dem binder sig vid ett
dominant element. Det förklarar varför de läser som samma sak.

### 2.3 Hierarki måste vara UPPENBAR, inte marginell
`KÄLLA` madegooddesigns, *Editorial Design Guide*: hierarki kräver visuell distinkthet —
ett element ska vara "obviously larger or heavier … not marginally so".

`MÄTT`: vårt steg från Inline till Banner är en titelskala på **1,15×**. Det är precis "marginally
so" — definitionsmässigt under tröskeln för att läsas som en annan sak.

### 2.4 Tomrum är ett strukturelement, inte utfyllnad
`KÄLLA` samma: "space around an element signals importance more reliably than size alone", och
medvetet tomrum fungerar som "a palate cleanser between dense passages".

`HYPOTES`: en av våra karaktärer bör vara **enbart tomrum + en tunn regel** — inget band alls.
I en tät produkttabell är det troligen den mest eleganta avdelaren, och den vi helt saknar.

### 2.5 Avdelarens JOBB är pacing
`KÄLLA` samma: "If every spread is equally dense, the reader fatigues; if every spread is airy, it
feels thin. Alternate." Rekommenderad sekvens: textbunget uppslag → helbildsuppslag → tätare
tvåspaltigt.

`KÄLLA` sökresultat: sektionsbrytningar kan använda "full bleed patterned section breaks with a
card divider **and a change of stock**" för att ge pacing och tala om var i publikationen läsaren är.

`HYPOTES`: "change of stock" (annat papper) är printvärldens motsvarighet till vad vi kan göra med
**bakgrundsfärg på hela sidan** — inte bara på bandet. Det är en avdelartyp vi inte har övervägt.

### 2.6 Rutnätet bryts med AVSIKT
`KÄLLA` sökresultat om editorial grids: rutnätet finns alltid under, men designers bryter det
medvetet — en bild som **blöder ut över sidkanten**, ett citat som **spänner över två spalter**.
`KÄLLA` madegooddesigns: **full-bleed openers** namnges som den primära pacing-anordningen för att
markera början på en ny sektion, och de fungerar just genom att bryta rutnätet.

> 🔑 **Detta är vårt strukturella problem.** En tabell ÄR en spalt, och vårt band ligger inne i
> den. Så länge varje variant respekterar spalten kan de bara bli olika tjocka. Det som gör riktiga
> avdelare lekfulla är att de bryter mot rutnätet de sitter i.

---

## 3. Namngivna verkliga kataloger och vad de faktiskt gör
`KÄLLA` InDesignSkills, *The Best Catalogue Designs*:

| Katalog | Hur sektioner skiljs |
|---|---|
| **Desigual** SS16 | Byte av **bakgrundsfärg** + byte av fotokaraktär — ingen strukturell brytning alls |
| **Shoe Guru** | **Diagonala avdelare** som delar sidan och ställer ljus mot mörk del |
| **Margaret Howell** | **Färgblock** som subtila sektionsmarkörer i en återhållsam helhet |
| **Friend of Mine** | **Geometrisk grafik** som ramar in fotona och därmed avgränsar |
| **Saint Étienne Opera House** | Färgskiften driver separationen; egensinnig typografi |
| **Sandro Desii** | Ingen avdelare — konsekvent format bär strukturen i stället |

`HYPOTES`: tre av sex använder **färg**, inte typografi eller bild, som sitt huvudsakliga
avdelarverktyg. Vi har noll färgdrivna avdelare. Och Sandro Desii är värd att notera som en
legitim ytterlighet: **ingen avdelare alls** är ett designval, inte en saknad funktion.

---

## 4. Dispositionsaxlarna — det som faktiskt varierar

`HYPOTES`, destillerat ur avsnitt 2–3. Det här är de frågor varje karaktär ska svara olika på.
Vår nuvarande uppsättning varierar bara på axel 6.

| # | Axel | Vår spännvidd i dag |
|---|---|---|
| 1 | **Vad är dominant?** (bild · typ · nummer · tomrum · färg) | Ingen — alltid alla samtidigt |
| 2 | **Var står typen?** (vänster · centrerad · i marginalen · på bilden · nedtill) | Alltid vänster |
| 3 | **Bryter den spalten?** (nej · blöder i sidled · egen sida) | Alltid nej, utom Overlay som fyller bredden |
| 4 | **Vad bär den?** (bild · regel · nummer · ornament · färgyta · inget) | Alltid bild |
| 5 | **Hur mycket text?** (bara titel · titel+ingress · titel+nummer) | Alltid titel + beskrivning |
| 6 | **Hur mycket luft?** | ✅ enda axeln vi varierar |

---

## 5. Kandidatkaraktärer att pröva

`HYPOTES` — förslag till Fable, inte beslut. Varje rad binder sig vid ETT dominant element (2.2)
och svarar olika på minst tre axlar.

| Karaktär | Dominant | Bär | Typplacering | Bryter spalten |
|---|---|---|---|---|
| **Regel** | tomrum | tunn regel | spärrad versal, vänster | nej |
| **Nummer** | siffra | `01` stort i marginalen | titel bredvid siffran | nej |
| **Typ** | översized rubrik | inget | full bredd, ingen bild | ja, i sidled |
| **Färgyta** | färg | hel färgruta | centrerad eller nedtill | ja (hela raden) |
| **Bild** | helbild | kategoribild | på bilden, nedtill | ja (full bleed) |
| **Uppslag** | egen sida | bild + titel | egen komposition | ja (egen sida) |

Notera att **Regel** och **Nummer** båda är BILDLÖSA. Det är avsiktligt: `KÄLLA` 2.1 säger att
part-openern ska bära mindre, inte mer.

---

## 6. Vad tabellen tekniskt tillåter

`MÄTT` i vår kod:
- Bandet är en `<td colSpan>` i produktflödet. Färg, höjd, typografi, bild och full bredd inom
  sidan går utan vidare — det är bevisat av dagens fyra.
- **Egen sida** (`full-page`) kräver en sidbrytning vid varje kapitel. `usePagination` har ingen
  sådan notion — därför är valet i dag blockerat i tabell-läget med synligt skäl. Det är ett eget
  jobb i pagineringen, inte en stilgren.
- **Diagonal avdelare** (Shoe Guru) går att göra med `clip-path` på bandets yta — ingen ny
  datamodell behövs.
- **Sidbred färgyta bakom hela kapitlet** ("change of stock", 2.5) kräver att färgen når UTANFÖR
  tabellcellen. Inte omöjligt, men det är sid-scope, inte band-scope — närmast besläktat med
  `chapter-scoped-layout` i BACKLOG.

---

## 7. Ärligt om vad detta underlag INTE är

- **Inga referensBILDER samlade.** Källmappen `~/PA/Documents/Projects/Produlog/Katalogexempel/` är
  tom (`MÄTT`: 0 filer), och uppslag ur riktiga kataloger är upphovsrättsskyddade — jag hämtar dem
  inte. Underlaget är därför namngivna exempel + beskriven komposition. Vill Calle ha bilder att
  titta på är rätt väg att öppna de sex katalogerna i avsnitt 3 hos källan, eller att låta Claude
  Design skissa karaktärerna i avsnitt 5 visuellt.
- **Ingen smakdom.** Vilka fyra–sex karaktärer biblioteket ska ha, och vad var och en SÄGER om
  varumärket, är Fable-steget. Avsnitt 5 är hypoteser att pröva, inte en uppsättning att bygga.
- **En källa föll:** Creative Bloqs "10 rules for better editorial design" gick inte att läsa
  (sidan returnerade bara navigationen). Den är alltså inte med i underlaget.

## Källor

- [The Book Designer — Chapter Openers and Part Openers](https://www.thebookdesigner.com/book-design-chapter-openers-part-openers/)
- [MadeGood Designs — Editorial Design: A Complete Guide for 2026](https://madegooddesigns.com/editorial-design-guide/)
- [InDesignSkills — The Best Catalogue Designs](https://indesignskills.com/inspiration/catalogue-and-booklet-design/)
- [MIBLART — Chapter Openers and Part Openers Design](https://miblart.com/blog/chapter-openers-design/)
- [MadeGood Designs — Magazine Layout Design: Grids & Best Practices](https://madegooddesigns.com/magazine-layout-design/)
- [Design Shack — Lookbook & Catalog Templates](https://designshack.net/resources/print/lookbook/)

---

## 8. FABLE-DOMEN (2026-09-02) — biblioteket är sex karaktärer, nycklarna behålls

**Grund utöver §2–5, mätt i mallbiblioteket:** sex av elva mallar defaultar till `inline` — samma
klump som gjorde att Calle inte såg skillnad. Och Nordic Grid-mallens DNA-kort ville redan ha
`'rule'` men tvingades till `'inline'` (catalogTemplates.js:580: "en hårlinje över kategorinamnet
vore ett litet tillägg — eget kort"). Regel-karaktären har alltså en dokumenterad beställare;
det här är kortet.

### Biblioteket

| Nyckel | Karaktär | Dominant | Vad den SÄGER | Öde |
|---|---|---|---|---|
| `inline` | Raden | ingenting | "datan är huvudpersonen" — grossistlistans ärliga rad | BEHÅLLS orörd (nollregression; sex mallar pekar hit i dag) |
| `rule` | Regeln | tomrummet | "vi behöver inte höja rösten" — tyst lyx, dansk tradition | NY. Hårlinje + spärrad versal, BILDLÖS. Beskrivning: en dämpad rad |
| `numbered` | Numret | siffran | "vi är ett system" — arkivet, precisionen | NY. `01` stor i vänsterläget (kapitlets position i grupperingsordningen, beräknas vid render — ingen ny datamodell), titel bredvid, BILDLÖS |
| `editorial` | Typen | rubriken | "kapitlet är en rubrik i sig" — magasinets självförtroende | REDEFINIERAS i tabell-läget: översized typ i full spaltbredd, INGEN bild, beskrivningen som epigraf. Kortens 160px-gren är redan i den andan; min padding-version från i morse är felet |
| `banner` | Färgytan | färgen | "varumärkets färg bär strukturen" — Howell, Desigual | REDEFINIERAS i tabell-läget: hel färgruta med rejäl höjd, titeln ur färgen, INGEN miniatyr. Default-färg = mallens accent (groupHeaderBg-kontrollen finns redan), inte rgba(0,0,0,0.06) |
| `overlay` | Bilden | fotot | "världen före produkterna" — lifestyle | BEHÅLLS (Calles enda tumme upp). Får högre default-höjd |
| `full-page` | Uppslaget | sidan | "kapitlet förtjänar en egen sida" | BEHÅLLS i kort-läget; förblir synligt blockerad i tabell tills pagineringen kan bryta sida per kapitel (eget kort, inte del av detta) |

**Regressionsdomen för de två redefinitionerna:** tabellens editorial/banner är mindre än ett dygn
gamla och har noll användare — redefinition är billigare nu än någonsin igen. Kort-lägets grenar
RÖRS INTE i detta steg.

### Bindande byggregler (Handarbetsgrinden + §2.2)

1. **En karaktär = ETT dominant element.** `rule`/`numbered`/`editorial` är bildlösa per
   definition. "Visa bild"-växeln BLOCKERAS där synligt med skäl (samma prejudikat som `full-page`
   i tabell-läget, byggt 2026-09-02) — en bild som smyger in är exakt "alla bär allt"-felet som
   gjorde dagens fyra likadana, och en växel som ignoreras tyst är kryssrutan som ljög.
2. **Beskrivningen är innehåll, inte komposition** — den respekteras i ALLA karaktärer när växeln
   är på, men varje karaktär bestämmer var och hur (epigraf i editorial, dämpad rad i rule,
   ur färgen i banner).
3. **Samma nyckel i båda renderarna.** `rule` och `numbered` byggs i BÅDE CategoryHeader (kort)
   och PreviewTable (tabell) i samma commit — annars återskapas dagens parity-hål åt andra hållet.
4. **Mall-defaults omfördelas** så högst TRE mallar delar karaktär (i dag: sex på inline).
   Fasta punkter: Nordic Grid → `rule` (DNA-kortets ursprungsönskan), Swiss Index → `numbered`
   (den heter Index), Editorial-familjen → `editorial`. Resten mäts mot mallens arketyp vid bygget.
5. **Tumnaglar + föräldralösvakt + paritetsregister** uppdateras i samma commit som varje ny nyckel
   (mekaniken från 2026-09-02 gör det billigt).
6. **E2E mäter KOMPOSITION, inte höjd:** bilden FRÅNVARANDE i rule, siffran NÄRVARANDE i numbered,
   epigrafen under den översizade typen i editorial. Dagens höjdtest fångade aldrig det här felet.

### Vad som medvetet INTE görs

- **Diagonalen** (Shoe Guru) och **sidbred färgyta** ("change of stock") — bra idéer, fel lager:
  den ena är dekoration som lätt blir jippo utan referensbild att döma mot, den andra är sid-scope
  och hör till `chapter-scoped-layout`. Parkerade, inte dödade.
- **"Ingen avdelare"** (Sandro Desii) — redan möjligt (gruppering av), behöver ingen karaktär.
- **Fler än sju värden.** Sex karaktärer + inline räcker; en väljare med tio rutor är samma brus
  som förstavyns tolv knappar.
