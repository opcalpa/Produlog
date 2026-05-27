// Demo seed — Maja Linen Studio (textiles). Content from the handoff's
// demoSeed.example.json, fitted to the proven useTableStore shape. Column
// NAMES drive the catalog's name/sku/price/category detection, so they matter
// more than `type`. No real imagery (image-library bound to an empty folder).

const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Category', type: 'text' },
  { id: 'h4', name: 'Fabric', type: 'text' },
  { id: 'h5', name: 'Color', type: 'text' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Image', type: 'image-library', imageType: 'maja-products' },
];

const r = (cells) => ({ id: `maja-${cells[1]}`, cells });

// Library image bound to a product by SKU. role 'main' → preferred by
// useImageLookup; src points at the committed /public asset.
const img = (n, name, sku, category) => ({
  id: `maja-img-${n}`,
  name,
  src: `/demo-assets/maja/ml-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

// Lifestyle/library image — not linked to any SKU, so it only populates the
// Assets library (never resolves as a product image via useImageLookup).
const lifeImg = (file, name) => ({
  id: `maja-life-${file}`,
  name,
  src: `/demo-assets/maja/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});
const rows = [
  r(['Lina Bedlinen Set', 'ML-101', 'Bedroom', 'Stonewashed linen 165g', 'Sand', '189', '']),
  r(['Astrid Tablecloth', 'ML-102', 'Dining', 'Heavy linen 245g', 'Oat', '129', '']),
  r(['Hanna Apron', 'ML-103', 'Kitchen', 'Linen blend 210g', 'Clay', '59', '']),
  r(['Saga Tea Towel', 'ML-104', 'Kitchen', 'Waffle linen 180g', 'Pebble', '24', '']),
  r(['Ebba Throw', 'ML-105', 'Living', 'Brushed linen 290g', 'Ember', '149', '']),
  r(['Kerstin Curtain', 'ML-106', 'Living', 'Open weave 120g', 'Bone', '229', '']),
  r(['Vera Napkin Set', 'ML-107', 'Dining', 'Soft linen 200g', 'Wheat', '39', '']),
  r(['Maja Robe', 'ML-108', 'Bedroom', 'Stonewashed linen 165g', 'Sand', '169', '']),
];

export default {
  brandId: 'maja',
  brandLabel: 'Maja Linen Studio',
  blurb: 'Heritage linen, woven slowly. Eight pieces, warm paper, italic serif.',
  accent: '#c47a4a',
  templateId: 'warm-sand',
  table: {
    headers,
    rows,
    categoryImages: {},
    categoryDescriptions: {
      'Category::Bedroom': 'Soft, slow morning rooms.',
      'Category::Dining': 'A long table, a slow meal.',
      'Category::Kitchen': 'Day-to-day pieces.',
      'Category::Living': 'Throws and curtains for an evening room.',
    },
  },
  profile: {
    companyName: 'Maja Linen AB',
    brandName: 'Maja Linen Studio',
    brandLogo: '/demo-assets/maja/logo.svg',
    tagline: 'Heritage linen, woven slowly.',
    companyAddress: 'Storgatan 24',
    postalCode: '311 23',
    city: 'Falkenberg',
    country: 'Sverige',
    websiteUrl: 'maja-linen.se',
    instagram: '@majalinen',
    brandStory: 'We make what we wanted to live with. Linen woven the slow way, finished by hand in the same Halland mill where it has been done for fifty years. Eight pieces this season — no more.',
    brandColors: [
      { name: 'Ink', hex: '#1a1a1a' },
      { name: 'Paper', hex: '#f3eee4' },
      { name: 'Accent', hex: '#c47a4a' },
      { name: 'Muted', hex: '#736356' },
    ],
    brandImage: '/demo-assets/maja/life-1.jpg',
    seasonTitle: 'Long days, slow cloth.',
    seasonSubtitle: 'Autumn / Winter 2026 · Issue 04',
    seasonImage: '/demo-assets/maja/cover.jpg',
    seasonDescription: 'Eight pieces this season. Stonewashed linen, dyed in small batches, and finished by hand at the Halland mill.',
    seasonBgColor: '#1a2018',
  },
  imageFolders: [
    {
      id: 'maja-products',
      name: 'Products',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      // Curated royalty-free linen imagery (Pexels, commercial-OK). Linked to
      // products by SKU via tags.skus; role 'main' makes useImageLookup prefer
      // them. Served from /public/demo-assets/maja (see CREDITS).
      images: [
        img('101', 'Lina Bedlinen Set', 'ML-101', 'Bedroom'),
        img('102', 'Astrid Tablecloth', 'ML-102', 'Dining'),
        img('103', 'Hanna Apron', 'ML-103', 'Kitchen'),
        img('104', 'Saga Tea Towel', 'ML-104', 'Kitchen'),
        img('105', 'Ebba Throw', 'ML-105', 'Living'),
        img('106', 'Kerstin Curtain', 'ML-106', 'Living'),
        img('107', 'Vera Napkin Set', 'ML-107', 'Dining'),
        img('108', 'Maja Robe', 'ML-108', 'Bedroom'),
      ],
    },
    {
      id: 'maja-lifestyle',
      name: 'Lifestyle',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        lifeImg('cover', 'Bedroom — linen'),
        lifeImg('life-1', 'Linen cushions'),
        lifeImg('life-2', 'Cabin bedroom'),
      ],
    },
  ],
};
