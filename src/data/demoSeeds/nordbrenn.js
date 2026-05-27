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

// Product image bound to a SKU (role 'main' → preferred by useImageLookup).
const img = (n, name, sku, category) => ({
  id: `nb-img-${n}`,
  name,
  src: `/demo-assets/nordbrenn/nb-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

// Lifestyle/library image — no SKU, so it only populates the Assets library.
const lifeImg = (file, name) => ({
  id: `nb-life-${file}`,
  name,
  src: `/demo-assets/nordbrenn/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});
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
    brandLogo: '/demo-assets/nordbrenn/logo.svg',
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
    brandImage: '/demo-assets/nordbrenn/life-1.jpg',
    seasonTitle: 'After dark.',
    seasonSubtitle: 'Collection 2026 · Vol. 02',
    seasonImage: '/demo-assets/nordbrenn/cover.jpg',
    seasonDescription: 'Eight fixtures built around warm, dimmable light — brass, smoked glass and blackened steel.',
    seasonBgColor: '#0e0e0e',
  },
  imageFolders: [
    {
      id: 'nordbrenn-products',
      name: 'Products',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        img('201', 'Brenn Pendant 40', 'NB-201', 'Pendants'),
        img('202', 'Fjord Floor Lamp', 'NB-202', 'Floor'),
        img('203', 'Glöd Table Lamp', 'NB-203', 'Table'),
        img('204', 'Skog Wall Sconce', 'NB-204', 'Wall'),
        img('205', 'Måne Pendant Cluster', 'NB-205', 'Pendants'),
        img('206', 'Lykta Portable Lamp', 'NB-206', 'Table'),
        img('207', 'Norr Floor Reader', 'NB-207', 'Floor'),
        img('208', 'Eld Ceiling Spot', 'NB-208', 'Ceiling'),
      ],
    },
    {
      id: 'nordbrenn-lifestyle',
      name: 'Lifestyle',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        lifeImg('cover', 'After dark — bedroom'),
        lifeImg('life-1', 'Reading corner'),
        lifeImg('life-2', 'Hallway glow'),
      ],
    },
  ],
};
