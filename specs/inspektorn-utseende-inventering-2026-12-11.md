# Inspektorn: varje utseendekontroll som finns i dag (inventering 2026-12-11)

- **Action:** varje kontroll som ändrar katalogens utseende listad ur koden, med var den gäller och hur många klick bort den ligger.
- **Goal:** nya inspektorn kan ritas så att ingen kontroll försvinner; Calle kan peka på en rad och se var den hamnar.
- **Evidence:** läst i koden av en hjälpagent (arbetshästen) 2026-12-11, fil:rad per rad. Klickantalen är uppskattade ur koden, inte klickade i appen.
- **Measure:** varje rad här har ett hem i förslaget (tabellen "Nytt hem" nedan) innan bygget börjar.
- **Plan B:** saknas en rad i förslaget ritas förslaget om, raden stryks inte.

Kortet: `insp-what-then-how` (BACKLOG.md, sektionen INSPEKTORN). Förslaget: https://claude.ai/artifact/5mp3jdCJqjK7QwdoYBzjGM#artboard-Inspektorn-A-2026-12-11

## Nytt hem (förslag 2026-12-11 kväll, omdömesmodellen, väntar Calles ja)

233 rader i dag, i fyra räckvidder, och nitton saker som går att nå från två till fyra ställen. Förslaget ger varje sak ETT hem. Radnumren pekar in i tabellerna längre ned (1 = Hela katalogen, 2a = Produktsidor, 2b = Specialsidor, 3 = Kapitel, 4 = Det markerade).

| Nytt hem | Vad som bor där | Rader i inventeringen |
|---|---|---|
| **Vad visas ▸ Uppgifter, Produkter** | kolumnval och produkturval (i dag under Filter) | utanför inventeringen |
| **Vad visas ▸ På sidan** (ny grupp, knappar av och på) | allt som är en del man slår av eller på: sidhuvud, sidfot, sidnummer, kapitelrubrik, kapitelbild, överrad, linje under namnet, färgprickar, tillbehör, miljöbild, kolumnrubriker, fältetiketter, logga, kontakt, titel, avdelare | 1: 27, 34, 36, 37, 43 · 2a: 1, 12, 17, 22, 25, 26 · 2b: 16–21 · 3: 3, 4, 14 · 4: 4, 5, 30, 48, 57, 64, 69, 79 |
| **Utseende ▸ överst: Mall** | mallkort, egna mallar, min version, tillbaka till original, prova och använd, spara som mall, skapa från inspiration | 1: 1–7, 13, 14, 44, 47 |
| **Utseende ▸ överst: Visa som** | Tabell eller Bilder, och Upplägg när det är Bilder | 1: 25, 26, 45, 46 · 2a: 5 |
| **Utseende ▸ överst: Ton** | Ljus eller Mörk | 1: 9, 10 |
| **Utseende ▸ Färger** | Varumärkets eller Mallens, varumärkets färger, färdiga paletter, sidfärg, accent, tabellens färger och teman, sparade utseenden, logga och hämta från webbplats | 1: 8, 11, 15–17, 20–24, 29, 30 · 2a: 44–50 |
| **Utseende ▸ Typsnitt** | bröd och rubrik, textstorlek, samma storlek, etiketten före värdet | 1: 12, 18, 19, 28, 38–42 · 2a: 2–4, 7 |
| **Utseende ▸ Bilder** | storlek, förhållande, bakgrund, skugga, fokus, utfallande, ta bort bakgrund, svartvitt, mättnad, miljöbildens kant och storlek | 2a: 13–16, 27–37 |
| **Utseende ▸ Luft** | sidmarginal, radavstånd, kolumnavstånd, bild till text, sektion, per rad, täthet | 2a: 6, 8, 38–43 |
| **Utseende ▸ Sidan** | format, stående eller liggande, mått, och hur sidhuvud, sidfot och sidnummer ser ut | 1: 31–33, 35 · 4: 49–56, 58–63, 65–68 |
| **Utseende ▸ Kort och tabell** | fältordning, etiketter, framhävd produkt, kortets linje, fyllning, radie, utfyllnad, linje under namnet, färgprickarnas form, tillbehörens form | 2a: 9–11, 18–21, 23, 24 · 4: 28, 31–39, 70–78, 80–83 |
| **Klick på en sida (omslag, baksida, innehåll …)** | sidans egna val: omslagsstil, foto, utsnitt, mörka bilden, färger | 2b: 1–15 |
| **Klick på ett kapitel** | presentation, titel och beskrivning, gör kapitlet mer | 3: 1, 2, 5–13 |
| **Klick på en text, bild eller ett fritt objekt** | sakens egna val, de vanligaste som rutor och resten under Finjustera | 4: 1–3, 6–27, 29, 40–47, 84–101 |

Regler i förslaget:
1. **Stort före litet:** det som ändrar allt med ett tryck (Mall, Visa som, Ton) ligger överst som bilder. Sex dörrar under för resten.
2. **Rutor först, reglage bakom:** varje dörr visar de vanligaste valen som rutor. Allt annat ligger under "Finjustera" i samma dörr, med antal.
3. **Ett hem per sak:** de nitton dubbletterna (lista 2 nedan) får ett hem var; de andra ställena pekar dit.
4. **Av och på är Vad visas, inte Utseende:** en del som slås av eller på är ett filter. Hur delen ser ut bor under Utseende.

Inte kontrollerat: att varje radnummer ovan hamnat i rätt grupp är gjort för hand ur tabellen, inte med ett skript. Mobilens fyra rader (1: 44–47) följer datorns hem.

---

Hjälpagentens rapport, oförändrad:

## Förkortningar för filer
Alla filer ligger under `/Users/calpa/Developer/Produlog/src/`:
CR = `components/catalog/inspector/CatalogRoot.jsx` · EB = `components/catalog/inspector/elementBodies.jsx` · PB = `components/catalog/inspector/pageBodies.jsx` · CT = `components/catalog/inspector/controls.jsx` · PPL = `components/catalog/inspector/PagePartsList.jsx` · TSR = `components/catalog/inspector/TextScaleRow.jsx` · DSP = `components/catalog/DocumentStylePanel.jsx` · LP = `components/catalog/LayoutPanel.jsx` · LMT = `components/catalog/LayoutModeToggle.jsx` · TLT = `components/catalog/TemplateLookToggle.jsx` · TPP = `components/catalog/TemplatePickerPanel.jsx` · TTB = `components/catalog/TemplateTrialBar.jsx` · BLP = `components/catalog/BrandLogoPanel.jsx` · BCP = `components/catalog/BrandColorsPanel.jsx` · BK = `components/catalog/BrandKit.jsx` · PL = `components/catalog/PaletteLibrary.jsx` · SC = `components/catalog/SizeControls.jsx` · MEP = `components/catalog/MasterElementsPanel.jsx` · TSP = `components/catalog/TableSurfacePanel.jsx` · CVP = `components/catalog/ColorVariantsPanel.jsx` · ADP = `components/catalog/AccessoryDisplayPanel.jsx` · ICC = `components/catalog/ImageColorControl.jsx` · FLS = `components/catalog/FieldLabelStyle.jsx` · CF = `components/catalog/ColumnFilter.jsx` · TC = `components/catalog/ToolbarContent.jsx` · MAS = `components/catalog/MobileAdjustSheet.jsx` · AP = `components/catalog/ArrangePanel.jsx` · CP = `components/catalog/CatalogPage.jsx` · PLY = `lib/pageLayouts.js` · PP = `lib/pageParts.js` · ITS = `lib/inspectorTextStyle.js`

**Begrepp:** *Rot* är inspektorn när inget är markerat, alltså startläget. Rotens sektioner Mall, Varumärke och Layout är hopfällda från början och bara en kan vara öppen åt gången. Klickantalet räknas från katalogvyn med inspektorn öppen och inget markerat. ds = `documentStyles` (skrivs med `setDocumentStyle`). "Alla/Bara detta" är räckviddssegmentet: Alla skriver ds, Bara detta skriver `setOverride(id, role, …)`. Namnen står på svenska när det finns en i18n-nyckel och annars som de är hårdkodade i koden, ofta på engelska.

## Tabell

### 1. Hela katalogen

| # | Synligt namn | Typ | Alternativ/intervall | Nyckel/action | Fil:rad | Väg i UI (klick) |
|---|---|---|---|---|---|---|
| 1 | Mallkort (11 inbyggda) | miniatyrval | swiss-index … rayon-pro; hover ger en titt, klick provar | `tryTemplate` → `templateApplyPatch` + `templateId` | TPP:237-239 | Rot ▸ Mall ▸ kort (2) + Använd (3) · eller Design ▾ ▸ Mall ▸ kort (3) |
| 2 | Dina hela kataloger / Dina stilar | miniatyrval | egna mallar, ✕ tar bort | `onApplyFull` / `{...t.styles, templateId}` | TPP:210-230 | Rot ▸ Mall (2) |
| 3 | Min version | miniatyrval | finns först efter ett prov | `tryTemplate('mine')` | TPP:242-253 | Rot ▸ Mall (2) |
| 4 | Tillbaka till mallens original | länk | syns när aktiv mall är "· ändrad" | `tryTemplateOriginal` | TPP:84-91, 167-169 | Rot ▸ Mall (2) |
| 5 | ⓘ → Använd mallen → | knapp i faktablad | ← → bläddrar | `applyBuiltIn`/`applyUser` | TPP:104-113, 274-282 | Rot ▸ Mall ▸ ⓘ ▸ Använd (3) |
| 6 | Använd / Tillbaka (provraden) | knappar | Esc = Tillbaka | `commitTrial`/`cancelTrial` | TTB:64-67 | efter #1 (3) |
| 7 | Behåll mina {n} justeringar | kryssruta | – | `keepAdjustments` | TTB:16-33 | provraden (3) |
| 8 | Utseende: Varumärkets · Mallens | segment | – | `lookPatch` för axlarna colours och fonts → `brandColours`, `brandFonts` | TLT:99-118 | Rot ▸ Mall (2) |
| 9 | Ton: Ljus · Mörk | segment | – | `setCatalogTone` → `lookPatch(axis 'tone')`, `tone` | TLT:31-65 | Rot ▸ Mall (2) |
| 10 | Ton: Ljus · Mörk (meny) | segment | – | samma som #9 | TC:338 | Design ▾ ▸ Ljus/Mörk (2) |
| 11 | Färger: Mallens · Varumärkets | segment | – | `brandColours` via `lookPatch` | TLT:119-145 | Rot ▸ Mall (2) |
| 12 | Typsnitt: Mallens · Varumärkets | segment | – | `brandFonts` via `lookPatch` | TLT:119-145 | Rot ▸ Mall (2) |
| 13 | Spara det här som en egen mall | knapp→dialog | – | SaveAsTemplateModal (innehållet ej läst) | TPP:257-262 | Rot ▸ Mall (2) |
| 14 | Skapa från inspiration | knapp→dialog (AI) | bild/URL → analys | skriver bl.a. `fontFamily`, `fontSize`, `cellColor`, `headerFontFamily`, `headerBg`, `groupHeaderBg`, `catalogBgColor`, `nameColor`… | CR:78-90; `components/catalog/DesignInspector.jsx:124-138` | Rot ▸ Mall (2) |
| 15 | Hämta från min webbplats | knapp + URL-fält | – | event `produlog:ingest-url` (stil och logga) | BLP:54-86 | Rot ▸ Varumärke (2) |
| 16 | Ladda upp logotyp / Ersätt / Ta bort | filval/knappar | – | profil `brandLogo` (`setBrandLogoByUser`) | BLP:88-101 | Rot ▸ Varumärke (2) |
| 17 | Färgrutor (varumärkets färger) | färgväljare × n | – | profil `brandColors` + `followBrandColours` | BCP:35-54 | Rot ▸ Varumärke (2) |
| 18 | Bröd (typsnitt + storlek) | rullgardin + sifferfält | 6–48 | `fontFamily`, `fontSize` | DSP:55-70 | Rot ▸ Varumärke (2) |
| 19 | Rubrik (typsnitt + storlek + B) | rullgardin + sifferfält + knapp | 6–48 | `headerFontFamily`, `headerFontSize`, `headerBold` | DSP:71-87 | Rot ▸ Varumärke (2) |
| 20 | Färger Mallens · Varumärkets, annars knappen "Använd mina färger i katalogen" | segment / knapp | – | `brandColours`, eller `mapPaletteToTemplate`-patch | BK:78-90 | Rot ▸ Varumärke (2) |
| 21 | Sparade utseenden + Spara det här utseendet | lista/knapp | ladda, ta bort | hela ds-kopian (localStorage `brandKits`) | BK:98-174 | Rot ▸ Varumärke (2) |
| 22 | Prova en färdig palett | miniatyrval | 7 paletter | `mapPaletteToTemplate` → patch | PL:74-93 | Rot ▸ Varumärke (2) |
| 23 | Mallens standard (palett) | knapp | – | `mapTemplateToDocumentStyles(mall)` | PL:64-73 | Rot ▸ Varumärke (2) |
| 24 | Gör {0} till mina färger | knapp | efter vald palett | profil `brandColors` | PL:95-100 | Rot ▸ Varumärke (3) |
| 25 | Tabell · Bilder | miniatyrval | 2 | `applyLayoutChoice` → `layout` m.fl. | LMT:32-38 | Rot ▸ Layout (2) |
| 26 | Upplägg | miniatyrval | Klassiskt rutnät, Lookbook, Uppslag, Hjälte + rutnät, Provark; Specifikationsblad och Tillbehörsblock spärrade | `formPatchOf(d.form)` + `dispositionId` | LMT:45-69 | Rot ▸ Layout (2) |
| 27 | Visa kolumnrubriker | kryssruta | – | `tableHeaderHidden` | LMT:76-89 | Rot ▸ Layout (2) |
| 28 | Textstorlek A− / A+ (+ Återställ) | stegknappar | 50–200 %, ±10 % | `cardTextScale` | TSR:22-35 | Rot ▸ Layout (2) |
| 29 | Sidfärg (+ "Reset to white") | färgväljare | – | `catalogBgColor` | DSP:232-236 | Rot ▸ Layout (2) |
| 30 | Accent | färgväljare | – | `accentColor` | DSP:244 | Rot ▸ Layout (2) |
| 31 | A4 · Letter · 16:9 · Egen | segment | – | `size.template` (`onSizeChange`, inte ds) | SC:53-60 | Rot ▸ Layout (2) |
| 32 | Stående · Liggande | segment | – | `size.landscape` | SC:63-78 | Rot ▸ Layout (2) |
| 33 | W × H mm | sifferfält ×2 | fritt | `size.width`/`height` | SC:80-91 | Rot ▸ Layout (2) |
| 34 | Sidhuvud / Sidfot / Sidnummer (på/av) | växlar | – | `showHeader`/`showFooter`/`showPageNumbers` (`setPart`) | PPL:18-40 via MEP:18; PP:34-51 | Rot ▸ Layout (2) |
| 35 | Sidhuvud & nr | reglage | 6–16 | `pageElementFontSize` | MEP:20-23 | Rot ▸ Layout (2) |
| 36 | Dölj kolumnrubriker | kryssruta | tabell | `tableHeaderHidden` | CF:656-664 | Filter ▾ ▸ Produktinfo (3) |
| 37 | Dölj fältetiketter | kryssruta | inte tabell | `hideColumnHeaders` | CF:666-675 | Filter ▾ ▸ Produktinfo (3) |
| 38 | Etiketten före värdet ▸ Stil | segment | Rubrik / Som värdet / Egen | `fieldLabelMode` | FLS:41-50 | Filter ▾ ▸ Produktinfo ▸ fäll ut (4) |
| 39 | ▸ Storlek | reglage | 6–48 | `fieldLabelFontSize` | FLS:53-59 | (4) |
| 40 | ▸ Fet | växel | – | `fieldLabelBold` | FLS:60 | (4) |
| 41 | ▸ Färg | färgväljare | – | `fieldLabelColor` | FLS:61 | (4) |
| 42 | ▸ Skiftläge | segment | Som skrivet / ABC / abc / Abc | `fieldLabelTransform` | FLS:64-74 | (4) |
| 43 | "Show image column titles" | kryssruta | – | `showImageColumnTitles` | CF:706-716 | Filter ▾ ▸ Produktinfo (3) |
| 44 | Mobil: Utseende ▸ mallrad | miniatyrval | mallar + Min version | `tryTemplate`/`commitTrial` | MAS:147, 299 | Anpassa katalogen ▸ Utseende (ej räknat) |
| 45 | Mobil: Visa produkterna som | segment (stora knappar) | Bilder / Tabell | `applyLayoutChoice` | MAS:301-323 | samma |
| 46 | Mobil: Sidornas upplägg | chips | dispositioner | `formPatchOf` + `dispositionId` | MAS:325-338 | samma |
| 47 | Mobil: Behåll mina justeringar | kryssruta | – | `keepAdjustments` | MAS:192 | provraden på mobil |

### 2. Sidtyp

**2a. Produktsidor.** Nås genom att klicka tom yta på en produktsida (1), och då öppnas `PageBody`. Kontrollerna skriver ds, alltså gäller de i praktiken hela katalogen. Grupperna är hopfällda, så de flesta kontroller kräver ett klick till på gruppen (3).

| # | Synligt namn | Typ | Alternativ/intervall | Nyckel | Fil:rad | Klick |
|---|---|---|---|---|---|---|
| 1 | Delar på sidan (8 rader: Sidhuvud, Kapitelrubrik, Kapitelbild, Överrad på korten, Linje under namnet, Färgprickar, Sidfot, Sidnummer) | växlar (namnet markerar delen) | – | `showHeader`, `grouping.showPrimaryHeader`/`showPrimaryImage`, `cardEyebrow`, `cardRule`, `colorDotsEnabled`, `showFooter`, `showPageNumbers` | PB:31; PPL:18-40; PP:34-51 | 2 |
| 2 | Produkttexter ▸ Storlek A− / A+ | stegknappar | 50–200 % | `cardTextScale` | EB:1680-1691 via PB:35 | 3 |
| 3 | ▸ Samma storlek | segment | Av / På | `cardTextUniform` | EB:1692-1702 | 3 |
| 4 | ▸ Storlek (vid samma storlek) | reglage | 6–40 px | `cardTextUniform` | EB:1703-1713 | 4 |
| 5 | Layout ▸ Tabell · Bilder + Upplägg + Visa kolumnrubriker | miniatyrval/kryssruta | som Hela katalogen #25–27 | samma | LP:46 → LMT | 3 |
| 6 | Per rad | reglage | 1–6 | `cardsPerRow` | LP:51-52 | 3 |
| 7 | Etiketter | segment | Name: X / NAME X | `labelStyle` | LP:58-63 | 3 |
| 8 | Täthet | rullgardin | Normal / Minimal | `cardDensity` | LP:66-68 | 3 |
| 9 | Fältordning | segment | Smart / Tabell / (Egen) | `cardFieldOrder` | LP:79-87 | 3 |
| 10 | Framhävd | rullgardin | Ingen / 1:a i kategorin / Var N:e | `featuredMode` | LP:91-97 | 3 |
| 11 | Var N:e | rullgardin | 3–6 | `featuredNth` | LP:98-102 | 3 |
| 12 | Miljöbild (på/av) | växel | – | `lifestyleEnabled` | LP:119-120 | 3 |
| 13 | Kant | segment | ◧ ◨ ⬒ ⬓ | `lifestyleEdge` | LP:126-133 | 4 |
| 14 | Storlek (miljöbild) | reglage | 20–50 % | `lifestyleSize` | LP:134-135 | 4 |
| 15 | Bild | segment | Auto / Egen | `lifestyleSource` | LP:136-141 | 4 |
| 16 | URL | textfält | – | `lifestyleImage` | LP:142-145 | 4 |
| 17 | Färgprickar (på/av) | växel | – | `colorDotsEnabled` | LP:157-158 | 3 |
| 18 | Visa som | segment | Prickar / Med namn / Text | `colorVariantsDisplay` | LP:168-174 | 3 |
| 19 | Form | segment | ● Dots / ■ Squares | `colorDotsShape` | LP:176-178 | 3 |
| 20 | Storlek (prickar) | reglage | 7–20 | `colorDotsSize` | LP:180-181 | 3 |
| 21 | Placering | rullgardin | Under text / Under bild | `colorDotsPlacement` | LP:182-184 | 3 |
| 22 | Tillbehör (på/av) | växel | – | `accessoriesEnabled` | LP:195-196 | 3 |
| 23 | Visa som (tillbehör) | segment | Rader / Minikort / Minitabell | `accessoriesDisplay` | LP:203-209 | 3 |
| 24 | Endast under förälder | växel | – | `accessoriesHideFromFlow` | LP:210-211 | 3 |
| 25 | Gruppera efter ▸ Img | knapp per nivå | på/av | `groupBy.showPrimaryImage`/`showSecondaryImage` | LP:270-272, 284-286 | 3 |
| 26 | Gruppera efter ▸ Rubrik | knapp per nivå | på/av | `groupBy.showPrimaryHeader`/`showSecondaryHeader` | LP:276-278, 287-289 | 3 |
| 27 | Bilder ▸ Hjälte / Produkt | reglage | 60–300 (kort/rutnät), annars 20–120 | `productImageSize` | DSP:107-109 | 3 |
| 28 | Förhållande | rullgardin | 1:1, 2:3, 3:4, 4:3, 16:9 | `productImageRatio` | DSP:112-120 | 3 |
| 29 | Bakgrund | rullgardin | Solid / Transparent | `imageBgMode` | DSP:121-123 | 3 |
| 30 | Skugga | rullgardin | Ingen / Mjuk / Lyft / Glöd | `imageShadow` | DSP:124-126 | 3 |
| 31 | Fokuspunkt X, Y | reglage ×2 | 0–100 | `productImageFocalX`/`Y` | DSP:127-131 | 3 |
| 32 | Utfallande | växel | – | `heroFullBleed` | DSP:132 | 3 |
| 33 | Kolumn / Kategori (kategoribildens storlek) | reglage | 16–120 | `categoryImageSize` | DSP:135-136 | 3 |
| 34 | Bildbakgrund | färgväljare | – | `productImageBg` | DSP:137 | 3 |
| 35 | Ta bort bakgrund (Premium) | kryssruta | – | `autoCutout` | DSP:143-156 | 3 |
| 36 | Svartvitt | växel | – | `photoBW` | DSP:159 | 3 |
| 37 | Mättnad | reglage | 0–150 % | `photoSaturation` | DSP:160-161 | 3 |
| 38 | Avstånd ▸ Sidmarginal | reglage | 0–60 | `pageMargin` (låst: även `rowGap`/`columnGap`) | DSP:170-174 | 3 |
| 39 | Radavstånd | reglage | 0–60 | `rowGap` | DSP:183-184 | 3 |
| 40 | Kolumnavstånd | reglage | 0–60 | `columnGap` | DSP:185-186 | 3 |
| 41 | Lås till marginal | växel | – | `gridGapLockToMargin` | DSP:187-191 | 3 |
| 42 | Bild→text | reglage | 0–40 | `imageTextGap` | DSP:196-199 | 3 |
| 43 | Sektion | reglage | 0–60 | `sectionSpacing` | DSP:205-206 | 3 |
| 44 | Tabellens utseende (temachips) | miniatyrval | 12: Nordic, SaaS Clean, Minimal, Maison, Bottega, Avant-Garde, Heritage, Dark Mode, Editorial, Ocean, Classic, Warm | `cellBg: null` + `preset.styles` | DSP:215-217; TSP:57-71 | 3 |
| 45 | Brödtext | färgväljare | – | `cellColor` | DSP:218 | 3 |
| 46 | Rubriktext | färgväljare | – | `headerColor` | DSP:219 | 3 |
| 47 | Rubrikbakgrund | färgväljare | – | `headerBg` | DSP:220 | 3 |
| 48 | Cellbakgrund | färgväljare | – | `cellBg` | DSP:221 | 3 |
| 49 | Kantlinjer | färgväljare | – | `borderColor` | DSP:222 | 3 |
| 50 | Kant | segment | Celler / Rows / Ingen | `tableBorderStyle` | DSP:223-225 | 3 |

**2b. Specialsidor: Framsida, Baksida, Varumärkessida, Kollektionssida, Innehåll.** Nås genom att klicka tom yta på sidan (1), och då öppnas `CoverBody`. Kontrollerna skriver per sida med `setPageColors(pageId, …)` om inget annat anges.

| # | Synligt namn | Typ | Sidtyper / alternativ | Nyckel | Fil:rad | Klick |
|---|---|---|---|---|---|---|
| 1 | Omslagsstil | miniatyrval | Fram: Mallens standard, Helbild · centrerad, Helbild · nere till vänster, Typografisk · uppe till vänster, Panel · inramad bild, Delad · bild + textband, Typledd — utan bild, Band nedtill, Ram kring typen | `coverLayout` | EB:211-225; PLY:32-51 | 2 |
| 2 | Omslagsstil (baksida) | miniatyrval | Mallens standard / Tyst — bara logotyp | `backLayout` | PLY:53-62 | 2 |
| 3 | Layout (varumärkessida) | miniatyrval | Bild överst / Endast text / Utfallande bild / Porträtt | `brandLayout` | PLY:64-73 | 2 |
| 4 | Layout (kollektionssida) | miniatyrval | Mallens standard / Typledd | `seasonLayout` | PLY:75-82 | 2 |
| 5 | Layout (innehåll) | miniatyrval | Lista / Register — två spalter | `tocLayout` | PLY:84-91 | 2 |
| 6 | Placering | segment | Fram: Vänster / Centrerad | ds `coverAlign` (dokumentbred: fram, bak, innehåll, kollektion) | EB:231-245 | 2 |
| 7 | Ram | växel | Fram, bara vid type-led | `coverFrame` | EB:251-257 | 2 |
| 8 | Foto | bildväljare | Fram/bak (sida), varumärke/kollektion (profil) | `heroImage` / profil `brandImage`, `seasonImage` | EB:263-273 | 2 |
| 9 | Färg (bildfärg) | popup: förval + reglage | True, B&W, Sepia, Warm, Cool, Noir; Saturation, Warmth, Brightness, Contrast; "This image / All pages" | `imgColor` per sida; "All pages" ger ds `coverImageTreatment` | EB:274-286; ICC:97-173 | 3 |
| 10 | Utsnitt: Beskär bilden (+ Återställ) | knapp → dra på duken | – | `heroPosX`/`heroPosY`/`heroScale` | EB:289-304 | 2 |
| 11 | Zooma | reglage | 100–300 % | `heroScale` | EB:305-314 | 2 |
| 12 | Mörka bilden (+ auto) | reglage | 0–70 %; fram/bak | `coverScrim` | EB:317-335 | 2 |
| 13 | Färger ▸ Bakgrund (+ reset) | färgväljare | alla 5 | `customBg` | EB:350 | 2 |
| 14 | Färger ▸ Text (+ reset) | färgväljare | alla 5 | `customTextColor` | EB:351 | 2 |
| 15 | Logga (väljare, inkl. hämta från webbplats) | bildväljare | fram/bak | profil `brandLogo` | EB:370-395 | 2 |
| 16 | Logga ▸ Visa | växel | fram/bak | `includeLogo` | EB:398-400 | 2 |
| 17 | Kontakt | växel | fram/bak | `includeContact` | EB:412-415 | 2 |
| 18 | Titel | växel | fram | `includeTitle` | EB:85-87, 419-422 | 2 |
| 19 | Underkategorier | växel | innehåll | `tocShowSub` | EB:124-126, 419-422 | 2 |
| 20 | Sidnummer | växel | innehåll | `tocShowPageNumbers` | EB:124-126, 419-422 | 2 |
| 21 | Avdelare | växel | alla 5 | `showRule` | EB:423-424 | 2 |

### 3. Kapitel
Nås genom att klicka kapitelbandet (1), och då öppnas `SectionBody`. Kontrollerna gäller per **nivå** (huvud- eller underkategori) i hela katalogen. Undantaget är Presentation, som skrivs per kapitel om kapitlet har en egen form. Nr 12 och 13 gäller bara det valda kapitlet.

| # | Synligt namn | Typ | Alternativ/intervall | Nyckel | Fil:rad | Klick |
|---|---|---|---|---|---|---|
| 1 | Presentation | miniatyrval | Huvud: Infogad, Regel, Numrerad, Redaktionell, Banner, Överlägg, Helsida · Under: Infogad rad, Avdelare | `categoryHeaderStyle` / `chapterStyles[k].categoryHeaderStyle` / `subCategoryHeaderStyle` | EB:824-841, 737-747 | 2 |
| 2 | Tunna kapitel: enkel rubrik | växel | – | `thinChapterHeader` (`inline`/`band`) | EB:846-851 | 2 |
| 3 | Visa bild | växel | – | `grouping.showPrimaryImage` | EB:873-885 | 2 |
| 4 | Visa beskrivning | växel | – | `grouping.showDescription` | EB:891-896 | 2 |
| 5 | Titel ▸ Familj | rullgardin | – | `groupHeaderFontFamily` / `subGroupHeader…` | EB:924-927 | 3 |
| 6 | Titel ▸ Storlek | reglage + sifferfält | 8–48 / 8–72 | `…FontSize` | EB:929-939 | 3 |
| 7 | Titel ▸ Färg | färgväljare + hex | – | `…Color` | EB:941-953 | 3 |
| 8 | Titel ▸ BG | färgväljare + hex | – | `…Bg` | EB:955-969 | 3 |
| 9 | Beskrivning ▸ Familj | rullgardin | – | `…DescFontFamily` | EB:974-977 | 3 |
| 10 | Beskrivning ▸ Storlek | reglage + sifferfält | 8–32 / 8–48 | `…DescFontSize` | EB:979-989 | 3 |
| 11 | Beskrivning ▸ Färg | färgväljare + hex | tom = titelns färg 70 % | `…DescColor` | EB:991-999 | 3 |
| 12 | Hela sektionen visas som | segment | Kort / Rader | `productFormats[radId]` | CT:212-253 via EB:1004-1006 | 3 |
| 13 | Gör kapitlet mer → (+ Tillbaka till katalogens form) | miniatyrval | 3 kandidater (dispositioner) | `chapterStyles[kapitelnyckel]` | EB:565-648, 1011 | 3 |
| 14 | Dölj alla huvud- / underkategorirubriker | länkknapp | – | `grouping.showPrimaryHeader`/`showSecondaryHeader` = false | EB:1018-1043 | 2 |

### 4. Det markerade elementet

| # | Element | Synligt namn | Typ | Alternativ/intervall | Nyckel/action | Fil:rad | Klick |
|---|---|---|---|---|---|---|---|
| 1 | Textroller: Produktnamn, Pris, Övrig info, Beskrivning, Överrad, Kolumnrubrik, sidtexterna Titel/Överrad/Beskrivning/Kontakt | Alla {n} · Bara detta | segment | – | räckvidd | CT:20-65 | 2 |
| 2 | 4 produkttextroller | Produkttexter (grupp) | stegknappar/segment/reglage | som 2a #2–4; i Bara detta skrivs kortets override | `cardTextScale`/`cardTextUniform` | EB:1144-1158 | 3 |
| 3 | Produktnamn | Kortstorlek | segment | Normal / Stor / Full | override `gridColumn`/`gridRow` | EB:1163-1170; CT:265-298 | 3 |
| 4 | 4 produkttextroller | Kortets delar ▸ Kicker | växel | – | `cardEyebrow` | EB:1176-1178, 1755 | 2 |
| 5 | 4 produkttextroller | Kortets delar ▸ Linje under namnet | växel | – | `cardRule` | EB:1756 | 2 |
| 6 | Textroller | Familj | rullgardin | – | `{name,price,desc,meta,eyebrow,columnHeader,pageTitle,pageEyebrow,pageDesc,pageContact}FontFamily` / override | EB:1182-1187; ITS:42-53 | 2 |
| 7 | Sidtexter | Storlekssteg | segment | S / M / L | override `sizeVariant` | EB:1189-1208 | 3 |
| 8 | Textroller | Storlek / Exakt px | reglage + sifferfält | 6–72 | `…FontSize` / override | EB:1210-1222 | 2 |
| 9 | Textroller | Vikt | rullgardin | `FONT_WEIGHTS` | `…FontWeight` | EB:1224-1234 | 2 |
| 10 | Textroller | Färg (+ "auto") | färgväljare + hex | – | `…Color` | EB:1236-1248 | 2 |
| 11 | Textroller | Kursiv | knapp | – | `descFontStyle`/`pageDescFontStyle` / override | EB:1250-1261 | 2 |
| 12 | Textroller | Radhöjd | reglage | 0.8–2.4 | override `lineHeight` | EB:1263-1273 | 3 |
| 13 | Textroller | Tecken (px) | reglage | −3–12 px | override `letterSpacing` | EB:1275-1285 | 3 |
| 14 | Produktnamn | Skiftläge | segment | Som skrivet / ABC / Abc | `productNameTransform` | EB:1294-1317 | 2 |
| 15 | Produktnamn, Pris | Tecken (em) | reglage | 0–0.20 em | `productNameSpacing` / `priceLetterSpacing` | EB:1321-1331 | 2 |
| 16 | Beskrivning | Opacitet | reglage | 30–100 % | `descOpacity` | EB:1333-1343 | 2 |
| 17 | Textroller, bild, kort | Rensa åsidosättning · återgå till global | knapp | – | `clearOverride` | EB:1350-1358, 1538-1546, 1894-1902 | 3 |
| 18 | Produktroller | Visa den här produkten som rad/kort → | länkknapp | – | `productFormats[radId]` | CT:162-206; EditorInspector.jsx:486-488 | 3 |
| 19 | Sidtexter, logga, avdelare | Position (← → ↑ ↓, ↔/↕ Centrera, Återställ till mall) | knappar | 1 px per steg | override `dx`/`dy` | CT:94-155 | 2 |
| 20 | Produktbild | Storlek (tabell) | reglage | 24–140 px | `productImageSize` | EB:1441-1450 | 2 |
| 21 | Produktbild | Storlek (bilder, Alla) | reglage | 1–6 (= 7 − per rad) | `cardsPerRow` | EB:1459-1471 | 2 |
| 22 | Produktbild | Storlek (bilder, Bara detta) | segment | Normal / Stor / Full | override `gridColumn` | EB:1451-1458 | 3 |
| 23 | Produktbild | Förhållande | segment | 1:1 / 3:4 / 4:3 / 16:9 | `productImageRatio` / override `aspectRatio` | EB:1476-1489 | 2 |
| 24 | Produktbild | Fokus X | reglage | 0–100 | `productImageFocalX` / override `objectPosition` | EB:1491-1499 | 2 |
| 25 | Produktbild | Fokus Y | reglage | 0–100 | `productImageFocalY` / override | EB:1500-1508 | 2 |
| 26 | Produktbild | Behandling ▸ Opacitet | reglage | 0–100 % | override `opacity` | EB:1513-1521 | 3 |
| 27 | Produktbild | Behandling ▸ Färg | popup | True, B&W, Sepia, Warm, Cool, Noir + 4 reglage | override `imgColor` | EB:1522-1533; ICC | 4 |
| 28 | Produktkort | Storlek | segment | Normal / Stor / Full | override `gridColumn` | EB:1821-1824 | 2* |
| 29 | Produktkort | Produkttexter | som #2 | – | – | EB:1826 | 3* |
| 30 | Produktkort | Kortets delar (Kicker, Linje) | växlar | – | `cardEyebrow`/`cardRule` | EB:1828 | 2* |
| 31 | Produktkort | Linje kring korten | segment | Ram / Linje under / Ingen | `tableBorderStyle` | EB:1840-1853 | 2* |
| 32 | Produktkort | Fyllning | färgväljare | – | `cardFillColor` / override `backgroundColor` | EB:1855-1862 | 2* |
| 33 | Produktkort | Kantlinje | färgväljare | – | `cardBorderColor` / override `border` | EB:1864-1871 | 2* |
| 34 | Produktkort | Radie | reglage | 0–32 | `cardRadius` / override | EB:1873-1881 | 2* |
| 35 | Produktkort | Utfyllnad | reglage | 0–40 | `cardPadding` / override | EB:1883-1891 | 2* |
| 36 | Linje under namnet | FÄRG | färgväljare | – | `cardRuleColor` / override `background` | PB:323-329 | 2 |
| 37 | Linje under namnet | TJOCKLEK | reglage | 1–8 | `cardRuleThickness` / `height` | PB:330-336 | 2 |
| 38 | Linje under namnet | LÄNGD | reglage | 8–200 | `cardRuleLength` / `width` | PB:337-343 | 2 |
| 39 | Linje under namnet | Opacitet | reglage | 10–100 % | `cardRuleOpacity` / `opacity` | PB:344-350 | 2 |
| 40 | Omslagslogga | Använd en annan logga… / Ersätt logga… | knapp | – | override `imgSrc` | EB:1574-1577 | 2 |
| 41 | Omslagslogga | Skala | reglage | 50–220 % | override `logoScale` | EB:1580-1588 | 2 |
| 42 | Omslagslogga | Loggans färg | segment | Som mallen / Ljus / Mörk | override `logoTone` | EB:1592-1606 | 2 |
| 43 | Omslagslogga | Återställ · använd varumärkeslogga | knapp | – | `clearOverride` | EB:1609-1617 | 2 |
| 44 | Avdelare (omslag) | FORM | miniatyrval | Hairline, Tapered, Dot, Beads, Dashed, Double, Diamond | `coverAccent` (alltid katalogbrett) | PB:237-261 | 2 |
| 45 | Avdelare | FÄRG | färgväljare + hex | – | `dividerColor` / override `ruleColor` | PB:262-268 | 2 |
| 46 | Avdelare | TJOCKLEK | reglage | 1–8 | `dividerThickness` / `ruleThickness` | PB:269-275 | 2 |
| 47 | Avdelare | LÄNGD | reglage | 16–800 | `dividerLength` / `ruleWidth` | PB:276-282 | 2 |
| 48 | Sidhuvud (alla sidor) | Visa | växel | – | `showHeader` | PB:87 | 2 |
| 49 | Sidhuvud | Logga | växel | – | `headerLogoEnabled` | PB:88 | 2 |
| 50 | Sidhuvud | Justera | segment | ◧ ▣ ◨ ⇿ | `headerLayout` | PB:92-94 | 2 |
| 51 | Sidhuvud | Logga (position) | segment | ◧ / ◨ | `headerLogoPosition` | PB:99-106 | 2 |
| 52 | Sidhuvud | Textfärg | färgväljare | – | `pageHeaderColor` | PB:107-108 | 2 |
| 53 | Sidhuvud | Linje | växel | – | `headerRule` | PB:110 | 2 |
| 54 | Sidhuvud | Linjefärg | färgväljare | – | `headerRuleColor` | PB:111-114 | 2 |
| 55 | Sidhuvud | Höjd | reglage | 12–72 | `headerHeight` | PB:116-117 | 2 |
| 56 | Sidhuvud | Förskjutning | reglage | 0–40 | `headerOffset` | PB:118-119 | 2 |
| 57 | Sidfot (alla sidor) | Visa | växel | – | `showFooter` | PB:133 | 2 |
| 58 | Sidfot | Justera | segment | ◧ ▣ ◨ | `footerLayout` | PB:137-138 | 2 |
| 59 | Sidfot | Textfärg | färgväljare | – | `pageFooterColor` | PB:139-140 | 2 |
| 60 | Sidfot | Linje | växel | – | `footerRule` | PB:142 | 2 |
| 61 | Sidfot | Linjefärg | färgväljare | – | `footerRuleColor` | PB:143-146 | 2 |
| 62 | Sidfot | Höjd | reglage | 12–72 | `footerHeight` | PB:148-149 | 2 |
| 63 | Sidfot | Förskjutning | reglage | 0–40 | `footerOffset` | PB:150-151 | 2 |
| 64 | Sidnummer (alla sidor) | Visa | växel | – | `showPageNumbers` | PB:165 | 2 |
| 65 | Sidnummer | Position | segment | nere vänster / mitten / höger | `pageNumberPosition` | PB:167-173 | 2 |
| 66 | Sidnummer | Format | segment | 1 / —1— / 1/5 | `pageNumberFormat` | PB:174-180 | 2 |
| 67 | Sidnummer | Förskjutning | reglage | 0–40 | `pageNumberOffset` | PB:181-182 | 2 |
| 68 | Sidnummer | Textfärg | färgväljare | – | `pageNumberColor` | PB:184-185 | 2 |
| 69 | Färgprickar-block | Visa | växel | – | `colorDotsEnabled` | CVP:69-79 | 2 |
| 70 | Färgprickar-block | Visa som | segment | Prickar / Med namn / Text | `colorVariantsDisplay` | CVP:102-111 | 2 |
| 71 | Färgprickar-block | Form | segment | ● Dots / ■ Squares | `colorDotsShape` | CVP:116-121 | 2 |
| 72 | Färgprickar-block | Storlek | reglage | 7–20 | `colorDotsSize` | CVP:122-128 | 2 |
| 73 | Färgprickar-block | Placering | rullgardin | Under text / Under bild | `colorDotsPlacement` | CVP:132-140 | 2 |
| 74 | Färgprickar-block | Namn | segment | Under / Över | `colorVariantsLabelPos` | CVP:147-157 | 2 |
| 75 | Färgprickar-block | Justering | segment | Auto / Vänster / Centrera | `colorVariantsAlign` | CVP:159-168 | 2 |
| 76 | Färgprickar-block | Max antal | reglage | 0–14 (0 = alla) | `colorVariantsMax` | CVP:172-179 | 2 |
| 77 | Färgprickar-block | Avstånd | reglage | 2–16 | `colorVariantsGap` | CVP:184-192 | 2 |
| 78 | Färgprickar-block | Rubrik (+ Text) | växel + text | – | `colorVariantsHeadingEnabled`/`…Text` | CVP:195-207 | 2 |
| 79 | Tillbehörsblock | "Show" | växel | – | `accessoriesEnabled` | ADP:43-44 | 2 |
| 80 | Tillbehörsblock | "Show as" | segment | Rows / Mini cards / Mini table | `accessoriesDisplay` | ADP:48-54 | 2 |
| 81 | Tillbehörsblock | "Only under parent" | växel | – | `accessoriesHideFromFlow` | ADP:55-56 | 2 |
| 82 | Tillbehörsblock | "Heading" (+ "Text") | växel + text | – | `accessoriesHeadingEnabled`/`…Text` | ADP:60-66 | 2 |
| 83 | Tillbehörsblock | "Fields" | kryssrutor | per kolumn | `accessoriesFields` | ADP:70-84 | 2 |
| 84 | Fri text | Typsnitt | rullgardin | – | element `fontFamily` (`updateElement`) | EB:488-491 | 2 |
| 85 | Fri text | Storlek | reglage | 8–96 | `fontSize` | EB:492 | 2 |
| 86 | Fri text | Vikt | rullgardin | – | `fontWeight` | EB:493-496 | 2 |
| 87 | Fri text | Justera | segment | L / C / R | `textAlign` | EB:497-502 | 2 |
| 88 | Fri text | Färg | färgväljare | – | `color` | EB:503 | 2 |
| 89 | Fri form | Fyllning | färgväljare | – | `fill` | EB:509 | 2 |
| 90 | Fri form | Kantlinje | reglage | 0–12 | `strokeWidth` | EB:510 | 2 |
| 91 | Fri form | Linje (färg) | färgväljare | – | `stroke` | EB:511 | 2 |
| 92 | Fri form | Radie | reglage | 0–60 | `borderRadius` | EB:512 | 2 |
| 93 | Fri bild | Foto | bildväljare | – | `src` | EB:518 | 2 |
| 94 | Fritt objekt | Lager | segment | Framför / Bakom | `layer` | EB:527-536 | 2 |
| 95 | Fritt objekt | Bredd | reglage | 1–1300 | `width` | EB:545 | 2 |
| 96 | Fritt objekt | Höjd | reglage | 1–900 | `height` | EB:546 | 2 |
| 97 | Fritt objekt | Position (pilar, ↔/↕ Centrera) | knappar | – | `x`/`y` | CT:416-471 | 2 |
| 98 | 2+ fria objekt | Ordna ▸ justera (6 riktningar) | ikonknappar | – | `updateElement` | AP:59-64 | 2 |
| 99 | 2+ fria objekt | Fördela (Horisontellt/Vertikalt, Jämnt mellanrum) | segment + knapp | – | `updateElement` | AP:81-88 | 2 |
| 100 | 2+ fria objekt | Mellanrum | fält | – | `updateElement` | AP:93 | 2 |
| 101 | Fritt objekt (högerklick) | Centrera H/V, Distribuera jämnt, Justera vänster/överkant, Flytta fram/bak | snabbmeny | – | `updateElement`/`moveElement` | CP:990-1030 | 2 |

\* Produktkortet går enligt koden knappt att markera med musen eftersom kortnoden täcks av sina barn (EB:1735-1739). I praktiken nås det via smulorna i inspektorns rubrikrad, så räkna med ett klick till.

Ett fritt objekt skapas först med + Lägg till ▸ typ (2 klick). Klickantalen i tabellen räknas från ett redan skapat objekt.

## (1) Antal kontroller per räckvidd (= antal rader ovan)
- **Hela katalogen: 47**, varav 43 på dator (Mall 14, Varumärke 10, Layout 11, Filter ▸ Produktinfo 8) och 4 på mobil.
- **Sidtyp: 71**, varav Produktsidor 50 och specialsidorna 21.
- **Kapitel: 14.** Bara nr 12 och 13 gäller ett enskilt kapitel, och Presentation när kapitlet har en egen form. Övriga gäller per nivå i hela katalogen.
- **Markerat element: 101.** Textroller 19, produktbild 8, produktkort 8, linje under namnet 4, logga 4, avdelare 4, sidhuvud 9, sidfot 7, sidnummer 5, färgprickar 10, tillbehör 5, fria objekt 18.
- **Totalt 233 rader.** Klustrade rader (till exempel "Delar på sidan" med 8 växlar) räknas som en.

## (2) Kontroller som finns på flera ställen
- **Ton Ljus/Mörk:** Design ▾ (TC:338) och Rot ▸ Mall (TLT:143). Det är samma `setCatalogTone`.
- **Design ▾ Mall/Varumärke/Layout** är bara dörrar till rotens sektioner (TC:330-337). De har inga egna kontroller.
- **Tabell/Bilder, Upplägg och Visa kolumnrubriker:** Rot ▸ Layout, Produktsidor ▸ Layout och mobilens Utseende (MAS:301-338). Samma `LayoutModeToggle` på dator.
- **Kolumnrubriker i tabell (`tableHeaderHidden`):** Layout "Visa kolumnrubriker" (LMT:76) och Filter ▾ ▸ Produktinfo "Dölj kolumnrubriker" (CF:656). Samma nyckel med omvänd logik.
- **Färger Mallens/Varumärkets:** Rot ▸ Mall (TLT) och Rot ▸ Varumärke (BK:78-82).
- **Varumärkets logga (`brandLogo`):** Varumärke ▸ Logotyp (BLP) och omslagets Logga-väljare (EB:370-395). Loggans eget val (LogoBody) är en override per element och alltså en annan nyckel.
- **Sidhuvud/Sidfot/Sidnummer på/av:** Layout ▸ Delar på sidan, Produktsidor ▸ Delar på sidan och "Visa" i respektive elements panel (PB:87/133/165).
- **Kicker och Linje under namnet (`cardEyebrow`/`cardRule`):** Produktsidor ▸ Delar på sidan, Kortets delar i produkttext och Kortets delar i produktkortet.
- **Kapitelrubrik på/av:** Delar på sidan, Gruppera efter ▸ "Rubrik" och kapitlets "Dölj alla huvudkategorirubriker".
- **Kapitelbild på/av (`showPrimaryImage`):** Delar på sidan, Gruppera efter ▸ "Img" och kapitlets "Visa bild".
- **Färgprickar:** Produktsidor ▸ Färgprickar (5 kontroller) och färgprickblocket (10 kontroller, varav de 5 första är samma). Dessutom Delar på sidan.
- **Tillbehör:** Produktsidor ▸ Tillbehör (3) och tillbehörsblocket (5, varav 3 samma).
- **Textstorlek (`cardTextScale`):** Layout ▸ Textstorlek, Produktsidor ▸ Produkttexter, produkttextens Produkttexter och Produktkortet. Fyra ställen.
- **Bildförhållande och fokus:** Produktsidor ▸ Bilder (rullgardin med 5 val, Fokuspunkt X/Y) och produktbildens panel (4 knappar, Fokus X/Y). Samma ds-nycklar, men olika antal val.
- **Bildstorlek:** Produktsidor ▸ Bilder Hjälte/Produkt (`productImageSize`, 20–300) och produktbildens Storlek i tabell (24–140). I bildläget skriver produktbildens Storlek `cardsPerRow`, alltså samma sak som Per rad.
- **Kortstorlek Normal/Stor/Full:** produktnamn (Bara detta), produktbild (Bara detta, bildläge) och produktkortet.
- **`tableBorderStyle`:** Produktsidor ▸ Tabellfärger ▸ Kant och Produktkort ▸ Linje kring korten. Etiketterna skiljer sig (Celler/Rows/Ingen mot Ram/Linje under/Ingen).
- **Fältordning:** Produktsidor ▸ Layout och högerklick på ett fält (CP:484-487).
- **Bildfärg:** omslagets Färg (per sida, eller katalogbrett med "All pages") och produktbildens Behandling ▸ Färg (per bild). Samma popup (ICC).

## (3) Kontroller som bara syns under vissa villkor
- **Ton:** bara när `templateId` är en inbyggd mall (TLT:34-35).
- **Utseende, Färger och Typsnitt (Mallens/Varumärkets):** kräver `brandLookAvailable`. BrandKit visar växeln bara om det finns varumärkesfärger, en mall och färger med roller. Annars visas knappen "Använd mina färger i katalogen".
- **Upplägg (dispositioner):** bara i läget Bilder. Två av sju är spärrade ("kommer snart").
- **Visa kolumnrubriker / Dölj kolumnrubriker:** bara Tabell. **Dölj fältetiketter:** bara när det inte är tabell.
- **Per rad, Täthet och Fältordning:** bara Bilder. Etiketter och Framhävd kräver dessutom per rad > 1. Var N:e kräver Framhävd = Var N:e. Fältordning "Egen" syns först efter att man dragit ett fält.
- **Miljöbild:** döljs vid 1 per rad. Undervalen syns när den är på, och URL bara vid Egen.
- **Färgprickar:** Form, Storlek och Avstånd syns inte i läget Text. Namn (Under/Över) syns bara i Med namn.
- **Bilder-gruppen:** Förhållande, Bakgrund, Skugga, Fokuspunkt och Utfallande syns bara i renderarna kort och rutnät. Reglagets namn och intervall byts (Hjälte 60–300 mot Produkt 20–120, Kolumn mot Kategori).
- **Avstånd:** Radavstånd, Kolumnavstånd och Lås till marginal bara i kort och rutnät, och reglagen är spärrade när de är låsta. Bild→text i kort, rutnät och uppslag (1 per rad).
- **Temachips för tabellen:** bara i tabell. Gruppen heter då "Tabellens utseende · namn", annars "Tabellfärger".
- **Delar på sidan:** Kapitelrubrik och Kapitelbild kräver gruppering, och Kapitelbild kräver att Kapitelrubrik är på. Överrad och Linje under namnet syns bara i renderaren `grid`.
- **Kortets delar:** bara i `grid` och Alla. **Linje kring korten:** bara i `cards` och Alla.
- **Textroller:**
  - Produkttexter syns bara på de 4 produkttextrollerna.
  - Radhöjd och Tecken (px) syns bara i Bara detta.
  - Storlekssteg S/M/L syns bara för sidtexter i Bara detta.
  - Skiftläge syns bara för produktnamn i Alla.
  - Tecken (em) syns för namn och pris i Alla.
  - Opacitet syns bara för beskrivning i Alla.
  - Kursiv syns i Alla bara för beskrivning och sidbeskrivning.
  - Kortstorlek på namnet syns bara i Bara detta.
- **Produktbild:** Storlek byter form (tabell: px; bilder + Alla: per rad; bilder + Bara detta: Normal/Stor/Full). Opacitet och Färg syns bara i Bara detta.
- **Räckviddssegmentet Alla/Bara detta** döljs för kapitel, logga, sidor, tillbehör, färgprickar, fria objekt och sidhuvud/sidfot/sidnummer (EditorInspector.jsx:185).
- **Visa produkten som rad/kort:** bara i Bara detta, eller när produkten redan är ett undantag.
- **Kapitel:**
  - Helsida är spärrad i tabell.
  - Tunna kapitel syns bara för huvudkategori i kortrenderarna och bara med Överlägg, Banner eller Redaktionell.
  - Visa bild är spärrad för de bildlösa stilarna Regel, Numrerad och Redaktionell.
  - BG syns bara när bandet målas.
  - Gör kapitlet mer syns bara på huvudkategori och när det finns kandidater.
  - Hela sektionen visas som syns bara när sektionen har produkter.
- **Specialsidor:**
  - Listan i Omslagsstil/Layout beror på sidtypen.
  - Placering och Ram finns bara på framsidan, och Ram bara när den effektiva omslagsstilen är type-led.
  - Foto finns inte på innehållssidan.
  - Färg, Utsnitt och Zooma syns bara när det finns en bild.
  - Mörka bilden finns bara på fram- och baksida med bild.
  - Logga och Kontakt finns bara på fram- och baksida, och Logga ▸ Visa bara när det finns en logga.
  - Titel-växeln finns bara på framsidan, och Underkategorier och Sidnummer bara på innehållssidan.
- **Bildfärg-popupen:** "All pages" finns bara på specialsidor och visar då bara förvalen True/B&W/Warm/Noir (de som har ett katalogvärde). Finreglagen syns bara i "This image".
- **Sidhuvud/sidfot:** Logga-position syns bara när loggan är på, och Linjefärg bara när linjen är på. "Sidhuvud & nr" syns bara när någon av de tre delarna är på.
- **Fria objekt:** kontrollerna beror på typen (text, form eller bild). Linjefärg syns bara när kantlinjen är > 0. Radie finns inte på cirkel. Ordna syns bara vid 2+ markerade fria objekt.
- **Filter ▾ ▸ Produktinfo:** etikettstilen syns bara i renderaren `cards` och när etiketterna visas. Storlek, Fet och Färg syns bara med Stil = Egen. "Show image column titles" syns bara i tabell när det finns en bildkolumn.

## (4) Det jag inte kunde avgöra eller lät bli
- **Den äldre sidredigeraren** (PreviewToolbar med `editingPageId`, ShapeInspector, CanvasContextMenu) är inte räknad. Den har bakgrundsbild med Fyll/Hela bilden, Zooma 50–300 och Genomskinlighet, genomskinlighet per element, justera mot sidan, lagerordning, textformat och formens panel.
  - Den öppnas via `handleEditPage` bara för specialsidor som inte redigeras direkt på sidan: varumärkes- eller kollektionssida med gamla element, en manuell innehållssida och andra fria sidtyper (DocumentPreview.jsx:791-796, 1164-1170).
  - `focusStyleSection('page-…')` öppnar den också (CP:775-789). Vem som anropar med de målen är inte verifierat.
- **TemplatesGallery (`?new=1`, CP:1634-1645)**: jag hittade ingen länk dit i appen och har inte inventerat dess kontroller. **SaveAsTemplateModal** har jag inte läst.
- **Skapa från inspiration:** jag läste bara början av nyckellistan (DesignInspector.jsx:124-138). Hela listan är inte verifierad.
- **Klickantalen** är uppskattade ur koden. De utfällbara grupperna (InspFold, Produkttexter, Etikett) minns sitt öppna läge (`useUiPrefsStore.inspectorOpenSections`), så det kan vara ett klick färre. Design ▾ öppnas också vid hover. Ett avslaget sidhuvud eller en avslagen sidfot nås via namnet i "Delar på sidan" (`showAndSelect`), vilket ger ungefär 2–3 klick.
- **Medvetet uteslutet som innehåll eller urval:**
  - alla textfält (rubriker, brödtext, sidhuvud- och sidfotstext, kontaktuppgifter)
  - "Visas i blocket / Lägg till uppgift" i kontaktblocket (CT:323-411)
  - Ersätt bild…
  - Gruppera efter-kolumnerna och Kapitlens ordning (LP:222-327)
  - "En ruta för antal på varje produkt" (CF:681-692)
  - kolumnnamn och kolumnval i Filter
  - CustomThemeEditor (`components/layout/Navigation.jsx:194`), som skriver appens tema och inte katalogen
- **Hårdkodad engelska i UI:t:** hela AccessoryDisplayPanel, ImageColorControl ("Color", "This image", "All pages", "Preset", reglagens namn, "Reset to template"), "Show image column titles", "Reset to white", "Rows", "● Dots / ■ Squares", "Name: X / NAME X", "Solid (fill frame) / Transparent (cutouts)", "1:1 Square…", "Mallens standard"-raden ("reset") och "Premium"-etiketten med "Free preview…".
- **Specen** `/Users/calpa/Developer/Produlog/specs/mall-verktyg-paritet-2026-08-28.md` har inaktuella radnummer. Hålen A–K som den listar har nu kontroller i koden:
  - Skiftläge (EB:1294) och Tecken em (EB:1321)
  - Opacitet (EB:1333)
  - Kicker och Linje (EB:1755-1756)
  - Ram (EB:251)
  - Placering (EB:231)
  - "All pages" för `coverImageTreatment` (ICC:97-111)
  - Accent (DSP:244)
  - type-led, band-bottom och frame (PLY:47-49)
  - Sektion har vidgats till 0–60 (DSP:205)
- **Nycklar utan kontroll:** jag har inte jämfört `defaultDocumentStyles` (`/Users/calpa/Developer/Produlog/src/data/catalogDefaults.js:155`) eller alla mallnycklar i `/Users/calpa/Developer/Produlog/src/data/catalogTemplates.js` mot tabellen. Vilka ds-nycklar som i dag saknar kontroll är alltså inte verifierat.
