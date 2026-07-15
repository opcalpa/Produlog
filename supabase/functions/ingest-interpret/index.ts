import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"

// ingest-interpret — folder-ingest Fas 2 slice B: the "request afterward" step,
// automated. When a dropped folder contains a file the deterministic engine
// couldn't parse (a PDF price list / product sheet), this turns it into product
// rows so the catalog fills itself. ONE bounded Claude call with a native PDF
// document block + structured output. Opt-in, server-key, cost-capped — the base
// folder ingest stays 0 credits; this is the only credit-spending step.
//
// Pattern mirrors vibe-refine (agent_route_cache / agent_route_usage, no new
// migration): cache on the file's content hash, shared per-user daily + global
// monthly cap, token cap, meter via traceLLM.
//
// MODEL: Haiku 4.5 reads PDFs natively and keeps this cheap. If extraction
// accuracy on dense price lists needs more, swap MODEL to 'claude-opus-4-8'
// (one line) — Opus reads documents markedly better at higher cost.

const VERSION = 'ingest-interpret:v1';
const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 4096;
const DAILY_LIMIT_PER_USER = 30;
const MONTHLY_LIMIT_GLOBAL = 3000;
// Base64 payload cap (~15 MB file). Native PDF input allows 32 MB requests; we
// stay well under so one big drop can't blow the function's memory/time.
const MAX_BASE64_LEN = 20 * 1024 * 1024;

const ALLOWED_ORIGINS = [
  'http://localhost:5003',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'https://getprodulog.com',
  'https://www.getprodulog.com',
  'https://produlog.pages.dev',
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(req: Request, obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

function userIdFromAuth(req: Request): string | null {
  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const SYSTEM_PROMPT =
  'You extract a clean product table from a supplier document (a PDF price list, ' +
  'product sheet, or catalogue). Read the whole document and return ONE row per ' +
  'distinct sellable product. For each: the product name, its article number / ' +
  'SKU if present (else empty), its price as it appears (keep the number and any ' +
  'currency, e.g. "1 495 kr" — do NOT invent a currency), and a category if the ' +
  'document groups products (else empty). Skip headers, footers, legal text, ' +
  'totals, and shipping lines — only real products. If a value is not in the ' +
  'document, return an empty string; never guess. Write one short note on what ' +
  'the document was and anything you skipped or were unsure about.';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    products: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          sku: { type: 'string' },
          price: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['name', 'sku', 'price', 'category'],
      },
    },
    note: { type: 'string' },
  },
  required: ['products', 'note'],
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json(req, { error: 'Anthropic API key not configured' }, 500);

    const userId = userIdFromAuth(req);
    if (!userId) return json(req, { error: 'USER_FACING_LOGIN: Log in to interpret documents with AI.' }, 401);

    const { fileName, mediaType, dataBase64 } = await req.json();
    if (!dataBase64 || typeof dataBase64 !== 'string') return json(req, { error: 'dataBase64 is required' }, 400);
    if (dataBase64.length > MAX_BASE64_LEN) {
      return json(req, { error: 'USER_FACING_LIMIT: That file is too large to interpret — try a smaller PDF.' }, 413);
    }
    // Only PDFs go through the native document block; guard anything else.
    const media = typeof mediaType === 'string' ? mediaType : 'application/pdf';
    if (media !== 'application/pdf') {
      return json(req, { error: 'USER_FACING: Only PDF documents can be interpreted right now.' }, 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // 1. Cache on the file's content hash — the same document never re-bills.
    const cacheKey = `${VERSION}:${await sha256(dataBase64)}`;
    const { data: hit } = await admin.from('agent_route_cache').select('response').eq('key', cacheKey).maybeSingle();
    if (hit?.response) return json(req, { result: hit.response, cached: true });

    // 2. Rate-limit: per-user/day + global/month (shared AI budget).
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const [{ count: userCount }, { count: globalCount }] = await Promise.all([
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', dayAgo),
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).gte('created_at', monthAgo),
    ]);
    if ((userCount ?? 0) >= DAILY_LIMIT_PER_USER) {
      return json(req, { error: "USER_FACING_LIMIT: You've used today's AI document imports — the catalog still works, and AI is back tomorrow." }, 429);
    }
    if ((globalCount ?? 0) >= MONTHLY_LIMIT_GLOBAL) {
      return json(req, { error: "USER_FACING_LIMIT: AI document import has hit this month's budget cap. Your catalog is unaffected." }, 429);
    }

    // 3. ONE bounded call: native PDF document block + structured output.
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{
          role: 'user',
          content: [
            { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: dataBase64 } },
            { type: 'text', text: `Extract the product table from this document${fileName ? ` (${String(fileName).slice(0, 80)})` : ''}.` },
          ],
        }],
      }),
    });

    const data = await response.json();
    if (!response.ok) return json(req, { error: data?.error?.message || 'Anthropic API error' }, response.status);

    traceLLM({
      model: MODEL,
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      label: 'ingest-interpret',
    });

    const textBlock = Array.isArray(data.content) ? data.content.find((b: { type: string }) => b.type === 'text')?.text : null;
    let result: unknown = null;
    try { result = JSON.parse(textBlock || ''); } catch { /* leave null */ }
    if (!result || !Array.isArray((result as { products?: unknown }).products)) {
      return json(req, { error: 'AI returned no usable products' }, 502);
    }

    // 4. Book + cache (accounting failure must not fail a good response).
    await Promise.all([
      admin.from('agent_route_usage').insert({ user_id: userId }),
      admin.from('agent_route_cache').insert({ key: cacheKey, response: result }),
    ]).catch(() => { /* ignore */ });

    return json(req, { result });
  } catch (err) {
    return json(req, { error: (err as Error).message }, 500);
  }
});
