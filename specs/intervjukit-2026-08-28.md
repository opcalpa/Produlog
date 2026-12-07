# Intervjukit — tio samtal som avgör om Vanessa finns (2026-08-28)

Ur briefen `anvandarfeedback-thor-2026-08-26.md`. Inget här är kod. Allt här ersätter kod
tills tio samtal är loggade. Skrivet på Opus; det strategiska underlaget
(`launch-readiness-2026-08-27.md`) gjordes på Fable dagen innan.

---

## 0. Utgångsläget, mätt 2026-08-28

| | |
|---|---|
| Externa konton i prod | **12** (11 med produkter, 2 med delningslänk) |
| Kom tillbaka minst en gång | **3** — efter en vecka: **2** |
| Varma leads i outreach-loggen | 2 (Håkan, Cathy Nordström) — **ingen av dem har fått svar** |
| Kalla brands kontaktade | 9 (våg 1, 2026-06-23) — 1 autosvar, inget riktigt |
| Kalla brands med färdiga utkast, ej skickade | 9 (våg 2) |
| Nordiska brands spanade jul–aug, ej kontaktade | 12 (fyra spaningsrundor à 3) |
| Inkomna kontaktmeddelanden | 2 (2026-05-21: Paris-ateljé, Frama-inköpare) — **samma dag som ett testmejl; verifiera att de är äkta innan de räknas** |

Håkans svarsutkast (`~/PA/Documents/Projekt/Produlog/hakan-svar-2026-07-10.txt`) står som
"ej skickat" i loggen sedan 10 juli. Det är det första samtalet, och det kostar ett mejl.

---

## 1. De fem frågorna som avgör om Vanessa finns

Vanessa = icke-teknisk grundare av ett litet premium-varumärke på Shopify, som vill "sälja sälja
sälja" i alla kanaler utan att kunna InDesign. Hon är en hypotes. Dessa fem svar avgör.

| # | Fråga (det vi vill veta) | Hur den ställs i samtalet | Var svaret loggas |
|---|---|---|---|
| 1 | **Alternativet.** Vad gör de i dag i stället för Produlog? | "Hur gjorde ni er senaste katalog eller prislista — vem, i vilket verktyg, hur lång tid?" | `alternativ` |
| 2 | **Smärtan vid säsongsskiftet.** Finns det ett ögonblick som gör ont? | "Berätta om senaste gången en återförsäljare, agent eller mässa bad om en prislista. Vad hände?" | `smartogonblick` |
| 3 | **Mottagaren.** Vem tar emot katalogen, och vad händer om den inte finns? | "Vem läser den? Vad hade hänt om ni inte haft en?" | `mottagare` |
| 4 | **Köparen.** Vem betalar och vem beslutar? | "Om ni skulle betala för ett sånt här verktyg — vem säger ja, och vem drar kortet?" | `kopare` |
| 5 | **Bytesbenägenhet.** Hur ont gör det om det försvinner? | "Om det verktyg ni använder i dag försvann i morgon — vad gör ni? Vad hade ni betalat för att slippa?" | `bytesbenagenhet` + `betalvilja` |

**Var svaren loggas:** en fil per samtal i `specs/intervjuer/` (mall i §4) och en levande
hypotestabell i §5 i den här filen, som uppdateras efter VARJE samtal — inte i efterhand.

**Vanessa finns om** minst 6 av 10 svarar: (1) Canva/PowerPoint/Excel eller byrå, (2) ett
konkret ögonblick med datum, (3) en namngiven mottagare, (4) "jag", (5) "jag hade betalat".
**Vanessa finns inte om** svaret på (2) är "vi har aldrig behövt en" eller (5) är "vi hade
gjort en i Canva igen". Då är Produlog ett vitamin och kunden är någon annan.

---

## 2. Manus — 20 minuter

Regler: **ställ frågor, pitcha inte.** Visa inte appen förrän minut 15, och bara om de ber.
Skriv INTE under samtalet — spela in (be om lov) eller logga direkt efteråt. Aldrig ledande
("skulle det vara skönt om…"). Fråga "berätta om senaste gången" i stället för "brukar ni".

**0–2 min — ram.** "Tack. Jag bygger ett verktyg för produktkataloger och jag har insett att jag
gissat vem det är till. Jag vill bara förstå hur ni jobbar. Inget säljsamtal. Får jag spela in?"

**2–7 min — deras värld (fråga 1 + 2).**
- "Hur ser er produktflora ut just nu — hur många produkter, hur ofta ändras den?"
- "Senaste katalogen eller prislistan ni gjorde: när, vem gjorde den, i vad, hur lång tid?"
- "Vad utlöste att ni gjorde den?" *(lyssna efter: mässa, säsong, återförsäljare, agent, ny kollektion)*
- Följdfråga om de nämner ett verktyg: "Vad var jobbigast i det?"

**7–12 min — mottagaren och pengarna (fråga 3 + 4).**
- "Vem fick den? Vad gjorde de med den?"
- "Har ni någon gång tappat en order eller en återförsäljare för att ni inte hade en färdig?"
- "Senast en återförsäljare eller partner beställde från katalogen: hur kom ordern in, och var i
  kedjan blev det pilligt?" *(tillagd 2026-11-06 för `share-partner-requests`; lyssna efter: mejl,
  Excel, telefon, säljare emellan, omskrivning till fabrikens format)*
- "Vem hos er hade bestämt om ni skulle köpa ett verktyg för det här? Vem betalar?"
- "Vad betalar ni i dag för det ni använder?" *(Canva Pro, byråtimmar, InDesign-licens, egen tid)*

**12–15 min — smärttestet (fråga 5).**
- "Om [det de använder] försvann i morgon — vad gör ni?"
- "Om någon gav er en färdig katalog ur er Shopify på en minut, varje gång sortimentet ändras —
  vad hade det varit värt? Säg en siffra, fel siffra är okej."
- Tystnad. Låt dem fylla den.

**15–18 min — bara om de ber: visa.** Klistra in DERAS butiks-URL i /demo. Säg ingenting på 30
sekunder. Logga första reaktionen ordagrant. Fråga: "Vad hade ni gjort med den här nu?"

**18–20 min — avslut.**
- "Vem mer borde jag prata med?" *(varje samtal ska ge nästa)*
- "Får jag höra av mig om två veckor och visa vad jag ändrat?"
- Tacka. Inget "vill ni betala". Betalfrågan är redan ställd i minut 13.

---

## 3. Var de tio finns — rankat efter hur nära ett samtal de är

| Rang | Källa | Antal | Varför först | Hur |
|---|---|---|---|---|
| 1 | **Håkan Persson** (varm, juli) | 1 | Enda leaden med en verklig fråga. Svaret ligger färdigt. | Skicka `hakan-svar-2026-07-10.txt`, omskrivet: "jag vill förstå hur ni jobbar" i stället för "testa funktionen". |
| 2 | **De 2 externa konton som kom tillbaka efter en vecka** | 2 | De enda som återkommit av egen vilja. | SQL i §6 listar dem. Mejl: "du är en av två som kommit tillbaka — får jag fråga varför?" |
| 3 | **Cathy Nordström** (varm sedan juni) | 1 | Sa för fyra år sedan att hon skulle betala. | Uppföljning på LinkedIn-tråden från 2026-06-17. |
| 4 | **De 9 externa som importerade men inte kom tillbaka** | 9 | De sa nej med fötterna. Det svaret är värt mest. | "Du testade i juli och kom inte tillbaka — vad saknades?" Ett svar av nio räcker. |
| 5 | **Våg 2 — 9 brands med färdiga utkast** | 9 | Researchade, grundarledda, wholesale-aktiva (Fine Little Day, Garbo&Friends, Brita Sweden, Maria Nilsdotter, Drakenberg Sjölin, Björk & Berries, Blue Billie, Växbo Lin, Klinta). | Utkasten i `outreach-drafts-2026-06-23.md` skrivs om från pitch till intervjuförfrågan (20 min, inget sälj). |
| 6 | **Spanade nordiska brands jul–aug** | 12 | Saana ja Olli (FI), Kartotek (DK), Røros Tweed (NO) m.fl. i `outreach-spaning-2026-0[7-8]-*.md`. | Samma omskrivna förfrågan. |
| 7 | **Våg 1 — 9 kontaktade i juni utan svar** | 9 | Ett andra försök med annan fråga kostar lite. | "Jag pitchade i juni, det var fel. Får jag i stället fråga hur ni gör?" |
| 8 | Kontaktmeddelandena 2026-05-21 | 2 | **Bara om de visar sig äkta** — de kom samma dag som ett testmejl. | Svara. Studsar det är de test. |

**Inte** de 16 butikerna från import-mätningen (allbirds, gymshark, nudiejeans…): de är stora,
har designers och är inte ICP:n — samma fälla som `persona_vanessa` redan dokumenterar.

Tio samtal från rang 1–5 är realistiskt inom två veckor. Rang 6–8 är reserven.

---

## 4. Loggmall — en fil per samtal

Skapa `specs/intervjuer/YYYY-MM-DD-<brand>.md` direkt efter samtalet:

```markdown
# <Brand> — YYYY-MM-DD
person: <roll, inte namn om de inte vill>
segment: <B2C-brand / wholesale / både> · kanal: <Shopify / Woo / annat> · antal produkter: <n>
kalla: <rang i §3>

## De fem svaren (ordagrant där det går)
alternativ:
smartogonblick:
mottagare:
kopare:
bytesbenagenhet:
betalvilja: <siffra eller "ingen">

## Vad de sa när de såg sin butik i /demo (om visat)
forsta_reaktion:
vad_de_ville_gora:

## Vad som brast
<buggar, förvirring, saknade fält — går till BACKLOG som user-research-kort, aldrig direkt till kod>

## Nästa
intro_till:
uppfoljning: <datum>

## Domen (fyll i SIST, en rad)
vanessa: <ja / nej / annan person: vem>
vitamin_eller_smartstillande: <v / s> — skäl:
```

---

## 5. Hypotestabellen — uppdateras efter varje samtal

| Hypotes | För | Emot | n | Status |
|---|---|---|---|---|
| H1 Kunden är en grundare av ett litet premium-brand på Shopify | 1 | 0 | 1 | hypotes |
| H2 Smärtan är säsongsskiftet/mässan/återförsäljaren som ber om prislista | 1 | 0 | 1 | hypotes (Goatlane: MÄSSAN i januari, men smärtan är 100 custom-däck, inte prislistan; editionerna "tar ingen tid") |
| H3 Alternativet i dag är Canva/PowerPoint/byrå, inte "ingenting" | 1 | 0 | 1 | hypotes (Goatlane: Figma/Illustrator-mall, egen designer Fabian) |
| H4 Grundaren är köpare, användare och beslutare i en person | 0 | 1 | 1 | hypotes (Goatlane: Gustav köper, Ellen använder) |
| H5 Butiks-URL → katalog är det som får dem att säga "oj" | 1 | 0 | 1 | hypotes ("Ser bra ut", sedan direkt "var är vår värld?") |
| H6 PDF:en är leverabeln; delningslänken är trevlig | 1 | 0 | 1 | hypotes (linesheet-PDF + Excel till fabrik) |
| H8 Orderarket (storlekskurva per rad, ett ark per köpare) kostar tid eller fel när det hålls för hand | 0 | 0 | 0 | hypotes (2026-12-06: Goatlanes ark är mätt, men ingen har fått frågan om det gör ont) |
| H9 Återförsäljare ber om produktdata i sin egen mall, och den fylls i för hand per återförsäljare | 0 | 0 | 0 | hypotes (2026-12-06: antagande, omätt) |
| H10 En köpare som kan lägga en orderförfrågan direkt i katalogen eller däcket sparar säljaren ett steg hon känner av | 0 | 0 | 0 | hypotes (2026-12-06: antagande) |

H7 är reserverad i `lagesanalys-traction-2026-11-11.md` (custom och butiksimport är samma produkt). H8 till H10
och deras frågor: `specs/tabell-och-order-2026-12-06.md` §5.

Samtal 1: Goatlane 2026-09-11 (`specs/intervjuer/2026-09-11-goatlane.md`, brief i
`specs/anvandarfeedback-gustav-goatlane-2026-09-11.md`).
Samtal 2: Goatlane 2026-11-13 (`specs/intervjuer/2026-11-13-goatlane.md`, samma bolag, n oförändrat).
H4 stärkt emot (Gustav köper, säljarna och Fabian använder); H2 stärkt (mässan i Orlando är ytan,
med hans egna ord). Mätt: han såg säljsidan på telefonen (share_events), inte studion; feedbacken gällde
säljsidan och idén. PostHog syns bara efter Godkänn, så "0 i PostHog" betyder inte "inte öppnat".

Regel: en hypotes byter status till **bekräftad** vid 6/10 för, **fälld** vid 6/10 emot. Allt
däremellan är fortfarande en hypotes, i varje pitch och varje deck.

---

## 6. Vitamin eller smärtstillande — etikett per värdestund, mätt

Thors test: hur ont gör det om appen försvinner i morgon? Svaren nedan är ärliga mot det vi
har MÄTT, inte mot det vi hoppas.

| Värdestund | Etikett i dag | Skäl (mätt) | Vad som skulle ändra etiketten |
|---|---|---|---|
| **Butiks-URL → katalog** | 🟡 **Vitamin med smärtstillande-potential** | 2 gästimporter på 90 dagar, ingen återkom. Alternativet är "ingen katalog alls", och det gör inte ont förrän någon BER om en. Wow-effekten är verklig (Thor: "stack ut visuellt") men wow är inte behov. | Om H2 bekräftas: att katalogen finns färdig när återförsäljaren frågar. Då är detta smärtstillande. |
| **CSV/Excel → katalog** | 🔴 **Vitamin** | 3 importer på 90 dagar. Alternativet (Canva, PowerPoint, byrå) äger de redan och kan. Vi sparar tid, vi tar inte bort ett hinder. | Bara om de gör katalogen OFTA (varje kollektion, flera marknader). Fråga 2 avgör. |
| **PDF-export** | 🟡 **Närmast smärtstillande — ett bevis (Goatlane)** | 2 `first_export` på 90 dagar, troligen Calles egna. Men: PDF:en är den enda som lämnar appen och landar hos en MOTTAGARE. Om mottagaren väntar på den är det här det gör ont. | Ett samtal där någon säger "återförsäljaren väntade på PDF:en". Ett räcker för att flytta den. **2026-09-11, Goatlane:** PDF:en ÄR leverabeln (linesheet + order-ark till fabrik), i fyra editioner. Editionerna glider isär (fel valuta på SEK-omslaget), men Gustav 16:48: "tar ingen tid", "ÅF är förstående". Editioner = vitamin. Det som gör ont hos honom är en ANNAN PDF: custom-däcket per klubb, se raden nedan. |
| **Custom-däck per klubb (logga + klubbfärg → PDF)** | 🟢 **Smärtstillande, n=1** | Goatlane 2026-09-11: custom ≈ 75 % av USA-ordrarna, ~100 däck "på kort varsel" efter mässan i januari, säljare i 10 delstater på väg in, en designer med Figma-mall, flaskhalsen är "få in logorna och leka runt med färgsättningar". Datum, person, volym och ett alternativ som inte räcker. | Byggs inte förrän mallen är sedd och ett däcks tid mätt (`ur-goatlane-custom-proposal-deck`). Etiketten gäller Goatlane; om två golf-/klubbmärken till säger samma sak är det ett segment. |
| **Delningslänk** | 🔴 **Vitamin** | 4 länkar totalt, 2 externa ägare. Alternativet — PDF i ett mejl — fungerar och alla har det. Trevligt, mobilvänligt, inte nödvändigt. | Om mottagarna börjar be om länken i stället för filen. Det ser vi i `shared_catalogs`-visningarna, inte i samtal. |

**Det ärliga svaret:** ingen värdestund är smärtstillande i dag, för ingen av dem är kopplad till
ett ögonblick där någon får ont. Det ögonblicket — om det finns — är inte en funktion utan ett
DATUM i kundens kalender (mässan, säsongssläppet, dagen återförsäljaren mejlar). Samtalen ska
hitta det datumet. Hittar de det, byggs produkten om runt det. Hittar de det inte är Produlog ett
vitamin, och då är kunden inte Vanessa utan någon som köper vitaminer: en byrå, en
produktkoordinator på ett bolag med 400 SKU:er, en marknadsavdelning. Det är Thors kilfråga, och
den ska förbli obesvarad tills tabellen i §5 har tio rader.

---

## 7. SQL för rang 2 och 4 (kör i Supabase, projekt `ouobcxtqrpwilwoscqsq`)

```sql
-- Externa konton, sorterade på om de kom tillbaka. E-post visas bara här, aldrig i loggen.
select u.email, u.created_at::date as signed_up, u.last_sign_in_at::date as last_seen,
  (u.last_sign_in_at::date - u.created_at::date) as days_between,
  (select count(*) from public.user_data d where d.user_id = u.id) as data_rows,
  (select count(*) from public.shared_catalogs s where s.owner_id = u.id) as shares
from auth.users u
where u.email not like '%@getprodulog.com'
order by days_between desc, last_seen desc;
```

Rang 2 = raderna med `days_between > 7`. Rang 4 = resten med `data_rows > 0`.
