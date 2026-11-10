import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest, validateImage } from "../_shared/guards.js"

// custom-bakeoff — kort custom-polish-model-bakeoff (Calle 2026-11-10: "testa fal.ai
// så kör vi bästa bildmotorn via den").
//
// ETT verktyg för jämförelsen, inte en knapp i studion: samma två bilder (designen
// först, fotot som referens) och samma prompt till en bildmodell på fal.ai, en bild
// tillbaka. Skriptet evals/custom-real/bakeoff.mjs anropar den per modell och lägger
// svaren bredvid de andra varianterna åt domaren. Den riktiga putsen (custom-polish)
// rörs inte förrän en vinnare är mätt.
//
// Nyckeln: FAL_KEY (eller FALAI_API_KEY) i Supabase-secrets. Ett anrop kostar riktiga
// pengar, så taket är lågt och globalt; ingen UI anropar den.

const LIMITS = { dailyPerUser: 30, monthlyGlobal: 150 };
const GUEST_LIMITS = { dailyPerUser: 30, monthlyGlobal: 150 };
// Bara fal:s egna modell-id:n (fal-ai/… eller leverantör/…), aldrig en godtycklig URL.
const ENGINE = /^[a-z0-9-]+\/[a-z0-9./_-]+$/;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405);
  try {
    const key = Deno.env.get('FAL_KEY') || Deno.env.get('FALAI_API_KEY');
    if (!key) return jsonResponse(req, { error: 'FAL_KEY not configured' }, 500);

    let body: { engine?: string; prompt?: string; imageBase64?: string; originalBase64?: string; extra?: Record<string, unknown> } = {};
    try { body = await req.json(); } catch { return jsonResponse(req, { error: 'Invalid JSON body' }, 400); }
    const engine = String(body.engine || '');
    if (!ENGINE.test(engine) || engine.length > 80) return jsonResponse(req, { error: 'engine must be a fal model id' }, 400);
    const prompt = String(body.prompt || '').slice(0, 4000);
    if (!prompt) return jsonResponse(req, { error: 'prompt is required' }, 400);
    const img = validateImage(body.imageBase64);
    if (!img.ok) return jsonResponse(req, { error: img.error }, 400);
    const before = body.originalBase64 ? validateImage(body.originalBase64) : null;
    if (before && !before.ok) return jsonResponse(req, { error: before.error }, 400);

    const userId = userIdFromAuth(req);
    const isGuest = !userId;
    const identity = userId || await guestIdFromRequest(req, Deno.env.get('GUEST_ID_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const usageKey = isGuest ? 'custom-bakeoff-guest' : 'custom-bakeoff';
    const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const over = isGuest ? await checkGuestUsage(admin, usageKey, identity, GUEST_LIMITS) : await checkUsage(admin, usageKey, identity, LIMITS);
    if (over) return jsonResponse(req, { error: over.error }, over.status);
    if (isGuest) await recordGuestUsage(admin, usageKey, identity); else await recordUsage(admin, usageKey, identity);

    // Only a few documented knobs pass through (size, steps, safety), never URLs.
    const extra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body.extra || {})) {
      if (/^(num_images|output_format|image_size|aspect_ratio|resolution|guidance_scale|num_inference_steps|seed|enable_safety_checker|safety_tolerance)$/.test(k)
        && ['string', 'number', 'boolean'].includes(typeof v)) extra[k] = v;
    }
    // Seedream wants the size as { width, height } (no 4:5 preset): two numbers, nothing else.
    const size = (body.extra as Record<string, unknown> | undefined)?.image_size as { width?: unknown; height?: unknown } | undefined;
    if (size && typeof size === 'object' && Number.isInteger(size.width) && Number.isInteger(size.height)
      && (size.width as number) >= 256 && (size.width as number) <= 4096 && (size.height as number) >= 256 && (size.height as number) <= 4096) {
      extra.image_size = { width: size.width, height: size.height };
    }
    const urls = [`data:${img.mediaType};base64,${img.data}`, ...(before ? [`data:${before.mediaType};base64,${before.data}`] : [])];
    const startedAt = Date.now();
    const res = await fetch(`https://fal.run/${engine}`, {
      method: 'POST',
      headers: { 'Authorization': `Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, image_urls: urls, num_images: 1, ...extra }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return jsonResponse(req, { error: `fal ${res.status}`, detail: JSON.stringify(data).slice(0, 600), engine }, 502);
    const url = data?.images?.[0]?.url || data?.image?.url;
    if (!url) return jsonResponse(req, { error: 'no image in answer', detail: JSON.stringify(data).slice(0, 600), engine }, 502);
    const pic = await fetch(url);
    const buf = new Uint8Array(await pic.arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const type = pic.headers.get('content-type') || 'image/png';
    return jsonResponse(req, { image: `data:${type};base64,${btoa(bin)}`, engine, ms: Date.now() - startedAt, seed: data?.seed ?? null, guest: isGuest });
  } catch (e) {
    return jsonResponse(req, { error: String((e as Error)?.message || e) }, 500);
  }
});
