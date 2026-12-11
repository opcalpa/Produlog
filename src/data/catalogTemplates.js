// .js-ändelsen är INTE valfri: evals-harnessen kör under rå Node-ESM som inte
// löser ändelselösa importer (Vite gör det). Utan den dog `npm run template:dna`
// — grind 2 i mallfabriken — tyst i tre dygn från 6881b7f (2026-08-26).
import { furnitureColor } from '../utils/contrast.js';
/**
 * Premium Catalog Templates — Reverse-engineered from 19 reference catalogs.
 * 7 archetypes, each setting full per-role typography + layout + spacing.
 *
 * `cardFields` (valfritt): mallens EGET val av vilka textfält kortet visar,
 * uttryckt semantiskt ('name' | 'price' | 'description' | 'sku') eftersom
 * kolumnerna heter olika i varje katalog. Vid ett uttryckligt mallbyte skrivs
 * det in i Product info-kryssrutorna (lib/templateCardFields.js), så mallens
 * utseende ALLTID går att spåra i panelens inställningar — en användare ska
 * kunna bygga exakt samma katalog för hand. Utelämnad = mallen har ingen åsikt
 * och rör inte användarens val.
 *
 * Bild-, färg- och tillbehörskolumner rörs aldrig: de är egna objektslag med
 * egna reglage, inte textfält mallen valt bort.
 */

// Small hero image for the template gallery thumbnails (so each card shows a
// real, on-aesthetic photo, not a placeholder). Pexels, commercial-OK, each
// verified for relevance against the template's character.
const PV = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=600`;

export const CATALOG_TEMPLATES = [
  // ORDNINGEN ÄR DOMEN 2026-12-11 (specs/mallarnas-art-direction-2026-12-11.md):
  // de sex första höll med tre riktiga butiker; listorna sist. Numren i
  // kommentarerna nedan är mallarnas gamla ordning.
  // 8. SWISS INDEX — Cold grid, all-grotesk, tight setting, technical frame.
  // International Typographic Style (Müller-Brockmann / Vignelli), Braun-era
  // product sheets, Vitra/USM/Knoll system catalogues. Fills the library's one
  // blind spot: all 7 templates above are warm or neutral, so a technical,
  // industrial or architectural product had no template speaking its language.
  // Ensam om 8 DNA-axlar (grindad mot de 7: närmast är Warm Sand, 9 axlar isär).
  {
    id: 'swiss-index',
    name: 'Swiss Index',
    description: 'Kallt rutnät, grotesk genomgående, tät sättning, teknisk ram',
    coverLine: 'Index.',
    personality: ['systematic', 'cool', 'gridded'],
    styles: {
      fontFamily: 'Archivo',
      headingFont: 'Archivo',
      fontSize: 8,
      headingSize: 20,
      color: '#3a4046',
      accentColor: '#0b52a0',
      paletteStrategy: 'quiet',
      tableBorderColor: '#bcc8d2',
      tableHeaderBg: '#dde6ed',
      spacing: 'normal',
      imageBgMode: 'transparent',
      imageShadow: 'none',
      categoryHeaderStyle: 'numbered', // den heter Index (fast punkt i domen)
      tableBorderStyle: 'cells',
      catalogBgColor: '#e8eef3',
      // Per-role typography — one family throughout, weight and size carry the
      // hierarchy instead of a second face. That IS the Swiss argument.
      nameFontFamily: 'Archivo',
      nameFontSize: 10,
      nameFontWeight: '600',
      nameColor: '#12171c',
      productNameTransform: 'uppercase',
      productNameSpacing: 3,
      priceFontFamily: 'Archivo',
      priceFontSize: 8,
      priceFontWeight: '400',
      priceColor: '#0b52a0',
      priceLetterSpacing: 0,
      descFontFamily: 'Archivo',
      descFontSize: 7,
      descFontWeight: '400',
      descFontStyle: 'normal',
      // AVVIKELSE från kandidatfilen: descColor #4a545e → #3c444c. Kandidatens
      // värde gav 4.12:1 vid descOpacity 80 mot papperet — under WCAG AA, och
      // exakt samma fälla som Editorial Bold just åtgärdats för. #3c444c ger
      // 4.99:1 och ligger kvar i samma kalla gråskala.
      descColor: '#3c444c',
      descOpacity: 80,
      // Layout — 3-upp tätt cellrutnät, liggande 4:3 (bibliotekets enda).
      layout: 'grid',
      cardsPerRow: 3,
      rowGap: 10,
      columnGap: 10,
      sectionSpacing: 16,
      productImageRatio: '4:3',
      heroFullBleed: false,
      cardDensity: 'normal',
      // Teknisk registreringsram som omslag — befintlig 'frame'-arketyp, ingen
      // ny cover-motor krävs. Kandidatens noterade 'grid-index'-omslag (ett
      // register som framsida) vore starkare men kräver ny arketyp → eget kort.
      coverAlign: 'left',
      coverAccent: 'double',
      coverLayout: 'frame',
      coverFrame: true,
      // Tät svartvit flygvy över ett stadsrutnät — systematisk, kall,
      // arkitektonisk. Verifierad genom att faktiskt titta på bilden, inte
      // bara på att URL:en svarar 200.
      previewImage: PV(1105766),
    },
  },

  // ── DEN KALLA FAMILJEN (Claude Design runda 3, 2026-08-26) ─────────────
  // Mätningen mot riktiga sajter visade att den VANLIGASTE kunden är tyst:
  // svart typ på vitt, noll accent-chroma, färgen bor i produktbilderna — och
  // alla åtta mallar ovan lutar varmt. Tre kompletta system för den kunden,
  // byggda på Calles princip "en printad webbutik: papperet är rent, bara
  // bilderna får vara högljudda". DNA-korten (produktionsdata från Design)
  // ligger i evals/template-dna/candidates/cold-family/; alla tre passerar
  // grinden (≥3 axlar från varje befintlig). Tre värden i korten fanns INTE i
  // motorn — de var fel i MIN prompt-vokabulär, inte i handoffen — och är
  // översatta här med kommentar i stället för att tyst falla tillbaka:
  //   spacing 'airy' → 'relaxed' (spacingMap: compact|normal|relaxed)
  //   imageBgMode 'white' → 'solid' (motorn: solid|transparent)
  //   categoryHeaderStyle 'rule' → BYGGD 2026-09-02. DNA-kortet bad om en
  //     hårlinje över kategorinamnet; den blev en egen karaktär i
  //     sectionStyles.js och mallen pekar nu på den. Kommentaren stod kvar i
  //     tre månader som en obetald skuld — den är betald.,
  // 5. WARM SAND — Furniture catalogs, soft shadows, featured products
  {
    id: 'warm-sand',
    name: 'Warm Sand',
    description: 'Sand tones, soft shadows, featured product emphasis',
    coverLine: 'Sun-worn.',
    personality: ['warm', 'organic', 'soft'],
    styles: {
      fontFamily: 'Outfit',
      headingFont: 'Lora',
      fontSize: 9,
      headingSize: 22,
      color: '#4a4a4a',
      accentColor: '#5a4a3a',
      paletteStrategy: 'earthy',
      tableBorderColor: '#ccc5bb',
      tableHeaderBg: '#e8e4de',
      spacing: 'relaxed',
      imageBgMode: 'transparent',
      imageShadow: 'lift',
      categoryHeaderStyle: 'banner',
      tableBorderStyle: 'none',
      catalogBgColor: '#e8e4de',
      // Per-role typography
      // Runda 2 prövade namn 14 / pris 11 (mot "inverterad hierarki") men domaren
      // sa 0–2 mot baseline — det feta större priset ÄR en tillgång i den varma
      // möbel-kontexten. Reverterat till round-1 (pris-framåt), behåll bara mätt.
      nameFontFamily: 'Outfit',
      nameFontSize: 10,
      nameFontWeight: '500',
      nameColor: '#2d2d2d',
      productNameTransform: 'uppercase',
      productNameSpacing: 6,
      priceFontFamily: 'Outfit',
      priceFontSize: 12,
      priceFontWeight: '700',
      priceColor: '#2d2d2d',
      priceLetterSpacing: 0,
      descFontFamily: 'Lora',
      descFontSize: 8,
      descFontWeight: '400',
      descFontStyle: 'italic',
      descColor: '#7a6e60',
      descOpacity: 75,
      // Layout
      layout: 'cards',
      cardsPerRow: 3,
      // Fas C whitespace-lyft: 3×3-rutnätet låg för tätt (gap 22/20) och läste
      // som ett kompakt rutnät, inte en kurerad möbelkatalog. Mer luft mellan
      // celler + större sektionsavstånd ger fokalpunkterna andrum.
      rowGap: 34,
      columnGap: 28,
      sectionSpacing: 40,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'normal',
      featuredMode: 'first-in-category',
      // Editorial masthead cover: logo+issue masthead, a thin rule, a FRAMED
      // warm-duotone photo panel, then a big serif title on the solid sand
      // page. Robust to any image (it's framed + tinted, never raw full-bleed)
      // and to NO image (the panel becomes an accent colour block).
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'panel',
      coverImageTreatment: 'warm-duotone',
      previewImage: PV(5853827),
    },
  },
  // 1. NORDIC MINIMAL — Muuto, HAY, COS, Arket
  {
    id: 'nordic-minimal',
    cardFields: ['name', 'price'],
    name: 'Nordic Minimal',
    description: 'White canvas, serif + sans contrast, extreme whitespace',
    // Gallery-card cover statement + personality chips (design-DNA metadata,
    // additive — never read by the render engine, only by gallery/detail UI).
    coverLine: 'Quiet forms.',
    personality: ['calm', 'airy', 'serif'],
    styles: {
      fontFamily: 'DM Sans',
      headingFont: 'Playfair Display',
      fontSize: 9,
      headingSize: 26,
      color: '#4a4a4a',
      accentColor: '#1a1a1a',
      paletteStrategy: 'quiet',
      tableBorderColor: '#e5e5e5',
      tableHeaderBg: '#ffffff',
      spacing: 'relaxed',
      imageBgMode: 'transparent',
      imageShadow: 'soft',
      categoryHeaderStyle: 'rule', // extrem whitespace ÄR arketypen — tomrummet som dominant
      tableBorderStyle: 'none',
      catalogBgColor: '#ffffff',
      // Per-role typography
      nameFontFamily: 'DM Sans',
      // Fas C hierarki-lyft: namnet var 11px mot pris 9px (ratio 1.2, platt) —
      // domaren straffade hierarki. 14px ger ett tydligt skalhopp (1.55) så
      // namnet ankrar kortet utan att bli skrikigt i den minimala paletten.
      nameFontSize: 14,
      nameFontWeight: '500',
      nameColor: '#2d2d2d',
      productNameTransform: 'none',
      productNameSpacing: 0,
      priceFontFamily: 'DM Sans',
      priceFontSize: 9,
      priceFontWeight: '300',
      priceColor: '#999999',
      priceLetterSpacing: 2,
      descFontFamily: 'Playfair Display',
      descFontSize: 8,
      descFontWeight: '400',
      descFontStyle: 'italic',
      descColor: '#4a4a4a',
      descOpacity: 65,
      // Layout
      layout: 'cards',
      cardsPerRow: 3,
      rowGap: 30,
      columnGap: 26,
      sectionSpacing: 32,
      // Fas C polish-lyft: baseline-sidan hade en gapande void i nedre tredjedelen
      // (6 korta 3:4-kort → sidan bara halvfull, läste oavslutat). 2:3 ger högre
      // editorial-porträtt som fyller sidan och läser mer förfinat — samma spak
      // som vann för Luxury Noir. Mäts mot frusen baseline; revert om regression.
      productImageRatio: '2:3',
      heroFullBleed: false,
      cardDensity: 'minimal',
      // Type-led cover: a big serif title up top, then a contained, mono-tinted
      // photo below on the white page — never text-over-photo, so it holds with
      // any image, and reads as a pure type cover with none.
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'type-led',
      coverImageTreatment: 'mono',
      previewImage: PV(8251692),
    },
  },
  // 6. AESOP CLEAN — Category-driven, serif headings, warm grey
  {
    id: 'aesop-clean',
    name: 'Aesop Clean',
    description: 'Category-driven sections, warm grey, editorial left column',
    coverLine: 'Made slowly.',
    personality: ['restrained', 'apothecary', 'editorial'],
    styles: {
      fontFamily: 'Inter',
      headingFont: 'Georgia',
      fontSize: 9,
      headingSize: 22,
      color: '#3d3d3d',
      accentColor: '#4a4a4a',
      paletteStrategy: 'earthy',
      tableBorderColor: '#b8b3aa',
      tableHeaderBg: '#d4cfc7',
      spacing: 'normal',
      imageBgMode: 'transparent',
      imageShadow: 'soft',
      categoryHeaderStyle: 'rule', // Aesops återhållsamhet är typografisk tystnad
      tableBorderStyle: 'rows',
      catalogBgColor: '#d4cfc7',
      // Per-role typography
      nameFontFamily: 'Inter',
      // Fas C hierarki-lyft (runda 2): 13px var för blygt — domaren höll "hierarchy"
      // kvar som svagast. 16px/500 mot pris/SKU 8px ger ratio 2.0 och en otvetydig
      // ankarnivå, men Inter (ej rubrik-snittet) håller apotekar-återhållsamheten.
      nameFontSize: 16,
      nameFontWeight: '500',
      nameColor: '#2d2d2d',
      productNameTransform: 'none',
      productNameSpacing: 0,
      priceFontFamily: 'Inter',
      priceFontSize: 8,
      priceFontWeight: '300',
      // 4.45:1 mot papperet #d4cfc7 — strax UNDER WCAG AA. Blev synligt för
      // design-lint först 2026-08-25, när priset fick egen roll i grid-
      // renderarens 'normal'-gren (det räknades som productMeta förut).
      // #545454 = 4.89:1, samma dämpade grå två steg djupare.
      priceColor: '#545454',
      priceLetterSpacing: 0,
      descFontFamily: 'Georgia',
      descFontSize: 8,
      descFontWeight: '400',
      descFontStyle: 'italic',
      descColor: '#5a5a5a',
      descOpacity: 70,
      // Layout
      layout: 'editorial',
      // Fas C whitespace-lyft: 12px-gutters kramade bilderna kant-mot-kant medan
      // nedre tredjedelen gapade tom — sned whitespace-distribution (domarens
      // "whitespace"-svaghet efter att hierarki-lyftet bet). Vidare gutters ger
      // apotekar-andrum mellan objekten och sprider raderna nedåt i void:en.
      rowGap: 22,
      columnGap: 24,
      sectionSpacing: 24,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'normal',
      // Editorial left column — text band beside the image, quiet rule.
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'split-left',
      previewImage: PV(14320922),
    },
  },
  // 4. LUXURY NOIR — UY Studio, Saint Laurent, Tom Ford
  {
    id: 'luxury-noir',
    cardFields: ['name', 'price'],
    name: 'Luxury Noir',
    description: 'Dark backdrop, warm accents, dramatic studio lighting',
    coverLine: 'After dark.',
    personality: ['moody', 'opulent', 'serif'],
    styles: {
      fontFamily: 'Jost',
      headingFont: 'Cormorant',
      fontSize: 9,
      headingSize: 32,
      color: '#8a8a8a',
      accentColor: '#c4814f',
      paletteStrategy: 'noir',
      tableBorderColor: '#262626',
      tableHeaderBg: '#0a0a0a',
      tableHeaderColor: '#c4814f',
      spacing: 'relaxed',
      imageBgMode: 'transparent',
      imageShadow: 'soft',
      categoryHeaderStyle: 'overlay', // dramatiskt ljus, bildledd — fotot är dominant
      tableBorderStyle: 'none',
      catalogBgColor: '#0e0e0e',
      cardEyebrow: true,
      cardRule: true,
      // Per-role typography — restrained, heavily tracked (UY Studio discipline)
      nameFontFamily: 'Jost',
      nameFontSize: 12,
      nameFontWeight: '400',
      nameColor: '#ededed',
      productNameTransform: 'uppercase',
      productNameSpacing: 16,
      priceFontFamily: 'Jost',
      priceFontSize: 9,
      priceFontWeight: '300',
      priceColor: '#9a8a78',
      priceLetterSpacing: 3,
      descFontFamily: 'Cormorant',
      descFontSize: 10,
      descFontWeight: '400',
      descFontStyle: 'italic',
      descColor: '#8a8a8a',
      descOpacity: 75,
      // Layout — noir needs MORE air than light templates
      layout: 'grid',
      cardsPerRow: 2,
      rowGap: 34,
      columnGap: 26,
      sectionSpacing: 48,
      // Fas C whitespace-lyft: 2-up-sidor lämnade en stor DÖD void nedtill (bild
      // fyllde ~40% höjd, resten tomt) — passiv yta, inte aktiv komposition. 2:3
      // ger högre, mer ceremoniella bilder som fyller vertikalen och gör de två
      // produkterna heroiska i stället för hopträngda upptill.
      productImageRatio: '1:1',
      heroFullBleed: true,
      cardDensity: 'minimal',
      // Full-bleed, centred-low, ceremonial — a fine copper rule under the
      // title. Keeps the photo's warm colour (on-brand brass glow) but a STRONG
      // scrim guarantees the white title + logo read over any bright image.
      coverAlign: 'center',
      coverAccent: 'diamond',
      coverLayout: 'center-low',
      coverScrim: 0.42,
      previewImage: PV(31242611),
    },
  },
  // 11. JAPANESE MARGIN — Muji, Kinfolk Japan, Nendo
  {
    id: 'japanese-margin',
    cardFields: ['name', 'price'],
    name: 'Japanese Margin',
    description: 'Bred tom marginal, vertikal överrad, mycket liten geometrisk typ, kallneutralt papper',
    coverLine: 'Autumn 2026.',
    personality: ['sparse', 'precise', 'calm'],
    styles: {
      fontFamily: 'Jost',
      headingFont: 'Jost',
      // 7 pt är rätt för förlagan; Inspektorns fält bottnar på 8, så en
      // användare som rör siffran kan inte gå tillbaka under 8 — eget kort.
      fontSize: 7,
      headingSize: 13,
      color: '#272a24',
      catalogBgColor: '#f3f4f2',
      accentColor: '#44584a',
      paletteStrategy: 'quiet',
      tableBorderColor: '#d5d8d2',
      tableHeaderBg: '#eceeea',
      spacing: 'relaxed',          // DNA-kortet: 'airy'
      imageBgMode: 'solid',        // DNA-kortet: 'white'
      imageShadow: 'none',
      categoryHeaderStyle: 'numbered', // siffran i marginalen ÄR mallens namn
      tableBorderStyle: 'rows',
      nameFontFamily: 'Jost',
      nameFontSize: 8,
      nameFontWeight: '500',
      nameColor: '#272a24',
      productNameTransform: 'none',
      productNameSpacing: 1,
      priceFontFamily: 'Jost',
      priceFontSize: 7,
      priceFontWeight: '400',
      priceColor: '#272a24',
      priceLetterSpacing: 1,
      descFontFamily: 'Jost',
      descFontSize: 7,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#565a52',
      descOpacity: 100,
      // cards-4up 1:1 — fyra mättade bilder läser som ett provark på tyst
      // papper (kortets starkaste utfall i "skrikiga bilder"-testet).
      layout: 'cards',
      cardsPerRow: 4,
      rowGap: 22,
      columnGap: 18,
      sectionSpacing: 40,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'minimal',
      // SIGNATUREN SAKNAS ÄN: den 52 mm tomma vänstermarginalen med vertikal
      // överrad kräver en asymmetrisk marginal-token + vertikal text
      // (kortets `_buildCost`, det enda i familjen). Utan den är mallen ett
      // symmetriskt tyst rutnät — användbart, men signaturen är borta. Omslaget
      // 'spine' (runda 2) är inte byggt; type-led tills dess. Eget kort.
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'type-led',
      coverFrame: false,
      coverImageTreatment: 'none',
      // En liten mörk skål i mitten av tomrum — marginalen som varumärke.
      // Verifierad genom att titta på bilden.
      previewImage: PV(6945262),
    },
  },
  // 3. EDITORIAL RED — Bold portfolio, oversized type, single accent
  {
    id: 'editorial-red',
    cardFields: ['name', 'price'],
    name: 'Editorial Bold',
    description: 'Oversized type, dramatic red accent, asymmetric layouts',
    coverLine: 'Issue 04.',
    personality: ['bold', 'loud', 'asymmetric'],
    styles: {
      fontFamily: 'Inter',
      headingFont: 'Bebas Neue',
      fontSize: 9,
      headingSize: 36,
      color: '#3d3d3d',
      // Kontrast-beslut 2026-08-25 (Calle): kickern renderas som 8px TEXT via
      // productEyebrow (roleTypography: eyebrowColor || accentColor), och den
      // gamla #e63b2e gav 3.69:1 mot papperet — den MINSTA texten hade LÄGST
      // kontrast. Två steg djupare röd når 5.09:1 utan att tappa uttrycket.
      accentColor: '#c22a1e',
      paletteStrategy: 'editorial',
      tableBorderColor: '#d6cec4',
      tableHeaderBg: '#f5f0eb',
      spacing: 'relaxed',
      imageBgMode: 'solid',
      productImageBg: '#ffffff',
      imageShadow: 'lift',
      categoryHeaderStyle: 'editorial', // Editorial Bold = översized typografi; familjen äger typ-karaktären
      tableBorderStyle: 'none',
      catalogBgColor: '#f5f0eb',
      // Per-role typography
      nameFontFamily: 'Inter',
      // Fas C hierarki-lyft: rubriken är dramatisk (Bebas 36) men kort-namnet
      // låg på 10px/600 mot pris 9px — platt. 15px/700 ger editorial-mallen ett
      // bestämt kort-namn som matchar dess höga kontrast-ambition (ratio 1.67).
      nameFontSize: 15,
      nameFontWeight: '700',
      nameColor: '#1a1a1a',
      productNameTransform: 'none',
      productNameSpacing: 0,
      priceFontFamily: 'Inter',
      priceFontSize: 9,
      priceFontWeight: '300',
      // Samma beslut: priset låg på 3.55:1 vid 9px. #6f6355 = 5.16:1, fortfarande
      // en dämpad gråbrun mot det bestämda produktnamnet (15.37:1).
      priceColor: '#6f6355',
      priceLetterSpacing: 0,
      descFontFamily: 'Inter',
      descFontSize: 8,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#8a7d6b',
      descOpacity: 70,
      // Layout
      layout: 'grid',
      cardsPerRow: 2,
      rowGap: 26,
      columnGap: 22,
      sectionSpacing: 36,
      productImageRatio: '1:1',
      heroFullBleed: true,
      cardDensity: 'minimal',
      // Oversized type in a solid ink band below a full-bleed photo — the
      // signature red dot accent rides the band. Robust (type on solid colour,
      // never the raw photo) and unmistakably bold.
      coverAlign: 'left',
      coverAccent: 'dot',
      coverLayout: 'band-bottom',
      previewImage: PV(1268579),
    },
  },
  // 9. NORDIC GRID — Tekla, HAY, Frama: den danska katalogtraditionen
  {
    id: 'nordic-grid',
    cardFields: ['name', 'price'],
    name: 'Nordic Grid',
    description: 'Vitt papper, en grotesk, hårlinjer, två stora fotografier per sida',
    coverLine: 'Autumn 2026.',
    personality: ['quiet', 'airy', 'danish'],
    styles: {
      fontFamily: 'Helvetica',
      headingFont: 'Helvetica',
      fontSize: 8,
      headingSize: 14,
      color: '#17191b',
      catalogBgColor: '#fbfbfa',
      accentColor: '#4d6066',
      paletteStrategy: 'quiet',
      tableBorderColor: '#d8dadb',
      tableHeaderBg: '#f2f3f2',
      spacing: 'relaxed',          // DNA-kortet: 'airy' — se familjenoten
      imageBgMode: 'solid',        // DNA-kortet: 'white'
      imageShadow: 'none',
      categoryHeaderStyle: 'rule', // DNA-kortets ursprungsönskan (fast punkt i domen)
      tableBorderStyle: 'rows',
      // En familj genomgående; vikt och storlek bär hierarkin. Kortets
      // kontrastrad: desc #55595e på #fbfbfa = 6,9:1, namn/pris 16,6:1 —
      // pigment, inte opacitet (descOpacity 100 med flit i hela familjen).
      nameFontFamily: 'Helvetica',
      nameFontSize: 9,
      nameFontWeight: '500',
      nameColor: '#17191b',
      productNameTransform: 'uppercase',
      productNameSpacing: 4,
      priceFontFamily: 'Helvetica',
      priceFontSize: 8,
      priceFontWeight: '400',
      priceColor: '#17191b',
      priceLetterSpacing: 1,
      descFontFamily: 'Helvetica',
      descFontSize: 7,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#55595e',
      descOpacity: 100,
      // Signaturen: cards-2up med 3:4 — bibliotekets enda tvåspaltiga
      // kortmall. Kapacitet 4 produkter/sida (tre rader får inte plats på A4
      // med luftiga gap) — det är vad referensvarumärkena trycker.
      //
      // MÄTT 2026-08-26, TVÅ GÅNGER. DNA-kortets gap (24/24) gav 2 per sida:
      // kortet 523 px (bild 357×476 + text), innerhöjd 1067 → 523+24+523 = 1070,
      // tre pixlar för mycket (handoffen räknade i mm, motorn i px). Första
      // rättningen (14/32 → 518 px, 17 px tillgodo) höll på Maja men INTE på
      // Nordbrenn: färgprickarna lägger en rad på 21 px → 538+14+538 = 1090.
      // Kapaciteten är databeroende, och marginalen måste täcka det VÄRSTA
      // vanliga kortet (bild + namn/pris + prickar), inte det enklaste. Bredare
      // kolumngap = smalare bild = lägre kort: bild 341×455, kort 522 med
      // prickar → 522+14+522 = 1058, 9 px tillgodo; utan prickar 501.
      // Täthet (14+56)/2 + 36/2 = 53 → axeln blir 'expansive' (var 'airy');
      // fortfarande 6 axlar från Nordic Minimal. Ett tvåradigt namn faller
      // tillbaka på 2/sida för DEN sidan — mätningsbaserad paginering, inte
      // klippt. Härledd formel hade sagt "får plats" båda gångerna.
      layout: 'cards',
      cardsPerRow: 2,
      rowGap: 14,
      columnGap: 56,
      sectionSpacing: 36,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'minimal',
      // Omslag: runda 2:s 'index' — traditionen signerar nere till vänster.
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'type-led',
      coverFrame: false,
      coverImageTreatment: 'none',
      // Vita textilier på tvättlina vid ett fönster — ljust, luftigt, tyst.
      // Verifierad genom att titta på bilden.
      previewImage: PV(5854034),
    },
  },
  // 10. MONOCHROME LOOKBOOK — Acne Studios, A.PRESSE, COS
  {
    id: 'monochrome-lookbook',
    // Först satt till ['name'] — en lookbook säljer på bilden. Mallens EGEN
    // beskrivning på nästa rad säger tvärtom: "priset i mono är enda
    // händelsen". Mallens uttalade avsikt vinner över min gissning.
    cardFields: ['name', 'price'],
    name: 'Monochrome Lookbook',
    description: 'Svart och vitt, två breda fotografier per sida, priset i mono är enda händelsen',
    coverLine: 'Autumn 2026.',
    personality: ['monochrome', 'editorial', 'unsentimental'],
    styles: {
      fontFamily: 'Inter',
      headingFont: 'Inter',
      fontSize: 8,
      headingSize: 34,
      color: '#111111',
      catalogBgColor: '#fdfdfd',
      // accentUse 'none': accenten ÄR bläcket. Bibliotekets enda mall utan
      // accentfärg — fotografiet är dokumentets enda chroma.
      accentColor: '#111111',
      paletteStrategy: 'quiet',
      tableBorderColor: '#e0e0e0',
      tableHeaderBg: '#f4f4f4',
      spacing: 'relaxed',          // DNA-kortet: 'airy'
      imageBgMode: 'transparent',
      imageShadow: 'none',
      categoryHeaderStyle: 'overlay', // lookbook = bildledd
      tableBorderStyle: 'none',
      nameFontFamily: 'Inter',
      nameFontSize: 8,
      nameFontWeight: '500',
      nameColor: '#111111',
      productNameTransform: 'uppercase',
      productNameSpacing: 6,
      // Den enda typografiska händelsen: priset i mono. Laddas via
      // fontsInUse (alla *FontFamily-nycklar sedan 2026-08-25).
      priceFontFamily: 'IBM Plex Mono',
      priceFontSize: 7,
      priceFontWeight: '400',
      priceColor: '#111111',
      priceLetterSpacing: 0,
      descFontFamily: 'Inter',
      descFontSize: 7,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#4a4a4a',
      descOpacity: 100,
      // AVVIKELSE från DNA-kortet: layout 'editorial' → 'grid'. Mätt:
      // PreviewEditorial läser varken productImageRatio eller heroFullBleed
      // (den har sin egen disposition), så kortets signatur "16:9-stillbilder"
      // hade renderats som något annat. Grid 2-upp med 16:9 full bleed ÄR
      // "två breda fotografier per sida" och skiljer sig ändå på 7–9 axlar
      // från de två andra grid-2up-mallarna (Editorial Red, Luxury Noir).
      layout: 'grid',
      cardsPerRow: 2,
      rowGap: 36,
      columnGap: 20,
      sectionSpacing: 30,
      productImageRatio: '16:9',
      // false med flit: heroFullBleed konsumeras BARA av PreviewCards (text
      // ovanpå bilden), inte av grid. `true` här hade varit en DNA-axel som
      // inte renderas — och lookbooken vill ha texten UNDER fotot, på papper.
      heroFullBleed: false,
      cardDensity: 'minimal',
      // Omslag: runda 2:s 'fullbleed' — foto kant till kant, typen på ett
      // SOLITT pappersband, aldrig en scrim. Mono gör fotografiet svartvitt.
      coverAlign: 'left',
      coverAccent: 'rule',
      coverLayout: 'band-bottom',
      coverFrame: false,
      coverImageTreatment: 'mono',
      // Svart kostym i steg mot grå fond — COS/Acne-lookbook i en bild.
      // Verifierad genom att titta på bilden.
      previewImage: PV(8602141),
    },
  },
  // 2. TOKYO PRECISION — Dieter Rams, Le Corbusier, technical catalogs
  {
    id: 'tokyo-precision',
    name: 'Tokyo Precision',
    description: 'Strict grid, small text, numbered products, technical elegance',
    coverLine: 'Stocklist.',
    personality: ['technical', 'dense', 'numbered'],
    styles: {
      fontFamily: 'Space Grotesk',
      headingFont: 'IBM Plex Serif',
      fontSize: 8,
      headingSize: 14,
      color: '#333333',
      accentColor: '#333333',
      paletteStrategy: 'quiet',
      tableBorderColor: '#d4d4d4',
      tableHeaderBg: '#fafafa',
      spacing: 'normal',
      imageBgMode: 'transparent',
      imageShadow: 'none',
      categoryHeaderStyle: 'numbered', // referensen säger "numbered products, technical precision"
      tableBorderStyle: 'rows',
      catalogBgColor: '#ffffff',
      // Per-role typography
      nameFontFamily: 'Space Grotesk',
      nameFontSize: 9,
      nameFontWeight: '700',
      nameColor: '#1a1a1a',
      productNameTransform: 'uppercase',
      productNameSpacing: 4,
      priceFontFamily: 'Space Grotesk',
      priceFontSize: 8,
      priceFontWeight: '400',
      priceColor: '#666666',
      priceLetterSpacing: 0,
      descFontFamily: 'IBM Plex Serif',
      descFontSize: 7,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#666666',
      descOpacity: 75,
      // Layout
      layout: 'table',
      rowGap: 8,
      columnGap: 8,
      sectionSpacing: 24,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'normal',
      // Technical type-led cover inside a hairline registration frame; a
      // contained mono photo, monospace title — the precision archetype.
      coverAlign: 'left',
      coverAccent: 'double',
      coverLayout: 'type-led',
      coverImageTreatment: 'mono',
      coverFrame: true,
      previewImage: PV(6692600),
    },
  },
  // 7. RAYON PRO — Clean white, specs columns, technical but elegant
  {
    id: 'rayon-pro',
    name: 'Rayon Pro',
    description: 'Clean white, structured specs, geometric sans, professional',
    coverLine: 'Line sheet.',
    personality: ['structured', 'professional', 'tabular'],
    styles: {
      fontFamily: 'DM Sans',
      headingFont: 'DM Serif Display',
      fontSize: 9,
      headingSize: 18,
      color: '#2d2d2d',
      accentColor: '#2d2d2d',
      paletteStrategy: 'quiet',
      tableBorderColor: '#e0e0e0',
      tableHeaderBg: '#fafafa',
      spacing: 'normal',
      imageBgMode: 'transparent',
      imageShadow: 'soft',
      categoryHeaderStyle: 'inline',
      tableBorderStyle: 'cells',
      catalogBgColor: '#ffffff',
      // Per-role typography
      nameFontFamily: 'DM Sans',
      nameFontSize: 10,
      nameFontWeight: '700',
      nameColor: '#1a1a1a',
      productNameTransform: 'none',
      productNameSpacing: 0,
      priceFontFamily: 'DM Sans',
      priceFontSize: 9,
      priceFontWeight: '400',
      priceColor: '#4a4a4a',
      priceLetterSpacing: 0,
      descFontFamily: 'DM Sans',
      descFontSize: 8,
      descFontWeight: '400',
      descFontStyle: 'normal',
      descColor: '#666666',
      descOpacity: 80,
      // Layout
      layout: 'table',
      rowGap: 10,
      columnGap: 10,
      sectionSpacing: 28,
      productImageRatio: '1:1',
      heroFullBleed: false,
      cardDensity: 'normal',
      // Clean professional type-led cover — title up top with the asterisk
      // mark, a contained mono photo below. Structured and quiet.
      coverAlign: 'left',
      coverAccent: 'tapered',
      coverLayout: 'type-led',
      coverImageTreatment: 'mono',
      previewImage: PV(8017404),
    },
  }
];

function isLight(hex) {
  const c = (hex || '#fff').replace('#', '');
  if (c.length < 6) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

export function mapTemplateToDocumentStyles(template) {
  const s = template.styles;

  const spacingMap = { compact: 14, normal: 20, relaxed: 28 };
  const pageMargin = spacingMap[s.spacing] ?? 20;

  const headerTextColor = isLight(s.tableHeaderBg) ? s.color : s.tableHeaderColor;
  // 🔑 KAPITELRUBRIKENS TEXT MÄTS MOT SITT BAND, inte mot mallens papper.
  // Regeln var `isLight(accent) ? headingColor : '#ffffff'` — men på en MÖRK
  // mall är headingColor ljus, så en ljus accentplatta fick ljus text: mätt
  // 2.72:1 på Luxury Noir (design-lint 2026-08-26, fixture nordbrenn-two-chapters).
  // Felet var osynligt tills grupperingen blev dokumentdata i dag: ingen fixture
  // hade någonsin renderat en kapitelrubrik. `furnitureColor` behåller den
  // föredragna tonen när den redan räcker och härleder annars den tystaste ton
  // som klarar 4.5 ur bandets egen färg.
  const groupBandBg = s.accentColor || s.catalogBgColor || s.bgColor || '#ffffff';
  const groupTextColor = furnitureColor(
    groupBandBg,
    isLight(groupBandBg) ? (s.color || '#1a1a1a') : '#ffffff',
    4.5,
  );

  const result = {
    fontFamily: s.fontFamily,
    fontSize: s.fontSize,
    headerFontFamily: s.headingFont,
    headerFontSize: s.headingSize,
    headerBold: true,
    headerBg: s.tableHeaderBg,
    headerColor: headerTextColor,
    cellColor: s.color,
    // Templates own the whole table surface: always reset cellBg (none of the
    // built-in templates use an explicit cell fill) so a dark fill left behind
    // by an earlier theme/preset can't survive into this template's palette.
    cellBg: s.cellBg ?? null,
    borderColor: s.tableBorderColor,
    groupHeaderBg: s.accentColor,
    groupHeaderColor: groupTextColor,
    pageMargin,
    // Tag which template these styles came from so "Revert to template default"
    // (and Kaisa's template-aware checks) work on EVERY path — generate, manual,
    // and the template gallery — not just the ones that set it by hand.
    templateId: template.id,
  };

  // Carry the palette strategy (Fas 2) so "Apply brand colors" / Palette Library
  // land per-template even on a customised catalog, not just a pristine template.
  if (s.paletteStrategy) result.paletteStrategy = s.paletteStrategy;

  if (s.categoryHeaderStyle) result.categoryHeaderStyle = s.categoryHeaderStyle;
  if (s.tableBorderStyle) result.tableBorderStyle = s.tableBorderStyle;
  if (s.catalogBgColor) result.catalogBgColor = s.catalogBgColor;
  if (s.imageBgMode) result.imageBgMode = s.imageBgMode;
  if (s.productImageBg) result.productImageBg = s.productImageBg;
  if (s.imageShadow) result.imageShadow = s.imageShadow;
  if (s.cardEyebrow) result.cardEyebrow = true;
  if (s.cardRule) result.cardRule = true;

  // Per-role typography
  if (s.nameFontFamily) result.nameFontFamily = s.nameFontFamily;
  if (s.nameFontSize) result.nameFontSize = s.nameFontSize;
  if (s.nameFontWeight) result.nameFontWeight = s.nameFontWeight;
  if (s.nameColor) result.nameColor = s.nameColor;
  if (s.productNameTransform) result.productNameTransform = s.productNameTransform;
  if (s.productNameSpacing != null) result.productNameSpacing = s.productNameSpacing;

  if (s.priceFontFamily) result.priceFontFamily = s.priceFontFamily;
  if (s.priceFontSize) result.priceFontSize = s.priceFontSize;
  if (s.priceFontWeight) result.priceFontWeight = s.priceFontWeight;
  if (s.priceColor) result.priceColor = s.priceColor;
  if (s.priceLetterSpacing != null) result.priceLetterSpacing = s.priceLetterSpacing;

  if (s.descFontFamily) result.descFontFamily = s.descFontFamily;
  if (s.descFontSize) result.descFontSize = s.descFontSize;
  if (s.descFontWeight) result.descFontWeight = s.descFontWeight;
  if (s.descFontStyle) result.descFontStyle = s.descFontStyle;
  if (s.descColor) result.descColor = s.descColor;
  if (s.descOpacity != null) result.descOpacity = s.descOpacity;

  // Layout controls
  if (s.layout) {
    result.layout = s.layout;
    // 🔑 EN MALL SOM SÄTTER `layout` MÅSTE SÄTTA `labelStyle` MED.
    //
    // `pickRenderer` avgör renderaren på BÅDA: visual + ≥2 per rad + inline →
    // cards, samma + caps → grid. Ingen mall angav någonsin `labelStyle`, så
    // alla lutade sig mot fallbacken inne i `normalizeLayout`
    // (`raw === 'cards' ? 'inline' : 'caps'`) — som bara gäller när nyckeln är
    // OSATT i documentStyles.
    //
    // Det höll så länge dokumentets default saknade `labelStyle`. Det slutade
    // hålla 2026-09-03, när lookbook-formen blev default och tog med sig
    // `labelStyle: 'caps'`: varje `layout: 'cards'`-mall ärvde caps och bytte
    // TYST renderare till grid. Mätt på Maja/Warm Sand — fyra e2e föll, och
    // felet såg ut att sitta i fälten. Det är samma klass som "kontrollen som
    // ljög", fast mellan två lager: mallen sa `cards` och fick grid.
    //
    // Raden gör mallen självförsörjande: den ärver aldrig mer en främmande
    // etikettstil, oavsett vad dokumentets default råkar bära i framtiden.
    result.labelStyle = s.labelStyle || (s.layout === 'cards' ? 'inline' : 'caps');
  }
  if (s.cardsPerRow != null) result.cardsPerRow = s.cardsPerRow;
  if (s.rowGap != null) result.rowGap = s.rowGap;
  if (s.columnGap != null) result.columnGap = s.columnGap;
  if (s.sectionSpacing != null) result.sectionSpacing = s.sectionSpacing;
  if (s.productImageRatio) result.productImageRatio = s.productImageRatio;
  if (s.heroFullBleed != null) result.heroFullBleed = s.heroFullBleed;
  if (s.cardDensity) result.cardDensity = s.cardDensity;
  if (s.featuredMode) result.featuredMode = s.featuredMode;

  // Special-page composition (cover / brand / season / toc)
  if (s.accentColor) result.accentColor = s.accentColor;
  if (s.coverAlign) result.coverAlign = s.coverAlign;
  if (s.coverAccent) result.coverAccent = s.coverAccent;
  if (s.coverLayout) result.coverLayout = s.coverLayout;
  if (s.coverImageTreatment) result.coverImageTreatment = s.coverImageTreatment;
  if (s.coverScrim != null) result.coverScrim = s.coverScrim;
  if (s.coverFrame) result.coverFrame = s.coverFrame;

  // Lifestyle band (miljöbild-zon) — a template may switch it on by default.
  if (s.lifestyleEnabled != null) result.lifestyleEnabled = s.lifestyleEnabled;
  if (s.lifestyleEdge) result.lifestyleEdge = s.lifestyleEdge;
  if (s.lifestyleSize != null) result.lifestyleSize = s.lifestyleSize;
  if (s.lifestyleSource) result.lifestyleSource = s.lifestyleSource;
  if (s.lifestyleImage) result.lifestyleImage = s.lifestyleImage;
  if (s.lifestyleScrim != null) result.lifestyleScrim = s.lifestyleScrim;

  return result;
}
