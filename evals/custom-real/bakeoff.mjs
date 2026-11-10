#!/usr/bin/env node
// bakeoff.mjs — kort custom-polish-model-bakeoff: samma design + foto + prompt till
// flera bildmodeller på fal.ai, svaren läggs som varianter i shots/<case>/ åt
// domaren (run.mjs). Den riktiga putsen rörs inte.
//
//   node evals/custom-real/bakeoff.mjs capture <case> [--base https://getprodulog.com]
//       Fångar studions ÄKTA indata (designen + fotot, exakt som putsen skickar dem)
//       ur Chrome på :9003: anropet till custom-polish avlyssnas och besvaras med ett
//       fel, så ingen kvot går åt. Studion ska stå öppen med designen.
//   node evals/custom-real/bakeoff.mjs run <case> [--engines a,b,c]
//       Skickar paret till custom-bakeoff per modell och sparar <slug>.png.
//   node evals/custom-real/run.mjs --case <case>
//       Domaren: vilken ser ut som en riktig produkt?
//
// OFFLINE + MANUELLT. Kostar fal-krediter (~0,03–0,10 USD per bild).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const [, , cmd, name] = process.argv;
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
if (!cmd || !name) { console.error('usage: bakeoff.mjs capture|run <case>'); process.exit(1); }
const dir = join(here, 'shots', name);
mkdirSync(dir, { recursive: true });
const env = readFileSync(join(repo, '.env.production'), 'utf8');
const URL_ = env.match(/VITE_SUPABASE_URL=(.+)/)[1].trim();
const ANON = env.match(/VITE_SUPABASE_ANON_KEY=(.+)/)[1].trim();

const DEFAULT_ENGINES = [
  'fal-ai/flux-2-pro/edit',
  'fal-ai/nano-banana/edit',
  'fal-ai/nano-banana-pro/edit',
  'fal-ai/bytedance/seedream/v4/edit',
];
const slug = (e) => e.replace(/^fal-ai\//, '').replace(/\/edit$/, '').replace(/[^a-z0-9]+/gi, '-');
const dataToFile = (dataUrl, file) => {
  writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  // Whatever came (jpeg from the studio, webp from a model): a real PNG for the judge.
  execFileSync('sips', ['-s', 'format', 'png', file, '--out', file], { stdio: 'ignore' });
};

if (cmd === 'capture') {
  const { chromium } = await import(join(repo, 'node_modules/playwright/index.mjs'));
  const browser = await chromium.connectOverCDP('http://localhost:9003');
  // --page <del av adressen> väljer fliken (debug-Chrome kan ha både prod och localhost öppna).
  const want = opt('--page', '/custom');
  const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes(want) && p.url().includes('/custom'));
  if (!page) { console.error('Öppna studion i Chrome :9003 först.'); process.exit(1); }
  let body = null;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    body = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"captured by bakeoff"}' });
  });
  const sec = page.locator('[data-custom-section="polish"]');
  if (await sec.getAttribute('data-open') !== 'true') await sec.locator('button[aria-expanded]').first().click();
  await page.locator('[data-custom-make-real]').first().click();
  for (let i = 0; i < 120 && !body; i++) await page.waitForTimeout(500);
  await page.unroute(/functions\/v1\/custom-polish/);
  await browser.close();
  if (!body?.imageBase64) { console.error('Inget anrop fångades.'); process.exit(1); }
  dataToFile(body.imageBase64, join(dir, 'input-design.png'));
  if (body.originalBase64) dataToFile(body.originalBase64, join(dir, 'input-photo.png'));
  writeFileSync(join(dir, 'input.json'), JSON.stringify({ material: body.material, aspectRatio: body.aspectRatio, note: body.note }, null, 2));
  // The deterministic design is the baseline variant the judge compares against.
  dataToFile(body.imageBase64, join(dir, 'sketch.png'));
  console.log(`fångat: ${dir} (material ${body.material || '–'}, ${body.aspectRatio || 'egen ratio'})`);
}

if (cmd === 'run') {
  const src = readFileSync(join(repo, 'supabase/functions/custom-polish/index.ts'), 'utf8');
  const meta = existsSync(join(dir, 'input.json')) ? JSON.parse(readFileSync(join(dir, 'input.json'), 'utf8')) : {};
  // Kort custom-polish-colour-as-instruction: --recolour = the photo (with the marks, if
  // input-marks.png exists) is image 1, our render is the map (image 2), and the prompt
  // names each part and hex from input.json "recolour". Same text as the edge function.
  const recolour = args.includes('--recolour');
  const { cleanRecolour, recolourPrompt } = await import(join(repo, 'supabase/functions/_shared/recolour.js'));
  const marksFile = join(dir, 'input-marks.png');
  // --prompt-file <fil> byter prompten (t.ex. vinklar); {material} ersätts inte, den läggs till.
  const prompt = recolour ? recolourPrompt(cleanRecolour(meta.recolour), { marks: existsSync(marksFile) })
    : opt('--prompt-file', null) ? readFileSync(opt('--prompt-file'), 'utf8') : src.match(/const PROMPT_TWO = `([\s\S]*?)`;/)[1];
  if (recolour && !cleanRecolour(meta.recolour).length) { console.error('input.json saknar "recolour": [{ part, hex }]'); process.exit(1); }
  const material = meta.material ? `\nThe product's main material is ${meta.material}.` : '';
  const toData = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  const design = recolour ? toData(existsSync(marksFile) ? marksFile : join(dir, 'input-photo.png')) : toData(join(dir, 'input-design.png'));
  const photo = recolour ? toData(join(dir, 'input-design.png'))
    : !args.includes('--no-photo') && existsSync(join(dir, 'input-photo.png')) ? toData(join(dir, 'input-photo.png')) : null;
  const size = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', join(dir, 'input-design.png')]).toString();
  const W = +size.match(/pixelWidth: (\d+)/)[1]; const H = +size.match(/pixelHeight: (\d+)/)[1];
  const engines = (opt('--engines', '') || DEFAULT_ENGINES.join(',')).split(',').filter(Boolean);
  const rows = [];
  for (const engine of engines) {
    const t0 = Date.now();
    const res = await fetch(`${URL_}/functions/v1/custom-bakeoff`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ANON}`, apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ engine, prompt: prompt + material, imageBase64: design, originalBase64: photo, extra: JSON.parse(opt('--extra', '{}')) }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.image) { rows.push({ engine, ok: false, error: j.error, detail: j.detail?.slice(0, 200) }); console.log(engine, '✗', j.error, j.detail?.slice(0, 200) || ''); continue; }
    const out = join(dir, `${slug(engine)}${opt('--tag', '')}.png`);
    dataToFile(j.image, out);
    const raw = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', out]).toString();
    const rawSize = `${raw.match(/pixelWidth: (\d+)/)[1]}×${raw.match(/pixelHeight: (\d+)/)[1]}`;
    // Same pixel grid as the design, so the judge compares like with like (not for new views).
    if (!args.includes('--keep-size')) execFileSync('sips', ['-s', 'format', 'png', '-z', String(H), String(W), out, '--out', out], { stdio: 'ignore' });
    rows.push({ engine, ok: true, ms: j.ms, wall: Date.now() - t0, file: out, rawSize });
    console.log(engine, '✓', `${Math.round(j.ms / 1000)} s`, rawSize);
  }
  writeFileSync(join(dir, 'bakeoff.json'), JSON.stringify({ at: new Date().toISOString(), engines: rows }, null, 2));
}
