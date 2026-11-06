import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest, validateImage } from "../_shared/guards.js"

// custom-polish — kort custom-ai-polish (Calle 2026-11-06: "ok att använda
// API-krediter om det blir snyggt").
//
// Studion gör ALLTID den deterministiska bilden först (zoner, färg, logga,
// mönster: samma recept = samma pixlar). Den här funktionen är tillvalet efter:
// vår bild in, en Gemini-bildmodell ombedd att bara göra ljus och material
// fotoverkliga, en bild ut. Ingen bildmodell håller en logga pixelexakt
// (research 2026-11-06), så KLIENTEN jämför loggans område före och efter och
// visar vår bild om loggan drev. Här görs bara anropet, kvoten och spåret.
//
// En nyckel (GEMINI_API_KEY i Supabase-secrets, inlagd av Calle 2026-11-06).
// Modell: flash-image är snabb och billig (~$0,04/bild); kedjan provar nästa
// om en modell inte finns för nyckeln, så ett namnbyte hos Google inte sänker
// knappen tyst.

const MODELS = (Deno.env.get('CUSTOM_POLISH_MODELS') || 'gemini-2.5-flash-image,gemini-2.5-flash-image-preview')
  .split(',').map((s) => s.trim()).filter(Boolean);
// Ett anrop kostar riktiga pengar: ett lägre tak än textfunktionerna.
const LIMITS = { dailyPerUser: 40, monthlyGlobal: 2000 };
// Gästen (demot) får smaka: tre per dygn och IP, Calles egna tester undantagna.
const GUEST_LIMITS = { dailyPerUser: 3, monthlyGlobal: 300 };

// The ratios the Gemini image models answer in (else they pick their own and
// the picture no longer lines up with ours: mätt 896×1152 för ett 4:5-foto).
const ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];

const PROMPT = `You are retouching a product photo for a premium wholesale catalog.
The image already shows the final design: a product with custom colours, logos and patterns applied to it.
Make it look like a real studio photograph of the finished product: refine the lighting, the material texture and how the coloured, printed or embroidered areas sit in the material (shading, folds, grain).
Keep EVERYTHING else exactly as it is:
- the same product, shape, angle, framing, crop and background;
- every logo, emblem, pattern and colour: same shape, same colours, same position, same size, same count;
- never add, remove, redraw or translate any text, letter, logo or mark.
Return only the edited image.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405);

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return jsonResponse(req, { error: 'Gemini API key not configured' }, 500);

    const userId = userIdFromAuth(req);
    const isGuest = !userId;
    const identity = userId || await guestIdFromRequest(
      req,
      Deno.env.get('GUEST_ID_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
    );
    const usageKey = isGuest ? 'custom-polish-guest' : 'custom-polish';

    let body: { imageBase64?: string; material?: string; aspectRatio?: string; size?: string } = {};
    try { body = await req.json(); } catch { return jsonResponse(req, { error: 'Invalid JSON body' }, 400); }
    const img = validateImage(body.imageBase64);
    if (!img.ok) return jsonResponse(req, { error: img.error }, 400);
    // A short hint about the product, from the studio (never free text into the prompt).
    const material = ['leather', 'textile', 'knit', 'paper', 'plastic', 'glass', 'metal'].includes(String(body.material))
      ? `\nThe product's main material is ${body.material}.` : '';

    // The client pads its picture to one of the model's ratios, so the answer maps back pixel for pixel.
    const aspectRatio = ASPECTS.includes(String(body.aspectRatio)) ? String(body.aspectRatio) : undefined;
    const imageSize = ['1K', '2K'].includes(String(body.size)) ? String(body.size) : undefined;

    const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const over = isGuest
      ? await checkGuestUsage(admin, usageKey, identity, GUEST_LIMITS)
      : await checkUsage(admin, usageKey, identity, LIMITS);
    if (over) {
      if (isGuest && over.status === 429) {
        return jsonResponse(req, { error: 'USER_FACING_You have tried the AI finish a few times today. Create a free account to keep going.', guest: true, signup: true }, 429);
      }
      return jsonResponse(req, { error: over.error, guest: isGuest }, over.status);
    }
    // Bokför före arbetet (samma skäl som ingest-store): taket begränsar anrop, inte utfall.
    if (isGuest) await recordGuestUsage(admin, usageKey, identity);
    else await recordUsage(admin, usageKey, identity);

    const startedAt = Date.now();
    let lastError = '';
    for (const model of MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [
            { text: PROMPT + material },
            { inline_data: { mime_type: img.mediaType, data: img.data } },
          ] }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            ...(aspectRatio || imageSize ? { imageConfig: { ...(aspectRatio ? { aspectRatio } : {}), ...(imageSize && /pro/.test(model) ? { imageSize } : {}) } } : {}),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) { lastError = `model ${model} not found`; continue; }
      if (!res.ok) {
        const msg = data?.error?.message || `Gemini ${res.status}`;
        // Billing/quota problems are Calle's to fix, not the user's: say so plainly.
        const billing = /billing|quota|exceeded|RESOURCE_EXHAUSTED|credit/i.test(msg) || res.status === 429;
        return jsonResponse(req, { error: msg, billing, model }, billing ? 402 : 502);
      }
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const out = parts.find((p: { inlineData?: { data?: string } }) => p.inlineData?.data)?.inlineData;
      traceLLM({
        model,
        tokens: { in: data?.usageMetadata?.promptTokenCount ?? 0, out: data?.usageMetadata?.candidatesTokenCount ?? 0 },
        label: 'custom-polish',
      });
      if (!out) {
        const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || 'no image';
        return jsonResponse(req, { error: `The AI returned no image (${reason}).`, model }, 502);
      }
      return jsonResponse(req, {
        image: `data:${out.mimeType || 'image/png'};base64,${out.data}`,
        model, ms: Date.now() - startedAt, guest: isGuest,
      });
    }
    return jsonResponse(req, { error: lastError || 'No image model available for this key.' }, 502);
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500);
  }
});
