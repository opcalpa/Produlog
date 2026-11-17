---
name: plg
description: Upptäckts-grind för Produlog. Kör INNAN ett feature-kort markeras klart, och när ett nytt kort skrivs, för allt som ger användaren en ny förmåga (dörr, import, export, designspak, Kaisa-kommando). Fyra frågor som måste besvaras i kortet och i koden, annars finns inte förmågan. Trigga på "plg", "upptäckt", "hur ska de veta att X finns", "Try this", "kampanjruta", eller när ett kort med tags growth/onboarding/ingest/kaisa/ui stängs.
---

# PLG-grinden — "en förmåga utan upptäckt finns inte"

Bevis bakom regeln (2026-08-25): butiks-URL-importen låg i motorn ett dygn utan att synas
någonstans; loggan byggdes utan copy; Varumärke-knappen gjorde ett tyst tredje beteende.
Mönstret: vi bygger förmågor och lämnar upptäckten åt slumpen. Grinden gör upptäckt till en
del av definitionen av klart, på samma sätt som eval-gaten gör kvalitet till det.

## De fem frågorna (alla måste ha svar innan `status: done`)

1. **Var upptäcks den?** Vilken yta ser användaren i det ögonblick förmågan är relevant:
   tom tabell, efter första import, efter första export, i Kaisa-tråden, i valkortet, i
   menyn. Minst EN yta som inte kräver att man redan vet att förmågan finns.
2. **Med vilken gest?** EN mening + EN handling ("Klistra in din butiks-adress"). Om den
   inte går att formulera som en gest är förmågan inte klar för Vanessa (se persona).
3. **Vilket tillstånd tänder den?** Ett predikat över store-state, aldrig en timer:
   `rows.length === 0`, `!designTouched`, `images === 0`, `milestones.firstExportAt == null`.
   Predikatet ska kunna läsas av Kaisa (proactive.js) och av UI:t ur SAMMA register.
4. **Hur mäts den?** Vilket event i `src/lib/activation.js` visar att den upptäcktes OCH
   användes. Regeln: ett event-NAMN per familj, varianter i properties
   (`plg_card {capability, action: shown|tried|dismissed, slot}`), aldrig nya råa strängar
   som `'activation_sample_loaded'`.
5. **Vad svarar Kaisa när någon frågar efter den?** (2026-11-17, kort
   `kaisa-knowledge-from-registry`.) Har förmågan en kontroll: en post i platsregistret
   `src/components/layout/tourTargets.js` (synlig etikett sv/en, vad den gör i en mening,
   nyckelord, sida) och `data-tour="<id>"` på kontrollen. Det är Kaisas ENDA lista: AI-routern,
   regelroutern och hjälpens FAQ läser den. Ingen post = Kaisa vet inte att förmågan finns.
   `tests/unit/tourTargets.test.js` och `tests/e2e/kaisa-anchors.spec.js` fäller bygget när
   etiketten eller ankaret saknas.

## Register, inte ad hoc

Svaren skrivs in som EN post i förmågeregistret (`src/lib/capabilities.js`, kort
`plg-feature-discovery`). Registret är den enda källan för "Try this"-rutor, Kaisas
proaktiva tips och kontextuella hjälpare. Bygg aldrig en ny lokal `localStorage`-flagga
+ egen komponent för en enskild hjälpare (ClickToEditNudge, ActivationChecklist och
EmptyTableOnramp är arvet som ska in i registret, inte förebilden).

## Smakregler (bryts de är rutan skadlig, inte hjälpsam)

- Max EN ruta synlig åt gången. Aldrig på canvasen, aldrig under drag/redigering.
- Avfärdad = tyst i 30 dagar. Provad = aldrig igen. Sett ≥ 3 ggr utan handling = tyst.
- Rutan säger vad som HÄNDER, inte vad som försöks ("Din logotyp följde med", inte
  "matchade designen"). Fyra kvitto-lögner hittades 2026-08-25; den femte ska inte byggas.
- Gäst och inloggad ser samma register, men gästens rutor leder mot smakprov → konto,
  aldrig mot en grind hen inte förtjänat.

## Kortmall (klistra in i BACKLOG-kortet under rubriken "Upptäckt")

```
**Upptäckt (plg-grind):**
- Yta: …
- Gest: "…"
- Tänds när: `…`
- Mäts: `plg_card {capability:'…'}` + …
- Kaisa: registerpost `…` i tourTargets.js (eller "ingen kontroll, inget att peka på")
```
