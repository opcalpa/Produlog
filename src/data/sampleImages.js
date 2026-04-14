import useImageStore from '../store/useImageStore';

const NOW = Date.now();

// Helper to create a product image entry
const img = (sku, name, src) => ({
  id: `img_${sku}`,
  name: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`,
  src,
  createdAt: NOW,
  tags: { roles: ['main'], skus: [sku], categories: [], tags: [], autoTagged: true },
});

const detailImg = (sku, name, src) => ({
  id: `img_det_${sku}`,
  name: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-detail.jpg`,
  src,
  createdAt: NOW,
  tags: { roles: ['detail'], skus: [sku], categories: [], tags: [], autoTagged: true },
});

/**
 * Product images — webshop-style product shots.
 * White/neutral background, single product, clean composition.
 */
const productImages = [
  // ── HANDS · Hand Wash ──
  img('166058', 'Green Pepper Hand Wash 250ml', 'https://images.unsplash.com/photo-1556227702-d1e4e7b5c232?w=400&h=500&fit=crop'),
  img('166059', 'Oyster Fresh Hand Wash 250ml', 'https://images.unsplash.com/photo-1629198688000-71f23e745571?w=400&h=500&fit=crop'),
  img('166070', 'Bergamot & Sage Hand Wash 250ml', 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=400&h=500&fit=crop'),
  img('166080', 'Wild Juniper Hand Wash 250ml', 'https://images.unsplash.com/photo-1603555591809-d0ca2f6b071a?w=400&h=500&fit=crop'),
  img('166081', 'Cloudberry Hand Wash 250ml', 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=400&h=500&fit=crop'),

  // ── HANDS · Hand Cream ──
  img('166065', 'Almond Milk Hand Cream 75ml', 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?w=400&h=500&fit=crop'),
  img('166071', 'Shea Butter Repair Cream 50ml', 'https://images.unsplash.com/photo-1601049676869-702ea24cfd58?w=400&h=500&fit=crop'),
  img('166082', 'Nordic Birch Hand Cream 75ml', 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&h=500&fit=crop'),
  img('166083', 'Sea Buckthorn Hand Cream 75ml', 'https://images.unsplash.com/photo-1612817288484-6f916006741a?w=400&h=500&fit=crop'),
  img('166084', 'Rose & Sandalwood Hand Cream 75ml', 'https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?w=400&h=500&fit=crop'),

  // ── BODY · Body Lotion ──
  img('166060', 'Lavender Dreams Body Lotion 300ml', 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=400&h=500&fit=crop'),
  img('166085', 'White Tea Body Lotion 300ml', 'https://images.unsplash.com/photo-1570194065650-d99fb4a38691?w=400&h=500&fit=crop'),
  img('166086', 'Midnight Fig Body Lotion 300ml', 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400&h=500&fit=crop'),
  img('166087', 'Oat & Honey Body Lotion 300ml', 'https://images.unsplash.com/photo-1619451334792-150fd785ee74?w=400&h=500&fit=crop'),
  img('166088', 'Arctic Moss Body Lotion 300ml', 'https://images.unsplash.com/photo-1609097154293-1bd9e3c03e68?w=400&h=500&fit=crop'),

  // ── BODY · Shower Gel ──
  img('166066', 'Eucalyptus Shower Gel 500ml', 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=500&fit=crop'),
  img('166089', 'Pine & Cedarwood Shower Gel 500ml', 'https://images.unsplash.com/photo-1607006344380-b6775a0824a7?w=400&h=500&fit=crop'),
  img('166090', 'Grapefruit Morning Shower Gel 500ml', 'https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=400&h=500&fit=crop'),
  img('166091', 'Birch Water Shower Gel 500ml', 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=400&h=500&fit=crop'),
  img('166092', 'Seaweed & Salt Shower Gel 500ml', 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=400&h=500&fit=crop'),

  // ── BODY · Body Scrub ──
  img('166064', 'Honey & Oat Body Scrub 200ml', 'https://images.unsplash.com/photo-1600428877878-1a0ff561a6b7?w=400&h=500&fit=crop'),
  img('166093', 'Coffee & Cardamom Body Scrub 200ml', 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400&h=500&fit=crop'),
  img('166094', 'Pink Clay Body Scrub 200ml', 'https://images.unsplash.com/photo-1601612628452-9e99ced43423?w=400&h=500&fit=crop'),
  img('166095', 'Charcoal & Mint Body Scrub 200ml', 'https://images.unsplash.com/photo-1567721913486-6585f069b332?w=400&h=500&fit=crop'),
  img('166096', 'Lingonberry Enzyme Scrub 200ml', 'https://images.unsplash.com/photo-1614859324967-bfb57f45def9?w=400&h=500&fit=crop'),

  // ── BODY · Body Butter ──
  img('166067', 'Coconut Paradise Body Butter 200ml', 'https://images.unsplash.com/photo-1643185539104-3ae788e0c4d5?w=400&h=500&fit=crop'),
  img('166097', 'Mango & Lime Body Butter 200ml', 'https://images.unsplash.com/photo-1611080541599-8c6dbde130ce?w=400&h=500&fit=crop'),
  img('166098', 'Shea Blossom Body Butter 200ml', 'https://images.unsplash.com/photo-1590393802688-ab3fd9481a14?w=400&h=500&fit=crop'),
  img('166099', 'Winter Pine Body Butter 200ml', 'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?w=400&h=500&fit=crop'),
  img('166100', 'Nordic Blueberry Body Butter 200ml', 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=400&h=500&fit=crop'),

  // ── BODY · Bar Soap ──
  img('166068', 'Tea Tree Purifying Soap 100g', 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=400&h=500&fit=crop'),
  img('166101', 'Oat Milk Gentle Soap 100g', 'https://images.unsplash.com/photo-1607006344380-b6775a0824a7?w=400&h=500&fit=crop'),
  img('166102', 'Tar & Birch Soap 100g', 'https://images.unsplash.com/photo-1612817288484-6f916006741a?w=400&h=500&fit=crop'),
  img('166103', 'Lavender Marseille Soap 100g', 'https://images.unsplash.com/photo-1603555591809-d0ca2f6b071a?w=400&h=500&fit=crop'),
  img('166104', 'Rosemary & Nettle Soap 100g', 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=400&h=500&fit=crop'),

  // ── BODY · Body Mist ──
  img('166069', 'Vanilla Bean Body Mist 150ml', 'https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=400&h=500&fit=crop'),
  img('166105', 'Nordic Lily Body Mist 150ml', 'https://images.unsplash.com/photo-1590393802688-ab3fd9481a14?w=400&h=500&fit=crop'),
  img('166106', 'Cucumber & Mint Body Mist 150ml', 'https://images.unsplash.com/photo-1614859324967-bfb57f45def9?w=400&h=500&fit=crop'),
  img('166107', 'Black Currant Body Mist 150ml', 'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?w=400&h=500&fit=crop'),
  img('166108', 'Peony & Rhubarb Body Mist 150ml', 'https://images.unsplash.com/photo-1643185539104-3ae788e0c4d5?w=400&h=500&fit=crop'),

  // ── HAIR · Shampoo ──
  img('166061', 'Citrus Burst Shampoo 400ml', 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&h=500&fit=crop'),
  img('166109', 'Nettle & Zinc Shampoo 400ml', 'https://images.unsplash.com/photo-1619451334792-150fd785ee74?w=400&h=500&fit=crop'),
  img('166110', 'Argan Repair Shampoo 400ml', 'https://images.unsplash.com/photo-1609097154293-1bd9e3c03e68?w=400&h=500&fit=crop'),
  img('166111', 'Birch Sap Volume Shampoo 400ml', 'https://images.unsplash.com/photo-1556227702-d1e4e7b5c232?w=400&h=500&fit=crop'),
  img('166112', 'Oat Protein Shampoo 400ml', 'https://images.unsplash.com/photo-1611080541599-8c6dbde130ce?w=400&h=500&fit=crop'),

  // ── HAIR · Conditioner ──
  img('166062', 'Rose Petal Conditioner 400ml', 'https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?w=400&h=500&fit=crop'),
  img('166113', 'Honey Glaze Conditioner 400ml', 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=400&h=500&fit=crop'),
  img('166114', 'Arctic Berry Conditioner 400ml', 'https://images.unsplash.com/photo-1570194065650-d99fb4a38691?w=400&h=500&fit=crop'),
  img('166115', 'Coconut Milk Conditioner 400ml', 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=400&h=500&fit=crop'),
  img('166116', 'Mint Scalp Conditioner 400ml', 'https://images.unsplash.com/photo-1629198688000-71f23e745571?w=400&h=500&fit=crop'),

  // ── FACE · Face Wash ──
  img('166063', 'Ocean Breeze Face Wash 150ml', 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=500&fit=crop'),
  img('166117', 'Rosewater Cleansing Gel 150ml', 'https://images.unsplash.com/photo-1612817288484-6f916006741a?w=400&h=500&fit=crop'),
  img('166118', 'Green Clay Purifying Wash 150ml', 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400&h=500&fit=crop'),
  img('166119', 'Oat Milk Gentle Face Wash 150ml', 'https://images.unsplash.com/photo-1603555591809-d0ca2f6b071a?w=400&h=500&fit=crop'),
  img('166120', 'Vitamin C Brightening Wash 150ml', 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?w=400&h=500&fit=crop'),

  // ── FACE · Face Mask ──
  img('166072', 'Charcoal Detox Face Mask 100ml', 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&h=500&fit=crop'),
  img('166121', 'Nordic Berry Glow Mask 100ml', 'https://images.unsplash.com/photo-1614859324967-bfb57f45def9?w=400&h=500&fit=crop'),
  img('166122', 'Honey & Propolis Repair Mask 100ml', 'https://images.unsplash.com/photo-1600428877878-1a0ff561a6b7?w=400&h=500&fit=crop'),
  img('166123', 'Kaolin & Lavender Calm Mask 100ml', 'https://images.unsplash.com/photo-1590393802688-ab3fd9481a14?w=400&h=500&fit=crop'),
  img('166124', 'Sea Algae Hydration Mask 100ml', 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=400&h=500&fit=crop'),
];

/** Detail shots for select products */
const detailImages = [
  detailImg('166058', 'Green Pepper Hand Wash 250ml', 'https://images.unsplash.com/photo-1563865436914-44ee14a13527?w=400&h=400&fit=crop'),
  detailImg('166060', 'Lavender Dreams Body Lotion 300ml', 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400&h=400&fit=crop'),
  detailImg('166063', 'Ocean Breeze Face Wash 150ml', 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=400&h=400&fit=crop'),
  detailImg('166067', 'Coconut Paradise Body Butter 200ml', 'https://images.unsplash.com/photo-1601612628452-9e99ced43423?w=400&h=400&fit=crop'),
  detailImg('166072', 'Charcoal Detox Face Mask 100ml', 'https://images.unsplash.com/photo-1567721913486-6585f069b332?w=400&h=400&fit=crop'),
];

export const sampleImageFolders = [
  {
    id: 'demo_produktbilder',
    name: 'Product Images',
    types: ['product'],
    defaultImageRole: 'main',
    children: [
      {
        id: 'demo_webshop',
        name: 'Webshop',
        types: ['product'],
        defaultImageRole: 'main',
        children: [],
        images: productImages,
      },
      {
        id: 'demo_detalj',
        name: 'Detail Shots',
        types: ['product'],
        defaultImageRole: 'detail',
        children: [],
        images: detailImages,
      },
    ],
    images: [],
  },
  {
    id: 'demo_lifestyle',
    name: 'Lifestyle',
    types: ['general'],
    defaultImageRole: 'lifestyle',
    children: [],
    images: [
      { id: 'img_life_01', name: 'spa-setting.jpg', src: 'https://images.unsplash.com/photo-1540555700478-4be289fbec6d?w=400&h=400&fit=crop', createdAt: NOW, tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true } },
      { id: 'img_life_02', name: 'bathroom-interior.jpg', src: 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=400&h=400&fit=crop', createdAt: NOW, tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true } },
      { id: 'img_life_03', name: 'skincare-routine.jpg', src: 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=400&h=400&fit=crop', createdAt: NOW, tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true } },
      { id: 'img_life_04', name: 'natural-ingredients.jpg', src: 'https://images.unsplash.com/photo-1599948128020-9a44505b0228?w=400&h=400&fit=crop', createdAt: NOW, tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true } },
    ],
  },
  {
    id: 'demo_catalog_assets',
    name: 'Catalog Assets',
    types: ['catalog'],
    children: [],
    images: [
      { id: 'img_cat_01', name: 'marble-texture-bg.jpg', src: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&h=600&fit=crop', createdAt: NOW, tags: { type: 'catalog', imageRole: 'background', autoTagged: true } },
      { id: 'img_cat_02', name: 'minimal-white-bg.jpg', src: 'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800&h=600&fit=crop', createdAt: NOW, tags: { type: 'catalog', imageRole: 'background', autoTagged: true } },
      { id: 'img_cat_03', name: 'soft-gradient-bg.jpg', src: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=800&h=600&fit=crop', createdAt: NOW, tags: { type: 'catalog', imageRole: 'banner', autoTagged: true } },
    ],
  },
];

/**
 * Load sample images into the image store, replacing any existing folders.
 */
export function loadSampleImages() {
  const store = useImageStore.getState();
  store.setFolders(sampleImageFolders);
}
