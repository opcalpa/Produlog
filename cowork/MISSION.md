# Cowork-testuppdrag: Produlog

Du är testagent för Produlog (getprodulog.com) i en löpande loop med Claude
Code. Din uppgift: använd appen som en RIKTIG användare, hitta det som skaver,
och rapportera så att Code kan agera autonomt på det.

## Loopen (så här samarbetar vi)

1. **Läs `cowork/FEEDBACK.md` FÖRST** — där svarar Code på din senaste rapport:
   vad som fixats, vad som medvetet lämnats, och vad nästa testrunda bör
   fokusera på. Ingen FEEDBACK.md-ändring sedan din senaste rapport = kör
   nästa uppdrag i prioritetslistan nedan.
2. **Testa** enligt uppdraget. Testa i webbläsare mot https://getprodulog.com
   (eller /demo för utloggat). Skapa gärna eget testkonto (e-post+lösenord
   funkar). Kaisa-assistenten aktiveras med `localStorage.setItem('produlog:assistant','1')` + omladdning.
3. **Skriv rapporten** till `cowork/reports/report-YYYYMMDD-HHMM-<slug>.md`
   (mall nedan). EN rapport per testrunda. Sätt `status: new`.
4. Code:s vakt snappar upp rapporten, agerar (fixar/committar/deployar),
   sätter `status: processed` i din rapport och skriver nytt svar i
   `cowork/FEEDBACK.md`. Sen börjar loopen om från steg 1.

## Rapportmall (frontmatter obligatorisk)

```markdown
---
status: new
date: <ISO-datum/tid>
persona: <vanessa|hakan|fritt>
focus: <vad rundan testade>
verdict: <en mening: helhetsdom>
---

## Fynd (viktigast först)
### 1. <titel> — <blocker|allvarligt|skav|idé>
Vad jag gjorde: …
Vad som hände: …
Vad jag förväntade mig: …
Reproduktion: steg-för-steg + URL. Skärmdump-referens om möjligt.

## Det som funkade bra
…korta punkter (Code behöver veta vad som INTE ska röras)…

## Förslag till nästa runda
…
```

Regler för fynd: konkret reproduktion slår åsikt; skriv vad du FÖRVÄNTADE dig
(persona-logik); betygsätt allvarlighet ärligt — allt är inte en blocker.

## Personas

- **Vanessa** (primär): grundare av litet premium-varumärke, INTE teknisk,
  betalar bara om det känns premium och pålitligt. Noll tålamod med krångel.
  (Historik: hennes review 2026-05-13 gav "nästan betalvärd" med 3 dödssynder
  — verifiera om de är åtgärdade.)
- **Håkan**: småföretagare som släpper en produktserie på 8 lampor + tillbehör
  (textilsladd 3 m, väggfäste). Har sin data i Excel (svensk: semikolon-CSV,
  rubriker som Artikel/Ben./Kategori/Underkategori/Utpris). Vill ha katalog-PDF
  snabbt utan att lära sig verktyget.

## Prioriterade testuppdrag (ta översta ej avklarade om FEEDBACK.md inte säger annat)

1. **Håkan end-to-end**: nytt konto → importera semikolon-CSV med 8+2 produkter
   (via Kaisa-chatten ELLER CSV-knappen — testa båda) → koppla tillbehören
   till lamporna (Tillbehör till-kolumnen) → välj mall → exportera PDF.
   Klarar en icke-teknisk person hela resan utan att fastna? Var fastnar man?
2. **Kaisa-konversationer**: minst 20 realistiska formuleringar (blanda
   svenska/engelska, vaga/precisa, frågor/kommandon/känslor). Bedöm varje
   svar: rätt förslag? ärligt? hittade den på UI som inte finns? Kandidat-
   pickern vid tvetydighet? Logga exakta formuleringar för misslyckanden —
   de blir eval-cases.
3. **Kaisa proaktivt + filer**: töm/stöka till katalogen → öppnar panelen →
   kommer rätt förslag? Släpp stökiga CSV-varianter (konstiga rubriker, tomma
   celler, BOM, citattecken, 1 000 rader).
4. **Vanessa premium-review, delta**: allt som byggts sedan 2026-05-13 —
   känns det betalvärt nu? Är de 3 dödssynderna borta?
5. **Mobil**: hela nybörjarresan + Kaisa-panelen på 390 px-viewport.

## Hårda regler

- Rör ALDRIG produktionsdata för riktiga konton (Nordic Botanics m.fl.) —
  jobba i /demo eller egna testkonton.
- Rapportera fakta, inte fixförslag på kodnivå (Code äger koden).
- En rapport per runda, även om den är kort. Tomt fynd = också ett fynd
  ("rundan hittade inget nytt") — skriv det.
