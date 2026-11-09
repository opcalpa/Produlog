import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest, validateImage } from "../_shared/guards.js"

// custom-parts — kort custom-parts-understand-product (Calle 2026-11-09: "kan AI:n
// först förstå vad det är för produkt och själv tänka ut vilka delar som vore
// logiska, innan den granskar rent visuellt?").
//
// A vision question, TEXT out: what the product is, from which view, and which
// visible parts can take a colour or a print, each with a rough box. Never pixels:
// SAM in the browser draws the edges, starting from these boxes. One call per
// "Hitta delarna", a text model (cheap), the same key and quota pattern as
// custom-polish.

// Mätt 2026-11-09: gemini-2.5-flash och gemini-2.0-flash svarade 404 för nyckeln. Kedjan
// provar alias först och slutar på bildmodellen som putsen redan använder (den läser också
// bilder och kan svara med text).
const MODELS = (Deno.env.get('CUSTOM_PARTS_MODELS') || 'gemini-flash-latest,gemini-3-flash,gemini-2.5-flash,gemini-2.5-flash-lite,gemini-2.5-flash-image')
  .split(',').map((s) => s.trim()).filter(Boolean);
const LIMITS = { dailyPerUser: 60, monthlyGlobal: 4000 };
const GUEST_LIMITS = { dailyPerUser: 10, monthlyGlobal: 1000 };

const PROMPT = `You look at one product photo for a tool where a customer recolours and prints on the product's parts.
First decide what the product is, the camera view, and its main material.
Then list the VISIBLE parts a manufacturer could make in another colour or print on, as separate panels or components (for a shoe: toe cap, vamp, quarter / side panel, heel counter, heel tab, collar, tongue, eyestay, midsole, outsole; for a bag: body, flap, strap, handle, gusset; for a garment: body, sleeve, collar, cuff, pocket, hood).
For each part give a tight box around what is visible of it, in percent of the image width and height (x, y = top-left corner).
Mark parts that cannot take a colour or print (laces, eyelets, zips, metal hardware, shoe trees, stitching alone) with printable false.
Say edge "seam" for a sewn panel and "print" for a moulded or flat part (soles, rubber, plastic).
Answer only with JSON: {"product": string, "view": string, "material": string, "parts": [{"name": string, "box": [x, y, w, h], "material": string, "printable": boolean, "edge": "seam" | "print"}]}.
Use short lower-case English names. At most 10 parts. Never invent parts you cannot see.`;

type Part = { name: string; box: number[]; material?: string; printable?: boolean; edge?: string };

/** Keep only well-formed parts: a name and a box inside 0..100. */
export function cleanParts(raw: unknown) {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const parts = (Array.isArray(r.parts) ? r.parts : []).slice(0, 12).flatMap((p: Part) => {
    const box = Array.isArray(p?.box) ? p.box.map(Number) : [];
    if (!p || typeof p.name !== 'string' || box.length !== 4 || box.some((v) => !Number.isFinite(v))) return [];
    const [x, y, w, h] = box.map((v) => Math.max(0, Math.min(100, v)));
    if (w < 1 || h < 1) return [];
    return [{ name: p.name.trim().toLowerCase().slice(0, 40), box: [x, y, Math.min(w, 100 - x), Math.min(h, 100 - y)],
      material: typeof p.material === 'string' ? p.material.slice(0, 30) : '', printable: p.printable !== false, edge: p.edge === 'print' ? 'print' : 'seam' }];
  });
  const s = (v: unknown) => (typeof v === 'string' ? v.slice(0, 60) : '');
  return { product: s(r.product), view: s(r.view), material: s(r.material), parts };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405);
  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return jsonResponse(req, { error: 'Gemini API key not configured' }, 500);
    const userId = userIdFromAuth(req);
    const isGuest = !userId;
    const identity = userId || await guestIdFromRequest(req, Deno.env.get('GUEST_ID_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const usageKey = isGuest ? 'custom-parts-guest' : 'custom-parts';

    let body: { imageBase64?: string } = {};
    try { body = await req.json(); } catch { return jsonResponse(req, { error: 'Invalid JSON body' }, 400); }
    const img = validateImage(body.imageBase64);
    if (!img.ok) return jsonResponse(req, { error: img.error }, 400);

    const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const over = isGuest ? await checkGuestUsage(admin, usageKey, identity, GUEST_LIMITS) : await checkUsage(admin, usageKey, identity, LIMITS);
    if (over) return jsonResponse(req, { error: over.error, guest: isGuest }, over.status);
    if (isGuest) await recordGuestUsage(admin, usageKey, identity);
    else await recordUsage(admin, usageKey, identity);

    const startedAt = Date.now();
    let lastError = '';
    for (const model of MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: img.mediaType, data: img.data } }] }],
          generationConfig: /image/.test(model) ? { responseModalities: ['TEXT'], temperature: 0.2 } : { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) { lastError = `model ${model} not found`; continue; }
      if (!res.ok) {
        const msg = data?.error?.message || `Gemini ${res.status}`;
        const billing = /billing|quota|exceeded|RESOURCE_EXHAUSTED|credit/i.test(msg) || res.status === 429;
        if (!billing && res.status === 400 && /not supported|unsupported|modalit/i.test(msg)) { lastError = msg; continue; }
        return jsonResponse(req, { error: msg, billing, model }, billing ? 402 : 502);
      }
      const text = (data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
      let parsed: unknown = null;
      try { parsed = JSON.parse(text.replace(/^```(json)?|```$/g, '').trim()); } catch { /* below */ }
      const out = cleanParts(parsed);
      traceLLM({
        model,
        tokens: { in: data?.usageMetadata?.promptTokenCount ?? 0, out: data?.usageMetadata?.candidatesTokenCount ?? 0 },
        label: 'custom-parts',
        meta: { product: out.product, parts: out.parts.length },
      });
      return jsonResponse(req, { ...out, model, ms: Date.now() - startedAt, guest: isGuest });
    }
    return jsonResponse(req, { error: lastError || 'No model available for this key.' }, 502);
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500);
  }
});
