import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { traceLLM } from "../_shared/aidev-trace.ts"

const ALLOWED_ORIGINS = [
  'http://localhost:5176',
  'http://localhost:5175',
  'http://localhost:3000',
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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    const { imageBase64, fileName, context, systemPrompt } = await req.json()
    const apiKey = Deno.env.get('OPENAI_API_KEY')

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'OpenAI API key not configured' }),
        { status: 500, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
      )
    }

    const productList = context?.products?.slice(0, 50)
      .map((p: any) => `- SKU ${p.sku}: ${p.name}${p.category ? ` [${p.category}]` : ''}`)
      .join('\n') || '(No products)';
    const categoryList = context?.categories?.join(', ') || '(No categories)';
    const folderHint = context?.folderName ? `\nUploading to folder: "${context.folderName}"` : '';

    const userPrompt = `Analyze this product image.\n\nFilename: "${fileName}"${folderHint}\n\nAvailable products:\n${productList}\n\nCategories: ${categoryList}\n\nClassify and return JSON.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt || 'Analyze the product image and return JSON with imageRole, productSku, productCategory, description, confidence.' },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              { type: 'image_url', image_url: { url: imageBase64, detail: 'low' } },
            ],
          },
        ],
        max_tokens: 250,
        temperature: 0.1,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: data.error?.message || 'OpenAI API error' }),
        { status: response.status, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
      )
    }

    // aidev-admin: push en trace for det lyckade anropet (project=produlog).
    traceLLM({
      model: 'gpt-4o-mini',
      tokens: { in: data.usage?.prompt_tokens ?? 0, out: data.usage?.completion_tokens ?? 0 },
      label: 'analyze-image',
    });

    const content = data.choices?.[0]?.message?.content;

    return new Response(
      JSON.stringify({ content }),
      { headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
    )
  }
})
