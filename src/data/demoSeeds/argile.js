// Demo seed — Studio Argile (ceramics). Authored sample data (no real imagery).

const headers = [
  { id: 'h1', name: 'Name', type: 'text' },
  { id: 'h2', name: 'SKU', type: 'text' },
  { id: 'h3', name: 'Category', type: 'text' },
  { id: 'h4', name: 'Material', type: 'text' },
  { id: 'h5', name: 'Dimensions', type: 'text' },
  { id: 'h6', name: 'Price', type: 'text' },
  { id: 'h7', name: 'Image', type: 'image-library', imageType: 'argile-products' },
];

const r = (cells) => ({ id: `ar-${cells[1]}`, cells });

// Product image bound to a SKU (role 'main' → preferred by useImageLookup).
const img = (n, name, sku, category) => ({
  id: `ar-img-${n}`,
  name,
  src: `/demo-assets/argile/ar-${n}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: ['main'], skus: [sku], categories: [category], tags: [], autoTagged: false },
});

// Lifestyle/library image — no SKU, so it only populates the Assets library.
const lifeImg = (file, name) => ({
  id: `ar-life-${file}`,
  name,
  src: `/demo-assets/argile/${file}.jpg`,
  createdAt: 1747300000000,
  tags: { roles: [], skus: [], categories: [], tags: ['lifestyle'], autoTagged: false },
});

// Pexels CDN hotlinks (commercial-OK royalty-free). Role-tagged per SKU so
// useImageLookup's new selectedRole returns packshot/lifestyle when picked.
const PX = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const roleImg = (key, name, sku, category, role, pexelsId, extraTags = []) => ({
  id: `ar-${role}-${key}`,
  name,
  src: PX(pexelsId),
  createdAt: 1747300000000,
  tags: { roles: [role], skus: [sku], categories: [category], tags: extraTags, autoTagged: false },
});
const rows = [
  r(['Galet Vase', 'AR-301', 'Vases', 'Stoneware', 'H 24cm', '89', '']),
  r(['Sable Serving Bowl', 'AR-302', 'Bowls', 'Glazed stoneware', 'Ø 28cm', '69', '']),
  r(['Lune Dinner Plate', 'AR-303', 'Plates', 'Porcelain', 'Ø 27cm', '32', '']),
  r(['Brume Mug', 'AR-304', 'Mugs', 'Stoneware', '30cl', '24', '']),
  r(['Argile Carafe', 'AR-305', 'Drinkware', 'Matte stoneware', '1L', '74', '']),
  r(['Pierre Side Plate', 'AR-306', 'Plates', 'Porcelain', 'Ø 21cm', '26', '']),
  r(['Ondine Bowl Set', 'AR-307', 'Bowls', 'Glazed stoneware', 'Ø 14cm ×4', '96', '']),
  r(['Falaise Planter', 'AR-308', 'Vases', 'Unglazed terracotta', 'H 30cm', '64', '']),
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
    categoryImages: {},
    categoryDescriptions: {
      'Category::Vases': 'Sculptural pieces for stem or stone.',
      'Category::Bowls': 'From the table to the shelf.',
      'Category::Plates': 'Everyday porcelain, thrown thin.',
      'Category::Mugs': 'For the slow morning cup.',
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
    brandImage: '/demo-assets/argile/life-1.jpg',
    seasonTitle: 'Made slowly, used daily.',
    seasonSubtitle: 'Collection 2026',
    seasonImage: '/demo-assets/argile/cover.jpg',
    seasonDescription: 'Eight hand-thrown pieces in matte mineral glazes — stoneware, porcelain and unglazed terracotta.',
    seasonBgColor: '#d4cfc7',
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
        // ── Packshot (single ceramic studio shots, 7 distinct rotated) ──
        roleImg('ps-301', 'Galet Vase — single', 'AR-301', 'Vases', 'packshot', 4022205, ['vase','white-bg']),
        roleImg('ps-302', 'Sable Bowl — single', 'AR-302', 'Bowls', 'packshot', 11840490, ['vase','floral']),
        roleImg('ps-303', 'Lune Plate — single', 'AR-303', 'Plates', 'packshot', 4611612, ['ceramic','collection']),
        roleImg('ps-304', 'Brume Mug — single', 'AR-304', 'Mugs', 'packshot', 360713, ['mug','coffee']),
        roleImg('ps-305', 'Argile Carafe — single', 'AR-305', 'Drinkware', 'packshot', 271696, ['vase','dining-table']),
        roleImg('ps-306', 'Pierre Plate — single', 'AR-306', 'Plates', 'packshot', 1166644, ['vase','plant']),
        roleImg('ps-307', 'Ondine Bowl — single', 'AR-307', 'Bowls', 'packshot', 428403, ['mug','black']),
        roleImg('ps-308', 'Falaise Planter — single', 'AR-308', 'Vases', 'packshot', 4022205, ['vase','white-bg']),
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
