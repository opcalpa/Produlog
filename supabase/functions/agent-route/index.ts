import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import {
  PROMPT_VERSION, MODEL, MAX_TOKENS, SYSTEM_PROMPT, PROPOSALS_SCHEMA,
  buildUserMessage, normalizeProposals,
} from "./prompt.js"

// agent-route — Kaisas LLM-fil (Fas 1). EN bounded Haiku-call som mappar fri
// text → typade förslag (samma kuvert som deterministiska commandRules).
// Mönster: analyze-design (raw fetch, structured output, traceLLM, CORS).
// verify_jwt PÅ — bara inloggade användare når hit (kostnadsskydd), och
// user-id ur JWT:n driver rate-limiten.
//
// SKYDDSRÄCKE 2, hårt kodat: cache på (PROMPT_VERSION + text + kontexthash),
// per-användare dagstak, globalt månadstak, meter via traceLLM. Fel som
// användaren kan agera på prefixas USER_FACING_ så panelen kan visa dem
// ordagrant i stället för "något gick fel".

const ALLOWED_ORIGINS = [
  'http://localhost:5003', // Produlog dev port
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'https://getprodulog.com',
  'https://www.getprodulog.com',
  'https://produlog.pages.dev',
];

const DAILY_LIMIT_PER_USER = 50;
const MONTHLY_LIMIT_GLOBAL = 5000;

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

// Gatewayen har redan verifierat JWT:n (verify_jwt) — här läser vi bara ut
// user-id (sub) för rate-limiten.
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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json(req, { error: 'Anthropic API key not configured' }, 500);

    const userId = userIdFromAuth(req);
    if (!userId) return json(req, { error: 'USER_FACING_LOGIN: Logga in för att använda AI-tolkning.' }, 401);

    const { text, context, lang } = await req.json();
    if (!text || typeof text !== 'string') return json(req, { error: 'text is required' }, 400);

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // 0. Minne (Fas 3): senaste rättelser/preferenser för användaren —
    // kind-filtrerat i tabellens CHECK, max 10 st i prompten.
    const { data: memRows } = await admin
      .from('agent_memory')
      .select('kind, content')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);
    const memory = memRows || [];

    // 1. Cache — versionerad nyckel så promptfixar aldrig serverar gamla svar.
    // Minnet ingår i hashen: en ny rättelse ska ge en ny tolkning, inte en
    // cachad gammal.
    const cacheKey = `${PROMPT_VERSION}:${await sha256(`${lang}\n${text}\n${JSON.stringify(context || {})}\n${JSON.stringify(memory)}`)}`;
    const { data: hit } = await admin
      .from('agent_route_cache').select('response').eq('key', cacheKey).maybeSingle();
    if (hit?.response) {
      return json(req, { proposals: hit.response, cached: true });
    }

    // 2. Rate-limit: per användare/dag + globalt/månad. Tak nått → ärligt
    // besked, aldrig tyst tomhet.
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const [{ count: userCount }, { count: globalCount }] = await Promise.all([
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true })
        .eq('user_id', userId).gte('created_at', dayAgo),
      admin.from('agent_route_usage').select('*', { count: 'exact', head: true })
        .gte('created_at', monthAgo),
    ]);
    if ((userCount ?? 0) >= DAILY_LIMIT_PER_USER) {
      return json(req, { error: 'USER_FACING_LIMIT: Dagens AI-tolkningar är slut — de enkla kommandona funkar fortfarande, och i morgon är AI:n tillbaka.' }, 429);
    }
    if ((globalCount ?? 0) >= MONTHLY_LIMIT_GLOBAL) {
      return json(req, { error: 'USER_FACING_LIMIT: AI-tolkningen har nått månadens budgettak. De enkla kommandona funkar som vanligt.' }, 429);
    }

    // 3. EN bounded Haiku-call med structured output.
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: [
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        output_config: { format: { type: 'json_schema', schema: PROPOSALS_SCHEMA } },
        messages: [
          { role: 'user', content: buildUserMessage({ text, context, lang, memory }) },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return json(req, { error: data?.error?.message || 'Anthropic API error' }, response.status);
    }

    traceLLM({
      model: MODEL,
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      label: 'agent-route',
    });

    const textBlock = Array.isArray(data.content)
      ? data.content.find((b: { type: string }) => b.type === 'text')?.text
      : null;
    let parsed: unknown = null;
    try { parsed = JSON.parse(textBlock || ''); } catch { /* normalize hanterar null */ }

    // 4. Deterministiska vakter — UI-garantier hänger aldrig på prompt-lydnad.
    const proposals = normalizeProposals(parsed, context);

    // 5. Bokför + cacha (fire-and-forget-fel får inte fälla svaret).
    await Promise.all([
      admin.from('agent_route_usage').insert({ user_id: userId }),
      admin.from('agent_route_cache').insert({ key: cacheKey, response: proposals }),
    ]).catch(() => { /* bokföringsfel ska inte fälla ett lyckat svar */ });

    return json(req, { proposals });
  } catch (err) {
    return json(req, { error: (err as Error).message }, 500);
  }
})
