# NÄSTA UPP — efter bye 2026-09-05

Läs den här filen FÖRST. Radera den när punkterna är utförda.

## 1. DISKRIMINATORN på pagineringsbuggen (fråga Calle, bygg inget före svaret)

Kortet `pagination-stall-hides-products` är fixat och live — men **Calles tillstånd är inte
reproducerat**. En färsk goatlane-import ger rätt katalog (9 sidor, fem kapitel, olika sidnummer),
och racet gick inte att framkalla ens vid 20× strypt CPU mot prod.

**Fråga honom:** öppna den trasiga katalogen igen och läs sidräknaren överst i mitten.
* **"Page 1 of …"** (med punkter) → det var kapitel-låsningen. Fixen är hans fix, kortet stängs.
* **En siffra** ("Page 1 of 4") → det var barnantals-mismatchen (`children.length !== rows.length`
  i `measureItems`). Också åtgärdad, men orsaken är en annan och värd att gräva i: VAD renderade
  ett annat antal barn än rader?

Be honom också ladda om den trasiga katalogen — var det timing-racet paginerar den rätt nu.

## 2. RADERA TESTKONTOT

`carl.palmquist+plogtest0904@gmail.com` (team `43a81c1e-26fe-4a28-b219-6eeb0e582184`) skapades
2026-09-04 för att prod-verifiera demo→spara→konto-kedjan. Det ligger kvar i prod-databasen.
Radering är oåterkallelig → kräver Calles ok innan den körs.

## 3. SPRÅKBYTET MITT I FLÖDET (den sista kompis-blockeraren)

Mätt 2026-09-04: landningssidan är engelsk med en **svensk** Kaisa-panel bredvid; `/demo` är
engelsk; ett klick senare är `/demo/onboarding` **helt svensk**. En icke-svensk besökare går över
en klippkant mitt i sitt första försök.
`LandingPage.jsx` importerar inget `useT` alls (hårdkodad engelska), medan `KaisaHero.jsx` bär ett
eget tvåspråkigt `COPY`-objekt och läser `useLang()`. Kort: `wow-landing-language-split` (P1).
**Det är det enda kvarvarande som gör att kompis-testet bör hållas till svensktalande.**

## 4. Mindre kort ur dagens mätningar

* `guest-quota-modal-says-upload` (P2) — slut gästkvot säger "Registrera dig för att ladda upp
  bilder" efter att användaren klistrat in en BUTIKSADRESS.
* `landing-primary-cta-never-filled` (P2) — `.pl-cta-acid` (0,1,0) slås av reseten
  `.pl-root button:not([class*="pl-btn"])` (0,2,1). Mät sprängradien före fixen.
* `season-page-harvest` (P2) — kampanjsidan, mätt 7/13, exakt fix inskriven i kortet.
* `logo-embed-rescale-if-measured` (P3) — bygg grenen först när en riktig butik faktiskt faller
  på `too-big`. Noll hittills.

## 5. HÅKAN OCH CATHY — väntat sedan 10 juli

Det enda på listan som kan leda till betalning. Allt ovanför är hantverk.
