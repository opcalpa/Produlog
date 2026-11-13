// Kort brand-identity-from-store-url, led c (Calle 2026-11-12, "Varumärket är minnet"): what the
// brand holds is used on every surface where it can help. This is the map of WHO reads WHAT, so a
// new surface can be checked against it, and the guard test (tests/unit/brandConsumers.test.js)
// fails when a surface reads the palette's first entry as "the brand colour": that read painted
// the sales page with the placeholder #1a1a2e on 2026-11-12.
//
// paper/text: the catalog renders `documentStyles`; a source or the user puts the brand's own in the
// palette (Background/Text) and the source book (`brandFieldSources`) says so.

export const BRAND_CONSUMERS = Object.freeze({
  logo: ['catalog: page header + cover', 'share: sales page strip', 'share: catalog reading room'],
  paper: ['catalog: catalogBgColor', 'share: sales page paper (pageLook)'],
  text: ['catalog: cellColor', 'share: sales page ink (pageLook)'],
  accent: ['catalog: templates via mapPaletteToTemplate'],
  headingFont: ['brand: profile.headingFont (drawer)', 'catalog: headerFontFamily', 'share: sales page title (pageLook, brand font first)'],
  bodyFont: ['brand: profile.bodyFont (drawer)', 'catalog: fontFamily'],
  contacts: ['share: sales page reply (sales contact first)'],
  website: ['catalog: page header', 'share: sales page link'],
  email: ['share: sales page reply'],
});

export const BRAND_CONSUMER_FILES = Object.freeze([
  'src/lib/customizer/presentation.js',
  'src/components/share/PresentationView.jsx',
  'src/lib/afterImport.js',
  'src/lib/paletteMapping.js',
]);
