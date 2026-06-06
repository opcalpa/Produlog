// Demo seed — Nordbrenn Lighting. Authored sample data (no real imagery).
// Same proven shape as the other seeds; column names drive catalog detection.

// P1c category-columns-as-roles: h3 keeps fixture-type values
// (Pendants, Floor, …) as Subcategory; new Category column groups them
// into Indoor / Outdoor placement contexts.
const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Subcategory', type: 'text', role: 'category-2' },
  { id: 'h4', name: 'Material', type: 'text' },
  { id: 'h5', name: 'Light source', type: 'text' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Category', type: 'text', role: 'category-1' },
  { id: 'h8', name: 'Colors', type: 'colors' },
];

const r = (cells) => ({ id: `nb-${cells[1]}`, cells });

const img = (n, name, sku, category) => ({
  id: `nb-img-${n}`,
  name,
  src: `/demo-assets/nordbrenn/nb-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

const lifeImg = (file, name) => ({
  id: `nb-life-${file}`,
  name,
  src: `/demo-assets/nordbrenn/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});

const PX = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const roleImg = (key, name, sku, category, role, pexelsId, extraTags = []) => ({
  id: `nb-${role}-${key}`,
  name,
  src: PX(pexelsId),
  createdAt: 1747300000000,
  tags: { roles: [role], skus: [sku], categories: [category], tags: extraTags, autoTagged: false },
});

const rows = [
  r(['Brenn Pendant 40', 'NB-201', 'Pendants', 'Brushed brass', 'E27 LED', '2490', 'Indoor', '#c4814f, #0e0e0e, #ededed']),
  r(['Fjord Floor Lamp', 'NB-202', 'Floor', 'Powder-coated steel', 'Integrated LED', '3290', 'Indoor', '#2a2a2a, #ededed']),
  r(['Glöd Table Lamp', 'NB-203', 'Table', 'Opal glass', 'E14', '1490', 'Indoor', '#ededed, #c4814f, #8a6d3b']),
  r(['Skog Wall Sconce', 'NB-204', 'Wall', 'Blackened steel', 'G9 LED', '1190', 'Outdoor', '#0e0e0e, #4a4a4a']),
  r(['Måne Pendant Cluster', 'NB-205', 'Pendants', 'Smoked glass', '3× E27', '4890', 'Indoor', '#2a2a2a, #6b6256, #c4814f']),
  r(['Lykta Portable Lamp', 'NB-206', 'Portable', 'Anodised aluminium', 'Rechargeable LED', '990', 'Outdoor', '#c4814f, #1f2d27, #ededed, #b5651d']),
  r(['Norr Floor Reader', 'NB-207', 'Floor', 'Walnut & brass', 'E27 LED', '3690', 'Indoor', '#6b4423, #c4814f']),
  r(['Eld Ceiling Spot', 'NB-208', 'Ceiling', 'Matte black alloy', 'GU10 LED', '690', 'Indoor', '#0e0e0e, #c4814f, #ededed']),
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
    // Category imagery — dark, warm-lit scenes matching the noir brand. Each
    // verified for relevance + aesthetic before wiring.
    categoryImages: {
      'Category::Indoor': PX(33166091),
      'Category::Outdoor': PX(11718958),
    },
    categoryDescriptions: {
      // Cat 1 — Main category descriptions
      'Category::Indoor': 'Fixtures designed for the considered interior — soft, deliberate glow.',
      'Category::Outdoor': 'Weather-graded fixtures for porches, gardens and gateways.',
      // Cat 2 — Subcategory descriptions
      'Subcategory::Pendants': 'Statement pieces for above the table.',
      'Subcategory::Floor': 'Reading corners and quiet light.',
      'Subcategory::Table': 'Desk, bedside and shelf.',
      'Subcategory::Wall': 'Sconces that wash a wall.',
      'Subcategory::Portable': 'Bring the light with you.',
      'Subcategory::Ceiling': 'Discreet overhead accent.',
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
    // Brand-story / founder image — a dramatic B&W maker backlit by the forge,
    // matching the "began in a Gothenburg metal shop" story; distinct from the
    // warm product interiors.
    brandImage: PX(1268579),
    seasonTitle: 'After dark.',
    seasonSubtitle: 'Collection 2026 · Vol. 02',
    seasonImage: '/demo-assets/nordbrenn/cover.jpg',
    seasonDescription: 'Eight fixtures built around warm, dimmable light — brass, smoked glass and blackened steel.',
    seasonBgColor: '#0e0e0e',
  },
  // Front cover background — a moody, warm-lit interior. Merged onto page_front
  // so the noir cover renders full-bleed with the logo/title overlay.
  catalog: {
    specialPages: {
      page_front: { heroImage: PX(31242611) },
    },
  },
  imageFolders: [
    {
      id: 'nordbrenn-products',
      name: 'Products',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        // ── Main (existing local assets) ──
        img('201', 'Brenn Pendant 40', 'NB-201', 'Pendants'),
        img('202', 'Fjord Floor Lamp', 'NB-202', 'Floor'),
        img('203', 'Glöd Table Lamp', 'NB-203', 'Table'),
        img('204', 'Skog Wall Sconce', 'NB-204', 'Wall'),
        img('205', 'Måne Pendant Cluster', 'NB-205', 'Pendants'),
        img('206', 'Lykta Portable Lamp', 'NB-206', 'Table'),
        img('207', 'Norr Floor Reader', 'NB-207', 'Floor'),
        img('208', 'Eld Ceiling Spot', 'NB-208', 'Ceiling'),
        // ── Detail (single-fixture shots, 7 distinct rotated) ──
        roleImg('dt-201', 'Brenn Pendant — single', 'NB-201', 'Pendants', 'detail', 132340, ['glowing','filament']),
        roleImg('dt-202', 'Fjord Floor — single', 'NB-202', 'Floor', 'detail', 1112598, ['metal','brass-detail']),
        roleImg('dt-203', 'Glöd Table — single', 'NB-203', 'Table', 'detail', 4915557, ['wooden-table','minimal']),
        roleImg('dt-204', 'Skog Wall Sconce — single', 'NB-204', 'Wall', 'detail', 14238329, ['wall-mounted','vintage']),
        roleImg('dt-205', 'Måne Pendant — single', 'NB-205', 'Pendants', 'detail', 9595822, ['glowing','dark-room']),
        roleImg('dt-206', 'Lykta Portable — single', 'NB-206', 'Table', 'detail', 257729, ['table-lamp','still-life']),
        roleImg('dt-207', 'Norr Floor — single', 'NB-207', 'Floor', 'detail', 28380650, ['wall-mounted','golden']),
        roleImg('dt-208', 'Eld Ceiling Spot — single', 'NB-208', 'Ceiling', 'detail', 132340, ['glowing','filament']),
        // ── Lifestyle (warm mood-lit interiors, 6 distinct rotated) ──
        roleImg('lf-201', 'Brenn — living scene', 'NB-201', 'Pendants', 'lifestyle', 7851906, ['living-room','warm']),
        roleImg('lf-202', 'Fjord — dark room', 'NB-202', 'Floor', 'lifestyle', 17027430, ['dark-room','yellow-light']),
        roleImg('lf-203', 'Glöd — dresser scene', 'NB-203', 'Table', 'lifestyle', 6045094, ['dresser','candle']),
        roleImg('lf-204', 'Skog — bedroom scene', 'NB-204', 'Wall', 'lifestyle', 34193301, ['bedroom','bedside']),
        roleImg('lf-205', 'Måne — bedroom scene', 'NB-205', 'Pendants', 'lifestyle', 35509520, ['bedroom','warm']),
        roleImg('lf-206', 'Lykta — cafe scene', 'NB-206', 'Table', 'lifestyle', 3887985, ['cafe','creative']),
        roleImg('lf-207', 'Norr — living scene', 'NB-207', 'Floor', 'lifestyle', 7851906, ['living-room','warm']),
        roleImg('lf-208', 'Eld — dark room', 'NB-208', 'Ceiling', 'lifestyle', 17027430, ['dark-room','yellow-light']),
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
