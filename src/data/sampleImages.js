import useImageStore from '../store/useImageStore';

const NOW = Date.now();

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
        images: [
          {
            id: 'img_166058',
            name: 'green-pepper-hand-wash.jpg',
            src: 'https://images.unsplash.com/photo-1556227702-d1e4e7b5c232?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166058', productName: 'Green Pepper Hand Wash 250ml', autoTagged: true },
          },
          {
            id: 'img_166059',
            name: 'oyster-fresh-hand-wash.jpg',
            src: 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166059', productName: 'Oyster Fresh Hand Wash 250ml', autoTagged: true },
          },
          {
            id: 'img_166060',
            name: 'lavender-dreams-body-lotion.jpg',
            src: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166060', productName: 'Lavender Dreams Body Lotion 300ml', autoTagged: true },
          },
          {
            id: 'img_166061',
            name: 'citrus-burst-shampoo.jpg',
            src: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166061', productName: 'Citrus Burst Shampoo 400ml', autoTagged: true },
          },
          {
            id: 'img_166062',
            name: 'rose-petal-conditioner.jpg',
            src: 'https://images.unsplash.com/photo-1631729371254-42c2892f0e6e?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166062', productName: 'Rose Petal Conditioner 400ml', autoTagged: true },
          },
          {
            id: 'img_166063',
            name: 'ocean-breeze-face-wash.jpg',
            src: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166063', productName: 'Ocean Breeze Face Wash 150ml', autoTagged: true },
          },
          {
            id: 'img_166064',
            name: 'honey-oat-body-scrub.jpg',
            src: 'https://images.unsplash.com/photo-1570194065650-d99fb4a38691?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166064', productName: 'Honey & Oat Body Scrub 200ml', autoTagged: true },
          },
          {
            id: 'img_166065',
            name: 'almond-milk-hand-cream.jpg',
            src: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166065', productName: 'Almond Milk Hand Cream 75ml', autoTagged: true },
          },
          {
            id: 'img_166066',
            name: 'eucalyptus-shower-gel.jpg',
            src: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166066', productName: 'Eucalyptus Shower Gel 500ml', autoTagged: true },
          },
          {
            id: 'img_166067',
            name: 'coconut-paradise-body-butter.jpg',
            src: 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166067', productName: 'Coconut Paradise Body Butter 200ml', autoTagged: true },
          },
          {
            id: 'img_166068',
            name: 'tea-tree-purifying-soap.jpg',
            src: 'https://images.unsplash.com/photo-1607006344380-b6775a0824a7?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166068', productName: 'Tea Tree Purifying Soap 100g', autoTagged: true },
          },
          {
            id: 'img_166069',
            name: 'vanilla-bean-body-mist.jpg',
            src: 'https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166069', productName: 'Vanilla Bean Body Mist 150ml', autoTagged: true },
          },
          {
            id: 'img_166070',
            name: 'bergamot-sage-hand-wash.jpg',
            src: 'https://images.unsplash.com/photo-1629198688000-71f23e745571?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166070', productName: 'Bergamot & Sage Hand Wash 250ml', autoTagged: true },
          },
          {
            id: 'img_166071',
            name: 'shea-butter-repair-cream.jpg',
            src: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166071', productName: 'Shea Butter Repair Cream 50ml', autoTagged: true },
          },
          {
            id: 'img_166072',
            name: 'charcoal-detox-face-mask.jpg',
            src: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'main', productSku: '166072', productName: 'Charcoal Detox Face Mask 100ml', autoTagged: true },
          },
        ],
      },
      {
        id: 'demo_detalj',
        name: 'Detail Shots',
        types: ['product'],
        defaultImageRole: 'detail',
        children: [],
        images: [
          {
            id: 'img_det_166058',
            name: 'green-pepper-hand-wash-detail.jpg',
            src: 'https://images.unsplash.com/photo-1563865436914-44ee14a13527?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'detail', productSku: '166058', productName: 'Green Pepper Hand Wash 250ml', autoTagged: true },
          },
          {
            id: 'img_det_166060',
            name: 'lavender-dreams-body-lotion-detail.jpg',
            src: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'detail', productSku: '166060', productName: 'Lavender Dreams Body Lotion 300ml', autoTagged: true },
          },
          {
            id: 'img_det_166063',
            name: 'ocean-breeze-face-wash-detail.jpg',
            src: 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'detail', productSku: '166063', productName: 'Ocean Breeze Face Wash 150ml', autoTagged: true },
          },
          {
            id: 'img_det_166067',
            name: 'coconut-paradise-body-butter-detail.jpg',
            src: 'https://images.unsplash.com/photo-1601612628452-9e99ced43423?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'detail', productSku: '166067', productName: 'Coconut Paradise Body Butter 200ml', autoTagged: true },
          },
          {
            id: 'img_det_166072',
            name: 'charcoal-detox-face-mask-detail.jpg',
            src: 'https://images.unsplash.com/photo-1567721913486-6585f069b332?w=400&h=400&fit=crop',
            createdAt: NOW,
            tags: { type: 'product', imageRole: 'detail', productSku: '166072', productName: 'Charcoal Detox Face Mask 100ml', autoTagged: true },
          },
        ],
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
      {
        id: 'img_life_01',
        name: 'spa-setting.jpg',
        src: 'https://images.unsplash.com/photo-1540555700478-4be289fbec6d?w=400&h=400&fit=crop',
        createdAt: NOW,
        tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true },
      },
      {
        id: 'img_life_02',
        name: 'bathroom-interior.jpg',
        src: 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=400&h=400&fit=crop',
        createdAt: NOW,
        tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true },
      },
      {
        id: 'img_life_03',
        name: 'skincare-routine.jpg',
        src: 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=400&h=400&fit=crop',
        createdAt: NOW,
        tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true },
      },
      {
        id: 'img_life_04',
        name: 'natural-ingredients.jpg',
        src: 'https://images.unsplash.com/photo-1599948128020-9a44505b0228?w=400&h=400&fit=crop',
        createdAt: NOW,
        tags: { type: 'general', imageRole: 'lifestyle', autoTagged: true },
      },
    ],
  },
  {
    id: 'demo_catalog_assets',
    name: 'Catalog Assets',
    types: ['catalog'],
    children: [],
    images: [
      {
        id: 'img_cat_01',
        name: 'marble-texture-bg.jpg',
        src: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&h=600&fit=crop',
        createdAt: NOW,
        tags: { type: 'catalog', imageRole: 'background', autoTagged: true },
      },
      {
        id: 'img_cat_02',
        name: 'minimal-white-bg.jpg',
        src: 'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800&h=600&fit=crop',
        createdAt: NOW,
        tags: { type: 'catalog', imageRole: 'background', autoTagged: true },
      },
      {
        id: 'img_cat_03',
        name: 'soft-gradient-bg.jpg',
        src: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=800&h=600&fit=crop',
        createdAt: NOW,
        tags: { type: 'catalog', imageRole: 'banner', autoTagged: true },
      },
    ],
  },
];

/**
 * Load sample images into the image store, replacing any existing folders.
 * Call this to populate the demo image library.
 */
export function loadSampleImages() {
  const store = useImageStore.getState();
  store.setFolders(sampleImageFolders);
}
