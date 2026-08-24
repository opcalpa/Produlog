#!/usr/bin/env node
// run.mjs — eval-runner för DIRIGENTEN (den deterministiska smak-hjärnan).
// Speglar evals/agent-route men är ännu billigare: INGEN LLM, ingen API-nyckel,
// 0 credits. Kör de rena funktionerna resolveVibe() + buildCatalogPlan() direkt
// och asserterar deras utfall (vald mall, justeringar, group-by-nivå, bildroll,
// priskolumn) mot golden.json.
//
//   node evals/conductor/run.mjs [--only <case-namn>] [--verbose]
//
// Regel (samma som agent-route): varje verkligt "cowork Rx"- eller SIL-fynd om
// fel mall/gruppering/roll blir ett regressionsfall HÄR innan det fixas.
//
// src-modulerna använder extensionslösa importer (Vite löser dem, node inte),
// därför bundlas den rena kärnan med esbuild (en dev-dep) till en temp-modul
// som importeras. Kärnan är store-fri och browser-fri → bundlas rent i node.

import { build } from 'esbuild';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const golden = JSON.parse(readFileSync(join(here, 'golden.json'), 'utf8'));

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const verbose = args.includes('--verbose');

// — Ladda den rena dirigent-kärnan via en esbuild-bundle ————————————
async function loadConductor() {
  const result = await build({
    stdin: {
      contents: [
        "export { resolveVibe } from './src/agent/vibeRules.js';",
        "export { buildCatalogPlan } from './src/agent/buildCatalogPlan.js';",
        "export { routeCommand } from './src/agent/commandRules.js';",
      ].join('\n'),
      resolveDir: root,
      loader: 'js',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
  });
  const tmp = join(here, `.conductor.${process.pid}.mjs`);
  writeFileSync(tmp, result.outputFiles[0].text);
  try {
    return await import(pathToFileURL(tmp).href);
  } finally {
    unlinkSync(tmp);
  }
}

// — Scorers ————————————————————————————————————————————————————————
function scoreVibe(c, r) {
  const e = c.expect;
  const errors = [];
  if (e.templateId != null && r.templateId !== e.templateId) {
    errors.push(`templateId ${r.templateId} ≠ ${e.templateId}`);
  }
  if (e.score != null && r.score !== e.score) {
    errors.push(`score ${r.score} ≠ ${e.score}`);
  }
  if (e.scoreMin != null && !(r.score >= e.scoreMin)) {
    errors.push(`score ${r.score} < ${e.scoreMin}`);
  }
  for (const label of e.adjustmentLabels || []) {
    if (!r.adjustmentLabels.includes(label)) {
      errors.push(`justering saknar "${label}" (fick ${JSON.stringify(r.adjustmentLabels)})`);
    }
  }
  for (const kw of e.matchedExcludes || []) {
    if (r.matched.includes(kw)) errors.push(`matchade förbjudet nyckelord "${kw}"`);
  }
  return errors;
}

function scorePlan(c, plan) {
  const e = c.expect;
  const errors = [];
  if (e.templateId != null && plan.template?.id !== e.templateId) {
    errors.push(`template ${plan.template?.id} ≠ ${e.templateId}`);
  }
  if (e.groupByLevel != null && plan.groupBy.length !== e.groupByLevel) {
    errors.push(`groupBy-nivå ${plan.groupBy.length} ≠ ${e.groupByLevel}`);
  }
  if (e.rowCount != null && plan.rows.length !== e.rowCount) {
    errors.push(`rader ${plan.rows.length} ≠ ${e.rowCount}`);
  }
  if (e.hasImageRoleMain && !plan.headers.some((h) => h.type === 'image-library' && (h.imageRole || 'main') === 'main')) {
    errors.push('ingen bildkolumn med roll "main"');
  }
  if (e.hasPriceColumn && !plan.headers.some((h) => h.type === 'price')) {
    errors.push('ingen priskolumn identifierad');
  }
  return errors;
}

// Layout-vokabulären (commandRules.ruleLayout). Kontrollerar BÅDE att rätt
// nyckel skrivs och att inget extra förslag hänger med — flera av fallen finns
// just för att en generell regel tidigare svarade i stället.
function scoreRoute(c, proposals) {
  const e = c.expect;
  const errors = [];
  if (e.count != null && proposals.length !== e.count) {
    errors.push(`${proposals.length} förslag ≠ ${e.count}`);
    return errors;
  }
  for (const forbidden of e.forbidActionTypes || []) {
    if (proposals.some((p) => p.action.type === forbidden)) {
      errors.push(`förbjuden action-typ "${forbidden}" föreslogs`);
    }
  }
  if (e.actionType != null) {
    const hit = proposals.find((p) => p.action.type === e.actionType);
    if (!hit) {
      errors.push(`ingen action av typ ${e.actionType} (fick ${JSON.stringify(proposals.map((p) => p.action.type))})`);
      return errors;
    }
    for (const [k, v] of Object.entries(e.patch || {})) {
      if (hit.action.patch?.[k] !== v) {
        errors.push(`patch.${k} = ${JSON.stringify(hit.action.patch?.[k])} ≠ ${JSON.stringify(v)}`);
      }
    }
    if (e.summaryIncludes && !String(hit.summary).includes(e.summaryIncludes)) {
      errors.push(`summary "${hit.summary}" saknar "${e.summaryIncludes}"`);
    }
    // Skiftlägeskänsliga payload-kontroller: värdet som skrivs in i datat ska
    // vara användarens text, inte routerns lowercasade matchningskopia.
    if (e.nameEquals != null && hit.action.name !== e.nameEquals) {
      errors.push(`action.name ${JSON.stringify(hit.action.name)} ≠ ${JSON.stringify(e.nameEquals)}`);
    }
    if (e.valueEquals != null && hit.action.value !== e.valueEquals) {
      errors.push(`action.value ${JSON.stringify(hit.action.value)} ≠ ${JSON.stringify(e.valueEquals)}`);
    }
  }
  return errors;
}

// — Kör ————————————————————————————————————————————————————————————
const { resolveVibe, buildCatalogPlan, routeCommand } = await loadConductor();
console.log('conductor evals · deterministisk · 0 credits\n');

let pass = 0;
let fail = 0;

for (const c of golden.vibeCases || []) {
  if (only && c.name !== only) continue;
  try {
    const r = resolveVibe(c.vibe);
    const errors = scoreVibe(c, r);
    if (!errors.length) {
      pass += 1;
      console.log(`  ✓ vibe/${c.name}`);
      if (verbose) console.log(`      → ${r.templateId} score=${r.score} adj=${JSON.stringify(r.adjustmentLabels)}`);
    } else {
      fail += 1;
      console.log(`  ✗ vibe/${c.name}`);
      for (const e of errors) console.log(`      ${e}`);
    }
  } catch (err) {
    fail += 1;
    console.log(`  ✗ vibe/${c.name} — körfel: ${err.message}`);
  }
}

for (const c of golden.planCases || []) {
  if (only && c.name !== only) continue;
  try {
    const plan = buildCatalogPlan({ csv: c.csv, vibe: c.vibe });
    const errors = scorePlan(c, plan);
    if (!errors.length) {
      pass += 1;
      console.log(`  ✓ plan/${c.name}`);
      if (verbose) console.log(`      → template=${plan.template?.id} groupBy=${plan.groupBy.length} rows=${plan.rows.length}`);
    } else {
      fail += 1;
      console.log(`  ✗ plan/${c.name}`);
      for (const e of errors) console.log(`      ${e}`);
    }
  } catch (err) {
    fail += 1;
    console.log(`  ✗ plan/${c.name} — körfel: ${err.message}`);
  }
}

for (const c of golden.routeCases || []) {
  if (only && c.name !== only) continue;
  try {
    const ctx = {
      headers: c.headers || [{ id: 'h1', name: 'Namn', role: null, type: 'text', index: 0 }],
      products: c.products || [],
      documentStyles: c.styles || {},
      pageGeometry: c.geometry || null,
    };
    const proposals = routeCommand(c.text, ctx, c.lang || 'sv');
    const errors = scoreRoute(c, proposals);
    if (!errors.length) {
      pass += 1;
      console.log(`  ✓ route/${c.name}`);
      if (verbose) console.log(`      → ${JSON.stringify(proposals.map((p) => [p.action.type, p.summary]))}`);
    } else {
      fail += 1;
      console.log(`  ✗ route/${c.name}`);
      for (const e of errors) console.log(`      ${e}`);
    }
  } catch (err) {
    fail += 1;
    console.log(`  ✗ route/${c.name} — körfel: ${err.message}`);
  }
}

console.log(`\n${pass} gröna, ${fail} röda`);
process.exit(fail === 0 ? 0 : 1);
