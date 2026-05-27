// Demo seed — Nordbrenn Lighting. Authored sample data (no real imagery).
// Same proven shape as the other seeds; column names drive catalog detection.

const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Category', type: 'text' },
  { id: 'h4', name: 'Material', type: 'text' },
  { id: 'h5', name: 'Light source', type: 'text' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Image', type: 'image-library', imageType: 'nordbrenn-products' },
];

const r = (cells) => ({ id: `nb-${cells[1]}`, cells });
const rows = [
  r(['Brenn Pendant 40', 'NB-201', 'Pendants', 'Brushed brass', 'E27 LED', '2490', '']),
  r(['Fjord Floor Lamp', 'NB-202', 'Floor', 'Powder-coated steel', 'Integrated LED', '3290', '']),
  r(['Glöd Table Lamp', 'NB-203', 'Table', 'Opal glass', 'E14', '1490', '']),
  r(['Skog Wall Sconce', 'NB-204', 'Wall', 'Blackened steel', 'G9 LED', '1190', '']),
  r(['Måne Pendant Cluster', 'NB-205', 'Pendants', 'Smoked glass', '3× E27', '4890', '']),
  r(['Lykta Portable Lamp', 'NB-206', 'Table', 'Anodised aluminium', 'Rechargeable LED', '990', '']),
  r(['Norr Floor Reader', 'NB-207', 'Floor', 'Walnut & brass', 'E27 LED', '3690', '']),
  r(['Eld Ceiling Spot', 'NB-208', 'Ceiling', 'Matte black alloy', 'GU10 LED', '690', '']),
];

export default {
  brandId: 'nordbrenn',
  brandLabel: 'Nordbrenn Lighting',
  blurb: 'Architectural lighting in brass and smoked glass. Dark, dramatic, precise.',
  accent: '#c4814f',
  templateId: 'luxury-noir',
  table: {
    headers,
    rows,
    categoryImages: {},
    categoryDescriptions: {
      'Category::Pendants': 'Statement pieces for above the table.',
      'Category::Floor': 'Reading corners and quiet light.',
      'Category::Table': 'Desk, bedside and shelf.',
      'Category::Wall': 'Sconces that wash a wall.',
    },
  },
  profile: {
    companyName: 'Nordbrenn AB',
    brandName: 'Nordbrenn Lighting',
    tagline: 'Light, made in the north.',
    companyAddress: 'Verkstadsgatan 8',
    postalCode: '417 07',
    city: 'Göteborg',
    country: 'Sverige',
    websiteUrl: 'nordbrenn.se',
    instagram: '@nordbrenn',
    brandStory: 'Nordbrenn began in a Gothenburg metal shop, chasing the warm, low light of a Scandinavian winter evening. Each fixture is assembled by hand from brass, steel and mouth-blown glass — built to throw a soft, deliberate glow.',
    brandColors: [
      { name: 'Noir', hex: '#0e0e0e' },
      { name: 'Brass', hex: '#c4814f' },
      { name: 'Smoke', hex: '#2a2a2a' },
      { name: 'Bone', hex: '#ededed' },
    ],
    seasonTitle: 'After dark.',
    seasonSubtitle: 'Collection 2026 · Vol. 02',
    seasonDescription: 'Eight fixtures built around warm, dimmable light — brass, smoked glass and blackened steel.',
    seasonBgColor: '#0e0e0e',
  },
  imageFolders: [
    { id: 'nordbrenn-products', name: 'Products', children: [], images: [] },
    { id: 'nordbrenn-lifestyle', name: 'Lifestyle', children: [], images: [] },
  ],
};
