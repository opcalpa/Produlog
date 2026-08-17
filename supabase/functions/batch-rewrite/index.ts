import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"

// batch-rewrite — Kaisa's batch text-transform engine. ONE bounded Haiku
// structured-output call over a whole column of product text. Three modes share
// this endpoint (all metered identically, one batch = one metered call):
//   - rewrite   (default): rewrite existing text per an instruction ("more
//     luxurious", "shorter", "fix the grammar"). Language is PRESERVED.
//   - fill      : WRITE a new description for products whose text is empty, from
//     the product name + its other known attributes. No facts are invented;
//     language follows the source data.
//   - translate : translate existing text into a target language. Facts are
//     preserved; the LANGUAGE changes (this is the ONE mode that translates).
// The result is reviewed per-row (old/blank/source → new, accept/edit/skip) and
// applied via the normal undoable table write. Server-key (users never supply
// keys or the prompt).
//
// Pattern: cloned from vibe-refine — reuses the agent_route_usage per-user/day +
// global/month limiter and traceLLM (no new migration). Every system prompt is
// HARD-CODED server-side (never client-supplied — the analyze-image mistake the
// readiness-paid-endpoints-metering card calls out).

const VERSION = 'batch-rewrite:v2';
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

// Human-readable names for the languages Kaisa can translate into. The catalog
// language switcher speaks the same codes (see catalog i18n / cardColumns).
const LANG_NAMES: Record<string, string> = {
  sv: 'Swedish', en: 'English', es: 'Spanish', de: 'German', fr: 'French',
  it: 'Italian', nl: 'Dutch', da: 'Danish', no: 'Norwegian', fi: 'Finnish',
  pt: 'Portuguese', pl: 'Polish', zh: 'Chinese (Simplified)', ja: 'Japanese',
  ko: 'Korean', ru: 'Russian', ar: 'Arabic',
};

const REWRITE_PROMPT =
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

const FILL_PROMPT =
  'You are a senior copywriter for premium product catalogs. You are given a ' +
  'list of products (id, product name, and its known attributes) whose ' +
  'description is currently EMPTY. WRITE a new, short catalog description for ' +
  'EACH product from the attributes given.\n' +
  'Hard rules:\n' +
  '- Use ONLY facts present in the name and attributes. NEVER invent materials, ' +
  'measurements, ingredients, origin, or claims that are not given.\n' +
  '- Write in the SAME LANGUAGE as the product names and attributes.\n' +
  '- Keep it concise (1–2 sentences), premium and catalog-appropriate; no ' +
  'invented superlatives.\n' +
  '- If a product has too little information to describe honestly, return an ' +
  'empty string for its id rather than inventing.\n' +
  '- Return one description per id, keyed by the exact id given.\n' +
  '- Never output anything except the structured result.';

function translatePrompt(targetName: string) {
  return (
    'You are a professional translator and copywriter for premium product ' +
    `catalogs. Translate EACH entry's text into ${targetName}.\n` +
    'Hard rules:\n' +
    '- Preserve every FACT exactly: materials, measurements, weights, care, ' +
    'origin, quantities, numbers and their units. Never add or drop a fact.\n' +
    `- Produce natural, fluent ${targetName} the way a native premium-catalog ` +
    'copywriter would write it — not literal or machine phrasing.\n' +
    '- Keep product and brand names as-is unless they have an established ' +
    'translation. Keep units and currency symbols intact.\n' +
    '- Return one translated text per id, keyed by the exact id given.\n' +
    '- Never output anything except the structured result.'
  );
}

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
    if (!userId) return json(req, { error: 'USER_FACING_LOGIN: Log in to let Kaisa edit your text.' }, 401);

    const body = await req.json();
    const mode: string = ['rewrite', 'fill', 'translate'].includes(body?.mode) ? body.mode : 'rewrite';
    const { instruction, columnName, items, targetLang } = body;
    if (!Array.isArray(items) || !items.length) return json(req, { error: 'items is required' }, 400);
    if (mode === 'rewrite' && (!instruction || typeof instruction !== 'string')) {
      return json(req, { error: 'instruction is required' }, 400);
    }
    const targetName = mode === 'translate' ? (LANG_NAMES[String(targetLang || '')] || null) : null;
    if (mode === 'translate' && !targetName) {
      return json(req, { error: 'USER_FACING_LANG: I can’t translate into that language yet.' }, 400);
    }

    // Trim the payload hard: cap count + per-item text length. Only the fields
    // needed for the mode leave the browser (rewrite/translate: text; fill:
    // attribute context).
    const safeItems = items
      .slice(0, MAX_ITEMS)
      .map((it: { rowId?: string; name?: string; text?: string; context?: string }) => ({
        rowId: String(it?.rowId ?? '').slice(0, 64),
        name: String(it?.name ?? '').slice(0, 120),
        text: String(it?.text ?? '').slice(0, MAX_TEXT_LEN),
        context: String(it?.context ?? '').slice(0, MAX_TEXT_LEN),
      }))
      // rewrite/translate need existing text; fill needs a name or attributes to
      // write from (its text is empty by definition).
      .filter((it) => it.rowId && (mode === 'fill' ? (it.name || it.context) : it.text));
    if (!safeItems.length) return json(req, { error: 'no usable items' }, 400);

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

    const systemPrompt =
      mode === 'fill' ? FILL_PROMPT
      : mode === 'translate' ? translatePrompt(targetName!)
      : REWRITE_PROMPT;

    let userText: string;
    if (mode === 'fill') {
      userText =
        (columnName ? `Column to write: ${String(columnName).slice(0, 60)}\n` : '') +
        `\nProducts (write each product's description; return the exact rowId):\n` +
        safeItems.map((it) =>
          `- rowId: ${it.rowId}\n  product: ${it.name || '(unnamed)'}` +
          (it.context ? `\n  attributes: ${it.context}` : '')).join('\n');
    } else if (mode === 'translate') {
      userText =
        `Translate into ${targetName}.\n` +
        (columnName ? `Column: ${String(columnName).slice(0, 60)}\n` : '') +
        `\nEntries (translate each entry's text; return the exact rowId):\n` +
        safeItems.map((it) => `- rowId: ${it.rowId}\n  product: ${it.name || '(unnamed)'}\n  text: ${it.text}`).join('\n');
    } else {
      userText =
        `Instruction: ${String(instruction).slice(0, 300)}\n` +
        (columnName ? `Column: ${String(columnName).slice(0, 60)}\n` : '') +
        `\nEntries (rewrite each entry's text; return the exact rowId):\n` +
        safeItems.map((it) => `- rowId: ${it.rowId}\n  product: ${it.name || '(unnamed)'}\n  text: ${it.text}`).join('\n');
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: userText }],
      }),
    });

    const data = await response.json();
    if (!response.ok) return json(req, { error: data?.error?.message || 'Anthropic API error' }, response.status);

    traceLLM({
      model: MODEL,
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      label: `batch-rewrite:${mode}:${VERSION}`,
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
