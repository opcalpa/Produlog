// THE CAPABILITY REGISTER — one source for feature discovery.
//
// Why this exists (plg-feature-discovery): the store-URL import sat in the
// engine for a full day without appearing on any surface; the logo fetch
// shipped with no copy; the Brand button did a silent third thing. The pattern
// was never "we forgot" — it was that discovery had no home, so it was invented
// per feature, ad hoc, or not at all. Four helpers already existed before this
// file, each with its own component and its own localStorage flag, and not one
// of them measured whether it worked.
//
// The rule this encodes: A CAPABILITY WITHOUT DISCOVERY DOES NOT EXIST.
// Every entry answers the four questions from .claude/skills/plg/SKILL.md —
// where it is discovered (slot), with what gesture, on what state (when), and
// how it is measured (one event, plg_card, with the id as a property).
//
// `when` reads store state only. It must be a PREDICATE, never a timer: a card
// that appears because time passed is an interruption, one that appears because
// the table is empty is help.

export const SLOTS = {
  EMPTY_TABLE: 'empty-table',   // nothing imported yet
  AFTER_IMPORT: 'after-import', // products exist, catalog untouched
  CATALOG_IDLE: 'catalog-idle', // looking at a built catalog
  KAISA: 'kaisa',               // surfaced by the assistant instead of drawn
  MOBILE_CATALOG: 'mobile-catalog', // under sidhuvudet i mobilkatalogen (CatalogMobile)
};

// Lower number wins when two cards are eligible for the same slot. Only ONE
// card is ever visible — a column of tips is noise, not help.
export const CAPABILITIES = [
  {
    id: 'paste-shop-url',
    slot: SLOTS.EMPTY_TABLE,
    priority: 10,
    labelKey: 'plgPasteShopUrl',
    gestureKey: 'plgPasteShopUrlGesture',
    // The single most valuable thing a new user can do, and the one that was
    // invisible for a day.
    //
    // ⚠️ DENNA SLOT ÄR REDAN RENDERAD — av EmptyTableOnramp, som sedan
    // 2026-09-02 bär fältet självt på tomvyn (wow-empty-state-single-door).
    // Rendera ALDRIG en TryThisCard med slot EMPTY_TABLE bredvid den: det vore
    // en andra ruta som säger samma sak, och det är exakt hur tomvyn samlade på
    // sig 12 CTA:er. WOW-grinden (grind 6, `.claude/skills/wow-grinden/`) äger
    // den ytan som SUMMA — läs den innan något nytt läggs där.
    when: (s) => s.rows === 0,
    act: () => window.dispatchEvent(new CustomEvent('produlog:ingest-url')),
  },
  {
    id: 'build-catalog',
    slot: SLOTS.AFTER_IMPORT,
    priority: 10,
    labelKey: 'plgBuildCatalog',
    gestureKey: 'plgBuildCatalogGesture',
    when: (s) => s.rows > 0 && !s.designTouched,
    // Tip only. The conductor is reached through Kaisa, and inventing a
    // `produlog:build-catalog` event with no listener would give the user a
    // button that does nothing — the worst kind of receipt.
    act: null,
  },
  {
    id: 'drop-images-on-products',
    slot: SLOTS.AFTER_IMPORT,
    priority: 20,
    labelKey: 'plgDropImages',
    gestureKey: 'plgDropImagesGesture',
    // Kort `lib-products-view-add`: Bilder › Produkter tar emot bilder släppta
    // på en produkt eller på ytan (filnamnet avgör). Ytan som bär den här
    // raden är tabellen efter import, där "saknar bild" redan syns i
    // hälsoraden. Predikatet kräver en SKU-kolumn (anroparen räknar bara då),
    // annars finns inget att koppla till.
    when: (s) => s.rows > 0 && s.productsWithoutImage > 0 && !s.milestones?.firstImageAddedAt,
    // Antalet i stället för "några": det var alla tio (mätt 2026-12-02).
    labelArgs: (s) => [String(s.productsWithoutImage), String(s.productsTotal)],
    act: () => window.dispatchEvent(new CustomEvent('produlog:open-images', { detail: { onlyMissing: true } })),
  },
  {
    id: 'fill-from-spreadsheet',
    slot: SLOTS.CATALOG_IDLE,
    // Högst i katalogen: golvets kvitto LOVADE "resten kommer med ditt
    // kalkylark, när du sett katalogen" (Calle 2026-11-03). Ett löfte utan
    // uppföljning är en lögn i förväg, så det här kortet går före varje tips.
    priority: 5,
    labelKey: 'plgFillShop',
    gestureKey: 'plgFillShopGesture',
    // Bara när katalogen kom ur golvet (`noteImportSource`) och tabellen
    // fortfarande inte är större än det golvet tog. Laddar hon upp sitt
    // kalkylark växer tabellen och kortet slutar vara valbart av sig självt.
    when: (s) => s.onCatalog && !!s.floorImport && s.floorImport.total > s.floorImport.count && s.rows <= s.floorImport.count,
    labelArgs: (s) => [s.floorImport.count, s.floorImport.total],
    // Klicket MÅSTE öppna filväljaren i samma gest (webbläsaren tillåter den
    // bara inom ett klick), så katalogsidan äger den, inte en navigering.
    act: () => window.dispatchEvent(new CustomEvent('produlog:pick-spreadsheet')),
  },
  {
    // Kort `fresh-start-images-reflektion` (dom 2026-12-02): ett kalkylark utan
    // bilder gav en katalog av grå rutor med en bokstav, och ingenting sa
    // varför. Yta: katalogens tipsplats (går före versaltipset, ersätter det,
    // lägger inget nytt element på förstavyn). Gest: Lägg till bilder, eller
    // Visa som tabell så länge. Tillstånd: minst hälften saknar bild.
    // Mätning: plg_card. Upplägget byts ALDRIG automatiskt: det är hennes val.
    id: 'catalog-missing-images',
    slot: SLOTS.CATALOG_IDLE,
    priority: 4,
    labelKey: 'plgMissingImages',
    gestureKey: 'plgMissingImagesGesture',
    when: (s) => s.onCatalog && s.productsTotal > 0 && s.productsMissingImage * 2 >= s.productsTotal,
    labelArgs: (s) => [String(s.productsMissingImage)],
    act: () => window.dispatchEvent(new CustomEvent('produlog:open-images', { detail: { onlyMissing: true } })),
    // Andra knappen, bara när katalogen inte redan är en tabell.
    alt: {
      gestureKey: 'plgMissingImagesTable',
      when: (s) => !s.layoutIsTable,
      act: () => window.dispatchEvent(new CustomEvent('produlog:catalog-layout', { detail: { layout: 'table' } })),
    },
  },
  {
    id: 'drag-field',
    slot: SLOTS.CATALOG_IDLE,
    priority: 20,
    labelKey: 'plgDragField',
    gestureKey: 'plgDragFieldGesture',
    // Built 2026-08-25 and, without this entry, discoverable only by hovering
    // exactly the right pixel — the same mistake, one day later.
    //
    // `fieldDragSupported` matters: the Editorial renderer puts name, price and
    // description in FIXED slots — that composition IS the design there, so
    // there is no field order to drag. Offering the tip on a surface where the
    // gesture does not exist would be worse than staying quiet.
    when: (s) => s.rows > 0 && s.onCatalog && s.fieldDragSupported,
    act: null, // the gesture IS the discovery; the card only names it
  },
  {
    id: 'share-link',
    slot: SLOTS.CATALOG_IDLE,
    priority: 10,
    labelKey: 'plgShareLink',
    gestureKey: 'plgShareLinkGesture',
    // Free, instant, works on a phone, and the only viral loop we have —
    // so it outranks the PDF, which costs a render and has a confirm gate.
    // `designTouched` ströks 2026-11-04: en gäst som just importerat sin butik
    // har inte rört designen, så rutan tändes aldrig i WOW-ögonblicket, när
    // länken är som mest relevant (kort adopt-guest-share-link).
    when: (s) => s.rows > 0 && !s.milestones.firstShareAt,
    // SharePanel lives inside the export dialog, so this reuses the ONE event
    // that already has a listener rather than adding a parallel path.
    act: () => window.dispatchEvent(new CustomEvent('produlog:open-export')),
  },
  {
    id: 'fetch-logo',
    slot: SLOTS.AFTER_IMPORT,
    priority: 20,
    labelKey: 'plgFetchLogo',
    gestureKey: 'plgFetchLogoGesture',
    when: (s) => !s.hasLogo && !!s.websiteUrl,
    act: () => window.dispatchEvent(new CustomEvent('produlog:ingest-url', { detail: { url: '' } })),
  },
  {
    id: 'card-text-scale',
    slot: SLOTS.CATALOG_IDLE,
    priority: 50,
    labelKey: 'plgCardText',
    gestureKey: 'plgCardTextGesture',
    // Fem roller hade fem reglage och ingen gemensam spak. Utan den här raden
    // vore gruppen upptäckbar bara för den som råkar markera rätt text.
    when: (s) => s.rows > 0 && s.onCatalog,
    act: null,
  },
  {
    id: 'name-case',
    slot: SLOTS.CATALOG_IDLE,
    priority: 15,
    labelKey: 'plgNameCase',
    gestureKey: 'plgNameCaseGesture',
    // Sex av elva mallar skrev produktnamnen i VERSALER, och fram till
    // `tpl-name-transform-control` gick det inte att ändra alls. Nu går det —
    // men bara för den som gissar att svaret ligger bakom ett klick på ett
    // produktnamn. Namnen är hennes data, så det är värt en rad.
    //
    // Predikatet är SMALT med flit: kortet visas bara när katalogen FAKTISKT
    // renderar versaler. Är namnen redan som hon skrev dem finns det inget att
    // erbjuda, och en tips-ruta om en knapp hon inte behöver är brus.
    when: (s) => s.rows > 0 && s.onCatalog && s.namesUppercase,
    act: null, // gesten ÄR upptäckten; kortet namnger bara var den bor
  },
  {
    id: 'add-object-to-page',
    slot: SLOTS.CATALOG_IDLE,
    priority: 40,
    labelKey: 'plgAddObject',
    gestureKey: 'plgAddObjectGesture',
    // Fanns i + Lägg till hela tiden, men landade på fel sida så fort en
    // produktsida var markerad — förmågan fanns alltså inte i praktiken.
    // Nu ankras objektet i produkten, och det behöver sägas att det går.
    when: (s) => s.rows > 0 && s.onCatalog,
    act: null, // gesten ÄR upptäckten; kortet namnger den bara
  },
  {
    id: 'site-images',
    slot: SLOTS.CATALOG_IDLE,
    priority: 12,
    labelKey: 'plgSiteImages',
    gestureKey: 'plgSiteImagesGesture',
    // `mood-image-chooser`: URL-importen skördar upp till 8 av sajtens egna
    // kampanjbilder, tar den första till omslaget och lämnar resten. Rutan som
    // visar dem bor i katalogens bildpanel, bakom en dragspelssektion — alltså
    // upptäckbar bara för den som redan vet. Den här raden är den ytan som inte
    // kräver det.
    //
    // Predikatet är SMALT: bara medan frågan är obesvarad. Svarar hon (lägger
    // till eller hoppar över) nollas kandidaterna och kortet slutar vara
    // valbart — inget minne att hålla synkat, tillståndet ÄR svaret.
    when: (s) => s.onCatalog && s.siteImageCandidates > 0,
    act: () => window.dispatchEvent(new CustomEvent('produlog:open-site-images')),
  },
  {
    id: 'save-template',
    slot: SLOTS.CATALOG_IDLE,
    priority: 30,
    labelKey: 'plgSaveTemplate',
    gestureKey: 'plgSaveTemplateGesture',
    when: (s) => s.designTouched && s.userTemplates === 0,
    act: null, // tip only until the save-template dialog has an event to open it
  },
  {
    // Arket Anpassa i mobilkatalogen (kort mobile-quality-2026-12). Yta: en rad
    // under sidhuvudet, bara i telefonen. Gest: tryck Anpassa (raden pekar dit).
    // Tillstånd: hon tittar på katalogen i telefonen. Mätning: plg_card +
    // produlog_mobile_adjust_open. Öppnar hon arket räknas det som provat.
    id: 'mobile-adjust',
    slot: SLOTS.MOBILE_CATALOG,
    priority: 10,
    labelKey: 'mcAdjustHint',
    gestureKey: 'mcAdjust',
    when: (s) => !!s.onMobileCatalog,
    act: () => window.dispatchEvent(new CustomEvent('produlog:open-mobile-adjust')),
  },
];

/**
 * The one capability to offer in `slot`, or null.
 *
 * `signals` is the plain state snapshot (see plgSignals); `isQuiet(id)` comes
 * from usePlgStore and enforces the smell rules (tried / dismissed / seen
 * enough). Kept pure so the choice is testable without React.
 */
export function pickCapability(slot, signals, isQuiet) {
  return CAPABILITIES
    .filter((c) => c.slot === slot)
    .filter((c) => !isQuiet(c.id))
    .filter((c) => {
      try { return c.when(signals); } catch { return false; }
    })
    .sort((a, b) => a.priority - b.priority)[0] || null;
}

export function capabilityById(id) {
  return CAPABILITIES.find((c) => c.id === id) || null;
}
