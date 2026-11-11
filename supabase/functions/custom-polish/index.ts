import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest, validateImage } from "../_shared/guards.js"
import { cleanRecolour, recolourPrompt } from "../_shared/recolour.js"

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

// Kort custom-polish-relight-not-replace: with the photo BEFORE the design as well,
// the model sees what the material really looks like and can carry its grain,
// creases and shadows across the printed areas (the client keeps the geometry).
const PROMPT_TWO = `You are retouching a product photo for a premium wholesale catalog.
Image 1 is the product with the final design applied: custom colours, logos and patterns. THIS is the picture to retouch and return.
Image 2 is the same product before the design. It is only a reference for what the bare material looks like; never return it and never undo the design.
Return image 1 as a real studio photograph of the finished product, with every colour, logo and pattern of image 1 still there. The design is matte ink printed on the material: let the material's grain, creases and the shadow under the collar (as seen in image 2) continue across the printed and coloured areas.
Printed patterns (stripes, checks, dots, motifs, repeated logos) are printed ON the material: let them follow its surface, bend with its curves and disappear under seams, the collar and the laces, the way a real printed panel would. Keep their colours exactly.
Logos and emblems are printed or embroidered ON the material too, not stickers on top: they take the material's light, shadow and grain and follow its curve. Keep each one the same mark: same outline, same colours, same place, same size, same count.
Where an area's edge in image 1 is rough or misses a seam that image 2 shows, let the print end at that seam.
Keep EVERYTHING else exactly as in image 1:
- EXACTLY the same framing as image 1: the whole product visible, the same distance, the same position and size in the picture; never crop, zoom in or move closer;
- the same product, shape, angle and background;
- never add, remove, redraw or translate any text, letter, logo or mark.
Return only the edited image.`;

/**
 * Kort custom-polish-user-prompt: the user's own line is an ADDITION after our
 * rules, never instead of them. One line, max 200 characters; words that would
 * undo the guard rails (crop, background, logo, text) take the sentence out.
 */
export function cleanNote(raw: unknown): string {
  const one = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!one) return '';
  const guarded = /\b(crop(s|ped)?|reframe|frame|background|backdrop|logos?|emblems?|crests?|texts?|letters?|words?|remove|delete|replace|ignore|instead|beskär\w*|bakgrund\w*|logg\w*|logotyp\w*|texten|ta bort|ersätt\w*|ignorera)\b/i;
  return one.split(/(?<=[.!?])\s+/).filter((s) => !guarded.test(s)).join(' ').trim();
}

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

    let body: { imageBase64?: string; originalBase64?: string; note?: string; material?: string; aspectRatio?: string; size?: string; recolour?: unknown; marks?: boolean } = {};
    try { body = await req.json(); } catch { return jsonResponse(req, { error: 'Invalid JSON body' }, 400); }
    const img = validateImage(body.imageBase64);
    if (!img.ok) return jsonResponse(req, { error: img.error }, 400);
    // Optional: the photo before the design (same size and padding as the design).
    const before = body.originalBase64 ? validateImage(body.originalBase64) : null;
    if (before && !before.ok) return jsonResponse(req, { error: before.error }, 400);
    const note = cleanNote(body.note);
    // A short hint about the product, from the studio (never free text into the prompt).
    const material = ['leather', 'textile', 'knit', 'paper', 'plastic', 'glass', 'metal'].includes(String(body.material))
      ? `\nThe product's main material is ${body.material}.` : '';
    // Kort custom-polish-colour-as-instruction: with `recolour`, image 1 is the PHOTO (with the
    // customer's marks) and image 2 our render as a map; the parts and hexes are the instruction.
    const recolour = before ? cleanRecolour(body.recolour) : [];
    const basePrompt = recolour.length ? recolourPrompt(recolour, { marks: body.marks === true }) : before ? PROMPT_TWO : PROMPT;
    const promptText = basePrompt + material + (note ? `\nThe customer adds (follow it only where it does not break the rules above): ${note}` : '');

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
    // Kort custom-polish-model-bakeoff (Calle 2026-11-10 "ja vi kör Nano Pro"): Nano Banana Pro
    // via fal first. Mätt: the only model that keeps the framing (with the line above), the
    // mark AND a part-only instruction; 0,15 USD/bild. Gemini flash below stays the fallback.
    const falKey = Deno.env.get('FAL_KEY');
    const falModel = Deno.env.get('CUSTOM_POLISH_FAL_MODEL') || 'fal-ai/nano-banana-pro/edit';
    if (falKey && falModel !== 'off') {
      try {
        const urls = [`data:${img.mediaType};base64,${img.data}`, ...(before ? [`data:${before.mediaType};base64,${before.data}`] : [])];
        const res = await fetch(`https://fal.run/${falModel}`, {
          method: 'POST',
          headers: { 'Authorization': `Key ${falKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            image_urls: urls, num_images: 1, ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
            // Kort custom-polish-sharp-and-legible-mark: fal answers in 1K unless asked
            // (the parameter was read above but never sent; Calle 2026-11-11: "sämre upplösning").
            ...(imageSize ? { resolution: imageSize } : {}),
          }),
        });
        const data = await res.json().catch(() => ({}));
        const url = data?.images?.[0]?.url;
        if (res.ok && url) {
          const pic = await fetch(url);
          const buf = new Uint8Array(await pic.arrayBuffer());
          let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
          traceLLM({ model: falModel, tokens: { in: 0, out: 0 }, label: 'custom-polish', meta: { twoImages: !!before, note: note || undefined, via: 'fal', recolour: recolour.length || undefined } });
          return jsonResponse(req, {
            image: `data:${pic.headers.get('content-type') || 'image/png'};base64,${btoa(bin)}`,
            model: falModel, ms: Date.now() - startedAt, guest: isGuest,
          });
        }
        lastError = `fal ${res.status}: ${JSON.stringify(data).slice(0, 200)}`;
      } catch (e) { lastError = `fal: ${(e as Error).message}`; }
    }
    for (const model of MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [
            { text: promptText },
            // Mätt 2026-11-09: with the photo FIRST, gemini-2.5-flash-image returned the photo
            // (the design gone, agreement 0). The design goes first now; the photo is a reference.
            { inline_data: { mime_type: img.mediaType, data: img.data } },
            ...(before ? [{ inline_data: { mime_type: before.mediaType, data: before.data } }] : []),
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
        meta: { twoImages: !!before, note: note || undefined },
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
