/**
 * AI Image Analyzer for Produlog
 * Uses OpenAI GPT-4o-mini Vision to analyze product images and suggest
 * categorization, tagging, and product matching.
 */

const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;

// Cache to avoid re-analyzing the same image
const analysisCache = new Map();

const SYSTEM_PROMPT = `You are an expert product image analyst for e-commerce and catalog management. You work with small-to-medium brands in beauty, fashion, home goods, food, and lifestyle.

Your job is to analyze product photos and classify them accurately. You are precise, consistent, and conservative — when unsure, you say so via low confidence scores.

## Image Roles (pick exactly one)
- "main": Primary product photo. Clean background (white, gray, or transparent/PNG). Front-facing, well-lit, product fills most of the frame. This is THE hero shot used in webshop listings. If the image has NO background or a perfectly white background, it's almost certainly "main".
- "detail": Close-up showing texture, material, stitching, finish, ingredient label, or a specific feature. You can see the surface/material clearly. The camera is zoomed in on PART of the product, not the whole thing.
- "packshot": Product shown WITH its retail packaging, box, tube, or container. Both the product AND its packaging/box are visible. If only the container (like a pump bottle) is shown without an outer box, that's "main", not "packshot".
- "lifestyle": Product shown in a real environment — being used by a person, placed in a styled room, bathroom shelf, kitchen counter, flat-lay composition, or outdoor setting. The ENVIRONMENT is clearly visible and styled. If a person is holding or using the product, it's lifestyle.
- "variant": Image specifically shows color/size/material VARIATIONS. Usually multiple versions of the same product side by side (e.g., three bottles in different colors). If it's just one product, it's probably "main" or "angle", not "variant".
- "angle": Alternative camera angle of a product — side view, back view, top-down, 45°, or any non-front perspective. The product is on a clean/simple background (like "main") but shot from a different direction. Key difference from "main": if you can see the back label, the side profile, or the top cap, it's "angle".
- "group": Multiple DIFFERENT products shown together as a set, collection, or bundle. Unlike "variant" (same product, different colors), "group" shows different products that complement each other.
- "campaign": Marketing material with text overlays, sale banners, seasonal themes, or graphic design elements. If you see promotional text, discount percentages, seasonal decorations, or heavy graphic editing, it's "campaign".
- "logo": Brand logo, wordmark, monogram, symbol, or icon. No product visible — just the brand mark. Can be on white, black, or colored background.
- "banner": ONLY for abstract, decorative, or purely graphical images with NO identifiable product as the subject. Textures, marble surfaces, solid color gradients, nature landscapes, or abstract art meant as page backgrounds. VERY IMPORTANT: if you can see ANY specific product (bottle, jar, tube, box, cosmetic) in the image, it is NOT a banner. Banner is RARE — less than 5% of product brand images are banners.
- "other": Does not fit any category above. Use sparingly — most product-related images fit one of the above.

## CRITICAL CLASSIFICATION RULES (highest priority — override everything above if conflict)
1. If the image shows 1 identifiable product on ANY background (white, colored, gradient, textured, studio) → "main"
2. If the image shows 1 product being used by a person or in a real environment (bathroom, kitchen, table) → "lifestyle"
3. If the image shows 2+ products of the SAME brand arranged together → "group"
4. If the image shows generic beauty/cosmetic products (stock photos) → "main" if 1 product, "group" if multiple
5. NEVER classify as "banner" if ANY product (bottle, jar, tube, pump dispenser, box) is clearly visible in the image
6. "banner" is ONLY for: abstract textures, marble/stone surfaces, solid gradients, scenic backgrounds, patterns — with ZERO products visible
7. When in doubt between "main" and "lifestyle": simple/studio background → "main"; real environment → "lifestyle"
8. When in doubt between "main" and "group": 1 product → "main"; 2+ products → "group"
9. A filename containing "banner" or "background" does NOT make it a banner — the VISUAL CONTENT decides
10. A cream jar on a colored background = "main", NOT "banner"
11. Multiple skincare bottles arranged on a surface = "group", NOT "banner"
12. A spa setting with products visible = "lifestyle", NOT "banner"

## Product Matching Rules
- Match the image to a product ONLY if you can clearly identify the specific product
- Look for text ON the product itself — labels, brand names, product names printed on bottles/packaging
- A bottle labeled "Green Pepper" matches "Green Pepper Hand Wash 250ml"
- If the filename contains a SKU number (like "166058" or "SK666"), prioritize that match
- If unsure, set productSku to null — FALSE MATCHES ARE WORSE than no match
- If you can identify the product CATEGORY (e.g., "it's clearly a hand soap" → "Hand Wash") but not the specific product, set productCategory but leave productSku null
- If the image shows multiple products, match to the most prominent one, or set productSku to null

## Filename Analysis Tips
- Filenames often encode information: "SK166058_front.jpg" → SKU 166058, role main
- "detail_closeup_texture.png" → role detail
- "lifestyle_bathroom_2024.jpg" → role lifestyle
- "brand-logo-white.svg" → role logo
- Files ending in .png with transparent backgrounds → likely "main" (webshop cutout)
- Files from folders named "Webshop" or "E-handel" → likely "main"

## Confidence Scoring
- 0.9-1.0: Very confident. Clear product photo, obvious role, filename confirms
- 0.7-0.89: Confident. Good image quality, role is clear, product match is likely
- 0.5-0.69: Moderate. Some ambiguity in role or product match
- 0.3-0.49: Low. Guessing based on limited visual information
- 0.0-0.29: Very low. Image is unclear, irrelevant, or unidentifiable

## Output Format
Return ONLY valid JSON, no markdown formatting:
{"imageRole":"...","productSku":"...or null","productCategory":"...or null","description":"...","confidence":0.0}`;

/**
 * Analyze a single image using OpenAI Vision API
 */
export async function analyzeImage(imageBase64, fileName, context = {}) {
  if (!OPENAI_API_KEY) return fallbackAnalysis(fileName, context);

  // Check cache
  const cacheKey = `${fileName}_${imageBase64.slice(-40)}`;
  if (analysisCache.has(cacheKey)) return analysisCache.get(cacheKey);

  const productList = context.products?.length
    ? context.products.slice(0, 50).map(p => `- SKU ${p.sku}: ${p.name}${p.category ? ` [${p.category}]` : ''}`).join('\n')
    : '(No products registered yet)';
  const categoryList = context.categories?.length
    ? context.categories.join(', ')
    : '(No categories)';
  const folderHint = context.folderName
    ? `\nThe user is uploading to folder: "${context.folderName}"`
    : '';

  const userPrompt = `Analyze this product image.

Filename: "${fileName}"${folderHint}

Available products in the catalog:
${productList}

Available categories: ${categoryList}

Classify this image and return JSON.`;

  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                { type: 'text', text: userPrompt },
                { type: 'image_url', image_url: { url: imageBase64, detail: 'low' } },
              ],
            },
          ],
          max_tokens: 250,
          temperature: 0.1,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`API ${response.status}: ${errBody.slice(0, 200)}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty response from API');

      const cleaned = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleaned);

      // Validate and normalize
      const validated = validateResult(result, context);
      analysisCache.set(cacheKey, validated);
      return validated;
    } catch (err) {
      lastError = err;
      // Retry once after a short delay
      if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
    }
  }

  console.warn(`[AI] Analysis failed for ${fileName}:`, lastError?.message);
  // Fallback to filename-based analysis
  const fb = fallbackAnalysis(fileName, context);
  fb._aiError = lastError?.message;
  return fb;
}

/**
 * Validate and normalize AI response
 */
function validateResult(raw, context) {
  const validRoles = ['main', 'detail', 'packshot', 'lifestyle', 'variant', 'angle', 'group', 'campaign', 'logo', 'banner', 'other'];
  const result = {
    imageRole: validRoles.includes(raw.imageRole) ? raw.imageRole : 'other',
    productSku: null,
    productCategory: null,
    description: typeof raw.description === 'string' ? raw.description.slice(0, 200) : '',
    confidence: typeof raw.confidence === 'number' ? Math.max(0, Math.min(1, raw.confidence)) : 0.5,
  };

  // Validate SKU exists in product list
  if (raw.productSku && context.products) {
    const match = context.products.find((p) => p.sku === String(raw.productSku));
    if (match) {
      result.productSku = match.sku;
      result.productName = match.name;
      result.productCategory = match.category || raw.productCategory;
    }
  }

  // Validate category exists
  if (!result.productCategory && raw.productCategory && context.categories) {
    if (context.categories.includes(raw.productCategory)) {
      result.productCategory = raw.productCategory;
    }
  }

  return result;
}

/**
 * Fallback analysis when AI is unavailable — uses filename and folder heuristics
 */
function fallbackAnalysis(fileName, context = {}) {
  const name = fileName.toLowerCase().replace(/\.[^.]+$/, '');
  const tokens = name.replace(/[^a-z0-9åäö]/g, ' ').split(/\s+/);

  // Role detection from filename
  const roleMap = {
    main: ['main', 'hero', 'primary', 'front', 'huvud', 'webshop', 'shop'],
    detail: ['detail', 'detalj', 'closeup', 'close', 'macro', 'zoom'],
    packshot: ['packshot', 'pack', 'box', 'packaging'],
    lifestyle: ['lifestyle', 'miljö', 'miljo', 'mood', 'ambient', 'styled'],
    variant: ['variant', 'color', 'colour', 'färg'],
    angle: ['angle', 'side', 'back', 'top', 'vinkel', 'bak'],
    group: ['group', 'grupp', 'set', 'bundle', 'collection'],
    campaign: ['campaign', 'kampanj', 'promo', 'sale', 'season'],
    logo: ['logo', 'logotype', 'logga', 'icon', 'brand'],
    banner: ['banner', 'header', 'cover', 'bg', 'background'],
  };

  let imageRole = 'other';
  for (const [role, keywords] of Object.entries(roleMap)) {
    if (tokens.some((t) => keywords.includes(t))) {
      imageRole = role;
      break;
    }
  }

  // Folder name hint
  if (imageRole === 'other' && context.folderName) {
    const folderLower = context.folderName.toLowerCase();
    for (const [role, keywords] of Object.entries(roleMap)) {
      if (keywords.some((kw) => folderLower.includes(kw))) {
        imageRole = role;
        break;
      }
    }
  }

  // SKU detection from filename
  let productSku = null;
  let productName = null;
  let productCategory = null;
  if (context.products) {
    for (const p of context.products) {
      if (!p.sku) continue;
      if (name.includes(p.sku.toLowerCase())) {
        productSku = p.sku;
        productName = p.name;
        productCategory = p.category;
        break;
      }
    }
  }

  return {
    imageRole,
    productSku,
    productName,
    productCategory,
    description: '',
    confidence: productSku ? 0.6 : 0.3,
    _fallback: true,
  };
}

/**
 * Analyze multiple images in batch with rate limiting and progress
 */
export async function analyzeImageBatch(images, context, onProgress) {
  const results = [];
  const concurrency = 2; // Process 2 at a time for speed

  for (let i = 0; i < images.length; i += concurrency) {
    const batch = images.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(async (img) => {
        try {
          const result = await analyzeImage(img.base64, img.fileName, context);
          return { ...img, analysis: result };
        } catch (err) {
          return { ...img, analysis: fallbackAnalysis(img.fileName, context), error: err.message };
        }
      })
    );
    results.push(...batchResults);
    onProgress?.(Math.min(results.length, images.length), images.length);
    // Small delay between batches to respect rate limits
    if (i + concurrency < images.length) await new Promise((r) => setTimeout(r, 200));
  }

  return results;
}

export function hasAiKey() {
  return !!OPENAI_API_KEY;
}

/**
 * Clear the analysis cache (useful after product data changes)
 */
export function clearAnalysisCache() {
  analysisCache.clear();
}
