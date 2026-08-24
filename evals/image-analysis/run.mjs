// Kvalitets-eval för analyze-image: vilken modell klassar produktbilder bäst?
//
// BAKGRUND (2026-08-25): analyze-image hade aldrig fungerat i prod (ingen
// OPENAI_API_KEY), så den skulle byggas om ändå. Calles krav: "premium brands
// ska använda det, hellre stark kvalitet och tuffare kostnadskontroll än
// tvärtom." Modellvalet får alltså inte avgöras av tyckande.
//
// ⚠️ ROLL-FACIT FINNS INTE ÄNNU — LÄS DET INTE SOM KVALITET.
// Första versionen av det här evalet antog att demo-seedarnas roll-taggar var
// ett facit. Det är de inte: `img()`-hjälparen i nordbrenn.js HÅRDKODAR
// `roles: ['main']` på varje bild oavsett innehåll. Alla tre modellerna sa
// samtidigt emot etiketten (main → lifestyle), och en titt på nb-201.jpg
// avgjorde saken: den visar fem pendellampor hängande i ett verkligt rum mot
// träpanel. Modellerna hade RÄTT; schablonen hade fel. Roll-siffran mäter
// alltså överensstämmelse med en default, inte kvalitet — den rapporteras
// därför som INFO, inte som ett betyg.
//
// SKU-FACIT ÄR ÄKTA. `skus: [sku]` sätts per anropsställe med den faktiska
// produkten på bilden. Det är också det dyraste fältet att ha fel: fel SKU
// fäster fel foto på fel produkt i en premiumkatalog. SKU är därför grinden.
//
// FÖR ATT MÄTA ROLL PÅ RIKTIGT krävs handetiketterade bilder. Det är ett
// smak-/omdömesjobb (grind 4 = Calle), inte något en agent ska hitta på.
//
// Kör:  node evals/image-analysis/run.mjs
//       node evals/image-analysis/run.mjs --models claude-haiku-4-5,gpt-4o-mini
//
// Kräver ANTHROPIC_API_KEY och/eller OPENAI_API_KEY i miljön (.env.local).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// ── Priser per miljon tokens ────────────────────────────────────────────────
// Anthropic-priserna är från claude-api-skillens modelltabell (2026-06-24).
// ⚠️ OpenAI-priset är INTE verifierat mot en källa i den här körningen — det
// står här för att ge en storleksordning. Kontrollera på openai.com/pricing
// innan du fattar ett kostnadsbeslut på siffran.
// Anthropic: claude-api-skillens modelltabell (2026-06-24).
// OpenAI: hämtat från developers.openai.com/api/docs/pricing 2026-08-25.
// Cachad input ligger på 0,1x hos BÅDA leverantörerna, så kostnadsformeln
// nedan gäller för båda.
const PRICES = {
  'claude-haiku-4-5': { in: 1.00, out: 5.00, provider: 'anthropic' },
  'claude-sonnet-5': { in: 2.00, out: 10.00, provider: 'anthropic' }, // intropris t.o.m. 2026-08-31 (ord. 3/15)
  'gpt-5.5': { in: 5.00, out: 30.00, provider: 'openai' },
  'gpt-5.4-mini': { in: 0.75, out: 4.50, provider: 'openai' },
  'gpt-4o-mini': { in: 0.15, out: 0.60, provider: 'openai' },
};

const IMAGE_ROLES = [
  'main', 'detail', 'packshot', 'lifestyle', 'variant',
  'angle', 'group', 'campaign', 'logo', 'banner', 'other',
];

// ── Facit ur demo-seedarna ──────────────────────────────────────────────────
async function loadCases() {
  const seeds = ['nordbrenn', 'argile', 'maja'];
  const cases = [];
  for (const seed of seeds) {
    const mod = await import(path.join(ROOT, 'src/data/demoSeeds', `${seed}.js`));
    const brand = mod.default;
    if (!brand?.table) continue;

    // Bilderna ligger nästlade under imageFolders[].images[] (och kan ligga
    // djupare i undermappar), så vi går igenom trädet i stället för att anta
    // en form. Första försöket antog brand.images och hittade noll.
    const images = [];
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (typeof node.src === 'string' && node.tags) images.push(node);
      Object.values(node).forEach(walk);
    })(brand);

    // Produktkontext = samma form som appen skickar (namn/sku/kategori).
    const headers = brand.table.headers || [];
    const skuIdx = headers.findIndex((h) => /sku/i.test(h.name));
    const nameIdx = headers.findIndex((h) => /name|namn/i.test(h.name));
    const catIdx = headers.findIndex((h) => h.role === 'category-2' || h.role === 'category-1');
    const products = (brand.table.rows || []).map((r) => ({
      sku: r.cells?.[skuIdx], name: r.cells?.[nameIdx], category: r.cells?.[catIdx],
    })).filter((p) => p.sku);
    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];

    for (const im of images) {
      // Bara LOKALA filer — fjärrbilder (Pexels) hoppas över så evalet är
      // hermetiskt och inte beror på att en extern URL fortfarande lever.
      if (!String(im.src || '').startsWith('/demo-assets/')) continue;
      const file = path.join(ROOT, 'public', im.src);
      if (!fs.existsSync(file)) continue;
      if (/\.svg$/i.test(file)) continue; // Anthropic vision tar inte SVG

      // Etikett: explicit roll först, annars 'lifestyle' via tags (lifeImg).
      const role = im.tags?.roles?.[0]
        || (im.tags?.tags?.includes('lifestyle') ? 'lifestyle' : null);
      if (!role) continue;

      cases.push({
        seed,
        file,
        fileName: path.basename(file),
        expectedRole: role,
        expectedSku: im.tags?.skus?.[0] || null,
        products,
        categories,
      });
    }
  }
  return cases;
}

function readImage(file) {
  const ext = path.extname(file).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png'
    : ext === '.webp' ? 'image/webp'
      : ext === '.gif' ? 'image/gif' : 'image/jpeg';
  return { mediaType, data: fs.readFileSync(file).toString('base64') };
}

function buildUserPrompt(c) {
  const productList = c.products.slice(0, 50)
    .map((p) => `- SKU ${p.sku}: ${p.name}${p.category ? ` [${p.category}]` : ''}`).join('\n') || '(No products)';
  const categoryList = c.categories.join(', ') || '(No categories)';
  return `Analyze this product image.\n\nFilename: "${c.fileName}"\n\nAvailable products:\n${productList}\n\nCategories: ${categoryList}\n\nClassify and return JSON.`;
}

// ── Anrop ───────────────────────────────────────────────────────────────────
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    imageRole: { type: 'string', enum: IMAGE_ROLES },
    productSku: { type: ['string', 'null'] },
    productCategory: { type: ['string', 'null'] },
    description: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['imageRole', 'productSku', 'productCategory', 'description', 'confidence'],
};

async function callAnthropic(model, systemPrompt, c) {
  const img = readImage(c.file);
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
      system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
      output_config: { format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } },
          { type: 'text', text: buildUserPrompt(c) },
        ],
      }],
    }),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  const text = j.content?.find((b) => b.type === 'text')?.text;
  return {
    parsed: JSON.parse(text),
    usage: {
      in: j.usage.input_tokens,
      out: j.usage.output_tokens,
      cacheWrite: j.usage.cache_creation_input_tokens || 0,
      cacheRead: j.usage.cache_read_input_tokens || 0,
    },
  };
}

async function callOpenAI(model, systemPrompt, c) {
  const img = readImage(c.file);
  // 🔑 RÄTTVIS JÄMFÖRELSE. Första versionen gav Anthropic structured output men
  // lät OpenAI parsa JSON ur fritext — och rapporterade sedan OpenAIs
  // parse-krascher som "20 fel". Det var mitt eval som var riggat, inte
  // modellen som var opålitlig. OpenAI har json_schema med strict:true; använd
  // det, annars mäter man sin egen bugg.
  const body = {
    model,
    max_completion_tokens: 2000,
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'image_analysis', strict: true, schema: SCHEMA },
    },
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: buildUserPrompt(c) },
          // detail:'high' — den gamla koden körde 'low' (bilden låses till 85
          // tokens oavsett storlek). Det är billigt men det är också en
          // kvalitetsnedsättning, och jämför man 'low' mot Anthropics fulla
          // bild jämför man inte modeller utan inställningar.
          { type: 'image_url', image_url: { url: `data:${img.mediaType};base64,${img.data}`, detail: 'high' } },
        ],
      },
    ],
  };
  // gpt-5.x avvisar temperature; äldre modeller mår bra av låg temperatur.
  if (!/^gpt-5/.test(model)) body.temperature = 0.1;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  const raw = j.choices[0].message.content;
  if (!raw) throw new Error('tomt svar (troligen slut på max_completion_tokens)');
  return {
    parsed: JSON.parse(raw),
    usage: {
      in: j.usage.prompt_tokens,
      out: j.usage.completion_tokens,
      cacheWrite: 0,
      // OpenAI cachar automatiskt prompter över ~1024 tokens och redovisar det här.
      cacheRead: j.usage.prompt_tokens_details?.cached_tokens || 0,
    },
  };
}

// ── Kör ─────────────────────────────────────────────────────────────────────
function loadSystemPrompt() {
  const src = fs.readFileSync(path.join(ROOT, 'supabase/functions/analyze-image/prompt.ts'), 'utf8');
  const m = src.match(/export const SYSTEM_PROMPT = `([\s\S]*?)`;\n$/);
  if (!m) throw new Error('kunde inte läsa SYSTEM_PROMPT ur prompt.ts');
  return m[1].replace(/\\`/g, '`').replace(/\\\$\{/g, '${').replace(/\\\\/g, '\\');
}

async function main() {
  const argModels = process.argv.includes('--models')
    ? process.argv[process.argv.indexOf('--models') + 1].split(',')
    : Object.keys(PRICES);

  const models = argModels.filter((m) => {
    const p = PRICES[m];
    if (!p) { console.log(`⚠️  okänd modell ${m} — hoppar över`); return false; }
    const key = p.provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY';
    if (!process.env[key]) { console.log(`○ ${m} — skippad (${key} saknas)`); return false; }
    return true;
  });
  if (!models.length) { console.error('Inga körbara modeller.'); process.exit(1); }

  const systemPrompt = loadSystemPrompt();
  const cases = await loadCases();
  console.log(`\n${cases.length} etiketterade bilder ur demo-seedarna · ${models.length} modeller\n`);
  if (!cases.length) { console.error('Inga testfall hittades.'); process.exit(1); }

  const summary = [];
  for (const model of models) {
    const p = PRICES[model];
    let roleOk = 0; let skuOk = 0; let skuApplicable = 0; let tin = 0; let tout = 0; let errors = 0;
    let cWrite = 0; let cRead = 0;
    const misses = [];

    for (const c of cases) {
      try {
        const { parsed, usage } = p.provider === 'anthropic'
          ? await callAnthropic(model, systemPrompt, c)
          : await callOpenAI(model, systemPrompt, c);
        tin += usage.in; tout += usage.out; cWrite += usage.cacheWrite; cRead += usage.cacheRead;
        if (parsed.imageRole === c.expectedRole) roleOk++;
        else misses.push(`${c.fileName}: ${c.expectedRole} → ${parsed.imageRole}`);
        if (c.expectedSku) {
          skuApplicable++;
          if (parsed.productSku === c.expectedSku) skuOk++;
        }
      } catch (e) {
        errors++;
        misses.push(`${c.fileName}: FEL ${e.message.slice(0, 60)}`);
      }
    }

    // Cache: skrivning kostar 1,25x, läsning 0,1x. Utan de leden är kalkylen
    // fel åt BÅDA hållen — den överskattar en cachad modell och underskattar
    // engångskostnaden för att fylla cachen.
    const cost = p.in === null ? null : (tin / 1e6) * p.in
      + (cWrite / 1e6) * p.in * 1.25
      + (cRead / 1e6) * p.in * 0.1
      + (tout / 1e6) * p.out;
    summary.push({ model, roleOk, skuOk, skuApplicable, tin, tout, cWrite, cRead, cost, errors, misses });

    console.log(`── ${model} ${p.unverifiedPrice ? '(pris ej verifierat)' : ''}`);
    console.log(`   SKU (grinden):  ${skuOk}/${skuApplicable}  (${Math.round((skuOk / Math.max(1, skuApplicable)) * 100)}%)`);
    console.log(`   roll (info, ej betyg — seed-etiketten är en schablon): ${roleOk}/${cases.length}`);
    console.log(`   tokens: ${tin} färska in / ${tout} ut · cache ${cWrite} skrivna / ${cRead} lästa`);
    if (p.provider === 'anthropic' && cRead === 0) {
      console.log('   ⚠️  CACHE SLÅR INTE (cache_read = 0) — kostnaden är då mångdubbelt högre än planerat.');
    }
    console.log(cost === null
      ? '   kostnad: pris ej känt för den här modellen — se token-raden ovan'
      : `   kostnad: $${cost.toFixed(4)} för ${cases.length} bilder`);
    if (cost !== null) console.log(`   per 200 bilder: $${((cost / cases.length) * 200).toFixed(2)}`);
    if (errors) console.log(`   ⚠️  ${errors} fel`);
    if (misses.length) console.log(`   missar: ${misses.slice(0, 6).join(' · ')}`);
    console.log('');
  }

  // Rangordna på SKU (äkta facit) och sedan på färre fel. Roll ingår INTE.
  const best = [...summary].sort((a, b) => (b.skuOk - a.skuOk) || (a.errors - b.errors))[0];
  console.log(`Bäst på SKU-grinden: ${best.model} (${best.skuOk}/${best.skuApplicable}, ${best.errors} fel)`);
  console.log('Roll-siffran ovan är INTE ett kvalitetsbetyg — se filhuvudet.\n');
}

main().catch((e) => { console.error(e); process.exit(1); });
