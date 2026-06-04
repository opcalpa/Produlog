// Demo seed — Studio Argile (ceramics). Authored sample data (no real imagery).

// P1c category-columns-as-roles: h3 keeps its sub-level values (Vases,
// Bowls, …) but is now renamed + role-tagged as category-2. Added h7
// "Category" (category-1) groups them into Tableware / Decor.
const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Subcategory', type: 'text', role: 'category-2' },
  { id: 'h4', name: 'Material', type: 'text' },
  { id: 'h5', name: 'Dimensions', type: 'text' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Category', type: 'text', role: 'category-1' },
];

const r = (cells) => ({ id: `ar-${cells[1]}`, cells });

const img = (n, name, sku, category) => ({
  id: `ar-img-${n}`,
  name,
  src: `/demo-assets/argile/ar-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

const lifeImg = (file, name) => ({
  id: `ar-life-${file}`,
  name,
  src: `/demo-assets/argile/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});

const PX = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const roleImg = (key, name, sku, category, role, pexelsId, extraTags = []) => ({
  id: `ar-${role}-${key}`,
  name,
  src: PX(pexelsId),
  createdAt: 1747300000000,
  tags: { roles: [role], skus: [sku], categories: [category], tags: extraTags, autoTagged: false },
});

const rows = [
  r(['Galet Vase', 'AR-301', 'Vases', 'Stoneware', 'H 24cm', '89', 'Decor']),
  r(['Sable Serving Bowl', 'AR-302', 'Bowls', 'Glazed stoneware', 'Ø 28cm', '69', 'Tableware']),
  r(['Lune Dinner Plate', 'AR-303', 'Plates', 'Porcelain', 'Ø 27cm', '32', 'Tableware']),
  r(['Brume Mug', 'AR-304', 'Mugs', 'Stoneware', '30cl', '24', 'Tableware']),
  r(['Argile Carafe', 'AR-305', 'Carafes', 'Matte stoneware', '1L', '74', 'Tableware']),
  r(['Pierre Side Plate', 'AR-306', 'Plates', 'Porcelain', 'Ø 21cm', '26', 'Tableware']),
  r(['Ondine Bowl Set', 'AR-307', 'Bowls', 'Glazed stoneware', 'Ø 14cm ×4', '96', 'Tableware']),
  r(['Falaise Planter', 'AR-308', 'Planters', 'Unglazed terracotta', 'H 30cm', '64', 'Decor']),
];

export default {
  brandId: 'argile',
  brandLabel: 'Studio Argile',
  blurb: 'Hand-thrown ceramics in matte glazes. Warm grey, editorial, quiet.',
  accent: '#9a7b5a',
  templateId: 'aesop-clean',
  table: {
    headers,
    rows,
    // Category imagery — warm, editorial ceramic scenes. Each verified for
    // relevance + aesthetic before wiring.
    categoryImages: {
      'Category::Tableware': PX(6692600),
      'Category::Decor': PX(31122578),
    },
    categoryDescriptions: {
      // Cat 1 — Main category descriptions
      'Category::Tableware': 'Everyday pieces for the table — bowls, plates, mugs, carafes.',
      'Category::Decor': 'Sculptural objects for the room — vessels, planters, vases.',
      // Cat 2 — Subcategory descriptions
      'Subcategory::Vases': 'Sculptural pieces for stem or stone.',
      'Subcategory::Bowls': 'From the table to the shelf.',
      'Subcategory::Plates': 'Everyday porcelain, thrown thin.',
      'Subcategory::Mugs': 'For the slow morning cup.',
      'Subcategory::Carafes': 'Slow water rituals.',
      'Subcategory::Planters': 'Earth meets stoneware.',
    },
  },
  profile: {
    companyName: 'Studio Argile SARL',
    brandName: 'Studio Argile',
    brandLogo: '/demo-assets/argile/logo.svg',
    tagline: 'Clay, by hand.',
    companyAddress: '14 Rue des Potiers',
    postalCode: '13100',
    city: 'Aix-en-Provence',
    country: 'France',
    websiteUrl: 'studio-argile.fr',
    instagram: '@studioargile',
    brandStory: 'Studio Argile is a two-person workshop in Provence. Every piece is thrown on the wheel, dried in the southern air and finished in a matte mineral glaze — small batches, gentle imperfections, made to be used every day.',
    brandColors: [
      { name: 'Clay', hex: '#9a7b5a' },
      { name: 'Warm grey', hex: '#d4cfc7' },
      { name: 'Ink', hex: '#2d2d2d' },
      { name: 'Glaze', hex: '#e8e2d6' },
    ],
    // Brand-story / founder image — a B&W close-up of hands shaping clay on the
    // wheel, matching the "thrown on the wheel, by hand" story; distinct from
    // the warm product still lifes.
    brandImage: PX(357428),
    seasonTitle: 'Made slowly, used daily.',
    seasonSubtitle: 'Collection 2026',
    seasonImage: '/demo-assets/argile/cover.jpg',
    seasonDescription: 'Eight hand-thrown pieces in matte mineral glazes — stoneware, porcelain and unglazed terracotta.',
    seasonBgColor: '#d4cfc7',
  },
  // Front cover background — a warm ceramic table scene. Merged onto page_front
  // so the cover renders full-bleed with the logo/title overlay.
  catalog: {
    specialPages: {
      page_front: { heroImage: PX(14320922) },
    },
  },
  imageFolders: [
    {
      id: 'argile-products',
      name: 'Products',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        // ── Main (existing local assets) ──
        img('301', 'Galet Vase', 'AR-301', 'Vases'),
        img('302', 'Sable Serving Bowl', 'AR-302', 'Bowls'),
        img('303', 'Lune Dinner Plate', 'AR-303', 'Plates'),
        img('304', 'Brume Mug', 'AR-304', 'Mugs'),
        img('305', 'Argile Carafe', 'AR-305', 'Drinkware'),
        img('306', 'Pierre Side Plate', 'AR-306', 'Plates'),
        img('307', 'Ondine Bowl Set', 'AR-307', 'Bowls'),
        img('308', 'Falaise Planter', 'AR-308', 'Vases'),
        // ── Detail (single ceramic studio shots, 7 distinct rotated) ──
        roleImg('dt-301', 'Galet Vase — single', 'AR-301', 'Vases', 'detail', 4022205, ['vase','white-bg']),
        roleImg('dt-302', 'Sable Bowl — single', 'AR-302', 'Bowls', 'detail', 11840490, ['vase','floral']),
        roleImg('dt-303', 'Lune Plate — single', 'AR-303', 'Plates', 'detail', 4611612, ['ceramic','collection']),
        roleImg('dt-304', 'Brume Mug — single', 'AR-304', 'Mugs', 'detail', 360713, ['mug','coffee']),
        roleImg('dt-305', 'Argile Carafe — single', 'AR-305', 'Drinkware', 'detail', 271696, ['vase','dining-table']),
        roleImg('dt-306', 'Pierre Plate — single', 'AR-306', 'Plates', 'detail', 1166644, ['vase','plant']),
        roleImg('dt-307', 'Ondine Bowl — single', 'AR-307', 'Bowls', 'detail', 428403, ['mug','black']),
        roleImg('dt-308', 'Falaise Planter — single', 'AR-308', 'Vases', 'detail', 4022205, ['vase','white-bg']),
        // ── Lifestyle (table settings + kitchen scenes, 6 distinct rotated) ──
        roleImg('lf-301', 'Galet Vase — tableware scene', 'AR-301', 'Vases', 'lifestyle', 11065504, ['still-life','minimal']),
        roleImg('lf-302', 'Sable Bowl — table scene', 'AR-302', 'Bowls', 'lifestyle', 7180611, ['dining-table','top-view']),
        roleImg('lf-303', 'Lune Plate — kitchen scene', 'AR-303', 'Plates', 'lifestyle', 34967669, ['kitchen','indoor']),
        roleImg('lf-304', 'Brume Mug — kitchen scene', 'AR-304', 'Mugs', 'lifestyle', 10397360, ['kitchen','vintage']),
        roleImg('lf-305', 'Argile Carafe — table scene', 'AR-305', 'Drinkware', 'lifestyle', 6739706, ['table-top','crockery']),
        roleImg('lf-306', 'Pierre Plate — still life', 'AR-306', 'Plates', 'lifestyle', 4386350, ['still-life','minimal']),
        roleImg('lf-307', 'Ondine Bowl — tableware scene', 'AR-307', 'Bowls', 'lifestyle', 11065504, ['still-life','minimal']),
        roleImg('lf-308', 'Falaise Planter — kitchen scene', 'AR-308', 'Vases', 'lifestyle', 34967669, ['kitchen','indoor']),
      ],
    },
    {
      id: 'argile-lifestyle',
      name: 'Lifestyle',
      children: [],
      defaults: { roles: [], skus: [], categories: [], tags: [] },
      images: [
        lifeImg('cover', 'Nested bowls'),
        lifeImg('life-1', 'Table still life'),
        lifeImg('life-2', 'Workshop shelf'),
      ],
    },
  ],
};
