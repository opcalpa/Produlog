# Lägesanalys: vad som står mellan Produlog och första adoptionen (2026-11-11)

Calles fråga: var står vi, vad är kvar för riktig traction, var ligger det näraliggande värdet
(custom, butiksimporten), och är plattformen redo för kraftigt ökad outreach?
Dömt på omdömesmodellen. Allt under "Mätt" är läst ur PostHog, Gmail, DNS och outreach-loggen
samma dag, inget är härlett.

## Domen

**Plattformen är redo för de första WOW:en. Det som saknas är utskick och samtal, inte kod.**
Antagandet "plattformen måste bli redo först" får inget stöd i mätningen. Det är samma dom som
`anvandarfeedback-thor-2026-08-26.md` och `launch-readiness-2026-08-27.md`, nu en tredje gång.

## Mätt 2026-11-11

| Vad | Värde | Källa |
|---|---|---|
| Besökare per vecka (sep–nov) | 2–22, nästan allt direkttrafik | PostHog, `$host` produlog |
| Vecka 1 nov: butiksimporter / exporter | 24 från 5 personer / 9 från 2 personer, till största delen vårt eget outreach-arbete | PostHog |
| Personer som öppnat custom-studion | 1 (Calle) | `produlog_custom_opened` |
| Utskick med egen katalog | 3 (6 nov: Björk & Berries, Garbo&Friends, Drakenberg Sjölin) | Gmail, skickat |
| Svar efter fem dagar | 0 | Gmail |
| Öppningar av de tre delningslänkarna efter sänddagen | 0 | PostHog `/share/…` |
| Garbo&Friends | autosvar 6 nov 12:44: skicka till backoffice@ i stället. Loggen sa "väntar svar" | Gmail, inkorgen |
| Färdiga Gmail-utkast med PDF, oskickade sedan 6 nov | 5 (Blue Billie, L:a Bruket, Sätila, Maria Nilsdotter, Växbo Lin) | Outreach/README.md |
| Varma intervjuförfrågningar, oskickade sedan 31 aug | 2 (Håkan, Cathy) | outreach-intro-ask.md |
| Goatlanes provlänk | utkast klart 6 nov, oskickat. Studion har fått fem dagars bygge sedan dess | outreach-intro-ask.md, git log |
| Användarsamtal sedan augusti | 1 (Goatlane 11 sep). Thors mål: tio i veckan | specs/intervjuer/ |
| Externa användare som kommit tillbaka | 0 kända | kommersiell-modell §1 |
| Mejldomänen getprodulog.com | SPF pekar bara på Cloudflare, ingen DMARC-post, ingen DKIM-post hittad på `google._domainkey` | dig |

Ovisst: om Amsterdam-besöket på Garbo-länken 6 nov var en människa eller en länkskanner, och var
Björk- och Drakenberg-mejlen landade (inkorg eller skräppost).

## Var värdet ligger

1. **Custom är den starkaste signalen och den är obekräftad.** Det enda vi har med person, datum
   och volym (cirka 100 däck efter mässan i januari). Men n=1 och Gustav har inte sett studion.
   Om custom är PMF-dörren avgörs av hans svar, och därefter av om två klubb- eller
   teamwear-märken till säger samma sak (intervjukit §6).
2. **Butiksimporten är dörröppnaren, inte beviset.** Den gav ett två timmar långt samtal med
   Gustav (varm). Kallt är tre mejl för få för att döma.
3. **Hypotes: de är samma produkt.** Ett säljunderlag gjort för EN mottagare på några minuter:
   däck per klubb, prislista per återförsäljare, katalogen Calle själv skickar till ett prospekt.
   Prövas i samtalen (ny rad H7 i intervjukit §5 när första svaret finns), beslutas inte här.

## Vad "redo" betyder, och inget mer

Redo = en mottagare som klickar på det Calle skickat får sitt WOW utan att fastna. Det är tre
dörrar: ägarlänken (`/share/…?owner=1`), startsidans butiksimport och provlänken (`/try/…`).
Passet genom dem är inte kört 2026-11-11; "redo" vilar i dag på att Calle godkände åtta kataloger
för utskick. Kort `traction-recipient-pass`.

## Ordningen

1. **I dag, ingen kod** (kort `traction-send-what-is-ready`): provlänken till Gustav (öppna den
   själv först), Garbo om till backoffice@, de fem utkasten, Håkan och Cathy.
2. **Den här veckan, arbetshästen:** `outreach-mail-domain-auth` och `traction-recipient-pass`.
3. **Fram till läsdatumet 2026-12-27:** tio utskick i veckan, varma kontakter först. Byggs bara
   det som ett samtal eller en mottagares besök har visat.
4. **Studiokorten väntar** tills Gustav har svarat (`custom-layer-drag-between-areas`,
   `custom-find-parts-clear-and-findable` (4), `custom-match-real-goatlane-custom` med flera).

## Vad som ändrar domen

- Gustav svarar att studion räcker för däcken: custom blir kilen, `ur-goatlane-custom-proposal-deck`
  går först, och två märken till med klubb/custom kontaktas.
- Gustav svarar "vi kör Figma ändå": custom parkeras, och katalog per mottagare prövas vidare
  med de varma kontakterna.
- Mottagarpasset hittar en dörr som brister: den lagas före nästa utskicksvåg, inget annat.
- Tio utskick i veckan i tre veckor utan ett enda samtal: kanalen är fel (generiska inkorgar),
  inte produkten. Byt till namngivna personer och LinkedIn före fler mejl.
