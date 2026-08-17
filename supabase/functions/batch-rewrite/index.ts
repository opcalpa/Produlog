import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"

// batch-rewrite — Kaisa's batch text-transform engine. ONE bounded Haiku
// structured-output call that rewrites a whole column of product text per a
// user instruction ("more luxurious", "shorter", "fix the grammar"). The result
// is reviewed per-row (old → new, accept/edit/skip) and applied via the normal
// undoable table write. Server-key (users never supply keys or the prompt).
//
// Pattern: cloned from vibe-refine — reuses the agent_route_usage per-user/day +
// global/month limiter and traceLLM (no new migration). The system prompt is
// HARD-CODED server-side (never client-supplied — the analyze-image mistake the
// readiness-paid-endpoints-metering card calls out). One batch = one metered
// call. Facts are preserved; the text's LANGUAGE is preserved (translation is a
// separate, future op with its own data model — not this endpoint).

const VERSION = 'batch-rewrite:v1';
const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 4096;
const DAILY_LIMIT_PER_USER = 50;
const MONTHLY_LIMIT_GLOBAL = 5000;
const MAX_ITEMS = 60;        // cap batch size so output fits MAX_TOKENS + cost is bounded
const MAX_TEXT_LEN = 600;    // cap per-item input length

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

const SYSTEM_PROMPT =
  'You are a senior copywriter for premium product catalogs. You are given a ' +
  'user instruction and a list of product entries (id, product name, and the ' +
  'current text of one column — usually a description). Rewrite EACH entry\'s ' +
  'text to satisfy the instruction (e.g. tone, length, polish, consistency).\n' +
  'Hard rules:\n' +
  '- Preserve every FACT: materials, measurements, weights, care, origin, ' +
  'quantities. Never invent specs or claims that are not in the original.\n' +
  '- Keep the SAME LANGUAGE as the original text. Do not translate.\n' +
  '- Keep it concise and catalog-appropriate; no marketing fluff unless asked.\n' +
  '- Return one rewritten text per id, keyed by the exact id given. If an entry ' +
  'already fully satisfies the instruction, return it unchanged.\n' +
  '- Never output anything except the structured result.';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    edits: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          rowId: { type: 'string' },
          text: { type: 'string' },
        },
        required: ['rowId', 'text'],
      },
    },
  },
  required: ['edits'],
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json(req, { error: 'Anthropic API key not configured' }, 500);

    const userId = userIdFromAuth(req);
    if (!userId) return json(req, { error: 'USER_FACING_LOGIN: Log in to let Kaisa rewrite your text.' }, 401);

    const { instruction, columnName, items, lang } = await req.json();
    if (!instruction || typeof instruction !== 'string') return json(req, { error: 'instruction is required' }, 400);
    if (!Array.isArray(items) || !items.length) return json(req, { error: 'items is required' }, 400);

    // Trim the payload hard: cap count + per-item text length. Only id + name +
    // the target column's text leave the browser — the fields needed to rewrite.
    const safeItems = items
      .slice(0, MAX_ITEMS)
      .map((it: { rowId?: string; name?: string; text?: string }) => ({
        rowId: String(it?.rowId ?? '').slice(0, 64),
        name: String(it?.name ?? '').slice(0, 120),
        text: String(it?.text ?? '').slice(0, MAX_TEXT_LEN),
      }))
      .filter((it) => it.rowId && it.text);
    if (!safeItems.length) return json(req, { error: 'no non-empty items to rewrite' }, 400);

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Rate-limit: per-user/day + global/month (shared AI budget). One batch =
    // one metered call, same unit as agent-route / vibe-refine.
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const [{ count: userCount }, { count: globalCount }] = await Promise.all([
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', dayAgo),
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true }).gte('created_at', monthAgo),
    ]);
    if ((userCount ?? 0) >= DAILY_LIMIT_PER_USER) {
      return json(req, { error: "USER_FACING_LIMIT: You've used today's AI edits — your text is unchanged, and AI is back tomorrow." }, 429);
    }
    if ((globalCount ?? 0) >= MONTHLY_LIMIT_GLOBAL) {
      return json(req, { error: "USER_FACING_LIMIT: AI edits have hit this month's budget cap. Your text is unchanged." }, 429);
    }

    const userText =
      `Instruction: ${String(instruction).slice(0, 300)}\n` +
      (columnName ? `Column: ${String(columnName).slice(0, 60)}\n` : '') +
      `\nEntries (rewrite each entry's text; return the exact rowId):\n` +
      safeItems.map((it) => `- rowId: ${it.rowId}\n  product: ${it.name || '(unnamed)'}\n  text: ${it.text}`).join('\n');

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
      label: `batch-rewrite:${VERSION}`,
    });

    const textBlock = Array.isArray(data.content) ? data.content.find((b: { type: string }) => b.type === 'text')?.text : null;
    let parsed: { edits?: Array<{ rowId?: string; text?: string }> } | null = null;
    try { parsed = JSON.parse(textBlock || ''); } catch { /* leave null */ }
    if (!parsed || !Array.isArray(parsed.edits)) return json(req, { error: 'AI returned no usable edits' }, 502);

    // Keep only edits that map to an item we sent (guards against hallucinated ids).
    const sentIds = new Set(safeItems.map((it) => it.rowId));
    const edits = parsed.edits
      .filter((e) => e && typeof e.rowId === 'string' && sentIds.has(e.rowId) && typeof e.text === 'string')
      .map((e) => ({ rowId: e.rowId as string, text: String(e.text).slice(0, MAX_TEXT_LEN * 2) }));

    // Book usage (accounting failure must not fail a good response). Wrap in a
    // real Promise — the Postgrest builder is thenable but has no .catch.
    try { await admin.from('agent_route_usage').insert({ user_id: userId }); } catch { /* ignore */ }

    return json(req, { edits });
  } catch (err) {
    return json(req, { error: (err as Error).message }, 500);
  }
});
