import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"

// vibe-refine — optional "✦ Refine with AI" on top of the deterministic
// vibe→design rule table. ONE bounded Haiku structured-output call that turns a
// described vibe + the catalog's product columns into a refined design spec.
// NOT an agent loop. Server-key (users never supply keys). Base generation
// stays 0 credits — this is opt-in.
//
// Pattern: agent-route (metering) + analyze-design (structured output). Reuses
// the agent_route_cache / agent_route_usage tables (no new migration): cache on
// (version + vibe + columns + styles), shared per-user daily + global monthly
// cap, token cap via max_tokens, meter via traceLLM.

const VERSION = 'vibe-refine:v1';
const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 1024;
const DAILY_LIMIT_PER_USER = 50;
const MONTHLY_LIMIT_GLOBAL = 5000;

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
  'You are a senior catalog/brand art director. Given a described vibe/mood and ' +
  'the product columns of a catalog, design a cohesive visual language for that ' +
  'catalog. Judge what the products likely are from the column names/samples. ' +
  'Return: the dominant background tone, primary body text color, one accent ' +
  'color, and a heading color (all as #RRGGBB hex, never pure #000000 — use soft ' +
  'near-blacks like #1a1a1a). Pick a heading typeface and a body typeface as ' +
  'widely available font-family names (e.g. "Playfair Display", "DM Sans", ' +
  '"Inter", "Cormorant", "Georgia"). Judge the spacing rhythm as compact, ' +
  'normal, or relaxed. Write one concise sentence describing the aesthetic. ' +
  'If a current spec is provided, REFINE it toward the vibe rather than ignoring ' +
  'it. Be decisive; always return every field.';

const SCHEMA = {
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
  required: ['bgColor', 'textColor', 'accentColor', 'headingColor', 'bodyFont', 'headingFont', 'spacing', 'description'],
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json(req, { error: 'Anthropic API key not configured' }, 500);

    const userId = userIdFromAuth(req);
    if (!userId) return json(req, { error: 'USER_FACING_LOGIN: Log in to use AI refinement.' }, 401);

    const { vibe, columns, styles, lang } = await req.json();
    if (!vibe || typeof vibe !== 'string') return json(req, { error: 'vibe is required' }, 400);

    // Guard the payload: only column NAMES + a few sample values ever leave the
    // browser — never the full dataset. Trim hard.
    const safeColumns = Array.isArray(columns)
      ? columns.slice(0, 24).map((c: { name?: string; samples?: string[] }) => ({
          name: String(c?.name ?? '').slice(0, 60),
          samples: Array.isArray(c?.samples) ? c.samples.slice(0, 3).map((s) => String(s).slice(0, 40)) : [],
        }))
      : [];

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // 1. Cache — versioned key so a prompt fix never serves a stale spec.
    const cacheKey = `${VERSION}:${await sha256(`${lang}\n${vibe}\n${JSON.stringify(safeColumns)}\n${JSON.stringify(styles || {})}`)}`;
    const { data: hit } = await admin.from('agent_route_cache').select('response').eq('key', cacheKey).maybeSingle();
    if (hit?.response) return json(req, { spec: hit.response, cached: true });

    // 2. Rate-limit: per-user/day + global/month (shared AI budget).
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const [{ count: userCount }, { count: globalCount }] = await Promise.all([
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', dayAgo),
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).gte('created_at', monthAgo),
    ]);
    if ((userCount ?? 0) >= DAILY_LIMIT_PER_USER) {
      return json(req, { error: "USER_FACING_LIMIT: You've used today's AI refinements — the generated design still works, and AI is back tomorrow." }, 429);
    }
    if ((globalCount ?? 0) >= MONTHLY_LIMIT_GLOBAL) {
      return json(req, { error: 'USER_FACING_LIMIT: AI refinement has hit this month\'s budget cap. Your generated design is unaffected.' }, 429);
    }

    // 3. ONE bounded Haiku call with structured output.
    const userText =
      `Vibe: ${vibe}\n\n` +
      (safeColumns.length ? `Product columns:\n${safeColumns.map((c) => `- ${c.name}${c.samples.length ? ` (e.g. ${c.samples.join(', ')})` : ''}`).join('\n')}\n\n` : '') +
      (styles ? `Current spec (refine toward the vibe): ${JSON.stringify(styles)}\n\n` : '') +
      'Return the refined catalog design spec.';

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: userText }],
      }),
    });

    const data = await response.json();
    if (!response.ok) return json(req, { error: data?.error?.message || 'Anthropic API error' }, response.status);

    traceLLM({
      model: MODEL,
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      label: 'vibe-refine',
    });

    const textBlock = Array.isArray(data.content) ? data.content.find((b: { type: string }) => b.type === 'text')?.text : null;
    let spec: unknown = null;
    try { spec = JSON.parse(textBlock || ''); } catch { /* leave null */ }
    if (!spec) return json(req, { error: 'AI returned no usable spec' }, 502);

    // 4. Book + cache (accounting failure must not fail a good response).
    await Promise.all([
      admin.from('agent_route_usage').insert({ user_id: userId }),
      admin.from('agent_route_cache').insert({ key: cacheKey, response: spec }),
    ]).catch(() => { /* ignore */ });

    return json(req, { spec });
  } catch (err) {
    return json(req, { error: (err as Error).message }, 500);
  }
});
