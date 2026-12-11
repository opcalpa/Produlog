# Håller mallarna? Elva mallar, tre riktiga butiker (2026-12-11)

- **Action:** Tre riktiga butiker (Tônn, Sandqvist, Goatlane) importerades och fotades i alla elva mallar, sex sidor var, med butikens utseende. Tônn fotades dessutom med mallens eget utseende.
- **Goal:** Du kan säga ja eller nej mall för mall, bestämma vilka sex som visas först, och välja om nästa steg är att rätta det som är trasigt eller rita nytt.
- **Evidence:** 33 bildark med butikens utseende och 11 med mallens (sett, 11 dec, localhost mot prod). Omdömet om vad som är modernt är min bedömning: ingen ny referenssamling från i år är gjord.
- **Measure:** Du håller med eller inte per mall nedan. Efter rättningarna: samma tre butiker fotas om, och ingen sida är halvtom eller har en bruten titel.
- **Plan B:** Håller du inte med om domen på fler än tre mallar är min måttstock fel. Då skickar du fem kataloger du tycker är ribban, och jag dömer om mot dem.

Bildrapporten: `specs/mallarnas-art-direction-2026-12-11.html`. Bildarken: `specs/bilder/2026-12-11-mallar/`. Fotoskriptet: `tools/template-store-shots.mjs`.
Källor: https://tonnfurniture.com/ · https://www.sandqvist.com/ · https://goatlane.com/

## 1. Domen

Med butikens utseende på (växeln Utseende, förvald efter import sedan 10 dec) ser katalogerna ut som butiken. Det som känns som ett mallverktyg är skelettet, inte skalet: alla elva mallar delar tre av sex sidor, och skillnaden mellan dem är mest antal rutor per rad. Sju fel som syns i varje import gör mer skada än någon enskild mall. Därför: rätta felen först, byt de sex första, och rita EN ny sidtyp som förslag innan något ritas om.

Omdömet om vad som är modernt är min bedömning. Kortet bad om referenser från i år; ingen sådan samling är gjord. Plan B ovan gäller.

## 2. Det som drar ned alla mallar

| Fel | Vad som syns | Hur säkert | Vad det leder till |
|---|---|---|---|
| Tre av sex sidor är likadana i alla elva mallar | Innehållsförteckningen, varumärkessidan och kapitelsidan ser exakt likadana ut vilken mall man än väljer. Fem av elva omslag är också samma uppställning. | sett, alla 33 ark | Mallarna skiljer sig bara i omslag och rutnät. Det är därför de känns som samma mall. |
| Alla omslag heter "… — THE COLLECTION" och "VOLUME ONE" | Samma engelska rad på en svensk butik, på varje omslag. | sett, 33 av 33 | Första raden hon läser är vår, inte hennes. |
| Katalogen börjar med reservdelar | Tônn öppnar med en ensam takskruv på en hel sida. I innehållsförteckningen står "(Uncategorized)". | sett, Tônn och Goatlane | Första produktsidan är den sämsta. Wow:et dör på sida fem. |
| Halva sidan tom i fyra mallar | Mallar med två produkter i bredd visar en rad och lämnar resten av sidan vit. | sett: Editorial Bold, Luxury Noir, Nordic Grid, delvis Monochrome | Ser ut som ett fel, inte som luft. |
| Sandqvists omslag är en sprayflaska, och loggan blir en vit ruta | Omslagsbilden är första produkten (ett textilspray), inte en väska. På mörka omslag syns loggan som en vit kvadrat. | sett, fyra mallar | Märket går inte att känna igen på omslaget. |
| Texten under produkterna är mycket liten och lika stor överallt | Namn och pris har nästan samma storlek och pris står i ljusgrått. | upplevt i bilderna, inte mätt i punkter | Sidan ser ut som en webbutik utskriven på A4. Det är det som känns gammalt. |
| Varumärkestexten börjar mitt i en mening | Tônns text börjar "bygger vi vidare på Portal hyllsystem". | sett, Tônn | Läsaren tappar första meningen. |

## 3. Mall för mall

| Mall | Dom | Plats | Skäl |
|---|---|---|---|
| Swiss Index (`swiss-index`) | Bäst av elva | Bland de sex första | Numrerade kapitel, bilder utan rutor, tätt men lugnt. Håller i alla tre butikerna. Min kandidat till förvald mall. |
| Warm Sand (`warm-sand`) | Håller | Bland de sex första | Enda mallen med rytm: en stor produkt och två små. Bäst för Goatlane. Omslaget är eget. |
| Nordic Minimal (`nordic-minimal`) | Håller som trygg start | Bland de sex första | Lugn, tre i bredd, fungerar överallt. Svagheten är att den inte sticker ut: liten text och mycket tomt när ett kapitel är kort. |
| Aesop Clean (`aesop-clean`) | Håller efter en rättning | Bland de sex första | Täta, bra produktsidor där kapitlen flyter. Omslaget är trasigt: titeln bryts mitt i ord i alla tre butikerna (FURNITUR/E, SANDQVI/ST). |
| Luxury Noir (`luxury-noir`) | Håller efter en rättning | Bland de sex första | Tydligast egen karaktär och enda mörka. Bra för Sandqvist. Två produkter per sida och halva sidan tom. |
| Japanese Margin (`japanese-margin`) | Håller för stora sortiment | Bland de sex första | Tätast, fyra i bredd, lugn. Texten under bilderna är för liten för att läsa i utskrift (uppskattat ur bilden, inte mätt). |
| Editorial Bold (`editorial-red`) | Starkt omslag, svaga sidor | Inte bland de sex första | Bästa omslaget (bild över mörkt band). Produktsidorna faller: två produkter och halva sidan tom. Ut ur de sex tills sidan fylls. |
| Tokyo Precision (`tokyo-precision`) | En lista, inte en katalog | En lista, sist | Fungerar som orderlista. Nästan samma som Rayon Pro. Behåll EN lista, döpt efter vad den är, sist i raden. |
| Rayon Pro (`rayon-pro`) | Dubblett | Inte bland de sex första | Samma lista som Tokyo Precision med annan rubrikrad. Slås ihop med den. |
| Nordic Grid (`nordic-grid`) | Dubblett med ett fel | Inte bland de sex första | Nordic Minimal med två i bredd, och halva sidan tom. Tillför inget eget. |
| Monochrome Lookbook (`monochrome-lookbook`) | Halvt löfte | Inte bland de sex första | Svartvitt omslag, men produkterna är i färg (en grön bok mitt i). Samma omslag som Editorial Bold. |

Förslag till de sex första: Swiss Index, Warm Sand, Nordic Minimal, Aesop Clean, Luxury Noir, Japanese Margin. I dag (filordningen): Nordic Minimal, Tokyo Precision, Editorial Bold, Luxury Noir, Warm Sand, Aesop Clean.

## 4. Fynd på vägen: mallgalleriet valde bort produktbilderna (rättat lokalt)

Direkt efter en import är inget kolumnval sparat (`catalogSelectedColumns` är `null`, appen väljer). Galleriet "Ny katalog" (`TemplatesGallery.jsx`, `?new=1`) skickade det råa värdet till `resolveTemplateCardFields`, som läste det som ett tomt val och svarade namn och pris. Bildkolumnen föll bort.

- Mätt i appen med Sandqvist, knappen "Use this": redigeraren visade fortfarande 34 bilder, men den rena visningen (den delningslänken och PDF:en ritar) visade 14. Med rättningen: 34 och 34.
- Rättat i `src/lib/templateCardFields.js` med test i `tests/unit/templateCardFields.test.js`. Mallväljaren i redigeraren och på mobilen var aldrig drabbade (de skickar det uträknade valet).
- Kvar som påstående att motbevisa: redigeraren och den rena visningen ritar olika av samma kolumnval. Det är en egen felklass (kontrollen som ljuger) och bör mätas för sig.
  - **Motbevisförsök 2026-12-11 kväll (Opus, i koden, inte ommätt i appen):** båda vägarna får samma `headers`, `rows`, `selectedColumns` (samma `catalogSelectedColumns` ur useUiPrefsStore), `imageLookup` och `skuColumnIndex` (CatalogPage.jsx:1715–1728 mot 1934–1977). `bareMode` ändrar bara redigerbarhet och anpassning per sida (DocumentPreview.jsx:482), ingen bildväg. Troligast är mätfel: `?bare=1` är en ny sidladdning som läser det sparade valet, medan redigeraren hade kvar sitt val i minnet, eller att bilder utanför skärmen inte hade laddats än. Med rättningen visade båda 34. **Inget kort.** Ommäts med Presentera (inte `?bare=1`) om en mottagare någon gång ser färre bilder än ägaren.

## 5. Den utan butik

Inte mätt i appen. Två saker är kända: mallens eget utseende är sammanhållet men är mallens, inte hennes (arken `mallen-1` till `mallen-4`), och färger ur en uppladdad logga finns bara i custom-studion (`src/lib/customizer/kitColours.js`), inte i varumärket (kodsökning, inte provat). Nästa steg är att gå vägen som en ny användare (logga in, ladda upp logga, välj färg och typsnitt), räkna stegen och rita ett förslag: logga in, tre färger föreslås ur loggan, fyra typsnittspar att välja mellan, samma växel Utseende.

## 6. Förslag till ordning (inget byggs före Calles ja)

| Action | Goal | Evidence | Measure |
|---|---|---|---|
| Rätta fyra fel: omslagstiteln, kapitelordningen, den tomma halvan, Aesops brutna titel | Varje import ser hel ut från sida ett, i vilken mall som helst | sett i 33 ark | samma tre butiker fotas om: ingen halvtom sida, ingen bruten titel, ingen skruv först |
| Byt de sex första och slå ihop de två listorna | Den som bläddrar ser sex olika mallar, inte tre varianter av samma | sett: fem lika omslag, två lika listor | Calle ser skillnad mellan alla sex utan att läsa namnen |
| Rita EN ny sidtyp som förslag: en hjälteprodukt per kapitel, stor bild och tydlig storleksskillnad i texten | En mall får en sida de andra inte har, och vi ser om det är det som saknas | min bedömning | Calle säger ja eller nej på ritningen (Produlog – förslag) |
| Gå vägen utan butik och rita ett förslag | Den utan butik får sitt eget utseende på under en minut | antagande, inte mätt | stegen räknade före och efter |

Plan B: ger rättningarna och bytet inte en synlig skillnad för Calle och hans syster, ligger felet i sidtyperna, och då är ritningen (rad tre) nästa steg i stället för fler rättningar.
