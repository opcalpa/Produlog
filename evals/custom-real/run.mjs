#!/usr/bin/env node
// run.mjs — "ser det ut som en riktig produkt?" (kort custom-real-product-judge).
//
// Every case is a folder in shots/<case>/ with one PNG per variant (sketch.png,
// real-deterministic.png, gemini.png, fal.png …, all the same crop of the same photo).
// Every pair of variants is judged BLIND: both A/B orders × RUNS, majority wins.
// The question is one: which picture looks like a real photo of a finished product,
// and which like a mockup with graphics laid on top. Optional <variant>.json beside
// a PNG may carry { logoDrift, logos } from the studio: a variant with logoDrift > 38
// is disqualified whatever the verdict (the logo is the customer's).
//
//   node evals/custom-real/run.mjs [--case <name>] [--runs 3]
//
// OFFLINE + MANUAL ONLY, on Calle's ANTHROPIC_API_KEY (env or .env.local). Never in CI.
// Verdicts are cached by image hash, so adding a variant only pays for its pairs.
// Writes specs/custom-puts-dom-2026-11.md.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const onlyCase = opt('--case', null);
const RUNS = Number(opt('--runs', 3));
const DRIFT_LIMIT = 38;
const PROMPT_VERSION = 'real-1';

function apiKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  for (const f of ['.env.local', '.env']) {
    try {
      const m = readFileSync(join(repoRoot, f), 'utf8').match(/^\s*ANTHROPIC_API_KEY\s*=\s*(.+?)\s*$/m);
      if (m) return m[1].replace(/^["']|["']$/g, '');
    } catch { /* no file */ }
  }
  return null;
}
const key = apiKey();
if (!key) { console.log('custom-real · SKIP (ingen ANTHROPIC_API_KEY)'); process.exit(0); }
const model = process.env.JUDGE_MODEL || 'claude-opus-5-5';

const SYSTEM = `You are a senior product photographer and retoucher judging catalog images of footwear and accessories.
You will see two pictures of the same product, A and B. One or both have custom colours, logos or patterns.
Question: which picture looks more like a REAL PHOTOGRAPH of a finished, manufactured product, and which looks more like a mockup with graphics laid on top?
Look at: whether printed areas follow the material's surface and folds; whether edges of printed areas sit on the product's real seams; whether light, shadow and grain continue across printed areas; whether anything looks pasted, flat, cut out or warped.
Answer ONLY with JSON: {"winner":"A"|"B"|"tie","why":"one sentence"}.`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function judge(aB64, bB64) {
  const body = {
    model, max_tokens: 800, system: SYSTEM,
    messages: [{ role: 'user', content: [
      { type: 'text', text: 'Picture A:' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: aB64 } },
      { type: 'text', text: 'Picture B:' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: bB64 } },
      { type: 'text', text: 'Which looks more like a real photo of a finished product? JSON only.' },
    ] }],
  };
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) {
      const data = await res.json();
      const text = (data.content || []).find((b) => b.type === 'text')?.text || '';
      const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
      if (!json) { console.log(`  (domaren svarade utan JSON, stop=${data.stop_reason}: ${text.slice(0, 160)})`); return { winner: 'tie', why: 'no verdict' }; }
      return JSON.parse(json);
    }
    if (attempt >= 4 || ![0, 429, 500, 502, 503, 504, 529].includes(res.status)) throw new Error(`judge ${res.status}: ${(await res.text()).slice(0, 200)}`);
    await sleep(800 * 2 ** attempt);
  }
}

const cacheDir = join(here, 'cache'); mkdirSync(cacheDir, { recursive: true });
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);

const shotsDir = join(here, 'shots');
const cases = readdirSync(shotsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && (!onlyCase || d.name === onlyCase)).map((d) => d.name);
const report = [];
for (const c of cases) {
  const dir = join(shotsDir, c);
  const variants = readdirSync(dir).filter((f) => f.endsWith('.png') && !f.startsWith('input-')).map((f) => {
    const buf = readFileSync(join(dir, f));
    const metaPath = join(dir, f.replace(/\.png$/, '.json'));
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
    return { name: f.replace(/\.png$/, ''), b64: buf.toString('base64'), h: hash(buf), meta };
  });
  const wins = Object.fromEntries(variants.map((v) => [v.name, 0]));
  const pairs = [];
  for (let i = 0; i < variants.length; i++) {
    for (let j = i + 1; j < variants.length; j++) {
      const a = variants[i]; const b = variants[j];
      let aw = 0; let bw = 0; const whys = [];
      for (let r = 0; r < RUNS; r++) {
        for (const [x, y] of [[a, b], [b, a]]) {
          const ck = join(cacheDir, `${PROMPT_VERSION}__${model}__${x.h}__${y.h}__${r}.json`);
          let v;
          if (existsSync(ck)) v = JSON.parse(readFileSync(ck, 'utf8'));
          else { v = await judge(x.b64, y.b64); writeFileSync(ck, JSON.stringify(v)); }
          const winner = v.winner === 'A' ? x : v.winner === 'B' ? y : null;
          if (winner === a) aw++; else if (winner === b) bw++;
          if (r === 0) whys.push(`${x.name} som A: ${v.winner} — ${v.why}`);
        }
      }
      const dq = (v) => (v.meta.logoDrift ?? 0) > DRIFT_LIMIT;
      let verdict = aw > bw ? a.name : bw > aw ? b.name : 'oavgjort';
      if (dq(a) && !dq(b)) verdict = b.name; if (dq(b) && !dq(a)) verdict = a.name;
      if (verdict in wins) wins[verdict]++;
      pairs.push({ a: a.name, b: b.name, aw, bw, verdict, whys });
      console.log(`${c}: ${a.name} ${aw}–${bw} ${b.name} → ${verdict}`);
    }
  }
  report.push({ c, variants: variants.map((v) => ({ name: v.name, meta: v.meta })), wins, pairs });
}

const lines = [
  '# Putsens dom: ser det ut som en riktig produkt? (2026-11)',
  '',
  `Kort \`custom-real-product-judge\`. Domare: \`${model}\`, blind parvis, båda ordningarna × ${RUNS}, majoritet. En variant med loggdrift > ${DRIFT_LIMIT} diskas. Bilderna: \`evals/custom-real/shots/<fall>/\`. Kör om: \`node evals/custom-real/run.mjs\`.`,
  '',
  'Tröskel för att AI:n får äga mönstrets geometri helt (väg 3): vinner i ≥ 4 av 6 fall mot bästa deterministiska varianten. Calle dömer samma par själv; domaren kalibreras mot honom.',
  '',
];
for (const r of report) {
  lines.push(`## ${r.c}`, '', '| Variant | Vunna par |', '|---|---|');
  for (const [n, w] of Object.entries(r.wins).sort((x, y) => y[1] - x[1])) lines.push(`| ${n} | ${w} |`);
  lines.push('');
  for (const p of r.pairs) {
    lines.push(`- **${p.a} mot ${p.b}:** ${p.aw}–${p.bw}, vinnare ${p.verdict}.`);
    for (const w of p.whys) lines.push(`  - ${w}`);
  }
  lines.push('');
}
writeFileSync(join(repoRoot, 'specs', 'custom-puts-dom-2026-11.md'), lines.join('\n'));
console.log('→ specs/custom-puts-dom-2026-11.md');
