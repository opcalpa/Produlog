# Tunna kapitel: domen i R0-frågan (Fable 2026-11-05, kväll)

Hör till kortet `chapters-thin-pack-rules` i BACKLOG.md. Skriven som egen fil för att kortet låg
ändrat i en annan sessions arbetskopia; för in domen i kortet vid nästa commit och ta bort filen.

## Frågan a1 lämnade

"R0-frågan (andel vs sidor) står kvar. Prodprovet visar att andelsregeln inte räcker: rader per sida
är roten." Alltså: när ska en färsk import få kapitel med bildband, när tunna rubriker, när inga
kapitel alls?

## Mätt i prod 2026-11-05 (delningslänkarna, inloggad som Calle)

| Butik | Produkter | Kapitel (produkter) | Kort per rad | Produktsidor | Fyllnad |
|---|---|---|---|---|---|
| Drakenberg Sjölin | 17 | 3 (6 · 7 · 4) | 4 | **3** | ~50 %: band + 2 rader = en sida, varje kapitel bryter |
| Björk & Berries (ny länk) | 14 | 7 (1–5) | 4 | 4 | ok, alla kapitel ≤ 1 rad → tunna (R1) |
| Björk (gammal länk, före R1) | 14 | 7 | 4 | 7 | 1–2 produkter per sida, det Calle såg |
| Garbo&Friends | 24 | 0 | 4 | 2 | full, inga kapitel i datat |

Drakenberg är fallet R1 inte täcker: inget kapitel ryms på EN rad, så alla får band, och band +
två rader fyller exakt en sida. Tre halvtomma sidor. Det är inte en regel som bryter, det är
aritmetik: bandet (≈ 200 px) + 3-rader-regeln (bilderna krymps tills tre rader ryms) lämnar ingen
plats för nästa kapitels band.

## Domen

**Enheten är rader, inte andel och inte sidor.** Bandet är en kapitel-ÖPPNARE och förtjänar sina
200 px bara när kapitlet är långt nog att behöva en: minst tre rader, alltså minst en hel sida i
katalogens egen layout. Kortare kapitel får den tunna rubriken, oavsett om de ryms på en rad.

- **R1′ (ersätter R1:s tröskel):** `chapterHeaderStyle` ger `inline` när kapitlets rader ≤ 2 vid
  kapitlets egna kort per rad; band när ≥ 3. Samma funktion, bara tröskeln ändras (1 → 2).
- **R0 blir en följd, ingen egen regel:** kapitel seedas alltid när datat har en kategorikolumn
  (etiketterna hjälper ögat även på två sidor). Det enda som faller bort när ALLA kapitel är tunna
  är innehållsförteckningen: `seedTOC` hoppar över TOC-sidan när produktsidorna ≤ 2 (en TOC
  över två sidor är plotter, WOW-grinden). Bara vid seed; en befintlig TOC-sida rörs aldrig
  (skyddsräcke 1).
- **3-rader-regeln räknar tunna rubriker som delrad** (b7bb97d gör det redan för rubriken; verifiera
  att 44 px räknas, inte 200).

## Väntat utfall (bevis innan done)

- Drakenberg 17/3: 3 → **2** produktsidor (örhängen 2 rader + tunn rubrik + halsband rad 1 på sida 1;
  halsband rad 2 + armband på sida 2), ingen sida under ~70 % fylld.
- Björk 14/7: oförändrat 4 (alla redan tunna); TOC-sidan kvar (4 > 2).
- Goatlane 24, kapitel 1–7 produkter: alla ≤ 2 rader → alla tunna → 6 rader + rubriker ≈ 3 sidor,
  inga enproduktssidor.
- Golden-snapshot: en katalog med ett kapitel på ≥ 3 rader paginerar exakt som i dag (bandet kvar).

## Utanför

Delningslänken är en frusen ögonblicksbild; UI-texten "Länken visar din senast publicerade data"
ljuger (varje Publicera skapar en ny länk, `publishCatalog` inserts alltid). Eget kort,
`share-link-is-frozen-snapshot`: antingen uppdatera senaste länken för samma katalog
(`updateShareSettings(id, …, true)` finns redan, bara `published` i sessionen når den) eller byt
texten till sanningen. Hittat 2026-11-05 när Björk-länken i outreachmejlet visade 11 sidor och
PDF:en 8.
