/**
 * Smart image analyzer — auto-detects image type, product SKU, and category
 * by analyzing filename and folder path against the product table data.
 */

// Image type definitions with display labels
export const IMAGE_TYPES = {
  webshop: { label: 'Webshop', color: 'bg-blue-100 text-blue-700' },
  lifestyle: { label: 'Lifestyle', color: 'bg-green-100 text-green-700' },
  detail: { label: 'Detalj', color: 'bg-purple-100 text-purple-700' },
  packshot: { label: 'Packshot', color: 'bg-orange-100 text-orange-700' },
  banner: { label: 'Banner', color: 'bg-pink-100 text-pink-700' },
  logo: { label: 'Logo', color: 'bg-yellow-100 text-yellow-700' },
  campaign: { label: 'Kampanj', color: 'bg-red-100 text-red-700' },
  inspiration: { label: 'Inspiration', color: 'bg-teal-100 text-teal-700' },
  uncategorized: { label: 'Okategoriserad', color: 'bg-gray-100 text-gray-600' },
};

// Folder name → image type mapping
const FOLDER_TYPE_MAP = {
  webshop: 'webshop',
  'e-handel': 'webshop',
  ecommerce: 'webshop',
  'e-commerce': 'webshop',
  shop: 'webshop',
  produktbilder: 'webshop',
  lookbook: 'lifestyle',
  lifestyle: 'lifestyle',
  miljöbilder: 'lifestyle',
  'miljö': 'lifestyle',
  miljobilder: 'lifestyle',
  miljo: 'lifestyle',
  detaljbilder: 'detail',
  detalj: 'detail',
  detail: 'detail',
  closeup: 'detail',
  'close-up': 'detail',
  packshot: 'packshot',
  packshots: 'packshot',
  framsidor: 'banner',
  framsida: 'banner',
  cover: 'banner',
  bakgrunder: 'banner',
  background: 'banner',
  backgrounds: 'banner',
  kategoribanners: 'banner',
  banners: 'banner',
  banner: 'banner',
  logotyper: 'logo',
  logos: 'logo',
  logo: 'logo',
  logga: 'logo',
  ikoner: 'logo',
  icons: 'logo',
  'grafiska element': 'logo',
  kampanj: 'campaign',
  kampanjbilder: 'campaign',
  campaign: 'campaign',
  'säsong': 'campaign',
  sasong: 'campaign',
  season: 'campaign',
  'sociala medier': 'campaign',
  social: 'campaign',
  'social media': 'campaign',
  inspirationsbilder: 'inspiration',
  inspiration: 'inspiration',
  moodboard: 'inspiration',
};

// Filename keywords → image type
const FILENAME_TYPE_KEYWORDS = {
  webshop: 'webshop',
  web: 'webshop',
  shop: 'webshop',
  ecom: 'webshop',
  front: 'webshop',
  lifestyle: 'lifestyle',
  miljö: 'lifestyle',
  miljo: 'lifestyle',
  mood: 'lifestyle',
  ambient: 'lifestyle',
  detail: 'detail',
  detalj: 'detail',
  closeup: 'detail',
  close_up: 'detail',
  macro: 'detail',
  packshot: 'packshot',
  pack: 'packshot',
  banner: 'banner',
  hero: 'banner',
  header: 'banner',
  cover: 'banner',
  bg: 'banner',
  background: 'banner',
  logo: 'logo',
  logotype: 'logo',
  logga: 'logo',
  icon: 'logo',
  campaign: 'campaign',
  kampanj: 'campaign',
  promo: 'campaign',
  sale: 'campaign',
  inspiration: 'inspiration',
  inspo: 'inspiration',
};

function normalize(str) {
  return str
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]/g, ' ')
    .trim();
}

function extractTokens(str) {
  return normalize(str).split(/\s+/).filter(Boolean);
}

/**
 * Detect image type from folder path and filename
 */
function detectType(fileName, folderPath) {
  // 1. Check folder path first (strongest signal)
  if (folderPath) {
    const folderParts = folderPath.split('/').map((p) => p.trim().toLowerCase());
    for (const part of folderParts) {
      // Check exact match
      if (FOLDER_TYPE_MAP[part]) return FOLDER_TYPE_MAP[part];
      // Check normalized match
      const normalized = normalize(part);
      if (FOLDER_TYPE_MAP[normalized]) return FOLDER_TYPE_MAP[normalized];
    }
  }

  // 2. Check filename keywords
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, '');
  const tokens = extractTokens(nameWithoutExt);
  for (const token of tokens) {
    if (FILENAME_TYPE_KEYWORDS[token]) return FILENAME_TYPE_KEYWORDS[token];
  }

  return 'uncategorized';
}

/**
 * Try to match a filename against product SKUs
 */
function matchSku(fileName, skus) {
  if (!skus || skus.length === 0) return null;
  const nameNorm = normalize(fileName);
  for (const sku of skus) {
    if (!sku) continue;
    const skuNorm = normalize(sku);
    if (skuNorm && nameNorm.includes(skuNorm)) return sku;
  }
  return null;
}

/**
 * Try to match filename against product names using fuzzy matching
 */
function matchProductName(fileName, products) {
  if (!products || products.length === 0) return null;
  const nameTokens = extractTokens(fileName.replace(/\.[^.]+$/, ''));
  if (nameTokens.length === 0) return null;

  let bestMatch = null;
  let bestScore = 0;

  for (const product of products) {
    if (!product.name) continue;
    const productTokens = extractTokens(product.name);
    // Count how many product name tokens appear in the filename
    let matchCount = 0;
    for (const pt of productTokens) {
      if (pt.length < 3) continue; // skip short words like "ml"
      if (nameTokens.some((nt) => nt.includes(pt) || pt.includes(nt))) {
        matchCount++;
      }
    }
    // Require at least 2 matching tokens for a product name match
    const score = matchCount / productTokens.filter((t) => t.length >= 3).length;
    if (matchCount >= 2 && score > bestScore) {
      bestScore = score;
      bestMatch = product;
    }
  }

  return bestMatch;
}

/**
 * Try to match filename against category names
 */
function matchCategory(fileName, categories) {
  if (!categories || categories.length === 0) return null;
  const nameTokens = extractTokens(fileName.replace(/\.[^.]+$/, ''));

  for (const cat of categories) {
    if (!cat) continue;
    const catTokens = extractTokens(cat);
    // Check if all category tokens appear in filename
    const allMatch = catTokens.every((ct) =>
      ct.length < 3 || nameTokens.some((nt) => nt.includes(ct) || ct.includes(nt))
    );
    if (allMatch && catTokens.filter((t) => t.length >= 3).length > 0) {
      return cat;
    }
  }
  return null;
}

/**
 * Main analysis function — analyzes an image file against product data
 *
 * @param {string} fileName - The image filename
 * @param {string} folderPath - The folder path (e.g., "Produktbilder/Webshop")
 * @param {object} productData - { skus: string[], products: {name, sku}[], categories: string[] }
 * @returns {object} tags - { type, productSku, productName, productCategory, confidence }
 */
export function analyzeImage(fileName, folderPath, productData) {
  const tags = {
    type: detectType(fileName, folderPath),
    productSku: null,
    productName: null,
    productCategory: null,
    autoTagged: true,
  };

  if (!productData) return tags;

  // Try SKU match first (strongest product signal)
  const skuMatch = matchSku(fileName, productData.skus);
  if (skuMatch) {
    tags.productSku = skuMatch;
    // Find corresponding product name
    const product = productData.products.find((p) => p.sku === skuMatch);
    if (product) {
      tags.productName = product.name;
      tags.productCategory = product.category;
    }
    return tags;
  }

  // Try product name match
  const productMatch = matchProductName(fileName, productData.products);
  if (productMatch) {
    tags.productSku = productMatch.sku;
    tags.productName = productMatch.name;
    tags.productCategory = productMatch.category;
    return tags;
  }

  // Try category match
  const categoryMatch = matchCategory(fileName, productData.categories);
  if (categoryMatch) {
    tags.productCategory = categoryMatch;
  }

  return tags;
}

/**
 * Extract product data from the table store for analysis
 */
export function extractProductData(headers, rows) {
  const skuIndex = headers.findIndex(
    (h) => h.name.toLowerCase() === 'sku' || h.name.toLowerCase() === 'artikelnr'
  );
  const nameIndex = headers.findIndex(
    (h) => h.name.toLowerCase() === 'name' || h.name.toLowerCase() === 'namn' || h.name.toLowerCase() === 'produktnamn'
  );
  // Find category columns (any column with "category" or "kategori" in name)
  const categoryIndices = headers
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /category|kategori/i.test(h.name))
    .map(({ i }) => i);

  const skus = skuIndex >= 0 ? rows.map((r) => r.cells[skuIndex]).filter(Boolean) : [];

  const products = rows
    .map((r) => ({
      name: nameIndex >= 0 ? r.cells[nameIndex] : null,
      sku: skuIndex >= 0 ? r.cells[skuIndex] : null,
      category: categoryIndices.length > 0 ? r.cells[categoryIndices[0]] : null,
    }))
    .filter((p) => p.name || p.sku);

  // Collect unique categories
  const categorySet = new Set();
  for (const row of rows) {
    for (const ci of categoryIndices) {
      if (row.cells[ci]) categorySet.add(row.cells[ci]);
    }
  }

  return {
    skus,
    products,
    categories: [...categorySet],
  };
}
