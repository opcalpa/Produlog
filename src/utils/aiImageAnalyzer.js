/**
 * AI Image Analyzer for Produlog
 * Uses Claude vision (via the analyze-image edge function, which names the model) to analyze
 * product images and suggest categorization, tagging, and product matching.
 */

import { supabase } from '../lib/supabase';
import { downscaleDataUrl } from '../lib/resizeImage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Cache to avoid re-analyzing the same image
const analysisCache = new Map();

// ⚠️ SYSTEMPROMPTEN BOR NU SERVER-SIDE (supabase/functions/analyze-image/prompt.ts).
// Den skickades tidigare med i request-bodyn, vilket gjorde att vem som helst med
// den publika anon-nyckeln kunde byta ut den och köra egna prompter på Calles
// OpenAI-konto. Kopian nedan är BORTTAGEN med flit — lägg inte tillbaka den.
// Ska klassificeringsdoktrinen ändras görs det i prompt.ts (kräver edge-deploy).


/**
 * Analyze a single image via Supabase Edge Function (server-side Claude proxy)
 */
export async function analyzeImage(imageBase64, fileName, context = {}) {
  if (!SUPABASE_URL) return fallbackAnalysis(fileName, context, 'no-backend');

  // Check cache
  const cacheKey = `${fileName}_${imageBase64.slice(-40)}`;
  if (analysisCache.has(cacheKey)) return analysisCache.get(cacheKey);

  // Utloggad → deterministisk filnamnsanalys, inte ett fel. AI-analysen är en
  // betald opt-in-förmåga (skyddsräcke 2: deterministiskt först), och den
  // härledda rollen är fortfarande användbar.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return fallbackAnalysis(fileName, context, 'signed-out');

  // Kapa till Anthropics egen övre gräns (1568 px). Bilder däröver kostar exakt
  // lika mycket i tokens men tar uppladdningstid och kan slå i 8 MB-taket.
  // Se downscaleDataUrl för mätningen bakom siffran — den kapar INTE hårdare
  // än så, eftersom SKU-matchningen läser text på förpackningen.
  const sendable = await downscaleDataUrl(imageBase64);

  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/analyze-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ imageBase64: sendable, fileName, context }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        // 401 (utloggad) och 429 (takgräns) ändrar sig inte av ett omförsök —
        // att försöka igen bränner bara ett anrop till mot samma tak.
        if (response.status === 401 || response.status === 429) {
          const fb = fallbackAnalysis(fileName, context, response.status === 429 ? 'limit' : 'signed-out');
          fb._aiError = errBody.slice(0, 200);
          return fb;
        }
        throw new Error(`Edge function ${response.status}: ${errBody.slice(0, 200)}`);
      }

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const content = data.content;
      if (!content) throw new Error('Empty response from edge function');

      // Edge-funktionen använder structured output (output_config.format), så
      // svaret ÄR schemat — ingen markdown att fiska ur. Strippningen behålls
      // ändå som gördel-och-hängslen: den är en no-op på ren JSON och kostar
      // ingenting, och den gör klienten bakåtkompatibel med en edge-funktion
      // som ännu inte deployats.
      const cleaned = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleaned);

      const validated = validateResult(result, context);
      analysisCache.set(cacheKey, validated);
      return validated;
    } catch (err) {
      lastError = err;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
    }
  }

  console.warn(`[AI] Analysis failed for ${fileName}:`, lastError?.message);
  const fb = fallbackAnalysis(fileName, context, 'unavailable');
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
function fallbackAnalysis(fileName, context = {}, reason = 'unavailable') {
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
    // 🔑 _fallback ÄR INTE DEKORATION. Den fanns redan men lästes av ingen, och
    // det var precis buggen: filnamnsheuristik presenterades som AI-analys.
    // _fallbackReason gör orsaken visningsbar så användaren får veta VARFÖR.
    _fallback: true,
    _fallbackReason: reason,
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
          return { ...img, analysis: fallbackAnalysis(img.fileName, context, 'unavailable'), error: err.message };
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

// AI-analysen kräver en inloggning: analyzeImage() faller tillbaka på
// filnamnsgissning ('signed-out') utan session. Förr frågades bara om appen
// hade en Supabase-adress, så en utloggad fick frågan "analysera med AI?" och
// sedan filnamnsgissningen (kort `lib-small-fixes`). Nu erbjuds AI bara den
// som är inloggad.
export function hasAiKey(signedIn) {
  return !!SUPABASE_URL && signedIn === true;
}

/**
 * Clear the analysis cache (useful after product data changes)
 */
export function clearAnalysisCache() {
  analysisCache.clear();
}
