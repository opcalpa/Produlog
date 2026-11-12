#!/usr/bin/env node
// default-vs-note.mjs — kort custom-polish-default-without-prompt-reflection (Fable 2026-11-12).
// Fångar studions ÄKTA anrop (exempelskon + en handritad tåhätta med Material = Lack, hälen = Mocka)
// ur Chrome :9003 och kör prompt-varianter mot custom-bakeoff (Nano Banana Pro, 0,15 USD styck).
//   node evals/custom-real/default-vs-note.mjs capture
//   node evals/custom-real/default-vs-note.mjs run A,B,C,D [--tag 2]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)); const repo = join(here, '..', '..');
const dir = join(here, 'shots', 'tour-default');
const [, , cmd, which = 'A,B,C,D'] = process.argv;
const tag = process.argv.includes('--tag') ? process.argv[process.argv.indexOf('--tag') + 1] : '';
const NOTE = 'make shoe realistic with lanvin pantented glossy cap toe, suede heel detail, and keeping crossings between materials and new patches natural';

if (cmd === 'capture') {
  const { chromium } = await import(join(repo, 'node_modules/playwright/index.mjs'));
  const browser = await chromium.connectOverCDP('http://localhost:9003');
  const page = browser.contexts().flatMap((c) => c.pages()).find((p) => /^https?:/.test(p.url()));
  await page.goto('http://localhost:5003/demo/custom');
  await page.waitForTimeout(2500);
  // A clean studio on the test origin, then the example shoe.
  await page.evaluate(() => Object.keys(localStorage).filter((k) => /pl-custom-studio|produlog-custom/.test(k)).forEach((k) => localStorage.removeItem(k)));
  await page.evaluate(() => localStorage.setItem('pl-analytics-consent', 'denied'));
  await page.goto('http://localhost:5003/demo'); await page.waitForTimeout(1500);
  const maja = page.getByRole('button', { name: /Maja Linen Studio/ });
  if (await maja.count()) { await maja.first().click(); await page.waitForTimeout(2500); }
  await page.goto('http://localhost:5003/demo/custom'); await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Exempelsko|Example shoe|exempelsko|example shoe/ }).first().click();
  await page.waitForFunction(() => document.querySelector('[data-custom-canvas]')?.width === 1638, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('pl-custom-studio-v1'));
    const r = JSON.parse(localStorage.getItem(k));
    const g = document.createElement('canvas'); g.width = 8; g.height = 8;
    const ctx = g.getContext('2d'); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    r.zones = r.zones.filter((z) => z.id !== 'zone-toe');
    r.layers = r.layers.filter((l) => l.zone !== 'zone-toe');
    r.zones.forEach((z) => { z.aiFrom = 'make-real'; });
    r.surface = { ...(r.surface || {}), depth: g.toDataURL('image/png') };
    const heel = r.zones.find((z) => z.id === 'zone-heel'); if (heel) heel.finish = 'suede';
    const colour = r.layers.find((l) => l.kind === 'color');
    // A toe cap as a user draws it: six rough points, the default edge of a hand-drawn area.
    r.zones.push({ id: 'zone-toe', name: 'Toe cap', kind: 'poly', combine: true, pts: [[1160, 1100], [1160, 1020], [1250, 1010], [1340, 1050], [1385, 1105], [1380, 1120]], strokes: [], seeds: [], tolerance: 22, feather: 1, edge: 'print', finish: 'patent' });
    r.layers.push({ ...colour, id: 'layer-toe', zone: 'zone-toe', color: '#8b0f1a', hidden: false });
    r.polishNote = '';
    localStorage.setItem(k, JSON.stringify(r));
  });
  await page.reload(); await page.waitForFunction(() => document.querySelector('[data-custom-canvas]')?.width === 1638, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  let body = null;
  await page.route(/functions\/v1\/custom-polish/, async (route) => {
    body = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"captured"}' });
  });
  const sec = page.locator('[data-custom-section="polish"]');
  if (await sec.getAttribute('data-open') !== 'true') await sec.locator('button[aria-expanded]').first().click();
  await page.locator('[data-custom-make-real]').first().click();
  for (let i = 0; i < 120 && !body; i++) await page.waitForTimeout(500);
  await page.unroute(/functions\/v1\/custom-polish/);
  await browser.close();
  if (!body) { console.error('inget anrop fångat'); process.exit(1); }
  writeFileSync(join(dir, 'request.json'), JSON.stringify(body));
  const save = (u, f) => writeFileSync(join(dir, f), Buffer.from(u.split(',')[1], 'base64'));
  save(body.imageBase64, 'in-1-foto.jpg'); save(body.originalBase64, 'in-2-kartan.jpg');
  console.log('recolour:', JSON.stringify(body.recolour), '| marks:', body.marks, '| size:', body.size, '| note:', body.note);
}

if (cmd === 'run') {
  const env = readFileSync(join(repo, '.env.production'), 'utf8');
  const URL_ = env.match(/VITE_SUPABASE_URL=(.+)/)[1].trim(); const ANON = env.match(/VITE_SUPABASE_ANON_KEY=(.+)/)[1].trim();
  const body = JSON.parse(readFileSync(join(dir, 'request.json'), 'utf8'));
  const { cleanRecolour, recolourPrompt } = await import(join(repo, 'supabase/functions/_shared/recolour.js'));
  const base = (list) => recolourPrompt(cleanRecolour(list), { marks: body.marks === true }) + (body.material ? `\nThe product's main material is ${body.material}.` : '');
  const asPart = body.recolour.map((r) => ({ ...r, edge: 'part' }));
  const extraFile = join(dir, 'variant-D.txt');
  const variants = {
    A: () => base(body.recolour), // exactly what the studio sends today
    B: () => base(asPart), // every area "the whole part, to its seams"
    C: () => `${base(body.recolour)}\nThe customer adds (follow it only where it does not break the rules above): ${NOTE}`, // Calle's line
    D: () => (existsSync(extraFile) ? readFileSync(extraFile, 'utf8').replace('{PARTS}', base(asPart)) : base(asPart)),
  };
  for (const v of which.split(',')) {
    const prompt = variants[v]();
    writeFileSync(join(dir, `prompt-${v}.txt`), prompt);
    const t0 = Date.now();
    const res = await fetch(`${URL_}/functions/v1/custom-bakeoff`, { method: 'POST', headers: { Authorization: `Bearer ${ANON}`, apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ engine: 'fal-ai/nano-banana-pro/edit', prompt, imageBase64: body.imageBase64, originalBase64: body.originalBase64, extra: { resolution: '2K', ...(body.aspectRatio ? { aspect_ratio: body.aspectRatio } : {}) } }) });
    const j = await res.json().catch(() => ({}));
    if (!j.image) { console.log(v, '✗', j.error, String(j.detail || '').slice(0, 200)); continue; }
    const out = join(dir, `out-${v}${tag}.png`);
    writeFileSync(out, Buffer.from(j.image.split(',')[1], 'base64'));
    execFileSync('sips', ['-s', 'format', 'png', out, '--out', out], { stdio: 'ignore' });
    console.log(v, '✓', Math.round((Date.now() - t0) / 1000), 's');
  }
}
