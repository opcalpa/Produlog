import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { traceLLM } from "../_shared/aidev-trace.ts"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkUsage, recordUsage } from "../_shared/usage.ts"
import { validateImage } from "../_shared/guards.js"
import { SYSTEM_PROMPT } from "./prompt.ts"

// analyze-image — klassificerar en produktbild via Claude Sonnet 5 vision.
//
// ⚠️ HÄRDAD 2026-08-25. Före det var funktionen i praktiken öppen för internet:
// klienten anropade den med den PUBLIKA anon-nyckeln, systemPrompt kom från
// request-bodyn, och imageBase64 skickades ovaliderad vidare.
//
// 🔄 PORTAD FRÅN OPENAI 2026-08-25. Projektet hade ingen OPENAI_API_KEY, så
// funktionen hade aldrig fungerat i prod — den svarade 500 på varje anrop och
// klienten föll tyst tillbaka på filnamnsheuristik. Nu kör den på samma
// ANTHROPIC_API_KEY som analyze-design, agent-route och resten: en leverantör,
// en nyckel, en faktura. Formen speglar analyze-design (raw fetch, structured
// output, traceLLM, CORS).
//
// 🔑 Structured output ersätter markdown-fiskandet. Klienten gjorde
// `content.replace(/```json/...)` för att gräva fram JSON ur ett textsvar —
// med output_config.format kan modellen inte returnera något annat än schemat.

// 🔑 SONNET, INTE HAIKU — och skälet är MÄTT, inte antaget (2026-08-25).
// Första utkastet valde Haiku 4.5 för att den är billigast per token. Sedan
// visade en mätning att PROMPT CACHING FUNGERAR PÅ SONNET MEN INTE PÅ HAIKU:
// systemprompten är ~1 509 tokens, Sonnets minsta cachebara prefix är 1 024
// (kvalificerar) och Haikus är 2 048 (gör det inte). Uppmätt på två identiska
// anrop: Haiku 2 141 färska tokens båda gångerna; Sonnet 605 färska + 2 177
// från cache. Faktisk kostnad per bild blir då $0,0028 (Sonnet, intropris) mot
// $0,0025 (Haiku) — cachen äter upp hela prisskillnaden.
// OPENAI PRÖVADES OCKSÅ, RÄTTVIST (2026-08-25). Första jämförelsen var riggad:
// Anthropic fick structured output medan OpenAI fick parsa JSON ur fritext, och
// dess parse-krascher rapporterades som "20 fel". Med json_schema/strict på
// båda sidor och Calles egen nyckel, mätt på 33 riktiga produktbilder:
//   Sonnet 5      SKU 22/22 (100%)   $0,75 per 200 bilder
//   gpt-5.5       SKU 24/24 (100%)   $3,71 per 200 bilder   (ingen cache slog)
//   gpt-5.4-mini  SKU 21/24  (88%)   $0,40 per 200 bilder
// gpt-5.5 är alltså LIKVÄRDIG i kvalitet men 5x dyrare — den saknade cache och
// kostar $5/$30 mot Sonnets $2/$10. gpt-5.4-mini är billigast men tappar SKU,
// och fel SKU fäster fel foto på fel produkt i en premiumkatalog. Sonnet vinner
// på mätta siffror, inte på leverantörslojalitet.
// ⚠️ ROLL-ACCURACY ÄR FORTFARANDE OMÄTT för alla tre — seed-etiketterna är en
// schablon (se evals/image-analysis/run.mjs). SKU är den enda äkta grinden.
// ⚠️ Om systemprompten någon gång KRYMPER under 1 024 tokens slutar cachen
// gälla och kostnaden tredubblas tyst. Kör evals/image-analysis/run.mjs efter
// varje promptändring och kontrollera att cache_read > 0.
const MODEL = 'claude-sonnet-5';
const DAILY_LIMIT_PER_USER = 200;   // en bildbatch är många anrop → högre än agent-routes 50
const MONTHLY_LIMIT_GLOBAL = 20000;

// Rollerna MÅSTE spegla validRoles i src/utils/aiImageAnalyzer.js. Går de isär
// tvingar schemat fram en roll som klienten sedan tyst normaliserar till 'other'.
const IMAGE_ROLES = [
  'main', 'detail', 'packshot', 'lifestyle', 'variant',
  'angle', 'group', 'campaign', 'logo', 'banner', 'other',
];

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    imageRole: { type: 'string', enum: IMAGE_ROLES },
    // Verifierat mot riktiga API:t 2026-08-25: union-typen ger äkta JSON-null,
    // inte strängen "null". Prompten säger "...or null" och det håller.
    productSku: { type: ['string', 'null'] },
    productCategory: { type: ['string', 'null'] },
    description: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['imageRole', 'productSku', 'productCategory', 'description', 'confidence'],
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    // GRIND 1 FÖRST: riktig inloggad användare. Anon-/publishable-nyckeln bär
    // ingen sub-claim och nekas här, oavsett att gatewayen släppte igenom anropet.
    //
    // 🔑 AUTH FÖRE KONFIGKONTROLLEN. Nyckelkontrollen låg först, så en anonym
    // anropare fick 500 "API key not configured" — funktionen berättade om sitt
    // eget konfigtillstånd för vem som helst innan den kollade vem som frågade.
    const userId = userIdFromAuth(req);
    if (!userId) {
      return jsonResponse(req, { error: 'USER_FACING_LOGIN: Logga in för att använda AI-analys av bilder.' }, 401)
    }

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!apiKey) {
      return jsonResponse(req, { error: 'Anthropic API key not configured' }, 500)
    }

    const { imageBase64, fileName, context } = await req.json()

    // GRIND 2: validerad bildkälla (data-URL, tak, format Anthropic stöder).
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
      .map((p: { sku?: string; name?: string; category?: string }) =>
        `- SKU ${p.sku}: ${p.name}${p.category ? ` [${p.category}]` : ''}`)
      .join('\n') || '(No products)';
    const categoryList = context?.categories?.join(', ') || '(No categories)';
    const folderHint = context?.folderName ? `\nUploading to folder: "${context.folderName}"` : '';
    const safeFileName = String(fileName ?? '').slice(0, 200);

    // Meddelandeformen är MEDVETET identisk med OpenAI-versionens: produktlistan
    // ligger i user-meddelandet, inte i systemblocket. Att flytta upp den i den
    // cachade prefixen vore en YTTERLIGARE vinst (listan är identisk för alla
    // bilder i samma batch, ~1 400 tokens som nu skickas färskt varje anrop),
    // men det ändrar var modellen ser produktdatan och därmed potentiellt hur
    // den matchar. Kvalitet före marginal: lämnas som det är tills evalet har
    // ett facit som kan mäta om flytten skadar matchningen.
    const userPrompt = `Analyze this product image.\n\nFilename: "${safeFileName}"${folderHint}\n\nAvailable products:\n${productList}\n\nCategories: ${categoryList}\n\nClassify and return JSON.`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: [
          // Cachen är LASTBÄRANDE här, inte en optimering på marginalen: den
          // är hela skälet att Sonnet kostar som Haiku (se MODEL ovan).
          // Verifierat: andra anropet ger cache_read 2 177, färsk input 605.
          // TTL är 5 minuter, vilket passar en batchuppladdning perfekt —
          // 200 bilder i rad håller cachen varm hela vägen.
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        output_config: { format: { type: 'json_schema', schema: RESULT_SCHEMA } },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } },
              { type: 'text', text: userPrompt },
            ],
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return jsonResponse(req, { error: data?.error?.message || 'Anthropic API error' }, response.status)
    }

    // Cache-siffrorna med i traceLLM: cachen bär hela kostnadskalkylen, så om
    // den tyst slutar slå (krympt prompt, ändrad prefix) ska det synas i
    // aidev-admin och inte upptäckas på fakturan.
    traceLLM({
      model: MODEL,
      tokens: { in: data.usage?.input_tokens ?? 0, out: data.usage?.output_tokens ?? 0 },
      cache: {
        write: data.usage?.cache_creation_input_tokens ?? 0,
        read: data.usage?.cache_read_input_tokens ?? 0,
      },
      label: 'analyze-image',
    });

    await recordUsage(admin, 'analyze-image', userId);

    // Med output_config.format ligger JSON-objektet som texten i första blocket.
    const content = Array.isArray(data.content)
      ? data.content.find((b: { type: string }) => b.type === 'text')?.text
      : null;

    return jsonResponse(req, { content })
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500)
  }
})
