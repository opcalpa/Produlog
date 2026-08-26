// Demo seed — Maja Linen Studio (textiles). Content from the handoff's
// demoSeed.example.json, fitted to the proven useTableStore shape. Column
// NAMES drive the catalog's name/sku/price/category detection, so they matter
// more than `type`. No real imagery (image-library bound to an empty folder).

// P1c category-columns-as-roles: textiles split naturally by ROOM at
// the top level — h3 keeps Bedroom/Dining/Kitchen/Living as the main
// Category (role: category-1). Added h7 Subcategory breaks the room
// into product types (Bedlinen, Tablecloths, …) for sub-grouping.
const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Category', type: 'text', role: 'category-1' },
  { id: 'h4', name: 'Fabric', type: 'text' },
  // Färgvarianter: typen `colors` gör kolumnen till swatchar i stället för en
  // textrad. Värdena är NAMN (Sand, Oat, Pebble…), inte hex — precis som ett
  // riktigt varumärke skriver dem, så demon visar förmågan så som den möts.
  { id: 'h5', name: 'Color', type: 'colors' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Subcategory', type: 'text', role: 'category-2' },
];

const r = (cells) => ({ id: `maja-${cells[1]}`, cells });

const img = (n, name, sku, category) => ({
  id: `maja-img-${n}`,
  name,
  src: `/demo-assets/maja/ml-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

const lifeImg = (file, name) => ({
  id: `maja-life-${file}`,
  name,
  src: `/demo-assets/maja/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});

const PX = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const roleImg = (key, name, sku, category, role, pexelsId, extraTags = []) => ({
  id: `maja-${role}-${key}`,
  name,
  src: PX(pexelsId),
  createdAt: 1747300000000,
  tags: { roles: [role], skus: [sku], categories: [category], tags: extraTags, autoTagged: false },
});

const rows = [
  r(['Lina Bedlinen Set', 'ML-101', 'Bedroom', 'Stonewashed linen 165g', 'Sand', '189', 'Bedlinen']),
  r(['Astrid Tablecloth', 'ML-102', 'Dining', 'Heavy linen 245g', 'Oat', '129', 'Tablecloths']),
  r(['Hanna Apron', 'ML-103', 'Kitchen', 'Linen blend 210g', 'Clay', '59', 'Aprons']),
  r(['Saga Tea Towel', 'ML-104', 'Kitchen', 'Waffle linen 180g', 'Pebble', '24', 'Tea Towels']),
  r(['Ebba Throw', 'ML-105', 'Living', 'Brushed linen 290g', 'Ember', '149', 'Throws']),
  r(['Kerstin Curtain', 'ML-106', 'Living', 'Open weave 120g', 'Bone', '229', 'Curtains']),
  r(['Vera Napkin Set', 'ML-107', 'Dining', 'Soft linen 200g', 'Wheat', '39', 'Napkins']),
  r(['Signe Robe', 'ML-108', 'Bedroom', 'Stonewashed linen 165g', 'Sand', '169', 'Robes']),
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
    // Category section imagery (Pexels, commercial-OK) — calm linen room scenes,
    // one per main room. Each verified for relevance + aesthetic before wiring.
    categoryImages: {
      'Category::Bedroom': PX(8251692),
      'Category::Dining': PX(7118860),
      'Category::Kitchen': PX(8176607),
      'Category::Living': PX(5853827),
    },
    categoryDescriptions: {
      // Cat 1 — Main category descriptions (by room)
      'Category::Bedroom': 'Soft, slow morning rooms.',
      'Category::Dining': 'A long table, a slow meal.',
      'Category::Kitchen': 'Day-to-day pieces.',
      'Category::Living': 'Throws and curtains for an evening room.',
      // Cat 2 — Subcategory descriptions (by product type)
      'Subcategory::Bedlinen': 'Sleep on heritage linen, soft from the first wash.',
      'Subcategory::Robes': 'Stonewashed comfort for slow mornings.',
      'Subcategory::Tablecloths': 'Heavy linen, long enough for the holiday table.',
      'Subcategory::Napkins': 'Hemmed by hand. Made to last.',
      'Subcategory::Aprons': 'Built for the working kitchen.',
      'Subcategory::Tea Towels': 'Quick-drying waffle weave.',
      'Subcategory::Throws': 'Brushed linen with quiet weight.',
      'Subcategory::Curtains': 'Open-weave linen that softens the light.',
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
    // Brand-story / founder image — deliberately DISTINCT from the product
    // lifestyle frames: an editorial B&W portrait at a frosted Nordic window,
    // tying to the Autumn/Winter season without repeating the room scenes.
    brandImage: PX(21342529),
    seasonTitle: 'Long days, slow cloth.',
    seasonSubtitle: 'Autumn / Winter 2026 · Issue 04',
    seasonImage: '/demo-assets/maja/cover.jpg',
    seasonDescription: 'Eight pieces this season. Stonewashed linen, dyed in small batches, and finished by hand at the Halland mill.',
    seasonBgColor: '#1a2018',
  },
  // Front cover background — a warm, sunlit linen bed. Merged onto the default
  // page_front (see useWorkspaceStore) so the cover renders full-bleed with the
  // composed logo/title overlay instead of a bare type cover.
  catalog: {
    specialPages: {
      page_front: { heroImage: PX(8017404) },
    },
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
        // ── Main (existing local assets) ──
        img('101', 'Lina Bedlinen Set', 'ML-101', 'Bedroom'),
        img('102', 'Astrid Tablecloth', 'ML-102', 'Dining'),
        img('103', 'Hanna Apron', 'ML-103', 'Kitchen'),
        img('104', 'Saga Tea Towel', 'ML-104', 'Kitchen'),
        img('105', 'Ebba Throw', 'ML-105', 'Living'),
        img('106', 'Kerstin Curtain', 'ML-106', 'Living'),
        img('107', 'Vera Napkin Set', 'ML-107', 'Dining'),
        img('108', 'Signe Robe', 'ML-108', 'Bedroom'),
        // ── Detail (texture/fabric close-ups, 5 distinct rotated) ──
        roleImg('dt-101', 'Lina Bedlinen — fabric detail', 'ML-101', 'Bedroom', 'detail', 7794365, ['texture','close-up']),
        roleImg('dt-102', 'Astrid Tablecloth — fabric detail', 'ML-102', 'Dining', 'detail', 7794355, ['texture','crumpled']),
        roleImg('dt-103', 'Hanna Apron — fabric detail', 'ML-103', 'Kitchen', 'detail', 7794364, ['texture','rough']),
        roleImg('dt-104', 'Saga Tea Towel — fabric detail', 'ML-104', 'Kitchen', 'detail', 5908326, ['texture','close-up']),
        roleImg('dt-105', 'Ebba Throw — fabric detail', 'ML-105', 'Living', 'detail', 7002964, ['fabric','flat-lay']),
        roleImg('dt-106', 'Kerstin Curtain — fabric detail', 'ML-106', 'Living', 'detail', 7794365, ['texture','close-up']),
        roleImg('dt-107', 'Vera Napkin — fabric detail', 'ML-107', 'Dining', 'detail', 7794355, ['texture','crumpled']),
        roleImg('dt-108', 'Signe Robe — fabric detail', 'ML-108', 'Bedroom', 'detail', 7794364, ['texture','rough']),
        // ── Lifestyle (room scenes, 5 distinct rotated) ──
        roleImg('lf-101', 'Lina Bedlinen — bedroom scene', 'ML-101', 'Bedroom', 'lifestyle', 2029719, ['bedroom','natural-light']),
        roleImg('lf-102', 'Astrid Tablecloth — still life', 'ML-102', 'Dining', 'lifestyle', 8762876, ['still-life','beige']),
        roleImg('lf-103', 'Hanna Apron — interior scene', 'ML-103', 'Kitchen', 'lifestyle', 6603475, ['interior','warm']),
        roleImg('lf-104', 'Saga Tea Towel — interior scene', 'ML-104', 'Kitchen', 'lifestyle', 8251682, ['interior','minimal']),
        roleImg('lf-105', 'Ebba Throw — living scene', 'ML-105', 'Living', 'lifestyle', 4792349, ['bedroom','sunlight']),
        roleImg('lf-106', 'Kerstin Curtain — interior scene', 'ML-106', 'Living', 'lifestyle', 6603475, ['interior','warm']),
        roleImg('lf-107', 'Vera Napkin — still life', 'ML-107', 'Dining', 'lifestyle', 8762876, ['still-life','beige']),
        roleImg('lf-108', 'Signe Robe — bedroom scene', 'ML-108', 'Bedroom', 'lifestyle', 2029719, ['bedroom','natural-light']),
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
