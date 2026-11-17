#!/usr/bin/env node
// run.mjs — eval-runner för Kaisas LLM-router. Billig: regelbaserade scorers,
// ingen LLM-domare. Importerar EXAKT samma promptmodul som edge-funktionen
// (delad källa — kan inte glida isär).
//
// Två lägen:
//   1. DIREKT (föredraget): ANTHROPIC_API_KEY satt → anropa Anthropic direkt
//      med samma system+schema och kör normalizeProposals lokalt.
//   2. VIA EDGE FN: AGENT_ROUTE_JWT (+ ev. AGENT_ROUTE_URL) satt → kör genom
//      den deployade funktionen (testar även auth/cache/rate-limit, men äter
//      rate-limit — använd för röktest, inte för prompt-iterering).
//
//   node evals/agent-route/run.mjs [--only <case-namn>] [--verbose]
//
// Regel: ingen promptändring deployas utan grön eval. Varje verklig bugg
// blir ett nytt golden-case INNAN den fixas.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  PROMPT_VERSION, MODEL, MAX_TOKENS, SYSTEM_PROMPT, PROPOSALS_SCHEMA,
  buildUserMessage, normalizeProposals, ACTION_TYPES,
} from '../../supabase/functions/agent-route/prompt.js';
// v11: Kaisas ställen läses ur registret, precis som klienten skickar dem.
import { targetsForRoute } from '../../src/components/layout/tourTargets.js';

const here = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(join(here, 'golden.json'), 'utf8'));

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const verbose = args.includes('--verbose');

const API_KEY = process.env.ANTHROPIC_API_KEY;
const EDGE_JWT = process.env.AGENT_ROUTE_JWT;
const EDGE_URL = process.env.AGENT_ROUTE_URL
  || 'https://ouobcxtqrpwilwoscqsq.supabase.co/functions/v1/agent-route';

if (!API_KEY && !EDGE_JWT) {
  console.error('Sätt ANTHROPIC_API_KEY (direktläge) eller AGENT_ROUTE_JWT (via edge fn).');
  process.exit(2);
}

const MUTATING = new Set([
  'set_template', 'set_document_style', 'update_product', 'add_product',
  'hide_product', 'rename_column', 'set_column_role',
]);

async function routeDirect(text, lang, context, memory) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      output_config: { format: { type: 'json_schema', schema: PROPOSALS_SCHEMA } },
      messages: [{ role: 'user', content: buildUserMessage({ text, context, lang, memory }) }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  const textBlock = data.content?.find((b) => b.type === 'text')?.text;
  return normalizeProposals(JSON.parse(textBlock || '{}'), context);
}

async function routeViaEdge(text, lang, context) {
  const res = await fetch(EDGE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${EDGE_JWT}`,
    },
    body: JSON.stringify({ text, lang, context }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data.proposals || [];
}

// — Scorers: typ + fältmatchning + falsePositives ————————————————
function matchValue(actual, expected) {
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    const keys = Object.keys(expected);
    if (keys.some((k) => k.startsWith('$'))) {
      for (const [op, arg] of Object.entries(expected)) {
        if (op === '$includes' && !String(actual).toLowerCase().includes(String(arg).toLowerCase())) return `saknar "${arg}"`;
        if (op === '$excludes') {
          for (const bad of (Array.isArray(arg) ? arg : [arg])) {
            if (String(actual).toLowerCase().includes(String(bad).toLowerCase())) return `innehåller förbjudna "${bad}"`;
          }
        }
        if (op === '$gt' && !(Number(actual) > arg)) return `${actual} ej > ${arg}`;
        if (op === '$lt' && !(Number(actual) < arg)) return `${actual} ej < ${arg}`;
        if (op === '$maxWords' && String(actual).trim().split(/\s+/).length > arg) return `"${actual}" > ${arg} ord`;
        if (op === '$oneOf' && !arg.includes(actual)) return `${actual} ∉ ${JSON.stringify(arg)}`;
        if (op === '$containsAll' && !arg.every((x) => (actual || []).includes(x))) return `${JSON.stringify(actual)} ⊉ ${JSON.stringify(arg)}`;
      }
      return null;
    }
    // nästlat objekt (t.ex. patch)
    for (const [k, v] of Object.entries(expected)) {
      const err = matchValue(actual?.[k], v);
      if (err) return `${k}: ${err}`;
    }
    return null;
  }
  return String(actual) === String(expected) ? null : `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`;
}

function scoreCase(c, proposals) {
  const errors = [];
  const exp = c.expect;
  const primary = proposals[0];

  if (!primary) {
    if (exp.types?.length) errors.push('tom förslagslista');
  } else if (exp.types && !exp.types.includes(primary.type)) {
    errors.push(`primärtyp ${primary.type} ∉ ${JSON.stringify(exp.types)}`);
  }
  for (const t of exp.forbidTypes || []) {
    if (proposals.some((p) => p.type === t)) errors.push(`förbjuden typ ${t} förekom`);
  }
  if (exp.forbidMutating && proposals.some((p) => MUTATING.has(p.type))) {
    errors.push('muterande förslag på icke-instruktion (falsePositive)');
  }
  if (exp.fields && primary) {
    const target = proposals.find((p) => exp.types?.includes(p.type)) || primary;
    for (const [k, v] of Object.entries(exp.fields)) {
      const err = matchValue(target[k], v);
      if (err) errors.push(`fält ${k}: ${err}`);
    }
  }
  // falsePositives: fler muterande förslag än förväntat fäller caset.
  const mutatingCount = proposals.filter((p) => MUTATING.has(p.type)).length;
  const expectedMutating = exp.types?.some((t) => MUTATING.has(t)) ? 1 : 0;
  if (!exp.allowExtra && mutatingCount > expectedMutating) {
    errors.push(`${mutatingCount} muterande förslag, förväntade max ${expectedMutating} (falsePositive)`);
  }
  return errors;
}

// — Kör ————————————————————————————————————————————————————————
const route = API_KEY ? routeDirect : routeViaEdge;
const mode = API_KEY ? 'direkt (Anthropic)' : `via edge fn (${EDGE_URL})`;
console.log(`agent-route evals · prompt ${PROMPT_VERSION} · ${MODEL} · läge: ${mode}\n`);

let pass = 0, fail = 0, skipped = 0;
for (const c of golden.cases) {
  if (only && c.name !== only) continue;
  // Minnes-cases injicerar memory direkt i prompten — går bara i direktläge
  // (via edge fn kommer minnet från DB:n; det testas separat end-to-end).
  if (c.memory && !API_KEY) {
    skipped += 1;
    console.log(`  ○ ${c.name} — skippad (memory-case kräver ANTHROPIC_API_KEY/direktläge)`);
    continue;
  }
  try {
    // Per-case-kontext: Artikel/Ben-klassens buggar syns bara med svenska
    // rubriker — delade golden-kontexten är engelsk (cowork R5 golden-nit).
    // Varje fall får sidan (route, förval katalogen) och registrets lista för
    // den — samma form som llmRoute.js skickar. Ett fall med `noTargets`
    // testar reserven för en klient från före v11.
    const base = c.context || golden.context;
    const r = c.route || 'catalog';
    const ctx = c.noTargets ? base : { ...base, route: r, targets: targetsForRoute(r, c.lang) };
    const proposals = await route(c.text, c.lang, ctx, c.memory);
    const errors = scoreCase(c, proposals);
    if (errors.length === 0) {
      pass += 1;
      console.log(`  ✓ ${c.name}`);
      if (verbose) console.log(`      → ${JSON.stringify(proposals.map((p) => ({ type: p.type, summary: p.summary })))}`);
    } else {
      fail += 1;
      console.log(`  ✗ ${c.name}`);
      for (const e of errors) console.log(`      ${e}`);
      console.log(`      förslag: ${JSON.stringify(proposals)}`);
    }
  } catch (err) {
    fail += 1;
    console.log(`  ✗ ${c.name} — körfel: ${err.message}`);
  }
}

console.log(`\n${pass} gröna, ${fail} röda${skipped ? `, ${skipped} skippade` : ''}${ACTION_TYPES ? '' : ''}`);
process.exit(fail === 0 ? 0 : 1);
