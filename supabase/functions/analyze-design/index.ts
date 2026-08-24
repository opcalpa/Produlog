import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage } from "../_shared/usage.ts"
import { isSafeRemoteImageURL } from "../_shared/guards.js"

// Design Inspector — sends an inspiration image to Claude vision and returns
// a structured catalog design spec. Raw fetch (Deno edge, no SDK), mirroring
// the analyze-image function. Model: claude-sonnet-4-6 (latest Sonnet).
//
// ⚠️ HÄRDAD 2026-08-25. Klienterna (DesignInspector, brandIngest) krävde redan
// en riktig session, men SERVERN kontrollerade inget — den litade på gatewayens
// verify_jwt, som anon-nyckeln passerar. Klientens login-gate var alltså en
// artighet, inte en grind. Nu krävs `sub` server-side, och anropen mäts.

const DAILY_LIMIT_PER_USER = 30;    // Sonnet + vision, dyraste anropet vi har
const MONTHLY_LIMIT_GLOBAL = 2000;

// isSafeRemoteImageURL bor i _shared/guards.js (Deno + Node) så den kan testas.

// Stable so the prompt-cache prefix never shifts (no timestamps / per-request
// data here). Caching only engages once the cached prefix exceeds the model
// minimum (~2048 tokens for Sonnet 4.6); the marker is harmless below that.
const SYSTEM_PROMPT =
  'You are a senior catalog/brand art director. You are shown a design source — ' +
  'an inspiration image (a brand catalog page, lookbook spread, moodboard, or ' +
  'web/print design) OR the pages of a catalog PDF. When several pages are shown, ' +
  'judge the DOMINANT, consistent visual language across them. ' +
  'Reverse-engineer that visual design language so it can be applied as a product ' +
  'catalog template. Judge the DESIGN, not the photographed products. Extract: ' +
  'the dominant background tone, primary body text color, one accent color, and ' +
  'a heading color (all as #RRGGBB hex, never pure #000000 — use soft near-blacks ' +
  'like #1a1a1a). Identify a heading typeface and a body typeface as widely ' +
  'available font-family names (e.g. "Playfair Display", "DM Sans", "Inter", ' +
  '"Cormorant", "Georgia"). Judge the spacing rhythm as compact, normal, or ' +
  'relaxed. Write one concise sentence describing the aesthetic. Be decisive; ' +
  'always return every field.';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!apiKey) {
      return jsonResponse(req, { error: 'Anthropic API key not configured' }, 500)
    }

    // Riktig inloggad användare krävs — anon-nyckeln bär ingen sub-claim.
    const userId = userIdFromAuth(req);
    if (!userId) {
      return jsonResponse(req, { error: 'USER_FACING_LOGIN: Logga in för att analysera en design.' }, 401)
    }

    const { imageBase64, pdfBase64 } = await req.json()

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const limited = await checkUsage(admin, 'analyze-design', userId, {
      dailyPerUser: DAILY_LIMIT_PER_USER,
      monthlyGlobal: MONTHLY_LIMIT_GLOBAL,
    });
    if (limited) return jsonResponse(req, { error: limited.error }, limited.status)
    // Two sources of design: an IMAGE (uploaded screenshot / inspiration, or a
    // remote image URL) OR a catalog PDF. For a PDF we hand Claude a native
    // `document` block — the model sees the rendered pages itself, so we judge
    // the real layout/fonts/colours/spacing with no client-side rasterisation.
    let sourceBlock: Record<string, unknown>;
    if (pdfBase64 && typeof pdfBase64 === 'string') {
      const data = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
      sourceBlock = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } };
    } else if (imageBase64 && typeof imageBase64 === 'string') {
      // Accept a data URL (uploaded file) or a remote http(s) URL.
      if (imageBase64.startsWith('data:')) {
        const m = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
        if (!m) {
          return new Response(
            JSON.stringify({ error: 'Unsupported image data URL' }),
            { status: 400, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
          )
        }
        sourceBlock = { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } };
      } else if (isSafeRemoteImageURL(imageBase64)) {
        sourceBlock = { type: 'image', source: { type: 'url', url: imageBase64 } };
      } else {
        return jsonResponse(req, { error: 'image URL must be https and public' }, 400)
      }
    } else {
      return jsonResponse(req, { error: 'imageBase64 or pdfBase64 is required' }, 400)
    }

    const schema = {
      type: 'object',
      additionalProperties: false,
      properties: {
        bgColor: { type: 'string' },
        textColor: { type: 'string' },
        accentColor: { type: 'string' },
        headingColor: { type: 'string' },
        bodyFont: { type: 'string' },
        headingFont: { type: 'string' },
        spacing: { type: 'string', enum: ['compact', 'normal', 'relaxed'] },
        description: { type: 'string' },
      },
      required: [
        'bgColor', 'textColor', 'accentColor', 'headingColor',
        'bodyFont', 'headingFont', 'spacing', 'description',
      ],
    };

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: [
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        output_config: { format: { type: 'json_schema', schema } },
        messages: [
          {
            role: 'user',
            content: [
              sourceBlock,
              { type: 'text', text: 'Analyze this design (judge the visual language, not the products shown) and return the catalog design spec.' },
            ],
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return jsonResponse(req, { error: data?.error?.message || 'Anthropic API error' }, response.status)
    }

    // aidev-admin: push en trace for det lyckade anropet (project=produlog).
    traceLLM({
      model: 'claude-sonnet-4-6',
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      label: 'analyze-design',
    });

    await recordUsage(admin, 'analyze-design', userId);

    // With output_config.format the model returns the JSON object as the text
    // of the first content block.
    const content = Array.isArray(data.content)
      ? data.content.find((b: { type: string }) => b.type === 'text')?.text
      : null;

    return jsonResponse(req, { content })
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500)
  }
})
