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

## 7. Vad §1–6 INTE gör

§1–6 (Opus, mätning) dömer inte. Domen står i §8–9 (Fable, samma dag).

---

# DEL 2 — DOMEN (Fable, 2026-08-28)

## 8. Två kompletterande mätningar som ändrar bilden

Reglagens **gränser** mättes inte i del 1. De avgör om ett hål är verkligt:

- `ChromeSlider` är `<input type="range">` (`panelControls.jsx:92`) → **hård klämma**. Ett
  mallvärde utanför intervallet går inte att nå, och första beröringen av reglaget snäpper
  värdet in i intervallet utan väg tillbaka.
- Sifferfälten (`fontSize`, `headerFontSize`) är `<input type="number" min max>` → **mjuk
  klämma**: spinnern stannar, men inskrivet värde går igenom `onChange`. Overifierat i
  webbläsare; antas mjuk.
- Textinspektorns storleksreglage går 6–72 (`elementBodies.jsx:813`) → `priceFontSize: 7` och
  `descFontSize: 7` (fem mallar) ÄR nåbara. Hål L i §3 var för brett formulerat.

Mallvärden utanför ett reglage:

| Nyckel | Reglage | Mallvärde | Klämma | Verdikt |
|---|---|---|---|---|
| `sectionSpacing` | slider 0–40 (`DocumentStylePanel.jsx:194`) | luxury-noir **48** | hård | **nytt hål M** — rör användaren reglaget förstörs mallens värde |
| `headerFontSize` | number 8–24 (`:68`) | 26, 32, 34, 36 (fyra mallar) | mjuk | ej hål — se mätningen nedan |
| `fontSize` | number 8–24 (`:58`) | japanese-margin 7 | mjuk | samma |

### 8b. Mätt 2026-08-29 i Chrome 151 — sifferfältens klämma är MJUK

Kördes mot den befintliga debug-instansen på :9003, med exakt samma elementform som panelens
två fält och en lyssnare som speglar Reacts `onChange`:

```
UNDER min  — skriv 7 i fontSize (min=8) : {"value":"7","number":7,"valid":false,"lastEvent":["fs","7",7]}
OVER max   — skriv 26 i headSize (max=24): {"value":"26","number":26,"valid":false,"lastEvent":["hs","26",26]}
OVER max   — skriv 36                    : {"value":"36","number":36,"valid":false,"lastEvent":["hs","36",36]}
```

`e.target.value` når `onChange` orört; bara `checkValidity()` blir false, och den anropar vår kod
aldrig. **Hål L finns alltså inte** — värdena var nåbara hela tiden, genom att skriva.

Åtgärden ändrades men togs ändå: intervallen vidgades till **6–48** på båda fälten. Skälet är
inte längre "värdet går inte att nå" utan att det DEKLARERADE intervallet motsade våra egna
mallar (spinnern stannade före japanese-margins 7 pt och före fyra mallars rubrikstorlek), och
att paritetsgrinden då blir EN regel utan specialfall för mjuk kontra hård klämma.

## 9. Domen — bugg eller saknad bekvämlighet

**Skiljelinjen.** En kontroll är en *bugg* om något av två gäller:
1. **Panelen ljuger** — en yta visar ett tillstånd som renderingen inte producerar (kryssrutans
   defektklass).
2. **Mallen tar något ifrån användaren utan väg tillbaka** — hennes egna data eller ett värde
   hon hade, ändras eller går förlorat och ingen kontroll kan återställa det.

Allt annat där panelen bara är *tyst* (nyckeln renderas, ingen kontroll finns, inget ljuger,
inget förloras) är en *saknad bekvämlighet*. Calles princip "hon ska kunna bygga exakt samma
katalog för hand" gör även tystnaden till en skuld — men en annan sorts skuld, som får vänta.

### BUGGAR (fyra)

| # | Vad | Varför bugg | Fix (exakt) |
|---|---|---|---|
| **B1** | Hög 4: `bgColor`, `headingColor`, `imageStyle`, `tableStripeBg` mappas aldrig; `tableHeaderColor` kastas i 10/11. Galleri-kortet läser dem **rått** (`templatePreview.jsx:109,117,148`) | **Ljuger.** Kortet kan visa rubrikfärg, papper och zebrarad som katalogen aldrig producerar. Första smakögonblicket i en demo ljuger | Miniatyren renderas ur `dsToPreviewStyles(mapTemplateToDocumentStyles(t))` — samma väg som användarmallar redan tar. De fyra döda nycklarna raderas ur alla 11 mallar. `tableHeaderColor` raderas ur de 10 där den kastas (nollregression i katalogen; härledningen är regeln och skyddar kontrast — nordic-minimals `#999999` på vitt är 2,85:1 och hade fällts av lint om den hedrats). Paritetsgrinden (§10) förbjuder därefter varje `styles`-nyckel som inte överlever mappningen |
| **B2** | Hål A: `productNameTransform: 'uppercase'` i **6 av 11** mallar, ingen kontroll | **Tar ifrån.** Produktnamnen är användarens identitet (dispositionsmodellen: identitet = hennes, form = mallens). Mallen skriver om hennes namn i versaler och det finns ingen väg tillbaka | Textinspektorn, scope "Alla produktnamn": seg **Aa / AA / Aa-Versal** → `productNameTransform`. Läggs i `GLOBAL_KEYS.productName.transform` + `supportedFields` (`inspectorTextStyle.js:36,63`). Visas bara för roller med nyckel (priset har ingen → visas inte: ärlig panel) |
| **B3** | Hål M: `sectionSpacing: 48` mot slider max 40 | **Tar ifrån.** Första beröringen snäpper till 40, mallvärdet går aldrig att återfå | `max={60}` (samma som rad/kolumngap). Grinden kontrollerar därefter varje numerisk nyckel mot sitt reglages intervall |
| **B4** | Hål K: `type-led`, `band-bottom`, `frame` finns inte i omslagsväljaren — **8 av 11** mallar | **Gränsfall, döms som bugg.** Väljaren ljuger inte ("Följ mallen" renderar rätt), men mallen gör något panelen inte kan uttrycka, vilket är exakt definitionen. Och det är omslaget — det mest synliga i katalogen | Tre rader i `PAGE_LAYOUTS.front.options` (`pageLayouts.js:33`) + tre wireframes i `LayoutThumb.jsx` (`front:type-led` kan återanvända `season:type-led`:s form, `:119`). `coverFrame` följer med som toggle (se S3) |

### SAKNADE BEKVÄMLIGHETER (sex) — form och plats bestämda, bygget parkerat

Principen för *plats*: **kontrollen bor på objektet den ändrar, i den omfattning mallen
skriver.** Inga nya paneler; varje kontroll läggs där syskonen redan står.

| # | Hål | Form | Plats | Notering |
|---|---|---|---|---|
| S1 | B `productNameSpacing`, C `priceLetterSpacing` | slider "Spärr" i em×100 (0–20) | Textinspektorn, "Alla …" — samma rad som B2 | "Just this"-scopet HAR redan spärr men i px (`overridePatch:132`). Global nyckel är em/100. Visa enheten, konvertera inte tyst. Beskrivning har ingen nyckel → visas inte |
| S2 | D `descOpacity` | slider "Opacitet" 30–100 % | Textinspektorn, "Alla beskrivningar" | Bara desc har nyckeln |
| S3 | G `coverFrame`, H `coverAlign` | `coverFrame`: toggle "Ram" i CoverBodys Element-sektion, **per sida** via `setPageColors` (kaskad sida→mall kräver att `FrontCoverContent.jsx:258` läser `pageColors.coverFrame ?? ds.coverFrame` — i dag bara `ds`). `coverAlign`: seg ◧ ▣ under upplägget, **dokumentbrett** (`setDocumentStyle`) eftersom TOC/baksida/säsong läser samma nyckel | CoverBody (`elementBodies.jsx:171`) | Åker med B4:s kort — samma fil, samma sektion |
| S4 | E `cardEyebrow`, F `cardRule` på/av | två toggles "Kicker" · "Linje under namnet" | CardBody ("Alla kort") | Visas **bara** när `pickRenderer(ds) === 'grid'` — enda renderaren som läser dem (`PreviewGrid.jsx:397,443`). En kontroll vars nyckel den aktiva renderaren ignorerar får inte visas (§10 regel 3) |
| S5 | J `accentColor` | ChromeColor "Accent" | DESIGN ▸ Format, raden under Sidbakgrund (`DocumentStylePanel.jsx:216`) | Skriver bara `accentColor`, inte `groupHeaderBg` (bandet har egen kontroll). Fem ytor följer: omslagsband, kicker, motiv fram/bak, kortlinjens standard |
| S6 | I `coverImageTreatment` katalogbrett | "Alla sidor"-scope på Color-popupen | ImageColorControl (`elementBodies.jsx:205`) | preset→treatment: bw→mono, warm→warm-duotone, noir→noir-duotone. Sepia/Cool saknar katalogbrett värde → döljs i alla-scopet, eller läggs till i `COVER_TREATMENTS` |

**Hål L** (`fontSize: 7`, `headingSize` > 24) mättes 2026-08-29 och **var inget hål** — se §8b.

## 9b. Utfall 2026-08-29 — tre kort byggda

Calle godkände de tre tier-1-undantagen. Byggt, verifierat och deployat samma dag:

| Kort | Vad som gjordes | Bevis |
|---|---|---|
| `tpl-thumbnail-truth` (B1) | `templatePreviewStyles()` i `templatePreview.jsx` är nu den ENDA vägen från en inbyggd mall till en miniatyr, och går genom `mapTemplateToDocumentStyles`. Fem call sites rättade (galleri-omslag, DNA-remsa, väljarpanelen, detaljvyn, onboarding, mobilens färgremsa). De fem döda nycklarna strukna: 11×`bgColor`, 11×`headingColor`, 11×`imageStyle`, 11×`tableStripeBg`, 10×`tableHeaderColor` = **54 rader** | Nollregression BEVISAD: ett tillfälligt test jämförde `mapTemplateToDocumentStyles` mot `HEAD`-versionen för alla 11 mallar — **identisk utdata**. design-lint 12/12 grön |
| `tpl-parity-gate` (grindens tänder) | `src/data/templateKeyRegistry.js` (META / CONTROLLED med yta·gest·fil:rad / KNOWN_GAPS med backlog-id) + `tests/unit/templateParity.test.js` med fyra regler | **A/B-bevisad**: 5 test visar att grinden blir RÖD (påhittad nyckel, tal utanför reglaget, okänt enum-värde, okänt bildförhållande, nyckel som dör i mappningen) och grön på dagens elva |
| `tpl-slider-ranges` (B3) | `sectionSpacing` slider `max` 40 → 60; sifferfälten 8–24 → 6–48 | Luxury Noirs 48 ryms nu; paritetsgrinden grön utan undantag för nyckeln |

**Sidofynd, åtgärdat:** `npm run template:dna` — grind 2 i mallfabriken — hade varit **död sedan
`6881b7f` (2026-08-26)**: `catalogTemplates.js` importerade `'../utils/contrast'` utan `.js`, och
evals-harnessen kör under rå Node-ESM som inte löser ändelselösa importer (Vite gör det). Grinden
föll alltså tyst i tre dygn. En teckens fix; DNA-körningen är åter grön (11 mallar, 0 utan eget
uttryck, 0 under axel-kravet) och bekräftar att strykningen av de fem nycklarna inte rörde
distinktheten.

**Kvar parkerat** efter 2026-08-29: `tpl-name-transform-control`, `tpl-cover-archetypes-selectable`,
`tpl-card-anatomy-toggles`, `tpl-accent-swatch`, `tpl-treatment-all-pages`, `tpl-one-vocabulary`.

## 9c. Utfall 2026-08-31 — de fem sista kontrollerna, lucklistan tom

Calle bad om resten. Fem kort byggda, verifierade och e2e-vaktade samma dag. **`KNOWN_GAPS` och
`PARTIAL_GAPS` i `templateKeyRegistry.js` är nu TOMMA** — alla tio nycklar spec §9 mätte upp har
en synlig kontroll på rätt objekt, inom kontrollens intervall.

| Kort | Hål som stängdes | Vad som gjordes |
|---|---|---|
| `tpl-name-transform-control` (B2+S1+S2) | A, B, C, D | `GLOBAL_KEYS` bär `transform`/`spacing`/`opacity`, och `supportedFields` **härleds ur nyckelkartan** i stället för att räkna upp roller — två beskrivningar av samma sak hinner glida isär. Priset får ingen skiftlägesruta (`priceStyle` har ingen `textTransform`), beskrivningen ingen spärr. `'none'` skrivs UT: det är så versalerna tas bort |
| `tpl-cover-archetypes-selectable` (B4+S3) | K, G, H | Tre rader i `PAGE_LAYOUTS.front.options` + tre wireframes. Ramen blev **per sida** med mallen som fallback och visas bara på `type-led` — enda grenen som ritar den. `coverAlign` dokumentbrett, med utskriven hint om att Innehåll, Collection och baksidan läser samma nyckel |
| `tpl-card-anatomy-toggles` (S4) | E, F | Gruppen "Kortets delar", bara i rutnätsläget |
| `tpl-accent-swatch` (S5) | J | Egen `ChromeColor` under Sidbakgrund; `groupHeaderBg` orörd |
| `tpl-treatment-all-pages` (S6) | I | "This image / All pages" i Color-popupen. Sepia och Cool **göms** i alla-läget i stället för att uppfinnas som mallvärden — de hade blivit två nya nycklar `tpl-one-vocabulary` sedan fått städa bort. "True" skriver `'none'`, ordet mallarna redan använder |

**🔑 Fyndet som bara ögonverifieringen kunde ge.** Kortets delar låg först BARA i `CardBody` —
precis där kortet sa. Men kodens egen mätning från 2026-08-27 står kvar: *kortnoden är helt täckt
av sina barn, noll punkter inne i ett kort träffar `productCard`.* Kontrollen var alltså byggd,
registrerad, grön i paritetsgrinden — och omöjlig att nå med en mus. Den surfas nu på kortets TEXT,
samma väg som `CardTextGroup` och `CardFeaturedControl` redan tar. **Paritetsgrinden kan bevisa att
en nyckel har en kontroll; den kan inte bevisa att en människa når den.** Det är två grindar, inte en.

**Bevis:** 651 unit-test (22 nya i `inspectorTextGlobals.test.js`), 75 e2e (8 nya i
`tpl-controls.spec.js` som markerar varje kontroll via objektet den hör till), 0 lint-fel, bygget
grönt. A/B-provet för luckornas undantags-mekanism kördes om mot ett **syntetiskt** register:
mekanismen måste ha tänder även när den riktiga lucklistan är tom, annars försvinner beviset i samma
stund som sista luckan stängs.

**Upptäckt (PLG):** fyra av fem kontroller sitter på objektet de ändrar — Handarbetsgrindens egen
placeringsregel löser upptäckten strukturellt. Versal-fixen gör det inte (ingen gissar att svaret
ligger bakom ett klick på ett produktnamn), så den fick en registerpost `name-case` i
`capabilities.js` med ett smalt predikat: kortet visas bara när katalogen FAKTISKT renderar versaler.

**Kvar parkerat:** `tpl-one-vocabulary` — se §9d.

## 9d. `tpl-one-vocabulary` — mätt 2026-08-31, rekommenderas fortsatt parkerat

Kortet krävde en mätning före bygget ("mät `applyTemplate.js` och `evals/template-dna` först —
DNA-axlarna läser mallens vokabulär"). Den är gjord. **Rekommendationen: låt den stå kvar — men av
ett annat skäl än förut.**

| Mått | Tal |
|---|---|
| Filer som rör en malls `.styles` | **21** (src, evals, tests) |
| Anropsställen för `mapTemplateToDocumentStyles` | **20** (agent, PaletteLibrary, BrandKit, CatalogMobile, templatePreview, seedCatalog, DevCatalogFixture …) |
| `if (s.X)`-rader i mappningen | **48** |
| Nycklar som byter namn på vägen | **8** |
| Distinkta `s.*`-referenser i `evals/template-dna/schema.mjs` | **39** |

Skälet att vänta är inte längre "vi saknar ett nät" — nätet finns sedan `tpl-parity-gate`, och
lucklistan är tom, vilket är det bästa läge refaktorn kan startas i. Skälet är att den rör
**DNA-schemat**: axlarna läser mallens egen vokabulär, så en vokabulärbyte skriver om både mallarna
och det instrument som mäter om mallarna är distinkta. Byggs båda i samma svep finns ingen
oberoende mätning kvar att jämföra mot — samma fälla som `tpl-thumbnail-truth` undvek genom att
bevisa nollregression mot `HEAD` innan något ströks.

**Om den ska göras, i den här ordningen:** (1) frys DNA-utfallet för dagens elva mallar som
fixtur, (2) byt vokabulär i mallarna + ta bort mappningen, (3) kräv IDENTISKT DNA-utfall mot
fixturen. Utan steg 1 och 3 är det en refaktor utan bevis, och `CTO`-raden på kortet gäller
fortfarande: **ingen kundnytta i sig.** Under Thor-regimen är det fel arbete att göra före tio
samtal — de fem korten ovan gav användaren något, det här ger det inte.

### Vad domen INTE gör

Den rangordnar inte mot Thor-ordningen. Under regimen "ingen kod före tio samtal" är allt ovan
parkerat utom det som skyddar det vi visar i samtalen — se korten `tpl-*` i BACKLOG.md för
vilka tre som föreslås som tier-1-undantag. Calle avgör.

## 10. Regeln — Handarbetsgrinden (grind 0 i mallfabriken)

**En mall är ett sparat handarbete.** Den innehåller ingenting annat än inställningar en
användare kunde ha gjort själv, i synliga paneler, i rätt omfattning. Behöver en mall ett värde
ingen kontroll kan skriva finns två utvägar, aldrig en tredje: **bygg kontrollen** (på objektet,
bland syskonen) eller **stryk värdet**. En mall får aldrig en privat vokabulär.

Tre regler, alla mekaniskt kontrollerade (kort `tpl-parity-gate`):

1. **Varje nyckel i `styles` tillhör en av tre klasser** i ett register
   (`src/data/templateKeyRegistry.js`): METADATA (galleri, ingen kontroll ska finnas),
   KONTROLLERAD (yta · gest · fil:rad, enum-alternativ, min/max), eller KÄND LUCKA (med
   backlog-id). Ny nyckel utan klass = testet faller. Lucka vars kort är `done` = testet faller
   ("ta bort ur registret").
2. **Varje värde ryms i sin kontroll.** Enum-värden ∈ kontrollens alternativ (importerade från
   kontrollen — `PAGE_LAYOUTS`, `DIVIDER_VARIANTS` — aldrig avskrivna). Tal ∈ [min, max].
   Ingen nyckel får dö i `mapTemplateToDocumentStyles` (hög 4 kan aldrig återuppstå).
3. **Omvändningen:** en kontroll får bara visas när den aktiva renderaren läser dess nyckel.
   Tyst kontroll = samma lögn som tyst mall.

**Arbetsordning för en ny mall** (Claude Design, Code, eller Calle): DNA-kort → `template:gate`
(grind 2) → **paritetsgrinden mot kandidaten** → varje lucka blir ett kontroll-kort som byggs
FÖRE mallen skrivs in, eller registreras som KÄND LUCKA bara med Calles uttryckliga ja.
Standard är kontrollen först. Mallen skrivs in sist, i registrets vokabulär.

**Riktning på sikt** (kort `tpl-one-vocabulary`, parkerat): inbyggda mallar författas i samma
form som sparade användarmallar redan har (`documentStyles`-nycklar direkt), och
`mapTemplateToDocumentStyles` med sina sju namnbyten försvinner. Då finns bara EN vokabulär,
och grinden mäter mot den.
