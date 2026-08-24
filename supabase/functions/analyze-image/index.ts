import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage } from "../_shared/usage.ts"
import { validateImage } from "../_shared/guards.js"
import { SYSTEM_PROMPT } from "./prompt.ts"

// analyze-image — klassificerar en produktbild via OpenAI (server-side proxy).
//
// ⚠️ HÄRDAD 2026-08-25. Före det var funktionen i praktiken öppen för internet:
// klienten anropade den med den PUBLIKA anon-nyckeln, systemPrompt kom från
// request-bodyn, och imageBase64 skickades ovaliderad vidare. Vem som helst som
// läste bundlen kunde alltså köra godtyckliga prompter på Calles OpenAI-konto.
// Tre grindar nu: riktig användare (sub), server-ägd systemprompt, validerad
// bildkälla. Plus mätning per användare.

const DAILY_LIMIT_PER_USER = 200;   // en bildbatch är många anrop → högre än agent-routes 50
const MONTHLY_LIMIT_GLOBAL = 20000;

// 🔑 SYSTEMPROMPTEN ÄGS AV SERVERN (./prompt.ts). Den låg tidigare i klienten och
// skickades med varje anrop — vilket gjorde funktionen till en gratis GPT-4o-mini
// för vem som helst. Klientens systemPrompt-fält ignoreras nu helt.

// validateImage bor i _shared/guards.js (Deno + Node) så den kan testas.

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    // GRIND 1 FÖRST: riktig inloggad användare. Anon-/publishable-nyckeln bär
    // ingen sub-claim och nekas här, oavsett att gatewayen släppte igenom anropet.
    //
    // 🔑 AUTH FÖRE KONFIGKONTROLLEN. Nyckelkontrollen låg först, så en anonym
    // anropare fick 500 "OpenAI API key not configured" — funktionen berättade
    // om sitt eget konfigtillstånd för vem som helst innan den kollade vem som
    // frågade. Det avslöjade också verifieringen live (2026-08-25): grinden såg
    // ut att inte fungera, men 500:an kom före den.
    const userId = userIdFromAuth(req);
    if (!userId) {
      return jsonResponse(req, { error: 'USER_FACING_LOGIN: Logga in för att använda AI-analys av bilder.' }, 401)
    }

    const apiKey = Deno.env.get('OPENAI_API_KEY')
    if (!apiKey) {
      return jsonResponse(req, { error: 'OpenAI API key not configured' }, 500)
    }

    const { imageBase64, fileName, context } = await req.json()

    // GRIND 2: validerad bildkälla.
    const img = validateImage(imageBase64);
    if (!img.ok) return jsonResponse(req, { error: img.error }, 400)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // GRIND 3: takgränser före det betalda anropet.
    const limited = await checkUsage(admin, 'analyze-image', userId, {
      dailyPerUser: DAILY_LIMIT_PER_USER,
      monthlyGlobal: MONTHLY_LIMIT_GLOBAL,
    });
    if (limited) return jsonResponse(req, { error: limited.error }, limited.status)

    const productList = context?.products?.slice(0, 50)
      .map((p: any) => `- SKU ${p.sku}: ${p.name}${p.category ? ` [${p.category}]` : ''}`)
      .join('\n') || '(No products)';
    const categoryList = context?.categories?.join(', ') || '(No categories)';
    const folderHint = context?.folderName ? `\nUploading to folder: "${context.folderName}"` : '';
    const safeFileName = String(fileName ?? '').slice(0, 200);

    const userPrompt = `Analyze this product image.\n\nFilename: "${safeFileName}"${folderHint}\n\nAvailable products:\n${productList}\n\nCategories: ${categoryList}\n\nClassify and return JSON.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              { type: 'image_url', image_url: { url: img.url, detail: 'low' } },
            ],
          },
        ],
        max_tokens: 250,
        temperature: 0.1,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return jsonResponse(req, { error: data.error?.message || 'OpenAI API error' }, response.status)
    }

    // aidev-admin: push en trace for det lyckade anropet (project=produlog).
    traceLLM({
      model: 'gpt-4o-mini',
      tokens: { in: data.usage?.prompt_tokens ?? 0, out: data.usage?.completion_tokens ?? 0 },
      label: 'analyze-image',
    });

    await recordUsage(admin, 'analyze-image', userId);

    const content = data.choices?.[0]?.message?.content;

    return jsonResponse(req, { content })
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500)
  }
})
