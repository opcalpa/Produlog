// dispositions.js — DISPOSITIONER: verklighetsbaserade sätt att disponera en
// produktsida, oberoende av identitet (kort `presentation-dispositions`).
//
// Calle 2026-08-26, efter att flip-chippen visat sig tunna: "min grundtanke var
// att man kunde flippa mellan olika sätt att presentera produkterna på …
// verklighetsbaserade typiska katalogpresentationsdisponeringar, som hålls ihop
// av genomgående fonts osv." De gamla Visual-presetsen (Cards / Grid / Editorial
// + Featured) var på väg hit innan de blev siffror i layout-omskrivningen.
//
// MENTALA MODELLEN (Keynote/Canva/Slides): en disposition är en SLIDE-LAYOUT.
// Man väljer en för hela presentationen (vänstermenyn, under Visual) och kan
// byta för ett enskilt avsnitt (Inspektorn, "Gör kapitlet mer →"). Typsnitt och
// färger är TEMAT och följer med oavsett layout — precis som i Keynote.
//
// En disposition bär ALDRIG identitet: inga typsnitt, inget papper, ingen
// accent. Bara form (allow-listan i chapters.js gör det omöjligt att smyga in
// annat). `_reference` är förlagan i tryck — samma regel som mallarna: DNA
// först, aldrig interpolerade defaults.
//
// `engine: true` = renderas i dag (ren data över befintliga renderare).
// `engine: false` = kräver ny renderare; visas i kontaktarket, erbjuds inte än.

export const DISPOSITIONS = [
  {
    id: 'classic-grid',
    labelKey: 'dispClassicGrid',
    descKey: 'dispClassicGridDesc',
    _reference: 'Den klassiska produktkatalogen: HAY, Muuto, Ikea Business. Tre per rad, namn/pris/SKU under, hårlinje mellan raderna.',
    engine: true,
    form: {
      layout: 'cards', cardsPerRow: 3, labelStyle: 'inline',
      productImageRatio: '3:4', cardDensity: 'normal',
      rowGap: 22, columnGap: 20, sectionSpacing: 30,
      categoryHeaderStyle: 'inline', featuredMode: 'none',
      imageStyle: 'square', heroFullBleed: false,
    },
  },
  {
    id: 'lookbook',
    labelKey: 'dispLookbook',
    descKey: 'dispLookbookDesc',
    _reference: 'Modelookbooken: Acne, COS, A.PRESSE. Hög 2:3-beskärning, versaler, tunn bildtextremsa, ingen beskrivning.',
    // 🔑 TVÅ RADER PER SIDA (kortet `lookbook-min-two-rows`, Calle 2026-09-03).
    // Formen sa förut `cardsPerRow: 2` — "två stora bilder per sida" — vilket
    // MÄTT i DOM:en gav exakt EN rad: kort 616 px i en grid med 1067 px höjd,
    // så 8 produkter blev fyra datasidor med två produkter på var.
    //
    // Kortets egen receptordning (sänk `productImageRatio` till 3:4 först) FÖLL
    // på mätningen: vid två kolumner är kortet 359 px brett, 3:4 ger 478 px bild
    // + 78 px text = 556 px, och två rader (556×2 + 36 gap = 1148) ryms
    // fortfarande inte i 1067. Inte heller en mindre `rowGap` räckte.
    // Tre kolumner gör det: kort 233×427, två rader mätta på sidan, och den
    // höga 2:3-beskärningen — lookbookens faktiska karaktär — står kvar orörd.
    // Karaktären sitter i beskärningen och typografin, inte i kolumnantalet.
    engine: true,
    form: {
      layout: 'grid', cardsPerRow: 3, labelStyle: 'caps',
      productImageRatio: '2:3', cardDensity: 'minimal',
      rowGap: 36, columnGap: 20, sectionSpacing: 30,
      categoryHeaderStyle: 'inline', featuredMode: 'none',
      imageStyle: 'square', heroFullBleed: false,
    },
  },
  {
    id: 'spread',
    labelKey: 'dispSpread',
    descKey: 'dispSpreadDesc',
    _reference: 'Uppslaget: Aesop, Kinfolk. En produkt per sida, bild vänster, all text höger. För få, dyra ting.',
    engine: true,
    form: {
      layout: 'editorial', cardsPerRow: 1, labelStyle: 'caps',
      productImageRatio: '3:4', cardDensity: 'normal',
      rowGap: 0, columnGap: 0, sectionSpacing: 30,
      categoryHeaderStyle: 'editorial', featuredMode: 'none',
      imageStyle: 'square', heroFullBleed: true,
    },
  },
  {
    id: 'hero-grid',
    labelKey: 'dispHeroGrid',
    descKey: 'dispHeroGridDesc',
    _reference: 'Kapitelöppnaren: första produkten i varje kategori som 2×2-hjälte, resten i rutnät. Tekla, Frama.',
    engine: true,
    // 🔑 Grinden fällde första versionen: den skilde bara två axlar från
    // Klassiskt rutnät (kategorirubrik + hjälteläge) — alltså en VARIANT, inte
    // ett upplägg. Förlagorna (Tekla, Frama) sätter hjälten i porträtt och ger
    // sidan mer luft; med det är den ett eget upplägg på fyra axlar.
    form: {
      layout: 'cards', cardsPerRow: 3, labelStyle: 'inline',
      productImageRatio: '2:3', cardDensity: 'normal',
      rowGap: 30, columnGap: 26, sectionSpacing: 36,
      categoryHeaderStyle: 'banner', featuredMode: 'first-in-category',
      imageStyle: 'square', heroFullBleed: false,
    },
  },
  {
    id: 'contact-sheet',
    labelKey: 'dispContactSheet',
    descKey: 'dispContactSheetDesc',
    _reference: 'Provarket: Muji, grossistkataloger. Fyra kvadrater per rad, minimal text. Många artiklar, snabb överblick.',
    engine: true,
    form: {
      layout: 'cards', cardsPerRow: 4, labelStyle: 'inline',
      productImageRatio: '1:1', cardDensity: 'minimal',
      rowGap: 16, columnGap: 14, sectionSpacing: 24,
      categoryHeaderStyle: 'inline', featuredMode: 'none',
      imageStyle: 'square', heroFullBleed: false,
    },
  },
  // 🔑 'lifestyle-spread' TOGS BORT som disposition efter att grinden fällt den
  // två gånger (2 axlar från Klassiskt rutnät, sedan 2 från Provark). Skälet är
  // inte siffran utan vad den säger: miljöbilden är inget UPPLÄGG, den är något
  // man LÄGGER TILL i ett upplägg — "oh här vill jag ha en fin miljöbild"
  // (Calle 2026-08-26). Keynote-modellen: infoga bild, inte byt slide-layout.
  // Miljöbild-zonen är därför ortogonal: den komponeras med vilken disposition
  // som helst, per katalog eller per kapitel (`lifestyle-scope-chapter`), och
  // en flip mellan dispositioner rör den aldrig.
  {
    id: 'spec-sheet',
    labelKey: 'dispSpecSheet',
    descKey: 'dispSpecSheetDesc',
    _reference: 'Specifikationsbladet: hjältebild överst, attributen som tabell under. Teknik, belysning, verktyg: Louis Poulsen, Festool.',
    engine: false, // kräver ny renderare: bild + attribut-tabell per produkt
    form: {
      layout: 'editorial', cardsPerRow: 1, labelStyle: 'caps',
      productImageRatio: '4:3', cardDensity: 'normal',
      categoryHeaderStyle: 'inline', featuredMode: 'none',
    },
  },
  {
    id: 'accessory-block',
    labelKey: 'dispAccessoryBlock',
    descKey: 'dispAccessoryBlockDesc',
    _reference: 'Tillbehörsblocket: huvudprodukten stor, tillbehören i en rad under. Systemprodukter: USM, Vitra, Elfa.',
    engine: false, // tillbehörssystemet finns; blocket som egen disposition kräver renderarjobb
    form: {
      layout: 'cards', cardsPerRow: 2, labelStyle: 'inline',
      productImageRatio: '1:1', cardDensity: 'normal',
      categoryHeaderStyle: 'inline', featuredMode: 'none',
      accessoriesDisplay: 'cards',
    },
  },
];

export const ENGINE_DISPOSITIONS = DISPOSITIONS.filter((d) => d.engine);

export function dispositionById(id) {
  return DISPOSITIONS.find((d) => d.id === id) || null;
}

// Vilken disposition motsvarar ett givet documentStyles bäst? Används för att
// markera "aktiv" i menyn utan att kräva ett sparat id (befintliga kataloger
// har inget). Matchar på de axlar som syns: renderare, per rad, bildformat,
// täthet-etikett, hjälteläge. INTE miljöbilden — den är ett tillägg ovanpå
// upplägget, och en katalog med miljöbild på ska ändå se sitt upplägg markerat.
export function closestDispositionId(styles = {}) {
  const sig = (f) => [
    f.layout || 'cards', String(f.cardsPerRow ?? 3), f.productImageRatio || '3:4',
    f.cardDensity || 'normal', f.featuredMode || 'none',
  ].join('|');
  const target = sig(styles);
  const exact = ENGINE_DISPOSITIONS.find((d) => sig(d.form) === target);
  return exact ? exact.id : null;
}
