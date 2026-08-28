# Mall ↔ verktyg-paritet — mätning 2026-08-28

**Uppdrag:** för varje nyckel en mall skriver, säg om en synlig UI-kontroll skriver samma sak,
och var. Tre högar: metadata / har kontroll / äkta hål. **Inga förslag** — den här filen dömer
inte om ett hål är en bugg eller en saknad bekvämlighet, och föreslår ingen ny kontroll.

Mätt av Opus, i koden, 2026-08-28. Källor: `src/data/catalogTemplates.js` (11 mallar),
`mapTemplateToDocumentStyles()` i samma fil, och varje panel/inspektorkropp som anropar
`setDocumentStyle` / `onDocumentStyleChange` / `setPageColors`.

## 0. Rättning av utgångssiffran

Förra sessionen skrev "74 distinkta nycklar, ~28 med kontroll, 46 utan". Alla tre talen var fel.

- **63**, inte 74, distinkta nycklar finns i mallfilen (74 kom av att `mapTemplateToDocumentStyles`
  nämner nycklar ingen mall sätter: `cellBg`, `lifestyle*`).
- Grep:en missade varje kontroll som skriver en **beräknad** nyckel
  (`setDocumentStyle({ [prefix + suffix]: v })`). Så här hittades `categoryHeaderStyle`,
  `groupHeaderBg`, `groupHeaderColor` och hela rolltypografin — nio nycklar som grep:en
  räknade som hål och som har kontroller.
- Grep:en jämförde också **mallens** nyckelnamn mot UI:ts, men sju nycklar **byter namn** på
  vägen (§4). En jämförelse på mallens namn kan aldrig bli rätt.

## 1. HÖG 1 — METADATA (ingen kontroll ska finnas)

| Nyckel | Vad den är |
|---|---|
| `id` | mallens identitet |
| `name`, `description` | galleritext |
| `coverLine` | exempeltext på galleri-kortet |
| `personality` | DNA-chips i galleriet |
| `previewImage` | Pexels-URL till galleri-miniatyren |
| `styles` | behållaren |
| `templateId` | *produceras* av `mapTemplateToDocumentStyles`, författas aldrig |
| `paletteStrategy` | beskriver HUR en palett landar på mallen. Visas skrivskyddat i Palette Library (`PaletteLibrary.jsx:17`), konsumeras av `paletteMapping.js:106`. Ingen kontroll ska finnas — men den ÄR synlig för användaren, vilket ingen annan metadata är. |

**8 nycklar.**

## 2. HÖG 2 — HAR KONTROLL

Kolumn 3 är den nyckel som faktiskt hamnar i `documentStyles` (se §4 för namnbyten).

### 2a. Vänstermenyn DESIGN + produktsidans inspektor (`DocumentStylePanel`)

| Mallens nyckel | Kontroll (yta · gest) | ds-nyckel | Fil:rad |
|---|---|---|---|
| `fontFamily` | Brand ▸ Body ▸ typsnittsväljare | `fontFamily` | `DocumentStylePanel.jsx:57` |
| `fontSize` | Brand ▸ Body ▸ sifferfält | `fontSize` | `DocumentStylePanel.jsx:60` |
| `headingFont` | Brand ▸ Head ▸ typsnittsväljare | `headerFontFamily` | `DocumentStylePanel.jsx:67` |
| `headingSize` | Brand ▸ Head ▸ sifferfält | `headerFontSize` | `DocumentStylePanel.jsx:70` |
| `color` | Klicka sida ▸ Tabellfärger ▸ Body text | `cellColor` | `DocumentStylePanel.jsx:202` |
| `tableHeaderBg` | Klicka sida ▸ Tabellfärger ▸ Header bg | `headerBg` | `DocumentStylePanel.jsx:204` |
| `tableBorderColor` | Klicka sida ▸ Tabellfärger ▸ Borders | `borderColor` | `DocumentStylePanel.jsx:206` |
| `tableBorderStyle` | Klicka sida ▸ Tabellfärger ▸ Border | `tableBorderStyle` | `DocumentStylePanel.jsx:209` |
| `catalogBgColor` | Format ▸ Sidbakgrund | `catalogBgColor` | `DocumentStylePanel.jsx:216` |
| `spacing` | Klicka sida ▸ Spacing ▸ Page margin | `pageMargin` | `DocumentStylePanel.jsx:163` |
| `imageBgMode` | Klicka sida ▸ Bilder ▸ Background | `imageBgMode` | `DocumentStylePanel.jsx:116` |
| `imageShadow` | Klicka sida ▸ Bilder ▸ Shadow | `imageShadow` | `DocumentStylePanel.jsx:119` |
| `productImageBg` | Klicka sida ▸ Bilder ▸ Image bg | `productImageBg` | `DocumentStylePanel.jsx:130` |
| `productImageRatio` | Klicka sida ▸ Bilder ▸ Ratio | `productImageRatio` | `DocumentStylePanel.jsx:113` |
| `heroFullBleed` | Klicka sida ▸ Bilder ▸ Full bleed | `heroFullBleed` | `DocumentStylePanel.jsx:125` |
| `rowGap` | Klicka sida ▸ Spacing ▸ Row gap | `rowGap` | `DocumentStylePanel.jsx:177` |
| `columnGap` | Klicka sida ▸ Spacing ▸ Col gap | `columnGap` | `DocumentStylePanel.jsx:179` |
| `sectionSpacing` | Klicka sida ▸ Spacing ▸ Section | `sectionSpacing` | `DocumentStylePanel.jsx:195` |

### 2b. Upplägg (`LayoutPanel`, bor i produktsidans inspektor)

| Mallens nyckel | Kontroll | Fil:rad |
|---|---|---|
| `layout` | Table/Visual-växeln + Items per row + Label style. `cards`/`grid`/`editorial` är alla nåbara: 1 per rad → editorial, ≥2 + inline → cards, ≥2 + caps → grid | `LayoutModeToggle.jsx`, `LayoutPanel.jsx:51`, `:62`, regeln i `layoutNormalize.js:38-45` |
| `cardsPerRow` | Items per row (1–6) | `LayoutPanel.jsx:51` |
| `cardDensity` | Density (Normal/Minimal) | `LayoutPanel.jsx:67` |
| `featuredMode` | Featured (None / 1:a i kategori / var n:e) | `LayoutPanel.jsx:96` |
| *(`lifestyle*`)* | Lifestyle-sektionen — komplett kontrolluppsättning. **Ingen av de 11 mallarna sätter dem i dag.** | `LayoutPanel.jsx:119-143` |

### 2c. Markera ett objekt på canvasen (inspektorn)

| Mallens nyckel | Kontroll | ds-nyckel | Fil:rad |
|---|---|---|---|
| `categoryHeaderStyle` | Klicka kategorirubrik ▸ Presentation ▸ Style (inline/banner/editorial/overlay/full-page) | samma | `elementBodies.jsx:599-612` |
| `accentColor` *(bandet)* | Klicka kategorirubrik ▸ Bg | `groupHeaderBg` | `elementBodies.jsx:646` |
| *(härledd)* | Klicka kategorirubrik ▸ Color | `groupHeaderColor` | `elementBodies.jsx:637` |
| `nameFontFamily/Size/Weight`, `nameColor` | Klicka ett produktnamn ▸ scope **"Alla produktnamn · N"** | samma | `inspectorTextStyle.js:36` + `globalPatch` `:113` |
| `priceFontFamily/Size/Weight`, `priceColor` | Klicka ett pris ▸ "Alla …" | samma | `inspectorTextStyle.js:37` |
| `descFontFamily/Size/Weight`, `descColor` | Klicka en beskrivning ▸ "Alla …" | samma | `inspectorTextStyle.js:38` |
| `descFontStyle` | samma väg, kursiv-knappen | samma | `inspectorTextStyle.js:121` |
| `coverAccent` | Klicka avdelaren på omslaget ▸ Form (8 svep) | samma | `pageBodies.jsx:216` |
| `coverScrim` | Klicka omslaget ▸ Dim-reglaget. **Skriver per sida** (`setPageColors`), mallen skriver katalogbrett; sidan vinner | per sida | `elementBodies.jsx:232` |
| `coverLayout` | Klicka omslaget ▸ upplägg-miniatyrer. **Skriver per sida** och når bara 3 av 6 använda värden — se hål K | per sida | `elementBodies.jsx:182` via `pageLayouts.js:33` |
| `cardFields` | Product info-kryssrutorna. Mallen SKRIVER dem vid uttryckligt mallbyte (kortet `card-fields-checkbox-truth`, klart 2026-08-28) | `catalogSelectedColumns` | `lib/templateCardFields.js` |

**Summa hög 2: 34 nycklar med kontroll**, varav tre med förbehåll (`coverScrim`, `coverLayout` skriver
en annan omfattning än mallen; `coverLayout` dessutom ofullständig).

## 3. HÖG 3 — ÄKTA HÅL

Nyckeln påverkar det renderade resultatet, och ingen synlig kontroll skriver den.

| # | Nyckel | Vad den gör i renderaren | Renderarens rad | Vem sätter den |
|---|---|---|---|---|
| A | `productNameTransform` | VERSALER på produktnamnet | `roleTypography.js:75` | 5 mallar (tokyo, luxury, warm-sand, swiss, nordic-grid, mono) |
| B | `productNameSpacing` | teckenmellanrum på produktnamnet | `roleTypography.js:76` | 8 mallar |
| C | `priceLetterSpacing` | teckenmellanrum på priset | `roleTypography.js:138` | 5 mallar |
| D | `descOpacity` | genomskinlighet på beskrivningen | `roleTypography.js:244` | alla 11 |
| E | `cardEyebrow` | kategori-kicker ovanför kortnamnet | `PreviewGrid.jsx:397` | luxury-noir |
| F | `cardRule` *(på/av)* | hårlinjen under kortnamnet. **Dess färg/tjocklek/längd/opacitet HAR kontroller** (`pageBodies.jsx:297-318`) — men bara när den redan är på; det finns ingen väg att tända den | `PreviewGrid.jsx:443` | luxury-noir |
| G | `coverFrame` | teknisk registreringsram runt omslaget + annan padding | `FrontCoverContent.jsx:258-259` | tokyo, swiss |
| H | `coverAlign` | vänster/centrerad komposition på fram-, bak-, brand- och säsongssida | `FrontCoverContent.jsx:59`, `BackCoverContent.jsx:48`, `SeasonContent.jsx:78`, `TocAutoContent.jsx:24` | alla 11 |
| I | `coverImageTreatment` *(katalogbrett)* | mono / warm-duotone / noir-duotone på alla specialsidors foton | `coverTreatments.js:18` | 7 mallar. En **likvärdig kontroll finns per bild** (Klicka omslag ▸ Color ▸ B&W/Warm/Noir, `elementBodies.jsx:205`) — men bara på en sida i taget |
| J | `accentColor` *(som värde)* | omslagets färgband, kickerns färg, omslagsmotivet, baksidans motiv, kortlinjens standardfärg | `FrontCoverContent.jsx:344`, `:256`, `roleTypography.js:152`, `BackCoverContent.jsx:73`, `PreviewGrid.jsx:454` | alla 11 |
| K | `coverLayout`-värdena `type-led`, `band-bottom`, `frame` | omslagets komposition | `FrontCoverContent.jsx:58` | **8 av 11 mallar** |
| L | `fontSize: 7` | japanese-margins grundstorlek | — | panelens sifferfält har `min={8}` (`DocumentStylePanel.jsx:58`), så användaren kan aldrig ta sig tillbaka under 8 |

**12 hål.**

### Detaljer värda att ha exakt

**J — `accentColor`.** Den enda vägen till `documentStyles.accentColor` är *paketerad*: Palette
Library eller "Använd varumärkesfärger" byter hela paletten på en gång (`PaletteLibrary.jsx:22` →
`paletteMapping.js:168`). Kategorirubrikens Bg-fält skriver `groupHeaderBg` — samma synliga band,
men en annan nyckel; de fem övriga ytorna `accentColor` driver ändras inte av den.
`CustomThemeEditor` har ett fält som HETER accentColor men skriver appens tema
(`uiPrefs.customThemeStyles`), inte katalogen.

**K — omslagets komposition.** Mätt mot väljarens alternativlista (`pageLayouts.js:33-45`):

| Värde | Valbar? | Mallar |
|---|---|---|
| `type-led` | **nej** | nordic-minimal, tokyo-precision, rayon-pro, nordic-grid, japanese-margin |
| `band-bottom` | **nej** | editorial-red, monochrome-lookbook |
| `frame` | **nej** | swiss-index |
| `center-low` | ja | luxury-noir |
| `panel` | ja | warm-sand |
| `split-left` | ja | aesop-clean |

Mallens eget värde renderas alltid (`''` = följ mallen är ett alternativ), så inget går sönder —
men användaren kan inte välja åtta av elva mallars omslagskomposition, och kan inte ge en mall
en annan malls omslag.

## 4. VARKEN ELLER — nycklar som aldrig når katalogen

Inte hål (ingen kontroll saknas), inte metadata (de är avsedda som stil). De skrivs i mallen,
används av galleriets miniatyr, och **kastas av `mapTemplateToDocumentStyles`**.

| Nyckel | Sätts av | Vad som händer | Vem läser den |
|---|---|---|---|
| `bgColor` | 11 av 11 | mappas inte. Alla 11 sätter samma värde i `catalogBgColor`, som mappas — så resultatet blir rätt av en slump, inte av regeln | galleri-kortet `templatePreview.jsx:109` |
| `headingColor` | 11 av 11 | mappas inte. Katalogen använder i stället `headerColor`, som **härleds** ur `tableHeaderBg`/`color` | galleri-kortet `templatePreview.jsx:117` |
| `imageStyle` | 11 av 11 | mappas inte. Ingen katalogrenderare läser `ds.imageStyle` | `OnboardingWizard.jsx:130` |
| `tableStripeBg` | 11 av 11 | mappas inte. `PreviewTable` har ingen zebrarad alls | galleri-kortet `templatePreview.jsx:148` |
| `tableHeaderColor` | 11 av 11 | mappas via `isLight(tableHeaderBg) ? s.color : s.tableHeaderColor`. **Mallens värde kastas i 10 av 11** (bara luxury-noir har mörk header-bg och behåller sitt) | — |

Mätt utfall för `tableHeaderColor`:

```
nordic-minimal      #999999 -> #4a4a4a   KASTAT
tokyo-precision     #666666 -> #333333   KASTAT
editorial-red       #8a7d6b -> #3d3d3d   KASTAT
luxury-noir         #c4814f -> #c4814f
warm-sand           #7a6e60 -> #4a4a4a   KASTAT
aesop-clean         #5a5a5a -> #3d3d3d   KASTAT
rayon-pro           #666666 -> #2d2d2d   KASTAT
swiss-index         #4a545e -> #3a4046   KASTAT
nordic-grid         #55595e -> #17191b   KASTAT
monochrome-lookbook #4a4a4a -> #111111   KASTAT
japanese-margin     #565a52 -> #272a24   KASTAT
```

Konsekvensen är mätbar och tvåfaldig: (1) fem nycklar per mall är döda rader som ser levande ut
för den som redigerar mallfilen, och (2) galleriets miniatyr och den riktiga katalogen läser
**olika källor** för rubrikfärg, papper och zebrarad — så kortet kan visa något katalogen aldrig
producerar.

## 5. NAMNBYTEN — varför paritet inte kan mätas på mallens nyckelnamn

`mapTemplateToDocumentStyles` byter namn på sju nycklar och härleder två till.

| Mallen skriver | documentStyles får | Sort |
|---|---|---|
| `fontFamily` | `fontFamily` | oförändrad |
| `headingFont` | `headerFontFamily` | namnbyte |
| `headingSize` | `headerFontSize` | namnbyte |
| `color` | `cellColor` | namnbyte |
| `tableHeaderBg` | `headerBg` | namnbyte |
| `tableBorderColor` | `borderColor` | namnbyte |
| `spacing` (`compact│normal│relaxed`) | `pageMargin` (14│20│28) | namnbyte + översättning |
| `accentColor` | `accentColor` **och** `groupHeaderBg` | en till två |
| `tableHeaderColor` | `headerColor` | **härledd** — mallens värde kastas när header-bg är ljus |
| *(inget)* | `groupHeaderColor` | **härledd** ur bandets färg via `furnitureColor(…, 4.5)` |
| *(inget)* | `headerBold: true` | hårdkodad |

## 6. Sammanräkning

| Hög | Antal | Andel av 63 |
|---|---|---|
| 1 · metadata | 8 | 13 % |
| 2 · har kontroll | 34 | 54 % |
| 3 · äkta hål | 12 | 19 % |
| 4 · når aldrig katalogen | 5 | 8 % |
| 5 · behållare/dubbelräknade | 4 | 6 % |

Utgångssiffran "46 hål" var alltså ett tak med **34 falska träffar**. Det verkliga talet är **12**,
plus 5 nycklar av en helt annan sort: de har inte fel kontroll, de har fel *destination*.

## 7. Vad den här filen INTE gör

Den dömer inte om ett hål är en bugg (mallen uttrycker något panelen inte kan säga) eller en
saknad bekvämlighet (en spak vi inte hunnit bygga). Den föreslår ingen kontrollform, ingen
placering och ingen prioritet. Det är nästa steg, och det är Fables.
