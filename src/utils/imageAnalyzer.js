/**
 * Smart image analyzer — auto-detects image type, product SKU, category,
 * and image role by analyzing filename and folder path against product data.
 */

// Image type definitions with display labels (legacy — kept for backward compat)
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

// --- Image Roles: describes what kind of photo it is ---
// Labels + descriptions resolve via i18n keys.
export const IMAGE_ROLES = {
  main:      { labelKey: 'roleMain',      descKey: 'roleMainDesc',      color: 'bg-blue-100 text-blue-700',    group: 'product' },
  detail:    { labelKey: 'roleDetail',    descKey: 'roleDetailDesc',    color: 'bg-purple-100 text-purple-700', group: 'product' },
  packshot:  { labelKey: 'rolePackshot',  descKey: 'rolePackshotDesc',  color: 'bg-orange-100 text-orange-700', group: 'product' },
  variant:   { labelKey: 'roleVariant',   descKey: 'roleVariantDesc',   color: 'bg-cyan-100 text-cyan-700',     group: 'product' },
  angle:     { labelKey: 'roleAngle',     descKey: 'roleAngleDesc',     color: 'bg-slate-100 text-slate-700',   group: 'product' },
  lifestyle: { labelKey: 'roleLifestyle', descKey: 'roleLifestyleDesc', color: 'bg-green-100 text-green-700',   group: 'marketing' },
  campaign:  { labelKey: 'roleCampaign',  descKey: 'roleCampaignDesc',  color: 'bg-red-100 text-red-700',       group: 'marketing' },
  group:     { labelKey: 'roleGroup',     descKey: 'roleGroupDesc',     color: 'bg-teal-100 text-teal-700',     group: 'marketing' },
  logo:      { labelKey: 'roleLogo',      descKey: 'roleLogoDesc',      color: 'bg-yellow-100 text-yellow-700', group: 'brand' },
  banner:    { labelKey: 'roleBanner',    descKey: 'roleBannerDesc',    color: 'bg-pink-100 text-pink-700',     group: 'brand' },
  other:     { labelKey: 'roleOther',     descKey: 'roleOtherDesc',     color: 'bg-gray-100 text-gray-600',     group: 'other' },
};

// Grouped roles for hierarchical UI
export const IMAGE_ROLE_GROUPS = [
  { key: 'product',   labelKey: 'roleGroupProduct',   roles: ['main', 'detail', 'packshot', 'variant', 'angle'] },
  { key: 'marketing', labelKey: 'roleGroupMarketing', roles: ['lifestyle', 'campaign', 'group'] },
  { key: 'brand',     labelKey: 'roleGroupBrand',     roles: ['logo', 'banner'] },
  { key: 'other',     labelKey: 'roleGroupOther',     roles: ['other'] },
];

// Group-level roles — allows tagging at group level without picking a specific sub-role
export const GROUP_ROLES = {
  product:   { labelKey: 'groupRoleProduct',   descKey: 'groupRoleProductDesc',   color: 'bg-blue-50 text-blue-600' },
  marketing: { labelKey: 'groupRoleMarketing', descKey: 'groupRoleMarketingDesc', color: 'bg-green-50 text-green-600' },
  brand:     { labelKey: 'groupRoleBrand',     descKey: 'groupRoleBrandDesc',     color: 'bg-yellow-50 text-yellow-600' },
};

// Check if a role value is a group-level role
export function isGroupRole(role) {
  return role in GROUP_ROLES;
}

// Raw role metadata (no translation) — use resolveRole when you have t.
export function getRoleMeta(role) {
  if (!role) return null;
  if (IMAGE_ROLES[role]) return IMAGE_ROLES[role];
  if (GROUP_ROLES[role]) return GROUP_ROLES[role];
  return null;
}

// Resolve role against built-in + custom roles, with i18n.
// customRoles: Array<{ id, label, color, description? }>
// t: translation function (from useT). If omitted, label/description fall back to raw keys.
// Returns: { label, description, color, group } or null
export function resolveRole(role, customRoles = [], t = null) {
  if (!role) return null;
  const builtin = getRoleMeta(role);
  if (builtin) {
    return {
      label: t && builtin.labelKey ? t(builtin.labelKey) : (builtin.labelKey || ''),
      description: t && builtin.descKey ? t(builtin.descKey) : '',
      color: builtin.color,
      group: builtin.group || (GROUP_ROLES[role] ? role : null),
    };
  }
  const found = (customRoles || []).find((r) => r.id === role);
  if (found) {
    return {
      label: found.label,
      description: found.description || '',
      color: found.color,
      group: 'custom',
    };
  }
  return null;
}

// Backward-compat alias (to be removed once all callers migrate).
export const getRoleInfo = getRoleMeta;

// Available color presets for custom roles
export const CUSTOM_ROLE_COLORS = [
  { key: 'blue',    label: 'Blå',    class: 'bg-blue-100 text-blue-700' },
  { key: 'purple',  label: 'Lila',   class: 'bg-purple-100 text-purple-700' },
  { key: 'green',   label: 'Grön',   class: 'bg-green-100 text-green-700' },
  { key: 'amber',   label: 'Amber',  class: 'bg-amber-100 text-amber-700' },
  { key: 'rose',    label: 'Rosa',   class: 'bg-rose-100 text-rose-700' },
  { key: 'cyan',    label: 'Cyan',   class: 'bg-cyan-100 text-cyan-700' },
  { key: 'slate',   label: 'Grå',    class: 'bg-slate-100 text-slate-700' },
  { key: 'lime',    label: 'Lime',   class: 'bg-lime-100 text-lime-700' },
];

// Check if a role belongs to a group (works for both specific and group-level roles)
export function roleMatchesGroup(role, groupKey) {
  if (role === groupKey) return true; // group-level role
  const group = IMAGE_ROLE_GROUPS.find((g) => g.key === groupKey);
  return group ? group.roles.includes(role) : false;
}

// Map old IMAGE_TYPES values to new roles
export const LEGACY_TYPE_TO_ROLE = {
  webshop: 'main',
  detail: 'detail',
  packshot: 'packshot',
  lifestyle: 'lifestyle',
  banner: 'banner',
  logo: 'logo',
  campaign: 'campaign',
  inspiration: 'lifestyle',
};

// Folder name → image role mapping
const FOLDER_ROLE_MAP = {
  webshop: 'main', 'e-handel': 'main', ecommerce: 'main', 'e-commerce': 'main', shop: 'main', produktbilder: 'main',
  lookbook: 'lifestyle', lifestyle: 'lifestyle', miljöbilder: 'lifestyle', 'miljö': 'lifestyle', miljobilder: 'lifestyle', miljo: 'lifestyle',
  detaljbilder: 'detail', detalj: 'detail', detail: 'detail', closeup: 'detail', 'close-up': 'detail',
  packshot: 'packshot', packshots: 'packshot',
  vinklar: 'angle', angles: 'angle', sidor: 'angle',
  varianter: 'variant', variants: 'variant', färger: 'variant',
  grupp: 'group', grupperingar: 'group', set: 'group',
  framsidor: 'banner', framsida: 'banner', cover: 'banner', bakgrunder: 'banner', background: 'banner', backgrounds: 'banner',
  kategoribanners: 'banner', banners: 'banner', banner: 'banner',
  logotyper: 'logo', logos: 'logo', logo: 'logo', logga: 'logo', ikoner: 'logo', icons: 'logo', 'grafiska element': 'logo',
  kampanj: 'campaign', kampanjbilder: 'campaign', campaign: 'campaign',
  'säsong': 'campaign', sasong: 'campaign', season: 'campaign',
  'sociala medier': 'campaign', social: 'campaign', 'social media': 'campaign',
  inspirationsbilder: 'lifestyle', inspiration: 'lifestyle', moodboard: 'lifestyle',
};

// Filename keywords → image role
const FILENAME_ROLE_KEYWORDS = {
  main: 'main', hero: 'main', primary: 'main', huvud: 'main',
  webshop: 'main', web: 'main', shop: 'main', ecom: 'main', front: 'main',
  lifestyle: 'lifestyle', miljö: 'lifestyle', miljo: 'lifestyle', mood: 'lifestyle', ambient: 'lifestyle',
  detail: 'detail', detalj: 'detail', closeup: 'detail', close_up: 'detail', macro: 'detail',
  packshot: 'packshot', pack: 'packshot',
  variant: 'variant', color: 'variant', colour: 'variant', färg: 'variant',
  angle: 'angle', side: 'angle', back: 'angle', top: 'angle', vinkel: 'angle',
  group: 'group', set: 'group', bundle: 'group', grupp: 'group',
  banner: 'banner', header: 'banner', cover: 'banner', bg: 'banner', background: 'banner',
  logo: 'logo', logotype: 'logo', logga: 'logo', icon: 'logo',
  campaign: 'campaign', kampanj: 'campaign', promo: 'campaign', sale: 'campaign',
};

// Folder name → image type mapping (legacy)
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
 * Detect image role from folder path and filename
 */
function detectRole(fileName, folderPath) {
  // 1. Check folder path first
  if (folderPath) {
    const folderParts = folderPath.split('/').map((p) => p.trim().toLowerCase());
    for (const part of folderParts) {
      if (FOLDER_ROLE_MAP[part]) return FOLDER_ROLE_MAP[part];
      const normalized = normalize(part);
      if (FOLDER_ROLE_MAP[normalized]) return FOLDER_ROLE_MAP[normalized];
    }
  }

  // 2. Check filename keywords
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, '');
  const tokens = extractTokens(nameWithoutExt);
  for (const token of tokens) {
    if (FILENAME_ROLE_KEYWORDS[token]) return FILENAME_ROLE_KEYWORDS[token];
  }

  return null; // no role detected
}

/**
 * Detect image type from folder path and filename (legacy)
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
  const role = detectRole(fileName, folderPath);
  const tags = {
    roles: role ? [role] : [],
    skus: [],
    categories: [],
    tags: [],
    autoTagged: true,
  };

  if (!productData) return tags;

  // Try SKU match first (strongest product signal)
  const skuMatch = matchSku(fileName, productData.skus);
  if (skuMatch) {
    tags.skus = [skuMatch];
    const product = productData.products.find((p) => p.sku === skuMatch);
    if (product?.category) tags.categories = [product.category];
    return tags;
  }

  // Try product name match
  const productMatch = matchProductName(fileName, productData.products);
  if (productMatch) {
    tags.skus = [productMatch.sku];
    if (productMatch.category) tags.categories = [productMatch.category];
    return tags;
  }

  // Try category match
  const categoryMatch = matchCategory(fileName, productData.categories);
  if (categoryMatch) {
    tags.categories = [categoryMatch];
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
