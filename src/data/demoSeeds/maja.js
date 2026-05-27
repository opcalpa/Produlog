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
    seasonTitle: 'Long days, slow cloth.',
    seasonSubtitle: 'Autumn / Winter 2026 · Issue 04',
    seasonDescription: 'Eight pieces this season. Stonewashed linen, dyed in small batches, and finished by hand at the Halland mill.',
    seasonBgColor: '#1a2018',
  },
  imageFolders: [
    { id: 'maja-products', name: 'Products', children: [], images: [] },
    { id: 'maja-lifestyle', name: 'Lifestyle', children: [], images: [] },
  ],
};
