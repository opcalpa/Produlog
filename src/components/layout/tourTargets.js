// THE PLACES REGISTER — every control Kaisa (and the helper) can point at.
//
// Kort `kaisa-knowledge-from-registry` (2026-11-17, spec
// specs/kaisa-roll-2026-11-16.md roll 1): Kaisa's knowledge of WHERE things
// are used to be hand-written in three places (the AI prompt, the rule
// router's keyword list, the FAQ) and nothing made them follow when a surface
// changed — by November she pointed at 7 places and knew nothing about the
// studio. Now this file is the one list:
//   · the AI router gets `targetsForRoute()` in its context (prompt.js has no
//     list of its own any more),
//   · the rule router matches `keys` (commandRules.matchHelpTopic),
//   · the spotlight rings `[data-tour="<id>"]` on the page `surface` names.
// Adding a control: add an entry HERE and `data-tour="<id>"` on the element.
// tests/unit/tourTargets.test.js fails if the anchor or the label is missing
// from the source; tests/e2e/kaisa-anchors.spec.js fails if an always-present
// anchor is missing from its page.
//
// Fields
//   surface  data | catalog | images | brand | studio | current (already on
//            screen everywhere, no navigation)
//   label    the control's VISIBLE name, verbatim (sv/en) — the test checks
//            it exists in translations.js or customizer/strings.js
//   does     one sentence: what the control does, in the user's words
//   keys     rule-router words (lower-case, sv+en). Longer key = stronger.
//   needs    present when the anchor only exists in some state (a section
//            must be open, a photo loaded…); says what, so the e2e test
//            skips it and Kaisa's text can say it
//   prep     optional CustomEvent the spotlight fires while polling
//   fallback true = generic keys; wins only when no other place matches
//   anchor   false = navigation only, no element to ring
//   labelIsDescription  the control has no text of its own (a header cell);
//            the label describes it instead of quoting it

const ROOT = { event: 'produlog:inspector-root' };

export const TOUR_TARGETS = {
  // — Everywhere ———————————————————————————————————————————————
  'tab-products': {
    surface: 'current', prep: { event: 'produlog:main-menu' },
    label: { sv: 'Produkter', en: 'Products' },
    does: { sv: 'Huvudmenyn uppe till vänster, raden Produkter: produkttabellen där du läser in och ändrar produkterna.', en: 'The main menu top left, the Products row: the product table where you import and edit products.' },
    keys: ['produkttabell', 'product table', 'tabellen', 'the table'],
  },
  'tab-catalog': {
    surface: 'current', prep: { event: 'produlog:main-menu' },
    label: { sv: 'Katalog', en: 'Catalog' },
    does: { sv: 'Huvudmenyn uppe till vänster, raden Katalog: katalogen byggd av produkterna. Håll muspekaren över raden för att byta katalog eller skapa en ny. Custom och Bilder står i samma meny.', en: 'The main menu top left, the Catalog row: the catalog built from the products. Hover the row to switch catalog or create a new one. Custom and Images are in the same menu.' },
    keys: ['byta katalog', 'ny katalog', 'flera kataloger', 'switch catalog', 'new catalog', 'another catalog', 'kataloger', 'catalogs'],
  },
  images: {
    surface: 'current', prep: { event: 'produlog:main-menu' },
    label: { sv: 'Bilder', en: 'Images' },
    does: { sv: 'Huvudmenyn uppe till vänster, raden Bilder: ladda upp produktbilder och koppla dem till produkterna.', en: 'The main menu top left, the Images row: upload product photos and link them to products.' },
    keys: ['bild', 'bilder', 'image', 'photo', 'foto'],
  },

  // — Products (the table) —————————————————————————————————————
  'csv-menu': {
    surface: 'data',
    label: { sv: 'Läs in / spara', en: 'Import / save' },
    does: { sv: 'Menyn i tabellens verktygsrad: läs in produkterna från din webbutik (klistra in adressen) eller från ett kalkylark (Excel/CSV), eller spara tabellen som CSV. Det är här produkter läses in.', en: "The menu in the table toolbar: import the products from your web shop (paste its address) or from a spreadsheet (Excel/CSV), or save the table as CSV. This is where products are imported." },
    keys: ['importera', 'import', 'csv', 'excel', 'kalkylark', 'spreadsheet', 'ladda upp produkter', 'upload products', 'läsa in', 'butikens adress', 'shop url'],
  },
  'tools-menu': {
    surface: 'data',
    label: { sv: 'Ordna', en: 'Organize' },
    does: { sv: 'Menyn i tabellens verktygsrad med verktyg för hela tabellen (sortera, städa, fylla i).', en: 'The table toolbar menu with tools for the whole table (sort, clean up, fill in).' },
    keys: ['ordna', 'organize', 'sortera tabellen', 'sort the table'],
  },
  'add-row': {
    surface: 'data',
    label: { sv: 'Lägg till rad', en: 'Add row' },
    does: { sv: 'Raden längst ner i tabellen: lägg till en produkt. Ändra en produkt genom att skriva direkt i cellen.', en: 'The row at the bottom of the table: add a product. Edit a product by typing straight into its cell.' },
    keys: ['lägg till', 'ändra', 'redigera', 'add', 'edit', 'produkt', 'product', 'rad', 'row'],
    // Allmänna verb ("ändra", "lägg till"): räknas bara när inget annat ställe
    // träffar, annars blir "hur ändrar jag loggan?" en fråga om tabellen.
    fallback: true,
  },
  'column-header': {
    surface: 'data',
    label: { sv: 'Kolumnrubriken', en: 'Column header' }, labelIsDescription: true,
    does: { sv: 'Klicka på en kolumnrubrik för att byta namn, typ eller valuta på kolumnen.', en: "Click a column header to change the column's name, type or currency." },
    keys: ['kolumn', 'column', 'valuta', 'currency', 'kolumntyp', 'column type'],
  },

  // — Catalog ———————————————————————————————————————————————————
  'section-template': {
    surface: 'catalog', prep: ROOT,
    label: { sv: 'Mall', en: 'Template' },
    does: { sv: 'Sektionen Mall i katalogens högerpanel: byt utseende på hela katalogen.', en: "The Template section in the catalog's right panel: change the look of the whole catalog." },
    keys: ['mall', 'template', 'utseende', 'look', 'stil', 'style'],
  },
  'template-look': {
    surface: 'catalog', prep: ROOT, needs: 'section-template',
    label: { sv: 'Mallens', en: 'Template’s' },
    does: { sv: 'Under Mall: välj om färger och typsnitt ska vara mallens eller varumärkets (Mallens / Varumärkets).', en: "Under Template: choose whether colours and fonts come from the template or your brand (Template's / Brand's)." },
    keys: ['mallens', 'varumärkets', "template's", "brand's", 'mallens färger', 'egna färger', 'own colours', 'own colors'],
  },
  'section-brand': {
    surface: 'catalog', prep: ROOT,
    label: { sv: 'Varumärke', en: 'Brand' },
    does: { sv: 'Sektionen Varumärke i katalogens högerpanel: logga, färger och typsnitt för hela katalogen.', en: "The Brand section in the catalog's right panel: logo, colours and fonts for the whole catalog." },
    keys: ['varumärke', 'brand', 'logga', 'logo', 'färg', 'color', 'colour', 'typsnitt', 'font'],
  },
  'section-format': {
    surface: 'catalog', prep: ROOT,
    label: { sv: 'Layout', en: 'Layout' },
    does: { sv: 'Sektionen Layout i katalogens högerpanel: tabell eller kort, pappersformat, textstorlek, sidbakgrund och sidhuvud för hela katalogen.', en: "The Layout section in the catalog's right panel: table or cards, paper size, text size, page background and header for the whole catalog." },
    keys: ['textstorlek', 'text size', 'större text', 'mindre text', 'bigger text', 'smaller text', 'format', 'sidformat', 'page size', 'a4'],
  },
  'group-by': {
    surface: 'catalog', prep: { event: 'produlog:content-popover', detail: 'info' },
    label: { sv: 'Produktinfo', en: 'Product info' },
    does: { sv: 'Filter i raden ovanför katalogen, raden Produktinfo: välj vilka fält korten visar. Raden Kapitel under den väljer vilken kolumn som delar katalogen i kapitel.', en: "Filter in the bar above the catalog, the Product info row: choose which fields the cards show. The Chapters row below it picks which column splits the catalog into chapters." },
    keys: ['gruppera', 'kapitel', 'group by', 'chapter', 'grupp', 'vilka fält', 'which fields', 'visa storlek', 'show size'],
  },
  'catalog-products': {
    surface: 'catalog',
    label: { sv: 'Filter', en: 'Filter' },
    does: { sv: 'Filter i raden ovanför katalogen, raden Produkter: välj vilka produkter, kategorier eller kollektioner som är med i just den här katalogen. Knappen visar hur många som är med när några är bortvalda.', en: "Filter in the bar above the catalog, the Products row: choose which products, categories or collections are in this particular catalog. The button shows how many are in when some are left out." },
    keys: ['välja bort', 'välj bort', 'väljer bort', 'bort produkt', 'utan produkt', 'without the product', 'ta bort ur katalogen', 'urval', 'vilka produkter', 'exclude', 'leave out', 'which products', 'selection'],
  },
  'page-rail': {
    surface: 'catalog',
    label: { sv: 'Sidor', en: 'Pages' },
    does: { sv: 'Sidlisten till vänster i katalogen: alla sidor i ordning. Dra för att flytta en sida, plus för att lägga till en.', en: 'The page strip on the left of the catalog: every page in order. Drag to move a page, plus to add one.' },
    keys: ['sidor', 'sida', 'pages', 'page', 'ny sida', 'new page', 'flytta sida', 'move page', 'innehållsförteckning', 'table of contents'],
  },
  cover: {
    surface: 'catalog', needs: 'a front page in the catalog',
    label: { sv: 'Framsida', en: 'Front Page' },
    does: { sv: 'Framsidan är första sidan i sidlisten. Klicka på den och sedan på bilden eller texten på sidan för att ändra omslaget.', en: 'The front page is the first page in the page strip. Click it, then the image or text on the page, to change the cover.' },
    keys: ['omslag', 'framsida', 'cover', 'front page', 'omslagsbild', 'cover image'],
  },
  export: {
    surface: 'catalog',
    label: { sv: 'Exportera', en: 'Export' },
    does: { sv: 'Knappen uppe till höger i katalogen: ladda ner PDF eller kopiera en länk som alltid visar den senaste versionen.', en: 'The button top right in the catalog: download a PDF or copy a link that always shows the latest version.' },
    keys: ['export', 'pdf', 'länk', 'link', 'dela', 'delar', 'share', 'skriv ut', 'print', 'ladda ner', 'download', 'skicka katalogen', 'send the catalog'],
  },

  // — Images ————————————————————————————————————————————————————
  'images-view': {
    surface: 'images',
    label: { sv: 'Produkter', en: 'Products' },
    does: { sv: 'Överst på Bilder: Produkter visar varje produkt med sina bilder, Mappar visar filerna som de laddades upp.', en: 'At the top of Images: Products shows each product with its pictures, Folders shows the files as uploaded.' },
    keys: ['huvudbild', 'main image', 'mappar', 'folders', 'bildroll', 'image role', 'koppla bild', 'link image'],
  },
  'images-bulk': {
    surface: 'images', anchor: false,
    label: { sv: 'Bilder', en: 'Images' },
    does: { sv: 'På Bilder: markera alla och ge dem en roll på en gång.', en: 'On Images: select all and give them a role at once.' },
    keys: [],
  },

  // — Brand ———————————————————————————————————————————————————————
  'brand-fetch': {
    surface: 'brand',
    label: { sv: 'Hämta från din sajt', en: 'Fetch from your site' },
    does: { sv: 'I varumärkets profil (klicka på loggan uppe till vänster): hämta logga, färger, typsnitt och adress från din webbplats. Inte produkterna: de läses in under Läs in / spara i Produkter.', en: 'In the brand profile (click the logo top left): fetch logo, colours, fonts and address from your website. Not the products: those are imported under Import / save in Products.' },
    keys: ['hämta från', 'min webbplats', 'min sajt', 'fetch from', 'my website', 'my site', 'profil', 'profile', 'adress', 'kontaktuppgifter', 'contact details'],
  },

  // — Custom studio ———————————————————————————————————————————————
  'studio-tools': {
    surface: 'studio', needs: 'a product photo',
    label: { sv: 'Verktyg', en: 'Tools' },
    does: { sv: 'Verktygsraden vid bilden i studion: markera, trollstav, rita en yta, pensel och Hitta delarna. Du ritar själv, Kaisa ritar inte.', en: 'The tool strip by the picture in the studio: select, wand, draw an area, brush and Find the parts. You draw yourself; Kaisa does not draw.' },
    keys: ['verktyg', 'tools', 'rita', 'draw', 'pensel', 'brush', 'trollstav', 'wand', 'markera yta', 'select area', 'hitta delarna', 'find the parts'],
  },
  'studio-layers': {
    surface: 'studio',
    label: { sv: 'Lager', en: 'Layers' },
    does: { sv: 'Sektionen Lager i studion: ytorna på produkten (t.ex. kroppen, sulan) som kan få egen färg, mönster eller material.', en: 'The Layers section in the studio: the areas of the product (e.g. body, sole) that can get their own colour, pattern or material.' },
    keys: ['lager', 'layers', 'yta', 'ytor', 'area', 'areas', 'färga', 'recolor', 'recolour', 'mönster', 'pattern', 'material'],
  },
  'studio-customer': {
    surface: 'studio',
    label: { sv: 'Kunden', en: 'Customer' },
    does: { sv: 'Sektionen Kunden i studion: vilken kund (klubb) skissen är till. Byt kund eller klubb genom att klistra in den nya webbadressen, så hämtas loggan och färgerna, eller lägg in en bild.', en: "The Customer section in the studio: which customer (club) the sketch is for. Change customer or club by pasting the new web address to fetch the logo and colours, or add a picture." },
    keys: ['kunden', 'customer', 'klubb', 'club', 'byta klubb', 'change club', 'kundens logga', "customer's logo", 'klubbens färger', 'club colours', 'club colors'],
  },
  'studio-make-real': {
    surface: 'studio', needs: 'a product photo',
    label: { sv: 'Gör den riktig', en: 'Make it real' },
    does: { sv: 'Sektionen Gör den riktig i studion: AI gör skissen till en fotorealistisk produktbild (cirka 30 sekunder). Designen ändras inte.', en: 'The Make it real section in the studio: AI turns the sketch into a photo-real product picture (about 30 seconds). The design does not change.' },
    keys: ['ai-bild', 'ai image', 'riktig produkt', 'real product', 'fotorealistisk', 'photo-real', 'gör den riktig', 'make it real'],
  },
  'studio-share': {
    surface: 'studio', needs: 'a product photo',
    label: { sv: 'Dela', en: 'Share' },
    does: { sv: 'Knappen Dela uppe i studion: gör en säljsida med bilden och kopierar länken, så kunden kan se skissen.', en: 'The Share button at the top of the studio: makes a sales page with the picture and copies the link so the customer can see the sketch.' },
    keys: ['dela', 'delar', 'skissen', 'share', 'dela skiss', 'share sketch', 'säljsida', 'sales page', 'skicka skiss', 'send sketch', 'skicka till kunden', 'send to the customer'],
  },
  'studio-to-catalog': {
    surface: 'studio',
    label: { sv: 'Visa för kunden', en: 'Show the customer' },
    does: { sv: 'Sektionen Visa för kunden i studion: Skapa förslag gör en färdig sida i Katalog med kundens namn, märke och pris och din logga och kontakt. Hälsning och villkor står som exempel att skriva över; sedan Exportera för en länk eller en PDF. Skissen sparas samtidigt som en produkt.', en: "The Show the customer section in the studio: Create a proposal makes a finished page in Catalogue with the customer's name, mark and price and your logo and contact. The greeting and terms are examples to write over; then Export for a link or a PDF. The sketch is saved as a product at the same time." },
    keys: ['visa för kunden', 'show the customer', 'förslag', 'proposal', 'one-pager', 'till katalogen', 'into the catalog', 'lägg i katalogen', 'add to the catalog', 'custom-linje', 'custom line', 'custom edition'],
  },
  'studio-sketches': {
    surface: 'studio', needs: 'at least one saved sketch',
    label: { sv: 'Mina skisser', en: 'My sketches' },
    does: { sv: 'Överst i studions panel: välj mellan dina sparade skisser, döp om eller radera en.', en: "At the top of the studio panel: pick among your saved sketches, rename or delete one." },
    keys: ['skisser', 'sketches', 'mina skisser', 'my sketches', 'skiss', 'sketch', 'radera skiss', 'delete sketch'],
  },
};

// Which surface a pathname is on. Demo paths are the same pages under /demo.
export function routeOfPath(pathname) {
  const p = String(pathname || '/').replace(/^\/demo/, '').replace(/\/$/, '') || '/';
  if (p === '/' || p === '/tables') return 'data';
  if (p.startsWith('/catalog')) return 'catalog';
  if (p.startsWith('/images')) return 'images';
  if (p.startsWith('/custom')) return 'studio';
  if (p.startsWith('/profile')) return 'brand';
  return 'data';
}

export function currentRoute() {
  try { return routeOfPath(window.location.pathname); } catch { return 'data'; }
}

// The register as Kaisa gets it: the current page's places FIRST, then every
// other place (she can send the user there too), in the user's language.
// Compact on purpose — it goes into every AI request.
export function targetsForRoute(route, lang = 'sv') {
  const lg = lang === 'en' ? 'en' : 'sv';
  const all = Object.entries(TOUR_TARGETS);
  const here = all.filter(([, t]) => t.surface === route || t.surface === 'current');
  const elsewhere = all.filter(([, t]) => !(t.surface === route || t.surface === 'current'));
  return [...here, ...elsewhere].map(([id, t]) => ({
    id,
    page: t.surface === 'current' ? 'every page' : t.surface,
    label: t.label[lg],
    does: t.does[lg],
  }));
}

// One line of help for a target, for the panel when the router gave no text.
export function describeTarget(target, lang = 'sv') {
  const t = TOUR_TARGETS[target];
  if (!t) return null;
  const lg = lang === 'en' ? 'en' : 'sv';
  return { label: t.label[lg], text: t.does[lg] };
}

// Optional CustomEvent to fire while waiting for a target to appear.
export function prepForTarget(target) {
  return TOUR_TARGETS[target]?.prep || null;
}

// Resolve the route for a target's surface (demo-aware). Returns null when no
// navigation is needed (surface 'current' or unknown target).
export function routeForTarget(target, isDemo) {
  const surface = TOUR_TARGETS[target]?.surface;
  const base = isDemo ? '/demo' : '';
  switch (surface) {
    case 'data': return base || '/';
    case 'catalog': return `${base}/catalog`;
    case 'images': return `${base}/images`;
    case 'studio': return `${base}/custom`;
    case 'brand': return `${base}/profile`;
    default: return null; // 'current' or unknown — stay put
  }
}

// Is the target already in the DOM right now? Used for hover "peek".
export function targetIsVisible(target) {
  return !!document.querySelector(`[data-tour="${target}"]`);
}
