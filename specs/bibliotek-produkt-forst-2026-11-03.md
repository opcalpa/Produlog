# Bilder: produkt först — formbeslutet (2026-11-03, Fable)

Kortet `lib-product-first` sa "formbeslut, inte bugg". Det här är beslutet. Mätt i prod
(getprodulog.com, Maja-demot) och i koden samma förmiddag. Byggkorten står i §6; Opus kör dem.

## 0. Domen i fem rader

1. **Bilder-sidan svarar i dag på fel fråga.** Den visar var filerna ligger (mappar, roller,
   täckning i procent). Hon kommer dit med en annan fråga: *har varje produkt rätt bild?*
2. **Svaret finns redan i datat.** Varje bild bär `tags.skus`; tabellen löser huvudbild per
   produkt och roll genom `resolveHeroImage`. Produkt-först är en ny VY över samma träd, ingen
   ny datamodell. Skyddsräcke 1 håller: mappvyn, rollerna och täckningsvyn finns kvar.
3. **Täckningsvyn är redan produkt-först, fast som en utvecklarpanel.** "8/8 SKU fullt täckta ·
   Roller härledda från ditt bibliotek" blir "78 produkter · 6 saknar bild" med bilderna synliga.
   Den nya vyn ersätter täckningens plats i växlaren; täckning per roll blir en textlänk.
4. **En handling promotas: släpp bilderna på produkterna.** Filnamn med SKU hamnar rätt av sig
   själva, resten släpper hon på raden. Ingen AI-fråga på vägen: produkten är redan känd.
5. **Tre saker faller på vägen och får egna kort:** mallmapparna seedas i onödan (ingen kod
   beror på deras id:n), en butiks "Fler bilder"-lista blir EN trasig bild i biblioteket
   (`mirrorCsvImages.js:12` testar hela cellen som en adress), och auto-länkning matchar SKU:er
   på två tecken (`autoLinkImages.js:108`).

## 1. Mätt

**Förstavyn i dag (Maja, /demo/images):** rubrikrad med ROLLER · NY MAPP · tre vyer; filterrad
med sök · "Alla roller" · PAPPERSKORG; sedan ett block "Bildbibliotek" med *Ladda upp bilder*
(promotad), *Hitta gratis miljöbilder · mood & bg*, en släpp-hint, och två mappkort
("Products 24 bilder 8 produkter", "Lifestyle 3 bilder"). För ett nytt konto: "Templates
(example folders)" med fyra tomma mappar. Inte en enda produkt syns.

**Täckning i dag:** "8/8 SKU FULLT TÄCKTA", två staplar (Huvudbild 100 %, Detalj 100 %),
raden "Roller härledda från ditt bibliotek. Lägg till en bildkolumn i produkttabellen för att
spåra specifika roller", knappen ENDAST LUCKOR, texten "Alla spårade bilder finns på plats."
Rätt information, fel form: inga bilder, procent i stället för produkter.

**Datat:** demovarumärkena har 3 bilder per SKU (`main`, `detail`, `lifestyle`) i mappen
Products och 3 varumärkesbilder utan SKU och *utan roll* i Lifestyle. En butiksimport lägger
bilderna i "Auto-imported/<kolumnnamn>" med rollen från kolumnen (`imageRole`, annars `main`).
Huvudbild = uttryckligt val i `imageSelections`, annars senast tillagda (`pickHero`).
Papperskorgen filtreras av `liveImagesOf`. Produktens nyckel är SKU-kolumnen (`SKU_PATTERNS`);
utan SKU-kolumn visar tabellcellen "—", och inget kan kopplas.

**Beroenden på seedade mapp-id:n** (`_templates`, `produktbilder`, `webshop`, `katalogmaterial`,
`bakgrunder`, `logos`): inga. Träffarna i `imageAnalyzer.js` är ordlistor för filnamn, inte id.
Pixabay och uppladdning går via `ensureFolder` på NAMN ("Uploads", "Catalog Assets").

**Två kodfynd under mätningen:**
- `mirrorCsvImages.js:12` `URL_RE = /^https?:\/\/\S+$/` testar hela cellen. En kommaseparerad
  lista utan mellanslag passerar som EN adress → en bild med trasig `src`. Tabellen splittar
  (`imageUrlsOf`), biblioteket inte. Hypotes, mäts i Chrome med en Goatlane-rad.
- `autoLinkImages.js:108` godtar SKU:er på två tecken (`n.length >= 2`); specen 2026-11-01
  mätte att det matchar nästan allt.

## 2. Formen: vyn "Produkter"

Standardvy i Bilder (`imageViewMode: 'products'`). Växlaren blir **Produkter | Mappar**.

**Huvudrad:** `78 produkter · 6 saknar bild` · växel *Visa bara de som saknar bild* (ersätter
ENDAST LUCKOR) · textlänk *Täckning per bildroll* (öppnar dagens CoverageView, bara när tabellen
har ≥ 2 bildkolumner, annars säger den inget nytt).

**Produktrad** (en per rad i tabellen, samma ordning, dolda rader dolda):
- Vänster: namn (en rad, klipps), SKU i liten text under.
- Mitten: bildremsa, 56 px rutor, i ordningen huvudbild först, sedan senast tillagda. Huvudbilden
  har etiketten *Huvudbild* under sig (ord, inte en stjärna). Varje ruta bär en rollchip
  (*Detalj*, *Miljöbild* …) som är klickbar och öppnar dagens `RoleSelect`. Rollen kommer från
  modellen eller filnamnet; chipen är där hon RÄTTAR, aldrig där hon måste välja.
- Höger: *+ Lägg till* (text, inte knapp) → fil, klistra in adress, eller välj ur biblioteket;
  samma tre vägar som tabellcellen (`ImageLibraryCell`), samma kod.
- Rad utan bild: remsan visar en tom ruta med texten *Ingen bild än* i grått. Ingen röd prick,
  ingen procent: räknaren i huvudraden är hälsoraden.
- Klick på en bild: markera som huvudbild (ett klick, kvitto *Huvudbild för Lina Bedlinen Set*
  på notisraden) eller öppna förhandsvisning (dagens `ImagePreviewModal`) via dubbelklick.
  Enkelklick = huvudbild, eftersom det är den handling hon gör oftast efter en butiksimport.

**Varumärkets bilder** (sektion sist): alla levande bilder utan SKU (miljö, logotyp, bakgrund,
Pixabay) som en remsa med rubriken *Bilder utan produkt · 3* och viskningen *Hitta gratis
miljöbilder*. Det är vad katalogens tillgångspanel läser.

**Släpp:**
- På en produktrad: bilden hamnar på den produkten. SKU är känd, så ingen AI-dialog. Rollen:
  första bilden för produkten → `main`, annars `analyzeImage(filnamn)` → annars `detail`.
  Mappen: samma mapp som produktens befintliga bilder, annars "Uploads" (`ensureFolder`).
- På ytan utanför raderna (hela listan är släppyta): filnamn som bär en SKU hamnar på rätt
  produkt (`matchImagesToSkus`, skärpt till ≥ 3 tecken och tokengräns), resten hamnar i
  "Uploads" utan produkt och räknas i kvittot: *12 bilder hamnade på 9 produkter · 3 kunde
  inte kopplas, de ligger under Bilder utan produkt.*
- Under drag visas raden hon är över med texten *Släpp här: bilden hamnar på {namn}*.

**Tomt bibliotek + produkter finns:** vyn visar raderna (alla "Ingen bild än") och EN promotad
yta ovanför: *Släpp dina produktbilder här* · *Filnamn med SKU hamnar på rätt produkt av sig
själva. Resten lägger du på raden.* Ingen "Templates (example folders)".

**Ingen SKU-kolumn:** raderna visas med de adresser cellerna bär (samma som tabellen), inget
går att släppa, och huvudraden säger varför med vägen vidare: *Produkterna har inget SKU-nummer
att koppla bilder till.* + länk *Bygg SKU:er av kolumner* (SKU-byggaren finns under Ordna).

**Inga produkter alls:** *Läs in dina produkter först, så visas de här med sina bilder.* + länk
till Tabeller. Inte en uppladdningsyta: bilder utan produkter är mappar, och det är Avancerat.

## 3. Vyn "Mappar"

Dagens FolderView oförändrad, med ROLLER och NY MAPP flyttade hit (de hör till mappar och
roller, inte till produkter). Tabellvyn (TableView.jsx, mappar som rader) stannar som
undervy i Mappar. Sök och rollfilter stannar i Mappar. Papperskorgen nås från båda.

## 4. Grindarna

**WOW-grinden.** EN promotad handling: släpp bilder på produkterna (ytan ovanför listan när
någon produkt saknar bild; ingen alls när alla har bild, listan ÄR resultatet). Allt annat
viskar: *+ Lägg till* som text på raden, *Hitta gratis miljöbilder* som textlänk sist,
Mappar som andra läge i växlaren, täckning per roll som textlänk bakom ett tillstånd.
**Ersätter:** blocket "Bildbibliotek" (Ladda upp bilder · Hitta gratis miljöbilder · släpp-hint)
och mappkorten på förstavyn, som flyttar till Mappar. ROLLER och NY MAPP lämnar rubrikraden.

**PLG-grinden.** Post i `capabilities.js`: `id: 'drop-images-on-products'`, slot
`AFTER_IMPORT`, gest *Släpp dina bilder på produkterna som saknar en*, tillstånd
`rows.length > 0 && missingImageCount > 0 && milestones.firstImageAddedAt == null`, mätning
`plg_card {capability:'drop-images-on-products', action}` + ett nytt `ACTIVATION.IMAGE_ADDED`
som `addImages`/`addLinkedImage` skjuter en gång per konto. Ytan som bär den: hälsoradens
"2 saknar bild" i tabellen leder till Bilder › Produkter med filtret på, i stället för bara
till tabellfiltret.

**Skyddsräcke 1.** Allt skrivs via befintliga store-actions (`addImages`, `addLinkedImage`,
`setImageSelection`, `updateImageTags`, `autoLinkImagesBySku`). Ingen ny modell, ingen parallell
renderare. Mappar, roller, täckning finns kvar.

## 5. Copy (sv · en)

Produkter · Products | Mappar · Folders | `{0} produkter · {1} saknar bild` · `{0} products · {1}
without an image` | Visa bara de som saknar bild · Only products without an image | Täckning per
bildroll · Coverage by image role | Huvudbild · Main image | + Lägg till · + Add | Ingen bild än
· No image yet | Bilder utan produkt · {0} · Images without a product · {0} | Släpp här: bilden
hamnar på {0} · Drop here: the image goes on {0} | Släpp dina produktbilder här · Drop your
product images here | Filnamn med SKU hamnar på rätt produkt av sig själva. Resten lägger du på
raden. · File names with a SKU land on the right product by themselves. The rest you add on the
row. | Huvudbild för {0} · Main image for {0} | `{0} bilder hamnade på {1} produkter` · `{0}
images landed on {1} products` | `{0} kunde inte kopplas, de ligger under Bilder utan produkt` ·
`{0} could not be matched, they are under Images without a product` | Produkterna har inget
SKU-nummer att koppla bilder till. · Your products have no SKU to attach images to. | Bygg SKU:er
av kolumner · Build SKUs from columns | Läs in dina produkter först, så visas de här med sina
bilder. · Import your products first, and they show up here with their images.

## 6. Byggkort, i ordning (Opus)

1. `lib-products-view` — vyn, läsdelen: rader, remsa, huvudbild-etikett, rollchip (läs),
   varumärkets bilder, huvudrad med räknare och filter, växlaren Produkter | Mappar, default
   `'products'`, ROLLER/NY MAPP till Mappar, CoverageView bakom textlänk. Tomma lägen (tre).
2. `lib-products-view-add` — skrivdelen: + Lägg till (tre vägar), släpp på rad, släpp på yta
   med filnamnsplacering, enkelklick = huvudbild, rollchip klickbar, kvitton. PLG-posten,
   `ACTIVATION.IMAGE_ADDED`, hälsoradens länk.
3. `lib-mirror-url-list` — mät först: Goatlane-rad med "Fler bilder" → biblioteket.
4. `lib-no-template-seed` — `defaultFolders` seedas inte för ett tomt bibliotek.
5. `lib-autolink-short-sku` — ≥ 3 tecken och tokengräns.

Inte i något kort: ångra i biblioteket (tabellens undoBus täcker inte bildstoret; eget beslut),
mobil (ingen mätning), inspektorns bildremsa (samma komponent kan återanvändas i
`DataRowInspector`, men först när vyn finns och är mätt). Hjälprutan `ImageLibraryGuide`
beskriver mappar och roller; den skrivs om i kort 1 så den säger *produkter först, mappar
under Avancerat*.
